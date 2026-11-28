# Animated Instagram shortcut

Base: `c2a77e0b3780310eb8e12c627b404f936e136eaa`. Third native shortcut immediately after Roblox and Admin; existing anchors and SVG markup are unchanged. Reuses the existing 52 × 52 bezel, 36 × 36 artwork, 4.4 s stepped CSS frame animation, observer, desktop hover decoration and mobile tap-echo engine. No new animation loops or dependencies.

The provided QR URL resolves to the profile path `https://www.instagram.com/fejelude/`; the canonical link omits QR/attribution parameters deliberately, without changing the intended profile. It opens in a new tab with `noopener noreferrer`, exactly as a normal external link. No Instagram embed or requests before navigation.

## Art and brand considerations

[Meta's Instagram brand resource center](https://www.meta.com/brand/resources/instagram/instagram-brand/) specifies use of provided logos and avoidance of implied endorsement. Its detailed approved-asset download redirected to login in this environment. The shortcut uses an original pixel camera pictogram (not a downloaded or modified Meta logo file); the monochrome camera outline, circular lens and upper detail stay fixed, while the surrounding stepped color tile, lens background and tiny highlights change. Pink, purple, orange and gold are accents to the site's existing bezel. This is a custom navigational pictogram, not a claim of official logo approval or full Meta brand guideline compliance; an approved official glyph can be substituted if supplied. Instagram is identified in the native accessible link name. No endorsement is claimed.

Four frames: idle; warm lens-backdrop pulse; small colored bezel sparkles; soft recovery. The shared reduced-motion rule shows only frame 0. The shared observer disables frames offscreen and when hidden. The existing desktop engine already matches every pixel shortcut. The mobile engine now maps Instagram to its existing stars effect using the shortcut accent.

## Verification

The updated tests exercise three native destinations, independent four-frame artwork, lifecycle/visibility and the mobile binding. The matched full-page Playwright smoke harness compares the two original links against baseline, checks 52 px dimensions and gaps, keyboard activation of Instagram, native external navigation (intercepted at the network boundary; no live Instagram login or profile content), hover/tap feedback, reduced motion and offscreen suspension. It saves desktop, Android/iPhone emulation, tablet and 320 px screenshots and short recordings in the PR workflow artifact `pixel-shortcuts-before-after`. Physical-device testing is not implied. No authentication or unrelated features are changed.
