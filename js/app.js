import * as maplibregl from '../vendor/maplibre/maplibre-gl.mjs';
import { mapStyle } from './map-style.js';
import { CATEGORIES, PUBLIC, PIN, categoryOf, kindOf, icon, badge, pinSvg } from './icons.js';
import * as store from './store.js';
import { initPages } from './pages.js';

const $ = (id) => document.getElementById(id);
const AMSTERDAM = { center: [4.8925, 52.3715], zoom: 14.6, pitch: 50, bearing: -14 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let places = store.load();
const HIDDEN_KEY = 'life-dashboard.hidden.v1';
let hidden = new Set(readHidden()); // wat in de legenda uit staat
let publicPlace = null;       // openbare plek die open staat, zoals een supermarkt
let draft = null;             // { lngLat, id? } terwijl het formulier open is
let openPlaceId = null;
let pendingImport = null;
let map = null;
let draftMarker = null;
const markers = new Map();

function readHidden() {
  try { return JSON.parse(localStorage.getItem(HIDDEN_KEY)) ?? []; } catch { return []; }
}
function saveHidden() {
  try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden])); } catch { /* alleen een voorkeur */ }
}

// ---------- Opslaan ----------
function trySave(run) {
  try {
    run();
    return true;
  } catch {
    toast('Opslaan is niet gelukt. De opslag van je browser is vol of staat uit.');
    return false;
  }
}
function commit(next) {
  if (!trySave(() => store.save(next))) return false;
  places = next;
  render();
  return true;
}

// ---------- Melding onderin ----------
let toastTimer;
function toast(message, action) {
  const box = $('toast');
  const button = box.querySelector('button');
  box.querySelector('span').textContent = message;
  button.hidden = !action;
  button.textContent = action?.label ?? '';
  button.onclick = action ? () => { box.hidden = true; action.run(); } : null;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, action ? 9000 : 5000);
}

// ---------- Tabbladen ----------
const TAB_LABELS = { kaart: 'Kaart', vandaag: 'Vandaag', doelen: 'Doelen', geld: 'Geld' };
const tabButtons = [...document.querySelectorAll('[data-tab]')];
function showTab(name) {
  for (const b of tabButtons) {
    const on = b.dataset.tab === name;
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    $(`view-${b.dataset.tab}`).hidden = !on;
  }
  document.body.dataset.view = name;
  closeSheets();
  pages.render();
  if (name === 'kaart') map?.resize();
}
for (const b of tabButtons) {
  const label = document.createElement('span');
  label.textContent = TAB_LABELS[b.dataset.tab];
  b.append(icon(b.dataset.tab), label);
  b.addEventListener('click', () => showTab(b.dataset.tab));
}

// ---------- Panelen ----------
const sheets = [...document.querySelectorAll('.sheet')];
function openSheet(id) {
  for (const s of sheets) s.hidden = s.id !== id;
  document.body.classList.add('sheet-open');
  $('toast').hidden = true;
  $(id).scrollTop = 0;
}
function closeSheets() {
  for (const s of sheets) s.hidden = true;
  document.body.classList.remove('sheet-open');
  document.activeElement?.blur?.();
  draft = null;
  openPlaceId = null;
  publicPlace = null;
  pendingImport = null;
  draftMarker?.remove();
  draftMarker = null;
  updateActive();
}
for (const b of document.querySelectorAll('[data-close]')) {
  b.append(icon('sluit'));
  b.addEventListener('click', closeSheets);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheets(); });

// Schuift de kaart zodat de plek zichtbaar blijft naast of boven het paneel.
function reveal(lngLat, sheetId, zoom = 0) {
  if (!map) return;
  const s = $(sheetId).getBoundingClientRect();
  const m = $('map').getBoundingClientRect();
  const beside = s.width < m.width * 0.6;
  const offset = beside ? [(s.right - m.left) / 2, 0] : [0, -(m.bottom - s.top) / 2 + 25];
  map.easeTo({ center: lngLat, zoom: Math.max(zoom, map.getZoom()), offset, duration: calm ? 0 : 450 });
}

// ---------- Legenda en balk links ----------
const OV = ['metro', 'tram', 'bus', 'pont'];
const isShown = (p) => !hidden.has(p.category);

