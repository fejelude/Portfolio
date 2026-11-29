# The Digital Workshop

## Homepage audit

The previous #learning anchor sat between Commissions and The Roadmap. It had three tilted cards, a single document-space atmosphere anchor and no section-owned artwork. Both living-interaction modules targeted the old bento selectors, and the homepage driving scene's Workshop stop referenced the older curriculum. This change keeps the anchor and position, updates that stop and both navigation labels, and retargets those effects to the new exhibits.

The document-space wash still belongs to home-atmosphere. The workshop adds an entrance anchor, one for each exhibit and an exit anchor. The sticky artwork is a decoration inside #learning with edge masks. Its color grade reads element geometry and works in either direction. The cherry blossom, grayscale About environment, Commission illustrations and website-level effects use their existing controllers.

## Art direction

Three compositions were tried in the homepage at the same desktop viewport.

| Study | What the render showed |
| --- | --- |
| Dense panorama with high contrast and no flight layer | The elevated ring read clearly, but the busiest signs and windows drew attention away from the title. Stationary transport left the foreground too quiet. |
| Vertical transit canyon across the desktop stage | Closer architecture and a continuous rail made the city feel inhabited. The wide crop hid the top and bottom of the tower composition. That image worked much better in the portrait phone viewport. |
| Responsive illustrated city with independently staged traffic | The panorama leaves useful space for the typography and a long flight corridor. The vertical art keeps the bridges, rail and ring visible on phones. Different trajectory speeds, scales and fade windows add depth without rerendering the architecture. |

The shipped city art was generated for this change and optimized to WebP. Each viewport requests one city image. The wide and portrait WebPs and the separately drawn ships and rail vehicle are original scenery. The facility models, editor and graph scenes, watch, hypercar and other pixel studies are original programmatic artwork. Their three small WebP fallback previews are rendered from that same art. The Workshop does not reuse game art, third-party models or source code from the reference projects.

## Design references

- [City Center by Piotr Ruszkiewicz](https://piotr_ruszkiewicz.artstation.com/projects/39BNLA) and [environment studies by Martin Kocisek](https://greenshadedthing.artstation.com/projects/483Pr2) informed the division between distant high-rise masses and detailed street-level infrastructure.
- [Little China Street by Hiroshi Sakakibara](https://hiroshisakakibara.artstation.com/projects/oAlKlq) informed the density of vertical bays and overhead links. [Bojan Tomic’s exterior lighting work](https://anthorax.artstation.com/projects/kQ6eDx) informed the selective cyan infrastructure and warm windows.
- [UltraSuperNew](https://www.iouv.com/work/ultra-super-new/index.html) uses transit, trails and atmosphere to suggest activity at different depths. [Cyber City Orion](https://www.adrianred.com/portfolio/cyber-city-orion) establishes scale with rooftop and flight paths. Here the artwork supplies the density, with a separate small traffic layer above it.
- [They Call Me Giulio](https://tympanus.net/codrops/2026/04/14/they-call-me-giulio-the-making-of-a-cinematic-cyberpunk-portfolio/) informed the active-scene-only update policy. [The Spark](https://tympanus.net/codrops/2026/01/09/the-spark-engineering-an-immersive-story-first-web-experience/) informed the choice to put detail in the artwork and keep the motion economical. [ZERO](https://tympanus.net/codrops/2026/07/17/zero-the-engineering-behind-a-defiant-interactive-narrative/) informed the continuous scroll pacing.
- [Bruno Simon’s scroll/parallax write-up](https://tympanus.net/codrops/2022/01/05/crafting-scroll-based-animations-in-three-js/) and [MDN’s Canvas optimization guide](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) informed bounded cursor drift, visibility gating and low-resolution pixel animation. [WebGL Cyberpunk City](https://github.com/ben-gibbons-github/webgl-cyberpunk-city) offered a useful full-3D comparison. Three.js powers other areas of this site. Canvas 2D and composited sprites are sufficient here.

## Names and marks

The engine demos are independent illustrations. The engine selections use text labels. Roblox Studio keeps its recognizable blue through the voxel study and label. Unity and Unreal Engine have different silhouettes and palettes in the art. The site includes commissions, so the engine artwork avoids product marks whose terms restrict general or promotional use or whose permissions could not be established for this placement. See [Roblox name and logo guidelines](https://en.help.roblox.com/hc/en-us/articles/115001708126-Roblox-Name-and-Logo-Guidelines), [Unity trademark guidelines](https://unity.com/legal/branding-trademarks) and [Epic’s Unreal Engine brand portal](https://brand.epicgames.com/unreal-engine).

The workflow marks are small, static references paired with their visible names and separate original illustrations. They identify the tools and do not imply endorsement. Brand ownership remains with the respective owners. The SVG source library publishes its icon data under CC0, which does not grant any separate rights in the trademarks. VS Code and Rojo use their project-distributed icons.

| Mark | Source and reference |
| --- | --- |
| Visual Studio Code | [Microsoft product icon](https://github.com/microsoft/vscode/blob/main/resources/linux/code.png), [usage guidelines](https://code.visualstudio.com/brand) |
| GitHub | [Simple Icons](https://simpleicons.org/?q=github), [GitHub brand toolkit](https://brand.github.com/foundations/logo) |
| Rojo | [Rojo project homepage](https://rojo.space/) |
| Three.js | [Simple Icons](https://simpleicons.org/?q=three.js), [project documentation](https://threejs.org/docs/) |
| Cursor | [Simple Icons](https://simpleicons.org/?q=cursor), [Cursor brand guidelines](https://cursor.com/brand) |
| ChatGPT | [Simple Icons v13.21.0 OpenAI glyph](https://github.com/simple-icons/simple-icons/blob/13.21.0/icons/openai.svg), [OpenAI brand guidelines](https://openai.com/brand/) |
| Claude | [Simple Icons](https://simpleicons.org/?q=claude), [Anthropic release announcement](https://www.anthropic.com/news/claude-3-family) |
| Gemini | [Simple Icons](https://simpleicons.org/?q=gemini), [Google brand resource](https://about.google/brand-resource-center/) |

Rojo appeared in the original workshop copy. Three.js is present in the existing watch and website renderer. The eight-tool order follows the request.

## Rendering and verification

A single scheduler maintains the four transport sprites and paints the stage nearest the reading line. The stage uses a native 216×112 pixel grid regardless of device density. Choice buttons let visitors jump to any of the 16 demonstrations immediately. The selected scene plays and holds until its row leaves the viewport. The pause control stops local ambient motion and allows static selection. Reduced motion disables parallax and uses still poses. The skyline and fallback exhibit previews remain available in a browser without JavaScript.

If frame pacing degrades for a sustained period, the scheduler spaces out discretionary paints and steadies the backdrop while preserving the traffic, study timing and native pixel grid. Normal cadence returns after several seconds with headroom. A short local headless Firefox desktop comparison measured 49.36 ms median / 67.50 ms p95 before this adjustment and 17.12 ms median / 50.44 ms p95 after it. The matching main baseline registered about 17.08 ms median / 17.18 ms p95. The remaining difference is visible in Firefox’s tail latency in this environment.

The workshop guards hidden tabs, offscreen content and back/forward navigation. It adds no WebGL context, render targets, external media calls or JS dependencies. The new portrait WebP is 243,880 bytes and the wide image is 273,264 bytes. The desktop browser output includes matched viewport shots, a view for each finished study and the scroll recordings. The baseline measurement samples animation-frame intervals under the same browser and viewport conditions. It is a short synthetic capture, not a physical-device or GPU benchmark.
