# Milestone 05 — regional open world

## Source coverage

The previous M1–M4 downtown fixture remains byte-identical. It was generated from a reduced working extract; M5 instead imports the **complete pinned source files** from Amherst Run commit `34720da800c454ff1cad3612447b27c8c79a8eac`. All seven input blobs are verified against Git object hashes before conversion. The coordinate origin stays at Victoria Square (local offset from source coordinates: 394.6 m east, 835.8 m north).

| Regional dataset | Derived count |
| --- | ---: |
| Survey rectangle | 17.675 × 14.025 km (~247.89 km²) |
| Original DEM samples | 1,589,045 (1,415 × 1,123; 12.5 m pitch) |
| Building footprints | 6,591 |
| Road polylines, after edits / clipping | 1,653 |
| LiDAR tree candidates after 4 m central / 9 m outer thinning | 402,503 |
| Accepted trees after building / road clearance | 397,207 |
| Woodland polygons intersecting survey | 395 |
| Turbines | 17 |
| 400 m aligned streaming cells | 1,620 |

The supported rectangle follows the actual DEM grid rather than the larger, irregular source map extension bounds. Roads outside the elevation grid are clipped; geometry beyond the supported area isn't presented as real terrain. All source building footprints are within this rectangle. Height matching and supported centroid-based building and road edits are applied. No native game engine or third-party models are reused.

## Runtime

- The manifest is a compact regional overview; a **little-endian signed 16-bit elevation binary** and one-byte woodland raster are loaded once. Height is scaled by the original 0.1 m unit. Terrain uses the original grid triangulation, with the same interpolation in camera movement and geometry.
- Each cell receives a terrain mesh at DEM resolution, local parks/water/parking, road and rail sections, building footprints and LiDAR tree positions. Full building footprints stay together. Long roads are subdivided into contiguous sections, preserving total centreline length; descriptor bounds include feature overhang. Terrain boundary positions and sample-based normals agree exactly across cells.
- Empty countryside cells still have terrain. Cells are requested and released by horizontal distance and altitude-sensitive LOD, with the existing fixed request/build limits, cancellation, retries, resource disposal and hysteresis. The regional working set is not the entire map.
- A spatial road index accelerates tree clearance and street-name lookup. Buildings remain globally indexed for collision. The night light pool refreshes from loaded sector groups.
- The regional map toggles from a nearby 1.3 km window to the survey area and lets users click a point to move to aerial view. The travel menu retains six heritage street viewpoints and adds the western and eastern wind farms and Nova Scotia welcome-centre marker. Wind turbines use source hub heights, blade lengths, positions and phases, but original simplified procedural meshes; rotation respects the motion setting.
- Landcover woodland rings are rasterised at DEM sample locations with even–odd holes retained, tinting terrain rather than inventing land-use textures.

## Build and verify

Requires Node 22.13+ (24 recommended) and Python 3. `npm run dev`, `npm test` and `npm run build` prepare the regional data and regenerate sector JSON/binary files. First build downloads public upstream JSON at the pinned commit into ignored `.cache/amherst-source/`; future builds use verified cached files. For an offline build, copy the pinned repository's data directory locally and run:

```sh
AMHERST_SOURCE_DIR=/path/to/amherst-run/data npm run build
```

The exporter refuses mismatched source blobs. The deployment output is static and does not fetch upstream data at runtime. No API key is required. `npm test` verifies source coverage, every building/tree assignment, summed road and rail lengths, terrain seam equality, road-index equivalence and bounded regional working sets in addition to the prior downtown tests.

## Current boundaries

The goal is geographical fidelity, not a finished architectural replica. No detailed land-use/zoning material atlas, true marsh hydrology, photogrammetry, exact custom structures, traffic, road grading/bridge engineering, signage, or interiors yet. Water surfaces are terrain-conforming approximations; polygon triangulation and road markings can visibly simplify at boundaries. Trees are sampled/thinned rather than individually surveyed trunks. Distant geometry uses the existing simplified LOD. Geographic coverage is far larger than previous milestones, but performance still needs profiling on physical desktop GPUs and lower-end/mobile devices. The resident elevation/collision and map overview cost is bounded by the source survey; only renderable geometry is granularly streamed.
