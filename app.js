import { foods, meals } from './catalog.js';

const key = 'daily-plate-v1';
const blank = () => ({ version: 1, plans: {}, checked: {}, logs: [], target: null });
const labels = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' };
const slots = Object.keys(labels);
const view = document.querySelector('#view');
const status = document.querySelector('#status');
let data = blank();
let tab = 'log';
let logDate = day();
let selectedFood = null;
let query = '';
let selectedSlot = 'breakfast';
let editing = null;
let openSwap = null;

function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

function pretty(date) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(date + 'T12:00:00'));
}

const number = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(value);
const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);

function validBackup(value) {
  return isRecord(value) && value.version === 1 &&
    (value.target === null || (Number.isFinite(value.target) && value.target > 0 && value.target <= 200)) &&
    isRecord(value.plans) && Object.entries(value.plans).every(([date, plan]) =>
      isDate(date) && isRecord(plan) && slots.every(slot => meals[slot].some(item => item[0] === plan[slot]))) &&
    isRecord(value.checked) && Object.entries(value.checked).every(([date, list]) =>
      isDate(date) && Array.isArray(list) && list.every(item => typeof item === 'string')) &&
    Array.isArray(value.logs) && value.logs.every(entry =>
      isRecord(entry) && typeof entry.id === 'string' && isDate(entry.date) && slots.includes(entry.slot) &&
      Number.isFinite(entry.amount) && entry.amount > 0 && entry.amount <= 5000 &&
      (entry.food === 'custom' ? typeof entry.name === 'string' && entry.name.trim().length > 0 &&
        entry.name.length <= 80 && ['g', 'piece', 'serving'].includes(entry.unit) : Object.hasOwn(foods, entry.food))) &&
    new Set(value.logs.map(entry => entry.id)).size === value.logs.length;
}

try {
  const saved = localStorage.getItem(key);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!validBackup(parsed)) throw new Error('Invalid data');
    data = parsed;
  }
} catch {
  status.textContent = 'Saved data could not be opened. You can restore a backup in Settings.';
}

function save(next, message) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
    data = next;
    status.textContent = message;
    render();
    return true;
  } catch {
    status.textContent = 'Changes could not be saved. Check available storage and try again.';
  }
}

function choices(slot, date) {
  const count = Object.entries(data.plans).filter(([savedDay, plan]) =>
    savedDay !== date && savedDay.slice(0, 7) === date.slice(0, 7) && plan.dinner === 'chicken').length;
  return meals[slot].filter(([id]) => id !== 'chicken' || count < 2).map(([id]) => foods[id]);
}

function planFor(date) {
  if (data.plans[date]) return data.plans[date];
  return Object.fromEntries(slots.map((slot, index) => {
    const items = choices(slot, date).filter(food => food.id !== 'chicken');
    const rotation = Number(date.slice(-2)) + index;
    const within = items.filter(food => !data.target || food.nutrition[0] <= data.target);
    const options = within.length ? within : [...items].sort((a, b) => a.nutrition[0] - b.nutrition[0]).slice(0, 1);
    return [slot, options[rotation % options.length].id];
  }));
}

function nutrition(values) {
  return ['g carbs', 'kcal', 'g protein', 'g fat', 'g fibre'].map((label, index) =>
    '<span><b>' + number(values[index]) + '</b> ' + label + '</span>').join('');
}

function renderPlan(date) {
  const plan = planFor(date);
  return `<div class="heading"><div><h2>Tomorrow’s menu</h2><p>${pretty(date)} · For one person</p></div>
    <div class="actions">${data.plans[date] ? '<span class="fine">Plan saved</span>' : '<button class="primary" data-action="save-plan">Save plan</button>'}
    <button class="secondary" data-tab="shop">View groceries</button></div></div>
    <div class="grid">${slots.map(slot => {
      const food = foods[plan[slot]];
      const over = data.target && food.nutrition[0] > data.target;
      return `<article class="card"><div class="eyebrow">${labels[slot]} <span>${food.region}</span></div>
        <h3>${food.name}</h3><p class="portion">Reference portion · 1 ${food.unit}</p>
        <p class="nutrition">${nutrition(food.nutrition)}</p>
        ${over ? '<p class="notice">Above your saved carb target.</p>' : ''}
        <button class="secondary" data-action="swap" data-slot="${slot}" aria-expanded="${openSwap === slot}">Swap meal</button>
        ${openSwap === slot ? `<div class="options">${choices(slot, date).sort((a, b) => {
          const overTarget = item => Boolean(data.target && item.nutrition[0] > data.target);
          return Number(overTarget(a)) - Number(overTarget(b));
        }).filter(item => item.id !== food.id).map(item =>
          `<button data-action="choose" data-slot="${slot}" data-food="${item.id}">${item.name}
          <small>${item.nutrition[0]} g carbs${data.target && item.nutrition[0] > data.target ? ' · Above target' : ''}</small></button>`).join('')}</div>` : ''}
      </article>`;
    }).join('')}</div><p class="fine">Nutrition figures are starter estimates for a reference serving. Recipes and portions change the totals.</p>`;
}

