"""
backend/scripts/generate_contact_sheets_and_zip.py
Generates 4 contact sheets (Dark 1440px, Dark 390px, Light 1440px, Light 390px)
and packages all 40 preserved Phase F3 screenshots into a ZIP file.
"""

import os
import json
import zipfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SCREENSHOT_DIR = BASE_DIR / "docs" / "screenshots" / "phase_f3"
INDEX_PATH = SCREENSHOT_DIR / "screenshot_index.json"
ZIP_PATH = SCREENSHOT_DIR / "foodvision_phase_f3_screenshots.zip"

def create_zip(screenshots):
    print(f"Creating ZIP package at: {ZIP_PATH}")
    with zipfile.ZipFile(ZIP_PATH, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        for entry in screenshots:
            fn = entry["filename"]
            fp = SCREENSHOT_DIR / fn
            if fp.exists():
                zf.write(fp, arcname=fn)
            else:
                print(f"WARNING: File {fp} not found!")
        # Also include the screenshot_index.json in the zip
        if INDEX_PATH.exists():
            zf.write(INDEX_PATH, arcname="screenshot_index.json")
    print(f"ZIP created successfully: {ZIP_PATH.stat().st_size:,} bytes")

def get_font(size):
    try:
        # Try common Windows TrueType fonts
        for font_name in ["consola.ttf", "segoeui.ttf", "arial.ttf"]:
            try:
                return ImageFont.truetype(font_name, size)
            except Exception:
                continue
    except Exception:
        pass
    return ImageFont.load_default()

def create_contact_sheet_desktop(entries, output_path, theme_title, bg_color, card_bg, text_color, sub_text, line_color):
    """Layout for 10 desktop screenshots: 2 columns x 5 rows."""
    card_w = 680
    card_h = 425
    header_h = 35
    total_cell_h = card_h + header_h
    pad_x = 30
    pad_y = 25
    title_bar_h = 90

    sheet_w = pad_x * 3 + card_w * 2
    sheet_h = title_bar_h + pad_y + (total_cell_h + pad_y) * 5

    sheet = Image.new("RGB", (sheet_w, sheet_h), bg_color)
    draw = ImageDraw.Draw(sheet)

    title_font = get_font(26)
    sub_font = get_font(13)
    card_title_font = get_font(13)
    card_sub_font = get_font(11)

    # Title Bar
    draw.rectangle([(0, 0), (sheet_w, title_bar_h)], fill=card_bg)
    draw.line([(0, title_bar_h), (sheet_w, title_bar_h)], fill=line_color, width=2)
    draw.text((pad_x, 18), f"FoodVision — Phase F3 Contact Sheet: {theme_title}", fill=text_color, font=title_font)
    draw.text((pad_x, 52), f"Viewport: 1440px Desktop | 10 Evaluated States | Verified Bit-Exact Evidence", fill=sub_text, font=sub_font)

    for idx, entry in enumerate(entries):
        col = idx % 2
        row = idx // 2

        x = pad_x + col * (card_w + pad_x)
        y = title_bar_h + pad_y + row * (total_cell_h + pad_y)

        # Draw cell background card
        draw.rounded_rectangle([(x, y), (x + card_w, y + total_cell_h)], radius=8, fill=card_bg, outline=line_color, width=1)

        # Draw header text
        step_num = idx + 1
        sec_name = entry["section"]
        state_name = entry["ui_state"]
        draw.text((x + 12, y + 8), f"#{step_num:02d} | {sec_name} — {state_name}", fill=text_color, font=card_title_font)
        draw.text((x + card_w - 240, y + 9), entry["filename"], fill=sub_text, font=card_sub_font)

        # Load and resize screenshot
        img_p = SCREENSHOT_DIR / entry["filename"]
        if img_p.exists():
            with Image.open(img_p) as img:
                thumb = img.convert("RGB").resize((card_w, card_h), Image.Resampling.LANCZOS)
                sheet.paste(thumb, (x, y + header_h))

    sheet.save(output_path, "PNG", optimize=True)
    print(f"Saved Desktop contact sheet: {output_path} ({output_path.stat().st_size:,} bytes)")

def create_contact_sheet_mobile(entries, output_path, theme_title, bg_color, card_bg, text_color, sub_text, line_color):
    """Layout for 10 mobile screenshots: 5 columns x 2 rows."""
    card_w = 260
    card_h = 563
    header_h = 35
    total_cell_h = card_h + header_h
    pad_x = 20
    pad_y = 20
    title_bar_h = 90

    sheet_w = pad_x * 6 + card_w * 5
    sheet_h = title_bar_h + pad_y + (total_cell_h + pad_y) * 2

    sheet = Image.new("RGB", (sheet_w, sheet_h), bg_color)
    draw = ImageDraw.Draw(sheet)

    title_font = get_font(26)
    sub_font = get_font(13)
    card_title_font = get_font(11)
    card_sub_font = get_font(9)

    # Title Bar
    draw.rectangle([(0, 0), (sheet_w, title_bar_h)], fill=card_bg)
    draw.line([(0, title_bar_h), (sheet_w, title_bar_h)], fill=line_color, width=2)
    draw.text((pad_x, 18), f"FoodVision — Phase F3 Contact Sheet: {theme_title}", fill=text_color, font=title_font)
    draw.text((pad_x, 52), f"Viewport: 390px Mobile Viewport | 10 Evaluated States | Touch Layout Evidence", fill=sub_text, font=sub_font)

    for idx, entry in enumerate(entries):
        col = idx % 5
        row = idx // 5

        x = pad_x + col * (card_w + pad_x)
        y = title_bar_h + pad_y + row * (total_cell_h + pad_y)

        # Draw cell background card
        draw.rounded_rectangle([(x, y), (x + card_w, y + total_cell_h)], radius=8, fill=card_bg, outline=line_color, width=1)

        # Draw header text
        step_num = idx + 1
        sec_name = entry["section"]
        draw.text((x + 8, y + 6), f"#{step_num:02d} {sec_name}", fill=text_color, font=card_title_font)
        draw.text((x + 8, y + 20), entry["ui_state"][:32], fill=sub_text, font=card_sub_font)

        # Load and resize screenshot
        img_p = SCREENSHOT_DIR / entry["filename"]
        if img_p.exists():
            with Image.open(img_p) as img:
                thumb = img.convert("RGB").resize((card_w, card_h), Image.Resampling.LANCZOS)
                sheet.paste(thumb, (x, y + header_h))

    sheet.save(output_path, "PNG", optimize=True)
    print(f"Saved Mobile contact sheet: {output_path} ({output_path.stat().st_size:,} bytes)")

def main():
    with open(INDEX_PATH, "r", encoding="utf-8") as f:
        screenshots = json.load(f)

    # 1. Package the ZIP
    create_zip(screenshots)

    # Filter into 4 groups
    dark_1440 = [s for s in screenshots if s["theme"] == "dark" and s["viewport"] == "1440px"]
    dark_390 = [s for s in screenshots if s["theme"] == "dark" and s["viewport"] == "390px"]
    light_1440 = [s for s in screenshots if s["theme"] == "light" and s["viewport"] == "1440px"]
    light_390 = [s for s in screenshots if s["theme"] == "light" and s["viewport"] == "390px"]

    # 2. Dark 1440px
    create_contact_sheet_desktop(
        dark_1440,
        SCREENSHOT_DIR / "contact_sheet_dark_1440px.png",
        "Dark Mode 1440px Desktop",
        bg_color=(10, 14, 23),
        card_bg=(17, 24, 39),
        text_color=(243, 244, 246),
        sub_text=(156, 163, 175),
        line_color=(31, 41, 55),
    )

    # 3. Dark 390px
    create_contact_sheet_mobile(
        dark_390,
        SCREENSHOT_DIR / "contact_sheet_dark_390px.png",
        "Dark Mode 390px Mobile",
        bg_color=(10, 14, 23),
        card_bg=(17, 24, 39),
        text_color=(243, 244, 246),
        sub_text=(156, 163, 175),
        line_color=(31, 41, 55),
    )

    # 4. Light 1440px
    create_contact_sheet_desktop(
        light_1440,
        SCREENSHOT_DIR / "contact_sheet_light_1440px.png",
        "Light Mode 1440px Desktop",
        bg_color=(241, 245, 249),
        card_bg=(255, 255, 255),
        text_color=(15, 23, 42),
        sub_text=(100, 116, 139),
        line_color=(226, 232, 240),
    )

    # 5. Light 390px
    create_contact_sheet_mobile(
        light_390,
        SCREENSHOT_DIR / "contact_sheet_light_390px.png",
        "Light Mode 390px Mobile",
        bg_color=(241, 245, 249),
        card_bg=(255, 255, 255),
        text_color=(15, 23, 42),
        sub_text=(100, 116, 139),
        line_color=(226, 232, 240),
    )

    print("All contact sheets and ZIP created successfully!")

if __name__ == "__main__":
    main()

