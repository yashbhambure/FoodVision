"""
backend/services/recipe_ai_service.py
=====================================
AI-Assisted and Rule-Based Recipe Generation Service for FoodVision AI Version 3.0.

Provides automatic recipe draft generation for custom dishes:
1. Online VLM/LLM generation via Google Gemini API if credentials are configured.
2. Robust, zero-network culinary heuristic engine fallback for completely offline or uncredentialed environments.
3. Automatically calculates estimated nutritional profiles via recipe_nutrition_service.
4. Strictly attaches AI-generated provenance tags (is_ai_generated=True, source_type="ai_suggested")
   and clear non-certified disclaimers.
"""

from datetime import datetime, timezone
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional
import urllib.error
import urllib.request
import uuid

try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    pass

from fastapi import HTTPException, status

from backend.schemas.custom_recipe import (
    CustomDishRecipe,
    RecipeIngredient,
    RecipeProvenance,
    RecipeStep,
    SUPPORTED_RECIPE_UNITS,
)
from backend.services.recipe_nutrition_service import calculate_recipe_nutrition

logger = logging.getLogger("foodvision.recipe_ai_service")

# Common culinary dish templates for offline heuristic synthesis
HEURISTIC_DISH_PATTERNS: Dict[str, Dict[str, Any]] = {
    "curry": {
        "cuisine": "Indian / South Asian",
        "category": "Main Course",
        "prep_time_minutes": 15,
        "cook_time_minutes": 30,
        "dietary_flags": ["dairy-free", "gluten-free"],
        "cooking_tips": [
            "Bloom spices gently in oil before adding aromatics for maximum flavor.",
            "Simmer on low heat with the lid closed to let spices permeate."
        ],
        "default_ingredients": [
            {"name": "Onion", "quantity": 1.0, "unit": "piece", "preparation_notes": "finely chopped"},
            {"name": "Garlic", "quantity": 3.0, "unit": "piece", "preparation_notes": "minced cloves"},
            {"name": "Ginger", "quantity": 1.0, "unit": "tablespoon", "preparation_notes": "grated"},
            {"name": "Tomato", "quantity": 2.0, "unit": "piece", "preparation_notes": "pureed or chopped"},
            {"name": "Olive Oil", "quantity": 2.0, "unit": "tablespoon", "preparation_notes": "or ghee"},
            {"name": "Turmeric Powder", "quantity": 0.5, "unit": "teaspoon", "preparation_notes": None},
            {"name": "Garam Masala", "quantity": 1.0, "unit": "teaspoon", "preparation_notes": None},
            {"name": "Salt", "quantity": 1.0, "unit": "teaspoon", "preparation_notes": "to taste"},
            {"name": "Water", "quantity": 200.0, "unit": "ml", "preparation_notes": "warm"}
        ],
        "steps": [
            {"title": "Mise en place", "stage": "prep", "duration": 15, "instructions": "Chop onions, mince garlic and ginger, and measure ground spices."},
            {"title": "Aromatics Sauté", "stage": "cooking", "duration": 8, "temperature": "Medium-High", "instructions": "Heat oil in a pan. Sauté chopped onions until golden brown, then stir in ginger and garlic paste."},
            {"title": "Spice Blooming & Gravy", "stage": "cooking", "duration": 10, "temperature": "Medium", "instructions": "Add ground spices and tomato puree. Cook until oil starts separating from the masala gravy."},
            {"title": "Simmer to Perfection", "stage": "cooking", "duration": 12, "temperature": "Low", "instructions": "Add the main protein/vegetable and warm water. Cover and simmer until tender and aromatic."}
        ]
    },
    "pasta": {
        "cuisine": "Italian",
        "category": "Main Course",
        "prep_time_minutes": 10,
        "cook_time_minutes": 15,
        "dietary_flags": ["vegetarian"],
        "cooking_tips": [
            "Salt pasta water generously until it tastes like the sea.",
            "Reserve a quarter cup of pasta water to emulsify your sauce."
        ],
        "default_ingredients": [
            {"name": "Pasta", "quantity": 200.0, "unit": "g", "preparation_notes": "penne, spaghetti, or rigatoni"},
            {"name": "Olive Oil", "quantity": 2.0, "unit": "tablespoon", "preparation_notes": "extra virgin"},
            {"name": "Garlic", "quantity": 3.0, "unit": "piece", "preparation_notes": "thinly sliced cloves"},
            {"name": "Tomato", "quantity": 2.0, "unit": "cup", "preparation_notes": "crushed or marinara"},
            {"name": "Parmesan Cheese", "quantity": 30.0, "unit": "g", "preparation_notes": "freshly grated"},
            {"name": "Basil", "quantity": 1.0, "unit": "tablespoon", "preparation_notes": "torn fresh leaves"},
            {"name": "Black Pepper", "quantity": 1.0, "unit": "pinch", "preparation_notes": "freshly cracked"},
            {"name": "Salt", "quantity": 1.0, "unit": "teaspoon", "preparation_notes": "for boiling water"}
        ],
        "steps": [
            {"title": "Boil Pasta", "stage": "cooking", "duration": 10, "temperature": "High (Boiling)", "instructions": "Bring a large pot of salted water to a rolling boil. Add pasta and cook until al dente."},
            {"title": "Infuse Oil & Aromatics", "stage": "cooking", "duration": 4, "temperature": "Medium-Low", "instructions": "In a wide skillet, heat extra virgin olive oil and gently sauté sliced garlic until fragrant and lightly golden."},
            {"title": "Sauce Simmer", "stage": "cooking", "duration": 6, "temperature": "Medium", "instructions": "Add crushed tomatoes and black pepper. Simmer gently while pasta finishes cooking."},
            {"title": "Toss & Emulsify", "stage": "cooking", "duration": 2, "temperature": "Medium", "instructions": "Transfer pasta directly into sauce with a splash of pasta water. Toss vigorously with grated parmesan and fresh basil."}
        ]
    },
    "salad": {
        "cuisine": "Mediterranean",
        "category": "Salad / Appetizer",
        "prep_time_minutes": 15,
        "cook_time_minutes": 0,
        "dietary_flags": ["gluten-free", "vegetarian", "raw"],
        "cooking_tips": [
            "Dry greens thoroughly so the dressing clings rather than waters down.",
            "Dress the salad immediately before serving to maintain crispness."
        ],
        "default_ingredients": [
            {"name": "Lettuce", "quantity": 150.0, "unit": "g", "preparation_notes": "washed and chopped crisp greens"},
            {"name": "Tomato", "quantity": 1.0, "unit": "cup", "preparation_notes": "cherry tomatoes halved"},
            {"name": "Cucumber", "quantity": 1.0, "unit": "piece", "preparation_notes": "diced"},
            {"name": "Olive Oil", "quantity": 2.0, "unit": "tablespoon", "preparation_notes": "extra virgin dressing"},
            {"name": "Lemon Juice", "quantity": 1.0, "unit": "tablespoon", "preparation_notes": "freshly squeezed"},
            {"name": "Salt", "quantity": 0.5, "unit": "teaspoon", "preparation_notes": "fine sea salt"},
            {"name": "Black Pepper", "quantity": 1.0, "unit": "pinch", "preparation_notes": "coarsely ground"}
        ],
        "steps": [
            {"title": "Wash and Crisp Greens", "stage": "prep", "duration": 7, "instructions": "Thoroughly rinse salad greens in cold water and spin dry."},
            {"title": "Prepare Produce", "stage": "prep", "duration": 5, "instructions": "Dice cucumbers, halve cherry tomatoes, and place in a large serving bowl with greens."},
            {"title": "Vinaigrette Whisk", "stage": "prep", "duration": 3, "instructions": "Whisk extra virgin olive oil, fresh lemon juice, sea salt, and black pepper until emulsified."},
            {"title": "Dress and Serve", "stage": "prep", "duration": 1, "instructions": "Drizzle vinaigrette over crisp vegetables, toss gently, and serve immediately."}
        ]
    },
    "soup": {
        "cuisine": "Continental",
        "category": "Soup",
        "prep_time_minutes": 12,
        "cook_time_minutes": 25,
        "dietary_flags": ["comfort food", "hydrating"],
        "cooking_tips": [
            "Build flavor slowly by sweating mirepoix (onion, carrot, celery) before adding liquid.",
            "Season in layers as the broth reduces."
        ],
        "default_ingredients": [
            {"name": "Onion", "quantity": 1.0, "unit": "piece", "preparation_notes": "diced"},
            {"name": "Carrot", "quantity": 1.0, "unit": "piece", "preparation_notes": "diced"},
            {"name": "Garlic", "quantity": 2.0, "unit": "piece", "preparation_notes": "minced"},
            {"name": "Olive Oil", "quantity": 1.0, "unit": "tablespoon", "preparation_notes": None},
            {"name": "Vegetable Broth", "quantity": 500.0, "unit": "ml", "preparation_notes": "low sodium"},
            {"name": "Salt", "quantity": 1.0, "unit": "teaspoon", "preparation_notes": "to taste"},
            {"name": "Black Pepper", "quantity": 1.0, "unit": "pinch", "preparation_notes": "freshly ground"}
        ],
        "steps": [
            {"title": "Sweat Aromatics", "stage": "cooking", "duration": 7, "temperature": "Medium", "instructions": "Warm olive oil in a deep pot. Sauté diced onion and carrot until softened."},
            {"title": "Add Garlic & Seasoning", "stage": "cooking", "duration": 2, "temperature": "Medium", "instructions": "Stir in minced garlic, pinch of black pepper, and salt until aromatic."},
            {"title": "Broth Simmer", "stage": "cooking", "duration": 18, "temperature": "Low-Medium", "instructions": "Pour in broth. Bring to a gentle boil, then reduce heat, cover, and simmer."}
        ]
    },
    "rice": {
        "cuisine": "Asian / International",
        "category": "Main Course",
        "prep_time_minutes": 10,
        "cook_time_minutes": 20,
        "dietary_flags": ["gluten-free"],
        "cooking_tips": [
            "Rinse rice until water runs clear to prevent stickiness.",
            "Let rested cooked rice sit covered for 10 minutes before fluffing with a fork."
        ],
        "default_ingredients": [
            {"name": "Basmati Rice", "quantity": 200.0, "unit": "g", "preparation_notes": "rinsed thoroughly"},
            {"name": "Water", "quantity": 400.0, "unit": "ml", "preparation_notes": "for cooking"},
            {"name": "Olive Oil", "quantity": 1.0, "unit": "tablespoon", "preparation_notes": "or butter"},
            {"name": "Salt", "quantity": 0.5, "unit": "teaspoon", "preparation_notes": "fine salt"}
        ],
        "steps": [
            {"title": "Rinse Grain", "stage": "prep", "duration": 5, "instructions": "Wash rice in cold water until runoff is mostly clear, then drain."},
            {"title": "Bring to Boil", "stage": "cooking", "duration": 5, "temperature": "High", "instructions": "Combine rice, measured water, oil, and salt in a saucepan over high heat."},
            {"title": "Covered Steam", "stage": "cooking", "duration": 15, "temperature": "Low", "instructions": "Cover with a tight-fitting lid, lower flame, and cook undisturbed for 15 minutes. Rest 5 minutes then fluff."}
        ]
    }
}


