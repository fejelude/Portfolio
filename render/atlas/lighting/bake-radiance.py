"""Development-only baker for ATLAS's local light fields; not used at runtime.

Usage: python bake-radiance.py /path/to/poly-haven-2k-hdrs [destination]
Requirements: numpy, Pillow with WebP. Download the CC0 sources in
SOURCES.md as standard Poly Haven 2K .hdr files; no network is used here.
"""
import argparse
import hashlib
import io
import re
from pathlib import Path

import numpy as np
from PIL import Image

CAPTURES = [
    ("kloofendal_48d_partly_cloudy_puresky", "day", "2eba3a4d7eeb23cbfbeca364c97e7980", 0.70),
    ("industrial_sunset_puresky", "dusk", "54457ed6fc7e0dcd7fcdcd0603892a7d", 0.48),
    ("qwantani_night_puresky", "night", "a2ef5b92f49f77b5bad15add5dad4feb", 0.4),
]


def linear(data):
    f = io.BytesIO(data)
    for line in f:
        match = re.fullmatch(rb"-Y (\d+) \+X (\d+)\s*", line)
        if match:
            break
    else:
        raise ValueError("Unsupported RGBE orientation")
    h, w = map(int, match.groups())
    a = np.empty((h, w, 4), np.uint8)
    for row in range(h):
        if f.read(4) != bytes([2, 2, w >> 8, w & 255]):
            raise ValueError("Invalid RLE scanline")
        for channel in range(4):
            x = 0
            while x < w:
                n = f.read(1)[0]
                if not n:
                    raise ValueError("Invalid RLE run")
                if n > 128:
                    n -= 128
                    a[row, x:x+n, channel] = f.read(1)[0]
                else:
                    a[row, x:x+n, channel] = np.frombuffer(f.read(n), np.uint8)
                x += n
    return np.ldexp(a[:, :, :3].astype(np.float32), a[:, :, 3, None].astype(np.int32) - 136)


def bake(source, destination):
    luminance = np.array([.2126, .7152, .0722])
    destination.mkdir(parents=True, exist_ok=True)
    for asset, plate, digest, exposure in CAPTURES:
        file = source / (asset + "_2k.hdr")
        data = file.read_bytes()
        if hashlib.md5(data).hexdigest() != digest:
            raise ValueError("Source file does not match the documented capture: " + str(file))
        image = linear(data)
        sky = image[:image.shape[0] // 2]
        lum = sky @ luminance
        _, x = np.unravel_index(np.argmax(lum), lum.shape)
        sky = np.roll(sky, sky.shape[1] // 2 - x, axis=1) / np.median(lum)
        sky *= exposure
        lum = sky @ luminance
        sky *= (np.minimum(lum, 4.8) / np.maximum(lum, 1e-8))[:, :, None]
        encoded = Image.fromarray(np.clip(np.log2(1 + sky*8) / 6 * 255, 0, 255).astype(np.uint8))
        encoded.resize((1024, 256), Image.Resampling.LANCZOS).save(
            destination / (plate + "-radiance.webp"), quality=93, method=6)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path, nargs="?", default=Path(__file__).parent)
    args = parser.parse_args()
    bake(args.source, args.destination)
