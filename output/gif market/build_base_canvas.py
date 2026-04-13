from __future__ import annotations

import functools
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


OUTPUT_SIZE = 400
RENDER_SCALE = 6
SIZE = OUTPUT_SIZE * RENDER_SCALE
FRAMES = 36
DURATION_MS = 90

ROOT = Path(__file__).resolve().parent
PROJECT_ROOT = ROOT.parent.parent
GIF_PATH = ROOT / "gif-market-base-400.gif"
PNG_PATH = ROOT / "gif-market-base-400.png"
LOGO_PATH = PROJECT_ROOT / "assets" / "brand" / "images" / "strike-arena-logo-horizontal.png"
PRODUCT_CAN_PATH = Path(
    r"C:/Users/ALWAEZ/Documents/projects/dmitry_k/lg_market_cards/preview/Vending/processed/item-008.png"
)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def sp(value: float) -> int:
    return int(round(value * RENDER_SCALE))


def blend_rgb(start: tuple[int, int, int], end: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return tuple(int(lerp(s, e, t)) for s, e in zip(start, end))


def lighten_rgb(color: tuple[int, int, int], amount: float) -> tuple[int, int, int]:
    return tuple(int(lerp(channel, 255, amount)) for channel in color)


def draw_vertical_gradient() -> Image.Image:
    image = Image.new("RGB", (SIZE, SIZE))
    pixels = image.load()
    top = (0, 0, 0)
    bottom = (0, 0, 0)

    for y in range(SIZE):
        row_color = blend_rgb(top, bottom, y / (SIZE - 1))
        for x in range(SIZE):
            pixels[x, y] = row_color
    return image


def make_vignette() -> Image.Image:
    layer = Image.new("L", (SIZE, SIZE), 0)
    draw = ImageDraw.Draw(layer)
    draw.ellipse((-sp(70), -sp(40), SIZE + sp(70), SIZE + sp(90)), fill=185)
    return layer.filter(ImageFilter.GaussianBlur(sp(70)))


def draw_grid(alpha: int) -> Image.Image:
    grid = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(grid)
    line_color = (160, 235, 255, alpha)

    for step in range(sp(40), SIZE, sp(40)):
        draw.line((step, 0, step, SIZE), fill=line_color, width=sp(1))
        draw.line((0, step, SIZE, step), fill=line_color, width=sp(1))
    return grid


def draw_glow(offset_x: float, offset_y: float, strength: float) -> Image.Image:
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)

    aqua = (90, 255, 240, int(110 * strength))
    blue = (45, 170, 255, int(95 * strength))
    white = (225, 250, 255, int(120 * strength))

    draw.ellipse((sp(35 + offset_x), sp(70 + offset_y), sp(260 + offset_x), sp(250 + offset_y)), fill=aqua)
    draw.ellipse((sp(170 - offset_x), sp(115 - offset_y), sp(360 - offset_x), sp(300 - offset_y)), fill=blue)
    draw.ellipse((sp(120), sp(110), sp(285), sp(255)), fill=white)

    return glow.filter(ImageFilter.GaussianBlur(sp(48)))


def draw_soft_noise(phase: float) -> Image.Image:
    noise = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    pixels = noise.load()

    for y in range(SIZE):
        for x in range(SIZE):
            logical_x = x / RENDER_SCALE
            logical_y = y / RENDER_SCALE
            wave = math.sin((logical_x * 0.048) + phase) + math.cos((logical_y * 0.043) - phase * 1.3)
            value = max(0, int((wave + 2) / 4 * 18))
            pixels[x, y] = (180, 240, 255, value)

    return noise.filter(ImageFilter.GaussianBlur(sp(0.8)))


def sample_palette(t: float) -> tuple[int, int, int]:
    t %= 1.0
    green = (132, 255, 8)
    purple = (196, 0, 255)

    if t <= 0.5:
        local_t = t / 0.5
        eased = 0.5 - 0.5 * math.cos(local_t * math.pi)
        return blend_rgb(green, purple, eased)

    local_t = (t - 0.5) / 0.5
    eased = 0.5 - 0.5 * math.cos(local_t * math.pi)
    return blend_rgb(purple, green, eased)


