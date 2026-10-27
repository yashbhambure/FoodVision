"""
ui_components.py
================
UI design system, tokens, background canvas, Google Sans typography,
and HTML builders for the FoodVision deep-learning classifier.

Standard library only. All dynamic model and user strings are escaped.
"""

import html

# -----------------------------------------------------------------------------
# 1. DESIGN SYSTEM TOKENS & CSS
# -----------------------------------------------------------------------------
# Single source of truth for all visual tokens.
# Theme is neutral dark with 4px modular spacing, two radii, and six font sizes.

CSS_TOKENS = """
:root, html.dark {
  /* Surfaces: dark theme elevation via lightness steps and 1px borders */
  --bg-base: #090D16;
  --bg-surface: #101624;
  --bg-surface-elevated: #161F32;
  --border-subtle: rgba(255, 255, 255, 0.08);
  --border-strong: rgba(255, 255, 255, 0.16);
  --border-focus: #45D9E8;

  /* Typography Colors: all text meets WCAG AA (>= 4.5:1 on surface) */
  --text-primary: #F8FAFC;    /* ~17.5:1 contrast */
  --text-secondary: #94A3B8;  /* ~7.2:1 contrast */
  --text-muted: #8E9BB0;      /* ~6.4:1 contrast (calibrated for WCAG AA) */

  /* Interactive & Status Colors */
  --accent-primary: #4F46E5;  /* Solid indigo: #FFFFFF text contrast is ~6.5:1 */
  --accent-hover: #4338CA;
  --accent-gradient: linear-gradient(90deg, #6366F1 0%, #22D3EE 100%); /* Confidence meter fill only */
  --meter-track: rgba(255, 255, 255, 0.08);
  --color-success: #10B981;
  --color-warning: #F59E0B;
  --color-warning-surface: rgba(245, 158, 11, 0.10);
  --color-warning-border: rgba(245, 158, 11, 0.35);
  --color-warning-text: #FDE68A;
  --color-error: #EF4444;
  --color-error-surface: rgba(239, 68, 68, 0.10);
  --color-error-border: rgba(239, 68, 68, 0.35);
  --color-error-text: #FECACA;

  /* Spacing Scale (4px base): 4, 8, 12, 16, 24, 32, 48, 64px ONLY */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;

  /* Shape: Exactly two radii */
  --radius-control: 8px;
  --radius-card: 12px;

  /* Type Scale: Exactly 6 modular sizes, 3 weights (400, 500, 600) */
  --font-xs: 12px;
  --font-sm: 14px;
  --font-base: 16px;
  --font-md: 20px;
  --font-lg: 24px;
  --font-xl: 32px;
  --font-family: 'Google Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;

  /* Transitions */
  --transition-fast: 150ms ease-out;
  --transition-normal: 200ms ease-out;

  /* Motion timing */
  --grid-base-duration: 40s;
  --grid-fine-duration: 52s;
  --conv-scan-duration: 24s;
  --pulse-duration: 12s;
}
"""

FONTS_CSS = """
/* Self-hosted Google Sans variable font (axes: GRAD, opsz 17-18, wght 400-700) */
@font-face {
  font-family: 'Google Sans';
  src: url('/file=assets/fonts/GoogleSans-VariableFont_GRAD,opsz,wght.ttf') format('truetype-variations');
  font-weight: 400 700;
  font-style: normal;
  font-display: swap;
}
"""

