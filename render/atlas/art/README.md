# Regional precincts

These are fictional neighborhoods, not surveyed reconstructions or replicas of real shops. The landmark origins and nine journal entries are unchanged. Their main approach is local +Z; player-scale dimensions are metres.

## Art decisions and photo references

* [Yanaka and Nezu, GO TOKYO](https://www.gotokyo.org/en/destinations/northern-tokyo/yanaka-and-nezu/index.html). In the shopping-street photograph, cloth shades project well past the façade, shelving sits in shadow at several distances, and signs/counter goods overlap. The tea house uses separate rear shelves, glazing, bent awning arms, split noren, porcelain bowls, a folded parcel and a metal kettle. Its bicycle has open wheels, spokes, forks and a handlebar basket, not a flat silhouette. The shrine hall itself has a continuous painted wood gate, rope, an open dark interior, and a separate rinse basin.
* [Shikumen neighborhoods, Shanghai](https://english.shanghai.gov.cn/en-ScenicSpots/20231211/98e70b4d4c54401895104e4dee9f16d8.html) and [Julu Road's open-air laundry, Shanghai tourism](https://www.meet-in-shanghai.net/en/news/laundry-becomes-art-at-a-new-exhibition-on-julu-road-170664/). The carved stone portal, deep yard and row house are distinct construction systems; folded laundry, condensers and drain lines indicate everyday domestic use. The front gate frames an offset, traversable second entrance rather than an empty city grid.
* [Seoul Public Hanok photo gallery, Bukchon](https://hanok.seoul.go.kr/front/util/bcgPreview.do?bpvLang=ENG) and [Seoul Hanok's Bukchon architecture guide](https://hanok.seoul.go.kr/front/eng/town/town01.do). The references emphasize low eaves and timber/boundary walls enclosing a yard. Here the giwa roof has rolled tile profiles and individual overlapping-course lips made of geometry; underside timber is visible at eye level. Granite setts and an inset earth court lead to a five-step maru and an open working bay; the kiln shed has enclosed storage, open vessels and tile blanks.

The above photographs are visual references only; none are embedded. Original storefront maps, Poly Haven surface scans, and the leaf/flower sources are attributed in their respective asset directories. Inlays cover specific aperture/door UV regions on architectural pieces, not a player-facing picture of a street.

## Rendering and ownership

* Near geometry is batched by material, not one draw per prop. The renderer owns and disposes the shared scan/foliage/storefront textures. Districts own their batched meshes, generated lettering and fallback material leases.
* Scan medians are used to avoid multiplying dark wood by a second dark paint. Lacquer preserves pigment and only a little scanned grain; mineral, timber, ceramic and plaster have distinct normal/roughness responses. Roof geometry carries the broad form, so the scan need not invent a tile silhouette or a uniformly glossy highlight.
* Dropped network assets use local generated fallback canvases; numeric collision/geometry generation also works without a DOM. All authored code and model data are local.
