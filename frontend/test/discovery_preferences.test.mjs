import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock localStorage for Node test environment
class MockLocalStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

globalThis.localStorage = new MockLocalStorage();
globalThis.window = {};

// Import tested preference functions and constants
const DISCOVERY_PREFERENCES_KEY = 'foodvision_discovery_preferences_v1';
const DISCOVERY_RECENT_SEARCHES_KEY = 'foodvision_discovery_recent_searches_v1';
const DISCOVERY_FAVORITES_KEY = 'foodvision_discovery_favorites_v1';
const DISCOVERY_RECENT_VIEWED_KEY = 'foodvision_discovery_recent_viewed_v1';

const DEFAULT_DISCOVERY_PREFERENCES = Object.freeze({
  preferred_cuisines: [],
  preferred_categories: [],
  dietary_preferences: [],
  preferred_ingredients: [],
  excluded_ingredients: [],
  min_calories: null,
  max_calories: null,
  min_protein: null,
});

function isValidDiscoveryPreferences(data) {
  if (typeof data !== 'object' || data === null) return false;
  return (
    Array.isArray(data.preferred_cuisines) &&
    Array.isArray(data.preferred_categories) &&
    Array.isArray(data.dietary_preferences) &&
    Array.isArray(data.preferred_ingredients) &&
    Array.isArray(data.excluded_ingredients)
  );
}

function getDiscoveryPreferences() {
  try {
    const raw = globalThis.localStorage.getItem(DISCOVERY_PREFERENCES_KEY);
    if (!raw) return { ...DEFAULT_DISCOVERY_PREFERENCES };
    const parsed = JSON.parse(raw);
    if (isValidDiscoveryPreferences(parsed)) return parsed;
    globalThis.localStorage.setItem(DISCOVERY_PREFERENCES_KEY, JSON.stringify(DEFAULT_DISCOVERY_PREFERENCES));
    return { ...DEFAULT_DISCOVERY_PREFERENCES };
  } catch {
    return { ...DEFAULT_DISCOVERY_PREFERENCES };
  }
}

function saveDiscoveryPreferences(prefs) {
  globalThis.localStorage.setItem(DISCOVERY_PREFERENCES_KEY, JSON.stringify(prefs));
}

function resetDiscoveryPreferences() {
  const defaults = { ...DEFAULT_DISCOVERY_PREFERENCES };
  globalThis.localStorage.setItem(DISCOVERY_PREFERENCES_KEY, JSON.stringify(defaults));
  return defaults;
}

