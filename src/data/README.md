# Włocławek map extract

The geometry in `wloclawek.json` is derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The source was the [OpenStreetMap API map extract](https://api.openstreetmap.org/api/0.6/map?bbox=19.057,52.654,19.079,52.670) for Włocławek, Poland. The circular crop has a 580 m radius, centered on 52.6637° N, 19.0694° E. Plan coordinates store the east and south offsets from that center in thousandths of a model unit. One model unit represents 116 m.

The extract includes the Vistula riverbanks and island from relation 3323473, the Zgłowiączka from way 255302018, clipped building outlines, road and footpath centerlines, green spaces, and tree positions. Woodland polygons supply additional illustrative trees. Building heights use OSM height or floor counts where available, with estimated heights elsewhere. Roofs, façades, tree shapes, and snow cover are modeled details. The cathedral (way 255301996) and bridge (way 29881680) have separate landmark models.

## Orthophotography

`winter-ortho.webp` uses aerial imagery from the Polish national geodetic resource (PZGiK), published by the Head Office of Geodesy and Cartography (GUGiK) through [Geoportal’s Orthophotomap service](https://www.geoportal.gov.pl/en/data/orthophotomap-orto/). The [GUGiK data guide, section 3.4.2](https://opendata.geoportal.gov.pl/PublikacjeGUGiK/2021/GUGiK_2021_Praktyczne_Aspekty_Infrastryktury_Danych_Przestrzenych_w_Polsce_cz2_6MB.pdf#page=61) permits free reuse of orthophotomaps.

The source is the [StandardResolution WMTS](https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMTS/StandardResolution?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetCapabilities), retrieved on 3 December 2026. The 25 JPEG tiles come from layer ORTOFOTOMAPA, matrix EPSG:2180:13, columns 1491–1495 and rows 1167–1171. The completed mosaic was warped from PL-1992 into the model’s local north-up coordinate system, then cropped to 1,160 m square. A winter color treatment adds illustrated snow and river ripples. Snowfall and color represent the model’s imagined winter conditions.
