from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


SIZE = 400
FRAMES = 18
DURATION_MS = 80

ROOT = Path(__file__).resolve().parent
GIF_PATH = ROOT / "gif-market-base-400.gif"
PNG_PATH = ROOT / "gif-market-base-400.png"


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def blend_rgb(start: tuple[int, int, int], end: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(int(lerp(s, e, t)) for s, e in zip(start, end))


def draw_vertical_gradient() -> Image.Image:
    image = Image.new("RGB", (SIZE, SIZE))
    pixels = image.load()
    top = (7, 17, 32)
    bottom = (19, 71, 88)

    for y in range(SIZE):
        row_color = blend_rgb(top, bottom, y / (SIZE - 1))
        for x in range(SIZE):
            pixels[x, y] = row_color
    return image


def make_vignette() -> Image.Image:
    layer = Image.new("L", (SIZE, SIZE), 0)
    draw = ImageDraw.Draw(layer)
    draw.ellipse((-70, -40, SIZE + 70, SIZE + 90), fill=185)
    return layer.filter(ImageFilter.GaussianBlur(70))


def draw_grid(alpha: int) -> Image.Image:
    grid = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(grid)
    line_color = (160, 235, 255, alpha)

    for step in range(40, SIZE, 40):
        draw.line((step, 0, step, SIZE), fill=line_color, width=1)
        draw.line((0, step, SIZE, step), fill=line_color, width=1)
    return grid


def draw_glow(offset_x: float, offset_y: float, strength: float) -> Image.Image:
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)

    aqua = (90, 255, 240, int(110 * strength))
    blue = (45, 170, 255, int(95 * strength))
    white = (225, 250, 255, int(120 * strength))

    draw.ellipse((35 + offset_x, 70 + offset_y, 260 + offset_x, 250 + offset_y), fill=aqua)
    draw.ellipse((170 - offset_x, 115 - offset_y, 360 - offset_x, 300 - offset_y), fill=blue)
    draw.ellipse((120, 110, 285, 255), fill=white)

    return glow.filter(ImageFilter.GaussianBlur(48))


def draw_soft_noise(phase: float) -> Image.Image:
    noise = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    pixels = noise.load()

    for y in range(SIZE):
        for x in range(SIZE):
            wave = math.sin((x * 0.048) + phase) + math.cos((y * 0.043) - phase * 1.3)
            value = max(0, int((wave + 2) / 4 * 18))
            pixels[x, y] = (180, 240, 255, value)

    return noise.filter(ImageFilter.GaussianBlur(0.8))


def point_on_loop(loop: list[tuple[int, int]], distance: float) -> tuple[float, float]:
    closed = loop + [loop[0]]
    lengths: list[float] = []
    total = 0.0

    for start, end in zip(closed, closed[1:]):
        seg_length = math.dist(start, end)
        lengths.append(seg_length)
        total += seg_length

    distance %= total

    for (start, end), seg_length in zip(zip(closed, closed[1:]), lengths):
        if distance <= seg_length:
            ratio = 0 if seg_length == 0 else distance / seg_length
            return (
                lerp(start[0], end[0], ratio),
                lerp(start[1], end[1], ratio),
            )
        distance -= seg_length

    return loop[0]


def draw_rotating_runner(
    draw: ImageDraw.ImageDraw,
    loop: list[tuple[int, int]],
    progress: float,
    segment_ratio: float,
    glow_color: tuple[int, int, int, int],
    core_color: tuple[int, int, int, int],
) -> None:
    closed = loop + [loop[0]]
    perimeter = sum(math.dist(start, end) for start, end in zip(closed, closed[1:]))
    head = progress * perimeter
    segment_length = perimeter * segment_ratio
    samples = 22

    trail_points = [
        point_on_loop(loop, head - segment_length + (segment_length * step / (samples - 1)))
        for step in range(samples)
    ]

    for width, color in ((14, glow_color), (8, core_color)):
        for start, end in zip(trail_points, trail_points[1:]):
            draw.line((start, end), fill=color, width=width)


def draw_box_surfaces(phase: float) -> Image.Image:
    box = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(box)

    pulse = 0.5 + 0.5 * math.sin(phase)

    outer_tl = (10, 28)
    outer_tr = (390, 28)
    outer_br = (390, 378)
    outer_bl = (10, 378)

    inner_tl = (72, 108)
    inner_tr = (328, 108)
    inner_br = (328, 312)
    inner_bl = (72, 312)

    left_wall = [outer_tl, inner_tl, inner_bl, outer_bl]
    right_wall = [outer_tr, inner_tr, inner_br, outer_br]
    floor = [inner_bl, inner_br, outer_br, outer_bl]
    ceiling = [outer_tl, outer_tr, inner_tr, inner_tl]
    back_wall = [inner_tl, inner_tr, inner_br, inner_bl]

    draw.polygon(left_wall, fill=(18, 52, 70, 88))
    draw.polygon(right_wall, fill=(12, 44, 64, 78))
    draw.polygon(ceiling, fill=(22, 60, 82, 52))
    draw.polygon(floor, fill=(14, 34, 52, 112))
    draw.polygon(back_wall, fill=(30, 82, 102, 98))

    shadow_alpha = 68 + int(pulse * 18)
    draw.ellipse((114, 258, 290, 338), fill=(5, 20, 28, shadow_alpha))

    return box