def _match_heuristic_category(dish_name: str) -> str:
    """Classify dish name into closest heuristic archetype."""
    lower = dish_name.lower()
    if any(k in lower for k in ["curry", "masala", "paneer", "tikka", "korma", "dal", "daal", "sambar"]):
        return "curry"
    if any(k in lower for k in ["pasta", "spaghetti", "penne", "noodle", "ramen", "fettuccine", "lasagna"]):
        return "pasta"
    if any(k in lower for k in ["salad", "slaw", "greens", "bowl", "caesar"]):
        return "salad"
    if any(k in lower for k in ["soup", "stew", "chowder", "bisque", "broth"]):
        return "soup"
    if any(k in lower for k in ["rice", "biryani", "pulao", "fried rice", "risotto", "pilaf"]):
        return "rice"
    return "curry"  # default versatile warm cooked dish template


# Supported Gemini models in preferred priority order
GEMINI_MODEL_CASCADE = [
    "gemini-2.5-flash",
    "gemini-flash-latest",
    "gemini-2.5-flash-lite",
    "gemini-1.5-flash",
]


def _mask_secret(val: Optional[str]) -> str:
    if not val:
        return "None"
    if len(val) <= 8:
        return "***"
    return f"{val[:4]}...{val[-4:]}"


def _call_gemini_recipe_api(
    dish_name: str,
    cuisine: Optional[str],
    description: Optional[str],
    servings: int,
    key_ingredients: Optional[List[str]],
    dietary_preferences: Optional[List[str]],
    api_key: str,
    requested_model: Optional[str] = None
) -> tuple[Dict[str, Any], str]:
    """
    Query Google Gemini API for structured JSON recipe suggestion.
    Tries requested model or cascades through supported models.
    Returns (recipe_dict, active_model_name).
    Raises explicit HTTPException for 401, 403, 404, 429, 502, 504 per Stage H API alignment.
    """
    if not api_key or not api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI Recipe Provider 'gemini' is not configured. Set RECIPE_AI_API_KEY in backend environment, set RECIPE_AI_PROVIDER=heuristics, or use Manual Recipe Entry."
        )

    units_list_str = ", ".join(SUPPORTED_RECIPE_UNITS)
    ingredients_hint = f", containing key ingredients: {', '.join(key_ingredients)}" if key_ingredients else ""
    cuisine_hint = f" ({cuisine} style)" if cuisine else ""
    desc_hint = f" User Context: {description}" if description else ""
    diet_hint = f" Dietary Preferences: {', '.join(dietary_preferences)}" if dietary_preferences else ""

    prompt = f"""You are a professional culinary recipe assistant.
Generate a practical, well-structured, authentic recipe for the dish: "{dish_name}"{cuisine_hint}{ingredients_hint}.{desc_hint}{diet_hint}
Servings: {servings}.

Return:
- Dish name.
- Short description (1-2 sentences).
- Cuisine, if reasonably known.
- Category (Main Course, Appetizer, Side Dish, Soup, Salad, Dessert, Breakfast, or Snack).
- Serving size ({servings}).
- Preparation time in minutes.
- Cooking time in minutes.
- 6 to 12 essential ingredients with realistic quantities and measurement units.
- 4 to 8 clear, sequential preparation and cooking steps.
- 2 to 3 practical cooking tips.

Keep instructions concise, clear, and logical.
If the dish has multiple regional or traditional variations, select a reasonable common version and clearly identify it in the description.
Do not claim that a generated recipe is the only authentic or universally accepted version.
Do not invent external sources or citations.
Do not fabricate exact nutrition values.
If the dish name is ambiguous, make a reasonable interpretation and identify the assumed version in the description.

Return ONLY a valid JSON object matching the exact structure below, without Markdown fences (no ```json):
{{
  "dish_name": "{dish_name}",
  "description": "Short culinary summary and variation context",
  "cuisine": "Cuisine Name",
  "category": "Main Course",
  "servings": {servings},
  "prep_time_minutes": 15,
  "cook_time_minutes": 25,
  "dietary_flags": ["vegetarian"],
  "cooking_tips": ["Tip 1", "Tip 2"],
  "ingredients": [
    {{
      "name": "Ingredient Name",
      "quantity": 100.0,
      "unit": "one of: {units_list_str}",
      "preparation_notes": "finely chopped / optional"
    }}
  ],
  "steps": [
    {{
      "step_number": 1,
      "stage": "preparation",
      "title": "Mise en place",
      "duration_minutes": 10,
      "cooking_temperature": null,
      "instructions": "Gather and measure ingredients.",
      "notes": null
    }},
    {{
      "step_number": 2,
      "stage": "cooking",
      "title": "Sauté Aromatics",
      "duration_minutes": 5,
      "cooking_temperature": "Medium",
      "instructions": "Heat oil in skillet and sauté until fragrant.",
      "notes": null
    }}
  ]
}}
IMPORTANT: Each ingredient unit MUST strictly be one of: {units_list_str}.
Keep quantities appropriate for {servings} servings.
"""

    payload = {
        "contents": [
            {
                "parts": [{"text": prompt}]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 8192,
            "responseMimeType": "application/json"
        }
    }

    # Build model candidate list
    candidate_models: List[str] = []
    if requested_model and requested_model.strip():
        candidate_models.append(requested_model.strip())
    for m in GEMINI_MODEL_CASCADE:
        if m not in candidate_models:
            candidate_models.append(m)

    payload_bytes = json.dumps(payload).encode("utf-8")
    last_error: Optional[Exception] = None

    for model_name in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key.strip()}"
        req = urllib.request.Request(
            url,
            data=payload_bytes,
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        try:
            with urllib.request.urlopen(req, timeout=25.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                candidates = data.get("candidates", [])
                if not candidates:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="AI provider returned an empty candidates list."
                    )
                content_part = candidates[0].get("content", {}).get("parts", [])[0]
                raw_text = content_part.get("text", "").strip()

                # Clean markdown code blocks if returned
                if raw_text.startswith("```"):
                    raw_text = re.sub(r"^```(?:json)?\s*", "", raw_text)
                    raw_text = re.sub(r"\s*```$", "", raw_text)

                try:
                    parsed = json.loads(raw_text)
                except Exception as json_err:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail=f"AI provider returned malformed JSON: {json_err}"
                    )

                if isinstance(parsed, dict) and "ingredients" in parsed:
                    logger.info(f"Successfully generated recipe using Gemini model: {model_name}")
                    return parsed, model_name
                else:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="AI provider response missing required ingredients structure."
                    )
        except urllib.error.HTTPError as http_err:
            if http_err.code == 404:
                # Model not found on this API endpoint; cascade to next candidate model
                logger.warning(f"Gemini model {model_name} returned 404. Cascading to next candidate.")
                last_error = http_err
                continue
            elif http_err.code in (401,):
                logger.error(f"Gemini API authentication failed (HTTP 401) with key {_mask_secret(api_key)}.")
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="AI provider authentication failed. Check your API key."
                )
            elif http_err.code in (403,):
                logger.error(f"Gemini API access forbidden (HTTP 403).")
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="AI provider access forbidden. Check permissions."
                )
            elif http_err.code == 429:
                logger.warning("Gemini API rate limit exceeded (HTTP 429).")
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="AI provider rate limit reached. Please retry in a few moments."
                )
            else:
                logger.warning(f"Gemini API HTTP {http_err.code} for model {model_name}: {http_err.reason}.")
                last_error = http_err
                continue
        except (TimeoutError, urllib.error.URLError) as net_err:
            is_timeout = isinstance(net_err, TimeoutError) or "timed out" in str(net_err).lower()
            if is_timeout:
                logger.warning(f"Gemini API timeout error for {model_name}: {net_err}.")
                raise HTTPException(
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                    detail="AI provider request timed out."
                )
            logger.warning(f"Gemini API network error for {model_name}: {net_err}.")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI provider network connection failed: {net_err}"
            )
        except HTTPException:
            raise
        except Exception as exc:
            logger.warning(f"Gemini API request failed for {model_name}: {exc}.")
            last_error = exc
            continue

    if last_error and isinstance(last_error, urllib.error.HTTPError) and last_error.code == 404:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AI model endpoint or candidate model not found."
        )

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="All Gemini candidate models failed to return a valid recipe."
    )


