// The native side of Feather: the window, updates, and the only code that may use the network.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use reqwest::{header, redirect, Client, Url};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    webview::PageLoadEvent,
    AppHandle, Manager, State, WebviewWindow, Wry,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tauri_plugin_updater::UpdaterExt;
use tauri_plugin_window_state::StateFlags;

/// Feather talks to these services and nothing else, whatever the page asks for.
const HOSTS: [&str; 7] = [
    "lolalytics.com",
    "a1.lolalytics.com",
    "mcp-api.op.gg",
    "op.gg",
    "ddragon.leagueoflegends.com",
    "lol.fandom.com",
    "wiki.leagueoflegends.com",
];
const LIVE: &str = "https://127.0.0.1:2999/liveclientdata/allgamedata";

/// Riot's API servers. They only answer with a key, and the key is only ever sent to them.
const RIOT: [&str; 19] = [
    "europe", "americas", "asia", "sea", "euw1", "eun1", "tr1", "ru", "me1", "na1", "br1", "la1", "la2", "kr", "jp1", "oc1", "sg2",
    "tw2", "vn2",
];

fn riot(url: &Url) -> bool {
    url.scheme() == "https"
        && url.port().is_none()
        && url.host_str().and_then(|h| h.strip_suffix(".api.riotgames.com")).is_some_and(|h| RIOT.contains(&h))
}

fn allowed(url: &Url) -> bool {
    url.scheme() == "https"
        && url.port().is_none()
        && url.host_str().is_some_and(|h| HOSTS.contains(&h))
}

struct Web(Client);
struct Live(Client);
struct Riot(Client);

#[derive(serde::Serialize)]
struct Reply {
    status: u16,
    text: String,
}

#[tauri::command]
async fn http(
    web: State<'_, Web>,
    api: State<'_, Riot>,
    url: String,
    body: Option<String>,
    key: Option<String>,
) -> Result<Reply, String> {
    let url = Url::parse(&url).map_err(|e| e.to_string())?;
    let with_key = key.is_some();
    if with_key != riot(&url) || !(with_key || allowed(&url)) {
        return Err("This address is not allowed".into());
    }
    let request = if let Some(k) = key {
        let mut value = header::HeaderValue::from_str(&k).map_err(|_| "riot key")?;
        value.set_sensitive(true);
        api.0.get(url).header("X-Riot-Token", value)
    } else {
        match body {
        Some(b) => web
            .0
            .post(url)
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::ACCEPT, "application/json, text/event-stream")
            .body(b),
        None => web.0.get(url),
        }
    };
    let offline = |_| "offline".to_string();
    let reply = request.send().await.map_err(offline)?;
    Ok(Reply {
        status: reply.status().as_u16(),
        text: reply.text().await.map_err(offline)?,
    })
}

/// Riot's Live Client Data API, served by the running game on this computer. None when no game is on.
#[tauri::command]
async fn live(live: State<'_, Live>) -> Result<Option<String>, String> {
    match live.0.get(LIVE).send().await {
        Ok(r) if r.status().is_success() => Ok(r.text().await.ok()),
        _ => Ok(None),
    }
}

/// Where the League client is installed, from the file its launcher keeps. Falls back to the usual folder.
#[cfg(feature = "lobby-test")]
fn league_folder(settings: Option<String>) -> String {
    settings
        .as_deref()
        .and_then(|t| t.lines().find_map(|l| l.trim().strip_prefix("product_install_full_path:")))
        .map(|v| v.trim().trim_matches('"').trim_end_matches(['/', '\\']).to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "C:/Riot Games/League of Legends".into())
}

/// The port and password the running client writes down for programs on this computer.
#[cfg(feature = "lobby-test")]
fn client_login(lockfile: &str) -> Option<(u16, String)> {
    let mut parts = lockfile.trim().split(':').skip(2);
    let port = parts.next()?.parse().ok()?;
    let password = parts.next()?;
    (parts.next() == Some("https") && !password.is_empty()).then(|| (port, password.to_string()))
}

/// Reading champion select is switched off for everyone until Riot has said whether Feather may do it. The code below is only
/// built with the lobby-test feature, which no release uses, and even then it runs on this one account.
#[cfg(feature = "lobby-test")]
const TESTER: (&str, &str) = ("kraugel irl", "11111");

