import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';

const PORT = 5987;
let child;
const ask = (path, { method = 'GET', headers = {} } = {}) =>
  new Promise((ok, no) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path, method, headers }, res => {
      let body = '';
      res.on('data', d => (body += d)).on('end', () => ok({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', no).end();
  });

before(async () => {
  child = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, PORT, NO_OPEN: '1' } });
  await new Promise((ok, no) => {
    child.stdout.on('data', d => String(d).includes('Running') && ok());
    child.on('exit', c => no(new Error('server stopped with ' + c)));
  });
});
after(() => child.kill());

test('serves the page and every script it names, with security headers', async () => {
  const page = await ask('/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-security-policy'], /script-src 'self';/);
  assert.doesNotMatch(page.body, /\son\w+="/, 'inline handlers are blocked by the security rules');
  const files = [...page.body.matchAll(/(?:src|href)="(\/[\w.-]+)"/g)].map(m => m[1]);
  assert.ok(files.length > 8);
  for (const f of files) assert.equal((await ask(f)).status, 200, f);
});

test('does not serve other files', async () => {
  for (const p of ['/server.mjs', '/package.json', '/cache/', '/../package.json']) assert.equal((await ask(p)).status, 404, p);
});

test('refuses requests made through another host name', async () => {
  assert.equal((await ask('/', { headers: { host: 'evil.example' } })).status, 403);
});

test('other websites cannot trigger an update or clear data', async () => {
  for (const p of ['/api/update', '/api/clear']) assert.match((await ask(p, { method: 'POST' })).body, /Invalid request/);
});

test('rejects bad champion names', async () => {
  assert.match((await ask('/api/champion/..%2f..%2fetc')).body, /Invalid champion/);
});
