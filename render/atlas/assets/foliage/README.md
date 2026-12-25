# Canopy cards

- **broadleaf.webp**: Individual leaf surfaces from Rico Cilliers' [Shrub 01](https://polyhaven.com/a/shrub_01) (CC0), excised with the source opacity mask and assembled into an original branching spray. See [the source and file hashes](broadleaf-source.json). A generic street-tree spray, not a botanical identification.
- **blossom.webp**: Original imagery generated for this project with OpenAI ImageGen, then scaled to 512 × 512 with an alpha channel. A fictional, forked sakura sprig with ivory-pink flowers mixed with emerging copper-green leaves. Not a photograph or botanical scan. SHA-256: `2c3e9ec2fc1e14de36edd072fb15dfa7ff42237ca14ab25a6f6a5cfd1b1e5e93`.

Both assets are sRGB and authored for silhouette cutouts, not entire spherical tree crowns. Keep branches in the geometry; scatter sprays at the branch tips and leave gaps through which light can pass. Use an alpha cutoff rather than sorting large overlapping transparent quads.

## Botanical variants (fourth refinement)

- `fern.webp`: five distinct textured fronds from [Fern 02 by Poly Haven](https://polyhaven.com/a/fern_02) (CC0-1.0), grouped at upright base; original source opacity islands and color are retained. [Source author, files and checksums](fern-source.json).
- `willow.webp`, `grassTuft.webp`, `azalea.webp`, and `maple.webp`: four original transparent foliage artworks generated expressly for ATLAS using OpenAI ImageGen. These are a drooping narrow-leaf willow sprig, low mondo-grass-like tuft, small ovate-leaf azalea branch with pink blossoms, and maple-like palmate branchlet respectively; fictional botanical depictions, not scans. Each has bottom-centered roots/stem, clear negative space, and preserved aspect. [Atlas digest, processing and crop checksums](garden-cards-provenance.json).

Use at the indicated plant scale with neutral/pale material tint; don't darken already shaded green albedo. The narrow cutouts stay 512px in every tier for thin tip coverage. For 3D silhouettes, distribute cards on actual stems and across varied facing angles; never stack many identical plant clips in a straight row or use as a full-screen backdrop.
