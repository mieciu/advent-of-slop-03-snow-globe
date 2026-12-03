# Włocławek in miniature

An interactive snow globe of Włocławek for Day 3 of Advent of AI Slop. Drag to turn it, shake the globe to stir the snow, or select a landmark for a closer look at the bridge, cathedral or waterfront. In a close-up, right-drag or pan with two fingers to explore the surrounding buildings. Focus the canvas to rotate with the arrow keys, zoom with + and −, or return home with Home.

[Open the snow globe](https://mieciu.github.io/advent-of-slop-03-snow-globe/)

## Building locally

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

The Vite and Three.js site runs entirely in the browser. GitHub Actions publishes successful builds from `main`.

## Sources

The [map extract notes](src/data/README.md) document the shoreline, aerial imagery and streets. The cathedral sits on its mapped footprint beside the Bednarska, Wyszyńskiego, Tumska and Plac Kopernika junction. The bridge follows the city’s [published span dimensions](https://ted.europa.eu/pl/notice/426954-2025/pdfs), with a wider deck and taller trusses for visibility inside the globe. [Surrounding buildings](src/data/BUILDINGS.md) use surveyed three-dimensional geometry from Poland’s Head Office of Geodesy and Cartography (GUGiK).

The field notes in the site include both [reference photographs and their credits](src/photos.ts).
