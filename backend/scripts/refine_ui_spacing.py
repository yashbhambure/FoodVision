"""
backend/scripts/refine_ui_spacing.py
====================================
Comprehensive spacing, alignment, sizing, and responsive layout refinement across:
1. ImageScanner.tsx
2. PredictionPanel.tsx
3. PatternExplainer.tsx
4. RegionsSection.tsx
5. NeighborsSection.tsx
6. FeaturesSection.tsx
7. ContrastSection.tsx
8. RunTimingPanel.tsx
9. DishesPanel.tsx
"""

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent.parent

def update_file(path: Path, transform_fn):
    content = path.read_text(encoding="utf-8")
    new_content = transform_fn(content)
    if new_content != content:
        path.write_text(new_content, encoding="utf-8")
        print(f"Updated {path.name}")
    else:
        print(f"No changes needed in {path.name}")

# -----------------------------------------------------------------------------
# 1. ImageScanner.tsx
# -----------------------------------------------------------------------------
def refine_image_scanner(c: str) -> str:
    # 1. Equalize column height and min-h
    c = c.replace('<div className="flex flex-col gap-5">', '<div className="flex flex-col gap-5 h-full justify-between">')
    c = c.replace('min-h-[300px] sm:min-h-[340px]', 'flex-1 min-h-[350px] sm:min-h-[360px]')
    
    # 2. Clean preview img styles
    c = re.sub(
        r'<img\s+src=\{selectedPreviewUrl\}\s+alt="Food specimen preview"\s+className="[^"]*"\s+style=\{\{[^}]*\}\}\s*/>',
        '<img\n              src={selectedPreviewUrl}\n              alt="Food specimen preview"\n              className="h-64 sm:h-[280px] w-full object-cover transition-transform duration-500 hover:scale-105 block"\n            />',
        c
    )
    
    # 3. Refine preset buttons padding and image size
    c = c.replace(
        'p-2.5 text-center transition-all hover:border-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)]/10 hover:shadow-lg disabled:opacity-50',
        'p-2 sm:p-2.5 text-center transition-all hover:border-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)]/10 hover:shadow-lg disabled:opacity-50'
    )
    c = re.sub(
        r'<div\s+style=\{\{\s*width:\s*48,\s*height:\s*48[^\}]*\}\}\s*>\s*<img\s+src=\{dish\.imagePath\}\s+alt=\{dish\.name\}\s+style=\{\{[^\}]*\}\}\s*/>\s*</div>',
        '<div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg overflow-hidden shrink-0">\n                <img\n                  src={dish.imagePath}\n                  alt={dish.name}\n                  className="w-full h-full object-cover block"\n                />\n              </div>',
        c
    )
    c = c.replace(
        'span className="text-xs text-[var(--color-text-3)] font-mono"',
        'span className="text-[10px] text-[var(--color-text-3)] font-mono mt-0.5"'
    )
    return c

# -----------------------------------------------------------------------------
# 2. PredictionPanel.tsx
# -----------------------------------------------------------------------------
def refine_prediction_panel(c: str) -> str:
    # 1. Standby card: equalize min-h to 350px/360px matching ImageScanner
    c = c.replace('min-h-[380px]', 'min-h-[350px] sm:min-h-[360px]')
    
    # 2. Top header: clean padding and baseline alignment
    c = c.replace(
        'pb-4 mb-4',
        'pb-3.5 mb-4'
    )
    # 3. Tab buttons in segmented control: responsive flex on mobile
    c = c.replace(
        'min-h-[44px] min-w-[120px] px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all',
        'min-h-[44px] flex-1 sm:flex-initial min-w-[110px] sm:min-w-[120px] px-3.5 sm:px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all text-center'
    )
    c = c.replace(
        'min-h-[44px] min-w-[140px] px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all',
        'min-h-[44px] flex-1 sm:flex-initial min-w-[120px] sm:min-w-[140px] px-3.5 sm:px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all text-center'
    )
    
    # 4. Candidate rows: tabular row layout with fixed progress bar & percentage widths
    c = c.replace(
        'flex items-center justify-between p-2.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs',
        'flex items-center justify-between py-2 px-3 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs'
    )
    c = c.replace(
        'span className="font-mono text-xs text-[var(--color-text-3)] w-4 text-center"',
        'span className="font-mono text-xs text-[var(--color-text-3)] w-5 shrink-0 text-left"'
    )
    c = c.replace(
        'span className="font-medium text-[var(--color-text)]"',
        'span className="font-medium text-[var(--color-text)] truncate max-w-[130px] sm:max-w-[200px]"'
    )
    c = c.replace(
        'div className="w-24 sm:w-32 h-1.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden"',
        'div className="w-16 sm:w-28 h-1.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden shrink-0"'
    )
    
    # 5. Calorie Card: clean spacing and max disclaimer width
    c = c.replace(
        'p-3.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex items-center justify-between',
        'p-3 sm:p-3.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex items-center justify-between gap-3'
    )
    c = c.replace(
        'max-w-[150px] text-right',
        'max-w-[180px] text-right text-[10px] sm:text-xs'
    )
    return c