function setShown(ids, on) {
  for (const id of ids) if (on) hidden.delete(id); else hidden.add(id);
  saveHidden();
  const open = places.find((p) => p.id === openPlaceId);
  if ((open && !isShown(open)) || (publicPlace && hidden.has(publicPlace.kind))) closeSheets();
  render();
}
function legendRow(kind, count) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'legend-row';
  b.append(badge(kind.id));
  const name = document.createElement('span');
  name.textContent = kind.label;
  b.append(name);
  if (count !== undefined) {
    const n = document.createElement('span');
    n.className = 'count';
    n.textContent = count;
    b.append(n);
  }
  const sw = document.createElement('span');
  sw.className = 'switch';
  b.append(sw);
  b.setAttribute('role', 'switch');
  b.dataset.kind = kind.id;
  b.addEventListener('click', () => setShown([kind.id], hidden.has(kind.id)));
  return b;
}
function railButton(name, label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.append(icon(name));
  b.addEventListener('click', onClick);
  return b;
}
const railGroups = [
  ...CATEGORIES.map((c) => ({ icon: c.id, label: c.label, ids: [c.id] })),
  { icon: 'supermarkt', label: 'Supermarkten', ids: ['supermarkt'] },
  { icon: 'tram', label: 'Openbaar vervoer', ids: OV }
];
const groupOn = (g) => g.ids.some((id) => !hidden.has(id));
for (const g of railGroups) {
  g.button = railButton(g.icon, g.label, () => {
    setShown(g.ids, !groupOn(g));
    toast(`${g.label}: ${groupOn(g) ? 'zichtbaar' : 'verborgen'}.`);
  });
}
const legendButton = railButton('legenda', 'Legenda openen', () => {
  const wasOpen = !$('sheet-legend').hidden;
  closeSheets();
  render();
  if (!wasOpen) openSheet('sheet-legend');
});
legendButton.id = 'open-legend';
$('rail').append(legendButton, ...railGroups.map((g) => g.button));
$('legend-mine').append(...CATEGORIES.map((c) => legendRow(c, 0)));
$('legend-public').append(...PUBLIC.map((c) => legendRow(c)));
const ALL_KINDS = [...CATEGORIES, ...PUBLIC].map((k) => k.id);
$('show-all').addEventListener('click', () => setShown(ALL_KINDS, true));
$('hide-all').addEventListener('click', () => setShown(ALL_KINDS, false));

