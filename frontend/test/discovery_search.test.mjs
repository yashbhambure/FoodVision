import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DISCOVERY_COMPONENTS_DIR = path.resolve('frontend/src/components/discovery');

// Test type guards matching frontend/src/types/discovery.ts
function isDiscoverySearchResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'items' in obj &&
    Array.isArray(obj.items) &&
    'total' in obj &&
    'page' in obj &&
    'page_size' in obj &&
    'total_pages' in obj
  );
}

function isDiscoverySuggestionsResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'query' in obj &&
    'suggestions' in obj &&
    Array.isArray(obj.suggestions)
  );
}

test('isDiscoverySearchResponse validates full-catalog search response schema', () => {
  const validSearchResp = {
    items: [
      {
        dish_id: 'dish_masala_dosa_001',
        food_id: 'dish_masala_dosa_001',
        name: 'Masala Dosa',
        aliases: ['Dosa'],
        cuisine: 'indian',
        category: 'breakfast',
        ingredients: ['rice', 'lentils', 'potato'],
        culinary_tags: ['crispy', 'savory'],
        nutrition_provenance: 'verified_usda_match',
        image_url: '/api/discovery/assets/images/dish_masala_dosa_001.webp',
        thumbnail_url: '/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp',
        relevance_score: 100.0,
        match_reasons: ['Exact dish name match'],
      },
    ],
    total: 1,
    page: 1,
    page_size: 20,
    total_pages: 1,
    query: 'Masala Dosa',
    applied_filters: { query: 'Masala Dosa' },
    sort_applied: 'relevance',
  };

  assert.equal(isDiscoverySearchResponse(validSearchResp), true);
  assert.equal(isDiscoverySearchResponse({ items: 'not an array' }), false);
  assert.equal(isDiscoverySearchResponse(null), false);
});

test('isDiscoverySuggestionsResponse validates search suggestion schema', () => {
  const validSuggestions = {
    query: 'piz',
    suggestions: [
      { text: 'Pizza Margherita', suggestion_type: 'dish', matched_field: 'name' },
      { text: 'Pizza Marinara', suggestion_type: 'dish', matched_field: 'name' },
    ],
  };

  assert.equal(isDiscoverySuggestionsResponse(validSuggestions), true);
  assert.equal(isDiscoverySuggestionsResponse({ query: 'piz' }), false);
  assert.equal(isDiscoverySuggestionsResponse(null), false);
});

test('DiscoveryAdvancedFilters displays reference dietary disclaimer', () => {
  const advFiltersPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoveryAdvancedFilters.tsx');
  const content = fs.readFileSync(advFiltersPath, 'utf-8');

  assert.match(
    content,
    /Reference catalog attributes; does NOT constitute medical or allergen-safety certification/i,
    'DiscoveryAdvancedFilters must clearly disclaim dietary attributes as reference data'
  );
  assert.match(
    content,
    /Discovery Filter/i,
    'DiscoveryAdvancedFilters must label excluded ingredients as a discovery filter'
  );
});

test('SearchSuggestions adheres to ARIA listbox and option semantics', () => {
  const suggestionsPath = path.join(DISCOVERY_COMPONENTS_DIR, 'SearchSuggestions.tsx');
  const content = fs.readFileSync(suggestionsPath, 'utf-8');

  assert.match(content, /role="listbox"/, 'SearchSuggestions must declare role="listbox"');
  assert.match(content, /role="option"/, 'SearchSuggestions items must declare role="option"');
  assert.match(content, /aria-selected=/, 'SearchSuggestions must bind aria-selected');
  assert.match(content, /min-h-\[44px\]/, 'Suggestion options must meet 44px min target size');
});

test('DiscoverySearchBar adheres to accessibility and touch target standards', () => {
  const searchBarPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoverySearchBar.tsx');
  const content = fs.readFileSync(searchBarPath, 'utf-8');

  assert.match(content, /min-h-\[48px\]/, 'Search input must meet or exceed min 48px height');
  assert.match(content, /min-h-\[44px\]/, 'Clear button must meet min 44px target size');
  assert.match(content, /aria-label="Search dishes across reference catalog"/, 'Input must have clear accessible label');
});

test('DiscoverySortControl provides supported deterministic sorting options', () => {
  const sortControlPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoverySortControl.tsx');
  const content = fs.readFileSync(sortControlPath, 'utf-8');

  const expectedSorts = ['relevance', 'name_asc', 'name_desc', 'calories_asc', 'calories_desc', 'protein_desc'];
  for (const s of expectedSorts) {
    assert.ok(content.includes(`'${s}'`), `DiscoverySortControl must support sort option '${s}'`);
  }
  assert.match(content, /min-h-\[44px\]/, 'Sort select must meet 44px touch target');
});

test('DiscoveryAdvancedFilters displays approved full ingredient exclusion disclaimer', () => {
  const advFiltersPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoveryAdvancedFilters.tsx');
  const content = fs.readFileSync(advFiltersPath, 'utf-8');

  assert.match(
    content,
    /Ingredient exclusions help filter discovery results based on available catalog information\. They do not guarantee allergen safety or account for hidden ingredients, cross-contamination, or incomplete ingredient data\. Always verify ingredients with the food provider\./,
    'DiscoveryAdvancedFilters must display the approved verbatim user disclaimer'
  );
});

test('PersonalizationPanel displays approved full ingredient exclusion disclaimer', () => {
  const panelPath = path.join(DISCOVERY_COMPONENTS_DIR, 'PersonalizationPanel.tsx');
  const content = fs.readFileSync(panelPath, 'utf-8');

  assert.match(
    content,
    /Ingredient exclusions help filter discovery results based on available catalog information\. They do not guarantee allergen safety or account for hidden ingredients, cross-contamination, or incomplete ingredient data\. Always verify ingredients with the food provider\./,
    'PersonalizationPanel must display the approved verbatim user disclaimer'
  );
});

test('Discovery filters support exactly five authentic dietary attributes and zero halal references', () => {
  const advFiltersPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoveryAdvancedFilters.tsx');
  const content = fs.readFileSync(advFiltersPath, 'utf-8');

  const authenticFlags = ['is_vegetarian', 'is_vegan', 'is_gluten_free', 'is_dairy_free', 'is_nut_free'];
  for (const flag of authenticFlags) {
    assert.ok(content.includes(`key: '${flag}'`), `DiscoveryAdvancedFilters must support flag ${flag}`);
  }
  assert.equal(content.includes('halal'), false, 'DiscoveryAdvancedFilters must not reference unsupported halal');

  const typesPath = path.resolve('frontend/src/types/discovery.ts');
  const typesContent = fs.readFileSync(typesPath, 'utf-8');
  for (const flag of authenticFlags) {
    assert.ok(typesContent.includes(`${flag}?`), `DiscoveryDietaryFlags must declare ${flag}`);
  }
  assert.equal(typesContent.includes('is_halal'), false, 'types/discovery.ts must not declare is_halal');
});

test('Discovery components do not contain misleading hard safety terminology', () => {
  const files = fs.readdirSync(DISCOVERY_COMPONENTS_DIR);
  for (const f of files) {
    if (!f.endsWith('.tsx') && !f.endsWith('.ts')) continue;
    const content = fs.readFileSync(path.join(DISCOVERY_COMPONENTS_DIR, f), 'utf-8');
    assert.equal(
      content.toLowerCase().includes('hard safety'),
      false,
      `File ${f} must not contain misleading 'hard safety' terminology`
    );
  }
});

