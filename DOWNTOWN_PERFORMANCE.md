# M31 — Downtown detail and rendering performance (v0.31.0)

This milestone targets dense streets, particularly Havelock Street, where the previous high-quality mobile view submitted between one and two million triangles. The inherited map, DEM, roads, footprints, tree anchors, building heights, controller support, exploration and save-data identity are retained. No additional Street View imagery, surveyed architectural data, or protected game assets were imported.

## Rendering changes

- **Shared façade atlas:** twelve original window designs (24 day/night cells) fill the unused cells of the existing 8 × 8 atlas. The matching reflectivity mask confines reflections to glazing. Commercial, civic and generic upper-storey windows share atlas planes rather than separate boxes for every glass pane, trim and inset. Nearby street-facing sills and selected lintels remain physical geometry; side and rear detail is represented in the texture. Night variants use the existing lit atlas mechanism. The original window placement is consistent across near and mid tiers. These are original interpretations of period building details rather than accurate surveys of individual properties; recesses are painted against continuous walls, not true cut-through windows.
- **Road and rail facet clipping:** mobile clips an entire convex road/rail ribbon or end cap to the underlying elevation facets, instead of subdividing strips before the same clipping step. Road bands, source terrain planes, offsets, markings, shoulders and original road footprint are preserved. Macro pavement tint is evaluated at the new vertex positions, so its interpolation differs slightly. The desktop retains its previous road tessellation.
- **Spatial instance partition:** in dense tiles (35+ buildings), at most two large eligible instance batches are partitioned into at most nine spatial cells each. The new mesh bounds permit independent camera and shadow-map culling without changing instance transforms, colors or material reuse. Up to 16 additional potential mesh submissions per dense tile are possible; the benefit is view-dependent.
- **Shadow-aware mobile visibility:** Balanced/Economy can reject off-camera tiles and conservatively occluded candidates. High/Ultra now reject geometry outside both the camera and shadow view, retaining the off-camera casters needed by sunlight. Nearby wall selection uses segment distance; conservative bounds accommodate edge cases. Occluded shadows still retain their casters when required. Diagnostics expose the count of shadow-retained tiles.

## Geometry budget

Generated mesh figures below sum the scene mesh triangles (including instances) and mesh submissions for each tile/LOD, before spatial partitioning and runtime camera/shadow culling. Same source data and material categorization are used for M30 and M31.

| Tile | Tier | M30 triangles | M31 triangles | M30 mesh batches | M31 mesh batches |
|---|---|---:|---:|---:|---:|
| Havelock t13-17 (102 buildings, 160 trees) | Near | 363,327 | 203,539 | 57 | 55 |
| Havelock t13-17 | Mid | 99,563 | 84,751 | 48 | 46 |
| Havelock t13-17 | Far | 30,945 | 18,067 | 20 | 20 |
| Adjacent t12-17 | Near | 233,190 | 141,322 | 54 | 52 |
| Adjacent t12-17 | Mid | 67,967 | 52,569 | 45 | 43 |
| Adjacent t12-17 | Far | 30,108 | 17,052 | 19 | 19 |
| Woodland t6-22 | Near | 29,243 | 28,949 | 18 | 18 |
| Woodland t6-22 | Mid | 11,504 | 11,304 | 15 | 15 |
| Woodland t6-22 | Far | 2,948 | 2,748 | 4 | 4 |

Havelock near geometry decreases 44.0%, mid 14.9%, and far 41.6%. Its mid asphalt triangles decrease from 12,052 to 3,062; far asphalt from 9,210 to 2,154. Road and rail geometry is still terrain-conforming. Geometry figures are not hardware frame-time measurements.

## Matched production WebGL views

Both milestones were measured in the same mobile High profile at 1100 × 700 internal rendering resolution, identical viewpoint and simulated 14:30 lighting, motion activity disabled, world loading settled. Renderer diagnostics count actual rendered triangles and draw calls, not the whole loaded world.

| Scene | Metric | M30 | M31 | Reduction |
|---|---|---:|---:|---:|
| Havelock Street | Triangles | 1,338,007 | 414,381 | 69.0% |
| Havelock Street | Draw calls | 289 | 206 | 28.7% |
| Spring Street | Triangles | 284,217 | 185,754 | 34.6% |
| Spring Street | Draw calls | 126 | 113 | 10.3% |

Havelock High retained one tile for shadows and rejected seven tiles on frustum visibility; Spring retained two and rejected five. A supplementary Havelock Balanced pass at 812 × 516 internal resolution submitted 413,241 triangles and 205 draws, rejected eight tiles on frustum visibility and one through conservative occlusion. All capture diagnostics reported zero world-loading errors, zero pending tiles and no browser page errors. The draw-call result is favorable at these viewpoints; it does not guarantee lower draw calls everywhere.

### Actual engine captures

- [Havelock M30](docs/m30-brick.jpg) and [Havelock M31 High](docs/m31-havelock.jpg)
- [Havelock M31 detail, photo mode](docs/m31-havelock-detail.jpg)
- [Havelock M31 Balanced](docs/m31-havelock-balanced.jpg) and [Havelock M31 dusk, Balanced](docs/m31-havelock-dusk.jpg)
- [Spring M30](docs/m30-spring.jpg) and [Spring M31 High](docs/m31-spring.jpg)

## Verification

- Production build succeeds; all 164 Node tests pass.
- New tests cover terrain-facet clipping area/elevation conservation, commercial atlas cell bounds and LOD compatibility, partition transform/color preservation, off-camera shadow caster retention and a real dense-tile fixture geometry budget.
- Android controller APK version 0.31.0 (310), Android 8+ / target SDK 34, signed with the same development certificate as M30 for an in-place upgrade. APK signature verified; SHA-256 is provided beside the artifact.
- No physical Android phone, GPU frame-time profiling or hardware gamepad testing was available. Renderer geometry and submission savings are evidence of reduced workload, **not a measured FPS gain**. The existing native Bluetooth/USB controller pipeline was preserved without a new device compatibility claim.