MAIN_STYLES = """
/* Reset & Base Elements */
html, body, .gradio-container {
  /* Override Gradio body background to enforce dark base canvas */
  background-color: var(--bg-base) !important;
  /* Override Gradio default body typography color */
  color: var(--text-primary) !important;
  /* Override Gradio typography family with Google Sans */
  font-family: var(--font-family) !important;
  margin: 0;
  padding: 0;
  min-height: 100vh;
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

/* Ensure transparent Gradio wrappers so background grid is visible */
.gradio-container,
.gradio-container > .main,
.gradio-container > .wrap,
#root, .app {
  /* Override Gradio white container panels for seamless transparency */
  background: transparent !important;
}

/* Jitter-free tabular numerals */
.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* Accessible focus ring */
button:focus-visible, input:focus-visible, [tabindex]:focus-visible {
  /* Enforce distinct cyan focus ring for keyboard navigation */
  outline: 2px solid var(--border-focus) !important;
  /* Space ring from control edge */
  outline-offset: 2px !important;
}

/* -----------------------------------------------------------------------------
   HARDWARE-ACCELERATED DEEP-LEARNING BACKGROUND CANVAS
   ----------------------------------------------------------------------------- */
.dl-bg-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background-color: var(--bg-base);
}

/* Layer 1: Base 64px Grid */
.dl-base-grid {
  position: absolute;
  top: -64px;
  left: -64px;
  width: calc(100% + 128px);
  height: calc(100% + 128px);
  background-image:
    radial-gradient(circle at 1px 1px, rgba(69, 217, 232, 0.20) 1px, transparent 1px),
    linear-gradient(to right, rgba(99, 102, 241, 0.08) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(99, 102, 241, 0.08) 1px, transparent 1px);
  background-size: 64px 64px;
  animation: baseGridDrift var(--grid-base-duration) linear infinite;
  will-change: transform;
}

@keyframes baseGridDrift {
  0% { transform: translate3d(0, 0, 0); }
  100% { transform: translate3d(-64px, -64px, 0); }
}

/* Layer 2: Fine 24px Grid */
.dl-fine-grid {
  position: absolute;
  top: -48px;
  left: -48px;
  width: calc(100% + 96px);
  height: calc(100% + 96px);
  background-image:
    linear-gradient(to right, rgba(69, 217, 232, 0.03) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(69, 217, 232, 0.03) 1px, transparent 1px);
  background-size: 24px 24px;
  animation: fineGridDrift var(--grid-fine-duration) linear infinite;
  will-change: transform;
}

@keyframes fineGridDrift {
  0% { transform: translate3d(0, 0, 0); }
  100% { transform: translate3d(24px, -24px, 0); }
}

/* Layer 3: 3x3 Convolution Kernel Scan Box */
.dl-conv-kernel {
  position: absolute;
  width: 192px;
  height: 192px;
  border: 1px solid rgba(69, 217, 232, 0.25);
  border-radius: var(--radius-control);
  background-image:
    linear-gradient(to right, rgba(69, 217, 232, 0.06) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(69, 217, 232, 0.06) 1px, transparent 1px);
  background-size: 64px 64px;
  animation: convScan var(--conv-scan-duration) ease-in-out infinite;
  will-change: transform, opacity;
}

@keyframes convScan {
  0% { transform: translate3d(64px, 96px, 0); opacity: 0; }
  8% { opacity: 0.55; }
  25% { transform: translate3d(384px, 96px, 0); opacity: 0.65; }
  50% { transform: translate3d(384px, 288px, 0); opacity: 0.55; }
  75% { transform: translate3d(128px, 288px, 0); opacity: 0.65; }
  92% { opacity: 0.55; }
  100% { transform: translate3d(64px, 96px, 0); opacity: 0; }
}

/* Layer 4: Data-Flow Pulse Stream */
.dl-pulse {
  position: absolute;
  height: 2px;
  width: 64px;
  background: linear-gradient(90deg, transparent, rgba(69, 217, 232, 0.4), transparent);
  animation: dataPulse var(--pulse-duration) linear infinite;
  opacity: 0.5;
}

@keyframes dataPulse {
  0% { transform: translate3d(0, 0, 0); opacity: 0; }
  10% { opacity: 0.6; }
  90% { opacity: 0.6; }
  100% { transform: translate3d(640px, 0, 0); opacity: 0; }
}

/* Layer 5: Subtle Vignette Mask */
.dl-vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 30%, rgba(9, 13, 22, 0.3) 0%, rgba(9, 13, 22, 0.85) 85%);
}

/* Reduced Motion Support */
@media (prefers-reduced-motion: reduce) {
  .dl-base-grid, .dl-fine-grid, .dl-conv-kernel, .dl-pulse {
    animation: none !important; /* Halt ambient animations for reduced-motion */
    transform: none !important; /* Reset transforms for reduced-motion */
  }
  .dl-conv-kernel, .dl-pulse {
    display: none !important; /* Hide moving scanning motifs */
  }
}

html.motion-paused .dl-base-grid,
html.motion-paused .dl-fine-grid,
html.motion-paused .dl-conv-kernel,
html.motion-paused .dl-pulse {
  animation-play-state: paused !important; /* Pause animations when user toggles motion off */
}

/* -----------------------------------------------------------------------------
   CONTAINER & SURFACE PANELS
   ----------------------------------------------------------------------------- */
.fv-container {
  max-width: 1120px;
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) var(--space-7) var(--space-4);
  box-sizing: border-box;
}

.glass-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-card);
  padding: var(--space-5);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  transition: border-color var(--transition-normal);
}

.glass-panel:hover {
  border-color: var(--border-strong);
}

.results-container {
  min-height: 480px;
  display: flex;
  flex-direction: column;
}

/* -----------------------------------------------------------------------------
   HERO HEADER & SPECIFICATION LINE
   ----------------------------------------------------------------------------- */
.hero-header {
  text-align: left;
  margin-bottom: var(--space-5);
}

.hero-title {
  font-size: var(--font-xl);
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: -0.02em;
  margin: 0 0 var(--space-2) 0;
  line-height: 1.2;
}

.hero-tagline {
  color: var(--text-secondary);
  font-size: var(--font-sm);
  margin: 0 0 var(--space-3) 0;
  font-weight: 400;
  line-height: 1.5;
  max-width: 64ch;
}

.meta-spec-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-xs);
  color: var(--text-muted);
  padding-top: var(--space-2);
  border-top: 1px solid var(--border-subtle);
}

.meta-spec-item {
  color: var(--text-secondary);
  font-weight: 500;
}

.meta-spec-sep {
  color: var(--border-strong);
  user-select: none;
}

/* -----------------------------------------------------------------------------
   PRIMARY & SECONDARY ACTION CONTROLS
   ----------------------------------------------------------------------------- */
.btn-analyze {
  /* Override Gradio primary button styling */
  background: var(--accent-primary) !important;
  /* High contrast label (>= 4.5:1) */
  color: #FFFFFF !important;
  font-weight: 600 !important;
  font-size: var(--font-sm) !important;
  border: none !important;
  border-radius: var(--radius-control) !important;
  padding: var(--space-3) var(--space-5) !important;
  min-height: 44px !important;
  cursor: pointer;
  transition: background-color var(--transition-fast) !important;
}

.btn-analyze:hover {
  background: var(--accent-hover) !important;
}

.btn-secondary-action {
  background: var(--bg-surface-elevated);
  color: var(--text-primary);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-control);
  padding: var(--space-3) var(--space-5);
  font-size: var(--font-sm);
  font-weight: 500;
  min-height: 44px;
  cursor: pointer;
  transition: border-color var(--transition-fast);
}

.btn-secondary-action:hover {
  border-color: var(--border-strong);
}

/* -----------------------------------------------------------------------------
   RESULT PANEL STATES
   ----------------------------------------------------------------------------- */
/* Empty State */
.empty-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: var(--space-7) var(--space-4);
  height: 100%;
  min-height: 420px;
}

.empty-icon-wrap {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-control);
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: var(--space-4);
  color: var(--text-secondary);
}

.empty-title {
  font-size: var(--font-base);
  font-weight: 600;
  margin: 0 0 var(--space-2) 0;
  color: var(--text-primary);
}

.empty-desc {
  color: var(--text-secondary);
  font-size: var(--font-sm);
  max-width: 48ch;
  line-height: 1.5;
  margin: 0;
}

/* Confident Match Card */
.result-header-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.result-dish-name {
  font-size: var(--font-lg);
  font-weight: 600;
  margin: 0;
  color: var(--text-primary);
  line-height: 1.25;
}

.latency-indicator {
  font-size: var(--font-xs);
  color: var(--text-muted);
}

/* Horizontal Confidence Meter with 40% Guardrail Tick */
.confidence-meter-container {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-control);
  padding: var(--space-4);
  margin-bottom: var(--space-5);
}

.meter-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--space-2);
  font-size: var(--font-xs);
}

.meter-label {
  color: var(--text-secondary);
  font-weight: 500;
}

.meter-value {
  color: var(--text-primary);
  font-weight: 600;
}

.meter-track-wrapper {
  position: relative;
  height: 8px;
  background: var(--meter-track);
  border-radius: var(--radius-control);
  overflow: visible;
  margin-bottom: var(--space-2);
}

.meter-fill-bar {
  height: 100%;
  border-radius: var(--radius-control);
  background: var(--accent-gradient);
  transition: width var(--transition-normal);
}

.meter-threshold-notch {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  background: var(--color-warning);
  border-radius: 1px;
}

.meter-footer-row {
  display: flex;
  justify-content: space-between;
  font-size: var(--font-xs);
  color: var(--text-muted);
}

/* Calorie Estimation Block */
.calorie-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin-top: var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--border-subtle);
}

.calorie-headline {
  font-size: var(--font-sm);
  color: var(--text-primary);
  font-weight: 500;
}

.calorie-headline strong {
  font-weight: 600;
}

.calorie-note {
  font-size: var(--font-xs);
  color: var(--text-muted);
  line-height: 1.4;
}

/* Low-Confidence State */
.warning-guardrail-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  background: var(--color-warning-surface);
  border: 1px solid var(--color-warning-border);
  border-radius: var(--radius-control);
  padding: var(--space-4);
  margin-bottom: var(--space-5);
}

.warning-title {
  font-size: var(--font-sm);
  font-weight: 600;
  color: var(--color-warning);
  margin: 0;
}

.warning-text {
  font-size: var(--font-xs);
  color: var(--color-warning-text);
  line-height: 1.5;
  margin: 0;
}

/* Error State Card */
.error-guardrail-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  background: var(--color-error-surface);
  border: 1px solid var(--color-error-border);
  border-radius: var(--radius-control);
  padding: var(--space-4);
  margin-bottom: var(--space-5);
}

.error-title {
  font-size: var(--font-sm);
  font-weight: 600;
  color: var(--color-error);
  margin: 0;
}

.error-text {
  font-size: var(--font-xs);
  color: var(--color-error-text);
  line-height: 1.5;
  margin: 0;
}

/* Top-5 Probability List */
.top5-container {
  margin-top: var(--space-5);
}

.top5-section-title {
  font-size: var(--font-xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  margin: 0 0 var(--space-3) 0;
}

.prob-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.prob-row {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.prob-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: var(--font-xs);
}

.prob-rank-name {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-primary);
  font-weight: 400;
}

.prob-rank-badge {
  color: var(--text-muted);
  width: 16px;
  font-size: var(--font-xs);
}

.prob-pct {
  color: var(--text-secondary);
  font-weight: 500;
}

.prob-pct-top {
  color: var(--text-primary);
  font-weight: 600;
}

.prob-track {
  height: 4px;
  background: var(--meter-track);
  border-radius: 2px;
  overflow: hidden;
}

.prob-fill {
  height: 100%;
  border-radius: 2px;
  background: var(--text-secondary);
  transition: width var(--transition-normal);
}

.prob-fill-top {
  background: var(--accent-gradient);
}

/* Loading Skeleton State */
.skeleton-box {
  animation: skeletonPulse 1.6s ease-in-out infinite;
}

@keyframes skeletonPulse {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.85; }
}

/* -----------------------------------------------------------------------------
   SECONDARY COLLAPSIBLE SECTIONS
   ----------------------------------------------------------------------------- */
.pipeline-card {
  margin: var(--space-6) 0 var(--space-4) 0;
}

.pipeline-header {
  font-size: var(--font-xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-muted);
  margin: 0 0 var(--space-3) 0;
}

.pipeline-flow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.pipeline-step {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-control);
  padding: var(--space-2) var(--space-3);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pipeline-step-title {
  font-size: var(--font-xs);
  font-weight: 500;
  color: var(--text-primary);
}

.pipeline-step-desc {
  font-size: var(--font-xs);
  color: var(--text-muted);
}

.pipeline-arrow {
  color: var(--text-muted);
  font-size: var(--font-xs);
}

.accordion-wrapper {
  margin-top: var(--space-3);
}

.about-content-text {
  font-size: var(--font-sm);
  line-height: 1.6;
  color: var(--text-secondary);
}

.benchmark-box {
  margin: var(--space-3) 0;
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-control);
  padding: var(--space-3) var(--space-4);
  display: flex;
  gap: var(--space-5);
  flex-wrap: wrap;
}

.benchmark-metric {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.benchmark-num {
  font-size: var(--font-md);
  font-weight: 600;
  color: var(--text-primary);
}

.benchmark-label {
  font-size: var(--font-xs);
  color: var(--text-muted);
}

.limitations-list {
  padding-left: var(--space-4);
  margin: var(--space-2) 0 0 0;
  color: var(--text-secondary);
  font-size: var(--font-xs);
  line-height: 1.6;
}

.dishes-chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  max-height: 240px;
  overflow-y: auto;
  padding: var(--space-2) 0;
}

.dish-chip {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-control);
  padding: var(--space-1) var(--space-2);
  font-size: var(--font-xs);
  color: var(--text-secondary);
}

/* Footer */
.fv-footer {
  text-align: center;
  padding-top: var(--space-6);
  border-top: 1px solid var(--border-subtle);
  color: var(--text-muted);
  font-size: var(--font-xs);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

.motion-toggle-btn {
  background: var(--bg-surface-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-control);
  padding: var(--space-1) var(--space-3);
  color: var(--text-secondary);
  font-size: var(--font-xs);
  cursor: pointer;
  transition: border-color var(--transition-fast);
}

.motion-toggle-btn:hover {
  border-color: var(--border-strong);
  color: var(--text-primary);
}

/* Gradio Component Cleanups */
.gr-box, .gr-panel, .gr-block {
  /* Override Gradio component borders to match design system tokens */
  border-color: var(--border-subtle) !important;
}

.image-container {
  /* Enforce card radius on Gradio image upload frame */
  border-radius: var(--radius-card) !important;
  overflow: hidden;
}
"""

