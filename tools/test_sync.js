// Checks for how two devices' shopping lists merge.
//   node tools/test_sync.js
const assert = require('assert');
const { merge } = require('../sync.js');
const DAY = 864e5, now = 100 * DAY;
let failed = 0;
function test(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } }
const both = (a, b) => { const x = merge(a, b, now).log, y = merge(b, a, now).log; assert.deepEqual(x, y, 'order must not matter'); return x; };

test('changes to different entries both survive', () =>
  assert.deepEqual(both({ 'c:milk': [now, { a: 1 }] }, { 'c:eggs': [now, { a: 1 }] }), { 'c:milk': [now, { a: 1 }], 'c:eggs': [now, { a: 1 }] }));
test('the later change to one entry wins, removal included', () => {
  assert.deepEqual(both({ 'c:milk': [now, null] }, { 'c:milk': [now - 5, { a: 1 }] }), { 'c:milk': [now, null] });
  assert.deepEqual(both({ 'c:milk': [now - 9, null] }, { 'c:milk': [now - 5, { a: 1 }] }), { 'c:milk': [now - 5, { a: 1 }] });
});
test('the same moment settles the same way on both devices', () => both({ 'r:pie': [now, { scale: 1 }] }, { 'r:pie': [now, { scale: 2 }] }));
test('old removals are forgotten, old entries are not', () =>
  assert.deepEqual(both({ 'x:1': [now - 61 * DAY, null], 'x:2': [now - 61 * DAY, { line: 'milk' }] }, {}), { 'x:2': [now - 61 * DAY, { line: 'milk' }] }));
test('says which side was behind', () => {
  const a = { 'x:1': [now, { line: 'milk' }] };
  assert.deepEqual([merge(a, {}, now).news, merge(a, {}, now).owed], [false, true]);
  assert.deepEqual([merge({}, a, now).news, merge({}, a, now).owed], [true, false]);
  assert.deepEqual([merge(a, { ...a }, now).news, merge(a, { ...a }, now).owed], [false, false]);
});
process.exit(failed ? 1 : 0);
