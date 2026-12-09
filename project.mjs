import { badge, button, cell, cents, field, form, get, money, requiredText, requireThat, select, summary, table, whole } from './ui.mjs';

export const slug = 'vendor-bid-comparison';
const deadline = 8;
export function seed() {
  return { items: [
    { id: 'lamp', name: 'Desk lamp', qty: 8, spec: 'Adjustable arm' },
    { id: 'mat', name: 'Desk mat', qty: 12, spec: '600 × 300 mm' },
    { id: 'rack', name: 'File rack', qty: 4, spec: 'Three tiers' },
  ], offers: [
    { id: 'OAK', name: 'Oak Desk Supply', prices: { lamp: 4200, mat: 1250, rack: 2650 }, delivery: 4500, lead: 5 },
    { id: 'WORK', name: 'Workroom Goods', prices: { lamp: 3800, mat: 1350 }, delivery: 2500, lead: 4 },
    { id: 'DAY', name: 'Dayline Office', prices: { lamp: 4000, mat: 1300, rack: 2600 }, delivery: 3800, lead: 11 },
  ], award: null };
}
export function evaluate(state, offer) {
  const missing = state.items.filter(item => !Object.hasOwn(offer.prices, item.id)).map(item => item.name);
  const total = state.items.reduce((sum, item) => sum + item.qty * (offer.prices[item.id] || 0), offer.delivery);
  return { offer, missing, total };
}
export function ranked(state) {
  return state.offers.map(offer => evaluate(state, offer)).sort((a, b) =>
    Boolean(a.missing.length) - Boolean(b.missing.length) || a.total - b.total || a.offer.lead - b.offer.lead);
}
export function apply(state, action, input) {
  const offer = get(state.offers, input.offer, 'vendor');
  if (action === 'price') {
    const item = get(state.items, input.item, 'line item');
    offer.prices[item.id] = cents(input.price, 'Unit price');
    return `Price recorded for ${item.name} at ${offer.name}.`;
  }
  if (action === 'delivery') {
    const cost = cents(input.cost, 'Delivery cost', 0);
    const lead = whole(input.lead, 'Lead time', 1, 365);
    offer.delivery = cost;
    offer.lead = lead;
    return `Delivery updated for ${offer.name}.`;
  }
  requireThat(action === 'award', 'Choose an available action.');
  requireThat(!state.award, 'The award is already recorded.');
  const evaluation = evaluate(state, offer);
  requireThat(!evaluation.missing.length, 'Complete every required line before awarding.');
  const reason = requiredText(input.reason, 'Award rationale', 180);
  state.award = { vendor: offer.name, total: evaluation.total, lead: offer.lead, reason,
    lines: state.items.map(item => ({ name: item.name, qty: item.qty, unit: offer.prices[item.id] })), delivery: offer.delivery };
  return `Award recorded for ${offer.name}.`;
}
export function view(state) {
  const all = ranked(state);
  const complete = all.filter(row => !row.missing.length);
  const options = state.offers.map(row => [row.id, row.name]);
  return {
    facts: [['Complete offers', complete.length], ['Lowest delivered', complete.length ? money(complete[0].total) : 'Pending'], ['Target lead time', `${deadline} days`]],
    panels: [
      { title: 'Delivered-price comparison', wide: true, hint: 'Complete quotes rank by delivered price, then shorter lead time.',
        content: table(['Vendor', ...state.items.map(item => item.name), 'Delivery', 'Delivered', 'Lead time', 'Eligibility'],
          all.map(({ offer, total, missing }) => [
            cell(offer.name), ...state.items.map(item => offer.prices[item.id] ? money(offer.prices[item.id]) : 'Missing'),
            money(offer.delivery), missing.length ? 'Partial ' + money(total) : money(total),
            offer.lead + (offer.lead > deadline ? ' days · over target' : ' days'),
            missing.length ? `Missing ${cell(missing.join(', '))}` : badge('Complete'),
          ])) },
      { title: 'Edit vendor quote', content: form('price', [
        select('offer', 'Vendor', options), select('item', 'Required line', state.items.map(item => [item.id, item.name])),
        field('price','Unit price', { type:'number',min:.01,step:.01 }),
      ], 'Save line price') + form('delivery', [
        select('offer', 'Delivery vendor', options), field('cost', 'Delivery cost', { type:'number',min:0,step:.01,value:0 }),
        field('lead','Lead time (days)', { type:'number',min:1 }),
      ], 'Save delivery') },
      { title: 'Award record', hint: 'An award preserves the delivered quote and the decision rationale.',
        content: state.award ? summary([['Awarded vendor', state.award.vendor], ['Delivered price', money(state.award.total)],
          ['Lead time', state.award.lead + ' days'], ['Rationale', state.award.reason]]) + `<div class="toolbar">${button('export', 'Download award CSV')}</div>` :
          form('award', [select('offer', 'Award vendor', options), field('reason', 'Award rationale')], 'Record award') },
      { title: 'Purchase requirements', wide: true, content: table(['Item', 'Quantity', 'Specification'],
        state.items.map(item => [cell(item.name), item.qty, cell(item.spec)])) },
    ],
  };
}
export function exportRows(state) {
  requireThat(state.award, 'Record an award before exporting.');
  const a = state.award;
  return { name: 'award-record', rows: [['Vendor', a.vendor], ['Delivered cents', a.total], ['Lead days', a.lead], ['Rationale', a.reason],
    ['Delivery cents', a.delivery], ['Item', 'Quantity', 'Unit cents'], ...a.lines.map(item => [item.name, item.qty, item.unit])] };
}
