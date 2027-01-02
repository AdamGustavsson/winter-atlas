# Mountain huts, hotels and piste restaurants

Open **Explore → Mountain huts & restaurants** or search by name. The close-ups use the same buildings as the ski and touring cameras. Start with `#refuge-des-cosmiques`, `#grand-hotel-du-montenvers` and `#gare-du-montenvers`. Orbit the hotel towards the railway to see the terrace, the lower storey and the bend below the hotel.

## Chalet Refuge de Lognan

The [Italian Bowl descent](http://127.0.0.1:8000/#montets-follow-italian-bowl) finishes on the snow beside the terrace. The [winter photograph](https://kayokot218.jimdofree.com/2016/01/08/chalet-refuge-de-lognan-2032m-tel-06-88-56-03-54/) shows the gable banner, chimneys, stepped stairwell windows and timber entrance wing. The [tourist office photograph](https://www.combloux.com/en/collective-housing/chalet-de-lognan-refuge/) provided the sign, shutters, flags and terrace details. The model uses the mapped building anchor and orientation. Dimensions and the ski approach are approximate.

## Refuge du Requin

Use `#refuge-du-requin` for the exterior and `#follow-refuge-du-requin` to join the group during the terrace stop in the Vallée Blanche classique film. Switch to first person to look back across the glacier. The group glides and poles across the high traverse, then carries skis up the last bank and through the glacier-facing gate. After the break they walk back down and clip in for the second descent.

The [winter view on Bergsteigen](https://www.bergsteigen.com/service/huetten/refuge-du-requin/) informed the stone wings, roof angles and solar panels. The timber terrace, ramp, bench, furnishings and colors are an interpretation. The illustrated approach and the game’s snow surface are unsuitable for navigation.

## Footage and photographs

- **Refuge des Cosmiques.** [Olivier Mansiot’s aerial footage](https://www.youtube.com/watch?v=F9OgxKv-UQw) shows how the building projects over the rock. The stepped roof, blue bay, dark timber, exposed supports and side landing also draw on [Le Dauphiné Libéré](https://www.ledauphine.com/economie/2024/08/02/refuge-des-cosmiques-des-travaux-attendus-pour-pallier-aux-dysfonctionnements-repetes) and [Linternaute](https://www.linternaute.com/sortir/escapade/1281583-les-plus-beaux-refuges-de-montagne/1283851-refuge-des-cosmiques). The [Abri Simond photograph](https://commons.wikimedia.org/wiki/File:Abri_Simond.jpg) gives a distant silhouette for the neighbouring shelter.
- **Montenvers.** [Mont Blanc Natural Resort’s railway footage](https://www.youtube.com/watch?v=xtDpW3zyu8g) informed the relationship between the platform, canopy and red coaches. The [railway journeys](RAILWAYS.md) animate the train and continue to the curved Nid d’Aigle refuge on the tramway side of the massif. [O’Bon Paris](https://www.obonparis.com/en/magazine/hotel-terminal-neige-refuge-du-montenvers-a-beautiful-isolation-in-chamonix-mont-blanc) and [Moka](https://www.moka-mag.com/articles/refuge-du-montenvers) show the hotel’s granite elevations, shutter colours, dormers and terrace.
- **Glacier huts.** Compare the balcony and metal cladding at [Grands Mulets](https://www.ledauphine.com/culture-loisirs/2024/03/27/ouverture-du-refuge-des-grands-mulets), the intersecting rooflines of [Le Requin](https://www.bergsteigen.com/service/huetten/refuge-du-requin/), the metal shell at [Vallot](https://www.ledauphine.com/haute-savoie/2015/04/28/deux-alpinistes-nicois-bloques-au-refuge-a-vallot-depuis-samedi-secourus) and the timber hut at [Les Mottets](https://www.seechamonix.com/restaurants/buvette-des-mottets-restaurant-chamonix-mont-blanc-valley-670427).
- **Aiguilles Rouges.** References include the pair at [Lac Blanc](https://www.ledauphine.com/economie/2023/06/09/le-refuge-du-lac-blanc-lance-sa-saison-d-ete), [Pierre à Bérard](https://www.chamonix360.com/pointsofinterest/refuge-de-la-pierre-a-berard), [La Chavanne](https://chamonixallyear.com/fr/restaurants-de-montagne/) and [La Bergerie de Planpraz](https://www.seechamonix.com/restaurants/la-bergerie-de-planpraz-restaurant-chamonix-main-town-649443).
- **Other piste sectors.** Exterior references include [Chalet de Lognan](https://outtrip.fr/gite-d-etape/refuge-de-lognan), [Plan Joran](https://www.seechamonix.com/restaurants/plan-joran-restaurant-and-cafe-grands-montets-649467), [Col de Balme](https://www.altituderando.com/spip.php?id_rando=2549&page=album-photo), [Hôtel du Prarion](https://www.ledauphine.com/economie/2026/02/17/des-restaurants-d-altitude-ferment-pour-faire-entendre-leur-voix) and [La Cha](https://www.chamonix.net/english/generic/La-Cha/6034).

## What is approximate

The 39 entries in [mountainHomes.js](mountainHomes.js) range from individually drawn landmarks to smaller chalets assembled from shared parts. The atlas uses IGN building footprints and terrain together with [OpenStreetMap mapping](dist/ski/sources.txt). A single model sometimes replaces several adjacent survey records. The additional Lac Blanc hut comes from the adjoining mapped area. One small outbuilding near Vallot sits about six metres east of its mapped centre to clear the existing illustrated ascent. The railway centre lines use the IGN survey with a smoothed grade.

Window counts, materials, signs, unseen elevations, structural supports and snow depths are interpretations. The smaller service buildings rely mainly on footprint and height. Other piste chalets use procedural variations. All geometry, lettering and surface patterns are generated locally. No photos or video frames ship with the models. The scene depicts a winter illustration and gives no information about current access or conditions.

## Verification

Run `node tools/check-homes.mjs` to check footprint replacement, geometry, roof normals, the rail alignment sample, close-up framing and route clearance. It samples nearby route centre lines at intervals of at most 20 cm against oriented bounding rectangles including eaves and decks. This measures clearance in plan only. Run `node tools/check-terminals.mjs` for the separate lift camera checks. When changing a building, inspect it from the route as well as the close-up, then rotate the viewport and check the lower edge against the snow.

## Grands Mulets approach

The [2010 profile](https://media.camptocamp.org/c2corg-active/1275841169_372257387BI.jpg), [2017 view](https://media.camptocamp.org/c2corg-active/1495978788_89932500BI.jpg) and [2021 detail](https://www.camptocamp.org/images/1308206) informed the two straight steel flights, the projecting terrace, mesh guards and solar panels. The [2017 ski tour](https://skitour.fr/sorties/79175) and [rock traverse](https://skitour.fr/photos_rep/1886/188690/5MJ5R.jpg) informed the ledge approach. The game uses original geometry and materials. The stair dimensions, tread count and cable anchors are fitted to the game terrain.

In *Ten more steps*, the siblings climb the rock at 0:34 and appear on the longer flight at 0:40. The cut skips the walk across the landing. The two climbers sample the same stair geometry with staggered footfalls. Their poles stay on their packs. The short flight leads to the terrace at the solar end. Both the story and the route are fictional illustrations unsuitable for navigation.
