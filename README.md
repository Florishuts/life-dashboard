# Life dashboard

Mijn persoonlijke dashboard. De tabbladen: een kaart van Amsterdam, taken voor vandaag, doelen en geld.

## Privacy
- Plekken, taken, doelen en bedragen staan alleen in de browser op het eigen apparaat. Ze staan niet in deze code.
- Zet nooit een exportbestand (`life-dashboard-….json`) op GitHub. `.gitignore` houdt die tegen bij git, maar niet als je bestanden met de hand uploadt.
- De kaart wordt geladen bij OpenFreeMap. Die server ziet welk stukje kaart je bekijkt, maar niet je plekken, namen of notities.

## Waar staat wat
- `js/map-style.js`: kleuren en lagen van de kaart
- `js/icons.js`: iconen, categorieën en hun kleuren
- `js/app.js`: knoppen, panelen en legenda
- `js/pages.js`: de tabbladen Vandaag, Doelen en Geld
- `js/store.js`: opslaan, exporteren en importeren
- `css/style.css`: vormgeving
- `sw.js`: laat de app ook zonder internet openen

Er is geen bouwstap: GitHub Pages kan deze map direct tonen.

## Bronnen
Kaart: [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/), gegevens van [OpenStreetMap](https://www.openstreetmap.org/copyright). Techniek: [MapLibre GL JS](https://maplibre.org) (BSD-3). Lettertype: Barlow (OFL). De iconen zijn zelf getekend.
