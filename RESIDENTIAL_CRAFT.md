# M26 — Residential relief and lightweight foliage (v0.26.0)

This milestone continues the original Maritime-inspired art direction described in
[MODERN_STREETSCAPE.md](MODERN_STREETSCAPE.md). The road network, surveyed footprint
polygons, terrain, inherited height envelope, existing landmark models and accepted
LiDAR tree anchors are not replaced. All details are original authored/procedural
interpretations. No Street View imagery, Google map tiles or photo-derived geometry
is included, and the new viewpoint does not claim the building has a real bay window.

## Architectural detail

- Three-sided projecting bay windows with separate sash panels, sided bases, trim
  and small sloped roof caps. The 67 geometrically eligible plans are candidates,
  not a claim about actual Amherst bay windows or even 67 placed extensions.
  The renderer checks clear exterior space, ground, roads, water, rail, trees and
  neighbouring footprints. Existing doors, porches, upper windows and wall boundaries
  remain clear. The same bay shape renders in near/mid; far retains the surveyed shell.
- Front casings gain raised sills, classical/Victorian window heads and selectively
  painted vernacular shutters. Existing tile batches and trim sheets are reused.
- Residential planting islands have mulch, clusters of shrubs and small flowers.
  3,619 candidate locations are possible before spatial/terrain clearance; up to two
  per eligible house are attempted in the near tier. These are not inferred property
  lines, surveyed gardens or a botanical inventory. Existing entrance and frontage
  furniture placement now share the current house opening planner.
- New travel entry: **Victorian residence study · Wellington St**. The build-time
  selector identifies a road-adjacent original footprint with a viable architectural
  plan, keeps the player camera out of traffic, buildings and water, and checks
  sightline and tree clearance. The style, finish and bay remain artistic interpretations.

## Mobile foliage and performance

Near mobile broadleaf crowns now use a shared 256-pixel procedural alpha-tested
texture and ten short intersecting sprays (20 triangles), along with a recessed
low-poly core. Evergreen crowns use four shared crossed sprays (8 triangles).
These original textures bake leaf clustering and tonal variation, not literal
photogrammetry. The leaves still use existing wind and light uniforms. The lower
distance tiers, crossed-card far impostors, mesh attribute compaction, tile
frustum/occlusion culling, batching, pixel caps, audio synthesis, bounded caches,
offline data and native Android/standard browser gamepad support remain intact.

The repeatable geometry test for woodland tile `t6-22` (139 source trees):

| Tier | Desktop | Mobile | Mobile reduction |
|---|---:|---:|---:|
| Near | 123,305 triangles / 15 mesh calls | 29,881 triangles / 14 mesh calls | 75.8% fewer triangles |
| Far | 4,930 triangles / 4 mesh calls | 2,948 triangles / 4 mesh calls | 40.2% fewer triangles |

This is a geometry budget test against the current desktop near/far versions,
not a device frame-rate measurement or a claim that M26 is faster than M25.
The additional mobile leaf texture/alpha-test and detail work can cost GPU time.
Balanced remains default; High/Ultra trade performance for sunlight shadows.
The desktop browser hardware/software renderer and alternative render configurations
can differ from real Android hardware.

## Actual production WebGL captures

These are unretouched renderer captures with interface hidden, taken with the mobile
profile and daylight at 14:30, in the same built web assets packaged into the APK.
The three camera visits reported zero sector-load errors and no JavaScript exceptions.

| Scene | Quality | Backbuffer | Triangles | Calls |
|---|---|---:|---:|---:|
| Wellington St | High | 1100 × 700 | 610,762 | 227 |
| Academy St | Balanced | 812 × 516 | 509,554 | 214 |
| Woodland edge | Balanced | 812 × 516 | 75,173 | 132 |

![Wellington St residential study](docs/m26-residence-mobile-high.jpg)

![Academy St](docs/m26-academy-mobile.jpg)

![Woodland edge](docs/m26-woodland-mobile.jpg)

## Build and regression evidence

- `npm run build` and `npm test`: 142 tests pass, including existing native bridge
  and browser input/gamepad logic, sector performance, collision, original source
  data coverage and new architecture plans.
- Signed and zip-aligned APK for Android 8+ (minSdk 26, targetSdk 34), package
  `com.amherstrun.game.controller`, version code 260/version name 0.26.0.
  Signature schemes v2/v3 verified, and same local development certificate as M25.
- Complete world remains offline: 6,591 mapped buildings, 397,207 accepted source
  tree locations and 1,620 sectors.
- A physical Android device and actual Bluetooth/USB controller were not available
  for this build, so install/run FPS and real controller pairing require device testing.
  The native wrapper is unchanged except for the version fields.
- Drawn residential surfaces remain stylized, while the real architecture is more
  varied. Further individually modeled source-specific assets and lawful direct
  visual reference data are needed for greater fidelity. The biggest next steps
  are roof/gable variety, detailed cornices and bespoke façade studies.
