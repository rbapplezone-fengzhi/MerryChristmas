# Bundled runtime dependencies

These files are served from the same origin as the Christmas tree page so the scene and optional hand tracking do not depend on external CDNs.

- Three.js 0.160.0: official npm package `three@0.160.0`. The copied module and example modules are under `three/`; its MIT license is in `three/LICENSE`.
- MediaPipe Tasks Vision 0.10.3: official npm package `@mediapipe/tasks-vision@0.10.3`. The ESM bundle and WASM runtime are under `mediapipe/`. The package declares Apache-2.0 in `mediapipe/package.json`.
- Hand Landmarker float16 model: downloaded from `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` and stored as `mediapipe/hand_landmarker.task`.

Keep the JavaScript bundle, WASM files, and model together when deploying the site. The project's main `LICENSE` preserves the original Christmas tree project's copyright notice.

The locally served Cormorant Garamond font files are under `../assets/fonts/`; their SIL Open Font License is at `../assets/fonts/LICENSE`.
