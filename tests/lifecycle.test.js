const assert = require('node:assert/strict');
const { plan, retryDelay, crashGuard, LIMITS } = require('../lifecycle');

const T = 1_000_000_000;
const env = (o = {}) => ({ now: T, hidden: false, hiddenAt: null, lowPower: false, ...o });
const on = (o = {}) => ({ onScreen: true, wanted: false, loaded: true, leftAt: null, deep: false, ...o });
const off = (ago, o = {}) => on({ onScreen: false, leftAt: T - ago, ...o });

// Launch: only what is on screen loads.
let r = plan([on({ loaded: false }), on({ loaded: false }), on({ onScreen: false, loaded: false }), on({ onScreen: false, loaded: false })], env());
assert.deepEqual(r, { load: [0, 1], release: [], nextCheck: null });
// Hovering a rail icon loads that one ahead of time.
assert.deepEqual(plan([on({ onScreen: false, loaded: false, wanted: true })], env()).load, [0]);
// Nothing starts loading behind a hidden window.
assert.deepEqual(plan([on({ loaded: false })], env({ hidden: true, hiddenAt: T })).load, []);

// Released exactly at the limit, not a millisecond earlier; the next check lands on it.
const { off: OFF, offDeep, hidden: HID, hiddenDeep } = LIMITS.normal;
assert.deepEqual(plan([off(OFF - 1)], env()), { load: [], release: [], nextCheck: 1 });
assert.deepEqual(plan([off(OFF)], env()).release, [0]);
// Deep in a feed: kept much longer, but not forever.
assert.deepEqual(plan([off(OFF, { deep: true })], env()).release, []);
assert.deepEqual(plan([off(offDeep, { deep: true })], env()).release, [0]);
// On-screen columns are never released while the window shows.
assert.deepEqual(plan([on()], env()), { load: [], release: [], nextCheck: null });
// ...and only after the long limit once it is hidden.
assert.deepEqual(plan([on()], env({ hidden: true, hiddenAt: T - HID + 5 })), { load: [], release: [], nextCheck: 5 });
assert.deepEqual(plan([on(), on({ deep: true })], env({ hidden: true, hiddenAt: T - HID })).release, [0]);
assert.deepEqual(plan([on({ deep: true })], env({ hidden: true, hiddenAt: T - hiddenDeep })).release, [0]);
// Low power lets go far sooner.
assert.deepEqual(plan([off(20_000)], env()).release, []);
assert.deepEqual(plan([off(20_000)], env({ lowPower: true })).release, [0]);
// A clock that jumped backwards must not release everything at once.
assert.deepEqual(plan([off(-5000)], env()).release, []);
assert.deepEqual(plan([], env()), { load: [], release: [], nextCheck: null });

assert.deepEqual([1, 2, 3, 4, 5].map((n) => retryDelay(n)), [5000, 15000, 45000, 120000, null]);
assert.equal(retryDelay(1, 429), 60000);
assert.equal(retryDelay(5, 429), null);

const g = crashGuard(3, 1000);
assert.deepEqual([g(0), g(1), g(2), g(3)], [true, true, true, false]);
assert.equal(g(1500), true); // old crashes age out
console.log('lifecycle ok');
