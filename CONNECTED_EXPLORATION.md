# Milestone 16 — Connected exploration (v0.16.0)

The explorer now connects field-guide destinations using its own original route planner. No geographic features or inherited survey records are changed.

## Getting started

1. Open **Field guide** (J). Select a place and choose **Plan road route**. The existing **Set waypoint** option remains a straight-line bearing.
2. Follow the gold highlighted road network on the local or regional map. At street level, up to seven nearby gold arrows show the route ahead. The HUD displays remaining network distance, next street or turn and the unrouted distance between the roadside endpoint and the selected place.
3. If you leave the route, use **Replan**. A disconnected target displays an explicit unavailable state instead of an invented shortcut.
4. Select a **Scenic journey** in the guide, then **Start journey**. Arriving within 15 m of the roadside endpoint enables **Next stop** (or **Finish**). Visits in the field guide are still independently recorded; starting or completing a tour does not silently grant discoveries. Aerial mode supports overview but cannot complete a roadside stop. Photo mode hides the route arrows and interface.

| Journey | Stops | Tested road length from the initial spawn |
|---|---:|---:|
| Historic streets | 5 | 1.52 km |
| Green spaces | 5 | 5.05 km |
| Town to countryside | 6 | 13.55 km |

Lengths are the sum of source-network segments and short inferred junction links between roadside anchors, not the length of a walking itinerary. Distances vary with starting point and route choice.

## Network and routing

The full source-road overview is transformed into an undirected weighted graph once at boot: eligible named roads (including mapped gravel lanes), segment endpoints, shared vertices and geometric intersections of untagged roads. Tagged bridge interiors are separated from surface intersections. Explicit road endpoints may connect across a maximum 1.65 m digitisation gap. Every ordinary route segment is traceable to its source polyline; small gap links are marked internally with road index -1. These connections are an inference; an untagged crossing can still be grade-separated.

A bounded spatial index selects nearby road projections, retaining only six close alternatives. Multi-source Dijkstra uses network distance plus a penalty for off-network approach distance; direct partial-edge paths are supported. Snapping is bounded at 150 m and the arrival/final approach is explicitly labelled. No route extends through inferred building interiors, parks or across water as a fabricated shortcut; the planner does not invent individual property access paths.

Routes are for the simulated world only. They do not encode one-way restrictions, vehicle access, actual traffic controls, pedestrian accessibility, surveyed sidewalks or real-world route safety. No live navigation service or user geolocation is used. User movement remains independent of route generation.

## Verification

Four new tests cover partial-edge routing and turn orientation, bridge/grade separation and small source gaps, off-route recovery/arrival/advance, and all 16 stops across the actual pinned Amherst dataset. Every actual ordinary path leg is checked against the same source line segment. The source network for this snapshot has 4,141 nodes and 4,347 graph edges. A full typecheck and Vite production build succeeds. The full suite passes 88 tests, including five restored street-atmosphere tests. The existing bundle-size advisory remains.

Headless Chromium/SwiftShader smoke testing passed: a 1,008 m route to the County Museum, map toggle and aerial overview, clearing a route, starting the Historic Streets journey, roadside arrival at Victoria Square and advance to the Court House, independent straight-line waypoint controls, clean scene PNG export, and benchmark start/cancel. No page or console errors. [Route capture](docs/m16-route.jpg) · [Scenic journey selector](docs/m16-tour.jpg) · [Street surfaces](docs/m16-street.jpg). Physical hardware GPU timing is not claimed.

## Next development

M17: improved world ambience and richer original vegetation/lighting; further optimization and more realistic street-scale details where the source data supports them.