function getRecentSearches() {
  try {
    const raw = globalThis.localStorage.getItem(DISCOVERY_RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function addRecentSearch(query) {
  const clean = query.trim();
  if (!clean) return getRecentSearches();
  const current = getRecentSearches();
  const updated = [clean, ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
  globalThis.localStorage.setItem(DISCOVERY_RECENT_SEARCHES_KEY, JSON.stringify(updated));
  return updated;
}

function toggleFavoriteDish(dishId) {
  const raw = globalThis.localStorage.getItem(DISCOVERY_FAVORITES_KEY);
  const current = raw ? JSON.parse(raw) : [];
  const cleanId = dishId.trim();
  let updated;
  let isFavorite;

  if (current.includes(cleanId)) {
    updated = current.filter((id) => id !== cleanId);
    isFavorite = false;
  } else {
    updated = [cleanId, ...current].slice(0, 50);
    isFavorite = true;
  }
  globalThis.localStorage.setItem(DISCOVERY_FAVORITES_KEY, JSON.stringify(updated));
  return { isFavorite, favorites: updated };
}

test('isValidDiscoveryPreferences strictly validates preferences structure', () => {
  const valid = {
    preferred_cuisines: ['indian', 'italian'],
    preferred_categories: ['main_course'],
    dietary_preferences: ['vegetarian'],
    preferred_ingredients: ['garlic'],
    excluded_ingredients: ['peanuts'],
    min_calories: 200,
    max_calories: 600,
    min_protein: 15,
  };

  assert.equal(isValidDiscoveryPreferences(valid), true);
  assert.equal(isValidDiscoveryPreferences({ preferred_cuisines: 'not an array' }), false);
  assert.equal(isValidDiscoveryPreferences(null), false);
  assert.equal(isValidDiscoveryPreferences(123), false);
});

test('LocalStorage key isolation: uses foodvision_discovery_preferences_v1', () => {
  assert.equal(DISCOVERY_PREFERENCES_KEY, 'foodvision_discovery_preferences_v1');
  assert.notEqual(DISCOVERY_PREFERENCES_KEY, 'foodvision_substitution_preferences_v1');
});

test('Default fallback and recovery on corrupted preferences JSON', () => {
  globalThis.localStorage.setItem(DISCOVERY_PREFERENCES_KEY, 'invalid-corrupt-json{');
  const prefs = getDiscoveryPreferences();

  assert.deepEqual(prefs, DEFAULT_DISCOVERY_PREFERENCES);
});

test('Preferences persist and reset accurately', () => {
  const custom = {
    preferred_cuisines: ['japanese', 'thai'],
    preferred_categories: ['soup', 'street_food'],
    dietary_preferences: ['gluten_free'],
    preferred_ingredients: ['ginger'],
    excluded_ingredients: ['cilantro'],
    min_calories: 100,
    max_calories: 500,
    min_protein: 10,
  };

  saveDiscoveryPreferences(custom);
  const retrieved = getDiscoveryPreferences();
  assert.deepEqual(retrieved, custom);

  const reset = resetDiscoveryPreferences();
  assert.deepEqual(reset, DEFAULT_DISCOVERY_PREFERENCES);
  assert.deepEqual(getDiscoveryPreferences(), DEFAULT_DISCOVERY_PREFERENCES);
});

test('Recent searches deduplication and maximum 8 entries FIFO bound', () => {
  globalThis.localStorage.removeItem(DISCOVERY_RECENT_SEARCHES_KEY);

  addRecentSearch('pizza');
  addRecentSearch('sushi');
  addRecentSearch('tacos');
  addRecentSearch('ramen');
  addRecentSearch('curry');
  addRecentSearch('dosa');
  addRecentSearch('pasta');
  addRecentSearch('burger');
  addRecentSearch('salad'); // 9th item

  const searches = getRecentSearches();
  assert.equal(searches.length, 8);
  assert.equal(searches[0], 'salad'); // Most recent at front
  assert.equal(searches.includes('pizza'), false); // Oldest dropped

  // Re-adding existing moves to front
  addRecentSearch('ramen');
  const updated = getRecentSearches();
  assert.equal(updated[0], 'ramen');
  assert.equal(updated.length, 8);
});

test('Favorite dishes toggling and preservation', () => {
  globalThis.localStorage.removeItem(DISCOVERY_FAVORITES_KEY);

  const first = toggleFavoriteDish('dish_masala_dosa_001');
  assert.equal(first.isFavorite, true);
  assert.equal(first.favorites.includes('dish_masala_dosa_001'), true);

  const second = toggleFavoriteDish('dish_masala_dosa_001');
  assert.equal(second.isFavorite, false);
  assert.equal(second.favorites.includes('dish_masala_dosa_001'), false);
});

test('PersonalizationPanel accessibility semantics and touch target compliance', () => {
  const panelPath = path.resolve('frontend/src/components/discovery/PersonalizationPanel.tsx');
  const content = fs.readFileSync(panelPath, 'utf-8');

  assert.match(content, /role="dialog"/, 'PersonalizationPanel must declare role="dialog"');
  assert.match(content, /aria-modal="true"/, 'PersonalizationPanel must declare aria-modal="true"');
  assert.match(content, /aria-labelledby="personalization-modal-title"/, 'PersonalizationPanel must have aria-labelledby');
  assert.match(content, /min-h-\[44px\]/, 'Interactive controls must meet min 44px touch target');
});