FULL_CSS = CSS_TOKENS + "\n" + FONTS_CSS + "\n" + MAIN_STYLES


# -----------------------------------------------------------------------------
# 2. STRING BUILDERS & HTML GENERATION
# -----------------------------------------------------------------------------

def escape_html(text: str) -> str:
    """Escapes dynamic text to prevent HTML injection."""
    if text is None:
        return ""
    return html.escape(str(text), quote=True)


def format_pct(prob: float) -> str:
    """Formats probability to 1 decimal place or '<0.1%' for tiny positive values."""
    if 0 < prob < 0.0005:
        return "<0.1%"
    pct = prob * 100.0
    return f"{pct:.1f}%"


def build_background_canvas_html() -> str:
    """
    Builds the hardware-accelerated animated background canvas.
    Retains the drifting coordinate grid, 3x3 convolution scanner, and data pulses.
    Respects prefers-reduced-motion.
    """
    return (
        '<div id="dl-bg-canvas" class="dl-bg-canvas" aria-hidden="true">'
        '  <div class="dl-base-grid"></div>'
        '  <div class="dl-fine-grid"></div>'
        '  <div class="dl-conv-kernel"></div>'
        '  <div class="dl-pulse" style="top: 256px; left: 128px;"></div>'
        '  <div class="dl-pulse" style="top: 512px; left: 384px; animation-delay: 6s;"></div>'
        '  <div class="dl-vignette"></div>'
        '</div>'
    )


