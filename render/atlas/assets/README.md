# ATLAS street-level material library

All shipped image and geometry requests are to this repository. Production never calls an asset store or requires its API key. Photography credited as reference below is not redistributed.

| Package | What's in it | Source |
| --- | --- | --- |
| surfaces | Ten aligned color / OpenGL normal / ARM sets: road asphalt, sidewalk pavers, brick, distressed plaster, timber, gray roof tiles, ceramic rainscreen, Japanese zelkova bark, corrugated iron and seam-free granite. | [Source pages, artists, licenses, scale, input and output checksums](surfaces/manifest.json). Poly Haven [CC0](https://polyhaven.com/license). |
| props | A textured clay planter and utility cabinet with original silhouette, UVs and normals. Neutral floor origin, Y up, normalized to one unit high: scale instances to their chosen physical heights. | [Source pages, artists, dimensions, checksums and topology](props/manifest.json), CC0. |
| storefronts | Eight fictional architectural elevations, separately estimated roughness and metal masks. These locally generated images are material inputs for dimensional geometry, never a substitute for playable frames. | [Generated-image provenance](storefronts/PROVENANCE.md). |
| foliage | Alpha-clipped branch sprays with negative space between leaves and blossoms. | [Credits and distinctions between the photographed and generated artwork](foliage/README.md). |

### Sampling and ownership

Only base color receives sRGB decoding. Normals are +Y in tangent space; the linear packed channels mean AO (red), perceptual roughness (green), metallic (blue). Maps must share projection and physical scale. Respect authored albedo: don't multiply an existing dark brown vertex tint into scanned dark timber. Granite is a small crop from a single stone; use it for restrained edge/trim grain, not as another large-format tiled street surface. Glass itself should obtain its color primarily from reflections and what is behind it; `facade` is opaque ceramic cladding.

Instantiate the kit once per graphics lifecycle. `maps(id)`, `storefront(id)`, `foliage(id)` and `prop(id)` cache and immediately return usable placeholders. `await kit.ready` after requesting the opening scene's materials. Optional images failing to load leave stable fallback materials. Prop geometry stays the same object as it receives its source buffers; geometry and material are owned and disposed by the kit, not the city. Color maps are at most 1024 px, normals at most 512 px. Coarse-pointer and low-memory devices cap decoded images at 512 px; this caps GPU dimension, **not** network size.

The small ATG1 mesh container is a static, local derivative of the credited glTF: 4-byte ASCII tag, two little-endian uint32 counts, 8 interleaved float32 values (position, normal, UV) per vertex, then uint16 triangles. No runtime glTF library, decompressor, executable code or remote asset server is required.

### Real-world reference, not source art

- [Kagurazaka, Tokyo: GO TOKYO walking photographs](https://www.gotokyo.org/en/story/walks-and-tours/kagurazaka/index.html). Notice the narrow shallow stoop, dark recessed entry and varying sizes of stone at the threshold. These justify a distinct surface and real reveal rather than a single facade plane extending to the curb.
- [Wukang Road, Shanghai: official district photography](https://english.shanghai.gov.cn/en-ScenicSpots/20231218/596192f5f59048bbbc3fa54d92304e93.html). Compare [Livelikerw’s street-level photograph](https://commons.wikimedia.org/wiki/File:Street_View_of_Wukang_Road.JPG): a shallow curb, regularly set square stone flags, irregular tree trunks and long diagonal shadows give a relatively plain stretch depth. Historic masonry coexists with tree canopies, timber, stone lintels and deeply inset windows. Keep mortar scale believable rather than tiling one giant masonry patch across all facades.
- [Bukchon-ro 11-gil, Seoul: photograph by Tristan Surtel](https://commons.wikimedia.org/wiki/File:Bukchon-ro_11-gil_02.jpg). A steeply receding lane, projecting dark tiled eaves, pale stone and red brick bands, and a skyline layer far behind. Use geometry and depth to achieve this separation, not diffuse-painted eave shadows alone.

These settings are fictional composites, not geographic replicas. The manifests and verification command establish asset integrity; they are not evidence that a frame meets a subjective photographic-quality target. Review native browser captures at walking height.

The [complete integrity manifest](integrity.json) lists all 56 shipped files, including every generated elevation and mask. Offline integrity and topology audit: `node render/atlas/assets/verify.mjs`.
