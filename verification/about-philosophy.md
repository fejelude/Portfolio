# Curiosity, Creation & Mastery

The closing statistics group alone is replaced by three original, small monochrome SVG compositions. The rest of the About markup, Tokyo landscape, portrait renderer, motto and passengers, quote, and atmospheric code remain unchanged. The existing grid and its top divider are retained; at narrow widths the text remains on the left of each artwork. No independent canvas, GPU context, external assets or animation scheduler is added.

## Research and interpretation

- [Asian Art Museum — Enso](https://searchcollection.asianart.org/objects/19254/enso): single brushed circle and Zen teaching. The artwork here is an original digital interpretation, not a reproduction or claim of authentic hand calligraphy.
- [National Museum of Asian Art — Ink](https://asia.si.edu/explore-art-culture/art-stories/materials-techniques/ink/): tonal brushwork and ink monochrome.
- [Nezu Museum — Adventures in Monochrome](https://www.nezu-muse.or.jp/en/exhibitions/view-79.html): expressive ink-wash and brush-line nuance.
- [National Museum of Asian Art — Feathered Ink](https://asia.si.edu/whats-on/exhibitions/feathered-ink/): texture and negative space.
- [Smithsonian — MA, Space/Time in Japan](https://www.si.edu/exhibitions/ma-spacetime-japan%3Aevent-exhib-5197) and [WOW — Motion Modality](https://25ex.wow.inc/works/motion-modality): pacing, intervals, light and stillness.

Curiosity uses two orbital groups, a luminous four-point shape and delicate pinpricks. Creation uses eight asymmetrical silver and graphite facets that separate and reconstruct into a sculptural form. Mastery uses a seeded, irregular-width brush ribbon, bristle-shaped grain cutouts, a short open tail and a path-length mask that reveals the ink in stroke order. All paths were authored for this implementation. No external artwork or fonts were imported; Japanese labels use the platform's Japanese font fallback.

Each artwork runs a brief finite sequence (under five seconds including its staggered delay) when entering view, then rests. Hover or intentional low-displacement touch replays the artwork. Cursor response is limited to 2.5 px, and all input listeners are passive. Offscreen, hidden-tab, reduced-motion and page-cache suspension remove the animation state and restore a complete static composition. This intentionally resets rather than continuing an offscreen timeline. No constant animation loop or additional controls needed.

## Verification

Dedicated tests check exact text, artwork and independent visibility/lifecycle gates. A full-page Chromium comparison uses the actual homepage from two Git worktrees, with external traffic blocked, desktop 1440x900, phone portrait 390x844, landscape 844x390 and small 320x640. It saves screenshots at the quote, artwork beats, rest, reduced-motion and neighboring section boundaries, and full WebM recordings; logs geometry and a short frame-interval sample. This is browser emulation, not physical-device testing. Actual results and artifact review remain pending at PR creation; a frame sample is not a GPU/power benchmark.
