// The native side of Feather: the window, updates, and the only code that may use the network.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::time::Duration;

use reqwest::{header, redirect, Client, Url};
use tauri::{webview::PageLoadEvent, AppHandle, Manager, State, WebviewWindow};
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

fn allowed(url: &Url) -> bool {
    url.scheme() == "https"
        && url.port().is_none()
        && url.host_str().is_some_and(|h| HOSTS.contains(&h))
}

struct Web(Client);
struct Live(Client);

#[derive(serde::Serialize)]
struct Reply {
    status: u16,
    text: String,
}

#[tauri::command]
async fn http(web: State<'_, Web>, url: String, body: Option<String>) -> Result<Reply, String> {
    let url = Url::parse(&url).map_err(|e| e.to_string())?;
    if !allowed(&url) {
        return Err("This address is not allowed".into());
    }
    let request = match body {
        Some(b) => web
            .0
            .post(url)
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::ACCEPT, "application/json, text/event-stream")
            .body(b),
        None => web.0.get(url),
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

/// Opens a player's OP.GG page in the browser. The page can only choose the player, never the address.
#[tauri::command]
fn open_profile(region: String, name: String, tag: String) -> Result<(), String> {
    let mut url = Url::parse("https://op.gg/lol/summoners").expect("fixed address");
    url.path_segments_mut().expect("https address").push(&region).push(&format!("{name}-{tag}"));
    tauri_plugin_opener::open_url(url.as_str(), None::<&str>).map_err(|e| e.to_string())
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

    tauri::Builder::default()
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
        .manage(Live(game))
        .invoke_handler(tauri::generate_handler![
            http, live, version, check_update, install_update, on_top, hotkey, open_profile, window_button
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
}
