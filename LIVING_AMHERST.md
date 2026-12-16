# Milestone 08 — Living Amherst (v0.8.0)

This first activity pass brings original low-poly road vehicles, walkers and a freely controllable exploration car to the existing geographic world. The pinned survey, road/rail/building positions, terrain, and original downtown regression fixture are unchanged.

## Controls

- **Drive** or **F** in street view: use the parked exploration car if it is within 7 m and clear, or place one on a nearby eligible source road (within 60 m). The player moves to the car, not into a random NPC vehicle.
- **W/S** or up/down: accelerate, brake through zero, reverse. **A/D** or left/right: steer; **Space**: brake. The speed indicator reports km/h. The camera follows behind the car. Touch directional controls and a brake button are available.
- **Exit car** or **F**: stop and find clear ground beside the vehicle. The car stays parked nearby and may be entered again. If no landing/exit is available, the user receives an actionable message. The aerial view and map/landmark travel remain available; selecting a distant destination may clear the single exploration car.
- **Atmosphere → Local traffic & pedestrians** toggles ambient activity independently of weather and rendering style. It starts disabled when the browser requests reduced motion. Turning it off or flying high removes ambient agents, not the player car.

## Road-following traffic

`mobility.ts` indexes named, paved source roads with a minimum width of 4.4 m, ignoring lanes and gravel. Cumulative arc length enables metre-based samples along original nonuniform polylines. A smoothed tangent sets direction; cars are offset to right-hand lanes and walkers use approximate verge positions. Same-name endpoint continuations require proximity and alignment (no invented connections). If an agent cannot proceed at an endpoint or because of an obstacle, it slows or stops. Obstructed agents are recycled only beyond a local distance; opposing lanes are handled by shape-based proximity rather than a single broad bounding circle.

Local activity is **illustrative**, not real-time traffic data. There are up to 14 cars and 20 people within roughly 220 m of the player, with an outer removal band. The population is deterministic for a seed, subject to location, clearance and interactions. Refill work is capped, motion uses a fixed 20 Hz step, and nearby actors slow/stop rather than collide intentionally. Pedestrian paths are approximate: the central-town limit, road and building clearance, water, tree trunks and selected props are checked. Walkers do not simulate crosswalk signals or full destination routing.

The system has no traffic-light policy, speed-limit dataset, lane-change planning, parking schedules, passenger systems, or accurate intersection priority. At unusual geometry or uncontrolled junctions, cars may stop, wait or be recycled; this is not a validated traffic engineering simulator.

## Models and driving

`actors.ts` uses original low-poly primitive meshes, a restrained colour palette, faceted body panels, tapered windows, multiple silhouettes, angled front wheels, muted opaque glass, headlights and tail lights, plus articulated legs/arms for walkers. All activity models are fixed-capacity instanced GPU batches (12 material groups), rather than a separate mesh tree per actor. Characters and vehicles have simple contact shading and receive environmental shading; they do not cast individual dynamic shadow maps. The player vehicle is distinct from simulated traffic. No branded car models, recorded sounds, copied game assets, or real individual identities are used.

The driving model is deliberately lightweight: acceleration/drag, braking, reverse, speed-dependent steering, a 16 m/s (about 58 km/h) paved-road cap and a lower off-road cap, plus short substeps. A sampled car footprint checks the existing building, water, prop and activity collision systems. The chase camera shortens near building footprints. The model is not full rigid-body physics (no suspension, damage, transmission, engine sound, grades or collision impulses); collisions stop movement. Terrain is sampled at the centre, so vehicle alignment on steep grades remains approximate.

The existing walk, aerial, field guide, weather and presentation modes are retained. Waypoints and streaming use the player's ground location, not the offset chase camera. Ambient activity is hidden at high aerial altitudes.

## Validation

```sh
npm ci
npm test
npm run build
npm run preview
```

Tests cover real source road projection, right-hand lane orientation, connected road endpoints, opposite-lane separation, deterministic capped local populations, recycling, steering/reverse/braking and collision substeps, actual Victoria Square eligible placements, and fixed-capacity instanced renderer data. Browser smoke checks reduced-motion defaults, enabling activity, non-zero actor movement, driving and braking, parking and re-entry, return to street and aerial views, and disabling activity. No physical GPU/frame-rate claims are made; the software browser is intended to verify function rather than benchmark real hardware.