def point_on_path(points: list[tuple[int, int]], distance: float, closed: bool) -> tuple[float, float]:
    path = points + [points[0]] if closed else points
    lengths: list[float] = []
    total = 0.0

    for start, end in zip(path, path[1:]):
        seg_length = math.dist(start, end)
        lengths.append(seg_length)
        total += seg_length

    if closed:
        distance %= total
    else:
        distance = max(0.0, min(distance, total))

    for (start, end), seg_length in zip(zip(path, path[1:]), lengths):
        if distance <= seg_length:
            ratio = 0 if seg_length == 0 else distance / seg_length
            return (
                lerp(start[0], end[0], ratio),
                lerp(start[1], end[1], ratio),
            )
        distance -= seg_length

    return points[0] if closed else points[-1]


def build_path_pairs(
    points: list[tuple[int, int]],
    closed: bool,
) -> tuple[int, list[tuple[tuple[float, float], tuple[float, float]]]]:
    path = points + [points[0]] if closed else points
    perimeter = sum(math.dist(start, end) for start, end in zip(path, path[1:]))
    segment_count = max(int(perimeter / 8), 28 * RENDER_SCALE)
    sample_count = segment_count if closed else segment_count + 1
    sample_points = [
        point_on_path(points, perimeter * step / segment_count, closed=closed)
        for step in range(sample_count)
    ]
    pairs = list(zip(sample_points, sample_points[1:] + ([sample_points[0]] if closed else [])))
    return segment_count, pairs


def draw_round_segment(
    draw: ImageDraw.ImageDraw,
    start: tuple[float, float],
    end: tuple[float, float],
    color: tuple[int, int, int, int],
    width_px: int,
) -> None:
    draw.line((start, end), fill=color, width=width_px)

    radius = max(1, int(round(width_px * 0.58)))
    for x, y in (start, end):
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=color)


def draw_gradient_path(
    draw: ImageDraw.ImageDraw,
    points: list[tuple[int, int]],
    progress: float,
    closed: bool,
    palette_offset: float,
    palette_span: float,
    layers: tuple[tuple[float, int, float], ...],
) -> None:
    if len(points) == 2:
        rgb = sample_palette(progress + palette_offset + (palette_span * 0.5))
        for width, alpha, lighten in layers:
            color = (*lighten_rgb(rgb, lighten), alpha)
            draw_round_segment(draw, points[0], points[1], color, sp(width))
        return

    segment_count, pairs = build_path_pairs(points, closed)

    for width, alpha, lighten in layers:
        for index, (start, end) in enumerate(pairs):
            local_t = index / max(segment_count, 1)
            rgb = sample_palette(progress + palette_offset + (local_t * palette_span))
            color = (*lighten_rgb(rgb, lighten), alpha)
            draw_round_segment(draw, start, end, color, sp(width))


def draw_corner_join(
    draw: ImageDraw.ImageDraw,
    point: tuple[int, int],
    progress: float,
    palette_offset: float,
    layers: tuple[tuple[int, int, float], ...],
) -> None:
    x, y = point
    rgb = sample_palette(progress + palette_offset)

    for radius, alpha, lighten in layers:
        color = (*lighten_rgb(rgb, lighten), alpha)
        radius_px = sp(radius)
        draw.ellipse((x - radius_px, y - radius_px, x + radius_px, y + radius_px), fill=color)