# -----------------------------------------------------------------------------
# 3. PatternExplainer.tsx
# -----------------------------------------------------------------------------
def refine_pattern_explainer(c: str) -> str:
    # 1. Standby card: compact balanced padding and spacing
    c = c.replace(
        '<div className="app-panel p-6 text-center space-y-3">',
        '<div className="app-panel p-5 sm:p-6 text-center space-y-2.5">'
    )
    c = c.replace(
        'h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-3)] border border-[var(--color-line)]',
        'h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-3)] border border-[var(--color-line)]'
    )
    
    # 2. Main panel container: responsive padding
    c = c.replace(
        '<div className={`app-panel ${compact ? \'p-4\' : \'p-6\'} space-y-5 relative overflow-hidden`}>',
        '<div className={`app-panel ${compact ? \'p-3.5 sm:p-4\' : \'p-4 sm:p-6\'} space-y-5 relative overflow-hidden`}>'
    )
    
    # 3. Header bar: clean flex alignment
    c = c.replace(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4',
        'flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3.5 mb-1'
    )
    
    # 4. Tab navigation wrapper: 2-col grid on mobile, inline-flex on sm+
    c = c.replace(
        'inline-flex flex-wrap rounded-xl p-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] self-start sm:self-auto gap-1',
        'grid grid-cols-2 sm:flex sm:flex-wrap rounded-xl p-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] w-full lg:w-auto gap-1'
    )
    # 5. Tab buttons
    c = c.replace(
        'className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center gap-2',
        'className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center justify-center sm:justify-start gap-2'
    )
    return c

# -----------------------------------------------------------------------------
# 4. RegionsSection.tsx
# -----------------------------------------------------------------------------
def refine_regions_section(c: str) -> str:
    # 1. Main visual container: max-w and responsive balance
    c = c.replace('space-y-6', 'space-y-5')
    c = c.replace(
        'p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono',
        'p-3 sm:p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono'
    )
    c = c.replace(
        'aspect-square max-w-[460px] rounded-2xl overflow-hidden bg-black/40',
        'aspect-square max-w-[420px] rounded-2xl overflow-hidden bg-black/40'
    )
    c = c.replace('lg:col-span-7 flex flex-col items-center', 'lg:col-span-6 xl:col-span-6 flex flex-col items-center')
    c = c.replace('lg:col-span-5 space-y-4', 'lg:col-span-6 xl:col-span-6 space-y-3.5')
    return c

# -----------------------------------------------------------------------------
# 5. NeighborsSection.tsx
# -----------------------------------------------------------------------------
def refine_neighbors_section(c: str) -> str:
    c = c.replace('space-y-6', 'space-y-5')
    c = c.replace(
        'p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        'p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3'
    )
    c = c.replace(
        'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5',
        'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'
    )
    c = c.replace(
        'p-3 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] hover:border-[var(--accent-cyan)]/40 transition-all flex flex-col justify-between',
        'p-2.5 sm:p-3 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] hover:border-[var(--accent-cyan)]/40 transition-all flex flex-col justify-between'
    )
    return c