def build_header_html(arch: str, num_classes: int, device_str: str, preprocess_opt: str) -> str:
    """
    Builds the hero header with clear typography and quiet runtime metadata.
    """
    safe_arch = escape_html(arch.replace("_", "-").title() if arch else "ConvNeXt-Tiny")
    safe_dev = escape_html(device_str.upper())
    safe_classes = escape_html(str(num_classes))
    safe_prep = escape_html(f"Transform: {preprocess_opt} (224×224)")

    return (
        '<header class="hero-header">'
        '  <h1 class="hero-title">FoodVision</h1>'
        '  <p class="hero-tagline">Deep learning food recognition with serving-based calorie estimation.</p>'
        '  <div class="meta-spec-line" role="region" aria-label="Model Configuration">'
        f'    <span class="meta-spec-item">{safe_arch}</span>'
        '    <span class="meta-spec-sep" aria-hidden="true">&middot;</span>'
        f'    <span class="meta-spec-item tabular-nums">{safe_classes} dishes</span>'
        '    <span class="meta-spec-sep" aria-hidden="true">&middot;</span>'
        f'    <span class="meta-spec-item">{safe_dev}</span>'
        '    <span class="meta-spec-sep" aria-hidden="true">&middot;</span>'
        f'    <span class="meta-spec-item">{safe_prep}</span>'
        '  </div>'
        '</header>'
    )


