# M25 — Maritime streetscape and modern Android presentation (v0.25.0)

## Reference research and provenance

The visual direction was informed by a manual look at the public
[Google Street View panorama around Academy Street, Amherst](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=45.8308536,-64.2032229).
The reference is used for general visual context only: pale horizontal siding, shingled roofs,
painted window casings, raised entrances, small covered porches, mature street trees and lawns.
No panorama, screenshot, Google map tile, photo-derived geometry, or Google texture is saved
or distributed with this game. The underlying positions, roads, footprint polygons, elevations,
source height attributes and tree anchors remain the project's existing open-data snapshot.

Additional written architectural context:
- [Town of Amherst Planning Advisory Committee agenda, April 7, 2025, §5.7.2](https://www.amherst.ca/documents/council-agendas/committee-agendas/planning-advisory-committee-meeting-agendas/2025-planning-advisory-committee-meeting-agendas/6219-20250407-agenda-pac/file.html#page=173) — Maritime vernacular, Victorian, Classical Revival and Queen Anne Revival residential building traditions.
- [Canadian Register: Elmwood](https://www.lieuxpatrimoniaux.ca/en/rep-reg/place-lieu.aspx?id=8255) — classical composition, pilasters, returned eaves and framed entry.
- [Heritage Guide: Victoria](https://heritageguide.ca/177-victoria-street-east-amherst-nova-scotia) — asymmetry, contrasting surfaces, verandahs and multi-pane windows.
- [Heritage Guide: Moffatt House](https://heritageguide.ca/96-church-street-amherst-nova-scotia) — ornate window hoods and decorative eaves.

Names of housing families in this milestone describe original design templates, **not observed or
verified building-by-building classifications**. The actual housing stock is more varied than the
game and will need licensed/user-owned reference photos or a lawful open-data survey for exact
individual reconstructions. Street View is not an in-game dependency.

## Implemented

- 3,256 ordinary houses receive one of five seeded design families: 1,043 vernacular, 887
  bungalow, 90 Victorian-inspired, 832 classical-inspired and 404 simple. Source-tagged finishes
  and authored landmark models retain priority. No real occupancy or house identity is inferred.
- 123 additional previously flat, simple convex residential shells receive compact six-triangle
  hip roofs, strictly within their original height envelope. The existing 241 complex inferred
  roofs and inherited pitched roofs remain; no surveyed footprints are moved.
- Original 40-cell window and entry trim atlas: 16 day sash options, 16 matching illuminated
  options and eight door designs. It includes casing, rebated glazing, panel relief, privacy
  patterns and multipane sash. Near and middle tiers reuse the same panels, and far omits them.
- Grounded foundation bands, modest attic casements in sufficiently large existing gables,
  bounded entrance platforms, steps, sloped porch roofs, columns and railings. Outdoor
  projections must pass building, terrain, road, water and tree clearance checks; they are
  illustrative and not independently surveyed.
- Updated neutral-painted siding and shingle texture maps, palette, grass, landscape colors
  and actual directional sun positioning on mobile. More realistic daylight at 14:30 is the
  starting scene; the existing time controls remain.
- Natural mobile retains the hard pixel cap and no screen-space postprocessing. A 720-instance
  maximum, three-blade local grass mesh and inexpensive near tree silhouette cards enrich the
  foreground. A small baked contact gradient anchors house walls to the ground.
- Balanced/Economy avoid dynamic sun shadow maps. Mobile High enables 1024² local shadows and
  Ultra enables 2048² while at street-level or low altitude. Those options are costlier: when
  rendering shadows, the custom mobile visibility pass yields to native frustum culling so
  off-camera casters can remain. Select Balanced again if frame rates drop.
- New Travel destination: **Residential architecture · Academy St**, selected from the existing
  source road index and footprint geometry, not from the Street View camera position.
- Offline controller and touch gameplay, field guide, roads, terrain, streaming, and Android
  package identity are retained. This build is signed using the existing v0.24 controller key.

## Render checks

Actual software-WebGL screenshots, with HUD hidden only for documentation:

| v0.24 Balanced, 14:30 | v0.25 Balanced, 14:30 |
|---|---|
| ![Before](docs/m24-house-mobile.jpg) | ![After](docs/m25-house-mobile.jpg) |

[Academy Street, mobile High with local shadows](docs/m25-academy-mobile-high.jpg).

139 automated tests pass, including all original controller, geospatial and LOD regressions;
new tests verify deterministic facade bounds, atlas UVs, safe roof envelopes and the mobile
grass limit. TypeScript and production Vite build pass (existing chunk-size warning remains).
The Android APK has v2/v3 signatures and passes alignment checks.
A same-view headless WebGL check in Natural/Balanced with 14 resident sectors recorded
583,514 triangles and 256 draw calls before, versus 583,183 triangles and 273 calls after.
This is a single render workload sample, not a physical-device FPS benchmark. More expensive
High/Ultra shadow rendering remains optional. Modernized rendering is still procedural and
not photorealistic; exact-house modelling, higher-resolution foliage and scene-level road/yard
materials remain future work.