def draw_box_edges(phase: float) -> Image.Image:
    edges = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(edges)

    pulse = 0.5 + 0.5 * math.sin(phase)
    green_core = (44, 255, 128, 220)
    green_glow = (44, 255, 128, 68 + int(pulse * 28))
    green_accent = (134, 255, 190, 96 + int(pulse * 34))

    pink_core = (236, 86, 255, 220)
    pink_glow = (236, 86, 255, 68 + int(pulse * 28))
    pink_accent = (255, 162, 248, 96 + int(pulse * 34))

    segments = [
        ((10, 28), (390, 28), "green"),
        ((390, 28), (390, 378), "pink"),
        ((390, 378), (10, 378), "green"),
        ((10, 378), (10, 28), "pink"),
        ((72, 108), (328, 108), "pink"),
        ((328, 108), (328, 312), "pink"),
        ((328, 312), (72, 312), "green"),
        ((72, 312), (72, 108), "green"),
        ((10, 28), (72, 108), "green"),
        ((390, 28), (328, 108), "green"),
        ((10, 378), (72, 312), "pink"),
        ((390, 378), (328, 312), "green"),
    ]
    outer_loop = [(10, 28), (390, 28), (390, 378), (10, 378)]
    inner_loop = [(72, 108), (328, 108), (328, 312), (72, 312)]

    def colors(kind: str) -> tuple[tuple[int, int, int, int], tuple[int, int, int, int], tuple[int, int, int, int]]:
        if kind == "green":
            return green_glow, green_accent, green_core
        return pink_glow, pink_accent, pink_core

    for width_index, width in enumerate((10, 5, 2)):
        for start, end, kind in segments:
            glow, accent, core = colors(kind)
            color = (glow, accent, core)[width_index]
            draw.line((start, end), fill=color, width=width)

    progress = (phase / math.tau) % 1.0
    runner_glow = (255, 245, 180, 84)
    runner_core = (255, 248, 224, 210)
    inner_glow = (255, 156, 248, 76)
    inner_core = (255, 216, 252, 198)

    draw_rotating_runner(draw, outer_loop, progress, 0.18, runner_glow, runner_core)
    draw_rotating_runner(draw, inner_loop, progress, 0.24, inner_glow, inner_core)

    return edges.filter(ImageFilter.GaussianBlur(0.6))


def draw_box_glow(phase: float) -> Image.Image:
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)

    pulse = 0.5 + 0.5 * math.sin(phase * 1.2)
    draw.rounded_rectangle(
        (78, 116, 322, 308),
        radius=24,
        fill=(84, 230, 255, 24 + int(pulse * 26)),
    )
    draw.ellipse(
        (84, 228, 316, 346),
        fill=(46, 168, 255, 22 + int(pulse * 20)),
    )
    return glow.filter(ImageFilter.GaussianBlur(26))


def build_frame(index: int, vignette: Image.Image) -> Image.Image:
    phase = (index / FRAMES) * math.tau
    base = draw_vertical_gradient().convert("RGBA")

    glow = draw_glow(
        offset_x=math.sin(phase) * 10,
        offset_y=math.cos(phase * 1.5) * 6,
        strength=0.85 + 0.15 * math.sin(phase),
    )
    grid = draw_grid(alpha=18 + int((math.sin(phase) + 1) * 7))
    noise = draw_soft_noise(phase)
    box_surfaces = draw_box_surfaces(phase)
    box_glow = draw_box_glow(phase)
    box_edges = draw_box_edges(phase)

    frame = Image.alpha_composite(base, glow)
    frame = Image.alpha_composite(frame, grid)
    frame = Image.alpha_composite(frame, box_surfaces)
    frame = Image.alpha_composite(frame, box_glow)
    frame = Image.alpha_composite(frame, box_edges)
    frame = Image.alpha_composite(frame, noise)

    shadow = ImageChops.invert(vignette)
    frame.putalpha(ImageChops.lighter(frame.getchannel("A"), shadow))

    darken = Image.new("RGBA", (SIZE, SIZE), (5, 12, 20, 0))
    darken.putalpha(vignette)
    return Image.alpha_composite(frame, darken).convert("P", palette=Image.Palette.ADAPTIVE)


def main() -> None:
    vignette = make_vignette()
    frames = [build_frame(index, vignette) for index in range(FRAMES)]

    frames[0].save(
        GIF_PATH,
        save_all=True,
        append_images=frames[1:],
        optimize=False,
        duration=DURATION_MS,
        loop=0,
        disposal=2,
    )
    frames[0].convert("RGBA").save(PNG_PATH)

    print(f"Saved GIF: {GIF_PATH}")
    print(f"Saved preview: {PNG_PATH}")


if __name__ == "__main__":
    main()