def build_pipeline_html(preprocess_opt: str, arch: str) -> str:
    """
    Builds the compact inference pipeline strip.
    """
    safe_arch = escape_html(arch.replace("_", "-").title() if arch else "ConvNeXt-Tiny")
    crop_info = "256 res → 224 crop" if preprocess_opt == "A" else "224 direct crop"

    return (
        '<div class="glass-panel pipeline-card" role="region" aria-label="Inference Pipeline">'
        '  <div class="pipeline-header">Inference pipeline</div>'
        '  <div class="pipeline-flow">'
        '    <div class="pipeline-step">'
        '      <span class="pipeline-step-title">1. Input photo</span>'
        '      <span class="pipeline-step-desc">EXIF-fixed & RGB</span>'
        '    </div>'
        '    <span class="pipeline-arrow" aria-hidden="true">&rarr;</span>'
        '    <div class="pipeline-step">'
        '      <span class="pipeline-step-title">2. Transform</span>'
        f'      <span class="pipeline-step-desc">{crop_info}</span>'
        '    </div>'
        '    <span class="pipeline-arrow" aria-hidden="true">&rarr;</span>'
        '    <div class="pipeline-step">'
        f'      <span class="pipeline-step-title">3. {safe_arch}</span>'
        '      <span class="pipeline-step-desc">Food-101 fine-tuned</span>'
        '    </div>'
        '    <span class="pipeline-arrow" aria-hidden="true">&rarr;</span>'
        '    <div class="pipeline-step">'
        '      <span class="pipeline-step-title">4. Softmax</span>'
        '      <span class="pipeline-step-desc">101-class distribution</span>'
        '    </div>'
        '    <span class="pipeline-arrow" aria-hidden="true">&rarr;</span>'
        '    <div class="pipeline-step">'
        '      <span class="pipeline-step-title">5. Top-5 + kcal</span>'
        '      <span class="pipeline-step-desc">Serving estimate</span>'
        '    </div>'
        '  </div>'
        '</div>'
    )


