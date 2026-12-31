# M32 — Historic downtown landmarks (v0.32.0)

Two mapped Amherst buildings receive distinct original exterior treatments. The map and terrain snapshot, building footprints, source elevations and source height fields, road network, trees, controllers, streaming and save identity are unchanged. The work reuses the existing material and instance batches.

## Amherst Armoury (Acadia Street)

The [Parks Canada federal heritage designation](https://www.pc.gc.ca/apps/dfhd/page_fhbro_eng.aspx?id=3734) records a 1915 building with a stone entrance block, two towers, three-arch arcade and balcony, buttressed brick drill hall, multi-pane windows and a gambrel roof. The new original model uses those characteristics, not a photo texture or measured elevation.

- The source's four-corner polygon is used directly for every mass surface through bilinear interpolation. The Acadia Street edge is selected from the mapped street network. The four roof planes and closed gable ends represent the brick drill hall behind the flat-roof entry. The major roof is contained within the source 9.2 m height; the interpreted stone tower tops and caps rise above it.
- Limestone-toned masonry, red-brown brick and slate-toned roof share existing textures. Three projecting stone arches, dark inset-look panels, flanking towers, balcony rail and side buttresses share the existing instancing and architectural relief. At mid distance, the major forms persist and fine parts are reduced. Far keeps the two towers, major wall surfaces and roof shape without entry glazing or rail detail.
- The original collision polygon remains the collision boundary. Thresholds and arch shadows are decorative, not enterable interiors. Tower heights, arch dimensions, doorway locations, roof proportions and all façade measurements are artistic estimates.
- A Travel destination is provided on the mapped Acadia-facing side. The existing field-guide entry now describes the authored model and links to the federal reference.

## Dayle’s historic department store

The [2025 Cumberland visitor guide](https://cumberlandcounty.ns.ca/images/Tourism/2025VisitorGuideMap_web.pdf#page=2) identifies the market at 129 Victoria Street as a 1906 historic emporium; [Heritage Trust of Nova Scotia, The Griffin, March 2019, p. 12](https://htnsarchived.ca/pdf_Griffin/2019/Griffin-Vol44.1-Mar2019.pdf#page=12) documents its department-store history. The updated profile retains the exact mapped footprint and named identity.

- The Victoria Street façade uses ten regular bays, two distinct door bays, display glazing with illustrated merchandise, projecting timber frames, base panels, transoms and multi-part cornices. Commercial sash windows (day and lit variants) reuse the existing façade atlas, and the storefront glass reuses the existing shop atlas. The plaque is placed in the fascia rather than overlapping glazing.
- Near and mid use the same opening positions. Mid omits smaller glazing bars, ornamental caps and brackets. Far retains the overall roof mass and parapet. Secondary façades remain the existing original interpretation.
- These are original retail architecture designs; no current shop inventory, actual branding, verified entrance arrangements or exact street-level appearance is implied.

## Measured geometry budgets

An isolated source building is constructed with the complete mobile material set, same data and corresponding LOD, before runtime spatial partition/camera culling. Counts include all its geometry and primitive instances. Batch counts count generated meshes, not GPU driver timing.

| Model | LOD | M31 triangles | M32 triangles | M31 batches | M32 batches |
|---|---|---:|---:|---:|---:|
| Dayle's | Near | 23,763 | 22,377 | 4 | 6 |
| Dayle's | Mid | 15,589 | 13,101 | 4 | 6 |
| Dayle's | Far | 133 | 133 | 3 | 3 |
| Armoury | Near | 712 | 2,992 | 4 | 5 |
| Armoury | Mid | 270 | 1,852 | 4 | 5 |
| Armoury | Far | 14 | 124 | 2 | 4 |

Dayle’s near geometry falls 5.8% and mid geometry 16.0%. Two more potential batches accommodate the shared window and storefront materials. Replacing the Armoury’s previously generalized model adds 2,280 near triangles, with under 3,000 total near-model triangles, and gives it a landmark silhouette at far distance. This is a visual upgrade rather than a claim of a universal FPS gain.

Matched actual production WebGL view at Dayle’s: mobile High, 1100 × 700 internal resolution, position (81.20, -211.34), 14:30, clear weather, local motion activity disabled, loading settled. M31 rendered 363,354 triangles / 224 calls; M32 rendered 362,006 triangles / 225 calls. M32's Armoury front view renders 557,439 / 242 with identical profile settings at (369.93, -37.65). Dayle's dusk Balanced view uses 812 × 516 internal rendering resolution: 360,866 triangles / 224 calls. Old Post Office regression view remained exactly 454,668 triangles and 315 calls in both releases. These are whole-frame renderer diagnostics including surrounding scenery. All four production views settled with no pending tiles, no loading errors and no browser page errors.

## Captures

- [M31 Dayle's before](docs/m32-before-dayles.jpg) / [M32 Dayle's after](docs/m32-dayles.jpg)
- [M32 Dayle's dusk, Balanced](docs/m32-dayles-dusk.jpg)
- [M32 Armoury front, High](docs/m32-armoury.jpg) / [M32 Armoury elevated photo mode](docs/m32-armoury-roof.jpg)
- [Old Post Office regression view](docs/m32-post.jpg)

## Verification and distribution

- 167 Node tests passed; the final sign placement was also retested with the seven material-craft and new landmark tests. Production TypeScript/Vite build passed.
- Standalone GLB export now covers nine named landmarks, including the armoury. Run `npm run models` to regenerate editable source-based geometry; the exported GLBs omit runtime procedural textures.
- Android controller APK v0.32.0 (320), Android 8+ / target SDK 34. Same signing key as M31. Signed APK verified with SHA-256 digest beside it.
- No physical Android phone, frame-time profiling or hardware controller compatibility tests were available. No Google Street View imagery, photos, measured façade drawings or surveyed details were accessed or embedded; reference research was based on the linked public heritage descriptions.
