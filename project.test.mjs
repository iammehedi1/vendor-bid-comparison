import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, evaluate, exportRows, ranked, seed } from './project.mjs';

test('delivered cost includes quantity and fees, tie uses lead time', () => {
  const state = seed();
  assert.equal(evaluate(state, state.offers[0]).total, 63700);
  assert.deepEqual(ranked(state).map(row => row.offer.id), ['DAY','OAK','WORK']);
  state.offers[2].delivery += 1900;
  assert.equal(ranked(state)[0].offer.id, 'OAK');
});
test('missing quotes cannot win and award snapshot survives vendor edit', () => {
  const state = seed();
  assert.throws(() => apply(state, 'award', { offer:'WORK', reason:'Lower' }), /every required line/);
  apply(state, 'price', { offer:'WORK', item:'rack', price:'25.00' });
  apply(state, 'award', { offer:'WORK', reason:'Lowest complete and on time' });
  const copy = exportRows(state);
  apply(state, 'delivery', { offer:'WORK', cost:'0', lead:1 });
  assert.deepEqual(exportRows(state), copy);
});
