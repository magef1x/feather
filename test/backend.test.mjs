import test from 'node:test';
import assert from 'node:assert/strict';
import { connect, cached } from '../app/backend.js';

const seen = [];
const backend = connect({
  version: '9.9.9',
  http: async url => {
    seen.push(url);
    throw 'offline';
  },
  live: async () => null,
  onTop: () => {},
  hotkey: async () => {},
});

test('checks input before asking the network', async () => {
  await assert.rejects(backend.ask('champion/../../etc'), /Invalid champion/);
  await assert.rejects(backend.ask('champion/ahri/vs yasuo'), /Invalid champion/);
  await assert.rejects(backend.ask('nothing/ahri'), /Not found/);
  await assert.rejects(backend.ask('player', { name: 'x' }), /Player not found/);
  assert.equal(seen.length, 0);
});

test('unknown filters fall back to safe defaults', async () => {
  await assert.rejects(
    backend.ask('champion/ahri/yasuo', { tier: 'x&y=1', region: 'all', patch: '1;2', lane: 'middle' }),
    /Could not reach Lolalytics/,
  );
  assert.equal(seen.pop(), 'https://lolalytics.com/lol/ahri/vs/yasuo/build/?tier=emerald_plus&lane=middle&vslane=middle');
});

test('says which service is unreachable', async () => {
  await assert.rejects(backend.ask('player', { name: 'a', tag: 'b', region: 'tr' }), /Could not reach OP.GG/);
});

test('no running game is not an error', async () => {
  assert.deepEqual(await backend.ask('live'), { data: { on: false } });
});

test('cache: one request at a time, old data when the source is down', async () => {
  let n = 0;
  const load = async () => ++n;
  const [a, b] = await Promise.all([cached('k', 1000, load), cached('k', 1000, load)]);
  assert.equal(a.data + b.data, 2);
  const old = await cached('k', -1, async () => {
    throw new Error('down');
  });
  assert.deepEqual([old.data, old.stale], [1, true]);
});