def draw_corner_fan(
    draw: ImageDraw.ImageDraw,
    point: tuple[int, int],
    vectors: list[tuple[int, int]],
    progress: float,
    palette_offset: float,
    layers: tuple[tuple[int, int, float], ...],
) -> None:
    x, y = point
    rgb = sample_palette(progress + palette_offset)

    normalized: list[tuple[float, float, float]] = []
    for dx, dy in vectors:
        length = math.hypot(dx, dy)
        if length == 0:
            continue
        angle = math.atan2(dy, dx)
        normalized.append((angle, dx / length, dy / length))

    normalized.sort(key=lambda item: item[0])
    if not normalized:
        return

    start_angle = normalized[0][0]
    end_angle = normalized[-1][0]
    arc_steps = 10

    for radius, alpha, lighten in layers:
        radius_px = sp(radius)
        polygon = [(x, y)]

        for step in range(arc_steps + 1):
            angle = lerp(start_angle, end_angle, step / arc_steps)
            polygon.append(
                (
                    x + math.cos(angle) * radius_px,
                    y + math.sin(angle) * radius_px,
                )
            )

        for _, unit_x, unit_y in reversed(normalized):
            polygon.append((x + unit_x * radius_px * 0.92, y + unit_y * radius_px * 0.92))

        color = (*lighten_rgb(rgb, lighten), alpha)
        draw.polygon(polygon, fill=color)


@functools.lru_cache(maxsize=1)
def load_back_logo() -> Image.Image:
    return Image.open(LOGO_PATH).convert("RGBA")


def tint_alpha(mask: Image.Image, color: tuple[int, int, int], alpha_scale: float) -> Image.Image:
    layer = Image.new("RGBA", mask.size, color + (0,))
    layer.putalpha(mask.point(lambda value: min(255, int(value * alpha_scale))))
    return layer


def split_logo_masks(logo: Image.Image) -> tuple[Image.Image, Image.Image, Image.Image]:
    white_mask = Image.new("L", logo.size, 0)
    green_mask = Image.new("L", logo.size, 0)

    logo_pixels = logo.load()
    white_pixels = white_mask.load()
    green_pixels = green_mask.load()

    for y in range(logo.height):
        for x in range(logo.width):
            r, g, b, a = logo_pixels[x, y]
            if a == 0:
                continue
            if g > 150 and g > r + 18 and g > b + 18:
                green_pixels[x, y] = a
            else:
                white_pixels[x, y] = a

    return white_mask, green_mask, ImageChops.lighter(white_mask, green_mask)


def draw_back_wall_logo() -> Image.Image:
    logo_layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    logo = load_back_logo()

    target_width = sp(224)
    target_height = max(1, int(round(target_width * logo.height / logo.width)))
    resized_logo = logo.resize((target_width, target_height), Image.Resampling.LANCZOS)
    white_mask, green_mask, all_mask = split_logo_masks(resized_logo)

    x = (SIZE - target_width) // 2
    y = sp(148)

    spill = tint_alpha(all_mask.filter(ImageFilter.GaussianBlur(sp(8))), (210, 228, 255), 0.14)
    white_glow_far = tint_alpha(white_mask.filter(ImageFilter.GaussianBlur(sp(4.2))), (222, 214, 255), 0.20)
    green_glow_far = tint_alpha(green_mask.filter(ImageFilter.GaussianBlur(sp(4.0))), (72, 255, 118), 0.18)
    white_glow_near = tint_alpha(white_mask.filter(ImageFilter.GaussianBlur(sp(2.0))), (255, 255, 255), 0.36)
    green_glow_near = tint_alpha(green_mask.filter(ImageFilter.GaussianBlur(sp(2.0))), (64, 255, 120), 0.34)

    logo_layer.alpha_composite(spill, (x, y))
    logo_layer.alpha_composite(white_glow_far, (x, y))
    logo_layer.alpha_composite(green_glow_far, (x, y))
    logo_layer.alpha_composite(white_glow_near, (x, y))
    logo_layer.alpha_composite(green_glow_near, (x, y))

    white_base = tint_alpha(white_mask, (250, 252, 255), 1.0)
    green_base = tint_alpha(green_mask, (0, 255, 92), 1.0)
    white_core = tint_alpha(white_mask.filter(ImageFilter.GaussianBlur(1)), (255, 255, 255), 0.22)
    green_core = tint_alpha(green_mask.filter(ImageFilter.GaussianBlur(1)), (170, 255, 195), 0.18)

    logo_layer.alpha_composite(white_base, (x, y))
    logo_layer.alpha_composite(green_base, (x, y))
    logo_layer.alpha_composite(white_core, (x, y))
    logo_layer.alpha_composite(green_core, (x, y))
    return logo_layer


