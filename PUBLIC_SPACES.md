# Milestone 11 — Streets and public spaces

The new regional landscape layers build on the existing Amherst source snapshot. They are original interpretive scenery, not architectural surveys or real-world navigation information. The original Amherst Run repository, road network, terrain, source footprints and accepted tree locations are unchanged.

## Public-space generation

Five inherited park polygons now receive individual layouts: Victoria Square, Curry Park, Dickey Park, Amherst Rotary Park and Christie Park. The build-time planner uses source boundaries, accepted LiDAR tree positions, collision footprints, road clearance, water and parking surfaces, rail lines and terrain elevation to select clear path corridors. A bounded A* search routes around obstructions when a straight path fails. The routes are simplified only where the entire corridor is clear. A path may end just inside a park boundary rather than representing a measured entrance or sidewalk connection.

The result is 74 path segments and 103 placements: 5 circular gathering areas, 35 benches, 35 bins, 25 planted beds and 3 park-name plaques. Victoria Square retains the inherited cenotaph location; its geometry and neighboring park layout remain interpretations. Concrete and gravel use the existing material system; path edges and joints follow terrain. Each item is owned by one regional sector, with its bounds expanded to accommodate the item. Furnishings register collision with their owning scene group, and distant sectors omit small details.

The travel menu includes five park viewpoints selected on the inferred paths facing their gathering areas. The model is intended for wandering and photography, not a real guide to park facilities or an accessibility survey.

## Street markers

The existing pinned Amherst map contains 97 point marker records now retained in the conversion:

| Kind | Count |
| --- | ---: |
| Crossing, explicitly marked | 8 |
| Crossing, other/unknown styles | 57 |
| Stop | 16 |
| Signal | 4 |
| Rail crossing | 12 |

Marked crossing records are projected onto a nearby named paved road only where the proposed painted region fits the road and avoids obstructions. The current snapshot admits five painted crosswalks. Unknown/unmarked crossing styles do not get invented paint. Stops and signals use source points to place schematic devices on unobstructed verges, rather than claiming their exact physical pole placement or orientation. Signal lenses have static colours; they are **not** operational traffic lights or traffic rules. Rail-crossing records are retained without duplicating the existing centerline-derived railway decks. A marked-crossing travel destination is selected by the same geometry planner.

## Vegetation

Original clustered shrub shapes, meadow blades and occasional muted flowering accents decorate clear verges close to town, with deterministic per-feature seeds, per-sector caps, and exclusion of roads, buildings, parks, lots, water and railroad beds. Tree crowns and visible branches have been refined in nearby sectors. Tree positions and source heights are retained; branch shapes, inferred species and other vegetation are procedural, not a botanical inventory.

## Reproducibility and testing

The usual `npm run tiles` prehook loads the pinned terrain height binary for the planner, then exports an overview without embedding those elevation bytes in JSON. No external land-use data or new asset dependency has been introduced. Run `npm test` and `npm run build` as before.

The regional mesh tests include source-marker completeness, safe deterministic park routing, tile ownership, clear placement, LOD exclusion, and collider anchors. The browser travel menu provides access to the park and crossing features, and Photo mode saves the rendered scene. Physical GPU performance and real-world facility placements have not been verified.
