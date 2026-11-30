# Render expansion — World 03 and World 04

## Reference audit and provenance
- [SynthCity](https://github.com/jeffbeene/synthcity/tree/5a4ee0dd231ce06653a2a9776ed2e36137918d21): reviewed README, package, Generator.js and PlayerController.js. Reference streams a grid around the camera and offers autopilot, manual driving and freeroam. Root license MIT, package metadata ISC; separately sourced sedan, music and sound assets have distinct terms. No upstream code or assets reused; the concept of continuous block recycling and driving modes informed original implementation.
- [NEO-KAIDŌ / District 7](https://github.com/astrokjoseph/neo-kaido/tree/64f4602d7d7a9b828a6bb4380efc993dfb5aa329): reviewed README, package, chunks.js, cinematic.js and config.js. Reference features chunked instancing, wet surfaces, rain, signs, street/aerial modes and fog. No repository license found. No upstream code, shaders or assets copied. General concepts informed independently written street/aerial modes, grouped instanced facades, neon signs, fog and rain. Neither study is a full-feature port.

Original FEJELUDE scenes use existing Three.js r160.1 only on standalone pages. Directory never imports it. Original 320×180 SVG illustrations are animated via the existing per-card motion lifecycle; they are not rendered screenshots. Both existing cards and source build remain. No third study or directory credits panel. Existing upstream notices remain untouched.

## Implementation
SynthCity has a broad road, quicker night drive, cyan edge lights, overhead spans and recycled road/building segments. District 7 has a narrower street, slower movement, warm blade signs, rain, overhangs, wet-light strips and cables. Both have manual/autopilot, street/aerial, keyboard and touch controls, poster fallback, reduced-motion explicit start, pause, hidden-tab suspension, BFCache and context loss handling. Mesh count is bounded, facades/windows batched, raster ratio adaptive. Stylized reflections are light strips, not physical reflections. Directory gains a faint travelling transit pulse.

## Verification
Local Chromium is available but github.com cannot resolve for direct checkout. Source syntax and ten pure model invariants checked in connector runtime. CI performs Node tests and Chromium software-GPU desktop/portrait/landscape screenshots and recordings with navigation, controls, pause, reduced motion, directory engine load checks and frame interval samples. Browser results and hardware performance are not established yet. No automatic merge or production promotion.