def draw_wall_light_strips() -> Image.Image:
    strips_layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    glow_far = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    glow_near = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    core_layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))

    outer_tl = (sp(10), sp(28))
    outer_tr = (sp(390), sp(28))
    outer_br = (sp(390), sp(378))
    outer_bl = (sp(10), sp(378))

    inner_tl = (sp(72), sp(108))
    inner_tr = (sp(328), sp(108))
    inner_br = (sp(328), sp(312))
    inner_bl = (sp(72), sp(312))

    def wall_strip(
        top_outer: tuple[int, int],
        top_inner: tuple[int, int],
        bottom_outer: tuple[int, int],
        bottom_inner: tuple[int, int],
        inset: float,
    ) -> tuple[tuple[float, float], tuple[float, float]]:
        top = (
            lerp(top_outer[0], top_inner[0], inset),
            lerp(top_outer[1], top_inner[1], inset) + sp(10),
        )
        bottom = (
            lerp(bottom_outer[0], bottom_inner[0], inset),
            lerp(bottom_outer[1], bottom_inner[1], inset) - sp(10),
        )
        return top, bottom

    def ceiling_strip(
        left_outer: tuple[int, int],
        right_outer: tuple[int, int],
        left_inner: tuple[int, int],
        right_inner: tuple[int, int],
        inset: float,
        depth: float,
    ) -> tuple[tuple[float, float], tuple[float, float]]:
        start = (
            lerp(left_outer[0], left_inner[0], depth) + sp(8),
            lerp(left_outer[1], left_inner[1], depth) + sp(inset),
        )
        end = (
            lerp(right_outer[0], right_inner[0], depth) - sp(8),
            lerp(right_outer[1], right_inner[1], depth) + sp(inset),
        )
        return start, end

    strips = (
        wall_strip(outer_tl, inner_tl, outer_bl, inner_bl, 0.58),
        wall_strip(outer_tr, inner_tr, outer_br, inner_br, 0.58),
        ceiling_strip(outer_tl, outer_tr, inner_tl, inner_tr, 18, 0.78),
    )

    glow_far_draw = ImageDraw.Draw(glow_far)
    glow_near_draw = ImageDraw.Draw(glow_near)
    core_draw = ImageDraw.Draw(core_layer)

    for start, end in strips:
        draw_round_segment(glow_far_draw, start, end, (188, 226, 255, 76), sp(20))
        draw_round_segment(glow_far_draw, start, end, (176, 220, 255, 112), sp(14))
        draw_round_segment(glow_near_draw, start, end, (228, 242, 255, 182), sp(9))
        draw_round_segment(glow_near_draw, start, end, (245, 249, 255, 228), sp(5))
        draw_round_segment(core_draw, start, end, (255, 255, 255, 255), sp(2.8))

    glow_far = glow_far.filter(ImageFilter.GaussianBlur(sp(9)))
    glow_near = glow_near.filter(ImageFilter.GaussianBlur(sp(3.2)))
    strips_layer = Image.alpha_composite(glow_far, glow_near)
    strips_layer = Image.alpha_composite(strips_layer, core_layer)
    return strips_layer


