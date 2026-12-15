/**
 * frontend/src/services/substitutionPreferences.ts
 * ==================================================
 * Client-side persistence utility for user substitution preferences.
 * Manages dietary, cuisine, category, and exclusion preferences exclusively
 * in browser localStorage under key: foodvision_substitution_preferences_v1.
 *
 * Architecture Invariants:
 * - Strictly client-side: Zero server-side persistence or user ID tracking.
 * - SSR safe: Gracefully handles environments without window or localStorage.
 * - Resilient JSON validation: Malformed or outdated schemas fall back safely to defaults.
 * - Taxonomy filtering: Validates stored preferences against supported backend configuration.
 */

import type {
  SubstitutionPreferencesConfigResponse,
  UserPreferences,
} from '../types/substitution';

export const PREFERENCES_STORAGE_KEY = 'foodvision_substitution_preferences_v1';

export const DEFAULT_USER_PREFERENCES: UserPreferences = Object.freeze({
  preferred_categories: [],
  preferred_cuisines: [],
  excluded_food_keys: [],
});

/**
 * Checks whether browser localStorage is accessible and functional.
 * Handles disabled cookies, private browsing mode restrictions, and quota limits.
 */
export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return false;
  }
  try {
    const testKey = '__fv_pref_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates whether an unknown object conforms to the UserPreferences contract.
 */
export function isValidUserPreferences(data: unknown): data is UserPreferences {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;

  const isStringArray = (arr: unknown): boolean =>
    Array.isArray(arr) && arr.every((item) => typeof item === 'string');

  return (
    isStringArray(obj.preferred_categories) &&
    isStringArray(obj.preferred_cuisines) &&
    isStringArray(obj.excluded_food_keys)
  );
}

/**
 * Sanitizes and validates a preferences object against an authoritative backend configuration.
 * Discards any categories or cuisines that are not supported in the catalog.
 */
export function sanitizePreferencesWithConfig(
  prefs: UserPreferences,
  config: SubstitutionPreferencesConfigResponse
): UserPreferences {
  const validCategoriesSet = new Set(config.supported_categories);
  const validCuisinesSet = new Set(config.supported_cuisines);

  const sanitizedCategories = prefs.preferred_categories.filter((cat) =>
    validCategoriesSet.has(cat)
  );
  const sanitizedCuisines = prefs.preferred_cuisines.filter((c) =>
    validCuisinesSet.has(c)
  );
  // Excluded keys are preserved as string identifiers
  const sanitizedExclusions = Array.from(new Set(prefs.excluded_food_keys));

  return {
    preferred_categories: sanitizedCategories,
    preferred_cuisines: sanitizedCuisines,
    excluded_food_keys: sanitizedExclusions,
  };
}

/**
 * Loads user preferences from browser localStorage.
 * If storage is unavailable, empty, or contains corrupted data, returns default preferences.
 * Optionally filters against backend preferences config if provided.
 */
export function loadStoredPreferences(
  config?: SubstitutionPreferencesConfigResponse | null
): UserPreferences {
  if (!isLocalStorageAvailable()) {
    return { ...DEFAULT_USER_PREFERENCES };
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_USER_PREFERENCES };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValidUserPreferences(parsed)) {
      // Data corrupted or invalid schema -> safely return defaults
      return { ...DEFAULT_USER_PREFERENCES };
    }

    if (config) {
      return sanitizePreferencesWithConfig(parsed, config);
    }

    return {
      preferred_categories: [...parsed.preferred_categories],
      preferred_cuisines: [...parsed.preferred_cuisines],
      excluded_food_keys: [...parsed.excluded_food_keys],
    };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

/**
 * Saves user preferences to browser localStorage.
 * Returns true if successfully stored; false if storage is unavailable or failed.
 */
export function saveStoredPreferences(preferences: UserPreferences): boolean {
  if (!isLocalStorageAvailable()) {
    return false;
  }

  if (!isValidUserPreferences(preferences)) {
    return false;
  }

  try {
    const payload = JSON.stringify({
      preferred_categories: preferences.preferred_categories,
      preferred_cuisines: preferences.preferred_cuisines,
      excluded_food_keys: preferences.excluded_food_keys,
    });
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resets user preferences in browser localStorage to empty default state.
 */
export function clearStoredPreferences(): boolean {
  if (!isLocalStorageAvailable()) {
    return false;
  }

  try {
    window.localStorage.removeItem(PREFERENCES_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

