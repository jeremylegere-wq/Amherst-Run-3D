# M4 — Atmospheric Amherst

The geographic data is unchanged. This milestone layers original environmental simulation on the streamed downtown district, independent of the terrain and footprint pipeline. It adds no downloaded imagery or audio files, live weather service, or personal location/time data.

## Controls

Open **Atmosphere** in the top bar to choose an independent simulated time and weather condition. The solar clock is an illustrative late-summer solar path at the pinned map origin's latitude (45.826° N), with a fixed 16° solar declination. It does not represent local standard time, a specific date, the actual sun at the user's location, or observed weather.

- Drag the time slider or select Dawn, Noon, Sunset or Night.
- **Advance time** progresses a simulated day in four real minutes under normal active frame timing. Time pauses before exploration, when the credits dialog is open and while the browser is hidden. Very slow frames are clamped to avoid large simulation jumps.
- **Clear skies**, **Overcast**, **Maritime fog** or **Rain** are independent of the hour, with a smooth ~1.8-second simulation-time blend. Moving clouds, sky/haze, lighting, rain and wetness respond to the selected climate.
- **Animate clouds, wind & rain** freezes or resumes environmental movement. Reduced-motion preference is respected initially. Solar time can still advance independently.
- **Ambient audio** begins off; click Sound off to enable. Original generated wind and rain filtered noise plus occasional brief dry-weather daytime bird-like chirps, mixed quietly; no external assets or microphone access.

## Technical systems

| System | Implementation |
| --- | --- |
| Solar model | Unit-vector solar position in scene axes (east = x, south = z, up = y). Time-dependent palette, sunlight, ambient hemisphere light, dusk/warm horizon and subdued blue moon key. The moon is an artistic opposite-sun disk, not a lunar ephemeris. |
| Sky | Camera-centred procedural sky shader, five-octave cloud noise with wind-driven offset, horizon colour/fog matching, sun/moon glow and a deterministic star field. |
| Weather | Interpolated climate parameters (cloud cover, haze, fog distance, wind, rainfall, wetness and direct light attenuation). Distance fog expands with aerial height. |
| Precipitation | A single camera-relative line-segment buffer, 900 GPU-animated rain streaks, depth tested; disabled in aerial mode. No per-drop CPU entities, collision, splash or real accumulation. |
| Vegetation | Shared near-LOD instanced foliage material with a small world-position-seeded wind displacement in the vertex shader. Far and middle LOD crowns remain still. Wind is visual; shadows are approximate rather than fully animated. |
| Wet surfaces & water | Weather-sensitive roughness and road colour; water normal texture with scrolling UVs and environment-map highlights. These are stylised specular cues and wet-looking surfaces, not dynamic reflections of actual buildings or puddle simulation. |
| Night | Existing lamps become emissive. A fixed maximum of four nearby warm point lights illuminate the street (no per-lamp shadow maps). A deterministic subset of generic façade windows gains warm emission; the pattern is artistic, not actual occupancy. Heritage façades retain their original non-emissive arch glazing. |
| Audio | Local Web Audio synthesis, a looping noise buffer with separate low-pass wind and high-pass rain gains, and short daytime chirps. Created only after a user gesture and suspended on mute. |
| Performance | Streaming and geometry LOD remain intact. Motion uses uniforms rather than rebuilding sectors. Idle animated views are capped to about 12 renders per second; when motion and clock are paused, rendering is again change-driven. Moving viewpoints render on animation frames. Weather/time and shadow-angle updates have bounded frequency. |

## In-engine previews

Actual production-build WebGL captures, same courthouse viewpoint: clear noon (top left), clear night with local streetlight illumination (top right), rain (bottom left) and the atmosphere controls (bottom right).

![Four actual Milestone 4 browser captures](docs/atmosphere-preview.jpg)

## Validation and limitations

The 19 automated tests cover the existing geographic partition, collisions, chunk lifecycle and triangle budget, plus solar path and time wrapping, independent climate states, weather fades, fog ranges, bounded precipitation geometry and the four-light pool. The build remains static and backend-free. A software-WebGL Chromium smoke test loaded all sectors, visited the courthouse, changed solar time, rendered clear day/night/rain, checked four local lamps at night, completed a weather blend, confirmed wetness and rain, advanced the simulated clock, toggled motion and confirmed audio context running/suspended, then entered a 750 m aerial fog view and returned to Victoria Square. Zero page or console errors were observed. The audio check verifies playback state, not audible quality. Desktop hardware GPU timings and subjective audio quality still require real-device testing. No claim of exact real-world atmospheric conditions or physical global illumination is made.

Future atmospheric work: true screen-space/planar water reflection where appropriate, ambient occlusion, weather occlusion under roofs, light-probe/localised soundscapes, richer clouds, wind-responsive branches, seasonality and licensed or user-recorded sounds.
