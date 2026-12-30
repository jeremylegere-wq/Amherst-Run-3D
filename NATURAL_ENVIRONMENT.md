# Milestone 29 — Natural environment and lighting (v0.29.0)

The next visual iteration replaces the conspicuous isolated crown lobes with original continuous tree silhouettes and enhances the lighting and near-ground surface detail. It preserves the same 397,207 accepted regional tree locations, measured height values, 6,591 building footprints and road geometry; it does not infer new tree locations or change collision radii.

## Models and rendering

- Four inferred forms (rounded, spreading, upright and conifer) each use one instanced crown and one connected, tapered, branched wood model per near/mid tree. The crown covers a bounded normalized volume without detached opaque spheres. Original alpha-tested leaf/needle sprays are shared across the town (256 px mobile, 512 px desktop). Stable rotations and hues distinguish trees; the lower-detail meshes maintain the same base, scale and form.
- Far mobile trees still use four-triangle crossed-card impostors. Existing tile streaming, hysteresis, culling, geometry compaction, and shared materials remain in place.
- Near trees have terrain-following soft contact shading where the road, building and yard clearances allow it. This does not require enabling a real-time shadow map on Balanced.
- More natural grass blades and ground variation within a fixed 720-tuft mobile pool (three blades per tuft; Economy remains cheaper). Ground detail avoids the existing roads, paths, driveways and buildings.
- Clear daylight has cooler sky colour, warmer sun and better directional cloud shading, with adjusted distant haze. Fog and golden-hour settings remain selectable. Mobile High enables near real-time shadows; Balanced omits them.

## Verification and measurement

The following results compare the previous renderer and the new renderer in one real woodland tile (t6-22, 139 source trees), using the same geometry-counting test and terrain. The legacy branch in the test is an equivalent M28 model with the current clearance exclusions. These are total tile triangles and mesh submissions, not frame rate.

| Profile | Triangles | Mesh submissions |
| --- | ---: | ---: |
| M28-style mobile near | 29,881 | 14 |
| M29 mobile near | 29,243 | 18 |
| M29 mobile mid | 11,504 | 15 |
| M29 mobile far | 2,948 | 4 |

Near tile triangle count falls 2.1%, while the four separate form batches add mesh submissions. At real camera viewpoints the denser grass and per-form batches increase overall submissions, with modest increases in submitted triangles:

| Identical mobile view | M28 triangles / draw calls | M29 triangles / draw calls |
| --- | ---: | ---: |
| Woodland, Balanced clear | 75,173 / 132 | 76,455 / 145 |
| Spring, High clear | 278,129 / 116 | 284,217 / 126 |
| Victoria, High clear | 508,117 / 169 | 517,829 / 199 |
| Woodland, Balanced fog | 75,173 / 132 | 76,455 / 145 |

Actual production WebGL captures were made with headless Chromium/SwiftShader at a 1100×700 viewport (Balanced internally 812×516; High 1100×700), activity and motion off, all required sectors loaded, with no reported page errors. The captures are not phone benchmarks. Low-poly alpha cards remain noticeable in some near canopies and cannot reproduce photorealistic leaves or surveyed species; there is no Street View imagery or model reconstruction, and the tree forms are inferred. Real Android GPU performance and physical controller testing remain outstanding.

[Woodland before](docs/m29-before-woodland.jpg) · [Woodland after](docs/m29-woodland.jpg) · [Spring before](docs/m29-before-spring.jpg) · [Spring after](docs/m29-spring.jpg) · [Victoria](docs/m29-victoria.jpg) · [Woodland fog](docs/m29-fog.jpg) · [Spring golden hour](docs/m29-golden.jpg).

All 154 automated tests passed (four dedicated new tests); production TypeScript/Vite build passed. Signed offline controller APK version 0.29.0, versionCode 290, Android 8/API 26 minimum, target API 34. Signature verified with the same development certificate as M28; original native controller bridge and mappings are unchanged.