function renderShop(date) {
  const plan = Object.values(planFor(date)).map(id => foods[id]);
  const list = {};
  const counted = ['Eggs'];
  for (const food of plan) {
    for (const [name, amount] of Object.entries(food.groceries)) list[name] = (list[name] || 0) + amount;
  }
  const checked = data.checked[date] || [];
  const entries = Object.entries(list).sort(([a], [b]) => a.localeCompare(b));
  return `<div class="heading"><div><h2>Groceries &amp; prep</h2><p>${pretty(date)} · For one person</p></div></div>
    <div class="grid"><article class="card"><h3>Shopping list</h3><p class="portion">Check off items you already have or buy.</p>
    ${entries.map(([name, amount]) => `<label class="check"><input type="checkbox" data-grocery="${escape(name)}" ${checked.includes(name) ? 'checked' : ''}>
    <span>${escape(name)}</span><small>${amount}${counted.includes(name) ? ' pc' : ' g'}</small></label>`).join('')}
    <p class="fine">Also check your usual oil, spices and seasonings.</p></article>
    <article class="card"><h3>Prep tonight</h3><ul>${[...new Set(plan.map(food => food.prep).filter(Boolean))].map(prep => '<li>' + prep + '</li>').join('')}</ul></article></div>`;
}

const aliases = {
  okra: 'bhindi ladies finger bendakaya fry curry',
  'egg-curry': 'guddu kodi guddu pulusu curry',
  dal: 'spinach dal palak palak dal lentils',
  'bottle-gourd': 'lauki bottle gourd curry',
  'plain-curd': 'yogurt yoghurt perugu dahi',
  egg: 'guddu anda',
  'idli-piece': 'idly',
  rotte: 'jowar roti jonna rotte',
};
const searchable = Object.values(foods).sort((a, b) => a.name.localeCompare(b.name));
const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function searchResults() {
  const term = normalize(query);
  const recent = [...new Set([...data.logs].reverse().map(entry => entry.food))]
    .filter(id => Object.hasOwn(foods, id)).slice(0, 4);
  const matches = term ? searchable.filter(food => {
    const terms = normalize(food.name + ' ' + (aliases[food.id] || ''));
    return term.split(' ').every(word => terms.includes(word));
  }).sort((a, b) => Number(normalize(b.name).startsWith(term)) - Number(normalize(a.name).startsWith(term))
    || Number(['g', 'piece'].includes(b.unit)) - Number(['g', 'piece'].includes(a.unit))) :
    (recent.length ? recent : ['egg', 'idli-piece', 'rice', 'okra']).map(id => foods[id]);
  return `<p class="result-caption">${term ? (matches.length ? matches.length + ' matches' : 'No matches') : recent.length ? 'Recently logged' : 'Common foods'}</p>
    <div class="results">${matches.map(food => `<button type="button" class="result" data-action="pick-food" data-food="${food.id}">
      <strong>${food.name}</strong><small>${food.nutrition[0]} g carbs / ${food.amount} ${food.unit}</small>
    </button>`).join('')}</div>
    <button type="button" class="secondary custom-food" data-action="pick-food" data-food="custom">Add custom food</button>`;
}

function focusSearch() {
  document.querySelector('#food-search')?.focus();
}

function scaledNutrition(food, amount) {
  return food.nutrition.map(value => value * amount / food.amount);
}

function totalsFor(entries) {
  return entries.reduce((total, entry) => {
    const food = foods[entry.food];
    if (food) scaledNutrition(food, entry.amount).forEach((value, index) => { total[index] += value; });
    return total;
  }, [0, 0, 0, 0, 0]);
}