function renderLegend() {
  for (const row of document.querySelectorAll('.legend-row')) {
    const id = row.dataset.kind;
    row.setAttribute('aria-checked', String(!hidden.has(id)));
    const n = row.querySelector('.count');
    if (n) n.textContent = places.filter((p) => p.category === id).length;
  }
  for (const g of railGroups) g.button.setAttribute('aria-pressed', String(groupOn(g)));
  for (const k of PUBLIC) {
    const layer = `openbaar-${k.id}`;
    if (map?.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', hidden.has(k.id) ? 'none' : 'visible');
  }
}

// ---------- Plekken op de kaart ----------
function markerElement(place) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'pin';
  const name = document.createElement('span');
  name.className = 'pin-name';
  name.textContent = place.name;
  el.setAttribute('aria-label', `${place.name}, ${categoryOf(place.category).label}`);
  el.append(badge(place.category), name);
  el.addEventListener('click', (e) => { e.stopPropagation(); cancelTap(); showPlace(place.id); });
  return el;
}
function renderMarkers() {
  if (!map) return;
  for (const m of markers.values()) m.remove();
  markers.clear();
  for (const p of places.filter(isShown)) {
    if (p.id === draft?.id) continue;
    markers.set(p.id, new maplibregl.Marker({ element: markerElement(p), anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(map));
  }
  updateActive();
}
function updateActive() {
  for (const [id, m] of markers) m.getElement().classList.toggle('active', id === openPlaceId);
}
function render() {
  renderLegend();
  renderMarkers();
  $('hint').hidden = places.length > 0;
}

// ---------- Plek toevoegen en bewerken ----------
for (const c of CATEGORIES) {
  const label = document.createElement('label');
  label.className = 'cat';
  label.style.setProperty('--cat', c.color);
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'category';
  input.value = c.id;
  input.addEventListener('change', drawDraft);
  const name = document.createElement('span');
  name.textContent = c.label;
  label.append(input, icon(c.id), name);
  $('f-categories').append(label);
}
const chosenCategory = () => document.querySelector('input[name=category]:checked').value;
function setCategory(id) { document.querySelector(`input[name=category][value=${id}]`).checked = true; }

function drawDraft() {
  if (!map || !draft) return;
  const el = document.createElement('div');
  el.className = 'pin draft';
  el.append(badge(chosenCategory()));
  draftMarker?.remove();
  draftMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(draft.lngLat).addTo(map);
}
function openForm(lngLat, place, suggestedName = '') {
  // Tik je ergens anders terwijl het formulier open is, dan verhuist alleen de plek.
  const moving = draft !== null;
  publicPlace = null;
  draft = { lngLat, id: moving ? draft.id : place?.id };
  if (!moving) {
    openPlaceId = null;
    $('form-title').textContent = place ? 'Plek bewerken' : 'Nieuwe plek';
    $('f-name').value = place?.name ?? suggestedName;
    $('f-note').value = place?.note ?? '';
    $('f-error').hidden = true;
    setCategory(place?.category ?? 'eten');
    openSheet('sheet-form');
    renderMarkers();
  }
  drawDraft();
  reveal(lngLat, 'sheet-form');
}
$('f-name').addEventListener('input', () => { $('f-error').hidden = true; });
$('place-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('f-name').value.trim();
  if (!name) {
    $('f-error').hidden = false;
    $('f-name').focus();
    return;
  }
  const now = new Date().toISOString();
  const old = places.find((p) => p.id === draft.id);
  const place = {
    id: old?.id ?? store.newId(), name, category: chosenCategory(), note: $('f-note').value.trim(),
    lng: draft.lngLat[0], lat: draft.lngLat[1], createdAt: old?.createdAt ?? now, updatedAt: now
  };
  hidden.delete(place.category);
  saveHidden();
  const next = old ? places.map((p) => (p.id === old.id ? place : p)) : [...places, place];
  if (!commit(next)) return;
  closeSheets();
  render();
  toast(old ? 'Plek bijgewerkt.' : 'Plek opgeslagen.');
  // Vraagt de browser om deze gegevens niet vanzelf op te ruimen.
  navigator.storage?.persist?.().catch(() => {});
});

// ---------- Plek bekijken ----------
function showPlace(id) {
  const place = places.find((p) => p.id === id);
  if (!place) return;
  closeSheets();
  render();
  openPlaceId = id;
  $('d-icon').replaceChildren(badge(place.category));
  $('d-name').textContent = place.name;
  $('d-cat').textContent = categoryOf(place.category).label;
  $('d-note').textContent = place.note || 'Geen notitie.';
  $('d-note').classList.toggle('quiet', !place.note);
  $('d-keep').hidden = true;
  $('d-own').hidden = false;
  openSheet('sheet-detail');
  updateActive();
  reveal([place.lng, place.lat], 'sheet-detail', 15.5);
}
// Een supermarkt of halte uit OpenStreetMap
function showPublic(feature) {
  closeSheets();
  render();
  const kind = feature.layer.id.replace('openbaar-', '');
  const { label } = kindOf(kind);
  publicPlace = { kind, name: feature.properties['name:nl'] ?? feature.properties.name ?? label, lngLat: feature.geometry.coordinates.slice(0, 2) };
  $('d-icon').replaceChildren(badge(kind));
  $('d-name').textContent = publicPlace.name;
  $('d-cat').textContent = label;
  $('d-note').textContent = '';
  $('d-keep').hidden = false;
  $('d-own').hidden = true;
  openSheet('sheet-detail');
  reveal(publicPlace.lngLat, 'sheet-detail');
}
$('d-keep').addEventListener('click', () => {
  if (publicPlace) openForm(publicPlace.lngLat, null, publicPlace.name);
});
$('d-edit').addEventListener('click', () => {
  const place = places.find((p) => p.id === openPlaceId);
  if (place) openForm([place.lng, place.lat], place);
});
$('d-delete').addEventListener('click', () => {
  const place = places.find((p) => p.id === openPlaceId);
  if (!place || !commit(places.filter((p) => p.id !== place.id))) return;
  closeSheets();
  toast(`${place.name} is verwijderd.`, { label: 'Ongedaan maken', run: () => commit([...places, place]) });
});

// ---------- Exporteren en importeren ----------
function showImportChoice(on) {
  $('data-choice').hidden = !on;
  $('data-main').hidden = on;
}
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function describe(parts) {
  const words = [];
  if (parts.places?.length) words.push(count(parts.places.length, 'plek', 'plekken'));
  if (parts.tasks?.length) words.push(count(parts.tasks.length, 'taak', 'taken'));
  if (parts.goals?.length) words.push(count(parts.goals.length, 'doel', 'doelen'));
  if (parts.entries?.length) words.push(count(parts.entries.length, 'bedrag', 'bedragen'));
  if (parts.budget) words.push('een maandbudget');
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} en ${words.at(-1)}` : words[0] ?? '';
}
for (const b of [$('open-data'), ...document.querySelectorAll('.data-btn')]) {
  b.append(icon('data'));
  b.addEventListener('click', () => {
    closeSheets();
    render();
    const have = describe({ places, ...pages.life() });
    $('data-count').textContent = have ? `Je hebt ${have} opgeslagen.` : 'Je hebt nog niets opgeslagen.';
    $('export').disabled = !have;
    showImportChoice(false);
    openSheet('sheet-data');
  });
}
$('export').addEventListener('click', async () => {
  const file = store.toFile(places, pages.life());
  // Op een telefoon opent dit het deelmenu; anders wordt het bestand gedownload.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`Export gemaakt: ${file.name}`);
});
$('import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 10_000_000) throw new Error('Dit bestand is te groot voor een export van dit dashboard.');
    const { parts, skipped } = store.parseFile(await file.text());
    const has = describe(parts);
    if (!has) throw new Error('Er staan geen bruikbare gegevens in dit bestand.');
    pendingImport = parts;
    $('choice-text').textContent = `Dit bestand bevat ${has}.` +
      (skipped ? ` ${count(skipped, 'ongeldig of dubbel onderdeel is', 'ongeldige of dubbele onderdelen zijn')} overgeslagen.` : '') +
      ' Wat wil je doen? Bij Vervangen verdwijnt wat je nu hebt van de soorten die in het bestand staan.';
    if (describe({ places, ...pages.life() })) showImportChoice(true); else finishImport('merge');
  } catch (err) {
    toast(err.message);
  }
});
function finishImport(mode) {
  const parts = pendingImport;
  const before = { places, life: pages.life() };
  const pick = (mine, theirs) => (!theirs ? mine : mode === 'replace' ? theirs : store.merge(mine, theirs));
  const life = { ...before.life };
  for (const kind of ['tasks', 'goals', 'entries']) life[kind] = pick(life[kind], parts[kind]);
  if ('budget' in parts) life.budget = mode === 'replace' ? parts.budget : life.budget ?? parts.budget;
  const next = pick(places, parts.places);
  if (!commit(next)) return;
  if (!pages.commit(life)) { commit(before.places); return; }
  for (const p of next) hidden.delete(p.category);
  saveHidden();
  closeSheets();
  render();
  toast(`Import klaar: ${describe(parts)}.`, { label: 'Ongedaan maken', run: () => { commit(before.places); pages.commit(before.life); } });
  if (map && parts.places.length && document.body.dataset.view === 'kaart') {
    const bounds = new maplibregl.LngLatBounds();
    for (const p of next) bounds.extend([p.lng, p.lat]);
    map.fitBounds(bounds, { padding: { top: 120, bottom: 80, left: 60, right: 80 }, maxZoom: 15, duration: calm ? 0 : 800 });
  }
}
$('import-merge').addEventListener('click', () => pendingImport && finishImport('merge'));
$('import-replace').addEventListener('click', () => pendingImport && finishImport('replace'));
$('import-cancel').addEventListener('click', () => { pendingImport = null; showImportChoice(false); });

// ---------- Kaart ----------
let tapTimer;
const cancelTap = () => clearTimeout(tapTimer);

class HomeControl {
  onAdd(m) {
    this.el = document.createElement('div');
    this.el.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    const b = document.createElement('button');
    b.type = 'button';
    b.title = 'Terug naar Amsterdam';
    b.setAttribute('aria-label', b.title);
    b.append(icon('centrum'));
    b.addEventListener('click', () => m.flyTo({ ...AMSTERDAM, animate: !calm }));
    this.el.append(b);
    return this.el;
  }
  onRemove() { this.el.remove(); }
}
class FlatControl {
  onAdd(m) {
    this.el = document.createElement('div');
    this.el.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'flat';
    const label = () => {
      const flat = m.getPitch() < 10;
      b.textContent = flat ? '3D' : '2D';
      b.setAttribute('aria-label', flat ? 'Naar 3D-weergave' : 'Naar 2D-weergave');
    };
    b.addEventListener('click', () => m.easeTo({ pitch: m.getPitch() < 10 ? 50 : 0, duration: calm ? 0 : 500 }));
    m.on('pitchend', label);
    label();
    this.el.append(b);
    return this.el;
  }
  onRemove() { this.el.remove(); }
}
// Zet de getekende speldjes om naar plaatjes die de kaart zelf kan tekenen.
const RATIO = 3;
const pinImages = Promise.all(PUBLIC.map(async ({ id }) => {
  const img = new Image(PIN.width * RATIO, PIN.height * RATIO);
  img.src = `data:image/svg+xml,${encodeURIComponent(pinSvg(id))}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, img.width, img.height);
  return [`pin-${id}`, ctx.getImageData(0, 0, img.width, img.height)];
}));
function mapError(message) {
  $('map-error').textContent = message;
  $('map-error').hidden = false;
}
try {
  map = new maplibregl.Map({
    container: 'map', style: mapStyle, ...AMSTERDAM, minZoom: 5, maxZoom: 19, maxPitch: 70,
    attributionControl: false,
    locale: {
      'NavigationControl.ResetBearing': 'Kaart rechtzetten', 'NavigationControl.ZoomIn': 'Inzoomen', 'NavigationControl.ZoomOut': 'Uitzoomen',
      'GeolocateControl.FindMyLocation': 'Waar ben ik?', 'GeolocateControl.LocationNotAvailable': 'Locatie niet beschikbaar',
      'AttributionControl.ToggleAttribution': 'Bronvermelding', 'Map.Title': 'Kaart'
    }
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'bottom-right');
  map.addControl(new HomeControl(), 'bottom-right');

  map.addControl(new FlatControl(), 'bottom-right');
  map.on('style.load', async () => {
    renderLegend();
    for (const [id, data] of await pinImages) if (!map.hasImage(id)) map.addImage(id, data, { pixelRatio: RATIO });
  });

  // Even wachten na een tik, zodat dubbeltikken gewoon inzoomt.
  map.on('click', (e) => {
    cancelTap();
    if (e.originalEvent.detail > 1) return;
    const { lng, lat } = e.lngLat.wrap();
    const { x, y } = e.point;
    const layers = PUBLIC.map((k) => `openbaar-${k.id}`).filter((id) => map.getLayer(id));
    const hit = draft ? undefined : map.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers })[0];
    tapTimer = setTimeout(() => {
      if (hit) showPublic(hit);
      else if (!draft && document.body.classList.contains('sheet-open')) closeSheets();
      else openForm([lng, lat]);
    }, 280);
  });
  map.on('dblclick', cancelTap);
  map.on('zoomstart', cancelTap);
  const zoomClass = () => $('map').classList.toggle('show-names', map.getZoom() >= 12.5);
  map.on('zoom', zoomClass);
  zoomClass();
  let tilesSeen = false;
  map.on('error', (e) => {
    console.error(e.error);
    if (!tilesSeen) mapError('De kaart kan niet laden. Controleer je internet. Je plekken zijn wel bewaard.');
  });
  map.on('sourcedata', (e) => { 
    if (e.sourceId !== 'ofm' || !e.tile) return;
    tilesSeen = true;
    $('map-error').hidden = true;
  });
  // Komt het internet terug, laad de kaart dan opnieuw.
  addEventListener('online', () => { if (!tilesSeen) map.setStyle(mapStyle, { diff: false }); });
} catch (err) {
  console.error(err);
  mapError('Deze browser kan de kaart niet tekenen. Werk je browser bij of probeer een andere.');
}

// Houd het paneel boven het toetsenbord op de iPhone.
if (window.visualViewport) {
  const fit = () => {
    const hidden = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop);
    document.documentElement.style.setProperty('--keyboard', `${hidden > 80 ? hidden : 0}px`);
  };
  visualViewport.addEventListener('resize', fit);
  visualViewport.addEventListener('scroll', fit);
}
// Staat de app in twee tabbladen open, dan nemen ze elkaars wijzigingen over.
addEventListener('storage', () => { places = store.load(); hidden = new Set(readHidden()); render(); pages.reload(); });

const tick = () => { $('clock').textContent = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); };
tick();
setInterval(tick, 10000);

const pages = initPages({ toast, trySave, openSheet, closeSheets, showTab });
showTab('kaart');
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
