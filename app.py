"""
app.py
======
Root entry point for FoodVision AI.
Unified single-port launcher serving both FastAPI REST endpoints and
compiled React production frontend.

Usage:
    python app.py
    python app.py --restart
    python app.py --port 8000 --host 127.0.0.1
"""

import argparse
from pathlib import Path
import sys

# Ensure project root is in sys.path
ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.server_utils import (
    assert_single_server_startup,
    check_port_conflict,
    kill_process_by_pid,
)
import uvicorn


def main():
    parser = argparse.ArgumentParser(description="FoodVision AI Unified Application Server")
    parser.add_argument("--host", default="127.0.0.1", help="Host interface to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port to bind (default: 8000)")
    parser.add_argument(
        "--restart",
        action="store_true",
        help="Automatically terminate existing process on port conflict and reclaim port",
    )
    parser.add_argument("--reload", action="store_true", help="Enable automatic reload on code changes")
    args = parser.parse_args()

    # Cleanly reclaim port if occupied
    assert_single_server_startup(args.host, args.port, auto_reclaim=True)
    print(f"[FoodVision] Serving at http://{args.host}:{args.port}/ (Press Ctrl+C to stop)")
    uvicorn.run("backend.main:app", host=args.host, port=args.port, reload=args.reload)


if __name__ == "__main__":
    main()