# -----------------------------------------------------------------------------
# 6. FeaturesSection.tsx
# -----------------------------------------------------------------------------
def refine_features_section(c: str) -> str:
    c = c.replace('space-y-6', 'space-y-5')
    c = c.replace(
        'p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        'p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3'
    )
    c = c.replace(
        'w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-colors hover:bg-[var(--color-surface-2)]/40',
        'w-full p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-colors hover:bg-[var(--color-surface-2)]/40'
    )
    c = c.replace(
        'p-4 border-t border-[var(--color-line)] bg-[var(--color-surface-2)]/40 space-y-4',
        'p-3.5 sm:p-4 border-t border-[var(--color-line)] bg-[var(--color-surface-2)]/40 space-y-3'
    )
    return c

# -----------------------------------------------------------------------------
# 7. ContrastSection.tsx
# -----------------------------------------------------------------------------
def refine_contrast_section(c: str) -> str:
    c = c.replace('space-y-6', 'space-y-5')
    c = c.replace(
        'p-5 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-4',
        'p-4 sm:p-5 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3.5'
    )
    # Ensure dropdown and execute button align on bottom baseline
    c = c.replace(
        'grid grid-cols-1 sm:grid-cols-12 gap-3 items-center',
        'grid grid-cols-1 sm:grid-cols-12 gap-3 items-end'
    )
    return c

# -----------------------------------------------------------------------------
# 8. RunTimingPanel.tsx
# -----------------------------------------------------------------------------
def refine_run_timing_panel(c: str) -> str:
    # Remove mt-5 conflict (parent has space-y-6)
    c = c.replace(
        'app-panel p-4 mt-5 relative overflow-hidden',
        'app-panel p-3.5 sm:p-4 relative overflow-hidden'
    )
    c = c.replace(
        'flex flex-col xl:flex-row items-center justify-between gap-4',
        'flex flex-col lg:flex-row items-center justify-between gap-4'
    )
    c = c.replace(
        'w-full xl:w-auto',
        'w-full lg:w-auto'
    )
    c = c.replace(
        'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 w-full xl:w-auto text-xs font-mono',
        'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 w-full lg:w-auto text-xs font-mono'
    )
    # Refine tile height and padding
    c = c.replace(
        'rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center',
        'rounded-xl bg-[var(--color-surface-1)] p-2 sm:p-2.5 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[68px]'
    )
    return c

# -----------------------------------------------------------------------------
# 9. DishesPanel.tsx
# -----------------------------------------------------------------------------
def refine_dishes_panel(c: str) -> str:
    # Header panel padding
    c = c.replace(
        'app-panel p-6 relative overflow-hidden',
        'app-panel p-5 sm:p-6 relative overflow-hidden'
    )
    # Form padding and gaps
    c = c.replace(
        'rounded-xl border border-dashed border-[var(--color-line-strong)] bg-[var(--color-surface-2)]/50 p-5 text-center',
        'rounded-xl border border-dashed border-[var(--color-line-strong)] bg-[var(--color-surface-2)]/50 p-4 sm:p-5 text-center'
    )
    # Recommendations card
    c = c.replace(
        'rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 space-y-2 text-xs font-mono',
        'rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 sm:p-4 space-y-2 text-xs font-mono'
    )
    # Empty dishes state: avoid excessive 48px padding
    c = c.replace(
        'p-12 text-center text-xs text-[var(--color-text-3)] font-mono',
        'p-8 sm:p-10 text-center text-xs text-[var(--color-text-3)] font-mono'
    )
    return c

def main():
    update_file(ROOT / "frontend/src/components/upload/ImageScanner.tsx", refine_image_scanner)
    update_file(ROOT / "frontend/src/components/panels/PredictionPanel.tsx", refine_prediction_panel)
    update_file(ROOT / "frontend/src/components/explainer/PatternExplainer.tsx", refine_pattern_explainer)
    update_file(ROOT / "frontend/src/components/explainer/RegionsSection.tsx", refine_regions_section)
    update_file(ROOT / "frontend/src/components/explainer/NeighborsSection.tsx", refine_neighbors_section)
    update_file(ROOT / "frontend/src/components/explainer/FeaturesSection.tsx", refine_features_section)
    update_file(ROOT / "frontend/src/components/explainer/ContrastSection.tsx", refine_contrast_section)
    update_file(ROOT / "frontend/src/components/panels/RunTimingPanel.tsx", refine_run_timing_panel)
    update_file(ROOT / "frontend/src/components/panels/DishesPanel.tsx", refine_dishes_panel)
    print("\nAll component spacing refinements applied successfully.")

if __name__ == "__main__":
    main()

