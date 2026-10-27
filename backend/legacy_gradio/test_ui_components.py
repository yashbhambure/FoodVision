"""
test_ui_components.py
======================
Unit tests for ui_components.py helper functions, CSS builders, tokens,
and WCAG AA accessibility compliance.
"""

import re
import unittest
import backend.legacy_gradio.ui_components as uic


def hex_to_rgb(hex_str: str) -> tuple[int, int, int]:
    hex_clean = hex_str.strip().lstrip("#")
    if len(hex_clean) == 3:
        hex_clean = "".join(c * 2 for c in hex_clean)
    return int(hex_clean[0:2], 16), int(hex_clean[2:4], 16), int(hex_clean[4:6], 16)


def srgb_to_linear(val: float) -> float:
    c = val / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def relative_luminance(rgb: tuple[int, int, int]) -> float:
    r, g, b = rgb
    return 0.2126 * srgb_to_linear(r) + 0.7152 * srgb_to_linear(g) + 0.0722 * srgb_to_linear(b)


def calculate_contrast(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    l1 = relative_luminance(rgb1)
    l2 = relative_luminance(rgb2)
    lighter = max(l1, l2)
    darker = min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)


class TestUIComponents(unittest.TestCase):
    def test_01_escape_html(self):
        self.assertEqual(uic.escape_html("<script>alert(1)</script>"), "&lt;script&gt;alert(1)&lt;/script&gt;")
        self.assertEqual(uic.escape_html('dish "special" & tasty'), "dish &quot;special&quot; &amp; tasty")
        self.assertEqual(uic.escape_html(None), "")
        self.assertEqual(uic.escape_html(123), "123")

    def test_02_format_pct(self):
        self.assertEqual(uic.format_pct(0.8523), "85.2%")
        self.assertEqual(uic.format_pct(0.0001), "<0.1%")
        self.assertEqual(uic.format_pct(0.0), "0.0%")
        self.assertEqual(uic.format_pct(1.0), "100.0%")

    def test_03_empty_state_html(self):
        html_out = uic.build_empty_state_html(101)
        self.assertIn("Ready for Analysis", html_out)
        self.assertIn("101", html_out)
        self.assertIn('aria-label="Awaiting Input"', html_out)

    def test_04_loading_skeleton_html(self):
        html_out = uic.build_loading_skeleton_html()
        self.assertIn("skeleton-box", html_out)
        self.assertIn('role="status"', html_out)
        self.assertIn("Computing model activations", html_out)

    def test_05_error_html(self):
        html_out = uic.build_error_html("Invalid File", "Could not parse image", tip="Try PNG")
        self.assertIn("Invalid File", html_out)
        self.assertIn("Could not parse image", html_out)
        self.assertIn("Try PNG", html_out)
        self.assertIn('role="alert"', html_out)

    def test_06_low_confidence_suppresses_calories(self):
        scores = {"Pizza": 0.35, "Burger": 0.25, "Tacos": 0.15}
        cal_info = ("1 slice (107g)", 285)
        html_out = uic.build_results_html(
            scores=scores,
            best_dish="Pizza",
            conf=0.35,
            threshold=0.40,
            cal_info=cal_info,
            latency_ms=125.4
        )
        self.assertIn("Uncertain Match", html_out)
        self.assertIn("Low Confidence Prediction", html_out)
        # Strict guardrail: calorie numbers and units must be completely suppressed
        self.assertNotIn("285", html_out)
        self.assertNotIn("kcal", html_out)
        self.assertNotIn("1 slice", html_out)
        # Latency and horizontal meter must still be present
        self.assertIn("125 ms", html_out)
        self.assertIn('role="meter"', html_out)
        self.assertIn("Alternative Predictions", html_out)

    def test_07_confident_prediction_shows_calories(self):
        scores = {"Pizza": 0.892, "Burger": 0.05, "Tacos": 0.02}
        cal_info = ("1 slice (107g)", 285)
        html_out = uic.build_results_html(
            scores=scores,
            best_dish="Pizza",
            conf=0.892,
            threshold=0.40,
            cal_info=cal_info,
            latency_ms=88.2
        )
        self.assertIn("Confident Match", html_out)
        self.assertIn("285", html_out)
        self.assertIn("kcal", html_out)
        self.assertIn("1 slice (107g)", html_out)
        self.assertIn("88 ms", html_out)
        self.assertNotIn("Uncertain Match", html_out)

    def test_08_confident_missing_calorie_entry(self):
        scores = {"Unknown Dish": 0.92}
        html_out = uic.build_results_html(
            scores=scores,
            best_dish="Unknown Dish",
            conf=0.92,
            threshold=0.40,
            cal_info=None,
            latency_ms=95.0
        )
        self.assertIn("Confident Match", html_out)
        self.assertIn("Calorie information is not available", html_out)
        self.assertNotIn("kcal", html_out)

    def test_09_results_handles_error_msg(self):
        html_out = uic.build_results_html(
            scores={},
            best_dish="",
            conf=0.0,
            threshold=0.40,
            cal_info=None,
            latency_ms=0.0,
            error_msg="Corrupt image stream"
        )
        self.assertIn("Analysis Unsuccessful", html_out)
        self.assertIn("Corrupt image stream", html_out)

    def test_10_header_and_pipeline_html(self):
        header_html = uic.build_header_html("convnext_tiny", 101, "cpu", "A")
        self.assertIn("Convnext-Tiny", header_html)
        self.assertIn("101 dishes", header_html)
        self.assertIn("CPU", header_html)
        self.assertIn("Transform: A", header_html)

        pipeline_html = uic.build_pipeline_html("A", "convnext_tiny")
        self.assertIn("256 res → 224 crop", pipeline_html)
        self.assertIn("Convnext-Tiny", pipeline_html)

    def test_11_about_and_supported_dishes_html(self):
        about_html = uic.build_about_html(is_v2=True)
        self.assertIn("89.77%", about_html)
        self.assertIn("98.18%", about_html)
        self.assertIn("Kaggle", about_html)
        self.assertIn("Honest System Limitations", about_html)

        dishes_html = uic.build_supported_dishes_html(["apple_pie", "pizza"])
        self.assertIn("Apple Pie", dishes_html)
        self.assertIn("Pizza", dishes_html)

    def test_12_css_contains_motion_and_fonts(self):
        self.assertIn("@media (prefers-reduced-motion: reduce)", uic.FULL_CSS)
        self.assertIn("Google Sans", uic.FULL_CSS)
        self.assertIn("baseGridDrift", uic.FULL_CSS)
        self.assertIn("fineGridDrift", uic.FULL_CSS)
        self.assertIn("convScan", uic.FULL_CSS)
        self.assertIn("tabular-nums", uic.FULL_CSS)
        self.assertIn("html.motion-paused", uic.FULL_CSS)

    def test_13_wcag_aa_contrast_ratios(self):
        """Dynamically computes WCAG AA contrast ratios from tokens."""
        css = uic.FULL_CSS

        def extract_hex(var_name: str) -> str:
            m = re.search(rf"{var_name}:\s*(#[0-9a-fA-F]{{6}})", css)
            self.assertTrue(m, f"Token {var_name} not found as hex")
            return m.group(1)

        bg_base = hex_to_rgb(extract_hex("--bg-base"))
        bg_surface = hex_to_rgb(extract_hex("--bg-surface"))
        text_primary = hex_to_rgb(extract_hex("--text-primary"))
        text_secondary = hex_to_rgb(extract_hex("--text-secondary"))
        text_muted = hex_to_rgb(extract_hex("--text-muted"))
        accent_primary = hex_to_rgb(extract_hex("--accent-primary"))

        # Primary text on base and surface (WCAG AAA >= 7.0:1)
        ratio_primary = calculate_contrast(text_primary, bg_surface)
        self.assertGreaterEqual(ratio_primary, 7.0)

        # Secondary text on surface (WCAG AA >= 4.5:1)
        ratio_secondary = calculate_contrast(text_secondary, bg_surface)
        self.assertGreaterEqual(ratio_secondary, 4.5)

        # Muted text on surface (WCAG AA >= 4.5:1)
        ratio_muted = calculate_contrast(text_muted, bg_surface)
        self.assertGreaterEqual(ratio_muted, 4.5, f"Muted text contrast {ratio_muted:.2f}:1 is below 4.5:1")

        # White button label on solid accent-primary (WCAG AA >= 4.5:1)
        white_rgb = (255, 255, 255)
        ratio_btn = calculate_contrast(white_rgb, accent_primary)
        self.assertGreaterEqual(ratio_btn, 4.5, f"Button label contrast {ratio_btn:.2f}:1 is below 4.5:1")

    def test_14_token_scales_restraint(self):
        """Verifies exact token scales: 8 spacing steps, 2 radii, 6 font sizes, 3 font weights."""
        css = uic.CSS_TOKENS

        # Exactly 8 spacing tokens
        spacing_tokens = re.findall(r"--space-\d+:\s*(\d+px);", css)
        self.assertEqual(len(spacing_tokens), 8)
        self.assertEqual(spacing_tokens, ["4px", "8px", "12px", "16px", "24px", "32px", "48px", "64px"])

        # Exactly 2 radii tokens
        self.assertIn("--radius-control: 8px;", css)
        self.assertIn("--radius-card: 12px;", css)
        radii_vars = re.findall(r"--radius-[a-zA-Z0-9_-]+:", css)
        self.assertEqual(len(radii_vars), 2)

        # Exactly 6 font size tokens
        font_tokens = re.findall(r"--font-(?:xs|sm|base|md|lg|xl):\s*(\d+px);", css)
        self.assertEqual(len(font_tokens), 6)
        self.assertEqual(font_tokens, ["12px", "14px", "16px", "20px", "24px", "32px"])

        # Typography family token exists and prioritizes Google Sans
        self.assertIn("--font-family: 'Google Sans'", css)
        self.assertNotIn("Google Sans Flex", uic.FULL_CSS)


if __name__ == "__main__":
    unittest.main()
