# Milestone 06 — Visual fidelity, first pass (v0.6.0)

The first architectural and streetscape pass takes the existing regional streaming world beyond generic footprint extrusions. The aim is a distinctive, readable, original stylised maritime-town environment. All geometry and textures are procedural; no art or models from another game are used.

## Data-first building identity

`export_town.py` retains the upstream building/amenity tags and explicit material hints alongside its existing geometry and LiDAR-derived roof/height attributes. No new source files are needed and the pinned blob hashes, footprint positions, survey dimensions, road lengths and landmark positions remain unchanged. The unchanged downtown fixture still tests the original rendering path.

`architecture.ts` prioritises explicit source tags or landmark metadata. Generic `building=yes` footprints are classified conservatively from plan area, height and the roof shape; these are **inferences**, not new zoning or building-use records. The generated palette uses coordinate-derived seeds, independent of tile load order and LOD.

| Design category | Source tag / landmark | Geometric inference |
| --- | ---: | ---: |
| Residential | 715 | 2,258 |
| Outbuilding | 820 | 231 |
| Industrial | 20 | 0 |
| Commercial | 35 | 0 |
| Civic | 36 | 0 |
| Generic | 0 | 2,476 |

- Residential: coordinated siding/roof palettes, foundation bands, eaves, corners and fascia, true street-facing door placement, sills and divided panes, shutters, entries, occasional porch canopies and chimneys.
- Tagged outbuildings: sparse service/garage openings rather than full residential façades.
- Industrial: vertically oriented cladding, wide service bays and upper windows.
- Commercial: storefront-style glazing and modest awnings.
- Six bespoke heritage models remain independent of the generic façade system. Explicit source colours and masonry materials remain respected.
- Decoration avoids building footprints, terrain edges and mapped roads. Short inferred entrance paths stop at a road verge and are rejected if obstructed; plants are small foundation accents, **not** surveyed property boundaries or garden layouts.

The new residential and industrial travel choices pick source-tagged, road-adjacent buildings with clearance-tested viewpoints. As implemented with the pinned data, they lead to Lusby Street and Tupper Boulevard.

## Street and landscape passes

- Street-name signs display the real road labels on an original green sign atlas. Sign and utility-pole locations are illustrative rather than an inventory of actual infrastructure. Clearance checks avoid road surfaces, buildings and mapped water; wires only connect suitable consecutive supports on the same section. No traffic-control or speed-limit signs are invented.
- Road shoulders, main-road edge markings, differentiated asphalt and gravel, plus rail sleepers and illustrative parking stripes constrained to mapped polygons.
- Source woodland mask is blended with deterministic multiscale ground colour, slope and elevation. Warm, flat lowland colour is an artistic heuristic **not** a surveyed marsh or agricultural boundary. No invented crop or land-use polygons.
- Tileable surface textures sample a second rotated, larger-scale layer to soften visible repeats. Tree crowns have a mix of tapered conifer and broadleaf profiles; source LiDAR positions/heights are unchanged, species are not surveyed.
- Detailed props and planting are near-only, utility poles and restrained parking detail remain mid-tier, far sectors omit new street props. Building shells and palette identity are stable across LODs. Geometry is instanced by kind; each near sector uses one road-label atlas, released when the sector is evicted. Per-sector planning limits are 28 signs, 75 poles, 900 sleepers, 220 parking markings and 310 grass accents.

## Verify and build

```sh
npm ci
npm test
npm run build
npm run preview
```

The tests cover source semantics, determinism, opening dimensions, front-facing choice, terrain colour continuity, prop placement/limits, path rejection, valid meshes and LOD disposal alongside the M1–M5 regressions. Browser captures show the real renderer rather than concept art. Software-rendered browser smoke tests validate navigation, shading and streaming; performance on actual desktop hardware remains to be measured.

## Further fidelity work

Detailed roof geometry beyond existing measured shapes, true parcel/zoning and wetland datasets, hand-authored recognisable houses and commercial buildings, accessible interiors, traffic and driveable vehicles, physically simulated roads/bridges are future development. Basic cinematic and retro postprocessing plus commercial and industrial service approaches were added in v0.6.1; see [PRESENTATION.md](PRESENTATION.md). The new street furniture, porches, paths and vegetation profiles are deliberately decorative: the player collision model still uses measured building footprints, with no individual prop or porch collision. This is an initial artistic pass rather than a photogrammetric replica.
