// Alle iconen zijn zelf getekend, in een vlak van 24 bij 24.
const PATHS = {
  thuis: '<path d="M12 2.500 1.800 11.300l1.900 2.200L5 12.400V21h5.200v-5.500h3.600V21H19v-8.600l1.300 1.100 1.900-2.200z"/>',
  studie: '<path d="M12 3 .8 8.600 12 14.200l8.300-4.150V16h2V8.600zM5 12.900v4.300c1.700 2 4.200 3.100 7 3.100s5.300-1.100 7-3.100v-4.300l-7 3.500z"/>',
  werk: '<path fill-rule="evenodd" d="M8 6V3h8v3h6v6.200l-8 2V12h-4v2.200l-8-2V6zm2.400 0h3.200v-.8h-3.200zM2 14.400l8 2V18h4v-1.600l8-2V21H2z"/>',
  eten: '<path d="M4 2h1.800v6h1.100V2h1.900v6h1.100V2H11.700v7.200c0 1.700-1 2.900-2.300 3.300V22H6.300v-9.500C5 12.100 4 10.900 4 9.200zM20 2v20h-3.100v-7.500H14V8.500C14 4.800 16.500 2.300 20 2z"/>',
  sport: '<path d="M1 9.500h2V7h3.400v3.300h11.200V7H21v2.500h2v5h-2V17h-3.400v-3.300H6.400V17H3v-2.500H1z"/>',
  vrienden: '<path d="M12 21.500 3.200 12.700C.6 10 .9 6 3.500 4 6.200 1.900 9.900 2.600 12 5.700c2.100-3.100 5.800-3.800 8.500-1.700 2.600 2 2.900 6 .3 8.700z"/>',
  supermarkt: '<path fill-rule="evenodd" d="M6.800 9 10.300 2.500l2 1.100L9.500 9h5l-2.800-5.400 2-1.100L17.200 9H22v3h-1.200L19 21.500H5L3.200 12H2V9zM8 12.800v5.700h1.700v-5.700zm3.150 0v5.700h1.700v-5.700zm3.150 0v5.700H16v-5.700z"/>',
  metro: '<path fill-rule="evenodd" d="M7.500 2h9C18.500 2 20 3.500 20 5.500v9c0 1.900-1.300 3.200-3 3.500l2 4h-2.800l-1-2H8.800l-1 2H5l2-4c-1.700-.3-3-1.600-3-3.500v-9C4 3.500 5.500 2 7.500 2zM6.800 5.500V11h10.400V5.500zM8 13.200a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800zm8 0a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800z"/>',
  tram: '<path fill-rule="evenodd" d="M6 1h12v2h-4.500L13 5h3c1.700 0 3 1.300 3 3v9c0 1.300-.8 2.400-2 2.800l1.500 2.700h-2.600L14.500 20h-5l-1.400 2.500H5.500L7 19.800c-1.200-.4-2-1.500-2-2.800V8c0-1.700 1.300-3 3-3h2.500l.5-2H6zm1.500 6.800v5h9v-5zm3 7.200v2.300h3V15z"/>',
  bus: '<path fill-rule="evenodd" d="M5.500 3h13C20.400 3 22 4.600 22 6.500V19h-2v2.500h-3.500V19h-9v2.500H4V19H2V6.500C2 4.600 3.600 3 5.500 3zM4.800 6.500V12h6V6.500zm8.400 0V12h6V6.500zM6.300 14a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800zm11.400 0a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800z"/>',
  pont: '<path d="M10.500 1.500h3V4H18v5.200l3.500 1.300-2.400 6.500c-1 .1-1.700-.3-2.600-1-1.600 1.300-3 1.300-4.500 0-1.500 1.300-2.900 1.300-4.500 0-.9.700-1.600 1.100-2.600 1L2.500 10.500 6 9.200V4h4.500zM8.500 6.500v1.800L12 7l3.500 1.300V6.500zM2 19c2 .3 3.700-.1 5.300-1.300 1.700 1.300 3 1.300 4.700 0 1.700 1.300 3 1.300 4.700 0C18.300 18.900 20 19.300 22 19v2.700c-2 .2-3.700-.1-5.300-1.100-1.700 1.100-3 1.100-4.700 0-1.700 1.100-3 1.100-4.700 0-1.600 1-3.300 1.300-5.300 1.100z"/>',
  alles: '<path fill-rule="evenodd" d="M12 1.500 22.500 12 12 22.500 1.500 12zm0 6L7.500 12l4.500 4.500 4.500-4.500z"/>',
  legenda: '<path d="M2 4.500 8 2.500v17l-6 2zM9.700 2.500l4.600 2v17l-4.600-2zM16 4.500l6-2v17l-6 2z"/>',
  kaart: '<path fill-rule="evenodd" d="M12 1.500c4.400 0 7.700 3.300 7.700 7.500 0 5.300-7.700 13.500-7.700 13.500S4.300 14.300 4.300 9c0-4.200 3.300-7.500 7.700-7.500zM12 5.500 8.500 9l3.500 3.500L15.500 9z"/>',
  vandaag: '<path d="M10.700 1h2.600v4h-2.600zM3.200 5l1.800-1.800L7.800 6 6 7.800zM19 3.200 20.800 5 18 7.800 16.200 6zM5 15a7 7 0 0 1 14 0zM1 17h22v2.500H1zM5 21h14v2H5z"/>',
  doelen: '<path d="M4 1.500h2.600V3H20l-3.500 4.700L20 12.500H6.600v10H4z"/>',
  geld: '<path fill-rule="evenodd" d="M2 5h17v3h3v12H2zm12.500 7v4H20v-4zM4.500 7.200V8h12v-.8z"/>',
  data: '<path d="M10.600 2h2.800v8.200l2.700-2.700 2 2L12 15.600 5.900 9.500l2-2 2.700 2.700zM3 15h2.800v4h12.400v-4H21v7H3z"/>',
  sluit: '<path d="m5.300 3.300 6.700 6.700 6.700-6.700 2 2L14 12l6.700 6.700-2 2L12 14l-6.700 6.700-2-2L10 12 3.300 5.300z"/>',
  // De drie andreaskruisen van Amsterdam
  centrum: '<path stroke="currentColor" d="M12 3.25l1.95-1.95 0.95 0.95L12.95 4.20l1.95 1.95-0.95 0.95L12 5.15l-1.95 1.95-0.95-0.95L11.05 4.20l-1.95-1.95 0.95-0.95zM12 11.05l1.95-1.95 0.95 0.95L12.95 12.00l1.95 1.95-0.95 0.95L12 12.95l-1.95 1.95-0.95-0.95L11.05 12.00l-1.95-1.95 0.95-0.95zM12 18.85l1.95-1.95 0.95 0.95L12.95 19.80l1.95 1.95-0.95 0.95L12 20.75l-1.95 1.95-0.95-0.95L11.05 19.80l-1.95-1.95 0.95-0.95z"/>'
};

