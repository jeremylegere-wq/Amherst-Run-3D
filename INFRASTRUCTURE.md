# Geographic continuity and detailed infrastructure — M20

## Data-led scope

The existing Amherst snapshot and its road, railway, bridge tags, terrain and sector boundaries are unchanged. The overview contains 19 railway polylines and 30 bridge-tagged road segments. The 11 inferred road/rail intersections still come from the existing crossing planner. No new roads, railways, artificial crossing locations, surveyed deck elevations or outside assets were imported.

## Railway corridor

- Source-relative chainage places timber sleeper centres at 0.72 m intervals along each original railway polyline. The phase does not restart at a tile boundary or at a vertex within the original polyline. Separate source records have independently phased stations; near-coincident centres at source switches/ends are deduplicated.
- Road clearance is evaluated against the whole mapped road network at the sleeper centre and outer footprint corners. Ties are suppressed at carriageways, including unnamed lanes; the existing crossing deck occupies eligible level crossings instead.
- Wider, layered gravel shoulder bands and two narrow rail-base profiles form an original terrain-following track bed. At the crossing deck, tapered rail-head strips smoothly connect the previous ordinary rail to the raised crossing detail.
- 20,653 accepted sleeper centres are available across the snapshot. Ties use deterministic wood-tone variation with a batched geometry per loaded sector, not a scene object per tie.

## Bridge detailing

- Every bridge-tagged road polyline is divided into short continuous edge sections, up to 2.5 m each. The 30 tagged source records produce 712 sections; these are **not** 712 individual real bridges.
- The edge plinths, posts and two-level guardrails are constructed immediately beyond the existing road surface. A short road approach viewpoint is selected from a named tagged segment with a valid road anchor (Highway 2 in this snapshot).
- The road/player/collision elevation model is unchanged. There is no inferred suspended deck, structure beneath a span, working rail signalling or rail traffic. The texture, width and placement of the new infrastructure details are illustrative rather than survey-grade. Bridge guardrails are visual only.

## Terrain continuity

Road carriageways, shoulder ribbons, rail beds, lines and other transport strips are clipped along the DEM's triangular facets before vertices are lifted to their established surface offset. This avoids terrain cutting through the rendered road at abrupt grades while maintaining the original geospatial height and footprint. The existing pavement tint and wear remain, with wear using the same terrain-relative surface. This correction also applies to rural roads beyond the bridge study.

## Streaming

The infrastructure plan is cached per overview and indexed in 64 m bins. Its centres belong to exactly one half-open sector, including at boundaries. Short bridge sections may extend slightly beyond their owner's cell so the adjacent geometry meets without duplicated sections. Near sectors have full sleeper density, detailed bridge posts and double rail; mid uses the same alternating sleeper stations and simplified guards; far keeps the edge plinth, existing track lines and ballast but skips sleepers and fine bridge furniture. Tile disposal releases the batched geometry and its local materials.

## Validation

Seven new automated tests cover source-chainage seam continuity, nested LOD stations, no road-conflicting/duplicated ties, bridge-only span ownership, snapshot-wide counts and ownership, finite/disposable geometry, crossing transition meshes a source-linked traversable bridge study, and terrain-facet clipping on synthetic sharp grades. Existing navigation and geometry tests also run unchanged. All 109 tests and TypeScript typechecking passed against the generated snapshot; Vite production compilation passed. Headless Chromium with software WebGL loaded both study locations, exported the photo-mode captures below, and verified route creation to the County Museum and route clearing without browser errors. A visual inspection caught steep terrain showing through existing road ribbons; the final captures verify the terrain-facet correction. Physical hardware performance is not yet benchmarked (Vite retains its existing bundle-size warning).

## Inspect

In Travel, select Railway · Victoria St W or Infrastructure · Highway 2 bridge. Photo mode allows independent framing and elevation. These studies show the original interpretation of available geography rather than a surveyed transport reconstruction.

![Victoria Street West railway crossing](docs/m20-rail.jpg)

![Highway 2 bridge approach](docs/m20-bridge.jpg)