/// Whether the client's answer about who is signed in names the tester.
#[cfg(feature = "lobby-test")]
fn is_tester(summoner: &str) -> bool {
    let Ok(who) = serde_json::from_str::<serde_json::Value>(summoner) else {
        return false;
    };
    let is = |field: &str, want: &str| who[field].as_str().is_some_and(|v| v.trim().to_lowercase() == want);
    is("gameName", TESTER.0) && is("tagLine", TESTER.1)
}

/// The client login that was checked last, and whether it belongs to the tester.
#[cfg(feature = "lobby-test")]
#[derive(Default)]
struct Checked(Mutex<Option<(String, bool)>>);

/// Champion select as the League client on this computer shows it. Feather only reads: who is signed in, to keep the test to
/// one account, and then the champion select. None when the client is closed or no champion select is open.
#[cfg(feature = "lobby-test")]
#[tauri::command]
async fn lobby(live: State<'_, Live>, checked: State<'_, Checked>) -> Result<Option<String>, String> {
    let folder = league_folder(
        std::fs::read_to_string(
            "C:/ProgramData/Riot Games/Metadata/league_of_legends.live/league_of_legends.live.product_settings.yaml",
        )
        .ok(),
    );
    let Some((port, password)) = std::fs::read_to_string(folder + "/lockfile").ok().as_deref().and_then(client_login) else {
        return Ok(None);
    };
    let ask = async |path: &str| -> Option<String> {
        let request = live.0.get(format!("https://127.0.0.1:{port}{path}")).basic_auth("riot", Some(&password));
        match request.send().await {
            Ok(r) if r.status().is_success() => r.text().await.ok(),
            _ => None,
        }
    };
    let login = format!("{port}:{password}");
    let known = checked.0.lock().ok().and_then(|c| c.as_ref().filter(|c| c.0 == login).map(|c| c.1));
    let tester = match known {
        Some(answer) => answer,
        None => {
            // Not signed in yet: ask again next time
            let Some(who) = ask("/lol-summoner/v1/current-summoner").await else {
                return Ok(None);
            };
            let answer = is_tester(&who);
            if let Ok(mut c) = checked.0.lock() {
                *c = Some((login, answer));
            }
            answer
        }
    };
    if !tester {
        return Ok(None);
    }
    Ok(ask("/lol-champ-select/v1/session").await)
}

/// In every release: nothing is read and the League client is never contacted.
#[cfg(not(feature = "lobby-test"))]
#[tauri::command]
fn lobby() -> Option<String> {
    None
}

/// The last answer of a game, and when it came in milliseconds.
#[derive(Clone, serde::Serialize)]
struct Played {
    text: String,
    at: u64,
}

/// Notes how each game on this computer ended. Runs here because Windows slows down timers of a hidden page.
#[derive(Default)]
struct Watch {
    on: AtomicBool,
    ended: Mutex<Vec<Played>>,
}

/// Asks the running game every few seconds, like the Live game page does, and keeps its last answer once it is gone.
fn watch_games(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last: Option<Played> = None;
        let mut missed = 0;
        loop {
            let watch = app.state::<Watch>();
            if watch.on.load(Ordering::Relaxed) {
                let answer = tauri::async_runtime::block_on(live(app.state::<Live>()));
                match answer {
                    Ok(Some(text)) => {
                        let at = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
                        last = Some(Played { text, at });
                        missed = 0;
                    }
                    _ if last.is_some() => {
                        // One missed answer is not the end of a game
                        missed += 1;
                        if missed >= 2 {
                            if let (Some(game), Ok(mut ended)) = (last.take(), watch.ended.lock()) {
                                ended.push(game);
                                if ended.len() > 10 {
                                    ended.remove(0);
                                }
                            }
                        }
                    }
                    _ => {}
                }
            } else {
                last = None;
            }
            std::thread::sleep(Duration::from_secs(if last.is_some() { 3 } else { 10 }));
        }
    });
}

#[tauri::command]
fn watch(state: State<'_, Watch>, on: bool) {
    state.on.store(on, Ordering::Relaxed);
}

/// Games that ended since the last call.
#[tauri::command]
fn played(state: State<'_, Watch>) -> Vec<Played> {
    state.ended.lock().map(|mut e| std::mem::take(&mut *e)).unwrap_or_default()
}

#[tauri::command]
fn version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[derive(serde::Serialize)]
struct Update {
    current: String,
    latest: String,
    notes: Option<String>,
    available: bool,
}

