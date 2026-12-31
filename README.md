# Amherst Run 3D

**Milestone 32 — Historic downtown landmarks (v0.32.0)**

An independent, immersive, GPU-rendered exploration project based on Amherst, Nova Scotia. It uses the real geospatial work in [Amherst Run](https://github.com/jeremylegere-wq/amherst-run) but does not modify the original Python or native C++ game. The aim is to grow toward a detailed, atmospheric, full-town digital recreation, with original architecture/materials rather than copying another experience's assets.

## Android APK — controller edition (offline, v0.32.0)

**[Download Amherst-Run-3D-Controller.apk](https://github.com/jeremylegere-wq/Amherst-Run-3D/raw/main/artifacts/android/Amherst-Run-3D-Controller.apk)** — signed development build for Android 8+ with WebGL 2 and native Bluetooth/USB gamepad input. Connect your controller through Android, press a button, and use Start/Options to open the controller menu. Walking, driving, aerial and photo modes support analogue controls. The same engine supports standard gamepads in a desktop browser.

The controller edition installs beside the [original v0.23.0 APK](https://github.com/jeremylegere-wq/Amherst-Run-3D/raw/main/artifacts/android/Amherst-Run-3D.apk), without deleting saved discoveries from the previous app. It includes the entire mapped world, offline gameplay and the existing Natural/Balanced mobile profile. Desktop's High Fidelity default remains.

See [GAMEPAD.md](GAMEPAD.md) for the control layout, native input implementation, installation and test notes. [MOBILE_PERFORMANCE.md](MOBILE_PERFORMANCE.md) documents the original twelve mobile rendering optimizations and measured geometry reduction.

## M32 — Historic downtown landmarks

A newly authored Amherst Armoury exterior interprets its documented stone towers, three-arch entrance, balcony and gambrel-roof brick drill hall. Dayle’s mapped storefront gains detailed shared-atlas display windows, timber framing, upper sash windows, differentiated entries and layered masonry relief. Its near isolated mesh is 5.8% lighter than M31; the new Armoury geometry adds 2,280 near triangles and keeps the main roof within the inherited height. These original architectural interpretations preserve the pinned geographic data; they are not measured exterior reconstructions. Visit **Armoury** or **Dayle's Dept. Store** in Travel. Nine individual landmark models can be exported as GLB. See [HISTORIC_DOWNTOWN.md](HISTORIC_DOWNTOWN.md) for official reference descriptions, actual rendering measurements, captures and limitations.

![Amherst Armoury, actual mobile High WebGL capture](docs/m32-armoury.jpg)

[Armoury roof view](docs/m32-armoury-roof.jpg) · [Dayle’s before](docs/m32-before-dayles.jpg) · [Dayle’s after](docs/m32-dayles.jpg) · [Dayle’s dusk](docs/m32-dayles-dusk.jpg)

## M31 — Downtown detail and rendering performance

Twelve original commercial and civic window styles share the existing façade atlas, with coordinated daylight and night variants, projecting near sills and selective glazing reflections. Mobile roads and rail ribbons follow the same elevation facets without unnecessary intermediate subdivisions. Dense instance batches permit finer camera culling, while High/Ultra retain off-camera geometry needed by sunlight shadows. At the matched Havelock Street High-quality camera the rendered triangle count falls from 1,338,007 to 414,381 (69.0%) and draw calls from 289 to 206 (28.7%). All 164 automated tests pass. These are WebGL renderer counts, not measured phone FPS. See [DOWNTOWN_PERFORMANCE.md](DOWNTOWN_PERFORMANCE.md) for exact settings, geometry budgets, tests and limitations.

![Downtown Havelock Street M31, actual mobile High WebGL capture](docs/m31-havelock.jpg)

[Havelock M30](docs/m30-brick.jpg) · [Detail](docs/m31-havelock-detail.jpg) · [Balanced](docs/m31-havelock-balanced.jpg) · [Dusk](docs/m31-havelock-dusk.jpg) · [Spring Street](docs/m31-spring.jpg)

## M30 — Surface realism

Eleven new procedural surface textures give clapboard, brick, sandstone, roof shingles, metal, asphalt and paving original metre-scale detail. Packed roughness reuses the colour texture sample; desktop also uses a single-channel height map. Domestic glazing selectively reflects the simulated atmosphere without making painted window frames or solid doors reflective. In matched Spring and Havelock Street views the triangle and draw-call counts are unchanged. See [SURFACE_REALISM.md](SURFACE_REALISM.md) for material storage budgets, captures, tests and limitations.

![Spring Street M30, actual mobile High WebGL capture](docs/m30-spring.jpg)

[Spring before](docs/m30-before-spring.jpg) · [Havelock before](docs/m30-before-brick.jpg) · [Havelock after](docs/m30-brick.jpg) · [Original material textures](docs/m30-surface-swatches.jpg)

## M29 — Natural environment and lighting

Four original continuous crown forms, tapered branches, shared leaf/needle textures, terrain-following tree contact shading, denser near grass within the fixed mobile pool and a refreshed daylight/cloud palette. All mapped tree positions and heights remain intact. Mobile far trees retain four-triangle impostors. The measured woodland tile has 2.1% fewer near triangles, but overall camera draw calls rise; hardware frame rate has not been measured. See [NATURAL_ENVIRONMENT.md](NATURAL_ENVIRONMENT.md) for test results, capture settings and limitations.

![Spring Street natural environment, actual mobile High WebGL capture](docs/m29-spring.jpg)

[Spring before](docs/m29-before-spring.jpg) · [Woodland before](docs/m29-before-woodland.jpg) · [Woodland after](docs/m29-woodland.jpg) · [Victoria](docs/m29-victoria.jpg) · [Fog](docs/m29-fog.jpg) · [Golden hour](docs/m29-golden.jpg)

## M28 — Residential streetscapes

Three connected source-road residential corridor studies on Church, Spring and Victoria streets add original landscaping to 44 mapped homes: 35 entrance paths, 34 inferred drive approaches, 41 planting beds, 24 picket-fence sections, 15 hedges and 18 mown lawn panels. Drive aprons follow terrain and meet the existing street shoulders; nearby curb relief is interrupted at inferred driveway mouths. Original entrance lanterns respond to simulated night lighting. New detail is batched, simplified at mid distance and omitted at far distance. Select **Residential block study** in Travel. These are inferred yard layouts, not surveyed property boundaries or actual driveways. See [RESIDENTIAL_BLOCKS.md](RESIDENTIAL_BLOCKS.md).

![Spring Street connected residential study, production mobile High WebGL capture](docs/m28-spring-mobile-high.jpg)

[Church Street](docs/m28-church-mobile-high.jpg) · [Victoria Street East](docs/m28-victoria-mobile-high.jpg) · [Maritime residence and yard, Balanced](docs/m28-maritime-yard-balanced.jpg) · [Residential dusk](docs/m28-lantern-dusk.jpg)

## M27 — Signature residences

Four individually modeled houses on mapped footprints add distinct rooflines, eight dormers, an octagonal turret, decorative cornices and covered verandahs. Visit the Queen Anne study on Victoria St E, two Church St studies, and the Maritime vernacular study on Spring St via **Travel**. Their forms draw on documented Amherst heritage styles; these are original interpretation studies, not verified reconstructions of particular properties. The roof silhouette persists at distance while smaller details are culled. See [SIGNATURE_RESIDENCES.md](SIGNATURE_RESIDENCES.md) for reference research, capture settings, limitations, and geometry budgets.

![Queen Anne house study, actual mobile High-quality WebGL capture](docs/m27-queen-mobile-high.jpg)

[Second Empire](docs/m27-mansard-mobile-high.jpg) · [Classical Revival](docs/m27-classical-mobile.jpg) · [Maritime vernacular](docs/m27-maritime-mobile.jpg)

## M26 — Architectural relief and mobile foliage

Original three-sided residential bay windows, deeper window casings and sills, small cleared planting islands, and denser, textured mobile tree crowns. The authored details use the existing material batches, mapped building footprints and elevation model. Travel to **Victorian residence study · Wellington St** to inspect a source-map-selected house. This is an in-place update to the controller edition, signed using the same development certificate. See [RESIDENTIAL_CRAFT.md](RESIDENTIAL_CRAFT.md) for actual captures, performance measurements and limitations.

![Milestone 26 Wellington Street house study, actual mobile High-quality WebGL capture](docs/m26-residence-mobile-high.jpg)

[Academy St on Balanced](docs/m26-academy-mobile.jpg) · [Woodland edge on Balanced](docs/m26-woodland-mobile.jpg)

## M25 — Maritime residential glow-up

Over 3,250 original residential models now use five architectural design families, detailed sash/entry trim atlases, raised foundations, bounded verandahs, and 123 additional inferred hip roofs inside the source height envelope. Mobile now starts in daylight, uses local grass and foliage silhouettes, and provides optional High/Ultra sunlight shadows. Travel to **Residential architecture · Academy St**. See [MODERN_STREETSCAPE.md](MODERN_STREETSCAPE.md) for reference research, before/after WebGL captures, geometry budgets and limitations. This is an in-place upgrade for v0.24 controller installs using the same development signing key.

## Current development preview

**High Fidelity** remains the default visual style for fresh desktop sessions. A richer atmospheric sky, directional cloud shading, filmic highlight roll-off, two-ring depth-aware contact shading, higher-resolution procedural material maps, sky-aware glazing/water highlights, layered broadleaf and evergreen foliage and a dense camera-local grass layer replace the flatter look of earlier previews. Select High Fidelity from Visual Style and **Ultra** from Atmosphere → Render quality for 4096² local shadows and the highest supported multisampling. High, Balanced and Economy retain reduced costs; existing Natural, Cinematic and Retro 2000 styles remain available. Source roads, height data, tree anchors, footprint geometry and all exploration remain unchanged. See [HIGH_FIDELITY.md](HIGH_FIDELITY.md).

Actual v0.22.0 WebGL captures:

![High Fidelity woodland scene with original foliage, grass detail and atmospheric lighting](docs/m22-woodland.jpg)

[High Fidelity storefront](docs/m22-shop.jpg) · [Ultra sunset](docs/m22-golden.jpg) · [Water outlook](docs/m22-water.jpg) · [Retro mode regression](docs/m22-retro.jpg) · [Previous woodland view](docs/m21-woodland.jpg)

The field guide now contains **31 places**, including six new regional studies anchored to the inherited turbine and welcome markers, mapped water outlines, the inferred woodland district and bridge-tagged Nappan Road. Five original interpretive boards fit the source terrain and clearance checks; the welcome outlook remains marker-free. Select **Regional studies** in the guide to inspect source notes, observations and road names, plan a route or visit a viewpoint directly. Regional map diamonds show the new destinations, visited studies become rings and progress persists locally. Three new connected journeys — Western horizon, Waterside roads and Southern roads and woodland — complement the original three. See [REGIONAL_EXPLORATION.md](REGIONAL_EXPLORATION.md).

Actual v0.21.0 WebGL captures:

![Western wind outlook with an original regional field-note board](docs/m21-wind.jpg)

[Eastern woodland](docs/m21-woodland.jpg) · [Boat Landing Road waterside](docs/m21-water.jpg) · [Welcome outlook](docs/m21-welcome.jpg) · [Regional field guide](docs/m21-guide.jpg)

The mapped railway corridor now has wider ballast shoulders, paired rail profiles, terrain-following timber sleepers and tapered rail-head transitions at the inferred level crossings. A deterministic plan from the unclipped source coordinates supplies 20,653 sleeper positions across 19 railway polylines; ties are omitted within mapped road corridors. All 30 bridge-tagged road segments have 712 continuous edge sections with understated guardrails and posts, without altering the terrain-relative road surfaces. Terrain-facet clipping prevents road ribbons from cutting through sharp slopes and follows the source elevation model. Details are batched and reduced at distance. Select **Railway · Victoria St W** or the new **Infrastructure · Highway 2 bridge** Travel viewpoint. See [INFRASTRUCTURE.md](INFRASTRUCTURE.md).


Actual v0.20.0 WebGL photo-mode captures:

![Victoria Street West crossing and rail corridor](docs/m20-rail.jpg)

![Highway 2 bridge approach with terrain-conforming pavement and original guardrails](docs/m20-bridge.jpg)

Original storefront artwork adds six distinct visual styles, source-tag-guided generic signage, glazing with illustrated merchandise, counters and café seating, shallow framing, and warm night window highlights. The actual snapshot supports 166 display panels and 32 signboards across 37 eligible commercial buildings. Residential window atlases add curtains, blinds, and varied glazing; non-landmark walls receive restrained material variation and base weathering without changing footprint or height. The near/mid tiers share batched atlas planes and the far tier keeps the silhouette. Choose **Storefront study** or a residential viewpoint in Travel and compare Natural, Cinematic and Retro 2000. See [LOCAL_MATERIAL_CRAFT.md](LOCAL_MATERIAL_CRAFT.md).

Actual v0.19.0 WebGL photo-mode captures:

![Havelock Street storefront with original display art and the mapped name rendered into the sign slot](docs/m19-shop.jpg)

[Night lighting](docs/m19-night.jpg) · [Retro 2000 style](docs/m19-retro.jpg) · [Residential material study](docs/m19-residential.jpg)

Local street activity now follows smoothly blended inferred district character, simulated hour and rain. Commercial streets are busier during the day; residential areas quieten at night; rural routes remain sparse. Four original vehicle silhouettes and four pedestrian roles add visual and behavioural variety. A bounded, deterministic parking layer uses mapped parking polygons, with no claim of real stall layouts or occupancy. Select **Local life · Parking study · Laplanche St** in Travel to inspect nearby parked cars and traffic, then compare Noon and Night in Atmosphere. The activity counter distinguishes moving vehicles, parked cars and people. See [LOCAL_LIFE.md](LOCAL_LIFE.md).

Actual v0.18.0 WebGL photo-mode captures:

![Inferred parked vehicles on a mapped lot beside Laplanche Street](docs/m18-parking.jpg)

[The same location at night](docs/m18-night.jpg)

Four original inferred tree forms retain the mapped LiDAR locations and heights. Near trees now have tapered branch structures, irregular textured crowns and fine leaf silhouettes, with more economical silhouettes in the distance. Deterministic fern and sedge clusters bring detail to woodland edges and rural verges. Refined sky and daylight tones, local root contact shading and an adaptive sun-shadow frustum improve the landscape without changing the geographic snapshot. See [ENVIRONMENT_DETAIL.md](ENVIRONMENT_DETAIL.md).

Actual v0.17.0 WebGL photo-mode captures:

![Residential street with inferred tree forms and original vegetation](docs/m17-residential.jpg)

[Woodland edge](docs/m17-woodland.jpg) · [Victoria Square at sunset](docs/m17-sunset.jpg)

Plan a road-centreline route to a field-guide place, follow gold map overlays and nearby ground arrows, and choose one of the original three curated scenic journeys (now six with M21). Roadside arrival, explicit stop advancement and off-route replanning extend exploration without changing source geography or existing discoveries. See [CONNECTED_EXPLORATION.md](CONNECTED_EXPLORATION.md).

Actual v0.16.0 browser captures:

![Source-road route to the County Museum](docs/m16-route.jpg)

[Scenic journey selection](docs/m16-tour.jpg) · [Restored pavement and street surfaces](docs/m16-street.jpg)

Street-scale atmosphere is also restored: original asphalt grain, lane tint and illustrative repairs, concrete slab joints and curbs, continuous terrain variation, rural verge dressing and a fixed-view frame benchmark with JSON export. See [STREET_ATMOSPHERE.md](STREET_ATMOSPHERE.md).


241 inferred residential roof volumes stay within the previous height envelope. Aligned shingle, metal and membrane roofing, roof coping and optional small equipment, original storefront awnings and glazing, and multi-bay industrial walls improve ordinary architectural character. Choose a new architecture study in Travel and use Photo mode’s **Roof view** for an elevated inspection. Existing source geometry and guide progress remain unchanged. See [TOWNSCAPE_VISUAL_FIDELITY.md](TOWNSCAPE_VISUAL_FIDELITY.md).

Actual v0.14.0 WebGL browser captures:

![Elevated complex residential roof study](docs/m14-roof.jpg)

![Source-linked Havelock Street storefront study](docs/m14-shop.jpg)

![Industrial loading bays on Anson Avenue](docs/m14-works.jpg)

[Elevated roof photo controls](docs/m14-roof-controls.jpg) · [Residential street-level perspective](docs/m14-residential.jpg)


Seven inferred townscape/landscape types, gentle blended ground colours, new original frontage and countryside details, a togglable character map and six source-road trail stops. Explore with the Travel selector, **E** to discover, and **J** to filter the field guide by district trail. The 25 total discoveries retain previous progress. The character field is an artistic inference, not official zoning. See [DISTRICT_CHARACTER.md](DISTRICT_CHARACTER.md).

Actual v0.13.0 WebGL browser captures:

![Residential district trail](docs/m13-residential.jpg)

![Woodland-edge trail](docs/m13-woodland.jpg)

[Commercial district](docs/m13-commercial.jpg) · [District field guide](docs/m13-guide.jpg) · [Regional character map](docs/m13-map.jpg)

More varied building finishes and window patterns, park visitors, graphics quality presets and lightweight streamed medium-detail geometry and sector reuse. See [POLISH_AND_PERFORMANCE.md](POLISH_AND_PERFORMANCE.md). The mapped geography is unchanged.

Actual WebGL captures from v0.12.0 (not concept art):

![Refined residential facade and foliage](docs/m12-residential.jpg)

![Commercial facade with original storefront relief](docs/m12-commercial.jpg)

![Park visitors following the landscaped paths](docs/m12-park.jpg)

[Retro 2000 residential view](docs/m12-retro.jpg) · [Graphics quality settings and rendering statistics](docs/m12-quality.jpg)

Five landscaped public spaces, source-linked street markings and more natural roadside greenery complement the eight authored heritage buildings. See [PUBLIC_SPACES.md](PUBLIC_SPACES.md) for generation, data provenance and limitations.

Actual v0.11.0 browser captures (not concept art):

![Victoria Square generated path and park furniture](docs/m11-victoria.jpg)

![Curry Park gathering area and paths](docs/m11-curry.jpg)

![Source-linked marked crossing on Church Street](docs/m11-crosswalk.jpg)

[View all five landscaped parks and the crossing](docs/m11-gallery.jpg)

Earlier actual WebGL development captures from v0.10.0 (not concept art):

![Courthouse with individually composed facade](docs/m10-court.jpg)

![Old Post Office with clock tower](docs/m10-post.jpg)

![First Baptist Church with paired turrets](docs/m10-baptist.jpg)

![Dayle’s interpreted downtown storefront](docs/m10-dayle.jpg)

[Gallery of all eight authored landmark models](docs/m10-gallery.jpg)

Earlier v0.9.0 immersion captures:

![Clean photo-mode export in Retro 2000](docs/m9-photo.jpg)

![Clean courthouse export in Cinematic](docs/m9-courthouse.jpg)

![Hood camera beside the mapped railway crossing](docs/m9-hood.jpg)

![Independent photo framing tools](docs/m9-photo-ui.jpg)

Earlier v0.8.0 living town captures:

![Driving the exploration car](docs/m8-drive.jpg)

![Living Amherst activity in Retro 2000](docs/m8-living.jpg)

Earlier v0.7.0 exploration captures:

![Named commercial streetscape](docs/m7-dayle.jpg)

![Field guide and waypoint selection](docs/m7-guide.jpg)

![Railway intersection details](docs/m7-rail.jpg)

Earlier v0.6.1 presentation captures: Cinematic and Retro 2000 render the same Amherst courthouse and underlying geography independently of weather and solar time. Compare with the Natural mode in the explorer.

![Cinematic courthouse](docs/m61-cinematic.jpg)

![Retro 2000 courthouse](docs/m61-retro.jpg)

Earlier v0.6.0 architecture previews:

![Residential street on Lusby Street](docs/m6-residential.jpg)

![Industrial streetscape on Tupper Boulevard](docs/m6-industrial.jpg)

![Courthouse from Victoria Street East](docs/m6-courthouse.jpg)

[Aerial view of the earlier downtown development milestone](docs/aerial-preview.jpg).

## Start locally

### Prebuilt release (no Node install required to play)

If you downloaded the release archive containing `dist/`, serve it with Python and open http://127.0.0.1:8000:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Use a current desktop browser with WebGL 2 support. Do not open `dist/index.html` directly from the file system.

### Development

Node.js 24 recommended (used in CI); Node 22.13+ with native TypeScript stripping; Python 3 required. First build downloads seven public, hash-verified source files from the pinned Amherst Run commit. See [TOWN_EXPANSION.md](TOWN_EXPANSION.md) for offline build instructions.

```sh
npm ci
npm run dev
```

Vite prints the local development URL (normally http://127.0.0.1:5173). Both dev and build automatically regenerate static sector files before starting.

```sh
npm test       # geographic data, LOD, streaming lifecycle, actual mesh generation
npm run tiles  # regenerate the static sector manifest and payloads
npm run build  # regenerate sectors, strict TypeScript check and static production bundle
npm run preview
npm run models  # export eight standalone editable GLB landmark models
```

## Controls

- Click **Start exploring** (or the 3D scene) to capture the mouse; Escape releases it.
- WASD / up-down arrows: move; mouse or left-right arrows: look; Shift: faster movement.
- **V** or **Aerial view**: survey Amherst and its surroundings, WASD to pan, drag to rotate and scroll to change height.
- **R** or **Reset**: return to Victoria Square.
- **Travel to landmark**: visit six heritage buildings, named civic/commercial destinations, Victoria Street West railway, residential and industrial street views, or the border welcome centre and two wind farms by aerial view.
- **Visual style**: Cinematic (default), Retro 2000 or Natural; change at any location without reloading the world. The choice persists locally.
- **Drive** (**F**): enter the nearby exploration car or place it on a clear mapped paved road; W/S (or up/down) accelerate/reverse, A/D (or left/right) steer, Space brakes. Exit with F. Cycle Chase / Wide / Hood camera with **C** or the dashboard camera button. Wet surfaces and terrain grade affect simplified grip and acceleration. The car can be re-entered after parking.
- **Photo mode** (**P** or the minimap button): pause the simulation and use drag to look, WASD to reposition the camera, Q/E to lower/raise, Shift to move faster, the slider or scroll wheel to change field of view. **H** hides the interface (tap/click the scene to restore); **C** exports a clean PNG of the rendered canvas; P/Esc/Return resumes exploration. Touch controls support camera translation and lift.
- **Field guide** (**J**): browse 31 places, filter regional studies or district trail, select a waypoint, and press **E** or tap the nearby place button in street view to record a visit. Visits persist locally. Waypoints indicate straight-line direction, not navigation routes.
- **Atmosphere**: set simulated local solar time with a slider or Dawn / Noon / Sunset / Night shortcuts; independently choose Clear, Overcast, Maritime fog or Rain. Enable **Advance time** for an accelerated 24-hour cycle (four real minutes at normal active frame timing), toggle visual motion and local traffic/pedestrians, and opt into original layered audio (wind, rain, birds, footsteps and nearby engines). Motion respects reduced-motion preferences; sound begins off.
- On touch devices, drag to look and use the movement pad. Desktop is the primary target for this milestone.
- The **Local / Region** map shows orientation and position; click a point to fly there. The sector counter indicates streamed readiness and detailed neighbourhood tiles. Data & credits explains sources and generation.

## What is implemented

The regional scene covers a 17.675 × 14.025 km survey rectangle (~247.89 km²), centred for navigation at Victoria Square. From the full pinned Amherst Run files it includes 6,591 buildings, 1,653 road polylines, 397,207 accepted LiDAR tree locations, 17 wind turbines, the border welcome-centre marker, real elevation, parks, parking, water, rail lines and woodland tinting. Terrain, roads and scenery stream by 400 m cells. The original 1.3 × 1.3 km downtown snapshot is retained unchanged as a regression fixture. See [TOWN_EXPANSION.md](TOWN_EXPANSION.md) for data, methodology, tests and limitations.

- Three.js WebGL 2 renderer, perspective walk and aerial cameras.
- Real terrain elevations and building positions; procedural siding, brick, sandstone, shingle and surface textures.
- Terrain-conforming roads, approximate sidewalks, road shoulders/markings, lamps and trees.
- Source-aware residential, commercial, civic, outbuilding and industrial façade profiles, inferred porches and entrance paths, utility poles, road-name signs, rail sleepers, parking markings, and varied woodland/lowland materials. See [VISUAL_FIDELITY.md](VISUAL_FIDELITY.md).
- Depth-aware cinematic shading and original retro pixel/colour presentation with native-resolution HUD; Natural mode bypasses the postprocess. See [PRESENTATION.md](PRESENTATION.md).
- Directional shadow mapping, procedural albedo, roughness and height/bump maps, environment lighting, atmospheric fog and layered procedural clouds.
- Eight individually composed landmark models: courthouse, Old Post Office, First Baptist Church, Dominion Building, railway station, Trinity-St. Stephen’s United Church, Dayle’s Dept. Store and County Museum. Source-footprint roof meshes, sculpted openings, layered stonework, distinct towers, storefronts and dormers are original interpretations. See [ARCHITECTURAL_CRAFT.md](ARCHITECTURAL_CRAFT.md).
- Victoria Square paths, benches and an interpretive cenotaph at the inherited memorial location. Paths and park furniture are illustrative, not surveyed.
- Irregular tree canopies and varied foliage placement, still anchored to the original LiDAR-derived candidate locations.
- Static viewpoints render on demand; active movement and changes in light or weather trigger new frames.
- Instance-batched façade windows, trims, doors, trees and props.
- Collision against building footprints, movement bounds, off-road water, streamed tree trunks, selected street furniture and the Victoria Square memorial; substep walking with axis sliding.
- Field guide, source-name plaques, inferred raised pedestrian surfaces, 11 mapped road–rail intersection details, dedicated travel viewpoints, straight-line waypoints, road-centreline routes and scenic journeys. See [EXPLORATION.md](EXPLORATION.md).
- A bounded illustrative local population of up to 14 cars and 20 walkers, right-hand road-line following, fixed-capacity original instanced models, a controllable third-person exploration car and safe walking/driving transitions. See [LIVING_AMHERST.md](LIVING_AMHERST.md).
- Three terrain-aware driving cameras, simplified weather-sensitive handling, mapped endpoint junction connectors, bounded listener-relative audio, clean photo-mode exports and original low-poly land-side reeds generated beside mapped water outlines. See [IMMERSION.md](IMMERSION.md).
- A deterministic, offline data exporter for regenerating an editable district from the original project.
- Versioned sector manifest and 1,620 independently fetched 400 m cells, with three distance/altitude-based LOD tiers, request/build budgets, hysteresis, automatic retries and GPU resource disposal. Stable per-feature randomisation keeps building and foliage colours consistent when detail changes.
- Simulated latitude-aware solar path, variable sun/hemisphere/moon lighting, night stars, drifting procedural clouds, four independent weather conditions with eased transitions, animated near-sector foliage and rain, weather-reactive materials, night lamp/window emissive surfaces, four pooled local streetlights and optional synthesised wind/rain/daytime bird ambience. See [ATMOSPHERE.md](ATMOSPHERE.md).

## Architecture

```
amherst-run-3d/
  public/world/downtown.json  # pinned derived geographic snapshot
  scripts/export_world.py    # previous downtown fixture exporter
  scripts/export_town.py     # hash-verified regional source and survey conversion
  scripts/tile_world.mjs     # reproducible static sector generation
  public/world/tiles/        # generated manifest and tile payloads (gitignored)
  src/world.ts               # schema, height interpolation, spatial index
  src/geometry.ts            # continuous per-cell terrain and per-sector LOD geometry
  src/tiles.ts               # partition, manifest, fetch and LOD selection
  src/streaming.ts           # budgeted asynchronous tile scheduler and eviction
  src/atmosphere.ts          # independent solar-time and climate model
  src/environment.ts         # sky, rain, fog, lights and animated uniforms
  src/ambient-audio.ts       # original opt-in Web Audio ambience
  src/regional-landmarks.ts  # original regional landmark meshes
  src/architecture.ts       # source-aware building designs and entrance planning
  src/mobility.ts            # source-road index, local activity and driving dynamics
  src/actors.ts              # original instanced vehicle and pedestrian models
  src/collision.ts           # streamed pedestrian collision and safe landing
  src/railway.ts             # source-centreline crossing plans and decks
  src/place-labels.ts        # original named-building label atlas
  src/guide.ts               # source-anchored field guide and discovery rules
  src/regional-studies.ts    # road-linked regional study planning and framing
  src/guide-ui.ts            # guide, visits, waypoint state and controls
  src/presentation.ts        # depth-aware cinematic and retro presentation
  src/landscape.ts          # seamless multi-scale landscape colour
  src/streetscape.ts        # bounded procedural streetscape and sign atlas
  src/heritage.ts            # eight individually composed landmark profiles
  src/landmark-roofs.ts      # continuous footprint-derived roof surfaces and anchor checks
  src/streetcraft.ts         # bounded close-range everyday facade relief
  scripts/export_landmarks.mjs # portable standalone GLB exports
  src/materials.ts           # original repeatable surface textures and PBR materials
  src/camera-rig.ts          # camera targets, smoothing, independent photo framing
  src/shoreline.ts           # original water-edge vegetation (near/mid only)
  src/main.ts                # renderer, lighting, controls, minimap, HUD
  src/style.css              # explorer interface
  tests/world.test.mjs       # source/data and actual finite geometry tests
  tests/streaming.test.mjs   # partition, LOD, async scheduling, recovery, geometry budget
  tests/craft.test.mjs       # source identity, roof, relief, LOD and GLB validation
  tests/immersion.test.mjs   # camera, weather grip, audio, junctions and water edges
  tests/mobility.test.mjs    # lane alignment, activity budgets, driving and mesh capacity
  tests/townscape.test.mjs  # roof envelopes, commercial/industrial details, study views and photo framing
  tests/districts.test.mjs   # character field, trails and original frontage details
  tests/exploration.test.mjs # collisions, guide, rail and labels
  tests/presentation.test.mjs # visual mode, pixel budget, safe loading approaches
  tests/visual.test.mjs      # source classification and visual safety invariants
  tests/town.test.mjs        # coverage, seams and regional streaming invariants
  tests/atmosphere.test.mjs  # solar, weather, particle and lamp-pool invariants
```

### Rebuild the geographic snapshot

The regional exporter reads the seven byte-verified data files from Amherst Run commit
[`34720da800c454ff1cad3612447b27c8c79a8eac`](https://github.com/jeremylegere-wq/amherst-run/tree/34720da800c454ff1cad3612447b27c8c79a8eac).
The first build fetches and caches them, subsequent builds use the verified local cache. Use `AMHERST_SOURCE_DIR=/path/to/amherst-run/data npm run build` to supply the exact pinned files offline. No changes on upstream repositories are required. The original downtown fixture is retained unchanged for comparison; the regional build does not rewrite it. The browser uses static generated sector data and does not require a live GIS or API service.

## Development roadmap

1. **M1: Downtown rendering foundation** — implemented v0.1.0. Real-world map alignment, geographic data conversion, exploration and movement.
2. **M2: Architectural and material fidelity** — first pass implemented v0.2.0. Six original procedural heritage profiles guided by public heritage records, physically based texture channels, trim/arches, improved trees, and landmark navigation. Later refine these with close-range reference photos and hand-authored GLB meshes; these are not exact architectural models.
3. **M3: Streaming** — implemented first pass v0.3.0. 192 m building/tree sectors, asynchronously fetched payloads, three LOD tiers, per-sector batches, hysteresis, retries, eviction and bounded workload. Terrain and roads remain an uninterrupted base for this district. See [STREAMING.md](STREAMING.md) for architecture, metrics and remaining town-scale work.
4. **M4: Atmospheric world** — first pass implemented v0.4.0. Independent simulated solar time and weather controls, sky/clouds/rain/wind, wet materials, night lighting, water normal animation and optional ambient synthesis. Still to do: real scene reflections, more physically accurate ambient occlusion, richer soundscapes and volumetric weather.
5. **M5: Town scale** — implemented v0.5.0. Full survey-covered Amherst and surrounding landscape, streamed terrain/roads/rail/water, woodland tint, 17 turbines and regional navigation. See [TOWN_EXPANSION.md](TOWN_EXPANSION.md). Preserved in Milestone 06.
6. **M6: Visual fidelity** — first pass implemented v0.6.0. Source-aware building profiles, inferred architectural detailing and front approaches, reading actual street names, streetscape props, improved landscape/vegetation and distinct residential and industrial travel views. See [VISUAL_FIDELITY.md](VISUAL_FIDELITY.md). v0.6.1 adds selectable depth-aware cinematic styling, ordered-dither retro rendering and inferred loading approaches. See [PRESENTATION.md](PRESENTATION.md).
7. **M7: Deeper place fidelity and interaction** — first pass implemented v0.7.0. Named-place guide, visit tracking, waypoints, source-name plaques, safer pedestrian movement, rail crossing details and additional named travel options. See [EXPLORATION.md](EXPLORATION.md).
8. **M8: Living town** — first pass implemented v0.8.0. Bounded local traffic and walkers, original low-poly models, simple free driving and walk/driving transitions. See [LIVING_AMHERST.md](LIVING_AMHERST.md).
9. **M9: Deeper town simulation and polish** — implemented v0.9.0. Validated short road-end junction curves, three driving cameras, terrain-aware vehicle attitude and grip, original spatial audio, standalone photo framing and shoreline vegetation. See [IMMERSION.md](IMMERSION.md).
10. **M10: Landmark craftsmanship and wider visual fidelity** — implemented v0.10.0. Eight individually authored landmark assemblies, continuous interpreted roofs over complex footprints, close-up façade relief, and editable GLB asset export. See [ARCHITECTURAL_CRAFT.md](ARCHITECTURAL_CRAFT.md).
11. **M11: Streetscape and landscape refinement** — implemented v0.11.0. Five landscaped parks, inferred walkways and furniture, source-linked marked crosswalks and roadside devices, verge planting and refined tree branches. See [PUBLIC_SPACES.md](PUBLIC_SPACES.md).
12. **M12: Exploration polish and performance** — implemented v0.12.0. Distinct facade finishes, new window patterns, textured foliage, path-based park visitors, three rendering quality presets, reduced intermediate-tier geometry and bounded decoded sector reuse. See [POLISH_AND_PERFORMANCE.md](POLISH_AND_PERFORMANCE.md).
13. **M13: District character and exploration depth** — implemented v0.13.0. Seven inferred character types, seamless terrain material tints, six discoverable district trail stops, map overlay, original frontage details and guide filtering. See [DISTRICT_CHARACTER.md](DISTRICT_CHARACTER.md).
14. **M14: Townscape coherence** — implemented v0.14.0. 241 compact interpreted residential roofs, three roof material families, storefront awnings and glazing, industrial multi-bay fronts, three architecture studies, and elevated photo framing. See [TOWNSCAPE_VISUAL_FIDELITY.md](TOWNSCAPE_VISUAL_FIDELITY.md).
15. **M15: Street-scale atmosphere** — restored as part of v0.16.0. Asphalt grain, lane tint, illustrative wear, pavement joints and curbs, rural verge dressing and a fixed-view rendering benchmark. See [STREET_ATMOSPHERE.md](STREET_ATMOSPHERE.md).
16. **M16: Connected exploration** — implemented v0.16.0. Source-road graph, route overlays, ground arrows, three curated journeys, off-route replanning and roadside arrival. See [CONNECTED_EXPLORATION.md](CONNECTED_EXPLORATION.md).
17. **M17: Environmental detail and ambience** — implemented v0.17.0. Four inferred tree forms, tapered branching, original foliage and bark textures, bounded understory, richer daylight and view-local adaptive shadows. See [ENVIRONMENT_DETAIL.md](ENVIRONMENT_DETAIL.md).
18. **M18: Local identity and ambient life** — implemented v0.18.0. District/time/weather schedules, four vehicle forms and pedestrian roles, bounded mapped-lot parking, local activity status and a parking study. See [LOCAL_LIFE.md](LOCAL_LIFE.md).
19. **M19: World presentation and local material craft** — implemented v0.19.0. Six storefront styles, original shared display and sign atlases, residential glazing and subtle wall-base/weathering gradients. See [LOCAL_MATERIAL_CRAFT.md](LOCAL_MATERIAL_CRAFT.md).
20. **M20: Geographic continuity and detailed infrastructure** — implemented v0.20.0. Source-stationed sleepers, ballast, rail crossing approaches and bridge-tag-driven guardrails; new infrastructure viewpoint. See [INFRASTRUCTURE.md](INFRASTRUCTURE.md).
21. **M21: Expanded exploration and regional stories** — implemented v0.21.0. Six source-linked regional studies with notes, five illustrative field boards, regional map markers and three additional connected journeys. See [REGIONAL_EXPLORATION.md](REGIONAL_EXPLORATION.md).
22. **M22: High Fidelity rendering** — implemented v0.22.0. Original foliage layers, grass detail, richer sky, filmscape shading, high-resolution materials and Ultra quality. See [HIGH_FIDELITY.md](HIGH_FIDELITY.md).
23. **M23: Architectural realism and cinematic scene composition** — refined facade materials, more convincing street-level architectural details and landmark modeling; continue improving realistic visuals and scene lighting.
24. **Optional historical editions** — add separate dated layers using reliable local archives; never represent inferred historical geometry as measured.

### Known limitations

High Fidelity is an original real-time raster-rendered reconstruction, not photogrammetry or a ray-traced simulation. Sky-aware water/glazing highlights and contact shading are approximations; trees, grass and layered materials are artistic procedural interpretations. Ultra requires a capable graphics device; physical hardware frame rates have not been benchmarked.

Regional studies are generated roadside outlooks in the digital world, not verified public access points, historical interpretations, actual signage or current facility information. The source-derived road graph is for simulation only. The inferred woodland district is not a botanical or legal land-use survey.

Rail profiles, sleepers, bridge edging and guardrails are original illustrative geometry, not verified equipment, track gauge, deck elevations, structural spans or operational signalling. The bridge road surfaces still follow the sampled terrain; guardrails are visual only. Railway traffic is not simulated.

A pre-alpha rather than a photorealistic recreation: the eight individually composed landmark models are still inferred geometry, not photogrammetry or measured elevations. Window counts, architectural proportions, facade orientation (estimated from nearby roads), roof caps, lighting, tower and monument shapes, and park furnishing are approximations. The source footprint and terrain are unchanged; inferred roof and tower geometry can extend above the LiDAR-derived massing. Ordinary buildings are still generalized. Some custom buildings, original game edits (including road grading, custom-building additions and detailed landmarks), complex roof shapes, bridges, detailed land-use textures, and full zoning rules have not yet been integrated. No on-foot interiors or real baked global illumination yet. Storefront signs are generic descriptions or source-category cues, not actual business names or current occupancy; window artwork is an exterior illusion, not a modelled interior. Parking arrangements, occupancy, simulated schedules and pedestrian roles are illustrative, not surveyed stall markings, business hours or live traffic. Driving and ambient traffic are illustrative, not complete vehicle physics, network-wide routing, regulated junction behaviour, actual speed limits or real-time traffic. Photo movement is bounded around the exploration camera; it does not provide a world editor or a drone flight simulator. Shoreline tufts are inferred from water edges, not surveyed vegetation. Postprocessing is an original stylisation and approximate depth-based contact shading rather than ray tracing or physically complete ambient occlusion. Time and weather are illustrative simulation, not real observations: no actual calendar date, moon phase, current weather or per-building occupancy. Water uses animated normal maps and environment highlights rather than scene reflections. Rain is a local visual effect and no hydrologic accumulation occurs. Ambient sounds are synthesised, not field recordings. LOD transitions replace sectors atomically but are not cross-faded, and distant facade and greenery detail is intentionally simplified. Terrain mesh and road data now stream by geographic cell; physical hardware performance remains to be measured. Real-world building heights and terrain are reused rather than hand-authored. Shadows are local; desktop performance and controller support need hardware testing.

## GitHub repository and deployment

This project is maintained separately from the original Amherst Run game at
[Amherst-Run-3D](https://github.com/jeremylegere-wq/Amherst-Run-3D).

```sh
git clone https://github.com/jeremylegere-wq/Amherst-Run-3D.git
cd Amherst-Run-3D
npm ci
npm run dev
```

The build/test workflow validates every push. For GitHub Pages, enable **Settings → Pages → Source → GitHub Actions** and run the manually triggered **Deploy Amherst Run 3D** workflow when you're ready to publish. The production site is a static build; no map API keys or runtime backend are required.

## Credits and licences

Geodata from the Amherst Run project (pinned commit above), itself derived from:
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) — Open Database Licence (ODbL), preserved in derived geographic data.
- Nova Scotia Road Network, Open Government Licence – Nova Scotia.
- NRCan HRDEM LiDAR, NS-NSDNR_2020 (DTM, DSM/roof and tree heights), Open Government Licence – Canada.
- Elevation elsewhere in upstream: Terrain Tiles / Mapzen, NRCan CDEM and SRTM.

See DATA_CREDITS.md for the attribution and source links, and HERITAGE_REFERENCES.md for the qualitative architectural references and modeling limitations. Upstream project's MIT notice is retained in UPSTREAM_LICENSE.txt. No Tokyo Platform code, models, art, audio or textures are copied. New project source is provided under the repository's MIT licence; the geographic data and third-party dependencies retain their respective licences.

