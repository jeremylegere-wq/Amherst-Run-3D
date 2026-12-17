# M15 — Street-scale atmosphere (restored in v0.16.0)

This release restores the essential street-atmosphere improvements after an earlier locally tested M15 commit did not reach the repository. The source geography and previous guide progress remain unchanged.

- Deterministic road-surface aggregate texture and subtle lane tint across near/mid/far tessellation bands, with bounded illustrative repair patches and circular covers following the actual triangulated road surface. A maximum of 72 details per sector; cover detail is near-only and far detail omits all overlays.
- Inferred sidewalks retain their original positioning, with tangent-aligned repeating slab joints and close-range curb faces. Asphalt and concrete respond to simulated rain.
- More varied continuous terrain colour and four kinds of bounded roadside accents: grass, meadow tufts, shrubs and small stones. Rural roads now receive accents as well as the town centre. Candidate accents avoid mapped buildings, parks, parking, water, rail beds, tree trunks and selected objects. A maximum of 135 accents per near/mid sector.
- All surface condition, utility covers, pedestrian facilities and planting are illustrative and are not surveyed inventories.

## Fixed-view benchmark

Open Atmosphere, select a fixed Street or Aerial view, choose a style and quality, wait for all sectors and weather transitions to settle, and select **Run benchmark**. For comparison, use the same Travel viewpoint, Noon, clear weather, identical browser/viewport and activity, motion and time cycle switched off. The renderer submits every animation frame while the local simulation is paused. After six warm-up intervals, 24 end-to-end rendered-frame intervals are sampled. Export JSON includes the raw intervals, mean, median, p95, approximate FPS, settings, camera anchors, sector counts and render metrics.

The benchmark measures browser scheduling, CPU work, rendering and display cadence together, not independent GPU execution time. It is not a measurement of actual gameplay motion. Changing view/settings or hiding the page invalidates active measurements, and slow runs are bounded by a 90-second timeout. Real physical GPU performance remains unverified. The regression tests verify sampling and cancellation.
