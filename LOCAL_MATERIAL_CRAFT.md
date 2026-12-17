# M19 — World presentation and local material craft (v0.19.0)

The project remains an independent Amherst, Nova Scotia exploration world. This pass creates original street-scale art rather than recreating any existing game or copying real shop photography.

## Storefronts

- Six authored visual treatments: classic, retail, contemporary, café, dining and services. Tags guide category where present; the visual form is original. Descriptive signboards are not actual business names, logos, hours, inventory or verified current use.
- Deterministic runtime-only plans on the street-facing edge retain ground-floor doorway and upper-window dimensions. Where space allows, display openings reserve a modest fascia; signboards and shallow trim obey facade bounds, and canopies still use the existing road and neighbouring-footprint clearance checks. Very small or unsuitable walls retain the previous interpretation.
- The actual snapshot yields **37 eligible commercial buildings, 166 display planes and 32 signs**. Display art contains originally drawn shelves, generic merchandise shapes, café seating and counter silhouettes, layered recess-like perspective and subdued glass highlights.
- Shared padded, mipmapped texture atlases carry 12 display variants, six sign designs and a separate low-intensity emission mask. Sign UVs face outward on both polygon windings. Close trim and mullions add dimensional relief; mid uses the same panel layout with reduced ornament; far has no atlas panels.
- A separate shared residential window atlas includes curtains, blinds, neutral glazing and deterministic lit variants. Simple flat quads replace glass boxes when appropriate, with existing structural frames and near mullions retained. Emission responds to simulated darkness, not real occupancy.

## Materials and performance

A subtle banded wall-base gradient on ordinary near/mid buildings and restrained multi-scale masonry, siding, stucco, metal and roof texture samples add material variation. Source materials, source colour cues, building footprint and height, heritage profiles, roof silhouette, terrain and mapped roads stay intact. This changes appearance, not the geospatial exports. All artwork is drawn algorithmically in Canvas, with no external copyrighted art or photo textures. A single shared atlas per surface family avoids one texture/material per building. The atlas panels are batched with UV gutters and no new per-building draw calls. Far facades use the previous wall silhouette, with no new window detail.

Choose the existing **Storefront study** in Travel (Havelock Street), and compare the daytime and night views using Atmosphere. The residential roof study and Residential street travel options also demonstrate the new glazing. Natural, Cinematic and Retro 2000 still share the same scene. The artwork suggests an early-2000s visual language without reproducing a specific game.

## Validation and limitations

Four new automated tests check actual eligible commercial plans, opening/sign bounds, deterministic LOD identity, atlas winding/gutters, ordered material bands, batched geometry and far-tier omission. The full TypeScript/WebGL production build and the existing world, route, activity and data tests are maintained.

All signs, displays, window coverings and weathering remain illustrative. Window images are flat artwork with no accessible interior or real-time reflection. Mipmapping is approximate at extreme distance, the rendering remains stylized rather than photorealistic, and physical-GPU performance has not been measured.

Next milestone: geographic continuity and detailed infrastructure.
