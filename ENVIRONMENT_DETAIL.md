# M17 — Environmental detail and ambience (v0.17.0)

Amherst's geographic data remains unchanged. The aim is a richer, original street-scale open world while retaining measured tree locations and heights. No external game assets or new geographic datasets are used.

## Vegetation and lighting

- Deterministic per-tree selection of rounded, spreading, upright and conifer-like forms; woodland changes the type probabilities. These are **inferred forms, not surveyed species**. Trunks remain rooted at the original x/z. Crown geometry stays within the tree's source height and the existing sector's horizontal envelope.
- Close trees use up to nine tapered wood segments, seven irregular crown volumes, and three fine alpha-tested leaf silhouettes. Original procedural bark and foliage texture, subtle wind and daylight response, and terrain-aware root contact gradients provide richer local detail.
- Mid trees use one wood segment and up to three crown volumes; far trees use a single crown or conifer silhouette. Near root-contact shading and leaf cards are omitted at distance.
- A globally aligned deterministic placement grid adds fern and sedge meshes near source trees and roads with terrain, road, building, water, park, parking, rail, tree-trunk, and local-prop clearance checks. Near sectors are limited to 88 clusters, mid sectors 40, far sectors none. These are illustrative plants, not measured locations.
- Refined daylight colour balance, weather-dependent surface and foliage response, and thin cirrus detail improve the original sky. Adaptive sun shadows use a light-space-snapped local frustum with quality-dependent extent, map resolution and bias; high aerial views omit local sun shadows at >=390 m altitude.

## Validation

- TypeScript and production bundle checks.
- 93 automated tests, including five new environmental tests covering deterministic tree forms and envelopes, bounded and deterministic plant placement, finite meshes, LOD rules, solar/weather behaviour and adaptive shadow framing.
- Tests sample 2,906 source trees and 8,927 inferred understory clusters (4,626 woodland and 4,301 open landscape) across 180 representative sectors. They do not assert actual species or surveyed understory coverage.
- Existing source tiles, routes, guide progress and regional map remain intact. Local shadows and contact gradients are approximate, not physically complete global illumination.
- Images and rendering performance remain dependent on device capabilities; no physical-GPU benchmark is claimed.

## Explore

From **Travel**, choose Curry Park, Woodland edge or Residential district to compare the new vegetation across different neighbourhoods. Change time and weather to inspect lighting, choose Graphics quality to compare detail, and use Photo mode for a clean frame.

Next milestone: local identity and ambient activity.