def draw_box_surfaces(phase: float) -> Image.Image:
    box = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(box)
    floor_bounce_far = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    floor_bounce_near = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    bounce_far_draw = ImageDraw.Draw(floor_bounce_far)
    bounce_near_draw = ImageDraw.Draw(floor_bounce_near)

    outer_tl = (sp(10), sp(28))
    outer_tr = (sp(390), sp(28))
    outer_br = (sp(390), sp(378))
    outer_bl = (sp(10), sp(378))

    inner_tl = (sp(72), sp(108))
    inner_tr = (sp(328), sp(108))
    inner_br = (sp(328), sp(312))
    inner_bl = (sp(72), sp(312))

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

    # Soft cold light bounce from the white strips onto the floor plane.
    bounce_far_draw.ellipse((sp(72), sp(314), sp(328), sp(388)), fill=(176, 214, 255, 24))
    bounce_far_draw.ellipse((sp(116), sp(320), sp(284), sp(372)), fill=(198, 226, 255, 18))
    bounce_near_draw.ellipse((sp(92), sp(320), sp(308), sp(376)), fill=(214, 236, 255, 30))
    bounce_near_draw.ellipse((sp(136), sp(326), sp(264), sp(364)), fill=(238, 246, 255, 18))

    floor_bounce_far = floor_bounce_far.filter(ImageFilter.GaussianBlur(sp(10)))
    floor_bounce_near = floor_bounce_near.filter(ImageFilter.GaussianBlur(sp(4)))
    box = Image.alpha_composite(box, floor_bounce_far)
    box = Image.alpha_composite(box, floor_bounce_near)

    return box


