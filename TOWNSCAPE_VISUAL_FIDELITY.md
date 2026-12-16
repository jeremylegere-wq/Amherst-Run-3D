# M14 — Townscape visual fidelity and architectural coherence

Version 0.14.0 develops the ordinary building stock rather than increasing the map area. The existing surveyed terrain, road and rail geometry, building footprints and height attributes, woodland, accepted trees, district field and six-stop trail remain unchanged.

## Residential roof silhouettes

The pinned source conversion previously flattened complex non-quadrilateral footprints. It cannot resolve their roof planes from the inherited height attributes. For 241 eligible buildings, the renderer now interprets a compact cross/hip-like roof **inside the previous height envelope**:

- 5–16 footprint vertices, 52–255 m², 4.3–9.5 m height, previously flat.
- Explicit residential tags, or an unnamed generic footprint of a plausible scale in the inferred residential district.
- Authored landmarks, named ambiguous buildings, commercial, industrial and other explicitly classified structures are excluded.
- An illustrative rise is bounded by 2.35 m, 29% of the inherited height and a footprint-area term. The eave height is reduced accordingly; the resulting roof never extends above the original massing envelope.
- Shared triangulation and a continuous distance field over the actual polygon preserve recesses and wings. Boundary vertices terminate at the eave, including concave outline edges. Five subdivisions per source triangle are constant across near/mid/far tiers, avoiding changing roof silhouettes with distance.
- Inherited quadrilateral gable/hip roof shape, ridge axis and rise are retained. The old radial eave projection is replaced with thin edge-following fascia at near and mid detail. Existing authored landmarks retain their independent architecture.

The 241 roofs are **inferred geometry**, not new LiDAR roof-plane measurements. The source height and footprint records are not rewritten. The inherited quadrilateral roof-height convention is unchanged.

## Roofing and exterior finishes

Roof UVs follow the longest footprint edge (and the inherited across-ridge orientation where applicable). Materials remain original procedurally generated, with no photographic images or borrowed game assets:

- Shingle courses on ordinary residential roofs.
- Ribbed metal on pitched industrial buildings.
- A low-reflectance, weathered membrane on flat civic, commercial, industrial and general larger buildings.
- Inward coping on eligible flat roof outlines. Equipment rectangles are tested within the actual polygon and against prior equipment. Tagged commercial/industrial roofs can receive illustrative skylights, vents and compact mechanical plant. These fittings may add up to 0.69 m above the inherited flat roof, but are not new survey measurements.
- Solid trim uses batched instances. Near/mid detail can show roof equipment; far retains the coping silhouette and omits equipment.

## Storefronts and industrial works

Commercial façades use coherent fascia bands, display-window framing, original restrained abstract glazing and bounded sloping fabric awnings. The renderer rejects the projecting shade if it approaches a neighbouring footprint or mapped carriageway; close tier uses seeded alternating fabric colors, middle tier simplifies to one tone. No invented brand logos or actual interiors are rendered.

Industrial façades with sufficient wall length receive up to five independently framed service openings, sectional-door relief, horizontal ribs and clerestory windows that do not overlap the garage openings. Sixteen eligible source-classified industrial buildings have multi-bay fronts. The number or position of actual loading doors and the presence of rooftop equipment are not surveyed; these represent an interpretation, not current business activity. Existing service approach and frontage planners use the new bay spacing to keep decorative pallets clear of openings.

## Architecture studies and camera

Three generated roadside viewing positions are available from the Travel selector:

| Study | Source location |
| --- | --- |
| Residential roof study | Russell St |
| Storefront study | Havelock St, mapped Old Warehouse Cafe footprint |
| Industrial works study | Anson Ave |

They use the same source spatial and road index and accepted tree checks. These are viewpoints, not new field-guide discoveries. Previous 25 discoverable locations and their browser-stored progress remain.

Open Photo mode and choose **Roof view** to raise the independent camera by 12 m relative to its anchor and tilt it toward the building. Reset view restores the original frame; exiting photo mode leaves the player and streamer location unchanged. The camera still permits manual adjustment.

## Validation and performance

Seven new regression tests cover source envelope, stable triangulation, bounded roof accessories, UV orientation, canopy/bay geometry, study viewpoints, actual tile mesh tiers, and elevated photo camera. All 79 tests pass. TypeScript and Vite production build pass.

The same representative regional sector triangle test reports:

| LOD | M13 | M14 |
| --- | ---: | ---: |
| Near | 362,994 | 368,040 |
| Mid | 63,536 | 67,688 |
| Far | 19,063 | 22,015 |

This is a deterministic mesh budget, not a frame-rate benchmark. The extra distant vertices retain modest roof detail. Far remains approximately 6% of near geometry. The earlier performance presets, procedural textures, decoded sector cache and eviction logic are unchanged. Software-rendered browser checks validate visuals, travel, photo controls, field guide and Retro 2000. Physical GPU performance is not measured.

No new external geodata or exact architecture has been claimed. The ordinary building stock is still generalised; complex roofs and service details are interpretations. A production bundle-size warning from Vite remains (build succeeds).

## Next milestone

M15: cohesive street-scale atmosphere, road and pavement material refinement, finer vegetation and ground cover, and an optional repeatable frame-time profiling workflow for physical hardware.
