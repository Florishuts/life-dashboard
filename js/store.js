// Opslag. Alles blijft in localStorage van deze browser; er wordt niets verstuurd.
import { CATEGORIES } from './icons.js';

const KEY = 'life-dashboard.places.v1';
const APP = 'life-dashboard';
const VERSION = 2; // 1 = alleen plekken, 2 = ook taken, doelen en geld

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const date = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : new Date(0).toISOString());

// Controleert een plek en geeft een schone kopie terug, of null als er iets niet klopt.
function clean(p) {
  if (!p || typeof p !== 'object') return null;
  const name = text(p.name, 80);
  const { lng, lat } = p;
  if (!name || !CATEGORIES.some((c) => c.id === p.category)) return null;
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 85) return null;
  return {
    id: text(p.id, 64) || newId(), name, category: p.category, note: text(p.note, 2000),
    lng, lat, createdAt: date(p.createdAt), updatedAt: date(p.updatedAt)
  };
}

export function newId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw).map(clean).filter(Boolean);
  } catch {
    // Onleesbare gegevens niet weggooien, maar apart bewaren.
    localStorage.setItem(`${KEY}.beschadigd`, raw);
    return [];
  }
}

export function save(places) {
  localStorage.setItem(KEY, JSON.stringify(places));
}

// ---------- Taken, doelen en geld ----------
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (v) => (typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');
const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const stamps = (r) => ({ id: text(r.id, 64) || newId(), createdAt: date(r.createdAt), updatedAt: date(r.updatedAt) });

export const SPENDING = {
  boodschappen: 'Boodschappen', eten: 'Uit eten', wonen: 'Wonen', vervoer: 'Vervoer',
  studie: 'Studie', kleding: 'Kleding', leuk: 'Leuke dingen', overig: 'Overig'
};

const CLEANERS = {
  tasks(r) {
    const title = text(r?.title, 120);
    if (!title || !day(r.day)) return null;
    return { ...stamps(r), title, day: r.day, time: /^\d{2}:\d{2}$/.test(r.time) ? r.time : '', doneOn: day(r.doneOn) };
  },
  goals(r) {
    const title = text(r?.title, 120);
    if (!title || !whole(r.target, 1, 1e6) || !whole(r.progress, 0, 1e6)) return null;
    return { ...stamps(r), title, target: r.target, progress: r.progress, unit: text(r.unit, 30), deadline: day(r.deadline), note: text(r.note, 2000) };
  },
  entries(r) {
    if (!r || !['uit', 'in'].includes(r.type) || !whole(r.cents, 1, 1e10) || !day(r.day)) return null;
    const category = r.type === 'in' ? 'inkomst' : (Object.hasOwn(SPENDING, r.category) ? r.category : 'overig');
    return { ...stamps(r), type: r.type, cents: r.cents, category, title: text(r.title, 120), day: r.day };
  }
};
const cleanList = (kind, list) => (Array.isArray(list) ? list.map(CLEANERS[kind]).filter(Boolean) : []);
const cleanBudget = (v) => (whole(v, 1, 1e10) ? v : null);
const cleanLife = (raw) => ({
  tasks: cleanList('tasks', raw?.tasks), goals: cleanList('goals', raw?.goals),
  entries: cleanList('entries', raw?.entries), budget: cleanBudget(raw?.budget)
});

const LIFE_KEY = 'life-dashboard.life.v1';
export function loadLife() {
  const raw = localStorage.getItem(LIFE_KEY);
  try {
    return cleanLife(raw ? JSON.parse(raw) : {});
  } catch {
    localStorage.setItem(`${LIFE_KEY}.beschadigd`, raw);
    return cleanLife({});
  }
}
export const saveLife = (life) => localStorage.setItem(LIFE_KEY, JSON.stringify(life));

// Datum van vandaag op dit apparaat, als jjjj-mm-dd. Met offset 1 is het morgen.
export function today(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// ---------- Exportbestand ----------
export function toFile(places, life) {
  const body = JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), places, ...life }, null, 2);
  return new File([body], `life-dashboard-${today()}.json`, { type: 'application/json' });
}

// Geeft alleen de onderdelen terug die echt in het bestand staan. Zo blijft de rest
// staan als je een ouder bestand met alleen plekken importeert.
export function parseFile(content) {
  let data;
  try { data = JSON.parse(content); } catch { throw new Error('Dit is geen leesbaar exportbestand.'); }
  if (data?.app !== APP || !Array.isArray(data.places)) throw new Error('Dit bestand komt niet uit dit dashboard.');
  if (data.version > VERSION) throw new Error('Dit bestand komt uit een nieuwere versie. Ververs eerst de app.');
  const parts = { places: merge([], data.places.map(clean).filter(Boolean)) };
  let skipped = data.places.length - parts.places.length;
  for (const kind of ['tasks', 'goals', 'entries']) {
    if (!Array.isArray(data[kind])) continue;
    parts[kind] = merge([], cleanList(kind, data[kind]));
    skipped += data[kind].length - parts[kind].length;
  }
  if ('budget' in data) parts.budget = cleanBudget(data.budget);
  return { parts, skipped };
}

// Voegt samen op id; bij hetzelfde onderdeel wint de laatst gewijzigde.
export function merge(current, incoming) {
  const byId = new Map(current.map((p) => [p.id, p]));
  for (const p of incoming) {
    const mine = byId.get(p.id);
    if (!mine || p.updatedAt > mine.updatedAt) byId.set(p.id, p);
  }
  return [...byId.values()];
}
