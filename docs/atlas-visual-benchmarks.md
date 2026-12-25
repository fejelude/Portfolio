# ATLAS visual review: street level, not feature count

## What the rejected build gets wrong

The old arrival pictures put a single small person on the centerline of a nearly symmetrical tiled apron in all three cities. In the Shanghai and Seoul frames the left/right rows of lights, foreground stairs and building silhouettes are close substitutes. Many towers end in the same square roof, and window and wall areas read as one surface. Large areas are occupied by an unbroken single pavement material. The original Low-preset sample exaggerates the lack of contact shadows, but changing the shadow preset alone cannot change these shapes or composition.

## Photographic references

These specific photographs were inspected for spatial and material relationships. They are references, not advertising shots of ATLAS, game textures, or instructions to reproduce an actual street.

| Place and source | What matters to the picture | Observable check in the game |
|---|---|---|
| [Amazake Yokocho, GO TOKYO](https://www.gotokyo.org/en/spot/167/index.html) ([sidewalk photograph](https://www.gotokyo.org/en/spot/167/images/sub_001a.webp)) | Awnings and vertical cloth signs vary by storefront. Pots, a pavement board, a tree and a vending machine occupy the edge; the footpath remains legible. Tree canopies overlap the sky; deep apertures interrupt bright shop fronts. | Turn away from the shrine. A street-length view should show multiple doorways with different depth and purpose, a navigable continuous footpath, and signs or fixtures mounted to something. No substitute wall of random color panels. |
| [Xintiandi, Shanghai Municipal Commission of Commerce](https://english.shanghai.gov.cn/en-SpecialtyShoppingAreas/20231207/521159f5af35430ab1641004f5c68d03.html) | Cool gray masonry, warm interior openings, projecting balconies, window surrounds and a stone gate have different light responses. The older blocks stand against taller contemporary glazing. A stone-to-cobble seam, tree shadows and fittings break up the plaza. | Before reading a sign, distinguish older low frontage from the background tower layer. Door/window recesses, structural support and a material transition must remain visible from walking distance. |
| [Ikseon-dong, Seoul Metropolitan Government](https://english.seoul.go.kr/ikseon-dong-in-seoul/) ([Sop Alley photograph](https://english.seoul.go.kr/wp-content/uploads/2021/04/Ikseon-dong-in-Seoul-15.jpg)) | Eaves, planting and projecting shade make the far end of a narrow walk only partly visible; small practical lights remain inside the sheltered frontage. The closest glass reflects the facing shop, not a constant white rectangle. | A comparable pedestrian view should have a near occluder, readable timber-and-eave construction at middle distance and a different far silhouette. At dusk, practical light must remain local rather than flatten the entire frame. |

These examples represent specific neighborhoods, not templates for entire cities. Do not scatter decors indiscriminately among regions.

## Material and pipeline decisions

- [Google Filament's physical model](https://google.github.io/filament/Filament.html): use an environment contribution plus direct light. A metal surface, rough dry stone and a smooth wet depression should not produce the same highlight. Increasing exposure or AO is not a substitute for a valid normal, roughness and light-space orientation.
- [Khronos glTF and KTX](https://www.khronos.org/gltf/): measured or scanned surface maps can improve near detail without adding polygon count; compressed transfer size alone does not bound resident GPU texture memory. Stream/LOD assets by visible region; preserve silhouettes, walkable scale and controls before adding texture size. Use a registered license for any scan. A photo used as a flat card is not a photogrammetric mesh.
- [Poly Haven's own scanning process](https://blog.polyhaven.com/photoscanned-texture-creation-process/) and [material briefs](https://blog.polyhaven.com/texture-contracts/) distinguish calibrated, de-lit surface reflectance and real dimensions from color photographs with directional shadows baked in. Use photographic maps at the near road scale and treat generated shop panels as illustration. Neither is a scanned city. Test a panel in a reverse light direction and step sideways: absent parallax for a deep entrance is grounds to model an actual opening rather than add more texture resolution.
- [Epic's City Sample production breakdown](https://dev.epicgames.com/documentation/unreal-engine/city-sample-project-unreal-engine-demonstration?lang=en-US) separates road/lot layouts, modular building parts, furniture placement and authored exceptions. For the browser, borrow the dependency structure, not the hardware assumptions or assets. An awning should be attached to an existing frontage, a doorway should imply access from a real path, and facade family should follow parcel use. Test these physical relationships off-axis instead of counting generated props.
- A photo panorama/splat could make a fixed viewpoint instantly convincing but is not a replacement for freely walkable, colliding, dynamically relit three-region geometry. Save panoramic light capture for the sky or indirect source; evaluate ordinary movement to expose parallax and disocclusion failures.
- An authored block at arrival is economical; streamed land beyond it still needs materially convincing mid-distance geometry and convincing side/reverse views. Real-time shadow contact and silhouette are higher priorities than expensive whole-screen effects. Software WebGL output establishes correctness and appearance, not hardware throughput.

## Repeatable evidence

From the repo root with Node, Playwright and its browser available:

```sh
ATLAS_SCOPE=visual ATLAS_OUTPUT=/tmp/atlas-visual-current node verification/atlas-smoke.cjs
```

This starts the real app separately for every destination and preset (High and Ultra by default). The script chooses the signature traveler, seed 20261225, fixed 17:00, clear weather, default dye and the third-person arrival/reset camera. It waits until the chunk queue drains, restores the chosen preset at rest to remove adaptive-resolution drift from this still-image comparison, then saves an unmodified PNG of the actual game canvas at 1280 × 800 and logs actual buffer size, GPU, shadow size, resident chunks, pose and enabled effects. No supersampling, replacement sky, retouching, fake foreground or post-export color grade. Animated details can move and a deliberately changed arrival/camera can change composition; the manifest exposes these differences. By default pixels are read synchronously in the same event as the game's own still-frame render; the optional `ATLAS_SAVE_METHOD=download` uses the field desk's actual PNG download instead. The interactive smoke journey verifies downloads separately. These are not byte-identical frame or FPS tests.

To compare a previous revision, point `ATLAS_ROOT` at a separate pristine checkout and a different `ATLAS_OUTPUT`, leaving the harness unchanged. Set `ATLAS_VIEWS=authored,arrival,street` to additionally save the artist's launch weather/time and a first-person walking frame looking roughly 60° away from the frontal composition (actual displacement and heading are logged). Narrow a run using e.g. `ATLAS_CITIES=tokyo ATLAS_PRESETS=ultra`. Supported optional browser overrides: `BROWSER=webkit` and `ATLAS_LAUNCH_JSON` containing Playwright launch options. The regular smoke suite exercises adaptive Low rendering and real inputs; a high-resolution still is not evidence the game sustains that resolution while moving.

## Gates before calling this photorealistic

Evaluate the actual PNGs at native size and walk the playable build. Do not promote a game from “improved” to “photorealistic” because a file exists or tests pass.

1. **Framing and depth:** no UI or title needed to distinguish each region. At an ordinary player's eye height, identify a near occluder, a spatially separate destination and a distant element; rotating away from the landmark must not reveal an empty or obviously repeated backdrop.
2. **Material and scale:** identify dry asphalt/paving, masonry, timber, glazing and fabric by illumination/response, not just hue. Examine a grazing road view and a real light/shadow boundary. Flag excessive baked highlight, unresolved tiling, stretched roof/wall textures, identical wet and dry patches, aliased grout or seams that slide as the camera moves.
3. **Contact and atmosphere:** shoes, posts, plantings, eaves and projecting shop fixtures sit in/on their surfaces. No floating trees, full-bright shadowed facades or ambient black outlines. On a clear evening distant material contrast should be lower, but the skyline must not be hidden in opaque fog to conceal repetition.
4. **Silhouette and motion:** turn across a tree to check twig/trunk structure, nonuniform crown density and negative space. Orbit the character at close range. Hands, shoulders, boots and neck must join without toy-joint gaps; cloth drapes in gravity at rest and reacts to walk/turn, and the fejelude wordmark remains legible, not pasted over the silhouette.
5. **Regional and gameplay continuity:** walk away, turn around and revisit each initial block; compare against the same fixed seed in each preset. Cover rain/day/night, first/third/photo/free cameras, city switch, journal persistence, cape dye, audio opt-in, touch/keyboard, native capture and context-loss fallback. Outdoor surfaces must not flash black in Chromium or WebKit. An app may pass these while failing gates 1–4.
6. **Performance sign-off:** report real adapter, native drawing buffer, DPR, resolution fallback, sample count and frame times (including p95). A SwiftShader or llvmpipe result is explicitly software-only. Final hardware approval needs representative desktop and phone GPU walkthroughs measured after load, with cold transfer/memory separately from warmed movement. Never translate a software still into a desktop/mobile FPS claim.

## Third-pass independent audit: neighborhoods outside the arrival lane

The second rebuild concentrated the best geometry, materials and lighting around each landmark. That makes the arrival pictures materially better, but is not adequate proof of a consistent open world. Compare a *second adjacent parcel*, face away from the landmark, then cross a parcel boundary rather than only walking toward the hero prop. Do not confuse first-person disappearance of the cape with a successful wardrobe comparison.

Photographic observations from additional district sources:

- [Tokyo's Yanaka and Nezu](https://www.gotokyo.org/en/destinations/northern-tokyo/yanaka-and-nezu/index.html): today's independent shops are inherited/adapted small properties; the storefront widths and overhang axes are not uniform. Distinguish ordinary residential and service frontages, not another copy of the shrine plaza.
- [Shanghai's lilong and shikumen photo essay](https://english.shanghai.gov.cn/en-ScenicSpots/20231211/98e70b4d4c54401895104e4dee9f16d8.html) shows an arch framing another arch, wall-mounted pipes and diagonal wire shadows against genuinely recessed openings. Tianzi Fang shows a strongly occluded passage of wet setts, hanging lanterns, tables and vegetation with room to walk. The key advance is functional layered construction and varying pedestrian aperture, not a colored brick rectangle or uniform wet plane.
- [Seoul's Seochon Village](https://english.seoul.go.kr/seochon-village-in-seoul/) and [Korea Tourism's Bukchon neighborhood account](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=224643): the encounter between sloped streets, old roofs, residential walls, small planted corners and a contemporary skyline is an ordinary part of exploration. The landscape and grades must read beyond a single landmark's courtyard. Keep retaining walls and roof bases aligned to terrain.

### Real walked district comparison

```sh
ATLAS_SCOPE=expedition ATLAS_OUTPUT=/tmp/atlas-walk node verification/atlas-smoke.cjs
```

This test launches each city with seed 20261225 in Low, switches to first-person through the actual menu, turns via the actual game's pointer handler, then walks/sprints through keyboard controls over two waypoints behind the starting plaza. It crosses the 52 m parcel boundary and continues laterally, using a south-facing street view from a reachable player position with displacement and heading assertions. After sampling genuine browser frame intervals, it changes to High, waits for the neighborhood to settle, and captures actual 800 × 500 game canvas pixels at clear 17:00. No camera or player coordinate is assigned by the test. The report includes precise physical positions and GPU stats, so an accidental wall or incomplete scene is not evidence of a successful composition. The optional `ATLAS_EXPEDITION_LIGHT=authored` retains the destination's original time/weather; `ATLAS_EXPEDITION_PRESET` changes the still's quality. The timed part includes adaptive Low, and exact buffer differences must be disclosed in performance comparisons.

### Rejected district baseline

The a4bc131 executable was kept in a separate immutable checkout. Three real keyboard-and-turn walks all crossed the southern parcel boundary (about 24 m of path length), ended near x=40.2–40.7, z=53.98–53.99 and faced south (heading π). Native 800 × 500 High frames were taken after world streaming settled. This intentionally shows an ordinary frontage on the opposite side of the road, rather than the hand-authored arrival hero:

- **Tokyo:** nearly an entire blank, identical mottled plaster strip at ground level, windows repeating in a flat upper band. Far parcels and exposed grass/plantings still read as primitive block geometry.
- **Shanghai:** regular broad dark false doors beneath a repetitive rectangular masonry/window texture. No convincing shop or household depth in the ordinary street. The earlier rainy shikumen hero image conceals this quality discontinuity.
- **Seoul:** a roof edge appears as a thin jagged projection in open sky rather than a convincing eave attached to a roof mass, and large blue-gray rectangular openings obscure regional timber details. The road grade is real and physically walked; the geometry must follow that grade.

These are not camera clips selected to make the game look bad; each position was reached using the published game controls and world.pendingChunks was zero, with High IBL, shadows and obscurance active. The camera is roughly matched by physical waypoints and recorded heading, not exactly by coordinates: braking varies with simulation timing. The game should withstand inspecting an ordinary wall this closely *and* looking along the road. To review a complementary angle, set ATLAS_EXPEDITION_HEADING=1.5707963267948966 (east). Use the per-frame sidecar before claiming that camera location or effects are identical.

Separate production-collision tests trace actual connected cells and quarter-step edges from spawn to every observation point in two seeds per city. A long streamed return trip checks disposal events for evicted tile-owned geometry and instance buffers, rather than only bounding resident tile count. These checks establish physical reachability and resource lifecycle, not driver memory or visual realism.
