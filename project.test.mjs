import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, deadline, evaluate, exportRows, isValidState, ranked, seed, view } from './project.mjs';
import { prng } from './prng.mjs';

const ids = state => ranked(state).map(row => row.offer.id);

test('delivered cost is quantity x unit price plus delivery', () => {
  const state = seed();
  // OAK: 8 x 42.00 + 12 x 12.50 + 4 x 26.50 + 45.00 = 637.00
  assert.equal(evaluate(state, state.offers[0]).total, 63700);
  assert.equal(evaluate(state, state.offers[2]).total, 61800);
});

test('a cheaper bid over the lead-time target ranks after an on-time bid', () => {
  const state = seed();
  assert.ok(state.offers[2].lead > deadline);
  assert.deepEqual(ids(state), ['OAK', 'DAY', 'WORK']); // DAY is $19 cheaper but 11 days
  apply(state, 'delivery', { offer: 'DAY', cost: '38.00', lead: 8 }); // exactly on target counts as on time
  assert.deepEqual(ids(state), ['DAY', 'OAK', 'WORK']);
});

test('ties break on lead time, then vendor id', () => {
  const state = seed();
  apply(state, 'delivery', { offer: 'DAY', cost: '57.00', lead: 5 }); // DAY total 637.00 = OAK, same lead
  assert.equal(evaluate(state, state.offers[2]).total, 63700);
  assert.deepEqual(ids(state).slice(0, 2), ['DAY', 'OAK']);
  apply(state, 'delivery', { offer: 'DAY', cost: '57.00', lead: 6 });
  assert.deepEqual(ids(state).slice(0, 2), ['OAK', 'DAY']);
});

test('missing quotes cannot win and award snapshot survives vendor edit', () => {
  const state = seed();
  assert.throws(() => apply(state, 'award', { offer: 'WORK', reason: 'Lower' }), /every required line/);
  assert.throws(() => apply(state, 'nominate', { id: 'WORK' }), /every required line/);
  apply(state, 'price', { offer: 'WORK', item: 'rack', price: '25.00' });
  assert.equal(ids(state)[0], 'WORK');
  apply(state, 'award', { offer: 'WORK', reason: 'Lowest complete and on time' });
  const copy = exportRows(state);
  apply(state, 'delivery', { offer: 'WORK', cost: '0', lead: 1 });
  apply(state, 'price', { offer: 'WORK', item: 'lamp', price: '1.00' });
  assert.deepEqual(exportRows(state), copy);
  assert.throws(() => apply(state, 'award', { offer: 'OAK', reason: 'Changed our mind entirely' }), /already recorded/);
});

test('awarding anything but the top bid needs a real rationale', () => {
  const state = seed();
  assert.throws(() => apply(state, 'award', { offer: 'DAY', reason: 'Cheaper' }), /not the top-ranked bid/);
  apply(state, 'award', { offer: 'DAY', reason: 'Lamps needed for the January fit-out, not December' });
  assert.equal(exportRows(state).rows[3][1], 'No');
});

test('award CSV is in dollars with line totals', () => {
  const state = seed();
  apply(state, 'award', { offer: 'OAK', reason: 'Top bid' });
  assert.deepEqual(exportRows(state).rows, [
    ['Vendor', 'Oak Desk Supply'], ['Delivered total (USD)', '637.00'], ['Lead days', 5], ['Top-ranked bid', 'Yes'],
    ['Rationale', 'Top bid'], ['Delivery (USD)', '45.00'], ['Item', 'Quantity', 'Unit price (USD)', 'Line total (USD)'],
    ['Desk lamp', 8, '42.00', '336.00'], ['Desk mat', 12, '12.50', '150.00'], ['File rack', 4, '26.50', '106.00'],
  ]);
  assert.throws(() => exportRows(seed()), /Record an award/);
});

