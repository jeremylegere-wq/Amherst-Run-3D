# High Fidelity — M22

The visual direction now prioritises convincing lighting, material texture and scenery over new gameplay. These assets are generated from original code and the inherited source geography. They are not a reproduction of another game, a measured façade survey, a botanical survey or a photographic capture of Amherst.

## Render modes

- **High Fidelity** (new default for fresh sessions): native-proportional HDR-capable render target up to 2560 × 1440, filmic AgX tone mapping, a 16-sample two-ring depth contact shading pass, subtle local contrast and highlight glow. Higher dynamic range is used when the device supports float color targets; fallback uses the existing normalized target.
- **Ultra** quality: up to 2 device-pixel ratio, 4096² directional shadow map, up to eight samples subject to both advertised color and depth renderbuffer support. Existing High / Balanced / Economy remain independently selectable.
- The original Natural (direct), Cinematic (depth-aware), and Retro 2000 styles remain. A user's saved style and quality preferences are preserved. High Fidelity's foreground grass and atmospheric/glazing effects are style-specific; the enhanced shared material maps and near foliage geometry benefit the world across styles.

## Original scenery upgrade

- 512 × 512 seamless procedural albedo, bump/height and roughness maps use metre-scale material courses, finer aggregate and vegetation grain, varied masonry and high-frequency stone/road texture. The asset generation is local; no photographic downloads or licensed texture packs are required.
- Near tree crowns retain source height envelopes and original roots. Broadleaf trees combine compact shaded cores with 21 irregular alpha-tested foliage sprays; evergreen tiers use 36 radial/upturned needle spray planes instead of the previous solid stacked cone cores. Original cutout textures contain individually illustrated leaves, twigs and needle fans. Near sprays participate in directional shadows; mid/far remain simpler bounded silhouettes.
- A camera-local terrain patch provides thousands of deterministic instanced curved grass tufts, with finer short sward near the camera and taller meadow detail further out. It respects mapped footprints, roads/sidewalk buffers, rail corridors, parking, water and park paths. Coverage is bounded to 6,200 tufts, reduced with quality, updated on an 8 m grid, and disabled in high aerial views or non-Fidelity styles.
- The new sky treatment layers directionally shaded fractal cumulus and thin high cloud. Simulated time/weather still drive sky and lighting, with daylight contrast and a richer clear-sky gradient in High Fidelity.
- Water receives an approximate sky-dependent Fresnel response over the original moving normal texture; window shaders add view-angle-dependent sky highlights without replacing original storefront and domestic window artwork. Neither is a real scene-reflection solution or ray tracing.

## Reproducibility and validation

Five additional regression tests cover foliage envelope and geometry validity, deterministic bounded terrain grass and exclusion rules, reuse/disposal of the local patch, Ultra sample/shadow limits and near-only tree spray rendering. The existing 115 tests continue to run, with presentation assertions updated for the new four-style choice. All 120 automated tests, TypeScript typechecking and Vite compilation passed. The existing Vite large-chunk warning persists. Headless Chromium with software WebGL completed the woodland (5,595 active tufts), storefront, Ultra sunset, water and Retro style-switch captures without browser errors. The final images were visually inspected; the first capture identified unwanted opaque evergreen cores and a flat glass response, removed/refined in the final version. Hardware GPU frame rates, resource usage at 1440p, and mobile graphics performance are not measured; the new High Fidelity/Ultra options are intentionally more demanding.

The source data, collision, field guide, saved discoveries, route graph, district classifications, and all previously implemented landmarks are maintained.

## Actual engine captures

The following are resized JPEGs of the browser rendering, not concept art. The earlier woodland capture was made at a different render preset.

| Scene | Capture |
|---|---|
| Woodland before | [v0.21.0](docs/m21-woodland.jpg) |
| Woodland after | [High Fidelity](docs/m22-woodland.jpg) |
| Downtown storefront | [High Fidelity](docs/m22-shop.jpg) |
| Downtown sunset | [Ultra](docs/m22-golden.jpg) |
| Water outlook | [High Fidelity](docs/m22-water.jpg) |
| Retained retro mode | [Retro 2000](docs/m22-retro.jpg) |
