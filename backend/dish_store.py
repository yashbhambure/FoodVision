"""
backend/dish_store.py
=====================
Production-grade taught dish storage, verification, and few-shot matching rule engine.

Key invariants:
- Never persists photos; only L2-normalized 768-dim embeddings and running sums.
- Capacity limits: max 20 dishes, max 30 examples per dish, max 10 MB per image.
- Thread-safe concurrency: all read-modify-write operations protected by a threading lock.
- Incremental prototype updating: maintains running sum of L2-normalized embeddings,
  guaranteeing that adding examples one-by-one is mathematically identical to teaching in bulk.
- Strict checkpoint SHA-256 binding:
  Every dish stores the checkpoint SHA-256 it was created with.
  If the active checkpoint hash differs, the dish is disabled with explicit message:
  "created with a different model, teach it again" and is never silently matched.
- Per-k operating points (tau per k, k=1..10) and empirical look-alike risk notes
  are loaded from backend/results/fewshot_params_v2.json and gated behind the same hash.
- Matches are evaluated using the AND margin rule:
  match = (s_T >= tau(k)) AND ((s_T - s_K) > delta)
"""

from datetime import datetime, timezone
import hashlib
import json
import logging
import os
from pathlib import Path
import re
import tempfile
import threading
from typing import Any, Dict, List, Optional, Tuple
import uuid

import numpy as np

from backend import config
from backend.reliability import EXPECTED_CHECKPOINT_SHA256, compute_file_sha256

logger = logging.getLogger("foodvision.dish_store")

DATA_FILE = config.ROOT_DIR / "user_data" / "taught_dishes.json"
PARAMS_FILE = config.BACKEND_DIR / "results" / "fewshot_params_v2.json"
LOOKALIKE_FILE = config.BACKEND_DIR / "results" / "lookalike_benchmarks.json"

MAX_TAUGHT_DISHES = 20
MAX_EXAMPLES_PER_DISH = 30
MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def sanitize_dish_name(name: str) -> str:
    """
    Validates and normalizes dish name. Dish names are escaped by the frontend on display.
    Disallows null bytes and unprintable ASCII control characters.
    Enforces 1-64 character length after trimming whitespace.
    """
    if not name or not isinstance(name, str):
        raise ValueError("Dish name must be a non-empty string.")

    cleaned = re.sub(r"[\x00-\x1f\x7f-\x9f]", "", name.strip())
    cleaned = re.sub(r"\s+", " ", cleaned)

    if not cleaned:
        raise ValueError("Dish name must contain non-whitespace characters.")
    if len(cleaned) > 64:
        raise ValueError("Dish name must be 64 characters or fewer.")

    return cleaned


def l2_norm(vec: np.ndarray, eps: float = 1e-12) -> np.ndarray:
    """Normalizes vector or matrix to unit L2 norm."""
    norm = np.linalg.norm(vec, axis=-1, keepdims=True)
    return vec / np.maximum(norm, eps)


