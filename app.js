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
    <button class="secondary" data-tab="shop">View grocery list →</button></div>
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

function renderLog() {
  const entries = data.logs.filter(entry => entry.date === logDate);
  const existing = entries.find(entry => entry.id === editing);
  const food = foods[selectedFood];
  const total = [0, 0, 0, 0, 0];
  for (const entry of entries) {
    const item = foods[entry.food];
    item?.nutrition.forEach((value, index) => { total[index] += value * entry.amount / item.amount; });
  }
  const savedPlan = data.plans[logDate];
  return `<div class="heading log-heading"><div><p class="log-date">${pretty(logDate)}</p><h1>Food log</h1></div>
    <label class="date-control">Log date <input id="log-date" type="date" value="${logDate}" max="${day()}"></label></div>
    <div class="grid log-grid"><article class="card log-card">
    ${selectedFood ? `<h2>${existing ? 'Edit food' : 'Add food'}</h2>
    <div class="selection"><strong>${food?.name || 'Custom food'}</strong>
    <button class="secondary" data-action="change-food">Change food</button></div>
    <form id="log-form">
      <fieldset><legend>Meal</legend><div class="meal-options">${slots.map(slot =>
        `<label><input type="radio" name="slot" value="${slot}" ${selectedSlot === slot ? 'checked' : ''}><span>${labels[slot]}</span></label>`).join('')}</div></fieldset>
      ${food ? '' : `<label>Food name <input name="name" maxlength="80" required value="${escape(existing?.name || query.trim().slice(0, 80))}"></label>
        <label>Unit <select name="unit">${['g', 'piece', 'serving'].map(unit => `<option ${existing?.unit === unit ? 'selected' : ''}>${unit}</option>`).join('')}</select></label>`}
      <label>Amount ${food ? '· ' + food.unit : ''}<input name="amount" type="number" inputmode="decimal" min="0.1" max="5000" step="0.1" required value="${existing?.food === selectedFood ? existing.amount : food?.amount || 1}"></label>
      <div class="actions"><button class="primary">${existing ? 'Save changes' : 'Log food'}</button>
        <button type="button" class="secondary" data-action="cancel">Cancel</button></div>
    </form>` : `<h2>Log a food</h2>
    <form id="search-form" role="search"><label for="food-search">Search foods</label>
      <input id="food-search" type="search" autocomplete="off" placeholder="e.g. egg, idli, bendakaya" value="${escape(query)}">
    </form>
    <div id="food-results">${searchResults()}</div>
    ${savedPlan ? `<details class="planned"><summary>Log from this day’s plan</summary>
      <div class="results">${slots.map(slot => `<button class="result" data-action="pick-food" data-food="${savedPlan[slot]}" data-slot="${slot}"><strong>${foods[savedPlan[slot]].name}</strong><small>${labels[slot]}</small></button>`).join('')}</div></details>` : ''}`}
    </article>
    <article class="card"><h3>${logDate === day() ? 'Today’s entries' : 'Logged foods'}</h3>
    ${entries.length ? `<p class="nutrition totals">${nutrition(total)}</p>
    <p class="fine">Estimated totals for catalogue foods.</p>` : '<p class="portion">No food logged for this date.</p>'}
    ${entries.map(entry => { const item = foods[entry.food]; return `<div class="entry"><strong>${escape(item?.name || entry.name)}</strong>
      <p>${labels[entry.slot]} · ${number(entry.amount)} ${item?.unit || entry.unit}
      · ${item ? number(item.nutrition[0] * entry.amount / item.amount) + ' g carbs' : 'Nutrition unavailable'}</p>
      <div class="actions"><button class="secondary" data-action="edit" data-id="${escape(entry.id)}">Edit</button>
      <button class="secondary" data-action="delete" data-id="${escape(entry.id)}">Remove</button></div></div>`; }).join('')}</article></div>`;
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
    log: renderLog, settings: renderSettings }[tab]();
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
  if (action === 'swap') { openSwap = openSwap === slot ? null : slot; render(); }
  if (action === 'choose') { openSwap = null; persistPlan('Meal and grocery list updated.', { [slot]: food }); }
  if (action === 'pick-food') {
    selectedFood = food;
    if (slot) selectedSlot = slot;
    render();
    document.querySelector(food === 'custom' ? '[name="name"]' : '[name="amount"]').focus();
  }
  if (action === 'change-food') { selectedFood = null; render(); focusSearch(); }
  if (action === 'edit') {
    const entry = data.logs.find(item => item.id === id);
    if (entry) { editing = id; selectedFood = entry.food; selectedSlot = entry.slot; render(); }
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
  if (event.target.id !== 'food-search') return;
  query = event.target.value;
  document.querySelector('#food-results').innerHTML = searchResults();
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