def build_empty_state_html(num_classes: int) -> str:
    """
    Builds the resting empty state placeholder.
    """
    safe_count = escape_html(str(num_classes))
    return (
        '<div class="empty-state-box" role="region" aria-label="Awaiting Input">'
        '  <div class="empty-icon-wrap" aria-hidden="true">'
        '    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"'
        '         stroke-linecap="round" stroke-linejoin="round">'
        '      <circle cx="12" cy="12" r="10"/>'
        '      <circle cx="12" cy="12" r="3"/>'
        '      <line x1="12" y1="2" x2="12" y2="4"/>'
        '      <line x1="12" y1="20" x2="12" y2="22"/>'
        '      <line x1="20" y1="12" x2="22" y2="12"/>'
        '      <line x1="2" y1="12" x2="4" y2="12"/>'
        '    </svg>'
        '  </div>'
        '  <h3 class="empty-title">Ready for Analysis</h3>'
        f'  <p class="empty-desc">Upload, drop or snap a food photo to identify dishes across all {safe_count} supported categories with confidence scoring.</p>'
        '</div>'
    )


def build_loading_skeleton_html() -> str:
    """
    Builds a skeleton placeholder during inference to eliminate layout shift.
    """
    return (
        '<div class="skeleton-box" style="padding: var(--space-4);" role="status" aria-live="polite" aria-label="Analyzing image">'
        '  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">'
        '    <div style="height: 24px; width: 160px; background: rgba(255,255,255,0.08); border-radius: 6px;"></div>'
        '    <div style="height: 16px; width: 64px; background: rgba(255,255,255,0.06); border-radius: 4px;"></div>'
        '  </div>'
        '  <div style="height: 80px; background: rgba(255,255,255,0.04); border-radius: 8px; margin-bottom: var(--space-4);"></div>'
        '  <div style="display: flex; flex-direction: column; gap: var(--space-2);">'
        '    <div style="height: 16px; width: 100%; background: rgba(255,255,255,0.05); border-radius: 4px;"></div>'
        '    <div style="height: 16px; width: 88%; background: rgba(255,255,255,0.05); border-radius: 4px;"></div>'
        '    <div style="height: 16px; width: 72%; background: rgba(255,255,255,0.05); border-radius: 4px;"></div>'
        '  </div>'
        '  <p style="text-align: center; color: var(--text-muted); font-size: var(--font-xs); margin-top: var(--space-4);">Computing model activations...</p>'
        '</div>'
    )


def build_error_html(title: str, message: str, tip: str = None) -> str:
    """
    Builds an actionable error notification without exposing raw tracebacks.
    """
    safe_title = escape_html(title)
    safe_msg = escape_html(message)
    tip_html = f'<p style="margin-top: var(--space-1); font-size: var(--font-xs); color: var(--text-muted);">Tip: {escape_html(tip)}</p>' if tip else ""

    return (
        f'<div class="error-guardrail-card" role="alert">'
        f'  <h4 class="error-title">{safe_title}</h4>'
        f'  <p class="error-text">{safe_msg}</p>'
        f'  {tip_html}'
        '</div>'
    )


def build_confidence_meter_html(conf: float, threshold: float) -> str:
    """
    Builds the horizontal linear confidence meter with a vertical notch at LOW_CONF_THRESHOLD.
    """
    conf_clamped = max(0.0, min(1.0, conf))
    thresh_clamped = max(0.0, min(1.0, threshold))
    pct_display = f"{conf_clamped * 100.0:.1f}%"
    bar_width = max(1.0, min(100.0, conf_clamped * 100.0))
    thresh_pct = thresh_clamped * 100.0

    return (
        f'<div class="confidence-meter-container" role="meter" aria-valuenow="{conf_clamped * 100.0:.1f}" '
        f'     aria-valuemin="0" aria-valuemax="100" '
        f'     aria-label="Confidence: {pct_display}, guardrail threshold at {thresh_pct:.0f}%">'
        '  <div class="meter-header-row">'
        '    <span class="meter-label">Model confidence</span>'
        f'    <span class="meter-value tabular-nums">{pct_display}</span>'
        '  </div>'
        '  <div class="meter-track-wrapper">'
        f'    <div class="meter-fill-bar" style="width: {bar_width:.1f}%;"></div>'
        f'    <div class="meter-threshold-notch" style="left: {thresh_pct:.1f}%;" title="Guardrail threshold: {thresh_pct:.0f}%"></div>'
        '  </div>'
        '  <div class="meter-footer-row">'
        '    <span>0%</span>'
        f'    <span style="color: var(--color-warning);">Threshold: {thresh_pct:.0f}%</span>'
        '    <span>100%</span>'
        '  </div>'
        '</div>'
    )


