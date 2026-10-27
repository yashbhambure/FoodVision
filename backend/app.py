"""
backend/app.py
==============
Convenience launcher alias forwarding to root app.py when executed from backend/ directory.
"""
from pathlib import Path
import sys

_ROOT_DIR = Path(__file__).resolve().parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from app import main

if __name__ == "__main__":
    main()