def generate_recipe_suggestion(
    dish_name: str,
    cuisine: Optional[str] = None,
    description: Optional[str] = None,
    servings: int = 2,
    key_ingredients: Optional[List[str]] = None,
    dietary_preferences: Optional[List[str]] = None,
) -> CustomDishRecipe:
    """
    Generate an intelligent structured recipe draft for a custom dish.
    Attempts configured AI provider (Google Gemini) using backend environment credentials.
    Supports deterministic culinary heuristics for offline and unit test environments.
    """
    cleaned_name = dish_name.strip()
    servings = max(1, min(servings, 20))

    provider = os.getenv("RECIPE_AI_PROVIDER", "gemini").strip().lower()
    api_key = (
        os.getenv("RECIPE_AI_API_KEY")
        or os.getenv("GEMINI_API_KEY")
        or os.getenv("FOODVISION_LLM_API_KEY")
    )
    model = (
        os.getenv("RECIPE_AI_MODEL")
        or os.getenv("FOODVISION_GEMINI_MODEL", "gemini-2.5-flash")
    )

    recipe_data: Optional[Dict[str, Any]] = None
    source_attribution = "FoodVision Deterministic Culinary Engine"
    model_name_tag: Optional[str] = None

    if provider == "gemini":
        if not api_key or not api_key.strip():
            logger.error("AI Recipe Provider 'gemini' selected, but RECIPE_AI_API_KEY is missing.")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI Recipe Provider 'gemini' is not configured. Set RECIPE_AI_API_KEY in backend environment, set RECIPE_AI_PROVIDER=heuristics, or use Manual Recipe Entry."
            )
        recipe_data, active_model = _call_gemini_recipe_api(
            dish_name=cleaned_name,
            cuisine=cuisine,
            description=description,
            servings=servings,
            key_ingredients=key_ingredients,
            dietary_preferences=dietary_preferences,
            api_key=api_key,
            requested_model=model,
        )
        source_attribution = f"Google Gemini ({active_model}) Assisted Recipe Draft"
        model_name_tag = active_model
    elif provider in ("heuristics", "heuristic", "mock", "offline"):
        logger.info("Using FoodVision deterministic culinary heuristic engine.")
    else:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unsupported AI Recipe Provider '{provider}'. Set RECIPE_AI_PROVIDER to 'gemini' or 'heuristics'."
        )

    # Fallback to rich culinary heuristic synthesizer
    if not recipe_data:
        archetype = _match_heuristic_category(dish_name)
        pattern = HEURISTIC_DISH_PATTERNS[archetype]
        
        final_cuisine = cuisine.strip() if cuisine and cuisine.strip() else pattern["cuisine"]
        category = pattern["category"]
        prep_time = pattern["prep_time_minutes"]
        cook_time = pattern["cook_time_minutes"]
        dietary_flags = list(pattern["dietary_flags"])
        tips = list(pattern["cooking_tips"])

        # Build ingredient list
        ingredients_list: List[Dict[str, Any]] = []
        
        # Add primary custom dish item if not already in defaults
        primary_name = dish_name.title()
        if not any(k in primary_name.lower() for k in ["salad", "curry", "soup", "pasta"]):
            ingredients_list.append({
                "name": primary_name,
                "quantity": round(150.0 * (servings / 2.0), 1),
                "unit": "g",
                "preparation_notes": "cleaned and prepped"
            })

        # Add user-specified key ingredients
        if key_ingredients:
            for ing in key_ingredients:
                ing_clean = ing.strip()
                if ing_clean and not any(i["name"].lower() == ing_clean.lower() for i in ingredients_list):
                    ingredients_list.append({
                        "name": ing_clean.title(),
                        "quantity": round(50.0 * (servings / 2.0), 1),
                        "unit": "g",
                        "preparation_notes": "measured fresh"
                    })

        # Add pattern defaults scaled to servings
        for def_ing in pattern["default_ingredients"]:
            scaled_qty = round(def_ing["quantity"] * (servings / 2.0), 2)
            if def_ing["unit"] in ["piece", "slice", "pinch", "to taste"]:
                scaled_qty = max(1.0, round(def_ing["quantity"] * (servings / 2.0)))
            ingredients_list.append({
                "name": def_ing["name"],
                "quantity": scaled_qty,
                "unit": def_ing["unit"],
                "preparation_notes": def_ing.get("preparation_notes")
            })

        # Build steps
        steps_list: List[Dict[str, Any]] = []
        for idx, stp in enumerate(pattern["steps"], start=1):
            steps_list.append({
                "step_number": idx,
                "stage": stp["stage"],
                "title": stp["title"],
                "duration_minutes": stp["duration"],
                "cooking_temperature": stp.get("temperature"),
                "instructions": stp["instructions"].replace("main protein/vegetable", dish_name),
                "notes": None
            })

        recipe_data = {
            "dish_name": dish_name,
            "cuisine": final_cuisine,
            "category": category,
            "servings": servings,
            "prep_time_minutes": prep_time,
            "cook_time_minutes": cook_time,
            "dietary_flags": dietary_flags,
            "cooking_tips": tips,
            "ingredients": ingredients_list,
            "steps": steps_list
        }

    # Normalize ingredients into RecipeIngredient models
    structured_ingredients: List[RecipeIngredient] = []
    for idx, ing in enumerate(recipe_data.get("ingredients", [])):
        raw_name = str(ing.get("name", "Ingredient")).strip()
        raw_qty = float(ing.get("quantity", 1.0))
        raw_unit = str(ing.get("unit", "piece")).strip().lower()
        if raw_unit not in SUPPORTED_RECIPE_UNITS:
            raw_unit = "g" if raw_qty > 10 else "piece"
        
        prep_notes = ing.get("preparation_notes")
        if prep_notes:
            prep_notes = str(prep_notes).strip()[:200]

        structured_ingredients.append(
            RecipeIngredient(
                id=str(uuid.uuid4())[:8],
                name=raw_name,
                quantity=max(0.1, raw_qty),
                unit=raw_unit,
                preparation_notes=prep_notes,
                order=idx
            )
        )

    # Normalize steps into RecipeStep models
    structured_steps: List[RecipeStep] = []
    for idx, stp in enumerate(recipe_data.get("steps", []), start=1):
        instructions = str(stp.get("instructions", "")).strip()
        if not instructions:
            instructions = f"Prepare ingredients for step {idx}."
        
        stage = str(stp.get("stage", "cooking")).strip().lower()
        if stage in ["prep", "preparation"]:
            stage = "preparation"
        else:
            stage = "cooking"

        structured_steps.append(
            RecipeStep(
                step_number=idx,
                title=str(stp.get("title", f"Step {idx}")).strip()[:100],
                stage=stage,  # type: ignore
                duration_minutes=stp.get("duration_minutes") or stp.get("duration"),
                cooking_temperature=stp.get("cooking_temperature") or stp.get("temperature"),
                instructions=instructions,
                notes=stp.get("notes")
            )
        )

    # Calculate deterministic nutrition profile
    nutrition_est = calculate_recipe_nutrition(
        ingredients=structured_ingredients,
        servings=servings
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    provenance = RecipeProvenance(
        source_type="ai_suggested",
        source_name="FoodVision AI Recipe Assistant",
        retrieval_date=now_iso,
        attribution=source_attribution,
        is_ai_generated=True,
        model_name=model_name_tag
    )

    return CustomDishRecipe(
        dish_name=dish_name,
        cuisine=recipe_data.get("cuisine") or cuisine,
        category=recipe_data.get("category", "Main Course"),
        servings=servings,
        prep_time_minutes=recipe_data.get("prep_time_minutes", 15),
        cook_time_minutes=recipe_data.get("cook_time_minutes", 20),
        dietary_flags=recipe_data.get("dietary_flags", []),
        cooking_tips=recipe_data.get("cooking_tips", []),
        ingredients=structured_ingredients,
        steps=structured_steps,
        nutrition=nutrition_est,
        provenance=provenance,
        created_at=now_iso,
        updated_at=now_iso
    )
