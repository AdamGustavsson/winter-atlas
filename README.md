# Mont Blanc · Winter Atlas

[Open the public atlas](https://mont-blanc-winter-atlas.pages.dev/) · [Aiguille du Midi](https://mont-blanc-winter-atlas.pages.dev/#aiguille-du-midi) · [Grands Mulets flight](https://mont-blanc-winter-atlas.pages.dev/#grands-mulets-flight)

Explore the Mont Blanc massif in a WebGL2 browser. Follow ski tours, ride lifts or fly over the terrain. The routes and glacier features are illustrations. **Do not use the atlas for navigation or current mountain conditions.**

[Report an issue](https://github.com/AdamGustavsson/winter-atlas/issues/new) · [Contribute](#contribute) · [Production releases](#production-releases)

## Run locally

The complete viewer is checked into `dist/`. For a quick preview, run this from the repository root and open [localhost](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Choose **Fly** between Pistes and Touring to see both launch points. Select a marker or **Fly** in the list to take the controls at Planpraz or Pas de Chèvre. **Watch** plays the corresponding film. Close the picker to restore the previous map view. The search, light, sound and settings controls are in the upper right. Settings includes place names, full screen, language and help.

[Flight over Chamonix](http://127.0.0.1:8000/#flight-over-chamonix) is a 180-second film in nine shots. Follow the red Brévent cabin, launch from the south side of Planpraz, and land at Bois du Bouchet. Use the chapter menu to jump between shots and the speaker button to enable sound. Three cuts skip travel time. The flight path is fictional and unsuitable for flight planning.

Choose **Freeride** to take over mid-flight or [start above Planpraz](http://127.0.0.1:8000/#flight-over-chamonix-freeride). Starting during setup or after landing also puts you above Planpraz. Steering starts immediately. A/D turn, W dives and S flares. The arrow keys and touch controls do the same. Follow the orange pointer toward Bois du Bouchet or choose your own line. Space pauses, V switches camera, R retries from the handoff and Escape returns to the film. On touchdown the pilot takes four steps, turns to the collapsing wing and looks up. This plays at your actual landing spot in either camera. Height is measured above the modeled ground. Obstacles are approximate.

Freeride uses a synthetic clear winter afternoon. The moving air depends on slope exposure, altitude and time. A warm core leans downwind and cools as it rises, with sinking air around its edges. The second readout is smoothed vertical speed in m/s. Climb tones follow the sound toggle. A scripted film keeps its original path. This simulation uses assumed weather and illustrative wing performance, with no live weather or flight guidance.

### Sea of clouds

In **Fly**, choose **Watch** beside [Sea of clouds](http://127.0.0.1:8000/#sea-of-clouds) for a 41-second turn above the valley at sunset. Press **M** for sound and **H** for an unobstructed view. The camera moves past the point opposite the sun, where coloured rings form in the mist. The wing and harness cast a separate moving shadow.

Choose **Freeride** during the film or [take control at 24 seconds](http://127.0.0.1:8000/#sea-of-clouds-freeride). Look for three circling choughs. They follow the same rising air that lifts the wing. Listen for the climb tone and watch vertical speed as you turn back through the lift. The cloud bank fades on descent to keep the ground visible. The weather, optics and flight model are illustrative.

### Mobile browsers

The Instagram in-app browser gets a small still of the Chamonix valley, a button to copy the complete URL with an Instagram source label and a selectable address if clipboard access fails. Only the Instagram user-agent token selects this page. Opening the link in a regular browser loads the original view, including its query and fragment. Keep the 3D script out of static script and preload tags to prevent speculative downloads.

On iPhone, iPad and Android, expand **Save as an app** in Settings or on the welcome page for home-screen instructions. This guide and the welcome page support Swedish, English and French. The viewer itself retains its English and French controls. The app icon opens the atlas overview and requires a connection. There is no offline terrain cache.

For a local regression check with Chrome and Playwright installed, serve the site as above and run `node tools/check-mobile.cjs 8000`. It simulates mobile user agents, exercises copying and selection, checks the network requests and opens Midi Z in WebGL. Use real devices to verify native menus and installation.

### Analytics

The [root Pages Function](functions/index.js) reports a GA4 `page_view` for each successful top-level document navigation on the production hostname, including cache revalidation. It skips Instagram, prefetches, known bots, Do Not Track and Global Privacy Control. Browsers without Fetch Metadata headers are omitted. Each reload can count again. In-page changes such as moving the camera or changing the URL fragment do not count.

There is no browser analytics tag, tracking cookie or stored visitor ID. Cloudflare sends a fixed title and URL, fresh random client ID, event time as session ID and a minimal 1 ms engagement parameter to the [GA4 Measurement Protocol](https://developers.google.com/analytics/devguides/collection/protocol/ga4) EU endpoint. Advertising consent fields are denied. Use **Views** or the **page_view** event count. Users, sessions, location, session attribution and engagement are not meaningful in this setup.

Use **Views** with the event-scoped dimensions **Atlas trafikkälla** (`atlas_source`), **Atlas medium** (`atlas_medium`) and **Atlas kampanj** (`atlas_campaign`). They describe each landing link. A forwarded or reloaded link can keep its original label. Untagged visits with no external referrer appear as `direct_or_unknown`. Unrecognized external sites are grouped as `other`.

The Instagram copy button and manual fallback add `utm_source=instagram` to an untagged link before the view fragment. Existing sources take precedence. For a Reel caption or direct browser opens, use [the short Reel link](https://mont-blanc-winter-atlas.pages.dev/?ig=reel). This selects Instagram, social and `winter_atlas_reel`. The server also recognizes the campaign `winter_atlas` via standard UTM parameters. Only values on the allowlists in [the page function](functions/index.js) are sent. Unknown parameter values, click IDs, referring domains and full URLs are never forwarded.

Keep `GA4_API_SECRET` in the Cloudflare Pages production environment as an encrypted secret. To rotate it, create a secret on the same web stream, update the binding, redeploy, verify in Realtime and retire the previous secret. Missing credentials disable reporting. Delivery runs in the background. Run `node --test tools/check-pageviews.mjs` to check the payload and exclusions without contacting Google.

## Build and test

Use Node.js 22 or newer and npm. The lockfile pins Three.js 0.171.0 and esbuild 0.28.2.

```sh
npm ci
npm run build
npm test
```

The build bundles `main.js` into `dist/app.js`. It reuses the checked-in terrain and route assets. `npm test` runs the tour checks. For terrain or route changes, also run `python3 tools/check.py` with NumPy, Pillow and SciPy installed. See [Verification](#verification) for coverage.

After changing a source listed in `mobileTextures.json`, run `python3 tools/pack-mobile-textures.py` with Pillow installed. Commit the generated compact sheets and manifest with the rebuilt bundle. The compact survey keeps every elevation correction sample.

To check actual mobile rendering, serve `dist/` locally and run `node tools/check-mobile-render.cjs 8000` with Playwright, WebKit and Chromium installed. The check opens an Instagram-tagged link in an iPhone-sized browser, verifies the terrain pixels and exercises a flyover and free skiing.

## Contribute

Anyone can [report a problem or suggest an improvement](https://github.com/AdamGustavsson/winter-atlas/issues). For a visual bug, include the atlas link with its `#` view, a screenshot and the browser you used.

1. [Fork Winter Atlas](https://github.com/AdamGustavsson/winter-atlas/fork) and create a branch from `main` in your fork.
2. Make your changes. For viewer changes, [build and test](#build-and-test) locally and commit the rebuilt `dist/app.js` alongside the source. Documentation edits need no rebuild.
3. [Open a pull request](https://github.com/AdamGustavsson/winter-atlas/compare) from your branch to `AdamGustavsson/winter-atlas:main`. Describe what changed and how you checked it.

See the [contribution guide](CONTRIBUTING.md) for commands, terrain checks and asset credits. Contributors need no Cloudflare access. Opening a PR does not run the release workflow or publish a preview.

## Review a PR before merging

Start with **Files changed** on GitHub. For a visual check, the committed `dist/` usually lets you skip installing packages. The viewer still runs contributor JavaScript. Follow the [isolated preview instructions](CONTRIBUTING.md#preview-an-external-pr) for code you do not trust.

## Production releases

**Merging starts the checks. Publishing requires a separate approval from [Adam Gustavsson](https://github.com/AdamGustavsson).** This applies to every merge, including documentation changes.

1. **Authorize.** When Adam merges a PR into `main`, [Publish Winter Atlas](https://github.com/AdamGustavsson/winter-atlas/actions/workflows/pages.yml) verifies the owner and the exact merge commit. Direct pushes and fork updates cannot publish the atlas.
2. **Verify.** GitHub Actions runs `npm ci`, rebuilds the viewer, checks that tracked files in `dist/` still match the commit and runs `npm test`.
3. **Approve.** The publish job waits for the owner. In the workflow run, select **Review deployments** → **production** → **Approve and deploy**. The public site stays on the previous release until the upload succeeds.
4. **Publish.** A separate runner checks that the commit is still at the tip of `main`, uploads the committed `dist/` files and `functions/index.js` to Cloudflare Pages and compares the live HTML and JavaScript with the release.

If a run fails, check the failed step in [Actions](https://github.com/AdamGustavsson/winter-atlas/actions/workflows/pages.yml). For a transient failure on the current commit, the owner can select **Re-run all jobs** and approve production again. If `main` has advanced, use the newer run.

The [workflow](.github/workflows/pages.yml) reads `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` during upload. Store both as **environment secrets** in the `production` environment, which accepts only `main`. Keep credentials out of variables, commits and PRs.

## License and credits

Copyright © 2026 Adam Gustavsson. The original viewer code and build scripts are licensed under the [GNU General Public License version 3 only](LICENSE) (GPL-3.0-only), without warranty. The bundled viewer includes [Three.js under MIT](dist/three-license.txt).

Data and media retain their respective terms. See the [map and ski data sources](dist/ski/sources.txt), [recording credits](dist/sound-credits.txt), [terrain](#terrain) and [merged surveys](#merged-surveys). OpenStreetMap-derived databases are under ODbL 1.0. Keep attribution and license notices with redistributed material. The code license does not grant blanket permission to reuse all assets.

## Using the atlas

The massif flyover and the four ski tour flybys start at **2×**. Exiting a flyby restores the previous playback speed. The speed button cycles through **1× → 1.5× → 2× → 1×** with an extra half-speed step for park runs and both rescue films.

Choose **Experiences → Avalanche rescue** or open `#avalanche-rescue`. The 67-second film follows three skiers through a slab release on a modeled 35° slope, a beacon search, probing and excavation. The rescuers clear the skier’s face by hand before uncovering the chest. Press M for sound or use the chapter menu to review a movement. The incident and the snow surface are fictional. The film compresses time and omits parts of a real response. Seek hands-on rescue training before travelling in avalanche terrain.

The choreography draws on [ANENA’s accident response guidance](https://anena.org/accident-davalanche-conduite-a-tenir/) and Avalanche Canada’s material on [fine search](https://avysavvy.avalanche.ca/en-ca/fine-search), [probing](https://avysavvy.avalanche.ca/en-ca/probing) and [shovelling](https://avysavvy.avalanche.ca/en-ca/shovelling).

Choose **Experiences → Glacier rescue** or open `#glacier-rescue` for a 99-second film at the Séracs du Géant. Follow a snow bridge collapse, the call for help, the rescuer’s descent and the helicopter’s flight beyond the Montenvers ridge. Use the chapter menu to revisit the pickup, select 0.5× for slow motion or press M for sound. This fictional rescue compresses time and uses a modeled ice opening. It is not a rescue tutorial or a record of a particular incident.

The films and the close-up presets run in the same interactive scene. The close-ups and main cameras can be opened by URL fragment, including `#beside-the-seracs`, `#wind-lips`, `#aiguille-du-midi`, `#mont-blanc-summit`, `#midi-to-plan`, `#west-face`, `#tour-des-periades`, `#periades-ascent`, `#grands-mulets` and `#grands-mulets-ascent`. Use `#grands-mulets-flight` to play the ascent and `#piton-nord-approach` to open a paused view on the upper cable at 79.4 seconds. Open `#icefall-approach` for the view up the Séracs du Géant at 62.6 seconds.

Explore opens six relief thumbnails and a directory of close views. Pistes groups the four ski areas, the Montenvers gondola, the Midi cabins and the local viewpoints. Choose an area to see named pistes, then switch to Lifts for its lifts. Touring shows twelve historical lines, including [ENSA Couloir](https://mont-blanc-winter-atlas.pages.dev/#ensa-couloir) and [Pente de l’Hôtel](https://mont-blanc-winter-atlas.pages.dev/#pente-de-l-hotel) at Le Brévent. They start hidden on a fresh overview. Press a name to isolate it or combine lines with the switches. Use Fly for flight films and Touring for ski tour films. Experiences lists rescues, train journeys, Route Blanche and the Aiguille du Midi cable car. All films remain searchable. The selected lift has its own Fly lift control.

On every off-piste route and ski tour, look for the guide at the front of each group. They wear a green shell with white sleeve bands, dark trousers and a yellow helmet. An orange rope sits above the **GUIDE** patch on the pack. Everyone wears a harness on glacier routes and routes with rappels.

Use `/` to find a view, lift, piste, ski route or film. Searches ignore accents. Enter opens the first result. `H` hides the controls, and `H` or Escape brings them back. On small screens the directory opens above the bottom navigation. The relief thumbnails sample the viewer's terrain, including the regional model beyond the central survey.

The language picker follows the browser's preferred supported language (English or French) by default. An explicit selection is saved locally. Names, links and camera positions stay unchanged when switching. Expand a route profile to scrub its elevation, distance, ascent and descent. The grades and notes describe historical itineraries. The diagrams measure the illustrated lines. See [route notes](dist/routes.md).

## Free skiing

Open [Kandahar in follow view](http://127.0.0.1:8000/#houches-follow-201273542), pause near six seconds and choose **Free skiing**. Open **Controls** or press **?** for the keyboard, touch and gamepad guide. The guide pauses a running descent and resumes it on close. Switch views with V, pause with Space, retry from the same point with R and return to the route with Escape.

| Action | Keys | Standard gamepad |
|---|---|---|
| Carve or step around when stopped | A / D or ← / → | Left stick or D-pad |
| Push off with both poles | W or ↑ | Right trigger |
| Scrub speed and hold the skis across the slope | S or ↓ | Left trigger |
| Crouch and jump | Hold J and release | Hold and release the lower face button |
| Control guide | ? | Back / View, then D-pad to scroll or switch tabs |
| Retry | R | Top button (Y / △) |
| Pause and resume | Space | Start / Menu |
| Switch view | V | Left button (X / □) |
| Back to route | Escape | Right button (B / ○) |

On a touchscreen, hold **Jump**, slide up and lift your thumb to grab while leaving the other thumb free to steer. You can also hold the matching buttons. For a kick grab, hold Jump for half a second and keep Push pressed as you release Jump. Add a turn at takeoff for a 360. Try a short tap to hop instead. The legs take about 120 ms to extend after release. The game checks the arc, clearance and landing. A blocked arc, a low speed or braking cancels the jump. Tricks need sufficient height and time, and glacier routes limit them. Without a manual jump the skier can still find nearby rollers and rails.

If the skis land across the direction of travel, they skid and lose speed. A heavily loaded edge can catch on a fast sideways landing. Steer against a spin in the air to slow it before contact.

Lift huts, supports, footings, fixed fences and terminal walls use the footprints of the rendered parts. You can ski through clear boarding lanes and beneath roof overhangs. Moving chairs, cabins, wheels and cables stay clear of this test.

A grazing impact sheds speed along the wall. A hard hit sends the skier down onto the snow. Hold **Brake** to shorten the slide and stay put as you stand up. Wait about two seconds to get up automatically, or press **R** or tap **↻** to retry immediately. Free skiing tests the skis and torso against the walls of buildings, including rotated lodges. Follow cameras keep extra space around the roofs.

Once the hand reaches for the ski, let go of Push for an earlier release. For a clean spin, centre the stick or release the turn as the skis leave the snow. Hold the turn in the air to draw the arms in and rotate faster. Steer against it to open the arms and slow down. Landing across the direction of travel scrubs speed.

If you are spinning too far, keep countersteering as the skis touch. The edges load over the first 0.19 seconds of compression. A ski crossing the line of travel can still slip back into line. A fast, heavy landing on firm snow is harder to save. The event judge waits for that recovery before awarding air points. Run `node tools/check-edge-recovery.mjs` to compare identical touchdown poses with different steering inputs.

The 35 ski models use their catalogue dimensions to vary turn response and resistance in loose snow. The simulation estimates support from slope curvature, limits grip with a simplified snow model and projects the landing velocity along the slope. The results are illustrative. Run `node tools/check-ski-dynamics.mjs`, `node tools/check-stance.mjs` and `node tools/check-kick-air.mjs` for focused checks.

## Snow and the Aiguilles Open

Press **P** to change the snow, use Settings on the map or the snowflake beside Sound during a run. The four choices are fictional days. The two deep days bury the grooming on downhill pistes. Powder is clear with fresh snow. Heavy snow has thicker wind-driven flakes, a shorter view and more wind noise. Reduced motion limits the snow effect.

The skier sinks deeper when moving slowly or compressing into a turn. In deeper snow the shovels push up a bigger wave and the loaded ski throws a higher fan. Fine crystals drift with the falling snow while heavier fragments follow a short arc. Snow depth is fixed for the chosen day. Player handling changes immediately. Start a guided run again to choose a new rider and pace.

| Condition | Fresh cover | Downhill grooming |
|---|---:|---|
| Firm | 0 cm | Intact |
| Flurries | 6 cm | Partly covered |
| Powder | 28 cm | Buried |
| Heavy snow | 45 cm | Buried |

Loose snow affects speed, turn response, spray and the depth of the skis. Wider skis retain more speed. Free skiing responds during a run. An automatic descent chooses the skier and plans its line at the start. Restart a piste after changing conditions to see a new run. The guided high drops keep a checked approach speed. Snow depth is relative to the snow surface, so it leaves the elevation survey and built structures intact.

In **Pistes → Big mountain**, select [Aiguilles Open](http://127.0.0.1:8000/#aiguilles-open). Choose a skier, then watch their run or ski it from the summit gate. The **Skiers** button reopens the field. Closing the picker resumes the same run. Each skier uses the same outfit and equipment in the preview and in free skiing.

| Skier | Line | Preview |
| --- | --- | --- |
| Manon Viallet · France | [Couloir Est](http://127.0.0.1:8000/#brevent-follow-pourrie) | Four airs, ending with a 720 above the finish |
| Albin Lind · Sweden | [Couloir Ouest](http://127.0.0.1:8000/#brevent-follow-pourrie-west) | Six airs, including a grab in the chute and a backflip grab |
| Wyatt Cole · United States | [La Crête](http://127.0.0.1:8000/#brevent-follow-pourrie-ridge) | Four airs, opening with a layout backflip over the spine |

While skiing, pause to estimate which trick fits the next lip on your current heading. Hold Jump alone for one second. On a large enough drop, release straight for a layout backflip or tap a turn at release for a 720. Centre the steering after takeoff. Steering with the rotation speeds it up and steering against it slows it down. A shorter charge with a turn requests a 360. Takeoff speed, airtime and landing clearance determine what is possible.

Finish between the red pads. The five 20-point categories reward line, control, changes of direction on both edges, flow and cleanly landed airs. Only the best air in each half counts. There is no race clock or time penalty. The timeline under a preview controls playback.

[Watch Albin’s finish](http://127.0.0.1:8000/?air=finish#brevent-follow-pourrie-west). Press **M** to enable sound and press Play. Two groups cheer and four spectators ring cowbells as you ski through the fences. Their position in the stereo mix follows the camera. The same sound cues work when you ski the event.

The Aiguilles Open is an original, fictional event inspired by [the 2016 face at La Flégère](https://www.skipass.com/news/130321-fwt-chamonix-la-face.html). The competitors, lines, event structures and judging are invented. The [Cornu line](http://127.0.0.1:8000/#brevent-follow-chamois-face) draws on [Le Chamois](https://www.seechamonix.com/reviews/the-swatch-freeride-world-tour-2015-chamonix-mont-blanc-region-680120). Grands Montets adds [Italian Bowl](https://www.chamonix.net/english/winter-activities/off-piste-skiing/grands-montets) and [Lavancher](https://pistehors.com/backcountry/wiki/Haute-Savoie/Le-Lavancher).

The Aiguilles Open starts near the summit at 2,561 m. All three lines finish at about 1,982 m. The two eastern lines stay more than 150 m from mapped piste centrelines. The west line crosses the lower apron about 88 m from the nearest mapped piste. The summit tile uses IGN LiDAR HD sampled at 0.5 m for a 2 m riding surface and 1 m shading normals.

The six big mountain runs include 17 airs. The west line, ridge and final east lip use the original snow. Elsewhere, six snow samples just uphill of takeoffs are trimmed by up to 20 cm per sample in memory. Ground elevation at the landing is unchanged. The solver searches the resulting surface, rejects obstructed trajectories and checks the rollout. A 28 m drop means the difference in elevation between takeoff and landing. The maximum gap above the falling slope is much smaller. Neither the simulated lines nor the measured drops establish real-world geography or safety.

## People in the valley

- [Ten more steps](http://127.0.0.1:8000/#grands-mulets-story) is a fictional, captioned sibling story set on the [Grands Mulets tour](https://www.chamonix-guides.com/fr/activites/details/ski-de-randonnee-mont-blanc). The camera samples the moving party on the full route. The cuts compress the journey into 146 seconds. [Jump to the summit](http://127.0.0.1:8000/?scene=summit#grands-mulets-story) and press Play to see the last 31 seconds. The siblings leave their gear on the snow, step together and hold each other through the call home. The camera pulls back to a view over the glacier. The film stages the siblings on a rocky traverse and the [refuge stairs](MOUNTAIN-HOMES.md) for the last few metres. With sound on, listen for their boots scraping rock and ringing against the steel treads. Move the pointer or press Tab to reveal the timeline. The pause button stays visible when the bar fades. Press Space to pause or resume.
- [Bois du Bouchet](http://127.0.0.1:8000/#cross-country-skiing) follows a game adaptation of the [Chamonix green Nordic loop](https://en.chamonix.com/things-to-see-and-do/sports-and-outdoor/skiing-in-the-chamonix-mont-blanc-valley/cross-country-choose-your-ski-school/pistes-de-ski-de-fond/domaine-nordique-chamonix-piste-bois-du-bouchet). Choose **Ski the loop**. Use **W** to drive, **A/D** to change tracks, **S** to brake and **J** to cycle between classic, skating and double poling.
- [Cascade de Bérard](http://127.0.0.1:8000/#ice-climbing) follows a climber on an illustrated icefall. See [setting and movement references](dist/iceClimbSources.txt).
- Lines 14, 15, 1 and 5 link the valley and ski areas. Look in Experiences for four rides. The buses use [Chamonix Mobilité open data](dist/skiBusSources.txt) and compressed schedules.

## Route Blanche and the Mont Blanc Tunnel

Choose **Explore → Route Blanche · N205**. **Fly route** opens at Les Chavants, one minute into the film. Rewind or choose **Viaduc des Égratz** to see the earlier bridges. Follow the motorway and switchbacks to the French toll station, or choose **Tunnel du Mont Blanc → Enter tunnel** to start at the portal. See [Route Blanche views and survey notes](ROUTE-BLANCHE.md) for links, sources and checks.

## Mountain railways

Choose **Explore → Mountain railways** or open any of the three journeys in **Experiences**. The [Mont-Blanc Express](https://mont-blanc-winter-atlas.pages.dev/#mont-blanc-express-flight) stops at 14 stations from Les Houches through Chamonix to Vallorcine. The red train runs from Chamonix to Montenvers. The Tramway du Mont-Blanc enters the map below Motivon and stops at Bellevue in winter. Its camera continues along the empty track to Nid d’Aigle. See [railway views, footage and survey notes](RAILWAYS.md) for links, chapters and limitations.

## Spatial sound

Press `M` or tap the speaker to listen. Use the slider to adjust volume. With the speaker focused, Down opens the slider and Escape closes it. The atlas remembers a nonzero level but always opens muted. Audio loads only after activation. Pause a flight or leave the tab to fade and suspend playback.

The soundscape combines original OpenAI Sound effects with edited field audio for chairlifts and button lifts. It illustrates the landscape and conditions may differ. `acoustics.js` uses elevation, upwind terrain, tree cover, lift geometry and the moving skiers to set levels, direction, tone and speed. Glacier and village sounds use approximate zones. `soundscape.js` mixes in Web Audio, overlaps the decoded loops across their seams and spaces out individual events. In Ski 1st person and Ski 3rd person, the track speed drives wind and ski hiss, edge angle changes the cut of a turn, and a hard stop adds a single scrape as the snow sprays. The local `?stats` view shows the audio state, output peak and loaded voices.

In Flight over Chamonix, the opening follows the descending Brévent cabin and turns towards Planpraz. Three Alpine choughs circle the pilot as the valley opens. Their animated positions drive the stereo direction and level of short calls edited from an original OpenAI Sound effect. The calls are illustrative. Seeking skips missed calls and pausing stops active ones.

On Route Blanche, up to six nearby vehicles have independent engine and tyre sounds. The engine loops follow speed and gradient. Tyre hiss grows at motorway speeds. Camera direction and relative motion control stereo placement and Doppler shift. Wind fades as the flight enters the tunnel and reflections build up. Parked vehicles and frozen traffic stay silent. Rebuild the two engine loops with `python3 tools/bake-audio.py <masters-directory> --traffic` using the original `car.wav` and `truck.wav` takes. The player synthesizes tyre noise in `trafficAudio.js`.

Try headphones at `#arve`. The current follows the nearest point on the mapped channel. As you move away, the bright splashes fade before the low rush of water. At `#montenvers-forest`, small birds call from patches of daytime tree cover. A second bird can answer from across the clearing. At `#beside-the-seracs`, a crack can echo from a nearby slope. The viewer estimates the delay from the round trip to a steep face sampled in the terrain.

Start `#ski-crochues-berard` and press **N** to go from climbing on skins to bootpacking. The animation sets the timing of the pole taps and the heavier alternating footsteps. In free skiing, press **Push** at low speed to hear both pole tips land. Rebuild the three additional files with `python3 tools/bake-mountain.py <masters-directory>` using the original OpenAI Sound takes named `arve.wav`, `finch.wav`, `boot.wav` and `pole.wav`. These sounds and echoes are illustrative.

Choose Pylon on any chairlift to watch the grips run across the wheels. Try [Index](https://mont-blanc-winter-atlas.pages.dev/#brevent-pylon-25283855) and [Charlanon](https://mont-blanc-winter-atlas.pages.dev/#brevent-pylon-22876847) for a detachable and a fixed-grip chair. The two sides of each pylon have independent contact times from the same clock as the moving chairs. Each bank has three pairs of wheels. The model spaces them 435 mm apart. A pass has six paired impacts, a short reflection and a decaying metal rattle. The dimensions and acoustics are illustrative.

The wheel and rope sounds use [Passing Chairlift Tower](https://freesound.org/people/andriiperevodchyk/sounds/519459/) by andriiperevodchyk (CC0), recorded from a chair. All 22 lifts share sounds drawn from this recording. Rebuild `haul.mp3` and `sheaves.mp3` with `python tools/bake-sheaves.py <519459-hq.mp3>` from the 11.498 s high-quality MP3. The second file holds individual attacks and tails that `sheaves.js` recombines at the local cable speed. Rebuild the other eleven tracks with `python tools/bake-audio.py <masters-directory>`. Both scripts use NumPy, SciPy and FFmpeg. The masters stay outside the deployed site.

Choose [Base](https://mont-blanc-winter-atlas.pages.dev/#brevent-base-1525842703), [Pylon](https://mont-blanc-winter-atlas.pages.dev/#brevent-pylon-1525842703) or [Top](https://mont-blanc-winter-atlas.pages.dev/#brevent-top-1525842703) on Floria. The 27 button lifts and one other drag lift use a simulated queue. A pole leaves only with a skier. Each grip follows the two surveyed cable lengths separately. Its launch, wheel contacts and empty return share one clock. The static close-up holds an occupied pole and suppresses movement sounds.

Rebuild the motor bed and nine clips with `python3 tools/bake-buttons.py <masters-directory>`. Use the high-quality Freesound MP3 previews of [Dan_AudioFile’s drag lift](https://freesound.org/people/Dan_AudioFile/sounds/631819/) as `drag.mp3` (CC BY 4.0) and [facemusic’s ski lift](https://freesound.org/people/facemusic/sounds/39082/) as `mast.mp3` (CC0). See [sound credits](dist/sound-credits.txt) for licensing and edits.

Run `node tools/check-audio.mjs` with FFmpeg available to verify the listener, both lanes at all chairlift towers, playback at three flight speeds, slow frames, vehicle passes, river crossings, bird calls, glacier echoes, skier contacts and the twenty-one files in `dist/sound`. Run `node tools/check-buttons.mjs` for button-lift coverage, including occupied departures, gaps, both pylon lanes, skier motion and station sight lines.

## Terrain

Coordinates are in metres in EPSG:2154. Easting equals x + 1,000,000, northing equals 6,540,000 − z and y is elevation. There is no global vertical exaggeration. The first two channels of the elevation images encode decimetres. Sample spacing varies. [IGN LiDAR HD](https://geoservices.ign.fr/lidarhd) supplies the central surface and ground, with 4 m source sampling for the regional detail and an 8 m base mesh. A 2 m ground correction follows the main route corridor. IGN RGE ALTI and Copernicus GLO-30 cover gaps and distant slopes. See the in-viewer credits for the full data notices. Survey dates vary and rock walls can contain gaps or interpolation.

Terrain detail varies with distance. Each vertex keeps its survey coordinates and moves onto the corresponding triangle of the coarser mesh. This preserves the position of texture features along slopes. The same triangle diagonal determines skier placement at a distance. The vertex shader decodes each neighbouring pair of elevation bytes before bilinear interpolation. This prevents false ledges at the low byte rollover every 25.6 m. Heights and the two horizontal displacement components blend together. The selector uses a smooth altitude reference and retains extra resolution on the summit, west face and icefall. Terrain tiles are pooled. The flight player interpolates eye and target between 10 Hz samples and filters timing spikes. A local diagnostic is available when serving on 127.0.0.1 with the query string `?stats`.

## Winter detail

- The Séracs du Géant use a 1 m glacier survey and a 1,024 m central patch at 0.5 m. The survey was flown in summer, so tools/icefall.py dresses the patch for winter. It takes the original surveyed micro.png (revision 8777eb5) and keeps the surveyed crevasses and steps, buries most of the rubble in snow and gathers the rest into angular blocks. Each block has a flat, slightly leaning top at its surveyed height, so neighbours meet in sheer, straight sides. The grid gathers on the steep walls, which are several vertices tall instead of a row of teeth, and snow lips overhang them slightly. The blue channel of folds.jpg softens walls that are too far away for the mesh. The tool also writes the occlusion and light maps. The upper and lower snow lines on a side use the height of each pixel, from the blue channel of micro.png and the green channel of fissures.jpg, because a map seen from above smears down a wall. Outside the flights the walls also get a finer mesh out to about a kilometre (`crisp` in terrain.js); the flights keep the lighter mesh to hold 60 Hz. Horizon rays that cross the patch boundary sample the surrounding 1 m glacier heights in `dist/ice.png` for up to 62 m along each axis. Bare rock seen halfway up in the summer photograph is covered in fissures.jpg. The snow, crosswise breaks and ice colour are artistic interpretations of [Vallée Blanche ski photographs from February 2023](https://www.acamontagne.com/galeries/vallee-blanche-a-ski/).
- The top of Mont Blanc uses a 1,024 m square of 0.5 m IGN LiDAR HD surface heights with the IGN orthophoto. Run `python tools/summit.py [cache]` with `summit-mns.bil` and `summit.jpg`, using the bounds in the script. The tool removes climbers and stray returns, evens out the ice walls and writes the heights, normals, sky visibility, three sun masks and rock cover. Rock is told from snow by its yellowish colour in the photograph, so slope alone never exposes stone there. The fine wind relief is exaggerated in the shading, and the blue ice walls are interpreted. The mesh is finer outside the flights.
- tools/snow.py generates directional drifts, powder and the exposed ice material. Their world-space orientation and asymmetric wind lips draw on [Kochanski, Anderson and Tucker](https://tc.copernicus.org/articles/13/1267/2019/). A few paired ski impressions are invented for scale. Frost highlights depend on the eye and light direction. Wrapped diffuse transmission, roughness, direct shadows and integrated valley haze are visual approximations.
- The forest contains 371,886 estimated stems. 106,170 come from the finer 4,096 m Chamonix square, including 7,853 possible larch or deciduous trees interpreted from the aerial survey. Crown heights come from differences between the surface and ground. Conifers use instanced branches with snow and needles, intermediate boughs and a view-dependent texture atlas rendered from those boughs. The high bit of the height field flags a sparse winter crown. The valley contains 8,210 [IGN BD TOPO](https://geoservices.ign.fr/bdtopo) buildings, including 4,595 with roof planes fitted to Chamonix LiDAR. Façades, snow cover and chimneys are interpreted. Trees, buildings and close ice details share a stabilized, filtered shadow map.

## Merged surveys

The Italian side beyond French LiDAR coverage uses Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). [TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1)](https://doi.org/10.13127/tinitaly/1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The data were reprojected, resampled and blended into the existing 8 m grid. The renderer interpolates the 800 m tile errors from lod.bin to increase tessellation on distant ridges.

House decoration lives in `facades.js` and is illustrative. Eight skins cover larch chalets, Savoyard houses, belle époque fronts, granite, apartment blocks, shops, mazots and contemporary timber. The town picks a skin from each building's size, height and surroundings and avoids repeating the last one chosen on the same 45 m plot. Piste chalets use their map position and size. Wall coordinates are rewritten once at load so every wall holds whole bays and storeys, and the skin travels in spare bits of the existing style value. Nearby windows trace an imaginary room behind the glass. Roofs shed snow on their sunny side.

Open **Explore → Mountain huts & restaurants** for ten close-ups of buildings along the ski routes. [Mountain buildings and visual references](MOUNTAIN-HOMES.md) covers the 39 site models, the Montenvers railway approach, source footage and clearance checks.

`townFronts.js` describes 98 individual buildings on Rue du Docteur Paccard, Place Balmat, Rue Joseph Vallot, Avenue Michel Croz, Rue des Moulins, Rue du Lyret and in Chamonix Sud. Each row is matched to its surveyed footprint. Colours, stonework, shutters, ground floors and balcony types were drawn from scratch after looking at street photographs on Wikimedia Commons. No photograph is used as a texture. Rows marked `~`, including most of Chamonix Sud, interpret the neighbourhood because no clear photograph was found. Signs are plain lettering and painted murals are left out. Window counts, storey heights and balcony positions are estimated from the wall size. `realFronts.js` counts storeys from the street surface and adds balconies, awnings, arcades and signs as one mesh. Street lines and place names are © OpenStreetMap contributors (ODbL). Views: `#rue-du-docteur-paccard`, `#place-balmat`, `#rue-des-moulins` and `#chamonix-sud`.

Run tools/surround.py in a separate first-revision staging tree with station.json and the original town grid. tools/rollup.py takes the regional, staged, original and output terrain directories in that order. It merges the Italian heights, regional ground and tree candidates with the local Chamonix crown classification, ground light masks and sky visibility. tools/roofs.py bakes the fitted roofs into the same building mesh as the wider valley. Its spatial index excludes duplicate BD TOPO footprints. Raw rasters, regional preparation scripts and the village compressor live in the local survey workspace.

The regional map has its own shadows for morning, afternoon and alpenglow in `dist/farSun.jpg`. Run `python tools/far.py` after changing `far.png`. The shader blends normals and sunlight between the 8 m map and the regional map over 1,280 m inside the rim. Sky visibility waits until 920 m from the rim, because the 8 m bake is too dark closer in.

## Téléphérique and ski overlays

The Panoramic Mont Blanc has two uninterrupted tracks through Gros Rognon and the suspended pylon at the Col des Flambeaux. The endpoints follow IGN BD TOPO with small local adjustments for the station roofs and terrain. The [BEA-TT profile, figures 4–7](https://www.bea-tt.developpement-durable.gouv.fr/IMG/pdf/rapport_beatt_2016-007.pdf#page=19) locates the two supports. Each free span uses a catenary. The long crossing uses the roughly 255 m sag described by [Internationale Seilbahn-Rundschau](https://isr.at/55-jahre-mont-blanc-panoramic-vallee-blanche-bahn/). Sag varies with loading. The steelwork, hanger heights and station bays are approximations based on terrain and [photographs of the suspended pylon](https://commons.wikimedia.org/wiki/File:Pilone_Sospeso-Suspended_Support_Pillar.JPG). Use `#panoramic-crossing` to pause the main flight at 75.5 seconds and `#flambeaux-pylon` for the close-up. The checks verify cable clearance against the rendered elevation grids and reject unsupported crests in the crossing.

The Aiguille du Midi model includes the summit complex, bridge and glass box, Chamonix and Plan stations, three pylons, four cabins, carrying and haul cables and service line. The final station specification from the Aiguille worktree was integrated with the terrain, shadows and four flights. The 512 m summit and valley insets use 0.5 m samples. The 840 m line inset uses 1,536 samples across. The latter two blend into the bare-ground correction, and overlapping generic building shells have been excluded. The upper cables use catenaries fitted to survey returns. Architectural and cable details are interpretations, including references in this [lift report](https://www.remontees-mecaniques.net/bdd/reportages/aiguille_du_midi-2.html). Later refits may be missing.

The lift generator runs in order with `python tools/station.py`, `python tools/face.py [cache]`, `python tools/midi.py [cache]`, then `python tools/sites.py [cache]`. tools/west.py adds a 1,024 m square at 0.5 m for Glacier Rond and Couloir des Cosmiques. After these, `python tools/midi_tours.py` moves the ridge approach onto the crest, fills the false hollows in its snow and fits the two west face tours. This last step also bakes the west face normals from the finished snow surface. The two descents share a 512 m band with 768 rows. The other 256 rows cover the outer slopes. Keep the shading coordinates in `tools/couloir.py` and `main.js` in sync. Then run `python tools/route-profiles.py`. The two complete route illustrations start at the upper station and end at Plan de l’Aiguille. Their common segments are stored once for rendering. The Grands Mulets line starts at the same mid-station and visits the hut. See [route notes](dist/routes.md) for derivation, sources and licensing. Never navigate with the model. There is no current glacier assessment, guide validation or first-person ski simulation.

The north face of the Aiguille du Midi and neighbouring walls use a 3,072 m square of 1.5 m IGN relief beneath the 0.5 m summit and west face grids. The wall normals, sky visibility and three sun masks blend at the edges of the survey. Slabs and fine cracks are procedural. The shader uses the wall direction, slope, elevation and aerial brightness to vary granite and snow cover.

Snow within about 700 m is lit by snow.js in the manner of ski games. Its colour stays plain, and wind ridges, their short ray-marched shadows, crystals and drifting snow supply the detail. The wind sculpting is procedural. The shader caches the wind noise in the drift sheet’s alpha channel and skips ray steps below the projected pixel footprint. The older painted detail is not sampled where the near light has replaced it. Drifting snow and visible lift activity share a render loop capped near 30 Hz when the camera is still. They respect the reduced motion preference.

### Loading terrain

The viewer downloads losslessly packed elevation sheets from `dist/heights/`. The original RGB PNGs remain available for survey tools and as a fallback if a packed sheet fails to load. After changing an elevation PNG, run `python3 tools/pack-heights.py` with NumPy and Pillow, then rebuild and run `npm test`. Commit the updated sheets and `heightSheets.json` with the source PNGs and bundle. The tests verify each source file and compare the decoded RGB data with the original pixel fingerprint.

### Adaptive rendering

The atlas starts with a pixel budget of 1.1, 1.65 or 2.35 million pixels based on available browser hints. Smaller devices also unpack fewer images at once, use smaller background colour maps and allocate smaller shadow maps. Large single-channel images are read in strips. GPUs limited to 4096 pixels per texture store two rows of the elevation correction survey in each RG row.

While a visitor drags, zooms or plays a flight, measured frame intervals guide seven levels of rendering detail. Late frames lower the resolution and let the landscape shadow map travel farther before refreshing. Recovery requires several good measurement windows. The device profile sets the terrain and branch detail ranges once. Pausing, releasing a drag or changing frame rate keeps the terrain surface at the same detail for a given viewpoint. The renderer uses the largest nearby survey error to keep extra triangles on ridges. Granite joints use two fixed vertical projections with a blend between their colours. Ice facets use the same normal map scale at every resolution. Tree meshes crossfade with camera distance. The two La Flégère tours preload the surveys along the flight, subject to the three-area memory limit. The interface stays at the browser's native resolution. A paused or inactive view settles at the full device pixel budget. Static scenes stop rendering and hidden tabs suspend the animation clock.

Nearby cabins and skiers cast shadows on every rendered frame. Their smaller multisampled depth map shares a world-aligned texel grid with the cached landscape. The static pass projects each tree crown towards the sun so that its shadow stays in place through a change in branch detail. The counters in `/?stats#houches-ride-23575302` show moving and static passes for the most recent measurement interval.

Run `node tools/check-performance.mjs` to test shadow timing, frame pacing, device budgets, ridge bounds, terrain interpolation and mesh thresholds. The test replays five viewpoints across motion, pause and recovery and compares the visible tiles and terrain shader settings. On a local server bound to `127.0.0.1`, use `/?stats#balme-snow-foret-verte` and `/?stats#houches-ride-23575314` to inspect the forest and Bellevue flight. Use `?stats=compact` before the hash to exercise the smaller texture layout. This simulates the budget and texture limit on the current GPU.

The Dent du Géant summit uses a separate 162,520-triangle mesh and a 512 m survey inset. Its half-metre elevation data, carved base, cliff normals, skylight and three light masks come from tools/dent.py. It shares the granite projection and lighting with the Aiguille. The two points and the overall form follow LiDAR. Sheer ledges and cracks are modelled by hand where aerial coverage is sparse. Its snow is generated in the shader: plastered on the north side, and on ledges, joints and the two tops elsewhere, following winter photographs from Montenvers and the Aiguille du Midi.

## Verification

Run `python tools/check.py` with NumPy, Pillow and SciPy. It validates imagery, the compressed building mesh, common endpoints and all six tracks at 60 Hz. In the 28 December 2026 build the 135 s main film cleared the sampled terrain by at least 44.3 m, the 96 s lift film by 33.5 m, the 141 s Périades flight by 65.7 m, the 188 s Grands Mulets flight by 90.2 m, the 151 s Crochues flight by 43.7 m and the 165 s Belvédère flight by 45.7 m. The sampled Grands Mulets sight lines also stayed at least 5.0 m above the grids at 10 Hz. No sample required a camera floor correction. The check covers 52,566 frames. It excludes overhanging geometry, buildings, cables, foliage and shader-only snow displacement. Also checked the route switches individually, both full station-to-station lines, light presets, close views and film controls in the in-app browser.

## Forest transitions and Périades

The original crossed tree cards looked brighter than the neighbouring 3D branches along the lower cable line. The forest now renders the branch geometry into an offscreen atlas at startup. Six view elevations and sixteen variants use the same material for nearby and distant views. A seed derived from each tree's map position spreads the changes of detail over different distances. Neighbouring levels use complementary dither masks. The goal is to preserve sharp needles without a moving band across the hillside.

The Tour des Périades has a dedicated map and a ten-chapter flight. The ascent, technical crossing and descent are stored in dist/periades.json and join existing Vallée Blanche vertices. The complete route is in dist/routes.json. See the [source notes](dist/routes.md). The 47 illustrative turns on the skin track vary in length and follow the rendered elevation grids. Run `python tools/skintrack.py` with NumPy, Pillow, SciPy, Shapely and pyproj to rebuild the overlay. Run `python tools/periades.py` to regenerate the camera rail along the original axis so the lens stays steady through the turns. The eye follows a smooth path above the local elevation envelope. The flight is a visualisation of a historical itinerary, with no live conditions or navigational guidance.

## Mont Blanc via Grands Mulets

The 13-chapter film starts at Plan de l’Aiguille, passes the Grands Mulets hut, crosses the Plateaux and ends on the Bosses ridge and summit. From the Vallot hut to the summit the line follows the crest of the Bosses ridge, traced in the LiDAR relief. The axis in `dist/lines.json` drives a smooth flight independent of the illustrated skin track. The orange dashes mark the skinning traverses. The shorter dotted strokes mark the hut spur and the section on foot from Vallot. The full database includes the return from the hut. The app draws the spur once to avoid overlapping dashes. These are historical illustrations with no assessment of current conditions.

The hut outcrop uses a 192 m square of 50 cm IGN LiDAR HD MNS with the refuge roof removed and rebuilt as geometry. The lighting atlas includes survey normals, ambient occlusion and light from the three sun directions. Rebuild with `python tools/refuge.py /path/to/hut.bil` using the bounds documented in the script. Run `python tools/mulets.py` to fit 68 turns to ten stretches and regenerate the WGS84 overlay, local sections and camera path. The validator checks alternating turns, elevation gain, the spur, endpoints and the flight's clearance and angular speeds.

## Ski tours from La Flégère

Open `#crochues-berard` or `#col-du-belvedere-map` for the maps and `#col-des-crochues` or `#col-du-belvedere` for the climbs. The links `#crochues-flight` and `#belvedere-flight` play the chaptered tours. Both tours start at the top of the Floria lift and end at Le Buet. The passes, huts and lakes are mapped places. The lines between them are illustrative. To create them, `python tools/tours.py` searches the 2 m relief for a gentle climb with kick turns, or a sensible way down, and also writes both flights and the WGS84 lines. Skiers' descriptions decided which passes to join and where to walk or abseil. Run it before `python tools/ski.py berard balme` to bake the full tour detail behind Flégère and keep synthetic trees clear of the shared descent to Le Buet. Up to three squares stay loaded, and the route lines are laid on the snow again when one arrives.

`tourers.js` animates fictional groups on all twelve routes. They climb on skins, walk with skis on their packs, stop for lunch and ski down. One skier abseils at the Col du Belvédère. "Meet the ski tourers" in Touring cycles through activities with the same detailed guide and two skiers you see in the ski cameras. The map crowd returns when you leave the close-up. Each group follows a timetable from end to end. At changeovers people step aside, adjust their bindings and wait for the rest of the group. A short dither blends the poses. The caption follows the skier’s current activity through each stop. Slope decides whether a stretch without a mapped mode is skinned or skied, and stretches under 100 m join their neighbours. The eight poses are single meshes whose limbs move in the vertex shader. People read the snow on the shader's own lattice, wind drifts included, so they neither sink nor hover. They are left out where a mapped line crosses an open crevasse, stand still for visitors who prefer reduced motion and are drawn larger from about 50 m away, up to 3.6 times life size at 620 m, to stay visible.

The touring films follow Marcel, a longtime Chamonix guide in green, and Léa and Hugo, a young couple in teal and rust. At a daylight rest in third person, the camera cuts from Marcel to the couple and back. Try [the terrace at Le Requin](http://127.0.0.1:8000/#follow-refuge-du-requin) and let it play for a few seconds. Marcel smokes only during that terrace scene. Switch to first person to look around without the cuts. `conversation.js` times the looks, smiles and camera angles from the trip clock, and `portraits.js` builds the three faces on the skiers’ neck joints.

[Grand Envers du Plan → Chamonix](https://mont-blanc-winter-atlas.pages.dev/#follow-grand-envers-du-plan-chamonix) alone continues from the glacier on foot to Les Mottets and down the forest track to Les Planards in Chamonix. Its dotted line marks the bootpack. The ski section uses the same cross-slope fit as the piste traverses. A single inset carries snow height, banks and grooming across survey boundaries. Run `python tools/mottets.py --fetch` then `python tools/route-profiles.py` to rebuild from the survey and mapped paths.

At runtime, `glacier.js` adjusts animated tracks around hollows in the rendered snow. On the Vallée Blanche classique, the group walks the Midi ridge and skis a high traverse above the icefall, pushing with poles on the flats. In the fictional detour in `requin.js`, they take off their skis below the last bank, walk about 68 metres to the Refuge du Requin terrace and return to the same spot to resume skiing. These adjustments affect the animation only. The map and downloadable routes are unchanged.

The glacier descents use fitted polylines. A local search around the original lines favoured bright snow and low relief variation, with extra cost for the icefall fracture mask, steep drops and uphill segments. The Grands Mulets film keeps its original axis. Two approach links in `mulets-track.json` take finer paths between axis vertices, and `mulets-down.json` carries the independent return from the summit ridge to Plan. Preserve these edits when rebaking the original survey scripts. Run `python tools/check.py` for joins and sampled hollows, then `python tools/route-profiles.py` after geometry edits. The checks describe the simulation only.

Each route has Ski 3rd person and Ski 1st person buttons. Next transition (N) previews and jumps to the next activity without changing playback or pause. Kick-turn highlights remain in the chapter menu. They play the whole tour in real time, for example at `#follow-tour-des-periades` or `#ski-crochues-berard`, and start over at the end. `outing.js` holds the two cameras. While a tour plays, the controls and pointer hide after 3.5 seconds and the page asks the browser to keep the screen awake. In the third-person view, drag to look around and scroll to zoom. `kickturn.js` describes the uphill kick turn used by the small figures and by the skier in `skier.js`. Skinning stops for one at every corner sharper than 60 degrees. Run `node tools/check-tours.mjs` to check that a foot always stands still, that the movement is continuous, that neither camera jerks, and that descents and rests behave as described below.

[Pente de l’Hôtel](https://mont-blanc-winter-atlas.pages.dev/#follow-pente-de-l-hotel) shows the climb, a seated lookout stop and the return to skis. The [ENSA Couloir](https://mont-blanc-winter-atlas.pages.dev/#follow-ensa-couloir) includes a rappel. Switch cameras during an activity to see the same movement from the skier’s perspective. In free skiing, tap Push for a double pole stroke or hold it to repeat at low speed.

`motion.js` times the steps, binding changes and gestures from the journey clock. `skier.js` places the hands, boots and equipment on the local terrain. The rappel follows the hands and harness of that same model. The illustrated rope and movements are fictional and do not describe anchor locations or climbing technique. The tour tests sample contact, step turns, gear changes and rope alignment in addition to the route and camera checks.

The timetable is in `tourers.js`. `effort` sets the climbing pace from steepness and altitude: about 340 vertical metres an hour low down and much less near 4,800 m. `descent` gives each way down its speed and turns: up to about 22 m/s, with swings of up to 11 m where the snow is open. Turns narrow beside rock, crevasses and trees, and across a slope. Before a descent the group rests where `lookout` finds the best view near the top, and the follow camera frames them against it. Two friends come along, a man and a woman, drawn by `skier.js` in the colours listed in `looks`. Within 150 m they are drawn in full, further away as small figures. Grands Mulets takes two days: about 4.5 hours to the hut, a night there that passes in a few dark seconds, 11 hours to the summit and 2.5 hours down. `#follow-mont-blanc` and `#ski-mont-blanc` open it too.

The light on a tour follows the clock. `daylight.js` turns the hour into the sun's position and strength, blending the three baked lights so that shadows fade from one to the next while nearby shadows move with the sun. Tours start at 9:00. On Grands Mulets the group reaches the hut in the alpenglow and leaves at about 1:15 with headlamps, dawn breaks around 6:00 and they reach the summit around noon. At night the scene is first drawn as usual, then darkened and lit again by the six nearest headlamps, with stars, a moon, lit windows and the lights of the valley. Nothing of this runs by day. The lighting button still sets the light on the map, and that choice returns when a tour ends.

## Chamonix ski areas

Open `#brevent-flegere`, `#grands-montets`, `#balme` or `#les-houches`. The Pistes menu includes ten more views of the linked areas and beginner slopes. Select an upper station or choose a lift from the menu. Close-up holds one carrier in place, Fly lift follows the cable or track and Piste map overlays the mapped runs and lifts. Use `#brevent-cabin-4821092` for the cabin or `#brevent-ride-4821092` for its film. The lift flights update the address so viewers can share them. Difficulty, coverage and lift status are historical illustrations. See the [data notes and download format](dist/ski/sources.txt).

Line frames both stations and the full cable, as in [Charamillon](https://mont-blanc-winter-atlas.pages.dev/#balme-lift-23186074). The camera tests views from both sides of each lift against the elevation grid, trees and buildings. It checks the outer ropes separately near rocky shelves. Turning a phone reframes an untouched preset and preserves a manually adjusted view. At overview distance the selected cable gains extra contrast. It follows the same sagged geometry as the close view and remains occluded by terrain.

Run `node tools/check-ski.mjs` to check the Line presets with a perspective camera on desktop, tablet and phone, including landscape orientation. The tests also check grip speed, pylon continuity, station turns, cabin geometry and flight clearances.

| Survey | Lift lines | Piste and connector segments |
| --- | ---: | ---: |
| Brévent, Flégère, Le Savoy, Les Planards | 22 | 83 |
| Grands Montets and Les Chosalets | 12 | 48 |
| Balme, Le Tour, Vallorcine, La Vormaine, La Poya | 17 | 61 |
| Les Houches and Le Tourchet | 18 | 74 |
| Mer de Glace – Montenvers | 1 | 0 |

Open [Montenvers](https://mont-blanc-winter-atlas.pages.dev/#montenvers) or [ride up from the glacier](https://mont-blanc-winter-atlas.pages.dev/#montenvers-ride-1183440386). The survey uses the two mapped stations and four pylons. The cable heights, platform cuts and cabin styling are illustrative. Rebuild with the `montenvers` key.

### Skiing the pistes

Choose Pistes and a ski area. Select a long descent and choose Ski 1st person to see the run from the skier’s eyes, or Ski 3rd person to watch from behind. For example, try [Bochard](https://mont-blanc-winter-atlas.pages.dev/#montets-ski-1483322423), [Forêt Verte](https://mont-blanc-winter-atlas.pages.dev/#balme-follow-1220285512) or [Kandahar](https://mont-blanc-winter-atlas.pages.dev/#houches-ski-201273542). Both cameras take the longest connected variation of a piste. The map retains alternate branches and short connectors. There are 90 downhill tracks and six snowpark lines in the four areas, each with two camera modes. The tracks, turns, speeds and skier behaviour are simulations for viewing only.

`pisteMap.js` reconciles the survey with the [2026–27 Grands Montets map](https://files.skimap.org/zvrk8jqsm9u5e1gbe8iij3pfwkj8.pdf). The 48 source segments include four detached historical Point de Vue segments omitted from the display. The lower link to Combes remains part of Blanchots. At Lognan, the surveyed beginner line on the Croix de Lognan side of Petit Marmotton is labelled Le Pré. The survey lacks a separate line for Les Écureuils.

The same review uses the 2026–27 maps for [Brévent–Flégère](https://files.skimap.org/qwccoho6hw9fi3qbfs63t2nb6ufs.pdf), [Balme–Le Tour](https://files.skimap.org/a9dzu9xlwfermaqzqplzdqh2cxz8.pdf) and [Les Houches](https://files.skimap.org/39ve60vaitmgm49uimintiup5bvj.pdf). Names and grades follow the maps where identifiable. The survey supplies the geometry. The lower continuation of Les Esserts, the split between Les Crèches and Les Posettes, and the La Poya tow runs are inferred from junctions, lift positions and the [Balme piste list](https://www.alpenlive.com/fr/balme-vallorcine). Unidentified links remain visible without a directory entry. Route lengths measure horizontal distance along the selected variation and exclude connections onward to other pistes.

`pistes.js` joins mapped pieces, extends the descent along connecting runs where possible and computes a smooth line through the terrain. Piste markers, nets and snow guns share a clearance model with the camera. The check uses the current survey and the same lift approaches and station footprints as the renderer. Other skiers in all four areas follow the film clock. `skier.js` animates the rider, clothing, pole plants, shadow and snow spray. `skis.js` varies the illustrated skis between rides, alternating between the two skier models. Product names and designs belong to their makers.

Run `node tools/check-ski.mjs` to test both cameras for every downhill track, including clearance, turn speed, the finish, overtake spacing and view height. Append an area key such as `balme` for a single survey.

### Streaming the ski areas

The regional terrain stays available during loading. Each area adds one small mapping file and 4.4 to 6.7 MB of compressed terrain, foliage and chalet data. The camera, selected area and flight look-ahead determine which surveys to request. A module worker decodes the sector and builds a mipmapped relief texture and 160 m tree cells. At most three sectors can be resident or loading. The two new tour maps use Brévent, Bérard and Balme to cover the full journey. The renderer blends in the survey and replaces overlapping forest and station geometry. Distant sectors are evicted on the next update after 18 s of inactivity, or earlier on demand. Only the new area data streams. The original massif still loads at startup.

The compact grid preserves 2 m samples around lifts and pistes, uses 4 m samples elsewhere and blends the frontier with Copernicus GLO-30. The original town buildings have priority. Tree heights are estimates, and lane smoothing and snow grooming are synthetic. Each span shares its curve between the ropes, grips and camera. Grips move by arc length along the sagging cable. The two sides of a turning platter share a clock with separate distances. Detachable gondolas slow down in the stations. Flight playback, pause and seeking control the cabin and skier clocks. The roof and canopy checks constrain the camera envelope. Near windows trace the regional elevation grid for reflections. The main and local lighting passes share filtered shadows.

The Pistes directory indexes 127 mapped names and six simulated snowpark lines across four surveys. Adjacent ways with the same normalised name share a result. Whole run frames all the parts. Trace toggles the chosen line. Close-up samples several sight lines against ground, crowns and roofs. It prefers a sunlit time of day until the user picks a light setting. Open `#vallorcine`, `#balme-piste-foret-verte` or `#balme-snow-foret-verte` to compare the overview, coloured line and snow.

For narrow traverses, tools/ski.py samples the LiDAR ground and surface across each centre line at one-metre intervals. Camber, bank slope, grade and tree returns estimate the width. The automated fit adapts 131 of 266 segments. The signed distance field controls the cut through the trees, snow grooming and edge blending. An optional width profile sets pole positions and constrains skier movement. The detailed Forêt Verte line replaces the coincident continuation of Belle Place Bas at Vallorcine. Widths remain illustrative.

The 14 enclosed carriers in the four ski areas and at Montenvers and three designs on the high cables use individual profiles, running gear, lettering, glazing and interiors. See carriers.js, livery.js, liftModels.js, terminals.js and montets.js. The Lognan and summit glass halls, the Bochard and Plan Joran stations, the summit 3S and the skiers are integrated with the other lift models. The 3S is an architectural preview. Open `#lognan` or `#montets-summit` for the stations. The two Midi sections and six groups in each direction on the seasonal Panoramic are posed studies. See `#lower-cabin`, `#upper-cabin` and `#panoramic-cabins`. Lettering, mechanical details and occupants are approximations. The [reference list](dist/ski/sources.txt) links to photographs and design studies.

Each of the 22 chairlifts has separate Base and Top models, a seat count, paint, running gear and a return path. Use `#brevent-base-25283855` for Index or `#houches-top-375553933` for the low return at Mélèzes. Fixed grips retain line speed. Detachable chairs slow in the terminals. Restraints pivot as chairs approach and leave. The decoded snow grid blends into the deck and slopes away beneath descending cables. Dimensions, service rooms, paint and movement are illustrations. Photo notes cover [Brévent and Flégère](dist/ski/chairs-brevent.txt), [Grands Montets and Balme](dist/ski/chairs-north.txt) and [Les Houches](dist/ski/chairs-houches.txt). The 34 surface lifts retain generic endpoints.

Use Python with NumPy, Pillow, SciPy, Shapely 2 and pyproj to run `python tools/ski_fetch.py brevent` and `python tools/ski.py brevent`. Omit the area key for all six. Keep the cached IGN MNT and MNS and OSM responses under `$WINTER_SURVEY_DIR/ski` (defaults to the survey workspace next to this project). The Balme border blend uses the local Copernicus GLO-30 GeoTIFFs in the directory above that survey workspace. The N45E006, N45E007, N46E006 and N46E007 tiles are named dem.tif, east.tif, north006.tif and north007.tif respectively. Preserve cached inputs to reproduce a snapshot.

Run `node tools/check-ski.mjs` with Node 22.12 or later and the project's Three.js installation. It validates the six compressed grids, 70 lift paths including carpets and the incline, the close-up sight lines, the 266 run segments and the lift flights at 60 Hz. It instantiates 190 carrier and terminal meshes, checks chair and gondola turnaround continuity, profiles and forest junctions, and evaluates the named piste cameras in portrait and landscape. It also fails a lift flight whose speed or tilt changes abruptly. The camera checks use conservative crown and roof envelopes. The clearance tests use terrain underneath the carrier centres. Neither check covers every mesh, lateral overhang, displaced snow surface or real-world hazard.

Run `node tools/check-terminals.mjs` to sweep the lower passenger envelopes against the mesh triangles at both detail levels and against nearby buildings. It checks the chair restraints, clearances over the prepared grid and placement of piste fixtures relative to 70 terminals. The clamp and rope gear are excluded. Run `node tools/check-language.mjs` for the language defaults, translations and route IDs, and `python tools/route-profiles.py --check` to compare the nine stored profiles with the underlying terrain.

## Mont Blanc summit

Open `#mont-blanc-summit` to see the summit dome or `#bosses-ridge` to pause the Grands Mulets film at 157.5 seconds on the final approach. The half-metre grid also feeds the Grands Mulets flight check. The ski survey validator rechecks the portions of the original films over each streamed grid. Keep the Flambeaux support and this summit as separate camera presets.

### Piste traffic

Each mapped segment of at least 140 m has a shared track sampled four times per simulated second. The surface grade, available width and approaching stations control pace and turn room. Slower skiers use 57% of the reference pace and tighter turns. Wide runs allow two lines. On narrow runs the skiers vary speed within a shared rhythm. A ride plans nearby passes in advance and uses the same clock through pauses and chapter jumps.

Piste skiers and tourers stay at human scale. At run boundaries and station approaches a dithered fade replaces scaling. Beyond 155 m one instanced mesh per area draws all jacket colours with 72 triangles per skier. The follow view thins branches directly between the camera and its target. The original trees still cast shadows.

Run `node tools/check-traffic.mjs` for path memory, pace, turns and mesh sizes. The ski validator exercises both views at three traffic start times in all four areas. These are sample checks of an illustration. At intersections and tight bends, skiers can still overlap or cross a piste edge.

### Arve

Open [Arve](https://mont-blanc-winter-atlas.pages.dev/#arve) in Chamonix valley for an upstream view. The current follows the IGN BD TOPO centreline through the town. The street mask keeps crossings visible. Ripples and foam use illustrative speeds, follow the film clock and stop with reduced motion. The existing terrain still determines the shape of the water surface.

The 27 mapped road and railway crossings on this stretch use separate horizontal decks, bank supports and short approaches. The dimensions are illustrative. The terrain mask restores water under each span where the channel continues on both sides.

### Brévent relief and illustrated rappels

Run `python3 tools/ski.py brevent` with the original survey cache plus the three half-metre IGN MNT sheets listed in `tools/brevent.py`. Each has 2,048 rows and columns. The ski terrain keeps two-metre heights across the three patches outside piste and infrastructure masks. Survey normals and a shelter channel control snow retention on the walls. The ENSA shading map allocates half its rows to a 256 m band along the couloir. Row spacing is 0.5 m inside the band and 1.5 m outside. Columns stay one metre apart. Run `python3 tools/hotel-rock.py` after rebuilding the Brévent sector. It uses the decoded sector and `hotel-hd.bil` to build `dist/hotel.dat`. The Hôtel face uses half-metre winter heights and normals across two overlapping tiles. The skier, camera and terrain mesh share the same height corrections, which fade out at groomed pistes and the edges of the survey.

Run `python3 tools/brevent.py` to refit the approaches and descents, then `python3 tools/rappels.py` after rebuilding the Périades or Belvédère data. Rebuild the profiles with `python3 tools/route-profiles.py` before bundling.

The last segment at Brèche Puiseux, the north-west groove at Col du Belvédère and the ENSA notch have distinct abseiling chapters. The illustrated strands span the relief between the skier and the ends of the passage. No anchor, rope length or field conditions are inferred. The profile builder checks downhill travel and median relief on each side. Run `node tools/check-brevent.mjs` to check the animated tracks, ENSA camera clearance and both playback modes.

The cliffs below the Brévent summit cable car, the walls of ENSA Couloir, Couloir des Cosmiques and Glacier Rond and the rappels at Brèche Puiseux (Tour des Périades) and Col du Belvédère use the normal, ambient occlusion and height maps from [Rock Face 03](https://polyhaven.com/a/rock_face_03) by Dario Barresi and Rico Cilliers (Poly Haven, CC0). These add illustrative surface detail to the surveyed terrain.

## Pas de Chèvre

Open `#pas-de-chevre` for the west side of Grands Montets. Run `python3 tools/chevre.py` to fetch five 50 cm IGN LiDAR HD MNT and BD ORTHO sheets and rebuild `dist/chevre.dat`. The viewer uses one-metre winter heights and normals, with two-metre luminance, shelter and blend masks. The 24 m overlaps keep the same slopes across page edges. The station foundations and Montenvers buildings retain their existing surveys. Run `node tools/check-chevre.mjs` to check the joins.

Open `#pas-de-chevre-speed-flying` or select **Speed fly** for a 3 min 26 s film of the descent to the Mer de Glace. At 3:20 the skis stop and the wing settles behind the rider. Press **V** to switch between the chase and pilot cameras. Choose **First barrel roll** to jump to the drop just after the ridge tap in **Pas de Chèvre**. The rider completes the roll before the close pass at the wall. **Skis down** follows the rider through a series of touchdowns and linked turns under the inflated wing. **M** enables the wind and edge sounds.

Open `#pas-de-chevre-freeride` at Grands Montets or choose **Freeride** anywhere in the film. Like free skiing, Freeride starts moving immediately, even when you take over from a paused film. Steer with ← and → or A and D. Hold ↑ or W to accelerate or dive and ↓ or S to brake or flare. The four steering buttons at the bottom support touch. As in free skiing, speed appears beside the camera controls. The flight panel shows height above the snow, pause and retry controls, and an orange pointer toward the filmed route. You control the line, including when to dive back to snow. The wing stays overhead while you slide. Brake to a complete stop on the snow to bring it down. Near the finish on the Mer de Glace the skier brakes automatically. Taking over during the closing shot starts you on the final approach. Space pauses, R retries from the takeover point, V changes camera and Escape returns to the film. Steering and obstacle checks are simplified for play.

The motion draws on [Adrider Chx’s Grands Montets footage](https://www.skipass.com/videos/speed-riding-aux-grands-mont.html). The linked turns, helmet view and two rolls in **Beyond the crest** draw on [ProSpeedflying’s Les Deux Alpes Short](https://www.youtube.com/shorts/2XYXaGn6I3U). The rider shifts weight before drawing the inside hand down. Each hand moves relative to its brake guide. The rolls start around 0:43, 2:30 and 2:35, with a quick entry, a small delay between wing and harness, and a longer recovery. Reduced motion skips the rolls.

The animation uses an original flight path. The canopy proportions follow the [Ozone Arc 10 specifications](https://flyozone.com/speed/products/gliders/arc). The [Arc rigging diagram](https://media.flyozone.com/s/o/plwIcT4OYm39Kpe2/VN9xmu2VvprJmh8V/KcieCuX8iv8SCNCL) informs the three risers, ten suspension mains and separate brake cascade on each side. The tests count the 104 attachment points across both sides including brakes. The fabric, airfoil, branch lengths and handling are visual approximations. The scene cannot establish real clearances, flight feasibility or equipment settings.

## Col du Passon

Open `#col-du-passon` for the traverse, `#couloir-du-passon` for the climb or `#seracs-d-argentiere` for the icefall. Ski 3rd person and Ski 1st person start at the Grands Montets summit. The two fractured reaches of Argentière use local LiDAR relief and depth below the snow rim with the Géant ice shader. The surrounding ski mesh has 2 m elevation samples and 1 m shading. The ski sector keeps the original summit station foundations.

To rebuild, run `python tools/argentiere.py` for the five half-metre IGN sheets, then `python tools/ski.py montets` with the usual ski survey cache, `python tools/passon.py`, `python tools/route-profiles.py` and the viewer build. Check the route anchors, chapter order and ice masks with `python tools/check.py`.

## Snowparks and piste rollers

Open **Pistes → Snowparks** to follow a rider. The chapter menu jumps to the approach for each trick. Use **V** to switch cameras. The six lines also appear in the piste picker and atlas search.

- **Summit Park** at Balme has small, medium and large lines beside the Col surface lift. Try `#balme-follow-summit-park-l` for the rail line or `#balme-follow-summit-park-m` for a mix of jumps and boxes. The [resort's Summit Park description](https://domaineschamonix.montblancnaturalresort.com/en/page/snowpark) gives the three grades, two 11 m tables, two 8 m tables, shorter jumps and a four-roller finish. Table sizes describe horizontal distances.
- **Grands Montets Snowpark** near the Marmottons sector and **Bellevue Snowpark** in Les Houches have shorter lines. Their general locations and styles follow the [Chamonix snowpark guide](https://www.seechamonix.com/ski-area/about-snowparks-in-chamonix-40110). Try `#montets-follow-grands-montets-snowpark` and `#houches-follow-bellevue-snowpark-m`.

The park footprints, shaped snow, obstacles and skier lines are illustrative. Seasonal layouts and opening status can change. The viewer shapes the loaded terrain grid so the camera, rider and visible jumps share a surface.

Park runs and ordinary pistes share the same turns, speed planning, jump search and stop turn. The rider reads the snow ahead, including changes in pitch, and looks for crests at horizontal speeds of at least 12 m/s. A jump requires space to straighten the skis, land on the groomed run and rejoin the original turns. The planner compares linked jumps and grinds, including the time to recover between them. Riders can skip features and favor a different trick on the next jump when it fits. Each new run can choose different tricks within the available airtime, clearance and speed. Seeking and switching cameras preserve those decisions. The chapters describe the resulting ride.

For a rail grind or box slide the skier needs an aligned approach at 8–21 m/s, space to turn both skis across the deck, at least 0.28 s of contact and a clear exit. The rider pops on, bends at the knees to settle onto the sloping surface, balances with open arms and unwinds on the way out. In Free skiing, aim along the centre of the feature and release the turn to let the rider line up.

Watch the last turn on Bellevue Snowpark M. A carve sends powder off the loaded ski, a stop throws it ahead and a landing kicks it out on both sides. Off the groomed trail, the skis throw a wider fan of powder that hangs longer in the air. Each ski samples the grooming map separately as it crosses the trail edge. Switch cameras with **V** to see the same spray from the helmet. `spray.js` interpolates the ski contacts between frames and gives fine powder more air resistance than the heavier fragments. Each particle samples the regional sunlight map and nearby shadows as it moves. Skiing and speed riding share the terrain’s snow colours, with a small increase in scattered skylight for airborne powder. The soft shadow uses the slope at launch as an approximation of the snow below the cloud. Run `node tools/check-spray.mjs` to check emission across frame rates, camera changes, jumps, rails and stops.

## Free skiing and first-person camera

Start with **Ski 3rd person** or **Ski 1st person** on a tour or piste. Use the camera buttons at top left or press **V** to switch in place, even when paused or free skiing. In first person, use Recenter to face forward. Drag the scene to look around independently of the skis, even while paused. Use **Recenter** or double-click the scene to face forward. During guided playback, R also recenters the camera. The arrow keys also adjust the view during guided playback.

Choose **Free skiing** to leave the line at the current position. On a descent you keep the skier’s speed, independent of the playback multiplier. A climbing start still faces downhill from rest. The orange arrow points about 32 metres ahead along the original route and turns as you ski away from it. Use A/D to turn, W to push and S or ↓ to brake. As in Freeride, press Space to pause or resume and R to retry from the same point at the same speed, or use the buttons at the top. Arrow keys and the on-screen buttons work too. **Back to route** or Escape restores the original position, playback speed and pause state. Free skiing is unavailable during the abseil and hut blackout.

The guide stays on the snow throughout the descent. On open off-piste terrain, the two skiers behind the guide look for nearby rolls and drops. They scan up to 6 m to either side for a distinct lip with a clear landing and runout. They can pass up a small bump to line up a larger drop before the next turn. Try [Pente de l’Hôtel](https://mont-blanc-winter-atlas.pages.dev/#follow-pente-de-l-hotel) in third person. In **Free skiing**, glide straight at speed to line up a nearby lip. Holding a turn disables automatic steering. The rider can still pop over a lip on the curved path and checks the actual heading and speed at takeoff. Braking cancels the setup. Once airborne the skier holds the line until touchdown. First person follows the rotation unless the device requests reduced motion.

On glacier routes these two skiers usually jump straight. They grab or tweak on about one in five eligible jumps. Backflips and 360s, including nose butter 360s, are disabled for the whole route and for **Free skiing** started from it.

The simulation samples the snow along the flight and checks the landing and runout. Both the vertical drop from the lip and the sampled gap below the flight path are limited to 10 m. Watch the knees load and extend on the lip, then flex more deeply on harder landings.

Tricks depend on horizontal speed at takeoff, airtime and clearance. The simulation starts allowing tweaks at 9 m/s, cross-body grabs at 10 m/s, 360s at 11 m/s and backflips at 12 m/s. Slower airs stay straight. For a grab the rider lifts one ski to the opposite glove, twists its tip across the other ski, then releases and lines up both skis before landing. Longer drops spread one full rotation over the available airtime, leaving 0.11 s to align the skis before touchdown.

For a combination the rider needs at least 1.08 s aloft, more than 1.25 m of clearance and 12 m/s for a 360 or 13 m/s for a backflip. The skier reaches across after the pop, holds the grab through the half turn and releases at least 0.29 s before touchdown. On a smooth approach the rider can start a 360 with a nose butter. The tips stay on the snow as the tails lift. That initial pivot counts toward the full turn.

On shallow groomed traverses, the followed rider can pop off a low bank, carve alongside the trail and jump back up onto it. Try La Louve in Balme at `#balme-follow-1220285513` around 24–27 seconds. Guided playback checks both jumps and the connecting turn before leaving the piste. In **Free skiing**, the rider looks for a return after landing. The available line and speed determine whether the return works. Turning or braking takes priority.

Run `node tools/check-airs.mjs` for the flight, grab, rotation, impact and bank checks and `node tools/check-brevent.mjs` to check ski clearance on the two Le Brévent routes. Run `node tools/check-freeride.mjs` to check movement, steering, braking and obstacle handling and `node tools/check-ski.mjs` for piste playback in both cameras. The terrain and collision model are illustrative.

## Midi winter ridge

Open [Midi Z](https://mont-blanc-winter-atlas.pages.dev/#midi-z) under Aiguille du Midi to see the winter handlines and passing groups without a route overlay. The bends illustrate the seasonal cut and do not represent a current survey. The six departing tours share the same first 26 vertices. The ropes stop before the changeover area.

After regenerating the underlying crest with `tools/midi_tours.py`, run `python3 tools/midi_winter.py` once before rebuilding the profiles. Run `node tools/check-midi-z.mjs` to check the shared approach and horizontal walking clearance. The local browser preview showed parties moving through both bends. The geometry test measures the walker centre and does not model contact between hands and ropes.