def build_top5_bars_html(scores: dict) -> str:
    """
    Builds the horizontal probability bars for the top 5 predictions.
    """
    if not scores:
        return ""

    rows = []
    items = list(scores.items())

    for idx, (dish_name, prob) in enumerate(items):
        safe_name = escape_html(dish_name)
        pct_str = format_pct(prob)
        bar_width = max(1.0, min(100.0, prob * 100.0))
        is_top = (idx == 0)

        pct_class = "prob-pct prob-pct-top tabular-nums" if is_top else "prob-pct tabular-nums"
        fill_class = "prob-fill prob-fill-top" if is_top else "prob-fill"

        row = (
            '<div class="prob-row">'
            '  <div class="prob-label-row">'
            '    <div class="prob-rank-name">'
            f'      <span class="prob-rank-badge tabular-nums">#{idx + 1}</span>'
            f'      <span>{safe_name}</span>'
            '    </div>'
            f'    <span class="{pct_class}">{pct_str}</span>'
            '  </div>'
            f'  <div class="prob-track" role="progressbar" aria-valuenow="{bar_width:.1f}" aria-valuemin="0" aria-valuemax="100"'
            f'       aria-label="{safe_name}: {pct_str} probability">'
            f'    <div class="{fill_class}" style="width: {bar_width:.1f}%;"></div>'
            '  </div>'
            '</div>'
        )
        rows.append(row)

    return (
        '<div class="top5-container">'
        '  <div class="top5-section-title">Alternative Predictions (Top 5)</div>'
        f'  <div class="prob-list">{"".join(rows)}</div>'
        '</div>'
    )


def build_results_html(
    scores: dict,
    best_dish: str,
    conf: float,
    threshold: float,
    cal_info: tuple | None,
    latency_ms: float,
    error_msg: str | None = None
) -> str:
    """
    Builds the complete prediction results card.
    Guarantees:
    - If error_msg is provided, returns friendly error card.
    - If conf < threshold, renders low-confidence warning card and STRICTLY hides calories.
    - If conf >= threshold, renders confident hero card with horizontal meter and calorie section.
    - Displays real measured latency.
    """
    if error_msg:
        return build_error_html("Analysis Unsuccessful", error_msg, tip="Please try uploading a standard JPG or PNG food photo.")

    if not scores or not best_dish:
        return build_empty_state_html(101)

    safe_best = escape_html(best_dish)
    safe_latency = f"{latency_ms:.0f}" if latency_ms >= 10 else f"{latency_ms:.1f}"
    latency_tag = f'<span class="latency-indicator tabular-nums">{safe_latency} ms</span>'

    is_low_conf = (conf < threshold)
    meter_html = build_confidence_meter_html(conf, threshold)
    top5_html = build_top5_bars_html(scores)

    if is_low_conf:
        # Low confidence guardrail state
        warning_banner = (
            '<div class="warning-guardrail-card" role="alert">'
            '  <h4 class="warning-title">Uncertain Match (&lt; 40% Confidence)</h4>'
            '  <p class="warning-text">'
            '    The model is uncertain about this photo. The dish may not be among the 101 supported categories, '
            '    or the image might be blurry, off-center, or occluded. Calorie estimation is withheld to prevent misleading numbers.'
            '  </p>'
            '</div>'
        )

        return (
            '<div class="results-wrapper" role="region" aria-label="Prediction Results">'
            '  <div class="result-header-row">'
            '    <div>'
            f'      <h2 class="result-dish-name">Possible: {safe_best}</h2>'
            '      <span style="font-size: var(--font-xs); color: var(--color-warning);">Low Confidence Prediction</span>'
            '    </div>'
            f'   {latency_tag}'
            '  </div>'
            f' {warning_banner}'
            f' {meter_html}'
            f' {top5_html}'
            '</div>'
        )

    # Confident prediction state
    if cal_info:
        serving, kcal = cal_info
        safe_serving = escape_html(serving)
        safe_kcal = escape_html(str(kcal))
        calorie_block = (
            '<div class="calorie-section">'
            f'  <div class="calorie-headline">About <strong class="tabular-nums">{safe_kcal} kcal</strong> per typical serving ({safe_serving})</div>'
            '  <div class="calorie-note">Approximate estimate per listed serving, not a direct portion analysis.</div>'
            '</div>'
        )
    else:
        calorie_block = (
            '<div class="calorie-section">'
            '  <div class="calorie-note">Calorie information is not available for this dish in the database.</div>'
            '</div>'
        )

    return (
        '<div class="results-wrapper" role="region" aria-label="Prediction Results">'
        '  <div class="result-header-row">'
        '    <div>'
        f'      <h2 class="result-dish-name">{safe_best}</h2>'
        f'      <span style="font-size: var(--font-xs); color: var(--color-success); font-weight: 500;">Confident Match ({conf:.1%})</span>'
        '    </div>'
        f'   {latency_tag}'
        '  </div>'
        f' {meter_html}'
        f' {calorie_block}'
        f' {top5_html}'
        '</div>'
    )


