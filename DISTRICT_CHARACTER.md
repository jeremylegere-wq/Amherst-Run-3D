# M13 — District character and exploration depth

Version 0.13.0 adds a continuous, locally inferred picture of the town's character without altering the pinned map or its elevation samples. It is a visual interpretation, **not** a land-use survey, zoning layer, road sign inventory or statement of current building occupancy.

## The character field

- A 100 m grid covers the complete 17.7 × 14.0 km survey. The 178 × 142 grid is serialized as 25,276 one-character class codes in the existing regional manifest.
- The exporter accumulates distance-decayed weights from the inherited footprints: named landmarks and civic fabric, likely houses, tagged commercial and industrial buildings, and remaining mixed fabric. Existing building classifications prioritize tags, then source names, then footprint/height/roof heuristics. Larger explicitly tagged commercial and industrial buildings carry higher weight. Woodland is derived from the existing survey mask, not inferred from a tree count.
- The seven categories are historic townscape, residential fabric, commercial fabric, industrial fabric, mixed town fabric, open countryside and woodland edge. Areas with very few buildings use the woodland mask or open-countryside fallback. Coverage remains the same; boundaries are approximate. Terrain tint uses a bilinear blend of adjacent category weights so the colour transition remains continuous across sector boundaries. DEM samples, normals, roads, footprint geometry, and accepted tree locations remain unchanged.
- Use **Fabric** on the minimap for an optional color layer in local or regional view. Roads, railways, parks, structures and trail markers are still rendered above it. The current inferred context also appears in the location footer.

## Six-stop district trail

| Stop | Geographic anchor |
| --- | --- |
| Historic townscape | Victoria St E |
| Residential fabric | Eddy St |
| Commercial fabric | Tupper Blvd |
| Industrial fabric | McCully St |
| Open countryside | Eddy Rd |
| Woodland edge | Fenton Rd |

The stops are generated deterministically from named source road segments with clear roadside viewpoints. Candidate selection rejects buildings, parks, parking, water, rail corridors, tree trunks, steep local offsets and stops outside the survey. These are exploration viewpoints rather than newly claimed real sites. Original small field-note panels are placed beside the chosen viewpoints. The source includes gravel rural lanes, which remain gravel.

Travel directly to a district from the travel selector, explore on foot and use **E** or the nearby discovery button. Open the field guide with **J** to filter all places, district trail or not yet visited. Six new entries complement the previous nineteen and share the original local browser storage key. A separate trail counter shows progress. Waypoints still provide straight-line bearing and distance, not pedestrian routing.

## Street and landscape detail

The renderer adds a bounded original set of near/mid sector props: raised flowerbeds, open short timber/picket fences, commercial planters, stacked industrial pallets, roadside meadow clusters and open split rails. The placement uses source facade orientation, geometry classification and existing road offsets, keeps entrance slots clear, tests building, water, parking, park, rail, trunk, and nearby prop buffers, and limits slope/sector overhang. Details are reproducible by geographic seed, not parcel outlines. No claims are made that the gardens, fences or facilities exist in the real town.

The solid small objects have streamed collision proxies. Mid sectors simplify planting and fence detail, while far sectors omit decorative props. Geometry and materials are released on eviction, including field-note canvas textures. District tints blend smoothly without introducing terrain seams. The existing runtime budgets, cached sector architecture, graphic presets and photo mode remain intact.

## Verification

- 72 tests pass, including four new district tests: field reproducibility/coverage, continuous tint, six safe source-linked trail stops and discovery compatibility, and deterministic bounded frontage plans/LOD geometry.
- TypeScript and Vite production build pass.
- Browser checks cover travel, discovery, field-guide filter, waypoints, minimap overlay and persistence. Software WebGL validation is not a benchmark of physical GPU hardware.
- The source remains the pinned Amherst Run snapshot and existing OSM/NSRN/NRCan survey layers. No new external datasets, exact property boundaries, building interiors or real business activity have been added.

## Next

M14: enhance the large-scale visual coherence of the town, with more distinctive roof/material silhouettes, richer original commercial/industrial clusters, and performance profiling on real hardware where available.
