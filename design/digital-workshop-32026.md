# Digital Workshop 32026 — Real-time metropolis

## Scope and PR #202 audit

Base: `276acffd5d0cb130a945b83624d200c45ccbbf06` (merged PR [#202](https://github.com/fejelude/Portfolio/pull/202)). That PR's environment deliberately used two generated skyline WebPs, a translated/scaled picture, three SVG aircraft and an SVG train on normalized image-space lanes. The foreground already had a viewport-gated scheduler, a 216 × 112 pixel stage per exhibit, sixteen independently selectable studies, pause/reduced-motion logic and document-space atmospheric anchors. The limitation of the former background was not its composition but the absence of real geometric depth: the vehicles could not be occluded by physical architecture, and cursor motion translated a picture.

Reviewed the Workshop CSS/module/art/tests, prior design report, homepage atmosphere, home-world renderer and Tokyo interactive-world module. The home-world renderer demonstrates batched procedural geometry, perspective matrices, GLSL materials, framebuffers and resource disposal; Tokyo uses a deliberately different cached 2D pixel renderer. This implementation uses an isolated lightweight WebGL pipeline in the spirit of the former, without editing either experience or allocating reflection targets, shadow maps or a third-party dependency.

Git-tree and text comparisons against the base verified that the homepage HTML outside the scenery block is identical; the foreground CSS is identical after excluding the two obsolete skyline/flight-only rules. The foreground art module, technology marks, wording, controls, navigation, home-world renderer, atmospheric gradient and all other site files are unchanged. The Workshop scheduler retains its existing foreground selection and paint logic, with the old traffic/image-specific work replaced by the city call.

## Artistic and technical research

- [UltraSuperNew case study](https://www.iouv.com/work/ultra-super-new/index.html): its WebGL megacity combines architectural density with atmospheric trails and environmental motion. Adopted the idea of a coherent inhabited place, not its assets.
- [Cyber City Orion](https://www.adrianred.com/portfolio/cyber-city-orion): real-time browser geometry, rooftops and navigable aerial space demonstrate the value of coherent scale and actual occlusion. This project is a decorative scene, not an interactive game.
- [Lusion](https://lusion.co/): integration of motion, 3D and visual storytelling motivated restrained environmental motion and the Workshop foreground remaining the primary reading layer.
- [Bruno Simon](https://bruno-simon.com/) and [Codrops scroll-based animation](https://tympanus.net/codrops/2022/01/05/crafting-scroll-based-animations-in-three-js/): browser scene composition and damped cursor movement without replacing native page scrolling.
- [Awwwards 3D](https://www.awwwards.com/websites/3d/) and [WebGL](https://www.awwwards.com/websites/webgl/) galleries: reference collections for spatial art direction, not a claim of equivalent visual quality or awards.
- [Cyberpunk 2077 City Center](https://piotr_ruszkiewicz.artstation.com/projects/39BNLA), [environment work](https://greenshadedthing.artstation.com/projects/483Pr2), [Little China Street](https://hiroshisakakibara.artstation.com/projects/oAlKlq) and [exterior environment/lighting](https://anthorax.artstation.com/projects/kQ6eDx): district character, large and small architectural elements, density and mood/readability. Their artwork remains copyrighted and is not used.
- [Procedural WebGL Cyberpunk City](https://github.com/ben-gibbons-github/webgl-cyberpunk-city) and [Neon Zenith](https://github.com/billpwchan/neon-zenith): demonstrate code-driven city generation and traffic. Consulted public project descriptions; no external source or models incorporated.
- [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices), [Three.js optimization](https://threejs.org/manual/en/optimize-lots-of-objects.html), [cleanup](https://threejs.org/manual/en/cleanup.html), and [scroll lesson](https://threejs-journey.com/lessons/scroll-based-animation): batch geometry, cap backing pixels, explicit buffer/program cleanup, keep scene motion local.

These were reviewed via accessible web pages and published descriptions. I could not interactively drive the external reference projects or the live FEJELUDE deployment in this environment (network access from the local browser is unavailable). No third-party runtime, artwork, game assets, copied shader source or textures are introduced. All city geometry, materials, models and the two stills are original procedural work authored for this iteration.

## Art direction and prototype configurations

All three configurations use actual geometry and the same perspective/depth-tested renderer. The developer-only localhost parameters `?cityPrototype=metropolis|megastructure|hybrid&cityTier=1` load the alternatives inside the actual homepage. The production default is the hybrid.

| Prototype | Balanced static triangles | Design |
| --- | ---: | --- |
| Metropolitan | 22,672 | Stepped civic towers, cantilevered platforms, near architecture and transit plazas; no giant gate |
| Megastructure | 26,388 | Helix Gate and suspended habitat, less dense near framing |
| Hybrid | 27,596 | Both landmark engineering and layered urban architecture |

The hybrid was selected provisionally because it combines transport legibility, a central focal point and district scale. The software-rendered wide and vertical studies were inspected; they revealed weak low foreground detail and an obscured engineering ring. A subsequent revision moved the gate into the central corridor, added the covered transit exchange, warm-lit civic platforms, façade fins, real skybridges between landmark towers and refined the light attenuation. The final **in-browser prototype comparison and motion review remain required**; the automated browser harness captures all three at desktop and portrait sizes. No claim of award-level polish is made.

## Geometry and rendering

- `js/digital-workshop-city-geometry.mjs` — seeded modular faceted towers, foundations, bands, fins, cantilevers, skybridges, station, platforms, rail deck, support columns, double rails, two ring installations, perspective camera and arc-length utilities.
- `js/digital-workshop-city-traffic.mjs` — original volumetric train car, shuttle and liner models, fixed carriage spacing along the very same closed 3D curve as the rail geometry, four independently phased altitude-varying aircraft routes, local +Z model orientation and engineering rotor.
- `js/digital-workshop-city.mjs` — original GLSL mesh/sky programs, directional material response, patterned emissive façade windows, warm/cool/violet lights, depth fog, procedural sky, color progression, one packed static triangle buffer, reusable vehicle buffers and actual WebGL depth testing. Geometry is real; the atmospheric sky is procedural shading, not the city artwork. No full-screen prerecorded video or primary image parallax.
- `js/digital-workshop.mjs` — lazy imports the city only when the existing chapter is visible. Both the existing foreground and environment share the scheduler, but use different paint cadences. The real camera translates gently with desktop pointer input and smoothly interpolates along a chapter-relative progression. A distinct portrait camera uses a wider field of view and a different eye/target to retain the gate and rail corridor. Existing entry/exit feathering masks the viewport-sized painted layer and reveals the unchanged document gradient.
- `verification/digital-workshop-city-still.mjs` and `generate-workshop-city-stills.mjs` — software depth-buffer projection of the same mesh data; approximate static GPU lighting. Regenerate with `node verification/generate-workshop-city-stills.mjs`. The committed 720 × 450 wide and 450 × 720 portrait PNGs are compressed to about 104 KB and 90 KB respectively; they are used during loading, without WebGL/JavaScript, or after context loss, not as the primary scene on capable devices. The earlier WebPs are retained in Git but no longer referenced by the Workshop.

## Motion, accessibility and budgets

The original motion button freezes the city clock and camera together with the foreground. Reduced motion shows a stationary rendered city (or a still if WebGL is unavailable), and viewport resizing can reframe it without advancing the clock. Hidden tabs and offscreen sections stop drawing; context loss shows the same-city still and restoration rebuilds buffers/programs. Decorative layers cannot receive pointer events, and no tracking, new controls or scroll interception are added.

| Quality | Static triangles | Max vehicle models | Backing resolution cap / pixel budget | Minimum paint interval |
| --- | ---: | ---: | --- | ---: |
| Low | 24,660 | 6 | 640 / 300,000 | 64 ms |
| Balanced | 27,596 | 8 | 1,000 / 650,000 | 43 ms |
| High | 29,036 | 8 | 1,440 / 1,100,000 | 34 ms |

These are deterministic configured counts and limits, **not measured frame rates**. The static mesh is uploaded as one interleaved triangle batch; there is one sky draw, one static city draw, one draw per vehicle, and one rotor draw for the hybrid (9/11/11 calls per frame). Geometry buffers contain ten floats per vertex (position, normal, color, material). Vehicle geometry is shared. The high/low variants retain principal landmarks and change distant detail/traffic density. Backing DPR is bounded; the tier adapts to sustained scheduler frame spacing with hysteresis, and each city render is independently throttled. No additional continuous animation loop or dynamic shadow passes. The default is balanced, including mobile.

## Verification

Completed:
- The dedicated Workshop and home-atmosphere Node regression step passed in [branch run 46234014680](https://github.com/fejelude/Portfolio/actions/runs/46234014680).
- Deterministic geometry counts and separate volumetric axes were checked; tests cover physical closed route, carriage spacing/orientation, responsive perspective, buffer caps, exact foreground labels/sequence and chapter anchors.
- Inspected software-rendered stills, both compositions, and the updated wide still; verified the foreground HTML/CSS and unrelated Git blobs against the merged base.

The expanded existing Playwright harness runs matched base/head samples and captures actual WebGL diagnostics, direct canvas PNGs, screenshots, all sixteen foreground selections, chapter progression, native input, pause/reduced motion, hidden/offscreen checks, prototype videos, wireframe evidence, context-loss recovery (when extension available), fallback and full scroll/reverse recordings. Desktop, phone portrait, landscape and tablet Chromium profiles plus Firefox and WebKit desktop/phone are configured. The suite records median/P95 rAF intervals, long tasks and available JS heap, plus city buffer bytes, resolution, static/rendered triangle counts, draw calls and initialization time. Headless Chromium uses SwiftShader where necessary; this is not a physical-device GPU/battery benchmark. No numbers from a browser run are claimed until the run and artifact are actually available.

- [First full browser run](https://github.com/fejelude/Portfolio/actions/runs/46234014680) was in progress at report creation, using the same renderer and earlier equivalent-geometry stills.
- [Compressed-still revision run](https://github.com/fejelude/Portfolio/actions/runs/46234337651) was also in progress.
- Artifact name: `digital-workshop-browser-evidence`. Run logs and artifacts are the source of actual browser results. CI recordings must be inspected before final artistic acceptance.

## Known limitations

This is a stylized procedural review candidate, not photorealistic film-quality art. Traffic is route-driven, not a collision/traffic simulation; depth testing provides geometric occlusion, but no exhaustive collision-free route certification has been performed. There is no real volumetric fog, dynamic global illumination, reflection or bloom pass. Distant window textures are shader patterns rather than modeled rooms. The high-quality visual intent and absence of boundary artifacts require browser evidence; a physical mobile GPU, actual Safari/Android phone, cross-engine performance and unrelated baseline failures have not yet been verified. Prior PR #202 documents older unrelated CI failures; they were not changed. No merge or manual deployment.
