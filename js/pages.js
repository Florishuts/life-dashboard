// De tabbladen Vandaag, Doelen en Geld.
import * as store from './store.js';

const $ = (id) => document.getElementById(id);
const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });
const money = (cents) => euro.format(cents / 100);
const asDate = (day) => new Date(`${day}T12:00:00`);
const longDay = (day) => asDate(day).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = (day) => asDate(day).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
const daysBetween = (a, b) => Math.round((asDate(b) - asDate(a)) / 86400000);

// Leest "12,50", "1.250", "1.250,00" en "12.50" als centen. Geeft null als het geen bedrag is.
export function parseAmount(input) {
  let s = input.replace(/[€\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return cents > 0 && cents <= 1e10 ? cents : null;
}
const amountText = (cents) => (cents / 100).toFixed(cents % 100 ? 2 : 0).replace('.', ',');

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
function button(className, onClick, ...children) {
  const b = el('button', className, ...children);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}
const none = (message) => el('li', 'none', message);
function meter(share, label) {
  const bar = el('i');
  bar.style.width = `${Math.min(100, Math.max(0, share * 100))}%`;
  const m = el('div', 'meter', bar);
  m.setAttribute('role', 'img');
  m.setAttribute('aria-label', label);
  return m;
}

export function initPages({ toast, trySave, openSheet, closeSheets, showTab }) {
  let life = store.loadLife();
  let month = store.today().slice(0, 7);
  let editing = null; // id van wat in het paneel open staat

  function commit(next) {
    if (!trySave(() => store.saveLife(next))) return false;
    life = next;
    render();
    return true;
  }
  // Voegt toe of vervangt, en zet de wijzigingstijd erbij.
  function put(kind, id, values) {
    const now = new Date().toISOString();
    const old = life[kind].find((r) => r.id === id);
    const record = { id: store.newId(), createdAt: now, ...old, ...values, updatedAt: now };
    const ok = commit({ ...life, [kind]: old ? life[kind].map((r) => (r.id === id ? record : r)) : [...life[kind], record] });
    if (ok) navigator.storage?.persist?.().catch(() => {});
    return ok;
  }
  function open(sheet, id) {
    closeSheets();
    editing = id ?? null;
    const form = $(sheet).querySelector('form');
    form.querySelector('.field-error').hidden = true;
    const remove = form.querySelector('[data-remove]');
    if (remove) remove.hidden = !id;
    openSheet(sheet);
  }
  function invalid(input) {
    input.closest('form').querySelector('.field-error').hidden = false;
    input.focus();
  }
  for (const form of document.querySelectorAll('.sheet form')) {
    form.addEventListener('input', () => { const e = form.querySelector('.field-error'); if (e) e.hidden = true; });
  }
  for (const b of document.querySelectorAll('[data-remove]')) {
    b.addEventListener('click', () => {
      const kind = b.dataset.remove;
      const record = life[kind].find((r) => r.id === editing);
      if (!record || !commit({ ...life, [kind]: life[kind].filter((r) => r !== record) })) return;
      closeSheets();
      toast('Verwijderd.', { label: 'Ongedaan maken', run: () => commit({ ...life, [kind]: [...life[kind], record] }) });
    });
  }

  // ---------- Vandaag ----------
  const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99') || a.createdAt.localeCompare(b.createdAt);
  function taskRow(t) {
    const now = store.today();
    const check = button('check', () => put('tasks', t.id, { doneOn: t.doneOn ? '' : now }));
    check.setAttribute('role', 'checkbox');
    check.setAttribute('aria-checked', String(Boolean(t.doneOn)));
    check.setAttribute('aria-label', `${t.title} afvinken`);
    const name = el('span', '', t.title);
    const extra = [];
    if (t.time) extra.push(t.time);
    if (!t.doneOn && t.day < now) extra.push(t.day === store.today(-1) ? 'staat open sinds gisteren' : `staat open sinds ${shortDay(t.day)}`);
    if (t.day > store.today(1)) extra.push(longDay(t.day));
    if (extra.length) name.append(el('small', '', extra.join(', ')));
    return el('li', t.doneOn ? 'done' : '', check, button('open', () => {
      open('sheet-task', t.id);
      $('t-title').value = t.title;
      $('t-day').value = t.day;
      $('t-time').value = t.time;
    }, name));
  }
  function renderToday() {
    const now = store.today();
    // Wat niet af is schuift vanzelf door naar vandaag.
    const todo = life.tasks.filter((t) => !t.doneOn && t.day <= now).sort(byTime);
    const done = life.tasks.filter((t) => t.doneOn === now).sort(byTime);
    const later = life.tasks.filter((t) => !t.doneOn && t.day > now).sort((a, b) => a.day.localeCompare(b.day) || byTime(a, b));
    $('today-title').textContent = longDay(now);
    $('today-sub').textContent = todo.length ? `Nog ${todo.length} te doen` : done.length ? 'Alles is af' : 'Nog niets gepland';
    $('tasks-today').replaceChildren(...[...todo, ...done].map(taskRow));
    if (!todo.length && !done.length) $('tasks-today').append(none('Voeg hierboven je eerste taak toe.'));
    $('tasks-later').replaceChildren(...later.map(taskRow));
    $('tasks-later').previousElementSibling.textContent = later.some((t) => t.day > store.today(1)) ? 'Morgen en later' : 'Morgen';
    if (!later.length) $('tasks-later').append(none('Tik op een taak om die naar een andere dag te zetten.'));

    const m = totals(now.slice(0, 7));
    const goal = activeGoals()[0];
    const row = (label, value, tab) => button('open', () => showTab(tab), el('span', '', label), el('span', 'amount', value));
    $('brief').replaceChildren(
      life.budget
        ? row(m.out > life.budget ? 'Boven je budget deze maand' : 'Over van je budget deze maand', money(Math.abs(life.budget - m.out)), 'geld')
        : row('Uitgegeven deze maand', money(m.out), 'geld'),
      goal ? row(goal.title, `${goal.progress} van ${goal.target}`, 'doelen') : row('Nog geen doelen', 'Toevoegen', 'doelen')
    );
  }
  $('task-quick').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('t-new').value.trim();
    if (title && put('tasks', null, { title, day: store.today(), time: '', doneOn: '' })) $('t-new').value = '';
    $('t-new').focus();
  });
  $('task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('t-title').value.trim();
    if (!title) return invalid($('t-title'));
    if (put('tasks', editing, { title, day: $('t-day').value || store.today(), time: $('t-time').value.slice(0, 5) })) closeSheets();
  });

  // ---------- Doelen ----------
  const isDone = (g) => g.progress >= g.target;
  const activeGoals = () => life.goals.filter((g) => !isDone(g))
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.createdAt.localeCompare(b.createdAt));
  function deadlineText(g) {
    if (!g.deadline || isDone(g)) return '';
    const left = daysBetween(store.today(), g.deadline);
    if (left < 0) return `had klaar moeten zijn op ${shortDay(g.deadline)}`;
    if (left === 0) return 'vandaag klaar';
    return left === 1 ? 'nog 1 dag' : `nog ${left} dagen`;
  }
  function openGoal(g) {
    open('sheet-goal', g?.id);
    $('goal-title').textContent = g ? 'Doel bewerken' : 'Nieuw doel';
    $('g-title').value = g?.title ?? '';
    $('g-target').value = g?.target ?? 1;
    $('g-progress').value = g?.progress ?? 0;
    $('g-unit').value = g?.unit ?? '';
    $('g-deadline').value = g?.deadline ?? '';
    $('g-note').value = g?.note ?? '';
  }
  function goalRow(g) {
    const single = g.target === 1;
    const name = el('span', '', g.title);
    const info = [single ? '' : `${g.progress} van ${g.target}${g.unit ? ` ${g.unit}` : ''}`, deadlineText(g)].filter(Boolean).join(', ');
    if (info) name.append(el('small', '', info));
    const move = (d) => {
      const progress = Math.max(0, Math.min(1e6, g.progress + d));
      if (put('goals', g.id, { progress }) && d > 0 && progress === g.target) toast(`Doel gehaald: ${g.title}!`);
    };
    const row = el('div', 'goal-row', button('open', () => openGoal(g), name));
    if (g.progress > 0) {
      const minus = button('step', () => move(-1), isDone(g) && single ? 'Toch niet' : '−1');
      if (!single) minus.setAttribute('aria-label', `${g.title}: één eraf`);
      row.append(minus);
    }
    if (!isDone(g)) {
      const plus = button('step plus', () => move(1), single ? 'Gehaald' : '+1');
      if (!single) plus.setAttribute('aria-label', `${g.title}: één erbij`);
      row.append(plus);
    }
    const item = el('li', 'goal', row);
    if (!single) item.append(meter(g.progress / g.target, `${g.progress} van ${g.target}`));
    return item;
  }
  function renderGoals() {
    const active = activeGoals();
    const done = life.goals.filter(isDone).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    $('goals-sub').textContent = life.goals.length ? `${active.length} bezig, ${done.length} gehaald` : 'Waar wil je naartoe werken?';
    $('goals').replaceChildren(...active.map(goalRow));
    $('goals-done').replaceChildren(...done.map(goalRow));
    $('goals-done-box').hidden = !done.length;
  }
  $('goal-add').addEventListener('click', () => openGoal());
  $('goal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = $('g-title').value.trim();
    if (!title) return invalid($('g-title'));
    const number = (id, min) => Math.min(1e6, Math.max(min, Math.floor(Number($(id).value)) || min));
    if (put('goals', editing, {
      title, target: number('g-target', 1), progress: number('g-progress', 0),
      unit: $('g-unit').value.trim(), deadline: $('g-deadline').value, note: $('g-note').value.trim()
    })) closeSheets();
  });

  // ---------- Geld ----------
  function totals(m) {
    const list = life.entries.filter((r) => r.day.startsWith(m));
    const sum = (type) => list.filter((r) => r.type === type).reduce((n, r) => n + r.cents, 0);
    return { list, in: sum('in'), out: sum('uit') };
  }
  const entryName = (r) => r.title || (r.type === 'in' ? 'Inkomst' : store.SPENDING[r.category]);
  function openEntry(r) {
    open('sheet-entry', r?.id);
    const type = r?.type ?? 'uit';
    $('entry-title').textContent = r ? 'Bedrag bewerken' : 'Nieuw bedrag';
    document.querySelector(`[name=e-type][value=${type}]`).checked = true;
    $('e-cat-box').hidden = type === 'in';
    $('e-amount').value = r ? amountText(r.cents) : '';
    $('e-title').value = r?.title ?? '';
    $('e-category').value = r && r.type === 'uit' ? r.category : 'boodschappen';
    $('e-day').value = r?.day ?? (store.today().startsWith(month) ? store.today() : `${month}-01`);
  }
  function renderMoney() {
    const t = totals(month);
    $('month-title').textContent = asDate(`${month}-01`).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
    const over = life.budget && t.out > life.budget;
    $('money-label').textContent = !life.budget ? 'Uitgegeven' : over ? 'Boven je budget' : 'Over van je budget';
    $('money-big').textContent = money(life.budget ? Math.abs(life.budget - t.out) : t.out);
    $('money-big').classList.toggle('over', Boolean(over));
    $('money-meter').replaceChildren(...(life.budget
      ? [meter(t.out / life.budget, `${money(t.out)} van ${money(life.budget)} uitgegeven`), el('p', 'quiet small', `${money(t.out)} van ${money(life.budget)} uitgegeven`)] : []));
    $('budget-open').textContent = life.budget ? 'Budget aanpassen' : 'Budget instellen';
    $('sum-in').textContent = money(t.in);
    $('sum-out').textContent = money(t.out);

    const perKind = Object.keys(store.SPENDING)
      .map((id) => [store.SPENDING[id], t.list.filter((r) => r.type === 'uit' && r.category === id).reduce((n, r) => n + r.cents, 0)])
      .filter(([, cents]) => cents).sort((a, b) => b[1] - a[1]);
    $('spend-box').hidden = !perKind.length;
    $('spend').replaceChildren(...perKind.map(([label, cents]) =>
      el('li', '', el('div', '', el('span', '', label), el('span', 'amount', money(cents))), meter(cents / perKind[0][1], `${label}: ${money(cents)}`))));

    const list = t.list.sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt));
    $('entries').replaceChildren(...list.map((r) => {
      const name = el('span', '', entryName(r));
      name.append(el('small', '', [shortDay(r.day), r.type === 'uit' && r.title ? store.SPENDING[r.category] : ''].filter(Boolean).join(', ')));
      const amount = el('span', r.type === 'in' ? 'amount in' : 'amount', `${r.type === 'in' ? '+' : '−'} ${money(r.cents)}`);
      return el('li', '', button('open', () => openEntry(r), name, amount));
    }));
    if (!list.length) $('entries').append(none('Nog geen bedragen in deze maand.'));
  }
  function moveMonth(d) {
    const next = asDate(`${month}-01`);
    next.setMonth(next.getMonth() + d);
    month = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
    renderMoney();
  }
  $('month-prev').addEventListener('click', () => moveMonth(-1));
  $('month-next').addEventListener('click', () => moveMonth(1));
  $('entry-add').addEventListener('click', () => openEntry());
  $('e-category').append(...Object.entries(store.SPENDING).map(([id, label]) => new Option(label, id)));
  const entryType = () => document.querySelector('[name=e-type]:checked').value;
  for (const r of document.querySelectorAll('[name=e-type]')) r.addEventListener('change', () => { $('e-cat-box').hidden = entryType() === 'in'; });
  $('entry-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cents = parseAmount($('e-amount').value);
    if (!cents) return invalid($('e-amount'));
    const type = entryType();
    const day = $('e-day').value || store.today();
    month = day.slice(0, 7);
    if (put('entries', editing, { type, cents, title: $('e-title').value.trim(), category: type === 'in' ? 'inkomst' : $('e-category').value, day })) closeSheets();
  });
  $('budget-open').addEventListener('click', () => {
    open('sheet-budget');
    $('b-amount').value = life.budget ? amountText(life.budget) : '';
  });
  $('budget-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('b-amount').value.trim();
    const budget = raw ? parseAmount(raw) : null;
    if (raw && !budget) return invalid($('b-amount'));
    if (commit({ ...life, budget })) closeSheets();
  });

  function render() {
    renderToday();
    renderGoals();
    renderMoney();
  }
  // Na middernacht, of als de app weer open gaat, klopt de datum weer.
  let shownDay = store.today();
  const freshDay = () => {
    if (store.today() === shownDay) return;
    if (month === shownDay.slice(0, 7)) month = store.today().slice(0, 7);
    shownDay = store.today();
    render();
  };
  document.addEventListener('visibilitychange', freshDay);
  setInterval(freshDay, 60000);

  return { render, commit, life: () => life, reload: () => { life = store.loadLife(); render(); } };
}