function previousMeal(slot) {
  const previous = data.logs.reduce((date, entry) =>
    entry.slot === slot && entry.date < logDate && entry.date > date ? entry.date : date, '');
  return data.logs.filter(entry => entry.slot === slot && entry.date === previous);
}

function renderDiary(entries) {
  return slots.map(slot => {
    const items = entries.filter(entry => entry.slot === slot);
    const known = items.filter(entry => entry.food !== 'custom');
    const previous = previousMeal(slot);
    const planned = data.plans[logDate]?.[slot];
    return `<section class="card meal-card"><div class="meal-heading"><div>
      <h3>${labels[slot]}</h3>
      ${known.length ? `<p>${number(totalsFor(known)[0])} g estimated carbs</p>` : ''}
    </div><button class="secondary" data-action="add-slot" data-slot="${slot}" aria-label="Add food to ${labels[slot]}">+ Add food</button></div>
    ${items.length ? '' : '<p class="portion">No food logged.</p>'}
    ${items.map(entry => {
      const item = foods[entry.food];
      return `<div class="entry diary-entry"><div><strong>${escape(item?.name || entry.name)}</strong>
        <p>${number(entry.amount)} ${item?.unit || entry.unit}
          · ${item ? number(scaledNutrition(item, entry.amount)[0]) + ' g carbs' : 'Nutrition unavailable'}</p></div>
        <div class="actions"><button class="secondary" data-action="edit" data-id="${escape(entry.id)}">Edit</button>
        <button class="secondary" data-action="delete" data-id="${escape(entry.id)}">Remove</button></div></div>`;
    }).join('')}
    ${!items.length && (previous.length || planned) ? `<div class="actions meal-shortcuts">
      ${planned ? `<button class="secondary" data-action="pick-food" data-food="${planned}" data-slot="${slot}">Use planned meal</button>` : ''}
      ${previous.length ? `<button class="secondary" data-action="repeat" data-slot="${slot}">Repeat last ${labels[slot].toLowerCase()}</button>` : ''}
    </div>` : ''}
    </section>`;
  }).join('');
}

function renderLog() {
  const entries = data.logs.filter(entry => entry.date === logDate);
  const existing = entries.find(entry => entry.id === editing);
  const food = foods[selectedFood];
  const total = totalsFor(entries);
  const lastPortion = [...data.logs].reverse().find(entry => entry.food === selectedFood)?.amount;
  return `<div class="heading log-heading"><div><p class="log-date">${pretty(logDate)}</p><h1>${logDate === day() ? 'Today' : 'Food diary'}</h1></div>
    <label class="date-control">Log date <input id="log-date" type="date" value="${logDate}" max="${day()}"></label></div>
    <div class="grid log-grid"><article class="card log-card">
    <div class="day-summary" aria-label="Daily nutrition">
      <span><strong>${number(total[0])}</strong> g carbs</span><span><strong>${number(total[1])}</strong> kcal</span>
      <span><strong>${number(total[2])}</strong> g protein</span><span><strong>${number(total[4])}</strong> g fibre</span>
    </div>
    <p class="fine summary-note">Estimated totals from foods with nutrition data.</p>
    ${selectedFood ? `<h2>${existing ? 'Edit food' : 'Add food'}</h2>
    <div class="selection"><strong>${food?.name || 'Custom food'}</strong>
    <button class="secondary" data-action="change-food">Change food</button></div>
    <form id="log-form">
      <fieldset><legend>Meal</legend><div class="meal-options">${slots.map(slot =>
        `<label><input type="radio" name="slot" value="${slot}" ${selectedSlot === slot ? 'checked' : ''}><span>${labels[slot]}</span></label>`).join('')}</div></fieldset>
      ${food ? '' : `<label>Food name <input name="name" maxlength="80" required value="${escape(existing?.name || query.trim().slice(0, 80))}"></label>
        <label>Unit <select name="unit">${['g', 'piece', 'serving'].map(unit => `<option ${existing?.unit === unit ? 'selected' : ''}>${unit}</option>`).join('')}</select></label>`}
      <label>Amount ${food ? '· ' + food.unit : ''}<input id="portion-amount" name="amount" type="number" inputmode="decimal" min="0.1" max="5000" step="0.1" required value="${existing?.food === selectedFood ? existing.amount : food ? lastPortion ?? food.amount : 1}"></label>
      ${food ? `<output id="portion-preview" class="nutrition" for="portion-amount">${nutrition(scaledNutrition(food, existing?.food === selectedFood ? existing.amount : lastPortion ?? food.amount))}</output>` : ''}
      <div class="actions"><button class="primary">${existing ? 'Save changes' : 'Log food'}</button>
        ${existing ? '' : '<button class="secondary" name="next" value="another">Log &amp; add another</button>'}
        <button type="button" class="secondary" data-action="cancel">Cancel</button></div>
    </form>` : `<h2>Log a food</h2>
    <form id="search-form" role="search"><label for="food-search">Search foods</label>
      <input id="food-search" type="search" autocomplete="off" placeholder="e.g. egg, idli, bendakaya" value="${escape(query)}">
    </form>
    <div id="food-results">${searchResults()}</div>`}
    </article>
    <div class="diary" aria-label="Meal diary">${renderDiary(entries)}</div></div>`;
}

