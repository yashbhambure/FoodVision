import os
import re

terms = ['cyber', 'neural', 'hud', 'telemetry', 'calibration', 'intelligence', 'studio']
targets = ['frontend/src', 'backend', 'README.md']

print("=== AUDIT OF 7 TERMS IN REPOSITORY ===")
for target in targets:
    if os.path.isfile(target):
        files = [target]
    else:
        files = []
        for root, dirs, filenames in os.walk(target):
            if any(skip in root for skip in ['node_modules', '__pycache__', '.next', 'dist', '_archive']):
                continue
            for fn in filenames:
                if fn.endswith(('.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.py', '.md')):
                    files.append(os.path.join(root, fn))

    for t in terms:
        t_matches = []
        pattern = re.compile(r'\b' + re.escape(t) + r'\b', re.IGNORECASE)
        for fp in files:
            try:
                with open(fp, 'r', encoding='utf-8', errors='ignore') as f:
                    for idx, line in enumerate(f, 1):
                        if pattern.search(line):
                            t_matches.append((fp, idx, line.strip()))
            except Exception:
                pass
        if t_matches:
            print(f"[{target}] Term: '{t}' -> {len(t_matches)} occurrences")
            for fp, idx, line in t_matches[:10]:
                safe_line = line[:90].encode('ascii', 'replace').decode('ascii')
                print(f"   {fp}:{idx}  {safe_line}")
