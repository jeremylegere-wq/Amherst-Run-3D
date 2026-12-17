# M18 — Local identity and ambient life (v0.18.0)

A local, bounded illustrative simulation, not a traffic model or a live feed. No source geographic measurements or exported tiles were changed; the runtime uses the existing Amherst Run data and M13 district field.

## Local schedules

The existing seven inferred character categories contribute continuously blended targets via the same district weights used in terrain. A cyclic, smooth hour schedule models early-morning activity, the commute, daytime, evening and overnight. Rain reduces walking, park attendance and vehicle speed. The weight mix favours pickups/vans and work-role pedestrians in industrial fabric, shoppers in commercial fabric, and relaxed walkers in residential and park settings.

Example **target** populations in the local simulation at the six existing district viewpoints on a clear simulated day (not actual counts):

| District | Noon cars / street pedestrians | 23:00 cars / street pedestrians |
|---|---:|---:|
| Historic | 11 / 19 | 3 / 2 |
| Residential | 8 / 12 | 2 / 1 |
| Commercial | 13 / 20 | 3 / 2 |
| Industrial | 10 / 7 | 3 / 1 |
| Country | 4 / 1 | 1 / 0 |
| Woodland | 2 / 0 | 0 / 0 |

The simulation gradually withdraws surplus distant actors rather than removing nearby people immediately; actual counts can temporarily exceed targets and can remain lower when clear spawn paths are unavailable. Nearby actors retain their pose under reduced animation. Existing validated road curves/clearance and 20 Hz step are retained. Shoppers and strollers make occasional safe, short verge pauses away from road endpoints; park visitors may pause at path nodes. Pedestrians are still constrained to approximate verges and generated park paths, not surveyed sidewalks or real individuals.

## Original models and parking

Four generic car silhouettes (sedan, wagon, pickup and van) share the existing body collision envelope. Commuter backpacks, shopper bags, work vests and varied stroll clothing distinguish people. All use original batched low-poly parts.

The parking planner aligns illustrative rows to mapped polygon orientation. Each candidate is checked with a padded nine-sample footprint against the lot boundary, roads, buildings, water, grade, survey bounds and nearby rail. The seeded cap of 40 candidates per polygon uses a hash independent of the occupancy threshold. It produces 2,423 candidates across 72 of the snapshot's 73 parking polygons. Only up to 12 parked cars are admitted within 170 m of the player, after close sectors are ready and live obstacle checks pass. Parked cars participate in player and simulated actor clearance; they have unlit lamps, no engine sources and do not move. Nearby cars remain when the population schedule changes; distant surplus cars taper, and disabled or high-aerial activity clears the local pool.

The placement planner is an approximation, not a survey of legal bays, entrances, occupancy, accessibility or traffic rules. No painted parking-space layout, business branding, real plate numbers or surveyed vehicle locations are asserted.

## Explore and compare

Use **Travel → Local life · Parking study · Laplanche St**, then **Atmosphere → Noon** or **Night** and compare the activity counter. Rain reduces pedestrian targets and park attendance. Travel to the existing commercial, industrial, residential and woodland district stops to see other mixtures. Activity can be disabled, and Photo mode and the rendering benchmark freeze the simulation.

## Validation

Five new automated tests exercise time, weather, district blending and midnight wrap; deterministic role mix and gradually retiring actors; all candidate parking bounds, clearance and occupancy distribution; runtime parking capacity, player clearance and eviction; and full simultaneous actor rendering capacity. All 98 automated tests and the TypeScript production build passed. An actual software-WebGL browser smoke test visited the Laplanche Street parking study, confirmed 12 admitted local parked cars, checked noon/night targets and industrial/woodland profiles, captured photos while actors remained frozen, disabled local activity, and navigated a source-road route to the County Museum. Physical GPU performance and actual local traffic realism remain unmeasured.

Next milestone: world presentation and local material craft.