const NO_CHECK: &str = "Could not check for updates. Try again later";

#[tauri::command]
async fn check_update(app: AppHandle) -> Result<Update, String> {
    let current = app.package_info().version.to_string();
    let found = app.updater().map_err(|_| NO_CHECK)?.check().await.map_err(|_| NO_CHECK)?;
    Ok(match found {
        Some(u) => Update { current, latest: u.version, notes: u.body, available: true },
        None => Update { latest: current.clone(), current, notes: None, available: false },
    })
}

/// Downloads the new version, checks its signature, installs it and starts it.
#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    let found = app.updater().map_err(|_| NO_CHECK)?.check().await.map_err(|_| NO_CHECK)?;
    if let Some(u) = found {
        u.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
        app.restart();
    }
    Ok(())
}

#[tauri::command]
fn on_top(window: WebviewWindow, on: bool) {
    let _ = window.set_always_on_top(on);
}

fn open(w: &WebviewWindow) {
    let _ = w.show();
    let _ = w.unminimize();
    let _ = w.set_focus();
}

/// Hides Feather when it is in front, otherwise brings it to the front.
fn toggle(w: &WebviewWindow) {
    let shown = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false);
    if shown && (w.is_focused().unwrap_or(false) || w.is_always_on_top().unwrap_or(false)) {
        let _ = w.hide();
    } else {
        open(w);
    }
}

/// The two lines of the menu next to the clock: open and quit.
struct TrayMenu(MenuItem<Wry>, MenuItem<Wry>);

/// The icon next to the clock. It is there as long as Feather runs, also while the window is hidden.
fn tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "open", "Open Feather", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let mut icon = TrayIconBuilder::with_id("feather")
        .tooltip("Feather")
        .menu(&Menu::with_items(app, &[&show, &quit])?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quit" => app.exit(0),
            _ => {
                if let Some(w) = app.get_webview_window("main") {
                    open(&w);
                }
            }
        })
        .on_tray_icon_event(|icon, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                if let Some(w) = icon.app_handle().get_webview_window("main") {
                    open(&w);
                }
            }
        });
    if let Some(image) = app.default_window_icon() {
        icon = icon.icon(image.clone());
    }
    icon.build(app)?;
    app.manage(TrayMenu(show, quit));
    Ok(())
}

/// Puts the tray menu in the language of the page.
#[tauri::command]
fn tray_text(app: AppHandle, open: String, quit: String) {
    if let Some(menu) = app.try_state::<TrayMenu>() {
        let _ = menu.0.set_text(open);
        let _ = menu.1.set_text(quit);
    }
}

/// Sets the key that shows and hides Feather. An empty key turns it off.
#[tauri::command]
fn hotkey(app: AppHandle, key: String) -> Result<(), String> {
    let keys = app.global_shortcut();
    let _ = keys.unregister_all();
    if key.is_empty() {
        return Ok(());
    }
    let key: Shortcut = key.parse().map_err(|_| "This key cannot be used")?;
    keys.register(key).map_err(|_| "Another app already uses this key".into())
}

/// Size of everything on the page, 1.0 being normal.
#[tauri::command]
fn zoom(window: WebviewWindow, scale: f64) {
    let _ = window.set_zoom(scale.clamp(0.7, 1.5));
}

#[tauri::command]
fn window_button(window: WebviewWindow, button: String) {
    let _ = match button.as_str() {
        "min" => window.minimize(),
        "max" if window.is_maximized().unwrap_or(false) => window.unmaximize(),
        "max" => window.maximize(),
        _ => window.close(),
    };
}

