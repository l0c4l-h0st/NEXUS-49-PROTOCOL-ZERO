#!/usr/bin/env python3
"""Convert the illustrated asset pack into the game-ready files bundled by the front end.

usage: python3 scripts/import_assets.py <pack_dir> [<out_dir>]

<pack_dir> follows the pack layout (backgrounds/, branding/, effects/, ui/,
symbols/, symbols/pz/, exports/symbols/256/, exports/symbols/256/pz/).
<out_dir> defaults to frontend/src/assets/art.

Every output is re-encoded from pixels only (no metadata is copied), resized to
the size the game actually displays, and written as WebP (PNG for the favicon).
Requires Pillow.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat

ROOT = Path(__file__).resolve().parent.parent

# Atlas order: frame i is at column i % COLS, row i // COLS (see frontend/src/render/art.ts).
SYMBOLS = ["L1", "L2", "L3", "L4", "L5", "H1", "H2", "H3", "H4", "H5",
           "W", "MW", "EW", "SW", "DW", "SC", "EC", "MC", "CR", "CR_open"]
COLS, ROWS, CELL, ART = 5, 4, 256, 244  # 6 px transparent gutter around each symbol

LEVELS = ["base", "breach", "overclock", "collapse", "protocol"]

# Backgrounds whose reserved grid zone is a flat box with hard edges. The game's
# grid never matches that box exactly (its size depends on the screen), so the
# box edges are feathered into the art: what shows around the grid frame is a
# soft shadow, not a rectangle.
FEATHER = {
    "bg_overclock_16x9", "bg_overclock_9x19",
    "bg_collapse_p1_9x19", "bg_collapse_p2_9x19",
    "bg_protocol_16x9", "bg_protocol_9x19",
    "bg_protocol_rewrite_16x9", "bg_protocol_rewrite_9x19",
}


def clean(im: Image.Image) -> Image.Image:
    """Copy pixels only: drops ICC/EXIF/XMP/C2PA and text chunks."""
    mode = "RGBA" if im.mode in ("RGBA", "LA", "P", "PA") else ("L" if im.mode == "L" else "RGB")
    out = im.convert(mode)
    fresh = Image.new(mode, out.size)
    fresh.paste(out)
    return fresh


def fit(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    if im.size == size:
        return im
    return im.resize(size, Image.Resampling.LANCZOS)


def save_webp(im: Image.Image, dst: Path, quality: int = 82) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "WEBP", quality=quality, method=6, alpha_quality=90)


def convert(src: Path, dst: Path, size: tuple[int, int] | None = None, quality: int = 82, gray: bool = False) -> None:
    with Image.open(src) as raw:
        im = clean(raw)
    if gray:
        im = im.convert("L")
    if size:
        im = fit(im, size)
    save_webp(im, dst, quality)


def reserved_box(im: Image.Image, tol: int = 14) -> tuple[tuple[int, int, int, int], tuple[int, ...]] | None:
    """The flat rectangle around the image centre and its colour, or None.

    Grown from the centre row by row and column by column: a row (column) belongs
    to the box while at least 85 % of it, across the box width (height), is
    within `tol` of the centre colour. Works at a quarter of the resolution.
    """
    q = 4
    small = im.convert("RGB").resize((im.width // q, im.height // q), Image.Resampling.BILINEAR)
    sw, sh = small.size
    cx, cy = sw // 2, sh // 2
    patch = small.crop((cx - sw // 40, cy - sh // 40, cx + sw // 40, cy + sh // 40))
    colour = tuple(int(v) for v in ImageStat.Stat(patch).median)
    r, g, b = ImageChops.difference(small, Image.new("RGB", small.size, colour)).split()
    diff = ImageChops.lighter(ImageChops.lighter(r, g), b)
    flat = diff.point(lambda v: 255 if v <= tol else 0).filter(ImageFilter.MedianFilter(3))

    def share(box: tuple[int, int, int, int]) -> float:
        region = flat.crop(box)
        return region.histogram()[255] / max(1, region.width * region.height)

    def grow(lo: int, hi: int, limit: int, strip) -> tuple[int, int]:
        while lo > 0 and share(strip(lo - 1)) >= 0.85:
            lo -= 1
        while hi < limit - 1 and share(strip(hi + 1)) >= 0.85:
            hi += 1
        return lo, hi

    x0, x1 = grow(cx, cx, sw, lambda x: (x, cy - 2, x + 1, cy + 3))
    y0, y1 = grow(cy, cy, sh, lambda y: (x0, y, x1 + 1, y + 1))
    x0, x1 = grow(cx, cx, sw, lambda x: (x, y0, x + 1, y1 + 1))
    area = (x1 - x0 + 1) * (y1 - y0 + 1)
    if not 0.05 * sw * sh <= area <= 0.8 * sw * sh:
        return None
    return (x0 * q, y0 * q, (x1 + 1) * q, (y1 + 1) * q), colour


def feather_reserved_zone(im: Image.Image) -> Image.Image:
    """Fade the hard edges of the reserved grid zone into the art (see FEATHER)."""
    im = im.convert("RGB")
    found = reserved_box(im)
    if not found:
        return im
    (x0, y0, x1, y1), colour = found
    radius = min(im.size) * 0.04
    grow = int(radius * 0.6)
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rectangle((x0 - grow, y0 - grow, x1 + grow, y1 + grow), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius))
    return Image.composite(Image.new("RGB", im.size, colour), im, mask)


def round_dw_lens(im: Image.Image, fill: tuple[int, int, int, int] | None = None) -> Image.Image:
    """DW_emissive and DW_pz of the pack put the drone's lens on a white square.

    Keeps a round rim around the lens: the square outside a disc is replaced by
    `fill`, or by the hull colour sampled around the square. Coordinates are those
    of the 256 px exports, scaled to the image size.
    """
    im = im.convert("RGBA")
    px = im.load()
    k = im.width / 256
    cx, cy, r = 133 * k, 125 * k, 19 * k
    x0, y0, x1, y1 = (round(v * k) for v in (100, 101, 155, 154))  # the square and its antialiased edge

    def white(p: tuple[int, int, int, int]) -> bool:
        return p[3] > 128 and min(p[:3]) > 140

    if fill is None:
        ring = [px[x, y] for y in range(y0 - round(8 * k), y1 + round(8 * k))
                for x in range(x0 - round(8 * k), x1 + round(8 * k))
                if not (x0 <= x <= x1 and y0 <= y <= y1) and px[x, y][3] > 200 and not white(px[x, y])]
        fill = tuple(sorted(c[i] for c in ring)[len(ring) // 2] for i in range(4)) if ring else (40, 40, 40, 255)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if (x - cx) ** 2 + (y - cy) ** 2 > r * r:
                px[x, y] = fill
    return im


def atlas(pack: Path, suffix: str, sub: str, dst: Path) -> None:
    sheet = Image.new("RGBA", (COLS * CELL, ROWS * CELL), (0, 0, 0, 0))
    for i, sym in enumerate(SYMBOLS):
        name = f"{sym}{suffix}.png"
        src = pack / "exports/symbols/256" / sub / name
        with Image.open(src) as raw:
            im = clean(raw).convert("RGBA")
        if sym == "DW" and suffix == "_emissive":
            im = round_dw_lens(im, (0, 0, 0, 255))
        elif sym == "DW" and suffix == "_pz":
            im = round_dw_lens(im)
        im = fit(im, (ART, ART))
        x = (i % COLS) * CELL + (CELL - ART) // 2
        y = (i // COLS) * CELL + (CELL - ART) // 2
        sheet.paste(im, (x, y), im)
    save_webp(sheet, dst, 88)


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    pack = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "frontend/src/assets/art"

    # symbols: base art, win glow masks (emissive) and PROTOCOL ZERO variants
    atlas(pack, "", "", out / "symbols/atlas_base.webp")
    atlas(pack, "_emissive", "", out / "symbols/atlas_emissive.webp")
    atlas(pack, "_pz", "pz", out / "symbols/atlas_pz.webp")
    convert(pack / "symbols/SC_sixth.png", out / "symbols/sc_sixth.webp", (256, 256), 88)
    for n in ("crate_big", "crate_big_open"):
        convert(pack / f"symbols/{n}.png", out / f"symbols/{n}.webp", (320, 320), 85)
    for n in ("pz_lock", "pz_shift", "pz_rewrite"):
        convert(pack / f"symbols/pz/{n}.png", out / f"symbols/{n}.webp", (256, 256), 88)

    # backgrounds: one flat composite per level and orientation (loaded on demand)
    for src in sorted((pack / "backgrounds").glob("bg_*.png")):
        if any(t in src.stem for t in ("_far", "_mid", "_near", "transition")):
            continue
        size = (1920, 1080) if src.stem.endswith("16x9") else (1080, 2340)
        with Image.open(src) as raw:
            im = fit(clean(raw).convert("RGB"), size)
        if src.stem in FEATHER:
            im = feather_reserved_zone(im)
        save_webp(im, out / f"backgrounds/{src.stem}.webp", 78)

    # interface
    ui = pack / "ui"
    for lv in LEVELS:
        convert(ui / f"grid_frame_{lv}.png", out / f"ui/grid_frame_{lv}.webp", (768, 768), 85)
    convert(ui / "cell_bg.png", out / "ui/cell_bg.webp", (128, 128), 85)
    for state in ("idle", "hover", "pressed", "disabled"):
        convert(ui / f"btn_spin_{state}.png", out / f"ui/btn_spin_{state}.webp", (256, 256), 85)
        convert(ui / f"btn_icon_{state}.png", out / f"ui/btn_icon_{state}.webp", (96, 96), 85)
        for kind in ("primary", "secondary"):
            convert(ui / f"btn_{kind}_{state}.png", out / f"ui/btn_{kind}_{state}.webp", (384, 128), 85)
    for part in ("frame", "fill", "full"):
        convert(ui / f"energy_meter_{part}.png", out / f"ui/energy_meter_{part}.webp", (384, 64), 85)
    convert(ui / "freespins_counter.png", out / "ui/freespins_counter_base.webp", (384, 160), 85)
    for lv in LEVELS[1:]:
        convert(ui / f"freespins_counter_{lv}.png", out / f"ui/freespins_counter_{lv}.webp", (384, 160), 85)
    convert(ui / "multiplier_badge.png", out / "ui/multiplier_badge.webp", (192, 192), 85)
    for tier in ("big", "mega", "epic", "legendary", "max", "cap"):
        convert(ui / f"win_plate_{tier}.png", out / f"ui/win_plate_{tier}.webp", (1280, 720), 80)
    convert(ui / "fs_end_plate.png", out / "ui/fs_end_plate_base.webp", (1280, 720), 80)
    for lv in LEVELS[1:]:
        convert(ui / f"fs_end_plate_{lv}.png", out / f"ui/fs_end_plate_{lv}.webp", (1280, 720), 80)
    for f in ("breach", "overclock", "collapse"):
        convert(ui / f"feature_card_{f}.png", out / f"ui/feature_card_{f}.webp", (360, 504), 80)
    for v in ("stable", "dynamic", "chaos"):
        convert(ui / f"volatility_{v}.png", out / f"ui/volatility_{v}.webp", (96, 96), 85)
    convert(ui / "panel_holo.png", out / "ui/panel_holo.webp", (256, 256), 85)
    convert(ui / "confirm_frame.png", out / "ui/confirm_frame.webp", (256, 256), 85)

    # effects (black-background ones are drawn with additive blending)
    fx = pack / "effects"
    for lv in LEVELS[1:]:
        convert(fx / f"portal_{lv}.png", out / f"effects/portal_{lv}.webp", (512, 512), 80)
    for i in range(1, 5):
        convert(fx / f"lightning_0{i}.png", out / f"effects/lightning_0{i}.webp", (512, 128), 80, gray=True)
    convert(fx / "halo_radial.png", out / "effects/halo_radial.webp", (256, 256), 80, gray=True)
    convert(fx / "particles_atlas.png", out / "effects/particles_atlas.webp", (1024, 1024), 85)
    convert(fx / "drone_intervention.png", out / "effects/drone_intervention.webp", (512, 256), 85)
    convert(fx / "energy_trail.png", out / "effects/energy_trail.webp", (256, 32), 85)

    # branding
    br = pack / "branding"
    convert(br / "logo_main.png", out / "branding/logo_main.webp", (720, 240), 88)
    convert(br / "loading_16x9.png", out / "branding/loading_16x9.webp", (1600, 900), 78)
    convert(br / "loading_9x19.png", out / "branding/loading_9x19.webp", (720, 1560), 78)
    with Image.open(br / "icon_128.png") as raw:
        icon = fit(clean(raw), (64, 64))
    (out / "branding").mkdir(parents=True, exist_ok=True)
    icon.save(out / "branding/favicon.png", "PNG", optimize=True)

    total = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    count = sum(1 for p in out.rglob("*") if p.is_file())
    print(f"{count} files, {total / 1e6:.2f} MB -> {out}")


if __name__ == "__main__":
    main()