test('input validation for prices, delivery and lead time', () => {
  const state = seed();
  assert.throws(() => apply(state, 'price', { offer: 'OAK', item: 'lamp', price: '0' }), /at least \$0\.01/);
  assert.throws(() => apply(state, 'price', { offer: 'OAK', item: 'nope', price: '1.00' }), /line item/);
  assert.throws(() => apply(state, 'delivery', { offer: 'OAK', cost: '-1', lead: 3 }), /two decimal/);
  assert.throws(() => apply(state, 'delivery', { offer: 'OAK', cost: '1.00', lead: 0 }), /Lead time/);
  assert.throws(() => apply(state, 'award', { offer: 'OAK', reason: '' }), /rationale/);
  assert.deepEqual(state, seed());
});

test('view marks the lowest unit bid per line and escapes vendor text', () => {
  const state = seed();
  state.offers[0].name = '<b>Oak</b>';
  const html = view(state);
  assert.ok(!html.includes('<b>Oak'));
  assert.ok(html.includes('Best on-time bid'));
});

test('view escapes quantities and lead times from saved state', () => {
  const state = seed();
  state.items[0].qty = '<img src=x onerror=alert(1)>';
  state.offers[0].lead = '<img src=x onerror=alert(2)>';
  const html = view(state);
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;'));
});

test('rationale length counts Unicode characters, not UTF-16 code units', () => {
  const state = seed();
  assert.throws(() => apply(state, 'award', { offer: 'DAY', reason: '😀'.repeat(10) }), /not the top-ranked bid/);
  apply(state, 'award', { offer: 'DAY', reason: '😀'.repeat(20) });
  assert.equal(state.award.topRanked, false);
});

test('malformed inputs and unknown actions fail validation instead of throwing TypeError', () => {
  assert.throws(() => apply(seed(), 'open-bid', {}), /available vendor/);
  assert.throws(() => apply(seed(), 'open-bid', null), /available vendor/);
  assert.throws(() => apply(seed(), 'open-bid', { id: 'OAK' }), /line item/);
  assert.throws(() => apply(seed(), 'bogus', {}), /available action/);
  assert.throws(() => apply(seed(), null, {}), /available action/);
  assert.throws(() => apply(seed(), 'award', null), /available vendor/);
});

test('saved state validation accepts real states and rejects corrupt or legacy shapes', () => {
  assert.equal(isValidState(seed()), true);
  const edited = seed();
  apply(edited, 'open-bid', { id: 'OAK:lamp' });
  assert.equal(isValidState(edited), true);
  const awarded = seed();
  apply(awarded, 'award', { offer: 'OAK', reason: 'Top bid' });
  assert.equal(isValidState(awarded), true);
  for (const bad of [null, {}, { ...seed(), items: null }, { ...seed(), offers: {} },
    { ...seed(), offers: [{ ...seed().offers[0], prices: null }] },
    { ...seed(), award: { vendor: 'Oak Desk Supply' } }]) {
    assert.equal(isValidState(bad), false, JSON.stringify(bad).slice(0, 80));
  }
  const legacy = seed();
  apply(legacy, 'award', { offer: 'OAK', reason: 'Top bid' });
  delete legacy.award.topRanked;
  assert.equal(isValidState(legacy), false);
});

test('property: the top-ranked bid is always complete when any complete bid exists and never beaten on the sort keys', () => {
  for (let run = 1; run <= 300; run++) {
    const random = prng(run);
    const state = seed();
    for (const offer of state.offers) {
      for (const item of state.items) {
        if (random() < 0.15) delete offer.prices[item.id];
        else offer.prices[item.id] = 100 + Math.floor(random() * 9000);
      }
      offer.delivery = Math.floor(random() * 8000);
      offer.lead = 1 + Math.floor(random() * 15);
    }
    const list = ranked(state);
    const total = offer => state.items.reduce((sum, item) => sum + item.qty * (offer.prices[item.id] || 0), offer.delivery);
    for (const row of list) assert.equal(row.total, total(row.offer));
    if (list.some(row => !row.missing.length)) assert.equal(list[0].missing.length, 0, `run ${run}`);
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1], list[i]];
      const key = r => [r.missing.length ? 1 : 0, r.onTime ? 0 : 1, r.total, r.offer.lead];
      const k = key(a).findIndex((v, j) => v !== key(b)[j]);
      assert.ok(k === -1 ? a.offer.id < b.offer.id : key(a)[k] < key(b)[k], `run ${run}: ${a.offer.id} before ${b.offer.id}`);
    }
  }
});
