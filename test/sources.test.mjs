import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, parseReply } from '../app/sources.js';

test('decode follows base-36 references, shared objects and cycles', () => {
  const objs = [{ row: '1', cid: '2', self: '0' }, { wr: '3', tags: '4' }, 103, 52.9, ['5', '5'], 'S+'];
  const [a] = decode(`<html><script type="qwik/json">${JSON.stringify({ objs })}</script></html>`);
  assert.equal(a.cid, 103);
  assert.deepEqual(a.row, { wr: 52.9, tags: ['S+', 'S+'] });
  assert.equal(a.self, a);
});

test('decode explains a page without data', () => {
  assert.throws(() => decode('<html></html>'), /No data found/);
});

test('parseReply reads nested classes, lists, strings and nulls', () => {
  const text =
    'class R: data\nclass D: name,tier,list\nclass T: tier,lp\n\nR(D("a \\"b\\" (c), [d]",T("GOLD",-4),[T(null,1.5),T("IRON",true)]))';
  assert.deepEqual(parseReply(text), {
    data: {
      name: 'a "b" (c), [d]',
      tier: { tier: 'GOLD', lp: -4 },
      list: [
        { tier: null, lp: 1.5 },
        { tier: 'IRON', lp: true },
      ],
    },
  });
});

test('parseReply rejects a cut-off reply', () => {
  assert.throws(() => parseReply('class R: data\n\nR([1,2'), /unexpected reply/);
});
