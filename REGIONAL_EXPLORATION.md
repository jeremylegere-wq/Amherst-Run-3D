# Expanded exploration and regional stories — M21

The regional world outside downtown Amherst is now part of the existing field guide, discovery system, map, Travel selector and route graph. No new source geography or historical dataset is imported.

## Six source-linked regional studies

| Study | Road in snapshot | Geographic anchor | Route from Victoria Square |
| --- | --- | --- | ---: |
| Western wind outlook | Gust Ridge | Inherited western turbine model marker | 4.05 km |
| Nova Scotia welcome outlook | Cumberland Loop | Inherited welcome marker and existing interpreted lighthouse-style model | 4.66 km |
| Boat Landing Road waterside | Boat Landing Rd | Existing water polygon edge | 3.71 km |
| Eastern woodland outlook | Highway 204 | Inferred woodland district based on inherited landcover and footprints | 15.08 km |
| Blair Lake Road waterside | Blair Lake Rd | Existing water polygon edge (the water body is not assigned a name) | 4.21 km |
| Nappan road bridge approach | Nappan Rd | Source bridge-tagged road centreline | 7.68 km |

Route distances are approximate lengths in the simulated road-centreline graph, not travel directions, access advice or real-world measurements.

Study selection samples named non-bridge road records, offsets the camera to the shoulder, and checks whole-world building and water footprints, road clearance, rail lines, view obstruction and the connection to the original spawn. Source targets determine the view rather than arbitrary coordinates. Distinct viewpoints are separated by at least 180 m. Each has stable identity, source context, an observation prompt and a start position for the in-engine walk camera. The existing eastern turbine aerial view is retained; no additional street-level turbine study was invented where the mapped roads are too distant.

## Exploration and discovery

The original 25 field-guide IDs and local storage schema remain unchanged. Six new IDs use the `regional:` prefix. A **Regional studies** filter exposes source notes, observation prompts, nearby road and optional **Visit viewpoint** button alongside road route and waypoint controls. Visit does not automatically unlock a place: the player must record it in walk mode at proximity, as with existing places. Saved discoveries are retained on reload; progress updates the regional map diamonds to hollow visited circles.

Five original wooden regional field-note boards can be fitted by the existing prop placement clearance checks on the snapshot. The welcome viewpoint remains free of extra boards rather than forcing placement. Board position and artwork are artistic additions; boards are not claimed to exist in the real world. Placement is tile-owned, deterministic and bounded, with collision and resource disposal handled through the existing frontage pipeline. Existing distant tier behaviour remains. The legacy tile-local sleeper renderer is disabled for regional snapshots so M20’s global station plan remains the only railway tie renderer. Procedural utility poles and road-name signs respect the first 10 m of each study’s sightline, without changing the source network.

## Three additional journeys

| Journey | Stops in order | Simulated route from initial spawn |
| --- | --- | ---: |
| Western horizon | Western wind outlook → Nova Scotia welcome outlook | 6.49 km |
| Waterside roads | Boat Landing Road waterside → Blair Lake Road waterside | 11.37 km |
| Southern roads and woodland | Nappan road bridge approach → Eastern woodland outlook | 25.34 km |

All six journeys (the original three plus these) use the same source-road graph, roadside arrival, explicit advancement and off-route recovery. The route distance includes the path from initial Victoria Square spawn and may change with current position. The long southern journey is intentionally a regional drive in the digital world, not a road or pedestrian recommendation.

## Validation

Six new automated tests verify deterministic real-snapshot study anchors, refusal to invent destinations when sources are missing, source linkage and building/water/road/rail clearance, persistence-compatible IDs, connected journey progression, deterministic board placement and LOD, view clearance from generated poles/signs and single ownership of regional railway sleepers. Existing guide and route tests verify the expanded counts without dropping the original entries. All 115 tests, TypeScript typecheck and Vite production compilation passed. Headless Chromium with software WebGL loaded four viewpoints, captured photo-mode images, filtered the guide, recorded a regional discovery, verified persisted progress after reload, visited a second viewpoint from the guide, checked regional map state, and planned the western journey with no browser errors. A separate responsive smoke check confirmed the guide header and close button remained visible at desktop and mobile viewport sizes. Physical hardware performance remains to be measured; the existing Vite bundle-size warning remains.

All observations describe the rendered scene and inherited geography; these are original digital interpretations, not verified public facilities, measured landmark exteriors, historical research, current occupancy or real-world navigation instructions.

## WebGL captures

![Western wind outlook](docs/m21-wind.jpg)

![Eastern woodland outlook](docs/m21-woodland.jpg)

[Boat Landing Road](docs/m21-water.jpg) · [Welcome outlook](docs/m21-welcome.jpg) · [Field guide](docs/m21-guide.jpg)
