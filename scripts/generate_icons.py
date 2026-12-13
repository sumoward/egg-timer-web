"""Original egg icon, generated with Python's standard library only."""
import math
import struct
import zlib
from pathlib import Path


def icon(size, name, maskable=False):
    pixels = bytearray()
    scale = 0.80 if maskable else 1.0
    for y in range(size):
        pixels.append(0)
        for x in range(size):
            px = (x / size - 0.5) / scale
            py = (y / size - 0.5) / scale
            color = (239, 188, 66)
            # Egg is narrower at the top, with a little ink outline.
            width = 0.245 + py * 0.08
            egg = (px / width) ** 2 + ((py + 0.015) / 0.34) ** 2
            if egg < 1.04:
                color = (57, 43, 40)
            if egg < 0.96:
                color = (255, 253, 247)
            if (px / 0.135) ** 2 + ((py - 0.085) / 0.135) ** 2 < 1:
                color = (223, 141, 25)
            pixels.extend(color)
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(bytes(pixels), 9)) + chunk(b'IEND', b'')
    (Path(__file__).resolve().parent.parent / 'assets' / name).write_bytes(data)


for size in (192, 512):
    icon(size, f'icon-{size}.png')
icon(512, 'icon-maskable-512.png', True)
icon(180, 'apple-touch-icon.png')