@functools.lru_cache(maxsize=1)
def build_can_sprite() -> Image.Image:
    sprite = Image.open(PRODUCT_CAN_PATH).convert("RGBA")
    alpha_bbox = sprite.getchannel("A").getbbox()
    if alpha_bbox:
        sprite = sprite.crop(alpha_bbox)

    target_height = sp(176)
    target_width = max(1, int(round(target_height * sprite.width / sprite.height)))
    sprite = sprite.resize((target_width, target_height), Image.Resampling.LANCZOS)

    glow = Image.new("RGBA", sprite.size, (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.rounded_rectangle(
        (sp(8), sp(18), sprite.width - sp(8), sprite.height - sp(14)),
        radius=sp(16),
        fill=(255, 78, 36, 26),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(sp(5)))
    sprite = Image.alpha_composite(glow, sprite)

    rotated = sprite.rotate(-28, resample=Image.Resampling.BICUBIC, expand=True)
    return rotated.resize(
        (int(rotated.width * 1.28), int(rotated.height * 1.28)),
        Image.Resampling.LANCZOS,
    )


def draw_product_can(phase: float) -> Image.Image:
    product = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    shadow_far = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    shadow_near = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    far_draw = ImageDraw.Draw(shadow_far)
    near_draw = ImageDraw.Draw(shadow_near)

    hover = math.sin(phase)
    lift = int(round(sp(7.2) * hover))
    hover_factor = (hover + 1) * 0.5

    shadow_width = sp(56) - int(round(sp(7) * hover_factor))
    shadow_height = sp(13) - int(round(sp(2.5) * hover_factor))
    shadow_center_x = SIZE // 2
    shadow_center_y = sp(304)

    far_draw.ellipse(
        (
            shadow_center_x - shadow_width,
            shadow_center_y - shadow_height,
            shadow_center_x + shadow_width,
            shadow_center_y + shadow_height,
        ),
        fill=(0, 0, 0, 88 - int(hover_factor * 22)),
    )
    near_draw.ellipse(
        (
            shadow_center_x - int(shadow_width * 0.72),
            shadow_center_y - int(shadow_height * 0.62),
            shadow_center_x + int(shadow_width * 0.72),
            shadow_center_y + int(shadow_height * 0.62),
        ),
        fill=(10, 12, 16, 72 - int(hover_factor * 18)),
    )

    shadow_far = shadow_far.filter(ImageFilter.GaussianBlur(sp(6)))
    shadow_near = shadow_near.filter(ImageFilter.GaussianBlur(sp(2)))
    product = Image.alpha_composite(product, shadow_far)
    product = Image.alpha_composite(product, shadow_near)

    can = build_can_sprite()
    can_x = (SIZE - can.width) // 2
    can_y = sp(61) - lift
    product.alpha_composite(can, (can_x, can_y))
    return product


def draw_podium() -> Image.Image:
    podium = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(podium)
    reflections_far = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    reflections_near = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    far_draw = ImageDraw.Draw(reflections_far)
    near_draw = ImageDraw.Draw(reflections_near)

    # Chrome cylinder in the foreground.
    base_shadow = (sp(126), sp(330), sp(274), sp(372))
    body_rect = (sp(134), sp(304), sp(266), sp(346))
    top_outer = (sp(134), sp(292), sp(266), sp(324))
    top_inner = (sp(146), sp(297), sp(254), sp(319))
    front_rim = (sp(134), sp(333), sp(266), sp(359))

    draw.ellipse(base_shadow, fill=(8, 10, 14, 205))

    # Side wall of the cylinder.
    side_fill = (26, 30, 36, 244)
    side_rim = (84, 92, 104, 132)
    draw.rectangle((body_rect[0], sp(308), body_rect[2], sp(344)), fill=side_fill)
    draw.ellipse((sp(134), sp(336), sp(266), sp(362)), fill=side_fill)
    draw.arc(front_rim, start=10, end=170, fill=side_rim, width=sp(3))

    # Top cap of the cylinder.
    draw.ellipse(top_outer, fill=(112, 120, 132, 252))
    draw.ellipse(top_inner, fill=(214, 220, 228, 255))
    draw.ellipse((sp(146), sp(296), sp(254), sp(318)), fill=(166, 174, 184, 210))
    draw.ellipse((sp(154), sp(298), sp(246), sp(312)), fill=(252, 252, 255, 210))
    draw.ellipse((sp(166), sp(300), sp(234), sp(308)), fill=(255, 255, 255, 225))
    draw.arc((sp(140), sp(294), sp(260), sp(324)), start=188, end=352, fill=(255, 255, 255, 230), width=sp(3))

    # Cool white reflections from the built-in wall and ceiling lights.
    far_draw.ellipse((sp(144), sp(289), sp(256), sp(316)), fill=(196, 226, 255, 42))
    far_draw.ellipse((sp(160), sp(294), sp(240), sp(307)), fill=(226, 240, 255, 56))
    near_draw.arc((sp(146), sp(294), sp(254), sp(320)), start=194, end=346, fill=(248, 252, 255, 132), width=sp(4))
    near_draw.arc((sp(158), sp(297), sp(242), sp(312)), start=196, end=342, fill=(255, 255, 255, 164), width=sp(3))

    left_reflection = (sp(150), sp(309), sp(165), sp(343))
    right_reflection = (sp(235), sp(309), sp(250), sp(343))
    center_reflection = (sp(190), sp(311), sp(210), sp(340))

    far_draw.rounded_rectangle(left_reflection, radius=sp(3), fill=(182, 220, 255, 42))
    far_draw.rounded_rectangle(right_reflection, radius=sp(3), fill=(182, 220, 255, 42))
    near_draw.rounded_rectangle((sp(153), sp(310), sp(161), sp(341)), radius=sp(2), fill=(245, 249, 255, 108))
    near_draw.rounded_rectangle((sp(239), sp(310), sp(247), sp(341)), radius=sp(2), fill=(245, 249, 255, 108))
    near_draw.rounded_rectangle(center_reflection, radius=sp(3), fill=(220, 236, 255, 58))

    reflections_far = reflections_far.filter(ImageFilter.GaussianBlur(sp(5)))
    reflections_near = reflections_near.filter(ImageFilter.GaussianBlur(sp(1.4)))
    podium = Image.alpha_composite(podium, reflections_far)
    podium = Image.alpha_composite(podium, reflections_near)

    return podium


def draw_box_edges(phase: float) -> Image.Image:
    glow_aura = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    glow_far = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    glow_mid = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    core = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_aura = ImageDraw.Draw(glow_aura)
    draw_far = ImageDraw.Draw(glow_far)
    draw_mid = ImageDraw.Draw(glow_mid)
    draw_core = ImageDraw.Draw(core)

    outer_loop = [(sp(10), sp(28)), (sp(390), sp(28)), (sp(390), sp(378)), (sp(10), sp(378))]
    inner_loop = [(sp(72), sp(108)), (sp(328), sp(108)), (sp(328), sp(312)), (sp(72), sp(312))]
    connectors = [
        [(sp(10), sp(28)), (sp(72), sp(108))],
        [(sp(390), sp(28)), (sp(328), sp(108))],
        [(sp(390), sp(378)), (sp(328), sp(312))],
        [(sp(10), sp(378)), (sp(72), sp(312))],
    ]
    progress = ((phase / math.tau) * 0.10) % 1.0

    aura_layers = ((86, 30, 0.08), (64, 42, 0.12))
    far_layers = ((48, 60, 0.10), (34, 86, 0.16))
    mid_layers = ((24, 132, 0.14), (15, 208, 0.22))
    core_layers = ((7.8, 252, 0.26), (3.2, 255, 0.36))

    def draw_all(target: ImageDraw.ImageDraw, layers: tuple[tuple[float, int, float], ...]) -> None:
        draw_gradient_path(target, outer_loop, progress, True, 0.00, 0.78, layers)
        draw_gradient_path(target, inner_loop, progress, True, 0.08, 0.78, layers)
        draw_gradient_path(target, connectors[0], progress, False, 0.00, 0.08, layers)
        draw_gradient_path(target, connectors[1], progress, False, 0.25, 0.08, layers)
        draw_gradient_path(target, connectors[2], progress, False, 0.50, 0.08, layers)
        draw_gradient_path(target, connectors[3], progress, False, 0.75, 0.08, layers)

    draw_all(draw_aura, aura_layers)
    draw_all(draw_far, far_layers)
    draw_all(draw_mid, mid_layers)
    draw_all(draw_core, core_layers)

    join_points = [
        (outer_loop[0], [(1, 0), (0, 1), (inner_loop[0][0] - outer_loop[0][0], inner_loop[0][1] - outer_loop[0][1])], 0.00),
        (outer_loop[1], [(-1, 0), (0, 1), (inner_loop[1][0] - outer_loop[1][0], inner_loop[1][1] - outer_loop[1][1])], 0.25),
        (outer_loop[2], [(-1, 0), (0, -1), (inner_loop[2][0] - outer_loop[2][0], inner_loop[2][1] - outer_loop[2][1])], 0.50),
        (outer_loop[3], [(1, 0), (0, -1), (inner_loop[3][0] - outer_loop[3][0], inner_loop[3][1] - outer_loop[3][1])], 0.75),
        (inner_loop[0], [(1, 0), (0, 1), (outer_loop[0][0] - inner_loop[0][0], outer_loop[0][1] - inner_loop[0][1])], 0.00),
        (inner_loop[1], [(-1, 0), (0, 1), (outer_loop[1][0] - inner_loop[1][0], outer_loop[1][1] - inner_loop[1][1])], 0.25),
        (inner_loop[2], [(-1, 0), (0, -1), (outer_loop[2][0] - inner_loop[2][0], outer_loop[2][1] - inner_loop[2][1])], 0.50),
        (inner_loop[3], [(1, 0), (0, -1), (outer_loop[3][0] - inner_loop[3][0], outer_loop[3][1] - inner_loop[3][1])], 0.75),
    ]

    for point, vectors, palette_offset in join_points:
        draw_corner_fan(draw_aura, point, vectors, progress, palette_offset, ((20, 54, 0.12), (15, 70, 0.16)))
        draw_corner_fan(draw_far, point, vectors, progress, palette_offset, ((15, 88, 0.14), (11, 112, 0.20)))
        draw_corner_fan(draw_mid, point, vectors, progress, palette_offset, ((10, 168, 0.18), (7, 224, 0.26)))
        draw_corner_fan(draw_core, point, vectors, progress, palette_offset, ((4, 255, 0.38),))
        draw_corner_join(draw_aura, point, progress, palette_offset, ((14, 50, 0.10), (10, 64, 0.14)))
        draw_corner_join(draw_mid, point, progress, palette_offset, ((8, 150, 0.18), (6, 206, 0.26)))
        draw_corner_join(draw_core, point, progress, palette_offset, ((3, 255, 0.36),))

    glow_aura = glow_aura.filter(ImageFilter.GaussianBlur(sp(18)))
    glow_far = glow_far.filter(ImageFilter.GaussianBlur(sp(9.5)))
    glow_mid = glow_mid.filter(ImageFilter.GaussianBlur(sp(4.2)))
    core = core.filter(ImageFilter.GaussianBlur(sp(0.28)))

    edges = Image.alpha_composite(glow_aura, glow_far)
    edges = Image.alpha_composite(edges, glow_mid)
    return Image.alpha_composite(edges, core)


def draw_box_glow(phase: float) -> Image.Image:
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)

    pulse = 0.5 + 0.5 * math.sin(phase * 1.2)
    draw.rounded_rectangle(
        (sp(78), sp(116), sp(322), sp(308)),
        radius=sp(24),
        fill=(180, 42, 255, 30 + int(pulse * 26)),
    )
    draw.ellipse(
        (sp(84), sp(228), sp(316), sp(346)),
        fill=(128, 255, 24, 30 + int(pulse * 24)),
    )
    draw.ellipse(
        (sp(42), sp(54), sp(358), sp(370)),
        fill=(164, 36, 255, 14 + int(pulse * 12)),
    )
    return glow.filter(ImageFilter.GaussianBlur(sp(34)))


def build_frame(index: int, vignette: Image.Image) -> Image.Image:
    phase = (index / FRAMES) * math.tau
    base = draw_vertical_gradient().convert("RGBA")
    box_surfaces = draw_box_surfaces(0.0)
    back_logo = draw_back_wall_logo()
    wall_light_strips = draw_wall_light_strips()
    box_glow = draw_box_glow(0.0)
    box_edges = draw_box_edges(phase)
    podium = draw_podium()
    product = draw_product_can(phase)

    frame = base
    frame = Image.alpha_composite(frame, box_surfaces)
    frame = Image.alpha_composite(frame, back_logo)
    frame = Image.alpha_composite(frame, wall_light_strips)
    frame = Image.alpha_composite(frame, box_glow)
    frame = Image.alpha_composite(frame, box_edges)
    frame = Image.alpha_composite(frame, podium)
    frame = Image.alpha_composite(frame, product)
    return frame.resize((OUTPUT_SIZE, OUTPUT_SIZE), Image.Resampling.LANCZOS)


def main() -> None:
    vignette = make_vignette()
    rgba_frames = [build_frame(index, vignette) for index in range(FRAMES)]
    palette_canvas = Image.new("RGB", (OUTPUT_SIZE, OUTPUT_SIZE * len(rgba_frames)))

    for index, frame in enumerate(rgba_frames):
        palette_canvas.paste(frame.convert("RGB"), (0, OUTPUT_SIZE * index))

    palette_image = palette_canvas.quantize(
        colors=255,
        method=Image.Quantize.MEDIANCUT,
        dither=Image.Dither.NONE,
    )
    frames = [
        frame.convert("RGB").quantize(palette=palette_image, dither=Image.Dither.NONE)
        for frame in rgba_frames
    ]

    frames[0].save(
        GIF_PATH,
        save_all=True,
        append_images=frames[1:],
        optimize=False,
        duration=DURATION_MS,
        loop=0,
        disposal=2,
    )
    rgba_frames[0].save(PNG_PATH)

    print(f"Saved GIF: {GIF_PATH}")
    print(f"Saved preview: {PNG_PATH}")


if __name__ == "__main__":
    main()
