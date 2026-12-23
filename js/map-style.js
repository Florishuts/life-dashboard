// De kaartstijl: een lichte game-kaart met blauwe 3D-gebouwen, turquoise water en crèmekleurige snelwegen.
// Van de openbare plekken staan alleen supermarkten en openbaar vervoer erop.

const C = {
  land: '#c9d0da', residential: '#c4ccd8', water: '#3bb2d2', park: '#93c7a2', sand: '#f1dca6', pitch: '#7fbd95',
  road: '#eae9f3', casing: '#b3bfd2', service: '#dcdde9',
  main: '#f3eed8', mainEdge: '#c3c4c2', motorway: '#f2e7bd', motorwayLine: '#dcc67d', rail: '#86a0cd',
  label: '#ffffff', halo: '#4a566f', waterLabel: '#e6fbff', waterHalo: '#1f86a6'
};
const SRC = 'ofm';
const NAME = ['coalesce', ['get', 'name:nl'], ['get', 'name']];
const isLine = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false];
const width = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const oneOf = (field, ...names) => ['match', ['get', field], names, true, false];
const cls = (...names) => oneOf('class', ...names);
const noTunnel = ['!=', ['get', 'brunnel'], 'tunnel'];

const fill = (id, layer, filter, color, extra = {}) =>
  ({ id, type: 'fill', source: SRC, 'source-layer': layer, ...(filter && { filter }), paint: { 'fill-color': color, ...extra } });
const road = (id, classes, color, w, { minzoom = 5, extra = {}, cap = 'round' } = {}) => ({
  id, type: 'line', source: SRC, 'source-layer': 'transportation', minzoom,
  filter: ['all', isLine, noTunnel, cls(...classes)],
  layout: { 'line-cap': cap, 'line-join': 'round' },
  paint: { 'line-color': color, 'line-width': w, ...extra }
});
const label = (id, layer, filter, layout, paint = {}, minzoom = 0, maxzoom = 24) => ({
  id, type: 'symbol', source: SRC, 'source-layer': layer, minzoom, maxzoom, filter,
  layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], ...layout },
  paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.5, ...paint }
});
// Speldjes voor openbare plekken. De id van de laag is 'openbaar-' plus de naam in de legenda.
const pins = (kind, filter, minzoom, size) => ({
  id: `openbaar-${kind}`, type: 'symbol', source: SRC, 'source-layer': 'poi', minzoom, filter,
  layout: {
    'icon-image': `pin-${kind}`, 'icon-anchor': 'bottom', 'icon-size': size, 'icon-padding': 3,
    'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
    'text-field': ['step', ['zoom'], '', 16, NAME], 'text-font': ['Noto Sans Bold'], 'text-size': 12,
    'text-anchor': 'top', 'text-offset': [0, 0.2], 'text-max-width': 8, 'text-optional': true
  },
  paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.5 }
});
const grow = (a, b) => ['interpolate', ['linear'], ['zoom'], 13, a, 17, b];

const MAIN = ['primary', 'trunk'];
const MID = ['secondary', 'tertiary'];

