"""
test_design_tokens.py
=====================
Automated WCAG 2.1 token contrast, typography, and geometry verification
test suite for the FoodVision INSTRUMENT design system.

Extracts CSS custom properties from frontend/src/index.css at test runtime and
computes contrast ratios dynamically using the exact standard WCAG 2.1 / IEC 61966-2-1
formula (linearise sRGB with the 0.04045 threshold, then (L1 + 0.05) / (L2 + 0.05)).
"""

import math
import re
import unittest
from pathlib import Path

# Path to frontend/src/index.css from backend/tests/
CSS_PATH = Path(__file__).resolve().parent.parent.parent / "frontend" / "src" / "index.css"


def srgb_channel_to_linear(c: float) -> float:
    """Standard IEC 61966-2-1 / WCAG 2.1 sRGB linearisation with 0.04045 threshold."""
    return c / 12.92 if c <= 0.04045 else math.pow((c + 0.055) / 1.055, 2.4)


def parse_color_hex(hex_str: str) -> tuple[float, float, float]:
    clean = hex_str.strip().lstrip("#")
    if len(clean) == 3:
        clean = "".join(ch * 2 for ch in clean)
    r = int(clean[0:2], 16) / 255.0
    g = int(clean[2:4], 16) / 255.0
    b = int(clean[4:6], 16) / 255.0
    return r, g, b


def relative_luminance(r: float, g: float, b: float) -> float:
    """WCAG 2.1 relative luminance: 0.2126 * R + 0.7152 * G + 0.0722 * B."""
    r_lin = srgb_channel_to_linear(r)
    g_lin = srgb_channel_to_linear(g)
    b_lin = srgb_channel_to_linear(b)
    return 0.2126 * r_lin + 0.7152 * g_lin + 0.0722 * b_lin


def contrast_ratio(color_a: str, color_b: str) -> float:
    """WCAG 2.1 contrast ratio: (L1 + 0.05) / (L2 + 0.05) where L1 is lighter."""
    lum_a = relative_luminance(*parse_color_hex(color_a))
    lum_b = relative_luminance(*parse_color_hex(color_b))
    lighter = max(lum_a, lum_b)
    darker = min(lum_a, lum_b)
    return (lighter + 0.05) / (darker + 0.05)


