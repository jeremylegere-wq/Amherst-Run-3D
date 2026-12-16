# Milestone 12 — Exploration polish and performance

Version 0.12.0 continues the independent Amherst 3D project. Real terrain, surveyed tree coordinates, footprint geometry, road network, landmark anchors, inherited road markers and park-path layouts remain unchanged. No new external art or mapping data is required.

## More distinctive ordinary streets

* Source-tagged brick, sandstone and clapboard still take precedence. Source color overrides are retained. Only unidentified finishes receive deterministic palettes and a choice of siding, brick or stucco; source-tagged industry without a material receives ribbed metal cladding.
* Paired, regular, wide and sparse facade patterns vary fenestration without assigning unverified building use. Existing storey/height constraints govern the opening dimensions. The traditional residential belt courses, trim, occasional curtains, storefront and civic fascia are illustrative exterior relief, not an interior or measured elevation survey.
* Nearby foliage has an original procedural mottled albedo and bump texture; lower-cost distant crowns preserve source locations and inferred silhouettes. The commercial streetscape destination joins existing residential, landmark and industrial travel destinations.

## Living public spaces

The exporter includes an overview copy of the same 74 path segments delivered to streamed sectors. An independent local park-activity graph connects shared endpoints of those exact inferred paths; it does not create shortcuts across grass or roads. Up to eight additional park visitors (up to five per park) spawn on clear paths near a player, use fixed 20 Hz movement, pause or turn at dead ends and obstructions and yield to other people and the player. Their positions and movement are schematic, not real residents or surveyed park use.

Park visitors use the existing batched low-poly person renderer with an increased bounded allocation. They obey the existing Local activity toggle and are paused in Photo mode. They are removed when their region or activity is disabled. Runtime static obstacles include streamed furniture, survey tree trunks, buildings and the Victoria Square memorial; the walker graph is not a general navigation mesh.

## Rendering quality

In the Atmosphere panel, choose a quality independently of Natural, Cinematic or Retro 2000 presentation. The selection persists locally. The panel displays actual rendered buffer dimensions, triangle submissions, draw calls and recent-sector cache statistics.

| Quality | Device pixel ratio cap | Pixel scale | Directional shadow map | Cinematic target MSAA cap |
| --- | ---: | ---: | ---: | ---: |
| High (default) | 1.6 | 1.00 | 2048² | 4 |
| Balanced | 1.25 | 0.85 | 1536² | 2 |
| Economy | 1.0 | 0.70 | 1024² | 0 |

The selected multisample count is limited to formats supported by the actual WebGL context; a lower count can be selected by capability fallback. Natural mode renders directly to the canvas, and Retro uses the original nearest-filtered sub-resolution presentation. Quality changes canvas resolution (thus PNG export dimensions), but not mapped extent or collision data. The HTML interface stays at CSS resolution. Economy reduces shadow texel allocation to one quarter of High and, at a 1x display ratio, approximately halves canvas pixel count.

## Streamed workload and resource lifetime

Medium-tier ordinary facade openings now use batched quads (2 triangles instead of 12 per box). Medium regional deciduous crown lobes use 20 triangles (down from 80). Nearby volumetric detail and far silhouettes remain. Source coordinates, elevations and boundary seams do not depend on graphics quality. One representative full regional sector has 359,970 near, 62,688 mid and 19,063 far triangles, measured from generated geometry, not GPU timing.

When a sector leaves the working set its GPU meshes and collision group are still disposed immediately. The scheduler can retain decoded CPU payloads for up to 24 recent sectors under an additional 180,000 estimated scalar/feature-weight limit (not a precise byte measurement). Returning payloads are recalled before newly evicted payloads are admitted; near sectors are prioritised for retention on large jumps. A stationary camera reuses the sorted working set, while async requests, LOD replacements and retries continue to progress. Disposing the manager clears its cache and outstanding requests.

## Validation

Run `npm test` and `npm run build`. There are 68 automated regression tests, including deterministic walkers, path identity and obstruction handling, quality selection and capability fallbacks, bounded combined actor allocations, cached revisits, source-material precedence and medium-tier geometry budgets. Browser captures and smoke testing use a WebGL software renderer, not physical desktop hardware. Actual FPS and GPU-memory measurements on target devices are still needed. Vite continues to warn that the single production JS bundle exceeds its default 500 kB threshold; this is not a build failure.
