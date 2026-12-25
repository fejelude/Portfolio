# ATLAS — East Asia

A playable field guide for the Fejelude Render collection. These are original, procedurally generated places **inspired by** Tokyo, Shanghai and Seoul, not real-world geographic replicas.

## Run / explore

Serve the repository root (no production npm dependencies are needed for ATLAS):

```sh
python3 -m http.server 8000
# Open http://localhost:8000/render/atlas/
```

The departure folio is lightweight; the vendored Three.js renderer and world modules load only when a traveler enters a destination. Choose a city, one of three looks, and a 32-bit seed. Walk with WASD/arrow keys (or the touch pad), drag to look (or use J/L and I/K), Shift to sprint and Space to jump. Escape opens the field desk, where the player can select a camera, change quality, set weather/time, enable a day cycle, dye the cape, track landmarks, enable ambience, change destination, or export a photo. First-person, third-person, free flight and photography have distinct controls. Landmark discoveries persist locally by city and seed; the experience does not require an account, GPS, or server-side state.

## Composition and systems

- **Graphics:** pinned local Three.js r160.1 with linear-light PBR and filmic output, physically motivated sky/fog, textured materials, shadow-map quality levels, local reflection/environment approximation, generated precipitation, wetness and adaptive buffer resolution. No WebGPU-only requirement.
- **World:** deterministic seeded parcel/road grammar with continuous chunk residency and eviction, regional skyline/background silhouettes, transit, water crossings, terrain, streetscape and landmarks. Mesh instancing and grouped geometry avoid per-prop rendering overhead. Physics queries derive from the same layout rather than relying on asynchronous asset arrival.
- **Art:** region-specific original landmark geometry, vegetation, signage and material details. No maps, scans or third-party city meshes.
- **Travelers:** nine region/look combinations, articulated original geometry, blended gait, terrain-aware feet, colliding character and camera, textured fabric and constrained dynamic cape bearing the lowercase fejelude wordmark.
- **Immersion:** local journal and waypoint direction, photo download, optional synthesized (non-musical) wind/traffic/water/footstep ambience, desktop and touch input and explicit renderer recovery.
- **Isolation:** no global loading change, no account/API/domain changes, no external engine CDN. Existing Render exhibits remain in place.

## Research references

Implementation follows concepts from the following primary documentation / research, not copied source or protected assets:

- Parish & Müller, *Procedural Modeling of Cities*, SIGGRAPH 2001: https://people.eecs.berkeley.edu/~sequin/CS285/PAPERS/Parish_Muller01.pdf
- Three.js: [color management](https://threejs.org/manual/pages/color-management.html), [instanced meshes](https://threejs.org/docs/pages/InstancedMesh.html), [shadow mapping](https://threejs.org/manual/pages/shadows.html), [responsive rendering](https://threejs.org/manual/pages/responsive.html).
- Google Filament: physically based rendering model: https://google.github.io/filament/Filament.html
- Müller et al., *Position Based Dynamics*: https://diglib.eg.org/items/deb0a7a1-2ddf-496f-889a-fe0df1feeb73
- Regional visual reference: [GO TOKYO](https://www.gotokyo.org/en/), [Shanghai municipal tourism](https://english.shanghai.gov.cn/en-CityTour/), [Seoul Hanok](https://hanok.seoul.go.kr/front/eng/town/town01.do).
- MDN [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices), [Web Audio spatialization](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Web_audio_spatialization_basics).
- W3C [modal dialog accessibility pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Pointer Events](https://www.w3.org/TR/pointerevents3/).

## Test and quality boundaries

```sh
node --test tests/atlas.test.mjs
node verification/atlas-smoke.cjs
```

The game is a procedural, illustrative real-time world with physically inspired rendering. It is not a photogrammetric replica or a literal AAA photorealistic title. Rendering techniques are deliberately chosen for a practical static browser deployment rather than hardware ray tracing, full dynamic GI, production mocap or unbounded high-res assets. Software-renderer browser measurements do not establish 60 FPS on physical hardware. The smoke suite records evidence and exercises entry, fallback, navigation, settings, city travel and controls.
