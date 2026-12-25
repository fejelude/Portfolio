# ATLAS — East Asia

A playable field guide for the Fejelude Render collection. These are original, procedurally generated places **inspired by** Tokyo, Shanghai and Seoul, not real-world geographic replicas.

## Run / explore

Serve the repository root (no production npm dependencies are needed for ATLAS):

```sh
python3 -m http.server 8000
# Open http://localhost:8000/render/atlas/
```

The departure folio is lightweight; the vendored Three.js renderer, world modules and material libraries load only when a traveler enters a destination. Choose a city, one of three looks, a 32-bit seed and an automatic or explicit graphics preset. The renderer assembles initial resident neighborhoods and waits for the photographic material and traveler assets before exposing the first frame. Walk with WASD/arrow keys (or the touch pad), drag to look (or use J/L and I/K), Shift to sprint and Space to jump. Escape opens the field desk, where the player can select a camera, change quality, set weather/time, enable a day cycle, dye the cape, track landmarks, enable ambience, change destination, or export a photo. First-person, third-person, free flight and photography have distinct controls. Landmark discoveries persist locally by city and seed; the experience does not require an account, GPS, or server-side state.

## Composition and systems

- **Graphics:** pinned local Three.js r160.1 with linear-light PBR, calibrated photographic sky/radiance probes with physically inspired sun and atmosphere, filmic output, scanned surface color/normal/roughness/metalness, local practical lighting, shadow maps, WebGL2 depth-based obscurance and a bounded Ultra wet-surface reflection pass, generated weather and adaptive buffer resolution. When Low repeatedly misses a sustained frame-time budget, a latched Economy safeguard reduces the buffer, shadow/probe/light overhead and nonessential geometry while retaining the scanned surface material color, diffuse photographed-sky illumination, controls and collision. Re-select a preset to leave it. High and Ultra do not enter Economy. No WebGPU-only requirement.
- **World:** deterministic seeded parcel/road grammar, continuous chunk residency and eviction, regional skyline/distant terrain, human-scale authored arrival lanes with setbacks, recessed storefronts, projecting roofs, locally calibrated signage, street props, transit and water crossings. Mesh instancing and grouped geometry avoid per-prop rendering overhead. Physics queries derive from the same layout rather than relying on asynchronous asset arrival.
- **Art:** region-specific original landmark geometry, weathered actual material scans, photographed leaf cutouts, selected scanned props, generated orthographic facade maps applied to actual three-dimensional surfaces, and authentic-inspired signage. No copied cities, map data, or whole-city photogrammetry; see [asset sources and licenses](assets/README.md), [generated facade provenance](assets/storefronts/PROVENANCE.md) and [lighting sources](lighting/SOURCES.md).
- **Travelers:** nine region/look combinations using CC0 MakeHuman-derived detailed anatomy and grooms, original fitted wardrobes and textured fabric, continuous skinned garments, blended gait, terrain-aware feet and sole contact, colliding character and camera, constrained dynamic cape bearing the lowercase fejelude wordmark.
- **Immersion:** local journal and waypoint direction, photo download, optional synthesized (non-musical) wind/traffic/water/footstep ambience, desktop and touch input and explicit renderer recovery.
- **Isolation:** no global loading change, no account/API/domain changes, no external engine or asset CDN. Existing Render exhibits remain in place.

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

The game is a real playable, original procedural world with photographic material inputs and physically inspired rendering. The first release's visual deficiencies were explicitly rejected; the rebuild replaces flat plaza composition and primitive materials with regional layered geometry, scoped scanned assets, new human models, HDR lighting, and independent photographic benchmark checks. See [visual benchmark and repeatable actual-render evidence](../../docs/atlas-visual-benchmarks.md). It is not a photogrammetric replica or a literal AAA photorealistic title. Rendering techniques are deliberately chosen for a practical static browser deployment rather than hardware ray tracing, full dynamic GI, production mocap or unbounded high-res assets. Software-renderer browser measurements do not establish 60 FPS on physical hardware. The documented visual gate intentionally separates playable functionality from realism and visual sign-off. The smoke suite records evidence and exercises entry, fallback, navigation, settings, city travel and controls.

