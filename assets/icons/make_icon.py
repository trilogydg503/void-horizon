r"""Generate assets/icons/void-horizon.ico for VOID HORIZON.

Obsidian rounded tile, dark planet limb with an emerald->cyan horizon arc,
atmosphere glow, and a dawn flare at the crest. Each icon size is rendered
separately at 8x supersampling so small sizes keep a legible arc.

Usage (PowerShell, from the repo root):
    python tools\make_icon.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
SS = 8  # supersampling factor

EMERALD = np.array([0.06, 0.94, 0.62])
CYAN = np.array([0.13, 0.83, 0.93])
WHITE = np.array([1.0, 1.0, 1.0])
TILE_TOP = np.array([0.045, 0.062, 0.080])
TILE_BOT = np.array([0.016, 0.022, 0.030])
PLANET = np.array([0.008, 0.012, 0.016])

# Planet geometry in normalized tile coordinates (0..1).
PCX, PCY, PR = 0.5, 1.40, 0.82  # crest of horizon at y = 0.58
CREST_Y = PCY - PR


def rounded_rect_sd(nx, ny, margin, radius):
    half = 0.5 - margin
    qx = np.abs(nx - 0.5) - (half - radius)
    qy = np.abs(ny - 0.5) - (half - radius)
    outside = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))
    inside = np.minimum(np.maximum(qx, qy), 0)
    return outside + inside - radius


def render(size):
    n = size * SS
    px = 1.0 / n            # one supersampled pixel, normalized
    tp = 1.0 / size         # one target pixel, normalized
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float64)
    nx = (xx + 0.5) / n
    ny = (yy + 0.5) / n

    small = size <= 32
    margin = 0.02 if small else 0.045
    radius = 0.20

    # --- tile ---------------------------------------------------------------
    sd = rounded_rect_sd(nx, ny, margin, radius)
    tile_a = np.clip(0.5 - sd / px, 0, 1)
    t = ((ny - margin) / (1 - 2 * margin)).clip(0, 1)[..., None]
    rgb = TILE_TOP * (1 - t) + TILE_BOT * t

    # Faint cyan inner edge near the top of the tile (large sizes only).
    if size >= 48:
        edge = np.clip(1 - np.abs(sd + 0.75 * tp) / (0.75 * tp), 0, 1)
        edge *= np.clip(1.2 - ny * 1.6, 0, 1)
        rgb += CYAN * (edge * 0.18)[..., None]

    # --- geometry relative to the planet -----------------------------------
    dx = nx - PCX
    dy = ny - PCY
    d = np.hypot(dx, dy)
    theta = np.arctan2(dx, -dy)  # 0 at crest, +/- toward the sides
    hue = np.clip((nx - 0.1) / 0.8, 0, 1)[..., None]
    rim_color = EMERALD * (1 - hue) + CYAN * hue
    focus = np.exp(-(theta / 0.55) ** 2)

    # --- stars (large sizes only) ------------------------------------------
    if size >= 64:
        rng = np.random.default_rng(1337)
        for _ in range(14):
            sx, sy = rng.uniform(0.14, 0.86), rng.uniform(0.12, 0.46)
            if abs(sx - 0.5) < 0.12 and sy > 0.36:
                continue
            r = np.hypot(nx - sx, ny - sy)
            s = rng.uniform(0.35, 0.8) * np.exp(-(r / (0.55 * tp)) ** 2)
            rgb += (WHITE * 0.6 + CYAN * 0.4) * s[..., None]

    # --- atmosphere glow above the horizon ---------------------------------
    above = np.clip(d - PR, 0, None)
    glow_w = max(0.11, 2.5 * tp)
    atmos = np.exp(-above / glow_w) * (0.25 + 0.75 * focus) * 0.55
    atmos *= (d > PR - px)
    rgb += rim_color * atmos[..., None]

    # --- planet body --------------------------------------------------------
    body = np.clip((PR - d) / px + 0.5, 0, 1)[..., None]
    depth = np.clip((d - (PR - 0.35)) / 0.35, 0, 1)[..., None]  # lighter near rim
    planet_rgb = PLANET + rim_color * 0.10 * depth ** 3
    rgb = rgb * (1 - body) + planet_rgb * body

    # --- rim glow + crisp rim ----------------------------------------------
    rim_w = max(0.030, 1.25 * tp)
    ring_dist = np.abs(d - PR)
    rim_glow = np.exp(-(ring_dist / max(0.045, 1.6 * tp)) ** 2) * (0.35 + 0.65 * focus) * 0.55
    rgb += rim_color * rim_glow[..., None]
    rim = np.clip((rim_w / 2 - ring_dist) / px + 0.5, 0, 1)
    rim_strength = 0.62 + 0.38 * focus
    rim_rgb = rim_color * (1 - 0.45 * focus[..., None]) + WHITE * (0.45 * focus[..., None])
    rim_a = (rim * rim_strength)[..., None]
    rgb = rgb * (1 - rim_a) + rim_rgb * rim_a

    # --- dawn flare at the crest -------------------------------------------
    fx = nx - PCX
    fy = ny - CREST_Y
    fr = np.hypot(fx, fy)
    core_r = max(0.032, 1.1 * tp)
    core = np.exp(-(fr / core_r) ** 2) * 1.6
    halo = np.exp(-(fr / max(0.11, 2.5 * tp)) ** 2) * 0.45
    thick = max(0.0055, 0.42 * tp)
    streak_h = np.exp(-(fy / thick) ** 2) * np.exp(-np.abs(fx) / 0.13) * 1.0
    streak_v = np.exp(-(fx / thick) ** 2) * np.exp(-np.abs(fy) / 0.075) * 0.8
    streak_v *= np.where(fy > 0, np.exp(-fy / 0.02), 1.0)  # keep out of planet
    if small:
        streak_v *= 0.6
    flare = core + halo + streak_h + streak_v
    flare_color = WHITE * 0.7 + CYAN * 0.3
    rgb += flare_color * flare[..., None]

    rgb = np.clip(rgb, 0, 1)
    rgba = np.dstack([rgb, tile_a])
    img = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA")
    return img.resize((size, size), Image.LANCZOS)


def main():
    root = Path(__file__).resolve().parent.parent
    out_dir = root / "assets" / "icons"
    out_dir.mkdir(parents=True, exist_ok=True)
    images = [render(s) for s in SIZES]
    largest = images[-1]
    ico_path = out_dir / "void-horizon.ico"
    largest.save(
        ico_path,
        format="ICO",
        sizes=[(s, s) for s in SIZES],
        append_images=images[:-1],
    )
    print(f"wrote {ico_path} ({ico_path.stat().st_size} bytes), sizes: {SIZES}")


if __name__ == "__main__":
    main()