export const mapStyle = {
  version: 8,
  sources: { [SRC]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sky: {
    'sky-color': '#6d7896', 'horizon-color': '#b9c6dc', 'fog-color': '#b4c2da',
    'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8
  },
  light: { anchor: 'map', position: [1.3, 210, 35], color: '#ffffff', intensity: 0.42 },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': C.land } },
    fill('woonwijk', 'landuse', cls('residential'), C.residential),
    fill('groen', 'landcover', cls('grass', 'wood', 'wetland', 'farmland'), C.park, { 'fill-opacity': 0.8 }),
    fill('park', 'park', cls('national_park', 'nature_reserve'), C.park, { 'fill-opacity': 0.5 }),
    fill('sportveld', 'landuse', cls('pitch', 'track', 'cemetery'), C.pitch),
    fill('zand', 'landcover', cls('sand'), C.sand),
    { id: 'sloot', type: 'line', source: SRC, 'source-layer': 'waterway', filter: noTunnel, paint: { 'line-color': C.water, 'line-width': width(10, 0.5, 14, 2, 18, 10) } },
    fill('water', 'water', noTunnel, C.water),

    road('rand-klein', ['minor'], C.casing, width(13, 1.5, 15, 6, 18, 24), { minzoom: 13.5 }),
    road('rand-midden', MID, C.casing, width(10, 1.5, 14, 7, 18, 31), { minzoom: 11 }),
    road('rand-hoofd', MAIN, C.mainEdge, width(8, 1.5, 14, 9, 18, 38), { minzoom: 8 }),
    road('rand-snelweg', ['motorway'], '#a9b7cf', width(6, 1.5, 12, 6, 14, 11, 18, 44), { minzoom: 6 }),

    road('pad', ['path', 'pedestrian', 'track'], C.service, width(14, 0.8, 18, 5), { minzoom: 14 }),
    road('dienstweg', ['service'], C.service, width(14, 0.8, 18, 9), { minzoom: 14 }),
    road('klein', ['minor'], C.road, width(12, 0.6, 15, 4.5, 18, 20), { minzoom: 12 }),
    road('midden', MID, C.road, width(9, 0.8, 14, 5.4, 18, 27)),
    road('hoofd', MAIN, C.main, width(7, 0.8, 14, 7, 18, 33)),
    road('snelweg', ['motorway'], C.motorway, width(5, 0.8, 12, 4.4, 14, 8.500, 18, 38)),
    road('snelweg-streep', ['motorway'], C.motorwayLine, width(12, 0.8, 14, 2, 18, 9), { minzoom: 12 }),
    road('spoor', ['rail', 'transit'], C.rail, width(10, 0.7, 14, 1.8, 18, 6), { minzoom: 10 }),
    road('spoor-bielzen', ['rail', 'transit'], C.rail, width(14, 4, 18, 14), { minzoom: 14.5, cap: 'butt', extra: { 'line-dasharray': [0.15, 1.2] } }),

    {
      id: 'gebouwen', type: 'fill-extrusion', source: SRC, 'source-layer': 'building', minzoom: 13.5,
      filter: ['!', ['has', 'hide_3d']],
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, '#b6caea', 12, '#a9c0e6', 30, '#94aedb', 80, '#829fd1'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, ['coalesce', ['get', 'render_height'], 5]],
        'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 0.94
      }
    },

    label('naam-water', 'water_name', ['has', 'name'], { 'text-size': 14, 'text-max-width': 6 }, { 'text-color': C.waterLabel, 'text-halo-color': C.waterHalo }, 9),
    label('naam-gracht', 'waterway', isLine, { 'text-size': 12, 'symbol-placement': 'line' }, { 'text-color': C.waterLabel, 'text-halo-color': C.waterHalo }, 14),
    label('naam-straat', 'transportation_name', cls('minor', 'service', 'pedestrian', 'path'), { 'text-size': 12, 'symbol-placement': 'line' }, {}, 15.5),
    label('naam-hoofdweg', 'transportation_name', cls('primary', 'secondary', 'tertiary', 'trunk'), { 'text-size': 12, 'symbol-placement': 'line' }, {}, 14.5),

    pins('bus', ['all', cls('bus'), oneOf('subclass', 'bus_stop', 'bus_station')], 14.5, grow(0.5, 0.8)),
    pins('tram', oneOf('subclass', 'tram_stop'), 14, grow(0.55, 0.85)),
    pins('supermarkt', oneOf('subclass', 'supermarket'), 14, grow(0.65, 0.95)),
    pins('pont', ['any', cls('ferry_terminal'), oneOf('subclass', 'ferry_terminal')], 13, grow(0.7, 0.95)),
    pins('metro', ['all', cls('railway'), oneOf('subclass', 'station', 'halt', 'subway')], 11, grow(0.7, 1)),

    label('naam-buurt', 'place', cls('suburb', 'quarter', 'neighbourhood'), {
      'text-max-width': 8, 'text-padding': 10,
      'text-size': ['interpolate', ['linear'], ['zoom'], 11, 13, 15, 20], 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99]
    }, { 'text-halo-width': 2 }, 11, 16),
    label('naam-dorp', 'place', cls('town', 'village'), { 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 12, 13, 18] }, { 'text-halo-width': 2 }, 8, 15),
    label('naam-stad', 'place', cls('city'), { 'text-size': ['interpolate', ['linear'], ['zoom'], 5, 14, 11, 28] }, { 'text-halo-width': 2 }, 4, 12.5)
  ]
};
