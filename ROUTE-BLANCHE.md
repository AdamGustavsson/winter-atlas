# Route Blanche and the French Mont Blanc Tunnel

Open `#route-blanche-flight` to start at the bend in Les Chavants at 1:00. The timeline includes an optional first minute across the Égratz viaducts. The camera follows the N205 through Les Houches and Les Bossons, climbs the switchbacks and passes the toll booths. At 6:29 it approaches the French portal. The flight ends underground at 8:30, before the French survey limit. Use `#tunnel-du-mont-blanc-flight` for the portal and tunnel alone.

| Explore view | URL fragment |
| --- | --- |
| Viaduc des Égratz | `#viaduc-des-egratz` |
| Route Blanche | `#route-blanche` |
| Lacets de la N205 | `#lacets-de-la-n205` |
| Plateforme du tunnel | `#plateforme-du-tunnel` |
| Péage du Mont Blanc | `#peage-du-mont-blanc` |
| Tunnel du Mont Blanc | `#tunnel-du-mont-blanc` |

## Survey and interpretation

The two carriageways and approach follow [IGN BD TOPO](https://geoservices.ign.fr/bdtopo), © IGN, Licence Ouverte 2.0. [ATMB describes the RN205 corridor](https://www.atmb.com/connaitre-atmb/qui-est-atmb/la-route-blanche-rn205-la-voie-dacces-a-chamonix-et-au-tunnel-du-mont-blanc/). The last approach, booths and service areas use an interpreted layout based on [IGN BD ORTHO](https://geoservices.ign.fr/bdortho) and the [French toll camera](https://www.chamonix.com/webcams/peage-france-tunnel-du-mont-blanc). The reference images are not bundled.

The [operator’s guide](https://www.tunnelmb.net/public/files/301/01--carta-dei-servizi-fra-2026.pdf#page=6) informed the portal and high point elevations. The IGN tunnel line supplies the plan only. The vertical curve, lining, lights, emergency equipment, portals, buildings, signs and traffic are illustrative. Secondary tunnels along the motorway have simplified entrances. There is no Italian approach or live traffic feed. Do not use the model for navigation or traffic information.

## Rebuilding the lines

The viewer builds from the two checked-in JSON files. To regenerate them, use the December 2026 IGN snapshot. The [Géoplateforme WFS](https://data.geopf.fr/wfs/ows) requests use WFS 2.0.0 GetFeature, type BDTOPO_V3:troncon_de_route, EPSG:2154 for both SRSNAME and BBOX, application/json output and SORTBY cleabs. Keep the four responses together. Feature keys or pagination may change in a later survey.

| Cache file | Lambert-93 bounding box | Count | Start index |
| --- | --- | ---: | ---: |
| blanche-west.json | 988000,6538000,996500,6543500 | 5000 | 0 |
| blanche-west2.json | 989100,6543400,989900,6544050 | 5000 | 0 |
| troncon_de_route0.json | 996000,6539900,1004800,6547330 | 3000 | 0 |
| troncon_de_route3000.json | 996000,6539900,1004800,6547330 | 3000 | 3000 |

Run `python3 tools/blanche.py /path/to/cache` with NumPy and SciPy. The tool follows directed road segments, smooths elevations and records the French part of the bore. It writes `blanche.json` and `tunnelAxis.json`. Run `npm run build` to refresh the viewer.

## Verification

Run `node tools/check-blanche.mjs` with Python 3, NumPy and Pillow available. It checks mesh indices, both traffic directions and lane choices, the Les Chavants starting chapter, bridge transitions, road clearance and both landscape and portrait camera paths. The clearance check samples nine positions across the exposed road every metre, both directly and on three terrain grids. For visual checks, inspect the viaduct end at 0:20, the long span at 0:27 and the crossing at 0:41. At the portal, check that the camera passes under the roof and the pavement continues into the lit lining.