def build_about_html(is_v2: bool = True) -> str:
    """
    Builds the collapsible 'About this model' section with verified benchmark facts and honest limitations.
    """
    benchmark_block = ""
    if is_v2:
        benchmark_block = (
            '<div class="benchmark-box">'
            '  <div class="benchmark-metric">'
            '    <span class="benchmark-num tabular-nums">89.77%</span>'
            '    <span class="benchmark-label">Top-1 accuracy (Kaggle test split)</span>'
            '  </div>'
            '  <div class="benchmark-metric">'
            '    <span class="benchmark-num tabular-nums">98.18%</span>'
            '    <span class="benchmark-label">Top-5 accuracy (Kaggle test split)</span>'
            '  </div>'
            '</div>'
        )

    return (
        '<div class="about-content-text">'
        '  <p style="margin-top: 0;">'
        '    FoodVision is an academic deep learning system trained to classify food dishes into 101 distinct classes from the official Food-101 benchmark. '
        '    The architecture leverages ConvNeXt-Tiny initialized with ImageNet pre-trained weights and fine-tuned on 75,750 high-resolution food images using AdamW and Cosine Annealing learning rate schedules.'
        '  </p>'
        f' {benchmark_block}'
        '  <h4 style="color: var(--text-primary); margin: var(--space-4) 0 var(--space-2) 0; font-size: var(--font-sm);">Honest System Limitations</h4>'
        '  <ul class="limitations-list">'
        '    <li><strong>101 Closed-Set Classes:</strong> Only the 101 official Food-101 categories are recognized. Any other food or non-food item will be forced to the closest matching supported class.</li>'
        '    <li><strong>Heuristic Guardrail:</strong> The 40% confidence threshold is a simple softmax heuristic, not a true mathematical Out-of-Distribution (OOD) detector. High-confidence misclassifications are still possible on unusual inputs.</li>'
        '    <li><strong>Estimated Nutrition:</strong> Calorie numbers represent standard typical serving sizes from nutritional tables, not the specific physical volume or preparation in your uploaded photo.</li>'
        '    <li><strong>Real-World Variation:</strong> Phone camera lighting, plate occlusions, and multi-dish spreads may yield lower confidence than benchmark test imagery.</li>'
        '  </ul>'
        '</div>'
    )


def build_supported_dishes_html(classes: list) -> str:
    """
    Builds the scrollable chip grid of all supported categories.
    """
    if not classes:
        return "<p>No classes loaded.</p>"

    chips = []
    for c in sorted(classes):
        pretty_name = c.replace("_", " ").title()
        chips.append(f'<span class="dish-chip">{escape_html(pretty_name)}</span>')

    return (
        '<div>'
        f'  <p style="font-size: var(--font-xs); color: var(--text-muted); margin: 0 0 var(--space-2) 0;">Browse all {len(classes)} recognized dishes:</p>'
        f'  <div class="dishes-chip-grid">{"".join(chips)}</div>'
        '</div>'
    )


def build_footer_html() -> str:
    """
    Builds the minimal academic footer with motion toggle and font license attribution.
    """
    return (
        '<footer class="fv-footer">'
        '  <div>'
        '    <button id="motion-toggle-btn" class="motion-toggle-btn"'
        '            onclick="document.documentElement.classList.toggle(\'motion-paused\'); this.setAttribute(\'aria-pressed\', document.documentElement.classList.contains(\'motion-paused\'));"'
        '            aria-label="Toggle background animation" aria-pressed="false">'
        '      Ambient motion: on/off'
        '    </button>'
        '  </div>'
        '  <div>'
        '    FoodVision AI &middot; Academic Deep Learning Project &middot; Dataset: Food-101 (ETH Zurich)'
        '  </div>'
        '  <div style="font-size: var(--font-xs); color: var(--text-muted);">'
        '    Typeface: Google Sans, SIL OFL 1.1'
        '  </div>'
        '</footer>'
    )
