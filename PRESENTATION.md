# Milestone 06.1 — Presentation and nostalgia (v0.6.1)

This pass changes how the same Amherst world is rendered, not its geography. Select the visual style in the top bar; the preference is saved locally when browser storage is available.

| Style | Rendering |
| --- | --- |
| Cinematic (default) | Original scene rendered to a depth-aware buffer, capped at 1600 × 900 drawing-buffer pixels with aspect ratio preserved; contact shading, restrained warm highlights/cool shadows, hardware-supported multisample antialiasing (up to 4 samples), gentle edge softening, small highlight spread and vignette. |
| Retro 2000 | Original scene rendered to a buffer at up to 800 × 360, preserving aspect ratio; nearest-neighbour presentation, ordered spatial dithering, 5-bit-like per-channel colour quantisation, contrast and restrained foreground contours. A modern approximation of turn-of-the-century aesthetics, not an emulation of particular hardware or a copy of another game. |
| Natural | Original direct renderer path with full-sized drawing buffer and native canvas antialiasing; no offscreen postprocessing. |

The underlying time of day, weather, controls, collisions, mapped positions, camera and loaded sectors do not depend on presentation style. The interface remains native resolution. The original downtown regression fixture is unchanged.

## Implementation

`src/presentation.ts` owns a reusable offscreen colour/depth target and one fullscreen pass. Camera projection inversion reconstructs view-space position from the depth texture; eight nearby samples estimate small-scale contact occlusion and fade it with camera distance. The shader excludes background sky pixels, avoids extending occlusion over large depth discontinuities, and uses deterministic source-pixel dithering with no temporal noise. All grading is original and applied before display conversion; retro quantisation follows display conversion. Half-float HDR is used when supported, otherwise the offscreen colour target uses unsigned bytes (limited highlight range). Natural bypasses and releases the target. Render targets resize on demand, are released on style changes and disposed when the scene is left. Native output size and per-pass work are exposed in canvas diagnostics.

This is an approximation of screen-space contact shading, **not** baked lighting, ray tracing, or a complete physically accurate SSAO implementation. Thin silhouettes, transparent layers, and distant geometry are inherently less reliable in depth-based effects. Cinematic uses up to four samples only when both the chosen colour format and depth format support them, plus a lightweight edge soften; natural remains available for a different quality/performance trade-off. No measured desktop FPS or mobile performance claims are made. 

## Streetscape

The bounded service apron planner adds gravel loading approaches and concrete thresholds for source-tagged industrial and commercial buildings. It samples the full strip width along the approach and checks nearby building footprints, road clearance, mapped water, tree locations, terrain slope and the owning cell. It stops before the road or uses a short local hardstand, rather than inventing a complete driveway across a parcel. These are illustrative ground surfaces, not surveyed driveways or collision objects. Existing heritage meshes and geographic data stay unchanged.

## Verify

```sh
npm ci
npm test
npm run build
npm run preview
```

Automated tests cover permitted styles, resolution caps/aspect and safe service approaches, alongside prior town, appearance, atmosphere and streaming tests. Actual browser comparisons share the same courthouse viewpoint and solar time. Use Natural to compare the unchanged rendering path. Select Retro 2000 for a more nostalgic experience at street level.
