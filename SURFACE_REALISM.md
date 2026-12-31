# M30 — Surface realism (v0.30.0)

## Scope

M30 keeps the M29 geospatial world, geometry, vegetation, routes, streaming and native gamepad bridge intact. It upgrades colour, relief and roughness rather than adding more building geometry.

Eleven original, repeatable surface fields replace generic tiled noise on clapboard, brick, sandstone, asphalt shingles, ornamental cedar shingles, standing-seam metal, membrane roofs, asphalt, sidewalk, concrete and gravel. They use the existing world-space UV scales: approximately two metres for walls and roofs, three for road surfaces, 1.5 × 1.75 metres for sidewalk panels. Course offsets, per-unit colour, lap shadows, grain, pores, weathering and aggregate are deterministically generated. Brick and sandstone joints receive a neutralized mortar treatment; mip filtering reduces the effect at distance. The mapped building colour still tints the wall. Texture swatches are deliberately neutral for that tinting.

## Renderer

- Colour is stored in sRGB RGB; physical roughness is stored in the same texture's linear alpha channel. The shader restores opaque alpha and reads roughness from the already sampled texel. Existing weather-driven material roughness still modulates this value. No extra roughness texture lookup or geometry batch is introduced.
- Mobile uses one 256×256 RGBA map per surface, with baked micro-shading, no additional bump fetch. Desktop uses a 512×512 RGBA image plus a single-channel (R8) height texture for its existing bump mapping. All use repeat wrapping and mip filtering.
- Existing legacy surface maps still serve foliage, bark, grass, mulch, stucco and metal siding; mobile no longer generates unused roughness and bump maps for those six kinds.
- The original shared domestic window atlas now stores its glass reflectivity in alpha independently of its painted RGB. Sash, frames, doors, curtains and blinds retain their intended appearance. New direction-dependent approximate sky, horizon/treeline, cloud and solar reflections respond to atmosphere and day/night; solid window trim is excluded. No cube capture, ray tracing or extra texture fetch is required. Reflections are artistic approximations, not images of actual neighboring buildings. Retro mode disables the dynamic reflection.
- No Street View images or external photographic textures are embedded; these are original procedural materials and inferred finishes, not a survey of actual properties.

## Material storage budget

Estimated uncompressed texture payloads for only the eleven upgraded surfaces, excluding mipmaps, driver allocation, other textures and render targets:

| Profile | M29 | M30 |
| --- | ---: | ---: |
| Mobile colour maps (one 512² cedar atlas in M29, all 256² in M30) | 3,670,016 B | 2,883,584 B |
| Desktop colour + bump + roughness (M29) / colour+packed roughness + R8 bump (M30) | 34,603,008 B | 14,417,920 B |

Theoretical payload reduction is 21.4% mobile and 58.3% desktop. This is not a measured reduction in total GPU memory or device frame times. Sample count and draw geometry remain bounded; more sophisticated glass arithmetic may cost some fragment time. CPU generation at startup and performance on real Android hardware have not been benchmarked.

[Original albedo swatches](docs/m30-surface-swatches.jpg) · [Spring before](docs/m30-before-spring.jpg) · [Spring after](docs/m30-spring.jpg).

## Verification

Matched production mobile WebGL scenes, headless Chromium using SwiftShader, 1100×700 viewport and High quality, daytime clear, motion/activity off, all required sectors loaded:

| Identical view | M29 triangles / draw calls | M30 triangles / draw calls |
| --- | ---: | ---: |
| Spring Street Maritime residence | 284,217 / 126 | 284,217 / 126 |
| Havelock Street storefront | 1,338,007 / 289 | 1,338,007 / 289 |

[Havelock before](docs/m30-before-brick.jpg) · [Havelock after](docs/m30-brick.jpg) · [Church Street, Balanced](docs/m30-mansard.jpg) · [Spring Street, golden hour](docs/m30-golden.jpg). All four M30 mobile captures completed without reported browser page/console errors. The captures are not phone benchmarks.

All 159 automated tests passed, including five new tests covering period, deterministic maps, relief, texture memory layout, and pane masking. TypeScript/Vite production build passed. Signed controller APK version 0.30.0 (300), Android 8 / API 26 minimum, target 34. Same development signing certificate and package as M29. Bluetooth/USB controller mappings are unchanged; testing with a physical device remains outstanding.
