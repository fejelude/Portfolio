# Tools

No environment variables, API keys or external workers are required. Vercel serves the checked-in output and /api/tool-post.js. The existing root build stays intact. Source, lockfile and development dependencies are excluded from deployment. After editing this directory, run `npm ci --ignore-scripts` and `npm run build` here, then commit the generated files in `tools/`. Run `node --test tests/tools.test.cjs` from the root.

## ChessAssist

The web version uses the [original project](https://github.com/fejelude/ChessAssist/tree/09eb59d7c5a140eacd4ccbf2007f8177f8d5fc41) for move validation, training profiles, analysis, editing and workspace history. The board is standalone. It has no extension permissions, screenshot recognition or access to other tabs. The single-threaded Stockfish worker avoids cross-origin isolation requirements. Versions and licenses are in [NOTICE](../tools/chess/NOTICE.txt).

## What a link can deliver

* An authorized, browser-readable HTTPS media URL goes directly from the host to the browser. The media worker inspects tracks and validates candidate formats with the actual browser codecs. Compatible tracks can be copied without losing quality. A lower resolution triggers a video encode. The original keeps the source resolution, including 4K. There is no application timer or file-size cutoff.
* Original downloads use streaming fetch. MP4 and audio use [Mediabunny](https://mediabunny.dev/guide/converting-media-files) and WebCodecs. With the file picker, writes go to the selected file. Other browsers buffer output and may run out of memory on large files. Remote hosts must allow CORS and support the necessary reads. Live streams and protected media are unsupported. The website does not remove watermarks.
* The post endpoint accepts only allowlisted public Instagram, TikTok and YouTube URLs. It uses public oEmbed metadata and validates each TikTok shortcut hop. It never sends upstream HTML to the browser, forwards credentials or proxies arbitrary files. CDN caching covers successful public results for five minutes. Burst protection is per warm function instance, not a global quota.
* The [Instagram API](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api) does not expose arbitrary anonymous story lookup. Story search reads local story media and Instagram export ZIPs, including account metadata where present. Files stay on the device. [TikTok embeds](https://developers.tiktok.com/doc/embed-videos/) and [YouTube](https://developers.google.com/youtube/terms/developer-policies/) do not confer permission to download a stream. A post URL alone does not produce a file. A creator can supply the direct file URL or an exported original instead.

## Deployment choices

[yt-dlp](https://github.com/yt-dlp/yt-dlp#format-selection) uses provider-specific extractors before format selection. [Cobalt](https://github.com/imputnet/cobalt/blob/main/docs/api.md) separates direct links, tunnels and local processing. Both require access to source streams. [FFmpeg](https://ffmpeg.org/ffmpeg.html#Streamcopy) can remux compatible streams and transcode others. Running an extraction proxy and long encodes on every download would introduce host bandwidth, runtime and storage costs, plus abuse risks. This implementation keeps processing on the visitor's device. Only a small metadata response goes through [Vercel Functions](https://vercel.com/docs/functions/limitations). Normal static bandwidth and function usage count against the existing project plan.

## Checks

For a local functional check use the silent portfolio demo at /assets/render/render-preview.mp4. Compare the original download byte for byte, test a lower resolution and inspect the resulting MP4. Audio choices appear only for inputs with audio. Test with an owned clip containing a silent AAC track. Type an invalid URL in each tool, open an image and a video in the story viewer, and play, undo and edit a position at /tools/chess.
