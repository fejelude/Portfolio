# itsmefeje-portfolio
Roblox Developer Portfolio

## Feje City

The homepage opens on a rotatable 3D model of four Tokyo blocks. Select a building for project links, or choose **Drive East Asia** to enter the world. Use WASD, arrow keys or hold the road to steer. Shift or Boost accelerates, C switches cameras, P pauses and Escape exits. Drive through a colored ring to open a project. Collect a crystal to stamp a city. Collect all twelve there to unlock the gold coupe. Progress stays in the browser.

Open **World map** for 562 destinations. Pick a marker, filter by region or choose a departure. **Go** jumps straight there. **Auto drive** follows the connecting roads until you steer or cancel. Tokyo, Shanghai and Seoul also link to the existing Atlas walking experience with the city preselected.

The geography uses [public-domain Natural Earth data](https://www.naturalearthdata.com/about/terms-of-use/) from the 1:50m land and 1:10m populated places layers. The game projects and simplifies coastlines, snaps city centers to a compressed 12-unit grid, and separates close neighbors so each circuit has room. Roads, bridges, distances, landmarks and buildings are fictional. The map covers selected destinations in Japan, South Korea, China, Taiwan, Hong Kong, Macau and the Philippines. It is a game, unsuitable for navigation.

The WebGL renderer generates nearby blocks in a bounded 5 × 5 tile cache. A second camera renders the road reflections on supported hardware. The street renderer loads on entry. A playable Canvas 2D projection shares movement, collision, auto drive and progress when WebGL is unavailable or Data Saver is on. The drive requires no image downloads, external maps service or additional production packages.
### Development and verification

Use Node 24 and a local static server from the repository root. Vercel resolves extensionless paths using `vercel.json`. Run `node render-integration/build.mjs` to build the two pinned third-party Render exhibits, including their posters and license notices. This step requires Git, npm and network access.

Run `node --test "tests/*.test.*" "api/sofra/*.test.js"` and `node scripts/sync-site-updated.cjs --check`. With Playwright installed as described in the portfolio regression workflow, run `node verification/district-smoke.cjs`. That test starts a local server, exercises three browser engines and blocks remote traffic. Set `BROWSER` to run a single engine.

### Admin setup

Set **both** a private `ADMIN_ACCESS_PASSWORD` (or the legacy `ADMIN_ACCESS_TOKEN`) and an independent, randomly generated `ADMIN_SESSION_SECRET` in the intended Vercel environments. Keep these values in the deployment secret store. Use a long unique password and at least 32 random bytes for the session secret. Rotate previously used secrets when moving from the older setup. Login supports an 8-digit keypad and a password entry mode. Without both settings, the public site remains available and the admin page returns a setup response. The login cooldown is local to a running instance. Configure rate limiting on the admin endpoint at the edge for enforcement across serverless instances.


## Sofra

The public introduction is at `/sofra/about`; the authenticated control panel
remains at `/sofra`. See [SOFRA_RENOVATION.md](SOFRA_RENOVATION.md) for the
architecture review, coordinated bot changes, tests and remaining release gates.
Deployment variables and OAuth setup are in [SOFRA_PANEL_SETUP.md](SOFRA_PANEL_SETUP.md).

## Click me ♡

The former arcade entry is now an audio-timed kawaii Easter egg on the homepage.
Old arcade URLs redirect to `/#surprise`; the button itself never navigates.

- `js/surprise.js`: isolated controller, native audio clock, canvas particles,
  bounded sticker animations, mute/end controls, and cleanup.
- `css/surprise.css`: resting card and temporary overlay styles.
- `assets/surprise/manifest.json`: all 32 supplied images and four full-length tracks.
- `js/surprise-assets.js`: the same manifest embedded for synchronous click startup.
  Update both manifests together when replacing assets.

Tracks are selected randomly without consecutive repeats. The original background
music remains unchanged; the reveal now uses the supplied 3.667-second replacement
sound as a separate optimized MP3. Both streams are primed in the click handler.
At the per-track reveal cue, the effect restarts from zero, the music ducks, and the
selected braided-girl image appears on the same media-clock frame. The sequence
length follows the effect element's actual duration plus a short exit tail instead
of the previous fixed ~10-second sound window.

Images are scaled WebP copies presented in sticker frames, with the original artwork
and attribution marks retained. Supporting artwork uses a shuffled deck so all
images can appear over repeated plays. Blocked, pending, or stalled playback falls
back to a finite visual sequence. Reduced-motion users get a gentle reveal. End,
Escape, leaving the page, or hiding the tab cancels and resets both audio streams
and all animations.
No account, backend, environment variable, or new production dependency is needed.

Run `node --test tests/surprise.test.mjs` for controller regressions.
The Surprise CI workflow also exercises Chromium, Firefox, and WebKit with
Playwright. A real iPhone Safari check is still recommended before merging:
first tap after a cold load, mute/unmute, replay, scroll, rotation, and tab switching.

## Persistent Admin Logs

The visitor summary accepts page views for the homepage, Gallery and Sofra introduction. Do Not Track, Global Privacy Control and signed-in admin visits are excluded. Security events are stored separately from the public page-view counts. In production, configure durable Redis storage with `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so logs survive refreshes, server restarts, deployments, and admin inactivity.

Optional: set `ACTIVITY_LOG_LIMIT` to control retained historical events. The default is `10000`, with a safe range from `500` to `50000`.

Without Upstash, the site still records activity to runtime memory for local development, but the admin panel marks that storage as `Runtime Only` because it is not persistent.

