# ATLAS street-level material library

All shipped image and geometry requests are to this repository. Production never calls an asset store or requires its API key. Photography credited as reference below is not redistributed.

| Package | What's in it | Source |
| --- | --- | --- |
| surfaces | Twelve aligned color / OpenGL normal / ARM sets: road asphalt, sidewalk pavers, brick, distressed plaster, timber, gray roof tiles, ceramic rainscreen, Japanese zelkova bark, corrugated iron, seam-free granite, irregular granite setts and weathered dark masonry. | [Source pages, artists, licenses, scale, input and output checksums](surfaces/manifest.json). Poly Haven [CC0](https://polyhaven.com/license). |
| props | A textured clay planter and utility cabinet with original silhouette, UVs and normals. Neutral floor origin, Y up, normalized to one unit high: scale instances to their chosen physical heights. | [Source pages, artists, dimensions, checksums and topology](props/manifest.json), CC0. |
| storefronts | Eight fictional architectural elevations and four recessed interior artworks; separately estimated roughness and metal masks. These locally generated images are material inputs for dimensional geometry, never a substitute for playable frames. | [Generated-image provenance](storefronts/PROVENANCE.md). |
| foliage | Alpha-clipped branch sprays with negative space between leaves and blossoms. | [Credits and distinctions between the photographed and generated artwork](foliage/README.md). |

### Sampling and ownership

Only base color receives sRGB decoding. Normals are +Y in tangent space; the linear packed channels mean AO (red), perceptual roughness (green), metallic (blue). Maps must share projection and physical scale. Respect authored albedo: don't multiply an existing dark brown vertex tint into scanned dark timber. Granite is a small crop from a single stone; use it for restrained edge/trim grain, not as another large-format tiled street surface. Glass itself should obtain its color primarily from reflections and what is behind it; `facade` is opaque ceramic cladding.

Instantiate the kit once per graphics lifecycle. `maps(id)`, `storefront(id)`, `foliage(id)` and `prop(id)` cache and immediately return usable placeholders. `await kit.ready` after requesting the opening scene's materials. Optional images failing to load leave stable fallback materials. Prop geometry stays the same object as it receives its source buffers; geometry and material are owned and disposed by the kit, not the city. Color maps are at most 1024 px, normals at most 512 px. Low requests physically smaller local files, not desktop-size downloads later shrunk in a canvas. Low albedo is capped at 512px, normals/ARM/architectural artwork at 256px (leaf cutouts preserve silhouette at native 512px). Medium caps all at 512px. High uses desktop originals unless coarse/low memory; explicit Ultra always permits originals. Decode at most five images simultaneously (three on constrained devices), prioritizing visible color/enclosure. Stale quality work is canceled and decoded textures retain identity as pixel sources change. Differing source extents trigger a Three texture disposal event solely to reallocate immutable GPU storage; all existing material bindings remain valid. Optional failed or timed-out requests keep the current/placeholder image. Localized store textures are released when the renderer is told to enter another region *after disposal of the former world*, while shared surfaces/props and common insets remain available. Stats report an **estimated** RGBA texture-source mip-chain budget for this kit only (not measured total VRAM or frame timings).

The small ATG1 mesh container is a static, local derivative of the credited glTF: 4-byte ASCII tag, two little-endian uint32 counts, 8 interleaved float32 values (position, normal, UV) per vertex, then uint16 triangles. No runtime glTF library, decompressor, executable code or remote asset server is required.

### Real-world reference, not source art

- [Kagurazaka, Tokyo: GO TOKYO walking photographs](https://www.gotokyo.org/en/story/walks-and-tours/kagurazaka/index.html). Notice the narrow shallow stoop, dark recessed entry and varying sizes of stone at the threshold. These justify a distinct surface and real reveal rather than a single facade plane extending to the curb.
- [Wukang Road, Shanghai: official district photography](https://english.shanghai.gov.cn/en-ScenicSpots/20231218/596192f5f59048bbbc3fa54d92304e93.html). Compare [Livelikerw’s street-level photograph](https://commons.wikimedia.org/wiki/File:Street_View_of_Wukang_Road.JPG): a shallow curb, regularly set square stone flags, irregular tree trunks and long diagonal shadows give a relatively plain stretch depth. Historic masonry coexists with tree canopies, timber, stone lintels and deeply inset windows. Keep mortar scale believable rather than tiling one giant masonry patch across all facades.
- [Bukchon-ro 11-gil, Seoul: photograph by Tristan Surtel](https://commons.wikimedia.org/wiki/File:Bukchon-ro_11-gil_02.jpg). A steeply receding lane, projecting dark tiled eaves, pale stone and red brick bands, and a skyline layer far behind. Use geometry and depth to achieve this separation, not diffuse-painted eave shadows alone.

These settings are fictional composites, not geographic replicas. The manifests and verification command establish asset integrity; they are not evidence that a frame meets a subjective photographic-quality target. Review native browser captures at walking height.

The [complete integrity manifest](integrity.json) covers 70 base runtime art files and 54 locally generated lower-resolution pixel variants. The new setts/dark masonry inputs are CC0 scans ([Cobblestone 05](https://polyhaven.com/a/cobblestone_05), [Dark Brick Wall](https://polyhaven.com/a/dark_brick_wall)). Recess interiors are original generated art distinct from scan data, as [documented](storefronts/PROVENANCE.md).

[Offline variant recipe](build-levels.py) averages albedo in linear light and renormalizes downsampled normals, without blurring the original alpha leaf cards. The runtime loader chooses files directly from the generated local path index. Upfront compressed downloads and estimated raw mip-chain upper bounds across the **entire kit** (a single city needs fewer files):

| Tier | All-assets encoded transfer | RGBA mip-chain estimate |
|---|---:|---:|
| Low | 2.61 MB | 38.67 MiB |
| Medium | 5.18 MB | 75.67 MiB |
| High/Ultra | 6.63 MB | 104.67 MiB |

[MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) explains texture residency budgets and mipmaps; [Three’s texture guide](https://threejs.org/manual/pages/textures.html) explains file size versus resident dimensions. These are scoped, conservative memory estimates (full RGBA source plus 33% mip chain), not measured GPU totals. No runtime codec or unlicensed compressed asset is required. Offline integrity and topology audit: `node render/atlas/assets/verify.mjs`.
