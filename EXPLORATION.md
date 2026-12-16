# Milestone 07 — Place recognition and interaction

The original geographic snapshot and pinned regional survey stay unchanged. This milestone adds place-based exploration, pedestrian collision and selected street/rail details to the existing streamed world, in all three presentation modes.

## Field guide

- Open the guide using **J** or its minimap button. Browse 18 places selected from inherited named buildings, parks, the memorial and one road–rail intersection.
- In street view, within 85 metres of a place's anchor, **E** or the nearby button opens its entry and records a visit. An entry selected manually can also be recorded when within range. Remote browsing does not count as a visit. Visits persist locally when storage is available.
- Set a waypoint from any entry: the minimap draws a dashed direction line and a marker, and a small HUD shows the remaining straight-line distance and cardinal bearing. This is not turn-by-turn routing; there is no automatic navigation or guarantee of a walkable route.
- Heritage descriptions describe the existing models, using reference links already documented in HERITAGE_REFERENCES.md. Other named places refer to the pinned geographic snapshot, not current occupancy, opening hours or surveyed architecture.
- Travel menu includes Dayle's Dept. Store, Four Fathers Memorial Library, County Museum, Amherst Stadium and an illustrative view toward the Victoria Street West railway intersection. Actual player movement is still free-form.

## Collision and pedestrian environment

The player capsule is approximated by a 0.30 m radius circle in the terrain plane. Inline substeps of at most 0.16 m prevent thin obstacles from being skipped at ordinary walking speeds; axis sliding allows movement around obstacles. The permanent building index and bounds are still checked. Off-road mapped water is excluded, while the mapped carriageway takes priority so the current flat terrain/road representation does not block all road crossings.

Geometry supplies simple obstacle shapes at actual rendered anchors: circular tree trunks, utility and sign posts, streetlights; rotated rectangles for Victoria Square benches and the cenotaph. Stream attachments register obstacles in 8 m spatial bins and remove each owner's entries on eviction or LOD replacement. Far-only trees remain decorative. If a landing or LOD change puts a walker inside an obstacle, nearby safe ground is searched, with the existing Victoria Square reset as fallback. Aerial navigation bypasses pedestrian collision.

Central sidewalk segments are raised slightly above the approximated carriageway, with a small near-detail curb lip. The existing inferred road width is used, with clearance checks to omit segments intersecting other carriageways/buildings. This is not a surveyed sidewalk network, traffic simulation, or grade-separated bridge model.

## Rail and local identity

The railway planner spatially bins source track segments, intersects them with named road centrelines, rejects near-parallel and bridge-tagged roads, and de-duplicates intersections within 2.5 m. It selects 11 geometrically eligible intersections in this data snapshot (including pairs of tracks). Original road and rail coordinates do not change. In near and mid cells, short skew-aware deck strips, rail heads and dark grooves are added above the road plane. Central pedestrian strips and illustrative road markings avoid the inferred rail bed. Crossing status, gates, signals, schedules, and grade are not verified; no operating trains, signal policy or traffic controls are simulated.

Near sectors generate a small neutral type atlas based on inherited names of selected shops and civic buildings (30 qualifying building placements in the pinned snapshot). Plaques are original map labels, not logos or replicas of authentic signs. The source-name architectural basis is distinct from explicit source tags and geometric inference: selected untyped buildings with clearly descriptive names receive commercial or civic styles. Individual facade layouts, materials and businesses remain approximate.

## Tests and limitations

Run `npm test` and `npm run build`. New tests cover spatial ownership and eviction, deterministic clipping and sliding, safe landing, guide anchors/proximity and persistence validation, actual centreline intersection/bridge filtering, finite crossing/label geometry, and colliders attached to real generated meshes. The desktop browser smoke checks guide controls, waypoint, named travel choices, recorded visits and local storage. Screenshot previews are captured in the actual viewer, not concept art.

This pass does not model interiors, cars, traffic, pedestrians, operating trains, actual shop signage, surveyed bridge clearances, or exact architectural elevations. Source zoning and wetland surveys remain a future data integration; no new parcel or land-use boundaries are invented. Collision is planar, not a full rigid-body physics simulation, and does not include every architectural detail (e.g. porch overhangs or individual rail components). Performance on physical graphics hardware is still unmeasured.
