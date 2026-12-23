// Opslag. Alles blijft in localStorage van deze browser; er wordt niets verstuurd.
import { CATEGORIES } from './icons.js';

const KEY = 'life-dashboard.places.v1';
const APP = 'life-dashboard';
const VERSION = 1;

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

export function toFile(places) {
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const body = JSON.stringify({ app: APP, version: VERSION, exportedAt: now.toISOString(), places }, null, 2);
  return new File([body], `life-dashboard-${day}.json`, { type: 'application/json' });
}

export function parseFile(content) {
  let data;
  try { data = JSON.parse(content); } catch { throw new Error('Dit is geen leesbaar exportbestand.'); }
  if (data?.app !== APP || !Array.isArray(data.places)) throw new Error('Dit bestand komt niet uit dit dashboard.');
  if (data.version > VERSION) throw new Error('Dit bestand komt uit een nieuwere versie. Ververs eerst de app.');
  // Dubbele ids binnen het bestand samenvoegen
  const places = merge([], data.places.map(clean).filter(Boolean));
  return { places, skipped: data.places.length - places.length };
}

// Voegt samen op id; bij dezelfde plek wint de laatst gewijzigde.
export function merge(current, incoming) {
  const byId = new Map(current.map((p) => [p.id, p]));
  for (const p of incoming) {
    const mine = byId.get(p.id);
    if (!mine || p.updatedAt > mine.updatedAt) byId.set(p.id, p);
  }
  return [...byId.values()];
}
