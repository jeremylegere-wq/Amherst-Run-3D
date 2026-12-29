# M23 — Android and mobile performance (v0.23.0)

For the latest controller-enabled APK, see [GAMEPAD.md](GAMEPAD.md). This document describes the original M23 build; the mobile rendering profile remains in the controller edition.

## Install and play

- Download [Amherst-Run-3D.apk](artifacts/android/Amherst-Run-3D.apk) from GitHub using the raw download button.
- Android 8.0 (API 26) or later, a current WebGL 2-capable Android System WebView and OpenGL ES 3 hardware are required. Open the APK, allow the browser/file manager to install this APK when prompted, then launch **Amherst Run 3D**.
- This is a self-signed development/sideload APK, not a Play Store release. Future APKs need the same signing key for an in-place update. Uninstalling a differently signed build also removes local game data.
- The APK bundles the real Amherst geospatial snapshot (1,620 sectors, 6,591 buildings and 397,207 accepted tree anchors). No network permission or remote web page is needed. Walking, driving, exploration, field guide, routes, weather, time and aerial views use the existing TypeScript game engine. Photos and benchmark JSON export into Downloads/Amherst Run on Android 10+; older Android receives app-specific files.
- Landscape orientation. Tap the arrow pad to move or steer, drag the view to look, and use the +/− altitude buttons in aerial view. Use the map and travel selector to visit landmarks. The mobile profile starts in **Natural / Balanced**. Choose Economy in Atmosphere → Render quality for the smallest pixel budget.

## Mobile vs. desktop

Desktop keeps the M22 High Fidelity/High default, with its existing shaders and detail. The app forces the mobile profile via its private local HTTPS asset origin; the web build also chooses it for coarse pointer devices. Append `?mobile=1` / `?mobile=0` to the web URL to select the mobile / desktop engine for comparison. Mobile preferences are kept separately.

| Mechanism | Implementation and limits |
|---|---|
| Frustum culling | Existing per-mesh culling plus a cached world-space bound per mobile sector. Whole out-of-view sectors skip scene traversal; simulation and collision are independent. |
| Occlusion culling | Mobile CPU culling for compact static meshes. All eight corners of the real mesh bound must fall behind a single, actual opaque building-wall quad with a safety inset. Large batches and terrain remain visible; no speculative occlusion or GPU queries. |
| Draw call batching | Existing per-material surface/instance batches, plus merging compatible identity-transform opaque meshes in their own group. Mobile domestic atlas glazing avoids duplicated near-window geometry. Shared materials and existing pooled actor instances are retained. |
| Level of detail | Mobile enter/exit thresholds are 75/105 m near, 200/260 m mid, 525/625 m walk stream range; altitude-aware aerial range up to 1,600 m. One sector build per tick, two payload fetches, a smaller bounded decoded cache. Mobile nearby trees use the compact mid tree plan, simpler crown mesh and no layered needle sprays. |
| Billboard impostors | Far broadleaf and conifer trees use original alpha-cutout, cross-card impostors: four triangles per tree, with source anchor and height preserved. Cards are two fixed perpendicular planes, not dynamically camera-facing sprites. |
| Light baking | Mobile uses inexpensive baked wall-foot vertex tint and existing baked tree contact shading with dynamic sun/ambient colors. It avoids the live directional shadow-map pass entirely. This is approximate contact shading, not a baked global-illumination/lightmap pipeline. |
| Object pooling | Existing fixed-capacity moving actor meshes, rain and lamp pools; less active traffic and fewer simultaneous synthesized voices. Decoded sector payload cache is bounded; GPU tile groups are still disposed on eviction rather than pooled. |
| Mesh quantization | Normal components become normalized signed 8-bit values; linear RGB in the 0–1 range becomes normalized unsigned 8-bit. Position, UV, index and out-of-range colors are unchanged to prevent terrain cracks or loss of precision. |
| Trim sheets | Existing original domestic/storefront atlas cards retained and favored on phone, avoiding duplicated box glazing. No new universal trim-sheet UV unwrap. Material textures generated at 256px instead of 512px on mobile; mobile skips bump/roughness maps and multi-scale texture taps. |
| Tree shaking | Existing Vite optimized production ESM build and minification removes unused exports; Three.js remains its main JS dependency. No extra Android runtime library; the native shell uses platform WebView. |
| Audio synthesis | Existing original Web Audio effects, two pooled traffic voices on phone instead of four, plus player voice. Visibility pause and sound toggle remain. No recorded audio assets. |
| Procedural generation | Existing seeded and pinned real geography; generated compact cards, local materials, vegetation and details. All map sectors remain in the APK. Rendering is simplified, not geographically substituted. |

