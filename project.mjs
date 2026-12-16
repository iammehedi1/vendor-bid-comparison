import { badge, button, cell, cents, field, form, get, money, requiredText, requireThat, select, summary, table, whole } from './ui.mjs';

export const slug = 'vendor-bid-comparison';
export const deadline = 8; // target lead time in days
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
export function isValidState(state) {
  const int = value => Number.isSafeInteger(value);
  return Boolean(state) && typeof state === 'object' &&
    Array.isArray(state.items) &&
    state.items.every(item => item && typeof item === 'object' && typeof item.id === 'string' &&
      typeof item.name === 'string' && typeof item.spec === 'string' && int(item.qty) && item.qty >= 0) &&
    Array.isArray(state.offers) &&
    state.offers.every(offer => offer && typeof offer === 'object' && typeof offer.id === 'string' &&
      typeof offer.name === 'string' && offer.prices && typeof offer.prices === 'object' && !Array.isArray(offer.prices) &&
      Object.values(offer.prices).every(value => int(value) && value >= 0) &&
      int(offer.delivery) && offer.delivery >= 0 && int(offer.lead) && offer.lead >= 1 && offer.lead <= 365) &&
    (state.award === null || state.award === undefined || (
      typeof state.award === 'object' && typeof state.award.vendor === 'string' &&
      int(state.award.total) && int(state.award.delivery) && int(state.award.lead) &&
      typeof state.award.reason === 'string' && typeof state.award.topRanked === 'boolean' &&
      Array.isArray(state.award.lines) &&
      state.award.lines.every(line => line && typeof line === 'object' && typeof line.name === 'string' &&
        int(line.qty) && int(line.unit))));
}
export function evaluate(state, offer) {
  const missing = state.items.filter(item => !Object.hasOwn(offer.prices, item.id)).map(item => item.name);
  const total = state.items.reduce((sum, item) => sum + item.qty * (offer.prices[item.id] || 0), offer.delivery);
  return { offer, missing, total, onTime: offer.lead <= deadline };
}
// Complete bids first, then on-time bids, then delivered price, lead time and vendor id (so ties are stable).
export function ranked(state) {
  return state.offers.map(offer => evaluate(state, offer)).sort((a, b) =>
    Boolean(a.missing.length) - Boolean(b.missing.length) || b.onTime - a.onTime || a.total - b.total ||
    a.offer.lead - b.offer.lead || a.offer.id.localeCompare(b.offer.id));
}
export function apply(state, action, input) {
  input ??= {};
  if (action === 'open-bid') {
    const [vendor, code] = String(input.id ?? '').split(':');
    const offer = get(state.offers, vendor, 'vendor');
    const item = get(state.items, code, 'line item');
    state.editBid = { offer: offer.id, item: item.id };
    return `Editing ${item.name} from ${offer.name}.`;
  }
  if (action === 'nominate') {
    const offer = get(state.offers, input.id, 'vendor');
    requireThat(!evaluate(state, offer).missing.length, 'Complete every required line before awarding.');
    state.awardCandidate = offer.id;
    return `Selected ${offer.name}. Enter the award rationale.`;
  }
  requireThat(action === 'price' || action === 'delivery' || action === 'award', 'Choose an available action.');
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
  requireThat(!state.award, 'The award is already recorded.');
  const evaluation = evaluate(state, offer);
  requireThat(!evaluation.missing.length, 'Complete every required line before awarding.');
  const reason = requiredText(input.reason, 'Award rationale', 180);
  const best = ranked(state)[0];
  if (best.offer.id !== offer.id) requireThat([...reason].length >= 20, `${offer.name} is not the top-ranked bid; give a rationale of at least 20 characters.`);
  state.award = { vendor: offer.name, total: evaluation.total, lead: offer.lead, reason, topRanked: best.offer.id === offer.id,
    lines: state.items.map(item => ({ name: item.name, qty: item.qty, unit: offer.prices[item.id] })), delivery: offer.delivery };
  return `Award recorded for ${offer.name}.`;
}
export function view(state) {
  const ranking=ranked(state), complete=ranking.filter(row=>!row.missing.length);
  const options=state.offers.map(row=>[row.id,row.name]);
  const columns=['Requirement',...ranking.map(({offer})=>offer.name)];
  const rows=state.items.map(item=>{
    const quoted=ranking.filter(({offer})=>Object.hasOwn(offer.prices,item.id));
    const minimum=Math.min(...quoted.map(({offer})=>offer.prices[item.id]));
    return [`<strong>${cell(item.name)}</strong><small>${cell(item.qty)} units · ${cell(item.spec)}</small>`,
      ...ranking.map(({offer})=>{
        const price=offer.prices[item.id];
        return `<div class="${price===minimum?'row-low':''}">${button('open-bid',price?money(price):'Add missing price',`${offer.id}:${item.id}`)}
          <small>${price===minimum?'Lowest unit bid':price?'Per unit':'Required'}</small></div>`;
      })];
  });
  rows.push(['Delivery cost',...ranking.map(({offer})=>money(offer.delivery))]);
  rows.push(['Delivered total',...ranking.map(({offer,missing,total})=>`<strong>${missing.length?'Partial ':''}${money(total)}</strong>
    <small>${cell(offer.lead)} days${offer.lead>deadline?' · over target':''}</small>`)]);
  rows.push(['Eligible to award',...ranking.map(({offer,missing})=>missing.length?`Missing ${cell(missing.join(', '))}`:
    `${badge(complete[0]?.offer.id===offer.id?(complete[0].onTime?'Best on-time bid':'Best complete bid'):offer.lead>deadline?'Complete, late':'Complete')}${state.award?'':button('nominate','Select vendor',offer.id)}`)]);
  return `<header class="sourcing"><div><h1>Office supply bids</h1><p>Compare the same basket across suppliers. Target delivery is ${deadline} days.</p></div></header>
    <section class="price-matrix" aria-labelledby="matrix-title"><header><h2 id="matrix-title">Bid comparison matrix</h2><span>Unit prices in USD</span></header>
      ${table(columns,rows)}<p class="muted">Complete bids rank first, on-time bids (${deadline} days or less) ahead of late ones, then by delivered price; shorter lead time breaks a tie. Awarding anything but the top bid needs a 20-character rationale.</p></section>
    <div class="sourcing-actions"><section class="edit-bid"><h2>Update a bid</h2>
      ${form('price',[select('offer','Vendor',options,state.editBid?.offer),select('item','Required line',state.items.map(item=>[item.id,item.name]),state.editBid?.item),
      field('price','Unit price',{type:'number',min:.01,step:.01})],'Save line price')}
      <details><summary>Change delivery cost or lead time</summary>${form('delivery',[select('offer','Delivery vendor',options),
        field('cost','Delivery cost',{type:'number',min:0,step:.01,value:0}),field('lead','Lead time (days)',{type:'number',min:1})],'Save delivery')}</details>
    </section><section id="award" class="award"><h2>Award record</h2>
    ${state.award?summary([['Awarded vendor',state.award.vendor],['Delivered price',money(state.award.total)],['Lead time',state.award.lead+' days'],['Rationale',state.award.reason]])+
       `<div class="toolbar">${button('export','Download award CSV')}</div>`
       :form('award',[select('offer','Award vendor',options,state.awardCandidate),field('reason','Award rationale')],'Record award')}</section></div>`;
}

export function exportRows(state) {
  requireThat(state.award, 'Record an award before exporting.');
  const a = state.award;
  const usd = value => (value / 100).toFixed(2);
  return { name: 'award-record', rows: [['Vendor', a.vendor], ['Delivered total (USD)', usd(a.total)], ['Lead days', a.lead],
    ['Top-ranked bid', a.topRanked === false ? 'No' : 'Yes'], ['Rationale', a.reason], ['Delivery (USD)', usd(a.delivery)],
    ['Item', 'Quantity', 'Unit price (USD)', 'Line total (USD)'], ...a.lines.map(item => [item.name, item.qty, usd(item.unit), usd(item.qty * item.unit)])] };
}
