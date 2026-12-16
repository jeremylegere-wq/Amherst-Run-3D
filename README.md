# Amherst Run 3D

**Milestone 04 — Atmospheric Amherst (v0.4.0)**

An independent, immersive, GPU-rendered exploration project based on Amherst, Nova Scotia. It uses the real geospatial work in [Amherst Run](https://github.com/jeremylegere-wq/amherst-run) but does not modify the original Python or native C++ game. The aim is to grow toward a detailed, atmospheric, full-town digital recreation, with original architecture/materials rather than copying another experience's assets.

## Current development preview

Actual WebGL captures from the heritage district (v0.2.0, not concept art).

![Courthouse street-level view](docs/courthouse-preview.jpg)

![Aerial view of the real downtown street grid](docs/aerial-preview.jpg)

## Start locally

### Prebuilt release (no Node install required to play)

If you downloaded the release archive containing `dist/`, serve it with Python and open http://127.0.0.1:8000:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Use a current desktop browser with WebGL 2 support. Do not open `dist/index.html` directly from the file system.

### Development

Node.js 24 recommended (used in CI); Node 22.13+ with native TypeScript stripping.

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
```

## Controls

- Click **Start exploring** (or the 3D scene) to capture the mouse; Escape releases it.
- WASD / up-down arrows: move; mouse or left-right arrows: look; Shift: faster movement.
- **V** or **Aerial view**: survey the district, WASD to pan, drag to rotate and scroll to change height.
- **R** or **Reset**: return to Victoria Square.
- **Visit landmark**: jump to an unobstructed street-level view of any of six heritage buildings.
- **Atmosphere**: set simulated local solar time with a slider or Dawn / Noon / Sunset / Night shortcuts; independently choose Clear, Overcast, Maritime fog or Rain. Enable **Advance time** for an accelerated 24-hour cycle (four real minutes at normal active frame timing), toggle visual motion, and opt into original ambient audio. Motion respects reduced-motion preferences; sound begins off.
- On touch devices, drag to look and use the movement pad. Desktop is the primary target for this milestone.
- The map shows your orientation and approximate relative position. The sector counter indicates streamed readiness and detailed neighbourhood tiles. Data & credits explains sources and generation.

## What is implemented

The initial scene is a 1.3 × 1.3 km district (1.69 km²) centred near Victoria Square. It contains a real 12.5 m elevation grid, 107 clipped road polylines, 1,008 building footprints (960 matched to measurements), 2,367 thinned candidate LiDAR tree locations (1,654 accepted after building/road clearance filtering), park and parking polygons, rail lines, and simplified landmark features. Geometry is generated from the pinned data using metre-scale east/south coordinates. Terrain and road geometry is continuous; buildings and trees are fetched and built as geographic sectors.

- Three.js WebGL 2 renderer, perspective walk and aerial cameras.
- Real terrain elevations and building positions; procedural siding, brick, sandstone, shingle and surface textures.
- Terrain-conforming roads, approximate sidewalks, road markings, lamps, and trees.
- Directional shadow mapping, procedural albedo, roughness and height/bump maps, environment lighting, atmospheric fog and layered procedural clouds.
- Six individually styled heritage profiles: courthouse, Old Post Office, First Baptist Church, Dominion Building, railway station and Trinity-St. Stephen’s United Church. Arched openings, window mullions, detailed stone courses, clock dials, columns, roof shapes, turrets and cornices are modeled as original mesh relief.
- Victoria Square paths, benches and an interpretive cenotaph at the inherited memorial location. Paths and park furniture are illustrative, not surveyed.
- Irregular tree canopies and varied foliage placement, still anchored to the original LiDAR-derived candidate locations.
- Static viewpoints render on demand; active movement and changes in light or weather trigger new frames.
- Instance-batched façade windows, trims, doors, trees and props.
- Collision against building footprints, movement bounds and terrain-following camera.
- A deterministic, offline data exporter for regenerating an editable district from the original project.
- Versioned sector manifest and 48 independently fetched 192 m tiles, with three distance/altitude-based LOD tiers, request/build budgets, hysteresis, automatic retries and GPU resource disposal. Stable per-feature randomisation keeps building and foliage colours consistent when detail changes.
- Simulated latitude-aware solar path, variable sun/hemisphere/moon lighting, night stars, drifting procedural clouds, four independent weather conditions with eased transitions, animated near-sector foliage and rain, weather-reactive materials, night lamp/window emissive surfaces, four pooled local streetlights and optional synthesised wind/rain/daytime bird ambience. See [ATMOSPHERE.md](ATMOSPHERE.md).

## Architecture

```
amherst-run-3d/
  public/world/downtown.json  # pinned derived geographic snapshot
  scripts/export_world.py    # stdlib-only Python crop and conversion
  scripts/tile_world.mjs     # reproducible static sector generation
  public/world/tiles/        # generated manifest and tile payloads (gitignored)
  src/world.ts               # schema, height interpolation, spatial index
  src/geometry.ts            # continuous base and per-sector LOD geometry
  src/tiles.ts               # partition, manifest, fetch and LOD selection
  src/streaming.ts           # budgeted asynchronous tile scheduler and eviction
  src/atmosphere.ts          # independent solar-time and climate model
  src/environment.ts         # sky, rain, fog, lights and animated uniforms
  src/ambient-audio.ts       # original opt-in Web Audio ambience
  src/heritage.ts            # original heritage profiles, facade relief and landmark details
  src/materials.ts           # original repeatable surface textures and PBR materials
  src/main.ts                # renderer, lighting, controls, minimap, HUD
  src/style.css              # explorer interface
  tests/world.test.mjs       # source/data and actual finite geometry tests
  tests/streaming.test.mjs   # partition, LOD, async scheduling, recovery, geometry budget
  tests/atmosphere.test.mjs  # solar, weather, particle and lamp-pool invariants
```

### Rebuild the geographic snapshot

Obtain the original Amherst Run repository at commit
[`34720da800c454ff1cad3612447b27c8c79a8eac`](https://github.com/jeremylegere-wq/amherst-run/tree/34720da800c454ff1cad3612447b27c8c79a8eac).
No changes on the upstream repository are required.

```sh
python3 scripts/export_world.py --source /path/to/amherst-run/data
```

The exporter reads roads, footprints, LiDAR heights, map edits, parking and the compressed terrain/tree grids, crops and recentres geometry, and creates a standalone JSON snapshot. Shapes near the edges can extend past the clip rectangle; pedestrian movement is constrained to the declared bounds. The browser needs no live map service, GIS library, API key or external textures.

The source schema is the bridge between the existing Python geospatial pipeline and future GLB tools; it does **not** consume the native AMR1 file yet. Run npm run tiles after regenerating the snapshot. The loadable manifest and payloads are derived files, not new geographic measurements. The current renderer still keeps the district terrain, roads and compact collision overview resident; these must also be tiled at town scale.

## Development roadmap

1. **M1: Downtown rendering foundation** — implemented v0.1.0. Real-world map alignment, geographic data conversion, exploration and movement.
2. **M2: Architectural and material fidelity** — first pass implemented v0.2.0. Six original procedural heritage profiles guided by public heritage records, physically based texture channels, trim/arches, improved trees, and landmark navigation. Later refine these with close-range reference photos and hand-authored GLB meshes; these are not exact architectural models.
3. **M3: Streaming** — implemented first pass v0.3.0. 192 m building/tree sectors, asynchronously fetched payloads, three LOD tiers, per-sector batches, hysteresis, retries, eviction and bounded workload. Terrain and roads remain an uninterrupted base for this district. See [STREAMING.md](STREAMING.md) for architecture, metrics and remaining town-scale work.
4. **M4: Atmospheric world** — first pass implemented v0.4.0. Independent simulated solar time and weather controls, sky/clouds/rain/wind, wet materials, night lighting, water normal animation and optional ambient synthesis. Still to do: real scene reflections, refined ambient occlusion, richer soundscapes and volumetric weather.
5. **M5: Town scale** — expand to the full map and surrounding landscape, including marsh/rail corridors and distant turbines. Reintroduce driving, traffic and game systems only after the visual/spatial renderer is stable.
6. **M6: Optional historical editions** — add separate dated layers using reliable local archives; never represent inferred historical geometry as measured.

### Known limitations

A pre-alpha rather than a photorealistic recreation: the six landmark profiles are distinguishable but still inferred geometry, not photogrammetry or measured elevations. Window counts, architectural proportions, facade orientation (estimated from nearby roads), roof caps, lighting, tower and monument shapes, and park furnishing are approximations. The source footprint and terrain are unchanged; inferred roof and tower geometry can extend above the LiDAR-derived massing. Ordinary buildings are still generalized. Some custom buildings, original game edits (including road grading, custom-building additions and detailed landmarks), complex roof shapes, bridges, land cover, and full zoning rules have not yet been integrated. No on-foot interiors, driving mechanics, full-town streaming, filmic post-processing or real baked global illumination yet. Time and weather are illustrative simulation, not real observations: no actual calendar date, moon phase, current weather or per-building occupancy. Water uses animated normal maps and environment highlights rather than scene reflections. Rain is a local visual effect and no hydrologic accumulation occurs. Ambient sounds are synthesised, not field recordings. LOD transitions replace sectors atomically but are not cross-faded, and distant facade and greenery detail is intentionally simplified. Large terrain/road datasets will need a second streaming pass. Real-world building heights and terrain are reused rather than hand-authored. Shadows are local; desktop performance and controller support need hardware testing.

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