fn main() {
    let same_hosts = redirect::Policy::custom(|a| {
        if a.previous().len() < 5 && allowed(a.url()) {
            a.follow()
        } else {
            a.stop()
        }
    });
    let web = Client::builder()
        .user_agent(concat!("Feather/", env!("CARGO_PKG_VERSION"), " (+https://github.com/magef1x/feather)"))
        .timeout(Duration::from_secs(20))
        .redirect(same_hosts)
        .build()
        .expect("network client");
    // No redirects, so the key cannot travel anywhere else
    let api = Client::builder()
        .user_agent(concat!("Feather/", env!("CARGO_PKG_VERSION"), " (+https://github.com/magef1x/feather)"))
        .timeout(Duration::from_secs(15))
        .redirect(redirect::Policy::none())
        .build()
        .expect("api client");
    // Riot's certificate is self-signed. This client is only ever used for LIVE, which never leaves the computer.
    let game = Client::builder()
        .danger_accept_invalid_certs(true)
        .no_proxy()
        .redirect(redirect::Policy::none())
        // With no game on, Windows takes seconds to give up on its own
        .connect_timeout(Duration::from_millis(400))
        .timeout(Duration::from_secs(3))
        .build()
        .expect("live game client");

    let app = tauri::Builder::default();
    #[cfg(feature = "lobby-test")]
    let app = app.manage(Checked::default());
    app
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                open(&w);
            }
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _, event| {
                    if event.state() == ShortcutState::Pressed {
                        if let Some(w) = app.get_webview_window("main") {
                            toggle(&w);
                        }
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .manage(Web(web))
        .manage(Riot(api))
        .manage(Live(game))
        .manage(Watch::default())
        .setup(|app| {
            watch_games(app.handle().clone());
            // Feather works without the icon too
            let _ = tray(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            http, live, lobby, watch, played, version, check_update, install_update, on_top, hotkey, tray_text, zoom, window_button
        ])
        // The window starts hidden so nobody sees it empty
        .on_page_load(|view, load| {
            if load.event() == PageLoadEvent::Finished {
                let _ = view.window().show();
            }
        })
        .run(tauri::generate_context!())
        .expect("Feather could not start");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_known_services_over_https() {
        let ok = |u| allowed(&Url::parse(u).unwrap());
        assert!(ok("https://lolalytics.com/lol/tierlist/?tier=all"));
        assert!(ok("https://mcp-api.op.gg/mcp"));
        for bad in [
            "http://lolalytics.com/",
            "https://lolalytics.com.evil.com/",
            "https://evil.com/?lolalytics.com",
            "https://lolalytics.com@evil.com/",
            "https://lolalytics.com:8443/",
            "https://127.0.0.1/",
            "file:///C:/Windows/win.ini",
        ] {
            assert!(!ok(bad), "{bad}");
        }
    }

    #[cfg(feature = "lobby-test")]
    #[test]
    fn finds_the_client() {
        let yaml = "patchline: live\nproduct_install_full_path: \"D:/Games/League of Legends\"\nproduct_install_root: \"D:/Games\"\n";
        assert_eq!(league_folder(Some(yaml.into())), "D:/Games/League of Legends");
        assert_eq!(league_folder(None), "C:/Riot Games/League of Legends");
        assert_eq!(client_login("LeagueClient:1234:54321:s3cret:https"), Some((54321, "s3cret".into())));
        for bad in ["", "LeagueClient:1234", "LeagueClient:1:notaport:x:https", "LeagueClient:1:54321::https", "a:1:54321:x:http"] {
            assert_eq!(client_login(bad), None, "{bad}");
        }
    }

    #[cfg(feature = "lobby-test")]
    #[test]
    fn the_test_runs_on_one_account() {
        assert!(is_tester(r#"{"gameName":"kraugel irl","tagLine":"11111"}"#));
        assert!(is_tester(r#"{"gameName":"Kraugel IRL","tagLine":"11111"}"#));
        for other in [
            r#"{"gameName":"kraugel irl","tagLine":"EUW"}"#,
            r#"{"gameName":"kraugel","tagLine":"11111"}"#,
            r#"{"gameName":"","tagLine":""}"#,
            r#"{"tagLine":"11111"}"#,
            "{}",
            "not json",
            "",
        ] {
            assert!(!is_tester(other), "{other}");
        }
    }

    #[test]
    fn the_key_only_goes_to_riot() {
        let ok = |u| riot(&Url::parse(u).unwrap());
        assert!(ok("https://europe.api.riotgames.com/riot/account/v1/accounts/by-riot-id/a/b"));
        assert!(ok("https://euw1.api.riotgames.com/lol/league/v4/entries/by-puuid/x"));
        for bad in [
            "http://europe.api.riotgames.com/",
            "https://evil.api.riotgames.com/",
            "https://api.riotgames.com/",
            "https://europe.api.riotgames.com.evil.com/",
            "https://europe.api.riotgames.com@evil.com/",
            "https://europe.api.riotgames.com:8443/",
            "https://op.gg/",
        ] {
            assert!(!ok(bad), "{bad}");
        }
        assert!(!allowed(&Url::parse("https://europe.api.riotgames.com/").unwrap()));
    }
}