function renderReview() {
  const days = Array.from({ length: 7 }, (_, index) => day(-index));
  const rows = days.map(date => {
    const entries = data.logs.filter(entry => entry.date === date);
    const known = entries.some(entry => entry.food !== 'custom');
    const [carbs, calories, protein, , fibre] = totalsFor(entries);
    return `<tr><th scope="row"><button class="secondary" data-action="open-date" data-id="${date}">${date === day() ? 'Today' : pretty(date)}</button></th>
      <td>${entries.length}</td><td>${known ? number(carbs) : '—'}</td><td>${known ? number(calories) : '—'}</td>
      <td>${known ? number(protein) : '—'}</td><td>${known ? number(fibre) : '—'}</td></tr>`;
  }).join('');
  return `<div class="heading"><div><h2>Last 7 days</h2><p>Select a day to open its diary.</p></div></div>
    <div class="card review-card"><table aria-label="Seven-day food diary"><thead><tr>
      <th scope="col">Day</th><th scope="col">Foods</th><th scope="col">Carbs (g)</th>
      <th scope="col">kcal</th><th scope="col">Protein (g)</th><th scope="col">Fibre (g)</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <p class="fine">Totals are estimates from foods with nutrition data.</p>`;
}

function renderSettings() {
  return `<div class="heading"><div><h2>Settings</h2><p>Nutrition preferences and local backups.</p></div></div>
    <div class="grid"><article class="card"><h3>Meal carb target</h3><p>Optional. Enter the per-meal target agreed with your diabetes care team.</p>
      <form id="target-form"><label>Total carbs per meal (g)<input type="number" name="target" min="1" max="200" step="0.1" value="${data.target ?? ''}"></label>
      <button class="primary">Save target</button></form>
      <p class="fine"><a href="https://www.cdc.gov/diabetes/healthy-eating/diabetes-meal-planning.html" target="_blank" rel="noopener">CDC meal planning guidance</a></p></article>
    <article class="card"><h3>Backup &amp; restore</h3><p>Export a file with your meal plans, grocery checks, food log and settings.</p>
      <button class="primary" data-action="export">Export backup</button>
      <label class="restore">Restore from file <input id="restore" type="file" accept=".json,application/json"></label></article></div>`;
}

