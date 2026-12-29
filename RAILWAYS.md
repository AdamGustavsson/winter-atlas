# Mountain railways

Open **Explore → Mountain railways** to orbit the trains, viaduct and stations. Start any journey directly from **Experiences**. Select a chapter to jump ahead, or pause and drag the timeline to inspect a particular curve. Sound is opt-in.

| Journey | Local link fragment | Highlights |
| --- | --- | --- |
| Train du Montenvers · 4 min 30 s | `#train-du-montenvers-flight` | Leave Chamonix, loop through Les Planards, cross the viaducts at 3:43 and 3:56, then arrive beneath the Montenvers canopy. |
| Tramway du Mont-Blanc · 6 min | `#tramway-du-mont-blanc-flight` | Enter the atlas below Motivon, stop at Col de Voza and reach Bellevue at 3:31. The camera continues over Mont Lachat to Nid d’Aigle. |
| Mont-Blanc Express · 12 min 05 s | `#mont-blanc-express-flight` | Leave Les Houches, reach Chamonix at 4:14 and Argentière at 8:30, pass beneath Les Montets and stop at Vallorcine at 11:55. |

Stationary views use `#train-du-montenvers`, `#viaduc-du-montenvers`, `#gare-du-montenvers`, `#tramway-du-mont-blanc`, `#nid-d-aigle`, `#mont-blanc-express` and `#gare-de-vallorcine`. In other views the trains shuttle at an illustrative speed. The films compress time and take an exterior view over the mountain while the train passes through tunnels. The tram stays at Bellevue for the upper section, following the [operator’s distinction between winter and summer termini](https://www.tramwaydumontblanc.fr/en/). The atlas gives no timetable or live operating information.

The cleared track ends just past the tram at Bellevue. On the way to Nid d’Aigle, patches of snow cover the sleepers while most of the rail tops remain visible. Tunnels and galleries stay clear. Railway cameras rise over nearby treetops, and passing branches can briefly obscure the train.

## Survey and interpretation

[IGN BD TOPO](https://geoservices.ign.fr/bdtopo) provides the railway geometry, including the two Planards bends, the alignment to the new upper terminus, bridge and tunnel flags and the outline of the Nid d’Aigle refuge. The working coordinates are Lambert-93 metres relative to 1,000,000 east and 6,540,000 north, with positive Z south. [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) provided additional stop and building references, including the separate winter stop at Bellevue.

- The Montenvers film follows the whole passenger journey. The mesh includes the track beyond the departure point towards the Chamonix buffer stop. The alignment meets the modelled upper station canopy.
- The tram mesh begins at the atlas’s western pan limit, X = −11,240 m, on the approach to Motivon. Le Fayet, Saint-Gervais and the intervening lower line are outside this view. The camera continues past the winter terminus along the [Nid d’Aigle extension](https://hautesavoie.fr/prolongement-de-la-voie-du-tramway-du-mont-blanc-jusquau-nid-daigle-fin-du-chantier/). Heights through the tunnels and along the extension are interpolated where IGN has no elevation. The final platform is set at approximately 2,412 m.
- The model follows a single running line through passing loops and omits sidings. Stations, protective galleries, stairways, piers, wire supports, rolling stock and sounds are illustrations. Train dimensions, speeds, stopping times and structure boundaries are approximate. Ski routes are unchanged.

## Mont-Blanc Express

The valley train covers 22.4 km between the platforms at Les Houches and Vallorcine. The 14 station positions come from [SNCF Réseau’s Liste des gares](https://ressources.data.sncf.com/explore/dataset/liste-des-gares/) for line 896000. We projected the Lambert-93 positions onto the IGN line and rounded them to nearby samples. The adapted station data in [express.js](express.js) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The timetable, platform sides and architecture are illustrative. The [winter service chart](https://www.chamonix.com/sites/default/files/media/brochures/Chamonix-hiver_2026_affiches_A3_V3.pdf) includes Les Houches. The atlas pauses at every stop even when a real service would skip a halt.

A [Z 850 technical description](https://train-mont-blanc.fr/materiel/z850/), [Chamonix winter footage](https://www.youtube.com/watch?v=utdc70yEp7w) and [Les Houches departures](https://www.youtube.com/watch?v=cra-_9-55sE&t=328s) document the three red-and-white sections. The model uses a centre motor car and two cab trailers, a lateral conductor and no central rack. The camera looks over the pass while the train runs beneath Les Montets. The two shorter tunnels follow the same exterior camera convention. The line ends just beyond each platform in the atlas.

## Visual references

[Mont Blanc Natural Resort’s railway footage](https://www.youtube.com/watch?v=xtDpW3zyu8g) informed the red coaches and platform. The [Montenvers operator’s engineering notes](https://www.montenverstrain.com/en/the-train-in-numbers/) distinguish the shorter Planards tunnel from the curved Grépon tunnel and describe the eight galleries, the mixed steel and masonry Bois crossing and the 11 arches of the Montenvers viaduct.

[Jean-Pierre Grellier’s winter footage](https://www.youtube.com/watch?v=sTOxtU9lzS8) shows the green Anne set with its silver doors, twin stripes, dark cab glazing and red ploughs. The [Nid d’Aigle extension report](https://www.youtube.com/watch?v=VQp493QqF9Q) shows the mountain setting. [Auvergne-Rhône-Alpes Tourisme](https://www.auvergnerhonealpes-tourisme.com/fiches/refuge-du-nid-daigle/) shows the curved timber refuge and terrace. The drawings and mechanical sound loop are original. No media from these sources is embedded.

## Rebuilding and checks

The checked-in `railLines.json` is sufficient for `npm run build`. To resample it, run `python3 tools/railways.py /path/to/survey` with NumPy and SciPy. The three cached feature collections come from IGN WFS 2.0, layer `BDTOPO_V3:troncon_de_voie_ferree`, GeoJSON in EPSG:2154 sorted by `cleabs`. The bounding boxes are `996000,6539900,1004800,6547330` for `troncon_de_voie_ferree0.json` and `983000,6532500,995000,6543000` for `tram-rails.json` and `988500,6537000,1010800,6558000` for `express-rails.json`. Feature numbers in the script refer to this extraction. Recheck them when refreshing IGN.

`montenversTrack.js` packs the three lines into a sparse, metre-spaced terrain layer shared by the CPU and WebGL. Bridges and deep tunnels retain their underlying terrain. `railwayModels.js` builds track sections and coaches. `railway.js` uses bogies and articulation points to compute its pitch and heading and synchronises the cameras and audio with the player.

Run `node tools/check-railways.mjs` with Node 22, Python, NumPy and Pillow. It checks the geometry, grade, sampled terrain cut, train movement, camera motion at two aspect ratios and the sound generator. The camera clearance test uses the regional grid and decoded ski squares. It excludes individual branches, buildings, shader snow displacement and the separate Mottets inset. Visually check all three departure views, the viaduct and the approaches after changing the route.
