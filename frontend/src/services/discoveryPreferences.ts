/**
 * frontend/src/services/discoveryPreferences.ts
 * Browser-local storage management for Discovery preferences, favorites, and recent history.
 * Strictly local-only: zero server-side transmission of user profiles or persistent tracking.
 */

import type { DiscoveryPreferences } from '@/types/discovery';

export const DISCOVERY_PREFERENCES_KEY = 'foodvision_discovery_preferences_v1';
export const DISCOVERY_RECENT_SEARCHES_KEY = 'foodvision_discovery_recent_searches_v1';
export const DISCOVERY_FAVORITES_KEY = 'foodvision_discovery_favorites_v1';
export const DISCOVERY_RECENT_VIEWED_KEY = 'foodvision_discovery_recent_viewed_v1';

export const DEFAULT_DISCOVERY_PREFERENCES: Readonly<DiscoveryPreferences> = Object.freeze({
  preferred_cuisines: [],
  preferred_categories: [],
  dietary_preferences: [],
  preferred_ingredients: [],
  excluded_ingredients: [],
  min_calories: null,
  max_calories: null,
  min_protein: null,
});

/**
 * Validates a candidate DiscoveryPreferences object structure.
 */
export function isValidDiscoveryPreferences(data: unknown): data is DiscoveryPreferences {
  if (typeof data !== 'object' || data === null) return false;
  const obj = data as Partial<DiscoveryPreferences>;

  return (
    Array.isArray(obj.preferred_cuisines) &&
    Array.isArray(obj.preferred_categories) &&
    Array.isArray(obj.dietary_preferences) &&
    Array.isArray(obj.preferred_ingredients) &&
    Array.isArray(obj.excluded_ingredients)
  );
}

/**
 * Retrieves Discovery preferences from browser localStorage.
 * Falls back safely to DEFAULT_DISCOVERY_PREFERENCES if missing or corrupted.
 */
export function getDiscoveryPreferences(): DiscoveryPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_DISCOVERY_PREFERENCES };

  try {
    const raw = localStorage.getItem(DISCOVERY_PREFERENCES_KEY);
    if (!raw) return { ...DEFAULT_DISCOVERY_PREFERENCES };

    const parsed = JSON.parse(raw);
    if (isValidDiscoveryPreferences(parsed)) {
      return parsed;
    }
    // If invalid structure, rewrite defaults
    localStorage.setItem(DISCOVERY_PREFERENCES_KEY, JSON.stringify(DEFAULT_DISCOVERY_PREFERENCES));
    return { ...DEFAULT_DISCOVERY_PREFERENCES };
  } catch {
    return { ...DEFAULT_DISCOVERY_PREFERENCES };
  }
}

/**
 * Persists Discovery preferences to browser localStorage.
 */
export function saveDiscoveryPreferences(prefs: DiscoveryPreferences): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(DISCOVERY_PREFERENCES_KEY, JSON.stringify(prefs));
  } catch (err) {
    console.warn('Failed to persist discovery preferences to localStorage:', err);
  }
}

/**
 * Resets Discovery preferences to initial defaults.
 */
export function resetDiscoveryPreferences(): DiscoveryPreferences {
  const defaults = { ...DEFAULT_DISCOVERY_PREFERENCES };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DISCOVERY_PREFERENCES_KEY, JSON.stringify(defaults));
    } catch {}
  }
  return defaults;
}

/**
 * Manages Recent Searches (max 8 entries, FIFO).
 */
export function getRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = localStorage.getItem(DISCOVERY_RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string): string[] {
  const clean = query.trim();
  if (!clean || typeof window === 'undefined') return getRecentSearches();

  try {
    const current = getRecentSearches();
    const updated = [clean, ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    localStorage.setItem(DISCOVERY_RECENT_SEARCHES_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return getRecentSearches();
  }
}

export function clearRecentSearches(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(DISCOVERY_RECENT_SEARCHES_KEY);
    } catch {}
  }
}

/**
 * Manages Favorite Dishes (by dish_id, max 50 entries).
 */
export function getFavoriteDishes(): string[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = localStorage.getItem(DISCOVERY_FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteDish(dishId: string): { isFavorite: boolean; favorites: string[] } {
  if (!dishId || typeof window === 'undefined') return { isFavorite: false, favorites: [] };

  try {
    const current = getFavoriteDishes();
    const cleanId = dishId.trim();
    let updated: string[];
    let isFavorite: boolean;

    if (current.includes(cleanId)) {
      updated = current.filter((id) => id !== cleanId);
      isFavorite = false;
    } else {
      updated = [cleanId, ...current].slice(0, 50);
      isFavorite = true;
    }

    localStorage.setItem(DISCOVERY_FAVORITES_KEY, JSON.stringify(updated));
    return { isFavorite, favorites: updated };
  } catch {
    return { isFavorite: false, favorites: getFavoriteDishes() };
  }
}

export function isFavoriteDish(dishId: string): boolean {
  if (!dishId) return false;
  return getFavoriteDishes().includes(dishId.trim());
}

/**
 * Manages Recently Viewed Dishes (by dish_id, max 12 entries).
 */
export function getRecentlyViewedDishes(): string[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = localStorage.getItem(DISCOVERY_RECENT_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function addRecentlyViewedDish(dishId: string): string[] {
  if (!dishId || typeof window === 'undefined') return getRecentlyViewedDishes();

  try {
    const current = getRecentlyViewedDishes();
    const cleanId = dishId.trim();
    const updated = [cleanId, ...current.filter((id) => id !== cleanId)].slice(0, 12);
    localStorage.setItem(DISCOVERY_RECENT_VIEWED_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return getRecentlyViewedDishes();
  }
}

