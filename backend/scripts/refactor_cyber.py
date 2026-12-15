import os
import re

replacements = [
    # Keyframe & Animations
    ('cyberPulseSweep', 'glow-sweep'),
    ('cyber-scanline', 'grid-scanline'),
    ('cyber-pulse-glow', 'glow-pulse'),
    
    # CSS Custom Properties / Tokens
    ('--color-cyber-purple', '--color-accent-purple'),
    ('--cyber-cyan-dim', '--accent-cyan-dim'),
    ('--cyber-cyan-glow', '--accent-cyan-glow'),
    ('--cyber-cyan', '--accent-cyan'),
    ('--cyber-purple-dim', '--accent-purple-dim'),
    ('--cyber-purple-glow', '--accent-purple-glow'),
    ('--cyber-purple', '--accent-purple'),
    ('--cyber-emerald', '--accent-emerald'),
    ('--cyber-amber', '--accent-amber'),
    ('--cyber-ruby', '--accent-ruby'),
    ('--cyber-card-hover-border', '--card-hover-border'),
    ('--cyber-card-border', '--card-border'),
    ('--cyber-card-bg', '--card-bg'),
    
    # Classes & Selectors
    ('btn-cyber-primary', 'btn-primary'),
    ('cyber-btn-primary', 'btn-primary'),
    ('cyber-panel-glow', 'app-panel-glow'),
    ('cyber-panel', 'app-panel'),
    ('cyber-card-elevated', 'surface-card-elevated'),
    ('cyber-card', 'surface-card'),
    ('cyber-brackets', 'corner-brackets'),
    ('cyber-tag-cyan', 'badge-cyan'),
    ('cyber-tag-purple', 'badge-purple'),
    ('cyber-tag-emerald', 'badge-emerald'),
    ('cyber-tag-amber', 'badge-amber'),
    ('cyber-tag', 'badge-tag'),
    ('cyber-corner-bracket', 'corner-bracket'),
    ('cyber-corner-tl', 'corner-tl'),
    ('cyber-corner-tr', 'corner-tr'),
    ('cyber-corner-bl', 'corner-bl'),
    ('cyber-corner-br', 'corner-br'),
    ('cyber-scan-beam', 'scan-beam'),
    ('cyber-pulse', 'app-pulse'),
    ('cyber-grid-pattern', 'grid-pattern'),
    ('cyber-radial-vignette', 'radial-vignette'),
    ('cyber-layout-grid', 'app-layout-grid'),
    ('cyber-preset-grid', 'app-preset-grid'),
    ('cyber-preset-thumb-box', 'app-preset-thumb-box'),
    ('cyber-preset-thumb-img', 'app-preset-thumb-img'),
    ('cyber-file-input-hidden', 'app-file-input-hidden'),
    ('cyber-mono', 'app-mono'),
    ('cyber floor', 'grid floor'),
    ('CYBER-GASTRONOMY VISION STYLING ENHANCEMENTS', 'VISION COMPONENT & DESIGN SYSTEM STYLING'),
    ('Cybernetic Glass Card', 'Surface Card Styles'),
    ('Cybernetic Neon Glow Buttons', 'Primary Button Styles'),
    ('Cyber-Obsidian Dark (Default)', 'Obsidian Dark (Default)'),
]

targets = ['frontend/src']

changed_count = 0
for target in targets:
    for root, dirs, files in os.walk(target):
        if any(skip in root for skip in ['node_modules', '__pycache__', '.next', 'dist']):
            continue
        for fn in files:
            if fn.endswith(('.ts', '.tsx', '.js', '.jsx', '.css', '.html')):
                fp = os.path.join(root, fn)
                with open(fp, 'r', encoding='utf-8') as f:
                    content = f.read()
                orig = content
                for old_val, new_val in replacements:
                    content = content.replace(old_val, new_val)
                if content != orig:
                    with open(fp, 'w', encoding='utf-8') as f:
                        f.write(content)
                    print(f"Updated: {fp}")
                    changed_count += 1

print(f"Refactor complete. Updated {changed_count} files.")
