# M28 — Residential streetscapes (v0.28.0)

This milestone extends M27's individually modeled residences into three connected source-road residential corridor studies. The pinned map, DEM, roads, buildings and LiDAR trees are unchanged.

## Travel destinations

Open **Travel** and choose **Residential block study · Spring St**, **Church St** or **Victoria St E**. The camera begins at a clear road-adjacent point facing along the street. The M27 **Maritime vernacular house study · Spring St** also shows the new yard detail.

| Corridor | Mapped residential footprints with yard plans |
|---|---:|
| Spring St | 17 |
| Church St | 16 |
| Victoria St E | 11 |
| **Total** | **44** |

The three corridors contain 35 pedestrian paths, 34 driveway approaches (15 asphalt, 10 concrete, 9 gravel), 41 planted beds, 24 lengths of picket fence, 15 hedge sections and 18 lawn panels. The total is 167 distinct yard features. Selected inferred siding elevations have a wider muted paint palette. Small original entrance lanterns respond to the existing day/night emissive material without allocating new dynamic point lights.

## Actual production renders

These are unretouched game screenshots from a mobile-profile Chromium WebGL session with software rendering, not concept art or physical-phone benchmarks. Activity and wind animation were disabled for consistent captures; daylight is simulated 14:30.

- [Spring Street, Mobile High](docs/m28-spring-mobile-high.jpg)
- [Church Street, Mobile High](docs/m28-church-mobile-high.jpg)
- [Victoria Street East, Mobile High](docs/m28-victoria-mobile-high.jpg)
- [Maritime house and new yard, Mobile Balanced](docs/m28-maritime-yard-balanced.jpg)
- [Queen Anne yard, Mobile High](docs/m28-queen-yard.jpg)
- [Second Empire yard, Mobile High](docs/m28-mansard-yard.jpg)
- [Maritime entry lantern at simulated 19:24 dusk, Mobile High](docs/m28-lantern-dusk.jpg)

## Placement and rendering

- The corridor planner selects real mapped footprints using source-road names, distance, footprint area and the existing house classification. The authored façade orientation and entrance opening drive the entry path. A projected road-edge approach gives the driveway its alignment.
- Three material families reuse existing, shared pavement textures. The original mulch map is generated procedurally (256 px on mobile). A driveway apron rises to pedestrian paving height and meets the shoulder; near curb sections are visually interrupted near the driveway mouth. No road centerline, width, survey elevation or navigation network is changed.
- Fence sections follow terrain slopes, with upright posts, rails and spaced pickets. Planting areas contain layered foliage, low edging and sparse colored flowers; hedges and lawn panels are deliberately restrained rather than claiming parcel lines. All near features have a deterministic mid-distance representation or are omitted when too small to see.
- Feature samples check survey terrain, neighboring building footprints, tree trunks, mapped parks/parking/water, rail clearance, mapped markers, road setback, cell boundaries, entry approach and existing yard features. Solid details avoid the signature and district visit positions. The planner reserves approaches before fence/bed placement and skips blocked sites.
- Each plan is assigned to the same cell as its source building, and is serialized once in the generated overview. A shared spatial placement index keeps generic street props out of the new yards. Garden areas and fences are streamed colliders; pathways, driveway surfaces and mown lawns are not colliders. Camera-local procedural grass excludes landscaped surfaces.
- Yard surfaces are batched by shared material; fences/edging, foliage and flowers use three instanced batches. The mobile profile does not add per-yard shadow casting. Mid LOD simplifies geometry; far LOD emits no yard meshes. The existing sector streaming, quantization, spatial culling and tree-impostor systems remain in place.

## Performance and verification

- 150 automated tests pass, including five new residential-block tests covering the pinned dataset, deterministic planning, clearances, obstacle separation, grass suppression, and mobile LOD budgets. Production TypeScript/Vite build succeeds.
- Six real sectors contain the new plots. The heaviest yard-only mobile sector, t16-17, produces 15,252 triangles / 9 draw calls near, 4,332 / 8 mid and 0 / 0 far. This is a 71.6% reduction from near to mid for this sector's **new yard geometry**, not a full-game FPS measurement.
- Full-scene screenshots at 1100 × 700 High reported 388,012–692,887 triangles and 161–220 draw calls across the three different viewpoints. The separate 812 × 516 Balanced Maritime house screenshot reported 241,096 triangles / 98 draw calls. All four loaded without sector or JavaScript errors; figures are scene totals including existing terrain, buildings and vegetation. Different locations and settings are not a controlled benchmark.
- Signed Android controller edition: versionCode 280, versionName 0.28.0, minimum API 26, target API 34. APK signature and alignment verified; same development certificate as M27.
- Native Bluetooth/USB controller interoperability is unchanged; existing automated controller tests pass. No physical Android device, controller, install/upgrade or FPS testing was available.

## Geographic accuracy

The mapped houses and streets are real anchors, but actual lot boundaries, driveway locations, planting, fences, exterior finishes and entrances are not part of the source snapshot. These are original, bounded visual interpretations and not verified property details, public access arrangements, or measured architecture. No Street View images, textures, or 3D geometry were used.

Next direction: improve the overall landscape silhouette and street-level atmospheric depth, including more natural vegetation forms, lighting and surface detail, then apply the richer streetscape vocabulary to additional neighbourhoods.
