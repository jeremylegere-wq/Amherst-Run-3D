# M3 — World streaming and level of detail

## Data flow

`public/world/downtown.json` remains the canonical, pinned geographic snapshot. `npm run tiles` deterministically derives:

- `public/world/tiles/manifest.json`: versioned overview (continuous elevation, roads, parks, rail lines, collision footprints and landmark metadata), sector extents and counts.
- 48 non-empty `tX-Z.json` sector payloads, each assigned to a 192 m grid cell by its anchor. Buildings remain intact and belong to exactly one sector; sector bounds are expanded to include feature overhangs. Accepted LiDAR trees are assigned by their coordinates. The existing building/road clearance filters are applied once at generation.
- Generated artifacts are intentionally gitignored and rebuilt automatically for both Vite development and production builds. Static HTTP requests work with GitHub Pages and relative paths; no runtime map service is required.

For the current compact district the overview is about 248 KB and all tile payloads total about 322 KB uncompressed. Because collision outlines are also retained in the overview, fetching every sector actually transfers more data than the canonical JSON. This milestone improves geometry working set and progressive loading, not total data transfer for this small map.

Geographic snapshot: 1,008 building records, 960 LiDAR-matched, 2,367 candidate trees and 1,654 accepted trees. The compact overview retains all building footprints for minimap/collision even when their GPU geometry isn't resident. No changes are made to the source repository or canonical snapshot.

## Rendering policy

| Tier | Entry (distance to sector extent) | Geometry |
| --- | --- | --- |
| Near | ≤150 m | Existing heritage meshes and facade relief, individual windows, trim, detailed tree crowns and trunks, building and tree shadows. |
| Mid | ≤365 m | Same mapped building shells and roof shapes, reduced window density, simplified crowns and trunks, no object shadow casting. |
| Far | Beyond mid | Same building footprints, roof masses and heritage roof silhouettes, one low-poly canopy per accepted tree, no façade-window instances or object shadow casting. |

Distance includes camera altitude in aerial mode. Near detail remains until 200 m; mid until 430 m. Street sectors are loaded within 800 m and evicted beyond 900 m; street fog ends at or before 780 m to mask distant loading. Aerial mode has a 1,550 m horizontal extent (enough for the current district). These are tuned starting values, not hardware-specific optimisations.

The scheduler advances on animation frames. At most four tile requests can be in flight and two groups built per frame. Near work is prioritised. Previous LOD groups remain attached until a replacement is complete, then are detached and their geometries and local materials disposed. Shared texture materials remain alive. When a sector leaves range, requests are cancelled, late responses ignored and downloaded payload/mesh references evicted. Transient request or build errors retry with capped backoff. The HUD exposes sector readiness and individual LOD counts in a tooltip, and the canvas exposes numeric diagnostics for smoke tests.

Random building and tree colours and crown parameters are seeded by the feature's position rather than the iteration order, preventing colour changes during LOD switches. Some generated colours outside the landmark profiles differ slightly from v0.2.

## Reproducible geometry budget

The automated test constructs the actual Three.js meshes in Node, sums generated triangle counts (including repeated instance triangles) and compares them against the same renderer with every sector at near detail. Counts include the static base; they are **not** FPS, GPU time, network throughput or a measurement of on-screen/frustum-culled triangles.

| Scenario | Near / mid / far sectors | Generated triangles | Reduction vs all-near |
| --- | ---: | ---: | ---: |
| Full district, all near | 48 / 0 / 0 | 1,935,662 | — |
| Victoria Square street view | 8 / 13 / 27 | 1,009,358 | 47.9% |
| Victoria Square, 750 m aerial | 0 / 0 / 48 | 250,426 | 87.1% |

Representative busy sector: 38,460 triangles near, 19,820 mid, 1,664 far. The tests enforce meaningful reductions, intact geometry, stable whole-footprint assignment, exact tree acceptance counts, asynchronous request limits, atomic LOD replacement, eviction, late-response protection and retry.

## Browser smoke test

A software-rendered Chromium test exercised the production bundle, fetched the real static sector payloads, waited for the scheduler, jumped to the courthouse and station, verified eviction, switched to aerial view, scrolled to 750 m, moved, changed weather, opened the credits and reset to Victoria Square. It completed with zero uncaught page or console errors. At the start the canvas reported 8 near / 13 mid / 27 far sectors; the station jump evicted one out-of-range sector; the 750 m overview loaded all 48 far sectors. This verifies functioning streaming and controls, not real-hardware FPS.

![Actual high aerial view of v0.3.0 with 48 far-detail sectors loaded](docs/streaming-aerial.jpg)

Aerial fog distance now scales with camera altitude and the camera looks further down as it rises, keeping the district visible. The mapped district edge is still finite.

## Scope and remaining work

This is a genuine first-pass **building and vegetation streaming renderer**, not a completed full-town streaming engine. Terrain, streets, parks, collision outlines and minimap remain a continuous resident overview. Avoiding road/terrain splitting here prevents new seams; it does not fix all pre-existing road grading or surface overlaps. Higher terrain/road density requires tiled heightfield meshes with shared edges, road segment ownership/caps, a spatially indexed manifest and local collision tile queries. Replace JSON with compressed binary/GLB for much bigger datasets, offload mesh construction to workers, implement screen-space error/crossfade and profile real GPU/frame time on representative hardware. Distant details can visibly pop between tiers; heritage details remain intact at near range. The source-map district extent is unchanged.
