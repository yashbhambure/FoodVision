"""
backend/config.py
=================
Production-hardened configuration settings for FoodVision FastAPI service.
All parameters can be tuned via environment variables with safe defaults.
"""

import os
from pathlib import Path
from typing import List

# Paths
BACKEND_DIR = Path(__file__).resolve().parent   # backend/ directory
ROOT_DIR = BACKEND_DIR.parent                    # project root (for data/)
MODEL_FILE = os.getenv("FOODVISION_MODEL_FILE", "foodvision_v2.pth")
# Load local .env if available
try:
    from dotenv import load_dotenv
    if (ROOT_DIR / ".env").is_file():
        load_dotenv(ROOT_DIR / ".env")
    elif (BACKEND_DIR / ".env").is_file():
        load_dotenv(BACKEND_DIR / ".env")
except ImportError:
    pass
MODEL_PATH = BACKEND_DIR / MODEL_FILE
CALORIES_PATH = BACKEND_DIR / "calories.csv"
METRICS_PATH = BACKEND_DIR / "per_class_metrics.csv"
FONTS_DIR = BACKEND_DIR / "assets" / "fonts"
NUTRITION_DB_PATH = BACKEND_DIR / "data" / "foodvision_user.db"

# Inference parameters
LOW_CONF_THRESHOLD = 0.40
PREPROCESS_OPTION = os.getenv("FOODVISION_PREPROCESS_OPTION", "A")
DEFAULT_TTA = os.getenv("FOODVISION_DEFAULT_TTA", "false").lower() == "true"
IMAGE_SIZE = (224, 224)

# Security and Resource Quotas
MAX_UPLOAD_MB = int(os.getenv("FOODVISION_MAX_UPLOAD_MB", "10"))
MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_MB * 1024 * 1024
MAX_IMAGE_PIXELS = int(os.getenv("FOODVISION_MAX_IMAGE_PIXELS", "25000000"))  # 25 Megapixels
MAX_CONCURRENT_INFERENCES = int(os.getenv("MAX_CONCURRENT_INFERENCES", "4"))
INFERENCE_TIMEOUT_SECONDS = float(os.getenv("INFERENCE_TIMEOUT_SECONDS", "30.0"))

# Explicit CORS Origins (No wildcard when credentials allowed)
_default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]

_env_origins = os.getenv("FOODVISION_ALLOWED_ORIGINS")
if _env_origins:
    CORS_ORIGINS: List[str] = [orig.strip() for orig in _env_origins.split(",") if orig.strip()]
else:
    CORS_ORIGINS = _default_origins
