import math
import re
from pathlib import Path

css = Path("frontend/src/index.css").read_text(encoding="utf-8")
root_m = re.search(r":root\s*\{([^}]+)\}", css)
dark = dict(re.findall(r"--([a-zA-Z0-9_-]+):\s*([^;]+);", root_m.group(1)))
light_m = re.search(r"\.light\s*\{([^}]+)\}", css)
light = dict(re.findall(r"--([a-zA-Z0-9_-]+):\s*([^;]+);", light_m.group(1)))

def srgb(c):
    return c / 12.92 if c <= 0.04045 else math.pow((c + 0.055) / 1.055, 2.4)

def parse_hex(h):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(x * 2 for x in h)
    return tuple(int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))

def lum(hex_str):
    return 0.2126 * srgb(parse_hex(hex_str)[0]) + 0.7152 * srgb(parse_hex(hex_str)[1]) + 0.0722 * srgb(parse_hex(hex_str)[2])

def contrast(hex1, hex2):
    l1 = lum(hex1)
    l2 = lum(hex2)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)

dark_surfaces = {
    'bg': dark['color-bg'],
    'surface-1': dark['color-surface-1'],
    'surface-2': dark['color-surface-2'],
    'surface-3': dark['color-surface-3'],
}

light_surfaces = {
    'bg': light['color-bg'],
    'surface-1': light['color-surface-1'],
    'surface-2': light['color-surface-2'],
    'surface-3': light['color-surface-3'],
}

print("=== DARK THEME CONTRAST RATIOS ===")
for s_name, s_col in dark_surfaces.items():
    print(f"\nSurface {s_name} ({s_col}):")
    for t_name in ['color-text', 'color-text-2', 'color-text-3', 'color-accent', 'color-success', 'color-warning', 'color-error']:
        t_col = dark[t_name]
        cr = contrast(t_col, s_col)
        print(f"  {t_name:18} ({t_col}): {cr:5.2f}:1  (>=4.5:1 -> {cr >= 4.5})")
    border_col = dark['color-ctrl-border']
    cr_border = contrast(border_col, s_col)
    print(f"  color-ctrl-border  ({border_col}): {cr_border:5.2f}:1  (>=3.0:1 -> {cr_border >= 3.0})")
    focus_col = dark['color-accent']
    cr_focus = contrast(focus_col, s_col)
    print(f"  focus-ring (accent)({focus_col}): {cr_focus:5.2f}:1  (>=3.0:1 -> {cr_focus >= 3.0})")

cr_dark_btn = contrast(dark['color-accent'], dark['color-on-accent'])
print(f"\nSolid Button (accent {dark['color-accent']} on on-accent {dark['color-on-accent']}): {cr_dark_btn:.2f}:1 (>=4.5:1 -> {cr_dark_btn >= 4.5})")
cr_dark_meter = contrast(dark['color-accent'], dark['color-surface-3'])
print(f"Meter Fill vs Track (accent {dark['color-accent']} vs surface-3 {dark['color-surface-3']}): {cr_dark_meter:.2f}:1 (>=3.0:1 -> {cr_dark_meter >= 3.0})")

print("\n=== LIGHT THEME CONTRAST RATIOS ===")
for s_name, s_col in light_surfaces.items():
    print(f"\nSurface {s_name} ({s_col}):")
    for t_name in ['color-text', 'color-text-2', 'color-text-3', 'color-accent', 'color-success', 'color-warning', 'color-error']:
        t_col = light[t_name]
        cr = contrast(t_col, s_col)
        print(f"  {t_name:18} ({t_col}): {cr:5.2f}:1  (>=4.5:1 -> {cr >= 4.5})")
    border_col = light['color-ctrl-border']
    cr_border = contrast(border_col, s_col)
    print(f"  color-ctrl-border  ({border_col}): {cr_border:5.2f}:1  (>=3.0:1 -> {cr_border >= 3.0})")
    focus_col = light['color-accent']
    cr_focus = contrast(focus_col, s_col)
    print(f"  focus-ring (accent)({focus_col}): {cr_focus:5.2f}:1  (>=3.0:1 -> {cr_focus >= 3.0})")

cr_light_btn = contrast(light['color-accent'], light['color-on-accent'])
print(f"\nSolid Button (accent {light['color-accent']} on on-accent {light['color-on-accent']}): {cr_light_btn:.2f}:1 (>=4.5:1 -> {cr_light_btn >= 4.5})")
cr_light_meter = contrast(light['color-accent'], light['color-surface-3'])
print(f"Meter Fill vs Track (accent {light['color-accent']} vs surface-3 {light['color-surface-3']}): {cr_light_meter:.2f}:1 (>=3.0:1 -> {cr_light_meter >= 3.0})")