function render() {
  const tomorrow = day(1);
  document.querySelectorAll('nav button').forEach(button =>
    button.dataset.tab === tab ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current'));
  view.innerHTML = { plan: () => renderPlan(tomorrow), shop: () => renderShop(tomorrow),
    log: renderLog, review: renderReview, settings: renderSettings }[tab]();
}

function persistPlan(message, change = null) {
  const date = day(1);
  const plan = { ...planFor(date), ...change };
  save({ ...data, plans: { ...data.plans, [date]: plan } }, message);
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { tab: destination, action, slot, food, id } = button.dataset;
  if (destination) {
    tab = destination;
    openSwap = null;
    status.textContent = '';
    if (tab === 'shop' && !data.plans[day(1)]) persistPlan('');
    render();
    return;
  }
  if (action === 'save-plan') persistPlan('Tomorrow’s plan saved.');
  if (action === 'swap') { openSwap = openSwap === slot ? null : slot; render(); }
  if (action === 'choose') { openSwap = null; persistPlan('Meal and grocery list updated.', { [slot]: food }); }
  if (action === 'add-slot' || action === 'open-date') {
    selectedFood = null;
    editing = null;
    query = '';
    if (slot) selectedSlot = slot;
    if (action === 'open-date') { logDate = id; tab = 'log'; }
    render();
    if (slot) focusSearch();
  }
  if (action === 'repeat') {
    const source = previousMeal(slot);
    if (source.length && !data.logs.some(entry => entry.date === logDate && entry.slot === slot)
        && confirm('Copy ' + labels[slot].toLowerCase() + ' from ' + pretty(source[0].date) + '?')) {
      const copies = source.map(entry => ({ ...entry, id: crypto.randomUUID(), date: logDate }));
      save({ ...data, logs: [...data.logs, ...copies] }, 'Meal copied.');
    }
  }
  if (action === 'pick-food') {
    selectedFood = food;
    if (slot) { selectedSlot = slot; editing = null; query = ''; }
    render();
    document.querySelector(food === 'custom' ? '[name="name"]' : '[name="amount"]').focus();
  }
  if (action === 'change-food') { selectedFood = null; render(); focusSearch(); }
  if (action === 'edit') {
    const entry = data.logs.find(item => item.id === id);
    if (entry) { editing = id; selectedFood = entry.food; selectedSlot = entry.slot; render(); document.querySelector('#portion-amount').focus(); }
  }
  if (action === 'cancel') { editing = null; selectedFood = null; query = ''; render(); focusSearch(); }
  if (action === 'delete' && confirm('Remove this food entry?')) {
    if (editing === id) { editing = null; selectedFood = null; query = ''; }
    save({ ...data, logs: data.logs.filter(entry => entry.id !== id) }, 'Entry removed.');
  }
  if (action === 'export') {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'daily-plate-' + day() + '.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});

document.addEventListener('change', async event => {
  const input = event.target;
  if (input.id === 'log-date' && isDate(input.value) && input.value <= day()) { logDate = input.value; editing = null; selectedFood = null; query = ''; render(); }
  if (input.name === 'slot') selectedSlot = input.value;
  if (input.dataset.grocery) {
    const date = day(1);
    const items = new Set(data.checked[date] || []);
    input.checked ? items.add(input.dataset.grocery) : items.delete(input.dataset.grocery);
    save({ ...data, checked: { ...data.checked, [date]: [...items] } }, 'Grocery checklist saved.');
  }
  if (input.id === 'restore' && input.files[0]) {
    try {
      const backup = JSON.parse(await input.files[0].text());
      if (!validBackup(backup)) throw new Error('Invalid backup');
      if (confirm('Replace your current Daily Plate data with this backup?')) save(backup, 'Backup restored.');
    } catch {
      status.textContent = 'This file is not a valid Daily Plate backup.';
    }
    input.value = '';
  }
});

document.addEventListener('input', event => {
  const input = event.target;
  if (input.id === 'food-search') {
    query = input.value;
    document.querySelector('#food-results').innerHTML = searchResults();
  }
  if (input.id === 'portion-amount' && foods[selectedFood]) {
    const output = document.querySelector('#portion-preview');
    output.innerHTML = input.validity.valid ? nutrition(scaledNutrition(foods[selectedFood], Number(input.value))) : '';
  }
});

document.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id === 'search-form') {
    if (query.trim()) document.querySelector('#food-results [data-action="pick-food"]')?.click();
    return;
  }
  const form = new FormData(event.target);
  if (event.target.id === 'target-form') {
    save({ ...data, target: form.get('target') ? Number(form.get('target')) : null }, 'Carb target saved.');
  }
  if (event.target.id === 'log-form') {
    const entry = { id: editing || crypto.randomUUID(), date: logDate, slot: form.get('slot'),
      food: selectedFood, amount: Number(form.get('amount')) };
    if (entry.food === 'custom') {
      entry.name = form.get('name').trim();
      entry.unit = form.get('unit');
      if (!entry.name) { status.textContent = 'Enter a food name.'; return; }
    }
    const logs = [...data.logs.filter(item => item.id !== entry.id), entry];
    if (save({ ...data, logs }, 'Food entry saved.')) {
      editing = null; selectedFood = null; query = ''; render();
      if (event.submitter?.value === 'another') focusSearch();
    }
  }
});

render();
document.addEventListener('visibilitychange', () => { if (!document.hidden && tab !== 'log') render(); });
const indicator = document.querySelector('#offline');
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    indicator.textContent = '● Offline ready';
  }).catch(() => { indicator.textContent = 'Offline setup unavailable'; });
}