class DishStore:
    def __init__(self, data_path: Optional[Path] = None, params_path: Optional[Path] = None):
        self.data_path = data_path or DATA_FILE
        self.params_path = params_path or PARAMS_FILE
        self.data_path.parent.mkdir(parents=True, exist_ok=True)
        self.thumbnail_dir = self.data_path.parent / "custom_dish_thumbnails"
        self.thumbnail_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._dishes: Dict[str, Dict[str, Any]] = {}
        self._known_prototypes: Optional[np.ndarray] = None
        self._known_classes: List[str] = []
        self._fewshot_params: Dict[str, Any] = {
            "rule": "margin_and",
            "delta": 0.10,
            "default_tau": 0.68,
        }
        self._tau_per_k: Dict[str, float] = {
            "1": 0.72, "2": 0.69, "3": 0.67, "4": 0.65, "5": 0.64,
            "6": 0.63, "7": 0.63, "8": 0.62, "9": 0.62, "10": 0.62
        }
        self._loo_risk_bands: Dict[str, Any] = {}
        self._photo_recommendations: Dict[str, Any] = {}
        self._lookalike_benchmarks: Dict[str, Any] = {}
        self._params_ckpt_sha256: Optional[str] = None
        self._cached_prototypes: Optional[np.ndarray] = None
        self._cached_taus: Optional[np.ndarray] = None
        self._cached_dish_meta: List[Dict[str, Any]] = []
        self._cached_active_sha: Optional[str] = None
        self.load()
        self._load_known_prototypes()
        self._rebuild_cache_locked()

    def _rebuild_cache_locked(self, active_checkpoint_sha256: str = EXPECTED_CHECKPOINT_SHA256):
        """
        Rebuilds in-memory prototype matrix and tau vectors under self._lock.
        Eliminates per-request disk reads and list allocations.
        """
        active = [
            d for d in self._dishes.values()
            if d.get("checkpoint_sha256") == active_checkpoint_sha256 and d.get("prototype") and len(d.get("prototype", [])) == 768
        ]
        if not active:
            self._cached_prototypes = None
            self._cached_taus = None
            self._cached_dish_meta = []
            self._cached_active_sha = active_checkpoint_sha256
            return

        protos = []
        taus = []
        meta = []
        default_tau = float(self._fewshot_params.get("default_tau", 0.64))

        for d in active:
            p = np.array(d["prototype"], dtype=np.float32)
            p_norm = l2_norm(p).flatten()
            protos.append(p_norm)

            k = d.get("example_count", 1)
            k_clamped = min(max(1, k), 10)
            tau = float(self._tau_per_k.get(str(k_clamped), default_tau))
            taus.append(tau)

            meta.append({
                "id": d["id"],
                "name": d["name"],
                "example_count": k,
                "tau": tau,
                "estimated_calories": d.get("estimated_calories"),
                "calories_label": d.get("calories_label"),
            })

        self._cached_prototypes = np.stack(protos, axis=0)
        self._cached_taus = np.array(taus, dtype=np.float32)
        self._cached_dish_meta = meta
        self._cached_active_sha = active_checkpoint_sha256

    def _load_known_prototypes(self):
        """Loads precomputed 101 known-class prototypes, tau_per_k, and risk bands."""
        if not self.params_path.is_file():
            return

        try:
            with open(self.params_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            self._params_ckpt_sha256 = data.get("checkpoint_sha256")
            params = data.get("parameters", {})
            self._fewshot_params = params
            self._tau_per_k = params.get("tau_per_k", self._tau_per_k)
            self._known_classes = data.get("classes", [])
            self._loo_risk_bands = data.get("loo_risk_bands", {})
            self._photo_recommendations = data.get("photo_recommendation", {})

            protos = data.get("known_class_prototypes")
            if protos:
                self._known_prototypes = np.array(protos, dtype=np.float32)

            if LOOKALIKE_FILE.is_file():
                try:
                    with open(LOOKALIKE_FILE, "r", encoding="utf-8") as bf:
                        bdata = json.load(bf)
                    if bdata.get("checkpoint_sha256") == EXPECTED_CHECKPOINT_SHA256:
                        self._lookalike_benchmarks = bdata.get("pairs", {})
                except Exception as be:
                    print(f"Warning: Failed to load lookalike benchmarks from {LOOKALIKE_FILE}: {be}")
        except Exception as e:
            print(f"Warning: Failed to load fewshot params from {self.params_path}: {e}")

    def load(self):
        """Loads taught dishes from disk."""
        with self._lock:
            if not self.data_path.is_file():
                self._dishes = {}
                self._rebuild_cache_locked()
                return

            try:
                with open(self.data_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                self._dishes = data.get("dishes", {})
            except Exception as e:
                print(f"Warning: Failed to load dishes from {self.data_path}: {e}")
                self._dishes = {}
            self._rebuild_cache_locked()

    def save(self):
        """Atomically saves taught dishes to disk using tempfile and os.replace."""
        # Note: caller should hold self._lock
        self._rebuild_cache_locked()
        self.data_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "version": "2.0.0",
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "count": len(self._dishes),
            "dishes": self._dishes,
        }

        temp_fd, temp_path = tempfile.mkstemp(
            prefix="dishes_",
            suffix=".tmp",
            dir=str(self.data_path.parent),
        )
        try:
            with os.fdopen(temp_fd, "w", encoding="utf-8") as f:
                json.dump(payload, f, indent=2)
            os.replace(temp_path, self.data_path)
        except Exception:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            raise

    def get_thumbnail_path(self, dish_id: str) -> Optional[Path]:
        """Returns path to cached thumbnail image if exists."""
        webp_path = self.thumbnail_dir / f"{dish_id}.webp"
        if webp_path.is_file():
            return webp_path
        jpg_path = self.thumbnail_dir / f"{dish_id}.jpg"
        if jpg_path.is_file():
            return jpg_path
        return None

    def save_thumbnail(self, dish_id: str, image_bytes: bytes) -> Optional[str]:
        """
        Generates and saves a lightweight thumbnail (max 320x320) for a custom dish.
        Strictly saves to filesystem outside taught_dishes.json to preserve zero-photo persistence in JSON.
        """
        if not image_bytes:
            return None
        try:
            import io
            from PIL import Image
            img = Image.open(io.BytesIO(image_bytes))
            if img.mode in ("RGBA", "P"):
                img = img.convert("RGB")
            img.thumbnail((320, 320), Image.Resampling.LANCZOS)
            target_path = self.thumbnail_dir / f"{dish_id}.webp"
            img.save(target_path, "WEBP", quality=85)
            return f"/api/dishes/{dish_id}/thumbnail"
        except Exception as e:
            logger.warning(f"Could not save thumbnail for {dish_id}: {e}")
            return None

    def delete_thumbnail(self, dish_id: str) -> bool:
        """Removes thumbnail file for a deleted dish."""
        removed = False
        for ext in (".webp", ".jpg"):
            p = self.thumbnail_dir / f"{dish_id}{ext}"
            if p.is_file():
                try:
                    p.unlink()
                    removed = True
                except Exception:
                    pass
        return removed

    def get_recipe(self, dish_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves structured recipe for dish if it exists."""
        with self._lock:
            dish = self._dishes.get(dish_id)
            if not dish:
                return None
            return dish.get("recipe")

    def save_recipe(self, dish_id: str, recipe_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Saves or updates the structured recipe for an existing custom dish.
        CRITICAL INVARIANT:
        This operation mutates ONLY the recipe dictionary, dish metadata, and updated_at.
        It NEVER touches or invalidates prototype embeddings, running sums, example counts,
        or checkpoint_sha256 bindings.
        """
        from backend.schemas.custom_recipe import CustomDishRecipe
        valid_recipe = CustomDishRecipe(**recipe_data)
        recipe_dict = valid_recipe.model_dump()

        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock:
            if dish_id not in self._dishes:
                raise KeyError(f"Dish '{dish_id}' not found.")
            dish = self._dishes[dish_id]
            dish["recipe"] = recipe_dict
            dish["updated_at"] = now_iso
            if valid_recipe.cuisine:
                dish["cuisine"] = valid_recipe.cuisine
            if valid_recipe.servings:
                dish["servings"] = valid_recipe.servings
            self.save()
            return recipe_dict

    def delete_recipe(self, dish_id: str) -> bool:
        """Removes structured recipe from dish without touching embeddings."""
        now_iso = datetime.now(timezone.utc).isoformat()
        with self._lock:
            if dish_id not in self._dishes:
                raise KeyError(f"Dish '{dish_id}' not found.")
            dish = self._dishes[dish_id]
            if dish.get("recipe"):
                dish["recipe"] = None
                dish["updated_at"] = now_iso
                self.save()
                return True
            return False

    def get_nearest_known_dishes(
        self,
        prototype_vec: np.ndarray,
        top_k: int = 3,
        example_count: int = 1,
        taught_dish_name: str = "",
    ) -> Tuple[List[Dict[str, Any]], str]:
        """
        Relates a prototype vector to the 3 most similar known Food-101 classes.
        Returns:
            (top_3_dishes, empirical_risk_note)
        Where empirical_risk_note is taken strictly from measured look-alike certification data.
        """
        if self._known_prototypes is None or len(self._known_prototypes) == 0 or not self._known_classes:
            return [], "Risk assessment unavailable: known class prototypes not loaded."

        proto_norm = l2_norm(prototype_vec.astype(np.float32)).flatten()
        sims = np.dot(self._known_prototypes, proto_norm)

        # Top indices
        top_indices = np.argsort(sims)[::-1][:top_k]
        nearest_list = []
        for idx in top_indices:
            name = self._known_classes[idx]
            sim = float(sims[idx])
            nearest_list.append({
                "class_name": name.replace("_", " ").title(),
                "raw_class": name,
                "similarity": round(sim, 4),
            })

        max_sim = nearest_list[0]["similarity"] if nearest_list else 0.0
        nearest_name = nearest_list[0]["class_name"] if nearest_list else "known dish"
        raw_nearest = nearest_list[0].get("raw_class", "") if nearest_list else ""

        # Normalize taught dish name for pair lookup
        raw_taught = sanitize_dish_name(taught_dish_name).lower().replace(" ", "_") if taught_dish_name else ""

        # Candidates for known look-alike class: if raw_taught matches nearest_raw, also consider nearest_list[1]
        target_nearest_candidates = [raw_nearest]
        if raw_taught == raw_nearest and len(nearest_list) > 1:
            target_nearest_candidates.append(nearest_list[1].get("raw_class", ""))

        pair_match = None
        matched_known_class = raw_nearest
        if hasattr(self, "_lookalike_benchmarks") and self._lookalike_benchmarks:
            for candidate in target_nearest_candidates:
                if not candidate:
                    continue
                # Check direct canonical key
                for k_pair, p_info in self._lookalike_benchmarks.items():
                    ca, cb = p_info["class_a"], p_info["class_b"]
                    if (raw_taught == ca and candidate == cb) or (raw_taught == cb and candidate == ca):
                        pair_match = p_info
                        matched_known_class = candidate
                        break
                if pair_match:
                    break

                # If taught name has prefix/suffix (e.g., "my_steak")
                if raw_taught:
                    for k_pair, p_info in self._lookalike_benchmarks.items():
                        ca, cb = p_info["class_a"], p_info["class_b"]
                        if (ca in raw_taught or raw_taught in ca) and (candidate == cb):
                            pair_match = p_info
                            matched_known_class = candidate
                            break
                        if (cb in raw_taught or raw_taught in cb) and (candidate == ca):
                            pair_match = p_info
                            matched_known_class = candidate
                            break
                if pair_match:
                    break

        if pair_match:
            k_eval = min(max(1, example_count), 10)
            k_data = pair_match["per_k"].get(str(k_eval), {})
            tot = k_data.get("total", {})
            tot_h = tot.get("hijacks", 0)
            tot_n = tot.get("trials", 5000)
            tot_rate = tot.get("rate_pct", 0.0)
            tot_low = tot.get("wilson_low_pct", 0.0)
            tot_up = tot.get("wilson_up_pct", 0.0)

            if example_count > 10:
                k_phrase = f"10 photos (using k = 10 row for k above 10, taught with {example_count} photos)"
            else:
                k_phrase = f"{k_eval} photos"

            known_text = matched_known_class.replace("_", " ")
            taught_text = raw_taught.replace("_", " ") if raw_taught else pair_match["class_a"].replace("_", " ")
            
            risk_note = (
                f"In tests with {k_phrase}, {tot_h} of {tot_n:,} {known_text} photos "
                f"were claimed by a new {taught_text} dish ({tot_rate:.1f}%, 95% CI {tot_low:.1f}% to {tot_up:.1f}%)."
            )
        else:
            risk_note = f"Similarity {max_sim:.2f} to {nearest_name}: no pair-level measurement."

        return nearest_list, risk_note

    def get_all_dishes(self, active_checkpoint_sha256: str) -> List[Dict[str, Any]]:
        """
        Returns list of taught dishes with active/disabled status,
        nearest known dishes, empirical risk note, and recipe intelligence metadata.
        """
        with self._lock:
            result = []
            for dish_id, dish in sorted(self._dishes.items(), key=lambda x: x[1].get("created_at", "")):
                created_sha = dish.get("checkpoint_sha256", "")
                is_active = bool(active_checkpoint_sha256 and created_sha == active_checkpoint_sha256)
                status_msg = "active" if is_active else "created with a different model, teach it again"

                proto = np.array(dish.get("prototype", []), dtype=np.float32)
                if len(proto) == 768 and is_active:
                    nearest, risk_note = self.get_nearest_known_dishes(
                        proto,
                        top_k=3,
                        example_count=dish.get("example_count", 1),
                        taught_dish_name=dish.get("name", ""),
                    )
                else:
                    nearest, risk_note = [], "Dish inactive or prototype missing."

                recipe = dish.get("recipe")
                has_recipe = bool(recipe and isinstance(recipe, dict))

                item = {
                    "id": dish_id,
                    "name": dish["name"],
                    "example_count": dish["example_count"],
                    "created_at": dish.get("created_at"),
                    "updated_at": dish.get("updated_at"),
                    "checkpoint_sha256": created_sha,
                    "is_active": is_active,
                    "status_message": status_msg,
                    "nearest_known_dishes": nearest,
                    "risk_note": risk_note,
                    "has_recipe": has_recipe,
                    "ingredient_count": len(recipe.get("ingredients", [])) if has_recipe else 0,
                    "step_count": (len(recipe.get("steps", [])) or (len(recipe.get("preparation_steps", [])) + len(recipe.get("cooking_steps", [])))) if has_recipe else 0,
                    "cuisine": (recipe.get("cuisine") if has_recipe else None) or dish.get("cuisine"),
                    "servings": (recipe.get("servings") if has_recipe else None) or dish.get("servings", 1),
                    "category": recipe.get("category") if has_recipe else None,
                    "prep_time_minutes": recipe.get("prep_time_minutes") if has_recipe else None,
                    "cook_time_minutes": recipe.get("cook_time_minutes") if has_recipe else None,
                    "dietary_flags": recipe.get("dietary_flags", []) if has_recipe else [],
                    "has_thumbnail": self.get_thumbnail_path(dish_id) is not None,
                }
                if "description" in dish and dish["description"]:
                    item["description"] = dish["description"]
                if "estimated_calories" in dish and dish["estimated_calories"] is not None:
                    item["estimated_calories"] = dish["estimated_calories"]
                    item["calories_label"] = dish.get("calories_label", "your estimate")
                result.append(item)
            return result

    def get_dish(self, dish_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            return self._dishes.get(dish_id)

    def teach_dish(
        self,
        name: str,
        new_embeddings: List[np.ndarray],
        active_checkpoint_sha256: str,
        estimated_calories: Optional[int] = None,
        description: Optional[str] = None,
        cuisine: Optional[str] = None,
        servings: Optional[int] = None,
        recipe: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Teaches a new dish or adds examples to an existing dish.
        - Maintains running sum of normalized embeddings: prototype = L2(sum(e_i)).
        - Enforces dish limit (max 20) and example limit (max 30 per dish).
        - Computes top 3 nearest known dishes and empirical risk note.
        - Preserves structured recipe intelligence without invalidating embeddings.
        - Protected by threading lock.
        """
        clean_name = sanitize_dish_name(name)

        if not active_checkpoint_sha256:
            raise ValueError("Cannot teach dish: active checkpoint hash is undefined.")

        if not new_embeddings:
            raise ValueError("No embeddings provided for dish.")

        now_iso = datetime.now(timezone.utc).isoformat()

        with self._lock:
            # Find existing dish by clean_name
            existing_id = None
            for d_id, d_data in self._dishes.items():
                if d_data["name"].lower() == clean_name.lower():
                    existing_id = d_id
                    break

            # L2-normalize all incoming embeddings
            norm_embs = [l2_norm(e.astype(np.float32)).flatten() for e in new_embeddings]

            if existing_id is None:
                if len(self._dishes) >= MAX_TAUGHT_DISHES:
                    raise ValueError(f"Limit of {MAX_TAUGHT_DISHES} taught dishes reached. Delete a dish before adding another.")

                if len(norm_embs) > MAX_EXAMPLES_PER_DISH:
                    raise ValueError(f"Cannot add {len(norm_embs)} examples; maximum is {MAX_EXAMPLES_PER_DISH} per dish.")

                dish_id = f"dish_{uuid.uuid4().hex[:12]}"

                # Running sum of normalized embeddings
                running_sum = np.sum(norm_embs, axis=0)
                proto = l2_norm(running_sum).flatten().tolist()

                dish_data = {
                    "id": dish_id,
                    "name": clean_name,
                    "created_at": now_iso,
                    "updated_at": now_iso,
                    "checkpoint_sha256": active_checkpoint_sha256,
                    "example_count": len(norm_embs),
                    "running_sum": running_sum.tolist(),
                    "prototype": proto,
                }
                if estimated_calories is not None:
                    dish_data["estimated_calories"] = int(estimated_calories)
                    dish_data["calories_label"] = "your estimate"
                if description:
                    dish_data["description"] = description.strip()
                if cuisine:
                    dish_data["cuisine"] = cuisine.strip()
                if servings:
                    dish_data["servings"] = int(servings)
                if recipe and isinstance(recipe, dict):
                    dish_data["recipe"] = recipe

                self._dishes[dish_id] = dish_data
            else:
                dish_id = existing_id
                dish_data = self._dishes[dish_id]

                if dish_data.get("checkpoint_sha256") != active_checkpoint_sha256:
                    # Reset if taught on a different model checkpoint
                    dish_data["checkpoint_sha256"] = active_checkpoint_sha256
                    dish_data["running_sum"] = np.zeros(768, dtype=np.float32).tolist()
                    dish_data["example_count"] = 0

                cur_count = dish_data["example_count"]
                if cur_count + len(norm_embs) > MAX_EXAMPLES_PER_DISH:
                    raise ValueError(
                        f"Adding {len(norm_embs)} examples would exceed maximum of {MAX_EXAMPLES_PER_DISH} "
                        f"(currently {cur_count})."
                    )

                cur_sum = np.array(dish_data.get("running_sum", np.zeros(768, dtype=np.float32)), dtype=np.float32)
                for e in norm_embs:
                    cur_sum += e
                cur_count += len(norm_embs)
                proto = l2_norm(cur_sum).flatten().tolist()

                dish_data["example_count"] = cur_count
                dish_data["running_sum"] = cur_sum.tolist()
                dish_data["prototype"] = proto
                dish_data["updated_at"] = now_iso
                if estimated_calories is not None:
                    dish_data["estimated_calories"] = int(estimated_calories)
                    dish_data["calories_label"] = "your estimate"
                if description:
                    dish_data["description"] = description.strip()
                if cuisine:
                    dish_data["cuisine"] = cuisine.strip()
                if servings:
                    dish_data["servings"] = int(servings)
                if recipe and isinstance(recipe, dict):
                    dish_data["recipe"] = recipe

            self.save()

            # Nearest dishes and risk note
            nearest, risk_note = self.get_nearest_known_dishes(
                np.array(proto, dtype=np.float32),
                top_k=3,
                example_count=dish_data["example_count"],
                taught_dish_name=clean_name,
            )

            resp = {
                "id": dish_id,
                "name": clean_name,
                "example_count": dish_data["example_count"],
                "created_at": dish_data["created_at"],
                "updated_at": dish_data["updated_at"],
                "checkpoint_sha256": active_checkpoint_sha256,
                "is_active": True,
                "status_message": "active",
                "nearest_known_dishes": nearest,
                "risk_note": risk_note,
            }
            if "estimated_calories" in dish_data:
                resp["estimated_calories"] = dish_data["estimated_calories"]
                resp["calories_label"] = dish_data["calories_label"]
            return resp

    def patch_dish(
        self,
        dish_id: str,
        name: Optional[str] = None,
        estimated_calories: Optional[int] = None,
        description: Optional[str] = None,
        cuisine: Optional[str] = None,
        servings: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Updates dish name, estimated calories, or basic metadata. Protected by threading lock.
        """
        with self._lock:
            if dish_id not in self._dishes:
                raise KeyError(f"Dish '{dish_id}' not found.")

            dish = self._dishes[dish_id]
            now_iso = datetime.now(timezone.utc).isoformat()

            if name is not None:
                dish["name"] = sanitize_dish_name(name)

            if estimated_calories is not None:
                dish["estimated_calories"] = int(estimated_calories)
                dish["calories_label"] = "your estimate"

            if description is not None:
                dish["description"] = description.strip()

            if cuisine is not None:
                dish["cuisine"] = cuisine.strip()

            if servings is not None:
                dish["servings"] = int(servings)

            dish["updated_at"] = now_iso
            self.save()

            proto = np.array(dish.get("prototype", []), dtype=np.float32)
            nearest, risk_note = (
                self.get_nearest_known_dishes(
                    proto,
                    top_k=3,
                    example_count=dish["example_count"],
                    taught_dish_name=dish["name"],
                )
                if len(proto) == 768
                else ([], "")
            )

            resp = {
                "id": dish_id,
                "name": dish["name"],
                "example_count": dish["example_count"],
                "created_at": dish["created_at"],
                "updated_at": dish["updated_at"],
                "checkpoint_sha256": dish["checkpoint_sha256"],
                "is_active": True,
                "status_message": "active",
                "nearest_known_dishes": nearest,
                "risk_note": risk_note,
            }
            if "estimated_calories" in dish:
                resp["estimated_calories"] = dish["estimated_calories"]
                resp["calories_label"] = dish["calories_label"]
            return resp
            if "estimated_calories" in dish:
                resp["estimated_calories"] = dish["estimated_calories"]
                resp["calories_label"] = dish["calories_label"]
            return resp

    def add_examples_to_dish(
        self,
        dish_id: str,
        new_embeddings: List[np.ndarray],
        active_checkpoint_sha256: str,
    ) -> Dict[str, Any]:
        """
        Adds examples to an existing dish:
        running_sum = running_sum + sum(normalized(e_new))
        prototype = L2(running_sum)
        Guarantees that adding one-by-one equals teaching all at once.
        """
        if not new_embeddings:
            raise ValueError("No embeddings provided.")

        with self._lock:
            if dish_id not in self._dishes:
                raise KeyError(f"Dish '{dish_id}' not found.")

            dish = self._dishes[dish_id]
            if dish.get("checkpoint_sha256") != active_checkpoint_sha256:
                raise ValueError("Cannot add examples: dish was created with a different model checkpoint.")

            cur_count = dish["example_count"]
            norm_embs = [l2_norm(e.astype(np.float32)).flatten() for e in new_embeddings]

            if cur_count + len(norm_embs) > MAX_EXAMPLES_PER_DISH:
                raise ValueError(
                    f"Adding {len(norm_embs)} examples would exceed maximum of {MAX_EXAMPLES_PER_DISH} "
                    f"(currently {cur_count})."
                )

            cur_sum = np.array(dish.get("running_sum", np.zeros(768, dtype=np.float32)), dtype=np.float32)
            for e in norm_embs:
                cur_sum += e

            proto = l2_norm(cur_sum).flatten().tolist()
            dish["running_sum"] = cur_sum.tolist()
            dish["prototype"] = proto
            dish["example_count"] = cur_count + len(norm_embs)
            dish["updated_at"] = datetime.now(timezone.utc).isoformat()

            self.save()

            nearest, risk_note = self.get_nearest_known_dishes(
                np.array(proto, dtype=np.float32),
                top_k=3,
                example_count=dish["example_count"],
                taught_dish_name=dish["name"],
            )
            resp = {
                "id": dish_id,
                "name": dish["name"],
                "example_count": dish["example_count"],
                "created_at": dish["created_at"],
                "updated_at": dish["updated_at"],
                "checkpoint_sha256": active_checkpoint_sha256,
                "is_active": True,
                "status_message": "active",
                "nearest_known_dishes": nearest,
                "risk_note": risk_note,
            }
            if "estimated_calories" in dish:
                resp["estimated_calories"] = dish["estimated_calories"]
                resp["calories_label"] = dish["calories_label"]
            return resp

    def delete_dish(self, dish_id: str) -> bool:
        """Deletes a taught dish and saves atomically."""
        with self._lock:
            if dish_id in self._dishes:
                del self._dishes[dish_id]
                self.delete_thumbnail(dish_id)
                self.save()
                return True
            return False

    def clear(self):
        """Clears all taught dishes."""
        with self._lock:
            self._dishes = {}
            self.save()

    def export_dishes(self, active_checkpoint_sha256: str) -> Dict[str, Any]:
        """
        Exports taught dishes schema-validated with checkpoint SHA-256.
        Compatible with schema version 2.1.0 (including recipe intelligence).
        """
        with self._lock:
            return {
                "schema_version": "2.1.0",
                "checkpoint_sha256": active_checkpoint_sha256,
                "exported_at": datetime.now(timezone.utc).isoformat(),
                "dish_count": len(self._dishes),
                "dishes": list(self._dishes.values()),
            }

    def import_dishes(self, data: Dict[str, Any], active_checkpoint_sha256: str) -> Dict[str, Any]:
        """
        Imports taught dishes.
        Validates:
        - Schema structure and version (2.0.0 or 2.1.0)
        - Checkpoint SHA-256 binding: must match active model checkpoint
        - Maximum dish limit (<= 20)
        - Maximum examples per dish (<= 30)
        - Preserves structured recipe intelligence if present in 2.1.0
        """
        if not isinstance(data, dict):
            raise ValueError("Invalid import payload: expected JSON object.")

        ckpt_hash = data.get("checkpoint_sha256")
        if not ckpt_hash or ckpt_hash != active_checkpoint_sha256:
            raise ValueError(
                f"Checkpoint SHA-256 mismatch: imported dishes were bound to '{ckpt_hash}', "
                f"but active model is '{active_checkpoint_sha256}'."
            )

        dishes_in = data.get("dishes")
        if not isinstance(dishes_in, list):
            raise ValueError("Invalid import payload: 'dishes' must be a list.")

        if len(dishes_in) > MAX_TAUGHT_DISHES:
            raise ValueError(f"Import contains {len(dishes_in)} dishes, exceeding limit of {MAX_TAUGHT_DISHES}.")

        with self._lock:
            new_store: Dict[str, Dict[str, Any]] = {}
            for item in dishes_in:
                if not isinstance(item, dict):
                    continue
                d_id = item.get("id") or f"dish_{uuid.uuid4().hex[:12]}"
                name = sanitize_dish_name(item.get("name", "Imported Dish"))
                ex_count = int(item.get("example_count", 0))
                if ex_count > MAX_EXAMPLES_PER_DISH:
                    raise ValueError(f"Dish '{name}' has {ex_count} examples, exceeding limit of {MAX_EXAMPLES_PER_DISH}.")

                proto = item.get("prototype")
                if not proto or len(proto) != 768:
                    raise ValueError(f"Dish '{name}' lacks valid 768-dim prototype.")

                running_sum = item.get("running_sum")
                if not running_sum or len(running_sum) != 768:
                    # Initialize running sum from normalized prototype scaled by example_count
                    running_sum = (np.array(proto, dtype=np.float32) * max(1, ex_count)).tolist()

                dish_entry = {
                    "id": d_id,
                    "name": name,
                    "example_count": ex_count,
                    "created_at": item.get("created_at") or datetime.now(timezone.utc).isoformat(),
                    "updated_at": item.get("updated_at") or datetime.now(timezone.utc).isoformat(),
                    "checkpoint_sha256": active_checkpoint_sha256,
                    "running_sum": running_sum,
                    "prototype": proto,
                }
                if "estimated_calories" in item and item["estimated_calories"] is not None:
                    dish_entry["estimated_calories"] = int(item["estimated_calories"])
                    dish_entry["calories_label"] = item.get("calories_label", "your estimate")
                if "recipe" in item and isinstance(item["recipe"], dict):
                    dish_entry["recipe"] = item["recipe"]
                if "cuisine" in item and item["cuisine"]:
                    dish_entry["cuisine"] = str(item["cuisine"]).strip()
                if "description" in item and item["description"]:
                    dish_entry["description"] = str(item["description"]).strip()
                if "servings" in item and item["servings"]:
                    dish_entry["servings"] = int(item["servings"])

                new_store[d_id] = dish_entry

            self._dishes = new_store
            self.save()

            return {
                "success": True,
                "imported_count": len(new_store),
                "checkpoint_sha256": active_checkpoint_sha256,
            }

    def has_active_dishes(self, active_checkpoint_sha256: str) -> bool:
        """Returns True if there is at least one active taught dish matching checkpoint SHA-256."""
        if not active_checkpoint_sha256 or active_checkpoint_sha256 != EXPECTED_CHECKPOINT_SHA256:
            return False
        with self._lock:
            return any(
                d.get("checkpoint_sha256") == active_checkpoint_sha256 and d.get("prototype")
                for d in self._dishes.values()
            )

    def match_query(
        self,
        query_embedding: np.ndarray,
        base_top1_conf: float,
        active_checkpoint_sha256: str,
    ) -> Optional[Dict[str, Any]]:
        """
        Executes the authoritative few-shot matching rule in < 1ms:
        Match condition:
            s_T >= tau(k) AND (s_T - s_K) > delta

        Vectorized BLAS implementation:
        - Uses pre-stacked prototype matrix self._cached_prototypes (N, 768).
        - Zero disk I/O and zero Python loop allocation per request.
        - Strict Gating:
          - If active checkpoint SHA-256 differs from expected or params checkpoint hash, returns None.
          - If a taught dish's checkpoint_sha256 differs from active, it is excluded from cache.
        """
        if not active_checkpoint_sha256 or active_checkpoint_sha256 != EXPECTED_CHECKPOINT_SHA256:
            return None

        if self._params_ckpt_sha256 != active_checkpoint_sha256:
            return None

        with self._lock:
            if self._cached_prototypes is None or self._cached_active_sha != active_checkpoint_sha256:
                self._rebuild_cache_locked(active_checkpoint_sha256)
            if self._cached_prototypes is None or len(self._cached_prototypes) == 0:
                return None
            cached_protos = self._cached_prototypes
            cached_taus = self._cached_taus
            cached_meta = self._cached_dish_meta

        q = l2_norm(query_embedding.astype(np.float32)).flatten()

        # Known-class similarity s_K (vectorized over 101 classes)
        if self._known_prototypes is not None and len(self._known_prototypes) > 0:
            known_sims = np.dot(self._known_prototypes, q)
            s_k = float(np.max(known_sims))
            best_known_idx = int(np.argmax(known_sims))
            best_known_name = self._known_classes[best_known_idx] if self._known_classes else ""
        else:
            s_k = 0.0
            best_known_name = ""

        delta = float(self._fewshot_params.get("delta", 0.10))

        # Vectorized similarity against all active taught dishes (shape (N,))
        s_t_vec = np.dot(cached_protos, q)

        # AND margin rule: (s_T >= tau(k)) AND ((s_T - s_K) > delta)
        valid_mask = (s_t_vec >= cached_taus) & ((s_t_vec - s_k) > delta)
        if not np.any(valid_mask):
            return None

        # Pick candidate with highest taught similarity
        valid_indices = np.where(valid_mask)[0]
        best_sub_idx = int(np.argmax(s_t_vec[valid_indices]))
        best_idx = int(valid_indices[best_sub_idx])

        best_dish = cached_meta[best_idx]
        best_s_t = float(s_t_vec[best_idx])

        match_item = {
            "dish_id": best_dish["id"],
            "name": best_dish["name"],
            "similarity": round(best_s_t, 4),
            "tau": best_dish["tau"],
            "delta": delta,
            "nearest_known_similarity": round(s_k, 4),
            "nearest_known_class": best_known_name.replace("_", " ").title(),
            "margin": round(best_s_t - s_k, 4),
            "example_count": best_dish["example_count"],
            "has_recipe": bool(self._dishes.get(best_dish["id"], {}).get("recipe")),
        }
        if best_dish.get("estimated_calories") is not None:
            match_item["estimated_calories"] = best_dish["estimated_calories"]
            match_item["calories_label"] = best_dish.get("calories_label", "your estimate")
        return match_item


# Global singleton instance
dish_store = DishStore()