// Mijn eigen plekken: gekleurde speldjes.
export const CATEGORIES = [
  { id: 'thuis', label: 'Thuis', color: '#ffd95e' },
  { id: 'studie', label: 'Studie', color: '#5fe9dd' },
  { id: 'werk', label: 'Werk', color: '#a4f2ae' },
  { id: 'eten', label: 'Eten', color: '#ffb68a' },
  { id: 'sport', label: 'Sport', color: '#cdb2ff' },
  { id: 'vrienden', label: 'Vrienden', color: '#ff9fc6' }
];
// Openbare plekken uit OpenStreetMap, voor de hele stad: witte speldjes.
export const PUBLIC = [
  { id: 'supermarkt', label: 'Supermarkt', color: '#f4f8ff' },
  { id: 'metro', label: 'Trein en metro', color: '#f4f8ff' },
  { id: 'tram', label: 'Tramhalte', color: '#f4f8ff' },
  { id: 'bus', label: 'Bushalte', color: '#f4f8ff' },
  { id: 'pont', label: 'Pont', color: '#f4f8ff' }
];
export const categoryOf = (id) => CATEGORIES.find((c) => c.id === id);
export const kindOf = (id) => categoryOf(id) ?? PUBLIC.find((c) => c.id === id);

export function icon(name) {
  const box = document.createElement('span');
  box.className = 'icon';
  box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${PATHS[name]}</svg>`;
  return box;
}

// Het speldje op de kaart: een afgerond vierkant met een puntje eronder.
export const PIN = { width: 36, height: 42 };
export function pinSvg(id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN.width}" height="${PIN.height}" viewBox="0 0 36 42" aria-hidden="true">
    <path d="M10 2h16a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8h-3.500L18 39.500 13.500 34H10a8 8 0 0 1-8-8V10a8 8 0 0 1 8-8z" fill="${kindOf(id).color}" stroke="#1c2130" stroke-width="2.200" stroke-linejoin="round"/>
    <g transform="translate(7.800 7.800) scale(.85)" fill="#1c2130">${PATHS[id]}</g></svg>`;
}
export function badge(id) {
  const el = document.createElement('span');
  el.className = 'badge';
  el.innerHTML = pinSvg(id);
  return el;
}
