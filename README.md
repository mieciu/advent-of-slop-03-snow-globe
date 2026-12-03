# Włocławek in miniature

An interactive snow globe of Włocławek for Day 3 of Advent of AI Slop. Drag to turn it, shake the globe to stir the snow, or select the bridge and cathedral for a closer look. Focus the canvas to rotate with the arrow keys, zoom with + and −, or return home with Home.

[Open the snow globe](https://mieciu.github.io/advent-of-slop-03-snow-globe/)

## Building locally

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

The Vite and Three.js site runs entirely in the browser. GitHub Actions publishes successful builds from `main`.

## Sources

The [map extract notes](src/data/README.md) document the shoreline, street network and building footprints. The green bridge follows the city's [published span dimensions](https://ted.europa.eu/pl/notice/426954-2025/pdfs). Both landmarks have been enlarged to keep their shapes visible inside the globe. Surrounding buildings use approximate heights and roof details where information is missing.

The field notes in the site include both [reference photographs and their credits](src/photos.ts).
