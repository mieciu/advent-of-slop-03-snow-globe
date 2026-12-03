# Włocławek map extract

The geometry in `wloclawek.json` and `streets.json` is derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The source was the [OpenStreetMap API map extract](https://api.openstreetmap.org/api/0.6/map?bbox=19.057,52.654,19.079,52.670) for Włocławek, Poland. The circular crop has a 580 m radius, centered on 52.6637° N, 19.0694° E. Plan coordinates store the east and south offsets from that center in thousandths of a model unit. One model unit represents 116 m.

The extract includes the Vistula riverbanks and island from relation 3323473, the Zgłowiączka from way 255302018, green spaces and tree positions. Woodland polygons supply additional illustrative trees. The cathedral (way 255301996) and bridge (way 29881680) have separate landmark models.

The [building survey and texture credits](BUILDINGS.md) document the surrounding 3D buildings.

## Cathedral and bridge junction

The cathedral’s portal-to-choir axis runs about 30 degrees south of east. The local model is fitted to the 67.55 m mapped longitudinal extent, with its choir wall inset from the outer buttress. The Bednarska approach (way 168246997) joins the bridge at node 1795367148. Junction node 309764385 connects the approach to Wyszyńskiego, Tumska and Plac Mikołaja Kopernika. Plac Kopernika passes the southeast end of the cathedral and bends south. The street plan and satellite view were visually cross-checked on [Google Maps](https://www.google.com/maps/@52.66109,19.06841,230m/data=!3m1!1e3). Google imagery is used only as a visual reference.

The rendered carriageways come from complete OSM paths, buffered with tagged widths and lane counts where available. Paved surfaces meet at intersections and mapped crossing nodes locate the zebra crossings. The city documents the [mini-roundabout at this junction](https://www.wloclawek.eu/aktualnosc-7304-juz_od_marca_rondo_pinezkowe_na.html). Kerb radii, lane paint and the short tapers to the enlarged bridge deck are modeled details.

The offline extractor uses Shapely 2. Run `python scripts/extract_streets.py map.osm src/data/streets.json` with the source XML above to regenerate the street geometry. Run `python scripts/check_layout.py` to check the rendered cathedral footprint against drivable pavement and the continuity of all four street approaches.

## Orthophotography

`winter-ortho.webp` uses aerial imagery from the Polish national geodetic resource (PZGiK), published by the Head Office of Geodesy and Cartography (GUGiK) through [Geoportal’s Orthophotomap service](https://www.geoportal.gov.pl/en/data/orthophotomap-orto/). The [GUGiK data guide, section 3.4.2](https://opendata.geoportal.gov.pl/PublikacjeGUGiK/2021/GUGiK_2021_Praktyczne_Aspekty_Infrastryktury_Danych_Przestrzenych_w_Polsce_cz2_6MB.pdf#page=61) permits free reuse of orthophotomaps.

The source is the [StandardResolution WMTS](https://mapy.geoportal.gov.pl/wss/service/PZGIK/ORTO/WMTS/StandardResolution?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetCapabilities), retrieved on 3 December 2026. The 25 JPEG tiles come from layer ORTOFOTOMAPA, matrix EPSG:2180:13, columns 1491–1495 and rows 1167–1171. The completed mosaic was warped from PL-1992 into the model’s local north-up coordinate system, then cropped to 1,160 m square. A winter color treatment adds illustrated snow and river ripples. Snowfall and color represent the model’s imagined winter conditions.
