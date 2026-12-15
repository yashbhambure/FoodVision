"""
backend/services/discovery_catalog_service.py
=============================================
Discovery Reference Catalog Service (Phase 4C).
Loads, validates, and indexes reference dishes from:
  - backend/data/discovery_catalog.json
  - backend/data/discovery_index.json
  - backend/data/discovery_asset_provenance.json

Responsibilities:
- Fast in-memory indexing by food_id / dish_id and row_index (0..159).
- Dynamic filtering by cuisine and category.
- Safe pagination with total_pages and count computation.
- Secure, path-traversal-proof URL resolution:
    /api/discovery/assets/images/{filename}
    /api/discovery/assets/thumbnails/{filename}
- Preserves scientific nutrition provenance and photographic attribution.
- Prevents leakage of host filesystem paths.
"""

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from backend.schemas.discovery import (
    AssetAttribution,
    DietaryFlags,
    DiscoveryCatalogItem,
    DiscoveryCatalogResponse,
    DiscoveryDishDetails,
    DiscoverySearchResponse,
    DiscoverySearchResultItem,
    DiscoverySuggestionsResponse,
    NutritionSummary,
    SearchSuggestionItem,
    ServingAssumptions,
)

logger = logging.getLogger("foodvision.discovery.catalog")

_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
CATALOG_PATH = _PROJECT_ROOT / "backend" / "data" / "discovery_catalog.json"
INDEX_PATH = _PROJECT_ROOT / "backend" / "data" / "discovery_index.json"
PROVENANCE_PATH = _PROJECT_ROOT / "backend" / "data" / "discovery_asset_provenance.json"
ASSETS_DIR = _PROJECT_ROOT / "backend" / "data" / "discovery_assets"


class DiscoveryCatalogError(Exception):
    """Base exception for discovery catalog errors."""
    pass


class DishNotFoundError(DiscoveryCatalogError):
    """Raised when a requested dish_id or row_index cannot be found."""
    pass