class TestDesignTokens(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        self_css = CSS_PATH.read_text(encoding="utf-8")
        cls.css_content = self_css

        # Extract :root (dark default) tokens
        root_match = re.search(r":root\s*\{([^}]+)\}", self_css)
        cls.dark_tokens = {}
        if root_match:
            for match in re.finditer(r"--([a-zA-Z0-9_-]+):\s*([^;]+);", root_match.group(1)):
                cls.dark_tokens[match.group(1)] = match.group(2).strip()

        # Extract .light tokens
        light_match = re.search(r"\.light\s*\{([^}]+)\}", self_css)
        cls.light_tokens = {}
        if light_match:
            for match in re.finditer(r"--([a-zA-Z0-9_-]+):\s*([^;]+);", light_match.group(1)):
                cls.light_tokens[match.group(1)] = match.group(2).strip()

        cls.dark_surfaces = {
            "bg": cls.dark_tokens["color-bg"],
            "surface-1": cls.dark_tokens["color-surface-1"],
            "surface-2": cls.dark_tokens["color-surface-2"],
            "surface-3": cls.dark_tokens["color-surface-3"],
        }

        cls.light_surfaces = {
            "bg": cls.light_tokens["color-bg"],
            "surface-1": cls.light_tokens["color-surface-1"],
            "surface-2": cls.light_tokens["color-surface-2"],
            "surface-3": cls.light_tokens["color-surface-3"],
        }

    def test_01_formula_verification(self):
        """Verify WCAG 2.1 linearisation formula with known test vectors."""
        # #ECEAE4 on #0E1013 must be ~15.84:1
        ratio_text_dark = contrast_ratio("#ECEAE4", "#0E1013")
        self.assertAlmostEqual(ratio_text_dark, 15.84, delta=0.1)

        # #8A9099 on #0E1013 must be ~5.92:1
        ratio_text3_dark = contrast_ratio("#8A9099", "#0E1013")
        self.assertAlmostEqual(ratio_text3_dark, 5.92, delta=0.1)

    def test_02_dark_theme_text_tokens_on_all_surfaces(self):
        """Dark theme: text, text-2, text-3 must be >= 4.5:1 against EVERY surface (bg, s1, s2, s3)."""
        text_tokens = {
            "color-text": self.dark_tokens["color-text"],
            "color-text-2": self.dark_tokens["color-text-2"],
            "color-text-3": self.dark_tokens["color-text-3"],
        }
        for token_name, color in text_tokens.items():
            for surf_name, surf_color in self.dark_surfaces.items():
                cr = contrast_ratio(color, surf_color)
                self.assertGreaterEqual(
                    cr, 4.5,
                    f"Dark {token_name} ({color}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 4.5:1"
                )

    def test_03_dark_theme_status_and_accent_tokens_on_all_surfaces(self):
        """Dark theme: accent, success, warning, error must be >= 4.5:1 against EVERY surface."""
        status_tokens = {
            "color-accent": self.dark_tokens["color-accent"],
            "color-success": self.dark_tokens["color-success"],
            "color-warning": self.dark_tokens["color-warning"],
            "color-error": self.dark_tokens["color-error"],
        }
        for token_name, color in status_tokens.items():
            for surf_name, surf_color in self.dark_surfaces.items():
                cr = contrast_ratio(color, surf_color)
                self.assertGreaterEqual(
                    cr, 4.5,
                    f"Dark {token_name} ({color}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 4.5:1"
                )

    def test_04_dark_theme_controls_focus_and_meter(self):
        """Dark theme: ctrl borders, focus ring, and meter fill against track must be >= 3:1."""
        ctrl_border = self.dark_tokens["color-ctrl-border"]
        accent = self.dark_tokens["color-accent"]
        on_accent = self.dark_tokens["color-on-accent"]
        meter_track = self.dark_tokens["color-surface-3"]

        # Control border against all surfaces >= 3:1
        for surf_name, surf_color in self.dark_surfaces.items():
            cr = contrast_ratio(ctrl_border, surf_color)
            self.assertGreaterEqual(
                cr, 3.0,
                f"Dark ctrl-border ({ctrl_border}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 3.0:1"
            )

        # Focus ring (accent) against all surfaces >= 3:1
        for surf_name, surf_color in self.dark_surfaces.items():
            cr = contrast_ratio(accent, surf_color)
            self.assertGreaterEqual(
                cr, 3.0,
                f"Dark focus ring ({accent}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 3.0:1"
            )

        # Accent on on-accent (solid buttons) >= 4.5:1
        cr_btn = contrast_ratio(accent, on_accent)
        self.assertGreaterEqual(cr_btn, 4.5, f"Dark button accent/on-accent {cr_btn:.2f}:1 < 4.5:1")

        # Meter fill (accent) against track (surface-3) >= 3:1
        cr_meter = contrast_ratio(accent, meter_track)
        self.assertGreaterEqual(cr_meter, 3.0, f"Dark meter fill vs track {cr_meter:.2f}:1 < 3.0:1")

    def test_05_light_theme_text_tokens_on_all_surfaces(self):
        """Light theme: text, text-2, text-3 must be >= 4.5:1 against EVERY surface (bg, s1, s2, s3)."""
        text_tokens = {
            "color-text": self.light_tokens["color-text"],
            "color-text-2": self.light_tokens["color-text-2"],
            "color-text-3": self.light_tokens["color-text-3"],
        }
        for token_name, color in text_tokens.items():
            for surf_name, surf_color in self.light_surfaces.items():
                cr = contrast_ratio(color, surf_color)
                self.assertGreaterEqual(
                    cr, 4.5,
                    f"Light {token_name} ({color}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 4.5:1"
                )

    def test_06_light_theme_status_and_accent_tokens_on_all_surfaces(self):
        """Light theme: accent, success, warning, error must be >= 4.5:1 against EVERY surface."""
        status_tokens = {
            "color-accent": self.light_tokens["color-accent"],
            "color-success": self.light_tokens["color-success"],
            "color-warning": self.light_tokens["color-warning"],
            "color-error": self.light_tokens["color-error"],
        }
        for token_name, color in status_tokens.items():
            for surf_name, surf_color in self.light_surfaces.items():
                cr = contrast_ratio(color, surf_color)
                self.assertGreaterEqual(
                    cr, 4.5,
                    f"Light {token_name} ({color}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 4.5:1"
                )

    def test_07_light_theme_controls_focus_and_meter(self):
        """Light theme: ctrl borders, focus ring, and meter fill against track must be >= 3:1."""
        ctrl_border = self.light_tokens["color-ctrl-border"]
        accent = self.light_tokens["color-accent"]
        on_accent = self.light_tokens["color-on-accent"]
        meter_track = self.light_tokens["color-surface-3"]

        # Control border against all surfaces >= 3:1
        for surf_name, surf_color in self.light_surfaces.items():
            cr = contrast_ratio(ctrl_border, surf_color)
            self.assertGreaterEqual(
                cr, 3.0,
                f"Light ctrl-border ({ctrl_border}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 3.0:1"
            )

        # Focus ring (accent) against all surfaces >= 3:1
        for surf_name, surf_color in self.light_surfaces.items():
            cr = contrast_ratio(accent, surf_color)
            self.assertGreaterEqual(
                cr, 3.0,
                f"Light focus ring ({accent}) on {surf_name} ({surf_color}) is {cr:.2f}:1 < 3.0:1"
            )

        # Accent on on-accent (solid buttons) >= 4.5:1
        cr_btn = contrast_ratio(accent, on_accent)
        self.assertGreaterEqual(cr_btn, 4.5, f"Light button accent/on-accent {cr_btn:.2f}:1 < 4.5:1")

        # Meter fill (accent) against track (surface-3) >= 3:1
        cr_meter = contrast_ratio(accent, meter_track)
        self.assertGreaterEqual(cr_meter, 3.0, f"Light meter fill vs track {cr_meter:.2f}:1 < 3.0:1")

    def test_08_strictly_two_radii_tokens(self):
        """System must define strictly 8px control radius and 15px card radius."""
        r_ctrl = self.dark_tokens.get("r-ctrl")
        r_card = self.dark_tokens.get("r-card")
        self.assertEqual(r_ctrl, "8px", "Control radius token must be strictly 8px")
        self.assertEqual(r_card, "15px", "Card radius token must be strictly 15px")

    def test_09_strictly_seven_font_sizes(self):
        """System must define strictly seven font sizes: 12, 14, 16, 20, 28, 40, 56px."""
        expected_sizes = {"12px", "14px", "16px", "20px", "28px", "40px", "56px"}
        actual_sizes = {
            self.dark_tokens.get("fs-12"),
            self.dark_tokens.get("fs-14"),
            self.dark_tokens.get("fs-16"),
            self.dark_tokens.get("fs-20"),
            self.dark_tokens.get("fs-28"),
            self.dark_tokens.get("fs-40"),
            self.dark_tokens.get("fs-56"),
        }
        self.assertEqual(actual_sizes, expected_sizes)

    def test_10_strictly_three_weights(self):
        """System must define strictly three weights: 400, 500, 600."""
        expected_weights = {"400", "500", "600"}
        actual_weights = {
            self.dark_tokens.get("fw-regular"),
            self.dark_tokens.get("fw-medium"),
            self.dark_tokens.get("fw-semibold"),
        }
        self.assertEqual(actual_weights, expected_weights)

    def test_11_strictly_nine_spacing_steps(self):
        """System must define strictly nine spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96px."""
        expected_spacings = {"4px", "8px", "12px", "16px", "24px", "32px", "48px", "64px", "96px"}
        actual_spacings = {
            self.dark_tokens.get("sp-1"),
            self.dark_tokens.get("sp-2"),
            self.dark_tokens.get("sp-3"),
            self.dark_tokens.get("sp-4"),
            self.dark_tokens.get("sp-5"),
            self.dark_tokens.get("sp-6"),
            self.dark_tokens.get("sp-7"),
            self.dark_tokens.get("sp-8"),
            self.dark_tokens.get("sp-9"),
        }
        self.assertEqual(actual_spacings, expected_spacings)

    def test_12_phase2_meter_and_ranked_bars_contrast(self):
        """Phase 2: Warning meter fill vs track, tick indicator vs track, and ranked bar fill vs track >= 3:1."""
        # Dark theme
        dark_s3 = self.dark_surfaces["surface-3"]
        cr_dark_warn_meter = contrast_ratio(self.dark_tokens["color-warning"], dark_s3)
        self.assertGreaterEqual(cr_dark_warn_meter, 3.0, f"Dark warning meter fill vs track {cr_dark_warn_meter:.2f}:1 < 3.0:1")

        cr_dark_tick = contrast_ratio(self.dark_tokens["color-text"], dark_s3)
        self.assertGreaterEqual(cr_dark_tick, 3.0, f"Dark tick vs track {cr_dark_tick:.2f}:1 < 3.0:1")

        cr_dark_ranked_bar = contrast_ratio(self.dark_tokens["color-text-3"], dark_s3)
        self.assertGreaterEqual(cr_dark_ranked_bar, 3.0, f"Dark ranked bar fill vs track {cr_dark_ranked_bar:.2f}:1 < 3.0:1")

        # Light theme
        light_s3 = self.light_surfaces["surface-3"]
        cr_light_warn_meter = contrast_ratio(self.light_tokens["color-warning"], light_s3)
        self.assertGreaterEqual(cr_light_warn_meter, 3.0, f"Light warning meter fill vs track {cr_light_warn_meter:.2f}:1 < 3.0:1")

        cr_light_tick = contrast_ratio(self.light_tokens["color-text"], light_s3)
        self.assertGreaterEqual(cr_light_tick, 3.0, f"Light tick vs track {cr_light_tick:.2f}:1 < 3.0:1")

        cr_light_ranked_bar = contrast_ratio(self.light_tokens["color-text-3"], light_s3)
        self.assertGreaterEqual(cr_light_ranked_bar, 3.0, f"Light ranked bar fill vs track {cr_light_ranked_bar:.2f}:1 < 3.0:1")

    def test_13_phase3_sidepanel_and_badge_contrast(self):
        """Phase 3: Side panel surfaces, confident/warning badge text (>=4.5:1), and badge borders (>=3:1)."""
        # Dark theme
        # Confident badge (color-success) on surface-1 and surface-2
        for sname in ["surface-1", "surface-2"]:
            scolor = self.dark_surfaces[sname]
            cr_success = contrast_ratio(self.dark_tokens["color-success"], scolor)
            self.assertGreaterEqual(cr_success, 4.5, f"Dark confident badge text on {sname} {cr_success:.2f}:1 < 4.5:1")

            cr_warn = contrast_ratio(self.dark_tokens["color-warning"], scolor)
            self.assertGreaterEqual(cr_warn, 4.5, f"Dark warning badge text on {sname} {cr_warn:.2f}:1 < 4.5:1")

        # Side panel borders / interactive badge borders against surface-1 (>=3:1 non-text boundary)
        cr_dark_border = contrast_ratio(self.dark_tokens["color-ctrl-border"], self.dark_surfaces["surface-1"])
        self.assertGreaterEqual(cr_dark_border, 3.0, f"Dark border on surface-1 {cr_dark_border:.2f}:1 < 3.0:1")

        # Light theme
        for sname in ["surface-1", "surface-2"]:
            scolor = self.light_surfaces[sname]
            cr_success = contrast_ratio(self.light_tokens["color-success"], scolor)
            self.assertGreaterEqual(cr_success, 4.5, f"Light confident badge text on {sname} {cr_success:.2f}:1 < 4.5:1")

            cr_warn = contrast_ratio(self.light_tokens["color-warning"], scolor)
            self.assertGreaterEqual(cr_warn, 4.5, f"Light warning badge text on {sname} {cr_warn:.2f}:1 < 4.5:1")

        cr_light_border = contrast_ratio(self.light_tokens["color-ctrl-border"], self.light_surfaces["surface-1"])
        self.assertGreaterEqual(cr_light_border, 3.0, f"Light border on surface-1 {cr_light_border:.2f}:1 < 3.0:1")

    def test_14_phase3_heat_and_chart_contrast(self):
        """Phase 3: Error/heat highlights (>=4.5:1 text) and chart vector paths (>=3:1 non-text)."""
        # Dark theme
        for sname in ["surface-1", "surface-2"]:
            scolor = self.dark_surfaces[sname]
            cr_err = contrast_ratio(self.dark_tokens["color-error"], scolor)
            self.assertGreaterEqual(cr_err, 4.5, f"Dark error text on {sname} {cr_err:.2f}:1 < 4.5:1")

        # Chart curve (color-accent) on surface-1 and surface-2 >= 3:1 (non-text graphical item)
        for sname in ["surface-1", "surface-2"]:
            scolor = self.dark_surfaces[sname]
            cr_chart = contrast_ratio(self.dark_tokens["color-accent"], scolor)
            self.assertGreaterEqual(cr_chart, 3.0, f"Dark chart accent line on {sname} {cr_chart:.2f}:1 < 3.0:1")

        # Light theme
        for sname in ["surface-1", "surface-2"]:
            scolor = self.light_surfaces[sname]
            cr_err = contrast_ratio(self.light_tokens["color-error"], scolor)
            self.assertGreaterEqual(cr_err, 4.5, f"Light error text on {sname} {cr_err:.2f}:1 < 4.5:1")

        for sname in ["surface-1", "surface-2"]:
            scolor = self.light_surfaces[sname]
            cr_chart = contrast_ratio(self.light_tokens["color-accent"], scolor)
            self.assertGreaterEqual(cr_chart, 3.0, f"Light chart accent line on {sname} {cr_chart:.2f}:1 < 3.0:1")


if __name__ == "__main__":
    unittest.main()