## Third-pass exploration systems

- Optional north-up local field chart (M / Map) uses actual landmark and activity point coordinates, an in-memory walked trail, and the actual camera heading. It is a schematic local chart for the fictional district, not a geographic street-map claim. Free camera, city change and arrival resets do not create false walked trails.
- Contextual Observe action (E / touch button) records nearby street scenes with local hour/weather and district context. Notes are stored locally per city and seed with deduplication and a 48-note cap; no telemetry, GPS, or remote storage is used.
- Optional captured mouse look on desktop, adjustable look speed, existing drag/keyboard/touch controls retained. Field desk exposes source/credit links.
- Opt-in non-musical environmental audio varies with simulated street activity and position, weather, day/night, and grounded gait contacts. No external songs, microphone access or audio downloads. In browser compatibility terms, positional sound uses Web Audio AudioListener and PannerNode, with gain transitions scheduled through AudioParam; documented API references: [Web Audio spatialization](https://developer.mozilla.org/en-US/docs/Web/API/Web_audio_spatialization_basics), [Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events).

## Final-pass gameplay refinements

- Optional ambience now mixes two independently positioned vehicles and a nearby pedestrian source; a bounded building-box intersection approximates obstruction and low-pass attenuation instead of making every sound equally present behind a wall. Shoe impact combines a low-frequency body and brief higher-frequency material attack; rain has separate broadband and local splash-like layers. All is original procedural environmental sound, no speech, music, audio download, or microphone. The field desk has accessible adjustable ambience volume, and sound remains opt-in and suspends when paused/hidden. See [PannerNode distance model](https://developer.mozilla.org/en-US/docs/Web/API/PannerNode/distanceModel) and [AudioParam scheduling](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime). This is bounded approximate game audio, not measured acoustics or imitation of real city recordings.
- Auto device-recommended quality is selectable both before travel and in the field desk. A tier switch remains pending across immediate resume until world and asset loading settles or the bounded fallback applies; photo export cannot begin during that pending transition. Existing explicit presets, travel, input schemes, map and observation features remain intact.
- Photography retains a clean HUD by default; touch users can explicitly show movement controls using Reposition, then hide them again. Native PNG saves remain canvas-only.

## Final environmental and rendering quality pass

- Ordinary districts now derive connected road hierarchy and tapered raised shoulders from the same deterministic collision and geometry model. Local streets retain vehicle clearance, drains/repair patches and road markings follow actual grade, accepted adjacent utility poles support real catenary-approximated service lines, and physical furniture/plantings and rooftop equipment are curated by regional context. Visual-only distant geometry uses bounded parallax rather than following the camera one-for-one. Distinct traffic bodies, wheels and headlights retain the earlier deterministic lane/signal behavior.
- Nine authored precincts have revised realistic founded stone and tile details, sheltered household / service fixtures and region-appropriate vegetation. Five prop models and seven foliage cards are catalogued with original or CC0 provenance. New PBR bronze and ceramic materials, optional quality-level normal maps and bounded texture decode preserve the existing source-loading strategy. [Asset integrity and sources](assets/README.md) and [art notes](art/README.md) distinguish scans from original/generated texture art.
- Local street irradiance samples actual emitting fixtures, approximate solid building occlusion and blends on actual diffuse PBR surfaces. Dry overcast, blue-hour exposure and night skyglow are distinct from precipitation. Shadow/mirror refresh budgets respond to movement and frame pressure while still-frame replay retains the selected tier. This is a bounded raster approximation, not full dynamic global illumination or ray tracing.
- Traveler fit, hair silhouettes, posture, cloth collision envelopes and cape attachment were revised across all nine regional looks. Photo reposition uses the same terrain and collision constraints as play, at a deliberate limited movement speed.
- Street-level photography and actual ordinary/deeper-route capture comparisons are documented in [visual benchmarks](../../docs/atlas-visual-benchmarks.md). Physically accurate whole-city scans, lifelike facial capture and measured physical-GPU performance remain outside the evidence established here.
