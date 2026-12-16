# Milestone 09 — Immersive Amherst (v0.9.0)

The world, geographic data and previous exploration features remain intact. This milestone brings more deliberate camera composition, sound and local continuity to the independent Amherst scene.

## Vehicle feel

- Chase, wide and hood views share the same player-car position and collision rules. Chase/wide cameras ease toward terrain-relative targets and shorten their offset against mapped building footprints. Reduced-motion preference snaps to targets. Hood view stays attached to the car and uses a fixed forward-facing lens.
- The original model's root follows a clamped terrain pitch and roll calculated from elevation samples. Wetness reduces simplified traction, acceleration, steering and braking response; the local longitudinal terrain grade also affects powered motion. These effects are an interpretive game model, not actual tyre or road-condition measurements.
- **C** cycles cameras; F still enters/exits the vehicle. Existing walk, map, guide and aerial interactions remain available.

## Local continuity

Road-end connectors are selected from existing named road polylines within 1.65 m of the mapped endpoint. Candidate directions need downstream space, avoid bridges and reject excessive heading changes. A short cubic, tangent-aligned path is sampled at sub-metre intervals and rejected if clearance or curvature checks fail. The actor follows approximately arc-length-spaced poses with a local turn-speed cap, checking occupancy at each step. Connectors to side streets and aligned roads are possible. A simple proximity rule avoids starting multiple connectors at the same local junction. A real-data geometry probe accepted 508 endpoint-direction connections, including 435 to different street names (clearance using the source road and building indexes only). The live simulation also checks streamed obstacles, the player and other actors.

This is **not** a full network planner, traffic light system, or surveyed lane/traffic rule model. Unconnected endpoints may stop or recycle distant vehicles, and bridges retain the earlier restricted continuation logic. The original 14-car and 20-person limits are unchanged.

## Audio

Audio is opt-in, generated entirely in Web Audio, with no recordings, external samples, network calls or real vehicle sounds. The five reusable engine voices (player + at most four nearest local traffic vehicles) use low-level filtered oscillators, distance attenuation and listener-heading stereo pan. A small assignment hysteresis reduces repeated voice swapping. Surface-dependent noise bursts follow cumulative distance walked rather than frame count. Wind, rain and quiet birds retain prior atmospheric controls. The mixer uses a compressor and conservative gain levels, suspends in hidden tabs, and suppresses local engine and footstep sounds while composing a photo.

## Photo explorer

**P** or the minimap Photo button enters independent framing, retaining the player and simulation coordinates. Time, actor progression, weather blending and motion time pause until exit. Movement is limited to 65 m horizontally and approximately ±45 m vertically from the entry camera, with ground clearance taking priority. It is intentionally a composition camera, not a collision-checked player avatar. FOV 28–95°; WASD/QE/Shift and drag or touch navigation. H hides the tools; tap/click the canvas or press H to restore. P/Esc or Return exits. Export draws the scene and serializes the canvas to PNG (no HTML HUD or external upload). The output follows the current canvas/render resolution and selected visual style; it is not an offline high-resolution renderer.

## Shoreland detail

Original low-poly tuft geometry is seeded along source water polygon edges, not clipped tile boundaries. Candidates offset to the land side, check mapped water, roads, buildings, tree proximity, railway lines and local terrain slope, and belong to exactly one geographic cell. Up to 90 near or 40 mid tufts per cell; far cells omit the detail. Candidate positions are stable between reloads; LOD budgets may choose a different subset. The data does not identify actual reeds, wetland classes or vegetation species, and this milestone adds no new surveyed land-use dataset.

## Validation

- Strict TypeScript and production Vite build.
- Regression and new tests: camera switching/smoothing and clearance, bounded photo framing, simulated wet traction and slopes, acoustic position and voice selection, tangent-continuous junctions, actual pinned road connections, real tile shoreline detail, and original simulation/streaming invariants.
- Desktop software-WebGL browser smoke: actual locally built scene, traffic, audio opt-in, the three vehicle views, driving and braking, photo controls/pause and PNG export, resuming driving and walking. Hardware frame rates, audible sound quality on physical speakers and physical touch/controller usability remain unmeasured.

The original Amherst Run source snapshot is unchanged; all code and visual/audio primitives added here are original to Amherst Run 3D.