Mobile resolution budgets: Economy/Balanced use up to 960×540 nominal pixels scaled by 0.72/0.90; High up to 1280×720 and Ultra 1440×900. No default postprocess, MSAA request on the canvas, HDR environment capture or dynamic shadow map. The other styles are available but their post-processing can cost more. M22 High Fidelity foreground grass/cloud/glazing enhancements are disabled in the mobile profile even if Fidelity is selected.

## Verification and measurements

The signed APK was built with Android platform 35/build-tools 35.0.0 and verified by apksigner (v2/v3), zipalign, package badging and ZIP CRCs. The APK manifest uses package `com.amherstrun.game`, versionCode 230, versionName 0.23.0, targetSdk 34 and no requested permissions. 1,620 sector payloads in the archive were checked against the packaged manifest. SHA-256 is in [Amherst-Run-3D.apk.sha256](artifacts/android/Amherst-Run-3D.apk.sha256).

Measured geometry counts (real woodland tile t6-22, 139 mapped trees; counting all triangles and mesh calls in the constructed sector before view culling; not FPS):

| LOD | Desktop triangles | Mobile triangles | Change | Mesh calls |
|---|---:|---:|---:|---|
| Near | 123,305 | 27,925 | −77.4% | 15 → 13 |
| Far | 4,930 | 2,948 | −40.2% | 4 → 4 |

127 automated tests cover existing behaviour and the seven mobile-specific regression cases, including the measured woodland example, hysteretic LOD, quantization, batching, culling and impostor topology. The TypeScript and Vite production build passed; Vite's pre-existing large bundle warning remains.

Offline asset-origin smoke test: headless Chromium (SwiftShader/software rendering) loaded the APK's packaged web files. Victoria Square settled all 14 requested sectors with no JavaScript errors, 7 whole sectors frustum-culled, 1 compact mesh occluded, and an 864×486 backbuffer at Balanced. Screenshot capture after Start timed out; full mobile interaction and actual Android WebView still require device testing. Software timing is not a hardware benchmark.

**Not measured:** Android launch, actual device frame pacing, battery, thermal throttling, and hardware GPU FPS. Use Atmosphere → Benchmark at a settled view and export JSON to compare performance on the same device/settings. A geometry reduction alone does not establish a measured FPS improvement.

## Build locally

Linux/macOS with Node 24, Python 3, Java JDK (17 or 21), Android SDK platform 35 and build-tools 35.0.0, `zip` and `keytool`:

```sh
export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
sdkmanager "platforms;android-35" "build-tools;35.0.0"
./scripts/build_android.sh
```

Default output: `artifacts/android/Amherst-Run-3D.apk`. Rebuilds web assets from the pinned source data and packages them under an offline HTTPS origin in a hardware-accelerated Android WebView. The default signing key is created once outside the repository at `~/.android/amherst-run-debug.jks`. Preserve your own key between builds. Supply `ANDROID_KEYSTORE`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` for an existing key; do not commit keys. A manually triggered Android GitHub Actions workflow builds and uploads a test APK artifact; that runner's test signing key is not the original APK's key.
