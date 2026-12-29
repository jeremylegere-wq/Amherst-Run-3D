# M24 — Gamepad support (v0.24.0)

**[Download the controller APK](https://github.com/jeremylegere-wq/Amherst-Run-3D/raw/main/artifacts/android/Amherst-Run-3D-Controller.apk)** (Android 8.0+, Android System WebView with WebGL 2).

Pair your Bluetooth gamepad through Android Settings or attach a USB-C controller. Start **Amherst Run 3D Controller** and press any button if necessary to detect the controller. The footer changes to **Controller connected**; select it, or press Start/Options, for the controller menu. No Internet or Bluetooth permissions are requested: Android itself owns pairing and delivers standard HID button, stick and trigger events.

The Android native bridge consumes Android gamepad and joystick events directly, independent of whether a particular Android System WebView exposes the browser Gamepad API. On desktop/web, the engine uses the standard browser Gamepad API. Xbox- and PlayStation-layout controllers, USB-C phone controllers, and third-party Bluetooth/USB HID controllers are intended to work when the OS exposes their gamepad layout. Devices that offer multiple connection/mapping modes should be set to Android/HID or a recognized standard controller mode. Generic mappings can vary; individual models have not been physically tested.

## Controls

| Standard / PlayStation | Walking | Driving | Aerial / photo |
|---|---|---|---|
| Left stick / D-pad | Analogue move | Steer; stick up/down alternative throttle/reverse | Pan / move |
| Right stick | Look | Momentary free look | Look |
| A / Cross | Start, discover or confirm | Confirm in menus | Confirm; capture photo |
| B / Circle | Close menu | Brake or close menu | Back / exit photo |
| X / Square | Enter car | Exit car | Enter only after returning to street |
| Y / Triangle | Aerial view | Aerial view | Street view / toggle photo interface |
| RT / R2 | — | Analogue accelerate | Narrow photo lens |
| LT / L2 | — | Brake while moving forward; reverse when stopped | Widen photo lens |
| LB / L1 | — | — | Lower altitude |
| RB / R1 | — | — | Raise altitude |
| Left stick click / L3 | Sprint | — | Faster photo movement |
| Right stick click / R3 | Photo mode | Cycle chase/wide/hood camera | Photo mode / exit photo |
| View/Select / Share | Field guide | Field guide | Field guide |
| Start / Options | Controller menu | Controller menu | Controller menu |

In menus, use D-pad or left stick up/down to focus controls; left/right adjusts select lists and sliders. A activates buttons and checkboxes. B closes the current menu. The controller menu gives access to landmarks, field guide, travel, vehicle mode, photo mode, reset, and Atmosphere/graphics settings.

The touch pad automatically hides while a controller is connected to give a clearer view. Use **Show touch controls** in the controller menu to keep both input methods visible; disconnecting restores touch controls. Keyboard and mouse behavior remains available.

## Input architecture

- Android `AndroidGamepad.java` handles `KeyEvent` and joystick `MotionEvent` at Activity dispatch, standardizes button codes, both stick pairs, D-pad hats and analogue triggers. Standard Android button codes plus generic numbered aliases are handled. Latest deliberate native input can select the active gamepad; idle drift does not select another player. One player/controller is active at a time.
- The read-only `AmherstGamepad.snapshot()` bridge is scoped to the packaged offline WebView. Native button press counters preserve momentary taps between rendering frames. A cached snapshot avoids repeated native serialization when input doesn't change.
- `src/gamepad.ts` handles shared standard layout, radial deadzones, analogue magnitude, bounded menu repeat, input edge detection, disconnect/focus transitions and browser polling.
- Walking and driving reuse original terrain/collision and vehicle integration. Vehicle throttle now scales its target speed proportionally, rather than treating a partially held trigger as full speed. The right stick glances without steering the car.
- No change to the mobile sector geometry, geographic snapshot, performance profile or desktop visual options.

## Installation and signing

The controller edition installs separately as `com.amherstrun.game.controller` (label **Amherst Run 3D Controller**) so it can coexist with the original M23 app. Its previous signing key was not available in the restored build environment; this avoids asking users to uninstall an existing app or losing its saved field-guide discoveries. The original 0.23.0 APK remains in the repository. Separate app data means old discoveries do not automatically migrate to the controller edition.

The updated build script preserves its own local development key in ignored `android/.signing/amherst-run-controller.jks`. Keep that private key outside version control for future in-place upgrades, or supply your own key using the existing `ANDROID_KEYSTORE`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` settings. No private signing key is in GitHub. CI artifacts use a fresh development key unless configured otherwise.

## Validation

- 134 automated tests passed (127 previous + 7 gamepad tests). Coverage includes radial deadzones, D-pad normalization, proportional trigger/speed, short native press counters, hot-disconnect/reconnect and focus safety, native/browser protocol validation and bounded controller-menu repeat.
- TypeScript typecheck and production Vite build passed.
- Android platform 35 / build-tools 35.0.0 compilation and APK signature (v2/v3), alignment, CRC, manifest and native gamepad DEX presence verified. All 1,620 geographic sectors remain bundled.
- Headless Chromium with offline bundled game assets and a simulated native HID snapshot passed: controller detection, A to start, analogue walking, Start opens menu, D-pad menu navigation, B closes menu, Y switches to aerial, and disconnect restores touch controls. No JavaScript errors. This validates application wiring, not the physical Android input device.
- Actual Bluetooth/USB gamepad behavior and frame rate must still be tested on a real Android device. The build is a signed development APK, not a Play Store release.
