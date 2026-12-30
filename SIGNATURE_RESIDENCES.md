# M27 — Signature residences (v0.27.0)

Four individually authored architectural studies on existing residential building footprints in Amherst, Nova Scotia. This milestone follows the broader M25 and M26 improvements. It introduces recognizable silhouettes and richer entrance detail without replacing the geographic snapshot or requiring online imagery.

## Where to visit

Open **Travel** and choose one of the four new house studies:

| Study | Street | Distinguishing details | In-engine capture |
|---|---|---|---|
| Queen Anne | Victoria St E | Octagonal roof turret, two dormers, painted accents, broad wraparound verandah | [Mobile High](docs/m27-queen-mobile-high.jpg) |
| Second Empire | Church St | Mansard silhouette, three dormers, decorative cornice, covered entry | [Mobile High](docs/m27-mansard-mobile-high.jpg) |
| Classical Revival | Church St | Gabled roof, central dormer, pedimented entrance and broad verandah | [Mobile Balanced](docs/m27-classical-mobile.jpg) |
| Maritime vernacular | Spring St | Blue-gray clapboard, twin gabled dormers, shutters and railed verandah | [Mobile Balanced](docs/m27-maritime-mobile.jpg) |

The screenshots are actual production WebGL renders, captured with a mobile profile in headless Chromium using software rendering, daylight/clear weather, and moving activity temporarily disabled for consistent views. High captures use 1100 × 700 rendering and local sunlight shadows; Balanced captures use 812 × 516 with dynamic shadows off. These are not concept illustrations or device benchmarks.

## Architectural sources and limits

The models are original interpretation studies, inspired by the architectural vocabulary documented in the Canadian Register of Historic Places:

- [Moffatt House, Amherst (15306)](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=15306) — Second Empire mansard roof, cornice and window details.
- [Victoria/Hewson House (8257)](https://www.lieuxpatrimoniaux.ca/en/rep-reg/place-lieu.aspx?id=8257) and [Pugsley House (15656)](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=15656) — Queen Anne heritage references.
- [Grove Cottage (8298)](https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8298) and [Elmwood (8255)](https://www.lieuxpatrimoniaux.ca/en/rep-reg/place-lieu.aspx?id=8255) — heritage residential form, entry details and roof ornament.

The inherited building footprints are real geospatial anchors, but lack verified property addresses and surveyed elevations/façades. These four selected footprints are **not identified as the registered heritage properties**. The front orientation, window layout, roof profiles, colors, trim, foundations and verandah details are authored inferences. No Google Street View image, texture or 3D geometry was copied or used, and this milestone is not a building-by-building photographic reconstruction.

## Implementation

- Exact footprint-centroid keyed profiles, each with its own palette, roof shape, front edge, opening and porch plan.
- Roof geometry fits the inherited footprint and height envelope. Eight dormers sample the actual roof triangles; the octagonal turret is bounded by the footprint and roof height.
- Verandah plans check openings, ground clearance, nearby geometry and road corridors; the Queen Anne study has a side return. Porch posts are included in obstacle checks. Generic inferred frontage furniture is excluded from these studies.
- Cornices, brackets, decorative shingles, window planes and roof details share material batches and a reusable original shingle texture. Mid detail retains the modeled porch/dormers; far detail omits these smaller parts while retaining the dominant roof silhouette and turret.
- Four deterministic source-road-adjacent travel viewpoints check the source terrain, other footprints and trees for clear sightlines.
- Existing world data, controller controls, offline asset loading and previous mobile optimization settings are retained.

## Verification

- Production build succeeds; 145 automated tests pass. Actual tile tests verify all four models across near, mid, far tiers; all eight dormers, one turret, four porches and one wraparound side return are generated.
- Example real Queen Anne sector (local buildings/roads/terrain/vegetation included): near 98,143 triangles / 33 draws; mid 47,531 / 24; far 19,815 / 14. These are sector totals, not counts for the house alone.
- Existing woodland test remains: desktop near 123,305 triangles, mobile near 29,881; desktop far 4,930, mobile far 2,948. These are geometry workload measurements, not demonstrated FPS.
- Full-world mobile-profile captures load all four viewpoints without JavaScript or sector loading errors. Balanced views report 325,103–388,528 triangles and 134–138 draws for the rendered scenes; High views report 504,459–579,066 and 163–229 draws, including local shadows. The locations differ, so this is not an isolated settings comparison.
- Android controller APK: versionCode 270, versionName 0.27.0, minimum Android 8.0 / API 26, target API 34. It is signed using the same development certificate as v0.26.0. The package and signing certificate were checked with Android build tools.
- Controller regression tests pass. Actual Android hardware, Bluetooth/USB controllers, install/upgrade behavior and frame rates have not been independently measured on a physical device.

Next direction: extend the signature building vocabulary into a connected residential block; improve streetscape, landscaping, surface appearance and material lighting at street level while preserving the mobile performance budget.