class DiscoveryCatalogService:
    """
    Singleton service managing reference catalog loading, validation, and retrieval.
    """

    def __init__(self):
        self._is_loaded = False
        self._catalog_meta: Dict[str, Any] = {}
        self._foods: List[Dict[str, Any]] = []
        self._by_id: Dict[str, Dict[str, Any]] = {}
        self._by_row: Dict[int, Dict[str, Any]] = {}
        self._provenance_by_id: Dict[str, Dict[str, Any]] = {}
        self._public_image_filenames: Dict[str, str] = {}  # filename -> food_id
        self._public_thumbnail_filenames: Dict[str, str] = {}  # filename -> food_id
        self._load_and_validate()

    def _load_and_validate(self) -> None:
        """Loads and cross-validates catalog, index, and provenance manifests."""
        logger.info("Initializing Discovery Catalog Service...")

        if not CATALOG_PATH.exists():
            raise DiscoveryCatalogError(f"Discovery catalog file missing: {CATALOG_PATH}")
        if not INDEX_PATH.exists():
            raise DiscoveryCatalogError(f"Discovery index file missing: {INDEX_PATH}")
        if not PROVENANCE_PATH.exists():
            raise DiscoveryCatalogError(f"Discovery provenance file missing: {PROVENANCE_PATH}")

        try:
            with open(CATALOG_PATH, "r", encoding="utf-8") as f:
                cat_doc = json.load(f)
            with open(INDEX_PATH, "r", encoding="utf-8") as f:
                idx_doc = json.load(f)
            with open(PROVENANCE_PATH, "r", encoding="utf-8") as f:
                prov_doc = json.load(f)
        except Exception as e:
            raise DiscoveryCatalogError(f"Failed to parse discovery JSON files: {e}") from e

        self._catalog_meta = {
            "schema_version": cat_doc.get("schema_version"),
            "catalog_version": cat_doc.get("catalog_version"),
            "total_foods": cat_doc.get("total_foods", 0),
        }

        # Index provenance by food_id
        for asset in prov_doc.get("assets", []):
            fid = asset.get("food_id")
            if fid:
                self._provenance_by_id[fid] = asset

        foods = cat_doc.get("foods", [])
        if len(foods) != 160:
            logger.warning("Expected 160 catalog items, found %d", len(foods))

        self._foods = foods
        self._by_id.clear()
        self._by_row.clear()
        self._public_image_filenames.clear()
        self._public_thumbnail_filenames.clear()

        for i, item in enumerate(foods):
            fid = item.get("food_id")
            if not fid:
                raise DiscoveryCatalogError(f"Catalog item at position {i} missing 'food_id'")

            # Primary ID keying
            self._by_id[fid.lower()] = item
            # Also allow lookup without 'dish_' prefix for convenience
            if fid.startswith("dish_"):
                self._by_id[fid[5:].lower()] = item

            # Row index keying
            row_idx = item.get("embedding_metadata", {}).get("embedding_row", i)
            self._by_row[row_idx] = item

            # Public Asset Eligibility & Indexing
            prov = self._provenance_by_id.get(fid)
            is_eligible = (
                prov is not None
                and prov.get("license_verified") is True
                and prov.get("review_status") == "verified"
                and prov.get("redistribution_allowed") is True
            )
            media = item.get("media", {})
            if is_eligible:
                master = media.get("master_image")
                if master:
                    fn = Path(master).name
                    self._public_image_filenames[fn] = fid
                thumb = media.get("thumbnail_image")
                if thumb:
                    fn = Path(thumb).name
                    self._public_thumbnail_filenames[fn] = fid

        self._is_loaded = True
        logger.info(
            "Discovery Catalog loaded successfully: %d dishes indexed, %d provenance records, %d public images, %d thumbnails.",
            len(self._foods),
            len(self._provenance_by_id),
            len(self._public_image_filenames),
            len(self._public_thumbnail_filenames),
        )

    @property
    def is_loaded(self) -> bool:
        return self._is_loaded

    @property
    def total_dishes(self) -> int:
        return len(self._foods)

    def _build_attribution(self, food_id: str) -> Optional[AssetAttribution]:
        """Constructs AssetAttribution schema from provenance manifest."""
        prov = self._provenance_by_id.get(food_id)
        if not prov:
            return None

        # Verify asset is reviewed and verified
        if not prov.get("license_verified") or prov.get("review_status") != "verified":
            logger.warning("Asset for food_id '%s' has unresolved license verification.", food_id)
            return None

        return AssetAttribution(
            photographer=prov.get("photographer"),
            license_name=prov.get("license_name", "Unknown"),
            license_version=prov.get("license_version"),
            license_url=prov.get("license_url") or None,
            source_name=prov.get("source_name", "Wikimedia Commons"),
            source_url=prov.get("source_url", ""),
            attribution_text=prov.get("attribution_text", ""),
            attribution_required=prov.get("attribution_required", True),
        )

    def is_public_asset_eligible(self, asset_type: str, filename: str) -> bool:
        """
        Validates whether a requested asset is eligible for public serving.
        Enforces:
        - Only 'images' (512x512 WebP) and 'thumbnails' (128x128 WebP) are publicly accessible.
        - The filename must belong to an active catalog dish.
        - The corresponding provenance record must be verified with redistribution permission.
        - Archival originals are strictly prohibited from public serving.
        """
        if asset_type == "images":
            return filename in self._public_image_filenames
        elif asset_type == "thumbnails":
            return filename in self._public_thumbnail_filenames
        return False

    def get_asset_provenance(self, food_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves raw provenance metadata record for a food_id."""
        return self._provenance_by_id.get(food_id)

    def get_food_id_for_asset(self, asset_type: str, filename: str) -> Optional[str]:
        """Resolves food_id for an eligible public asset filename."""
        if asset_type == "images":
            return self._public_image_filenames.get(filename)
        elif asset_type == "thumbnails":
            return self._public_thumbnail_filenames.get(filename)
        return None

    def _resolve_asset_url(self, rel_media_path: Optional[str], asset_type: str, food_id: str) -> str:
        """
        Converts internal relative media path to application-relative API endpoint URL.
        Verifies public eligibility before returning URL.
        Example:
          Input: 'backend/data/discovery_assets/images/dish_masala_dosa_001.webp'
          Output: '/api/discovery/assets/images/dish_masala_dosa_001.webp'
        """
        if not rel_media_path:
            return ""

        filename = Path(rel_media_path).name

        # Verify public serving eligibility
        if not self.is_public_asset_eligible(asset_type, filename):
            logger.warning(
                "Asset '%s/%s' for food_id '%s' is not eligible for public distribution.",
                asset_type,
                filename,
                food_id,
            )
            return ""

        # Verify physical file existence
        physical_file = ASSETS_DIR / asset_type / filename
        if not physical_file.exists():
            logger.warning("Referenced asset file does not exist on disk: %s", physical_file)
            return ""

        return f"/api/discovery/assets/{asset_type}/{filename}"

    def _to_catalog_item(self, item: Dict[str, Any]) -> DiscoveryCatalogItem:
        """Maps raw catalog dict to typed DiscoveryCatalogItem."""
        fid = item["food_id"]
        media = item.get("media", {})
        display_url = self._resolve_asset_url(media.get("master_image"), "images", fid)
        thumb_url = self._resolve_asset_url(media.get("thumbnail_image"), "thumbnails", fid)
        attribution = self._build_attribution(fid)

        serving_dict = item.get("serving_assumptions")
        serving = ServingAssumptions(**serving_dict) if serving_dict else None

        nut_dict = item.get("nutrition_summary")
        nutrition = NutritionSummary(**nut_dict) if nut_dict else None

        flags_dict = item.get("dietary_flags")
        dietary_flags = DietaryFlags(**flags_dict) if flags_dict else None

        return DiscoveryCatalogItem(
            dish_id=fid,
            food_id=fid,
            name=item.get("name", ""),
            aliases=item.get("aliases", []),
            description=item.get("description"),
            cuisine=item.get("cuisine", "international"),
            category=item.get("category", "main"),
            meal_type=item.get("meal_type"),
            ingredients=item.get("ingredients", []),
            dietary_flags=dietary_flags,
            culinary_tags=item.get("culinary_tags", []),
            serving_assumptions=serving,
            nutrition_summary=nutrition,
            nutrition_provenance=item.get("nutrition_provenance", "estimated_reference_match"),
            image_url=display_url,
            thumbnail_url=thumb_url,
            attribution=attribution,
        )

    def get_catalog_page(
        self,
        page: int = 1,
        page_size: int = 20,
        cuisine: Optional[str] = None,
        category: Optional[str] = None,
    ) -> DiscoveryCatalogResponse:
        """
        Retrieves paginated and filtered catalog records.
        """
        if page < 1:
            page = 1
        if page_size < 1:
            page_size = 20
        if page_size > 50:
            page_size = 50

        # Filter
        filtered = self._foods
        if cuisine:
            cuisine_norm = cuisine.strip().lower().replace(" ", "_").replace("-", "_")
            filtered = [
                f for f in filtered
                if f.get("cuisine", "").lower().replace(" ", "_").replace("-", "_") == cuisine_norm
            ]
        if category:
            cat_norm = category.strip().lower().replace(" ", "_").replace("-", "_")
            filtered = [
                f for f in filtered
                if f.get("category", "").lower().replace(" ", "_").replace("-", "_") == cat_norm
            ]

        total = len(filtered)
        total_pages = max(1, (total + page_size - 1) // page_size) if total > 0 else 1

        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        page_items = filtered[start_idx:end_idx]

        items = [self._to_catalog_item(item) for item in page_items]

        return DiscoveryCatalogResponse(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_dish_by_id(self, dish_id: str) -> DiscoveryDishDetails:
        """
        Looks up complete dish metadata by dish_id or food_id.
        Raises DishNotFoundError if unknown.
        """
        clean_id = dish_id.strip().lower()
        item = self._by_id.get(clean_id)
        if not item:
            raise DishNotFoundError(f"Dish identifier '{dish_id}' was not found in the reference catalog.")

        fid = item["food_id"]
        media = item.get("media", {})
        display_url = self._resolve_asset_url(media.get("master_image"), "images", fid)
        thumb_url = self._resolve_asset_url(media.get("thumbnail_image"), "thumbnails", fid)
        attribution = self._build_attribution(fid)

        serving_dict = item.get("serving_assumptions")
        serving = ServingAssumptions(**serving_dict) if serving_dict else None

        nut_dict = item.get("nutrition_summary")
        nutrition = NutritionSummary(**nut_dict) if nut_dict else None

        flags_dict = item.get("dietary_flags")
        dietary_flags = DietaryFlags(**flags_dict) if flags_dict else None

        row_idx = item.get("embedding_metadata", {}).get("embedding_row")

        return DiscoveryDishDetails(
            dish_id=fid,
            food_id=fid,
            name=item.get("name", ""),
            aliases=item.get("aliases", []),
            description=item.get("description"),
            cuisine=item.get("cuisine", "international"),
            category=item.get("category", "main"),
            meal_type=item.get("meal_type"),
            ingredients=item.get("ingredients", []),
            dietary_flags=dietary_flags,
            culinary_tags=item.get("culinary_tags", []),
            serving_assumptions=serving,
            nutrition_summary=nutrition,
            nutrition_provenance=item.get("nutrition_provenance", "estimated_reference_match"),
            image_url=display_url,
            thumbnail_url=thumb_url,
            attribution=attribution,
            embedding_row=row_idx,
        )

    def _to_search_item(
        self,
        item: Dict[str, Any],
        relevance_score: Optional[float] = None,
        match_reasons: Optional[List[str]] = None,
    ) -> DiscoverySearchResultItem:
        """Maps raw catalog dict to typed DiscoverySearchResultItem with search metadata."""
        base_item = self._to_catalog_item(item)
        return DiscoverySearchResultItem(
            dish_id=base_item.dish_id,
            food_id=base_item.food_id,
            name=base_item.name,
            aliases=base_item.aliases,
            description=base_item.description,
            cuisine=base_item.cuisine,
            category=base_item.category,
            meal_type=base_item.meal_type,
            ingredients=base_item.ingredients,
            dietary_flags=base_item.dietary_flags,
            culinary_tags=base_item.culinary_tags,
            serving_assumptions=base_item.serving_assumptions,
            nutrition_summary=base_item.nutrition_summary,
            nutrition_provenance=base_item.nutrition_provenance,
            image_url=base_item.image_url,
            thumbnail_url=base_item.thumbnail_url,
            attribution=base_item.attribution,
            relevance_score=relevance_score,
            match_reasons=match_reasons or [],
        )

    def _compute_relevance(self, item: Dict[str, Any], query: str) -> Tuple[float, List[str]]:
        """
        Deterministic, multi-tier relevance scoring for keyword search.
        Evaluates exact name, prefix, aliases, ingredients, cuisine, category, and tags.
        """
        q = query.strip().lower()
        if not q:
            return 1.0, []

        tokens = [t for t in q.split() if t]
        score = 0.0
        reasons: List[str] = []

        name = item.get("name", "").lower()
        aliases = [a.lower() for a in item.get("aliases", [])]
        ingredients = [i.lower() for i in item.get("ingredients", [])]
        cuisine = item.get("cuisine", "").lower().replace("_", " ")
        category = item.get("category", "").lower().replace("_", " ")
        meal_type = (item.get("meal_type") or "").lower()
        tags = [t.lower() for t in item.get("culinary_tags", [])]
        desc = (item.get("description") or "").lower()

        # Tier 1: Exact Dish Name Match
        if name == q:
            score += 100.0
            reasons.append("Exact dish name match")
        elif name.startswith(q):
            score += 60.0
            reasons.append("Dish name prefix match")
        elif q in name:
            score += 45.0
            reasons.append("Dish name partial match")
        else:
            token_matches = sum(1 for t in tokens if t in name)
            if token_matches > 0:
                score += 25.0 * (token_matches / len(tokens))
                reasons.append(f"Name matched {token_matches}/{len(tokens)} query words")

        # Tier 2: Alias Match
        for alias in aliases:
            if alias == q:
                score += 40.0
                reasons.append(f"Exact alias match: '{alias}'")
                break
            elif q in alias:
                score += 20.0
                reasons.append(f"Partial alias match: '{alias}'")
                break

        # Tier 3: Ingredient Match
        matched_ings = []
        for ing in ingredients:
            if ing == q:
                score += 30.0
                matched_ings.append(ing)
            elif q in ing:
                score += 15.0
                matched_ings.append(ing)
            else:
                for t in tokens:
                    if len(t) >= 3 and t in ing:
                        score += 8.0
                        matched_ings.append(ing)
                        break
        if matched_ings:
            unique_ings = list(dict.fromkeys(matched_ings))[:3]
            reasons.append(f"Ingredient match: {', '.join(unique_ings)}")

        # Tier 4: Cuisine / Category / Meal Type
        if q in cuisine or q.replace(" ", "_") in item.get("cuisine", "").lower():
            score += 15.0
            reasons.append(f"Cuisine match: {item.get('cuisine')}")
        if q in category or q.replace(" ", "_") in item.get("category", "").lower():
            score += 15.0
            reasons.append(f"Category match: {item.get('category')}")
        if q in meal_type:
            score += 10.0
            reasons.append(f"Meal type match: {meal_type}")

        # Tier 5: Tags and Description
        for tag in tags:
            if q in tag:
                score += 10.0
                reasons.append(f"Tag match: '{tag}'")
                break
        if q in desc:
            score += 5.0
            reasons.append("Description match")

        return round(score, 2), reasons

    def search_catalog(
        self,
        q: Optional[str] = None,
        cuisine: Optional[str] = None,
        category: Optional[str] = None,
        meal_type: Optional[str] = None,
        is_vegetarian: Optional[bool] = None,
        is_vegan: Optional[bool] = None,
        is_gluten_free: Optional[bool] = None,
        is_dairy_free: Optional[bool] = None,
        is_nut_free: Optional[bool] = None,
        include_ingredients: Optional[List[str]] = None,
        exclude_ingredients: Optional[List[str]] = None,
        min_calories: Optional[float] = None,
        max_calories: Optional[float] = None,
        min_protein: Optional[float] = None,
        max_protein: Optional[float] = None,
        min_carbs: Optional[float] = None,
        max_carbs: Optional[float] = None,
        min_fat: Optional[float] = None,
        max_fat: Optional[float] = None,
        tag: Optional[str] = None,
        sort_by: str = "relevance",
        page: int = 1,
        page_size: int = 20,
    ) -> DiscoverySearchResponse:
        """
        Executes full-catalog search with deterministic relevance ranking and multi-dimensional filtering.
        Searches all 160 reference catalog dishes in-memory.
        """
        if page < 1:
            page = 1
        if page_size < 1:
            page_size = 20
        if page_size > 50:
            page_size = 50

        has_query = bool(q and q.strip())
        clean_q = q.strip() if has_query else ""

        # Track applied filters for response transparency
        applied_filters: Dict[str, Any] = {}
        if clean_q:
            applied_filters["query"] = clean_q
        if cuisine:
            applied_filters["cuisine"] = cuisine
        if category:
            applied_filters["category"] = category
        if meal_type:
            applied_filters["meal_type"] = meal_type
        if is_vegetarian is not None:
            applied_filters["is_vegetarian"] = is_vegetarian
        if is_vegan is not None:
            applied_filters["is_vegan"] = is_vegan
        if is_gluten_free is not None:
            applied_filters["is_gluten_free"] = is_gluten_free
        if is_dairy_free is not None:
            applied_filters["is_dairy_free"] = is_dairy_free
        if is_nut_free is not None:
            applied_filters["is_nut_free"] = is_nut_free
        if include_ingredients:
            applied_filters["include_ingredients"] = include_ingredients
        if exclude_ingredients:
            applied_filters["exclude_ingredients"] = exclude_ingredients
        if min_calories is not None:
            applied_filters["min_calories"] = min_calories
        if max_calories is not None:
            applied_filters["max_calories"] = max_calories
        if min_protein is not None:
            applied_filters["min_protein"] = min_protein
        if max_protein is not None:
            applied_filters["max_protein"] = max_protein
        if min_carbs is not None:
            applied_filters["min_carbs"] = min_carbs
        if max_carbs is not None:
            applied_filters["max_carbs"] = max_carbs
        if min_fat is not None:
            applied_filters["min_fat"] = min_fat
        if max_fat is not None:
            applied_filters["max_fat"] = max_fat
        if tag:
            applied_filters["tag"] = tag

        scored_candidates: List[Tuple[Dict[str, Any], float, List[str]]] = []

        norm_include = [i.strip().lower() for i in (include_ingredients or []) if i.strip()]
        norm_exclude = [e.strip().lower() for e in (exclude_ingredients or []) if e.strip()]

        for item in self._foods:
            # 1. Keyword search relevance
            if has_query:
                score, reasons = self._compute_relevance(item, clean_q)
                if score <= 0.0:
                    continue
            else:
                score, reasons = 1.0, []

            # 2. Cuisine filter
            if cuisine:
                c_norm = cuisine.strip().lower().replace(" ", "_").replace("-", "_")
                item_c = item.get("cuisine", "").lower().replace(" ", "_").replace("-", "_")
                if item_c != c_norm:
                    continue

            # 3. Category filter
            if category:
                cat_norm = category.strip().lower().replace(" ", "_").replace("-", "_")
                item_cat = item.get("category", "").lower().replace(" ", "_").replace("-", "_")
                if item_cat != cat_norm:
                    continue

            # 4. Meal type filter
            if meal_type:
                mt_clean = meal_type.strip().lower()
                item_mt = (item.get("meal_type") or "").lower()
                if item_mt != mt_clean:
                    continue

            # 5. Dietary flags filters
            flags = item.get("dietary_flags") or {}
            if is_vegetarian is not None and flags.get("is_vegetarian") is not is_vegetarian:
                continue
            if is_vegan is not None and flags.get("is_vegan") is not is_vegan:
                continue
            if is_gluten_free is not None and flags.get("is_gluten_free") is not is_gluten_free:
                continue
            if is_dairy_free is not None and flags.get("is_dairy_free") is not is_dairy_free:
                continue
            if is_nut_free is not None and flags.get("is_nut_free") is not is_nut_free:
                continue

            # 6. Ingredient include / exclude filters
            item_ings = [ing.lower() for ing in item.get("ingredients", [])]
            item_name = item.get("name", "").lower()

            if norm_include:
                # Every requested included ingredient must match at least one listed ingredient
                all_included_matched = True
                for req_ing in norm_include:
                    if not any(req_ing in dish_ing for dish_ing in item_ings):
                        all_included_matched = False
                        break
                if not all_included_matched:
                    continue

            if norm_exclude:
                # If any excluded ingredient appears in listed ingredients or name, exclude dish
                any_excluded_found = False
                for ex_ing in norm_exclude:
                    if any(ex_ing in dish_ing for dish_ing in item_ings) or ex_ing in item_name:
                        any_excluded_found = True
                        break
                if any_excluded_found:
                    continue

            # 7. Nutrition range filters
            nut = item.get("nutrition_summary") or {}
            cal = nut.get("calories_kcal")
            prot = nut.get("protein_g")
            carbs = nut.get("carbohydrates_g")
            fat = nut.get("fat_g")

            if min_calories is not None:
                if cal is None or cal < min_calories:
                    continue
            if max_calories is not None:
                if cal is None or cal > max_calories:
                    continue
            if min_protein is not None:
                if prot is None or prot < min_protein:
                    continue
            if max_protein is not None:
                if prot is None or prot > max_protein:
                    continue
            if min_carbs is not None:
                if carbs is None or carbs < min_carbs:
                    continue
            if max_carbs is not None:
                if carbs is None or carbs > max_carbs:
                    continue
            if min_fat is not None:
                if fat is None or fat < min_fat:
                    continue
            if max_fat is not None:
                if fat is None or fat > max_fat:
                    continue

            # 8. Culinary tag filter
            if tag:
                t_clean = tag.strip().lower()
                dish_tags = [t.lower() for t in item.get("culinary_tags", [])]
                if t_clean not in dish_tags:
                    continue

            scored_candidates.append((item, score, reasons))

        # Deterministic Sorting
        sort_mode = sort_by.strip().lower() if sort_by else "relevance"
        if sort_mode == "name_asc":
            scored_candidates.sort(key=lambda x: (x[0].get("name", "").lower(), x[0].get("food_id", "")))
        elif sort_mode == "name_desc":
            scored_candidates.sort(key=lambda x: (x[0].get("name", "").lower(), x[0].get("food_id", "")), reverse=True)
        elif sort_mode == "calories_asc":
            scored_candidates.sort(
                key=lambda x: (
                    (x[0].get("nutrition_summary") or {}).get("calories_kcal") is None,
                    (x[0].get("nutrition_summary") or {}).get("calories_kcal") or 0.0,
                    x[0].get("name", "").lower(),
                )
            )
        elif sort_mode == "calories_desc":
            scored_candidates.sort(
                key=lambda x: (
                    (x[0].get("nutrition_summary") or {}).get("calories_kcal") is None,
                    -((x[0].get("nutrition_summary") or {}).get("calories_kcal") or 0.0),
                    x[0].get("name", "").lower(),
                )
            )
        elif sort_mode == "protein_desc":
            scored_candidates.sort(
                key=lambda x: (
                    (x[0].get("nutrition_summary") or {}).get("protein_g") is None,
                    -((x[0].get("nutrition_summary") or {}).get("protein_g") or 0.0),
                    x[0].get("name", "").lower(),
                )
            )
        else:
            # Default: 'relevance' (highest score first, then name, then food_id)
            scored_candidates.sort(
                key=lambda x: (-x[1], x[0].get("name", "").lower(), x[0].get("food_id", ""))
            )

        total = len(scored_candidates)
        total_pages = max(1, (total + page_size - 1) // page_size) if total > 0 else 1

        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        page_items = scored_candidates[start_idx:end_idx]

        items = [
            self._to_search_item(
                item=cand[0],
                relevance_score=cand[1] if has_query else None,
                match_reasons=cand[2] if has_query else [],
            )
            for cand in page_items
        ]

        return DiscoverySearchResponse(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
            query=clean_q if has_query else None,
            applied_filters=applied_filters,
            sort_applied=sort_mode,
        )

    def get_search_suggestions(self, prefix: str, limit: int = 10) -> DiscoverySuggestionsResponse:
        """
        Generates fast autocomplete suggestions based on genuine catalog dishes and ingredients.
        """
        clean_prefix = prefix.strip().lower()
        if not clean_prefix:
            return DiscoverySuggestionsResponse(query=prefix, suggestions=[])

        suggestions: List[SearchSuggestionItem] = []
        seen_texts = set()

        # 1. Match dish names
        for item in self._foods:
            name = item.get("name", "")
            if clean_prefix in name.lower():
                key = name.lower()
                if key not in seen_texts:
                    seen_texts.add(key)
                    suggestions.append(
                        SearchSuggestionItem(
                            text=name,
                            suggestion_type="dish",
                            matched_field="name",
                        )
                    )
            if len(suggestions) >= limit:
                break

        # 2. Match ingredients if room remains
        if len(suggestions) < limit:
            for item in self._foods:
                for ing in item.get("ingredients", []):
                    if clean_prefix in ing.lower():
                        key = ing.lower()
                        if key not in seen_texts:
                            seen_texts.add(key)
                            suggestions.append(
                                SearchSuggestionItem(
                                    text=ing,
                                    suggestion_type="ingredient",
                                    matched_field="ingredients",
                                )
                            )
                        if len(suggestions) >= limit:
                            break
                if len(suggestions) >= limit:
                    break

        return DiscoverySuggestionsResponse(query=prefix, suggestions=suggestions[:limit])

    def get_dish_by_row(self, row_index: int) -> Dict[str, Any]:
        """Looks up raw catalog dish entry by its embedding matrix row index (0..159)."""
        if row_index not in self._by_row:
            raise DishNotFoundError(f"Embedding row index {row_index} out of catalog range [0..{len(self._foods)-1}].")
        return self._by_row[row_index]


# Global service singleton
discovery_catalog_service = DiscoveryCatalogService()


def get_discovery_catalog_service() -> DiscoveryCatalogService:
    """FastAPI dependency provider."""
    return discovery_catalog_service

