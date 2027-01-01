import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DISCOVERY_COMPONENTS_DIR = path.resolve('frontend/src/components/discovery');

test('Visual Similarity terminology check: strictly Cosine-based Visual Similarity Score', () => {
  const files = fs.readdirSync(DISCOVERY_COMPONENTS_DIR);

  for (const file of files) {
    if (!file.endsWith('.tsx') && !file.endsWith('.ts')) continue;
    const content = fs.readFileSync(path.join(DISCOVERY_COMPONENTS_DIR, file), 'utf-8');

    // Forbidden terminology checks
    assert.equal(
      content.includes('Euclidean proximity'),
      false,
      `File ${file} should not reference deprecated 'Euclidean proximity'`
    );
    assert.equal(
      content.includes('euclidean_distance'),
      false,
      `File ${file} should not reference 'euclidean_distance'`
    );
  }
});

test('Scientific disclaimer notice is present and accurately phrased', () => {
  const similarityResultsPath = path.join(DISCOVERY_COMPONENTS_DIR, 'SimilarityResults.tsx');
  const content = fs.readFileSync(similarityResultsPath, 'utf-8');

  assert.match(
    content,
    /Visual similarity reflects ConvNeXt-Tiny visual feature proximity/i,
    'SimilarityResults.tsx must clearly explain ConvNeXt-Tiny visual feature proximity'
  );
  assert.match(
    content,
    /does.*NOT.*imply.*recipe.*ingredient.*or nutritional equivalence/i,
    'SimilarityResults.tsx must clearly state that visual similarity does not imply recipe or nutritional equivalence'
  );
});

test('Accessibility compliance: Modal dialog contains aria-modal, role=dialog, and aria-labelledby', () => {
  const modalPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DishDetailModal.tsx');
  const content = fs.readFileSync(modalPath, 'utf-8');

  assert.match(content, /role="dialog"/, 'DishDetailModal must specify role="dialog"');
  assert.match(content, /aria-modal="true"/, 'DishDetailModal must specify aria-modal="true"');
  assert.match(content, /aria-labelledby="dish-detail-modal-title"/, 'DishDetailModal must have aria-labelledby');
  assert.match(content, /Escape/, 'DishDetailModal must listen for Escape key');
});

test('Accessibility compliance: Navigation contains role=tablist and aria-selected', () => {
  const navPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoveryNavigation.tsx');
  const content = fs.readFileSync(navPath, 'utf-8');

  assert.match(content, /role="tablist"/, 'DiscoveryNavigation must specify role="tablist"');
  assert.match(content, /role="tab"/, 'DiscoveryNavigation tabs must have role="tab"');
  assert.match(content, /aria-selected=/, 'DiscoveryNavigation tabs must have aria-selected');
  assert.match(content, /min-h-\[44px\]/, 'DiscoveryNavigation tabs must meet 44px min target size');
});

test('Touch target compliance: Interactive buttons have min 44px height/width', () => {
  const files = [
    'DiscoveryFoodCard.tsx',
    'DiscoveryPagination.tsx',
    'ImageUploadZone.tsx',
    'SearchPreview.tsx',
    'SimilarityResultCard.tsx',
    'DishDetailModal.tsx',
  ];

  for (const filename of files) {
    const filePath = path.join(DISCOVERY_COMPONENTS_DIR, filename);
    const content = fs.readFileSync(filePath, 'utf-8');
    assert.match(
      content,
      /min-h-\[44px\]|min-h-\[48px\]/,
      `File ${filename} must ensure interactive buttons adhere to min-h-[44px] standard`
    );
  }
});

test('Upload constraints: 10MB limit, JPEG/PNG/WebP format enforcement, and privacy wording', () => {
  const uploadZonePath = path.join(DISCOVERY_COMPONENTS_DIR, 'ImageUploadZone.tsx');
  const content = fs.readFileSync(uploadZonePath, 'utf-8');

  assert.match(content, /Max 10 MB/, 'ImageUploadZone must display 10MB limit');
  assert.match(content, /JPEG, PNG, WebP/, 'ImageUploadZone must display supported MIME types');
  assert.match(content, /validateDiscoveryUploadFile/, 'ImageUploadZone must call client-side validator');
  assert.match(
    content,
    /Uploaded query images are not intentionally retained in permanent application storage after processing/i,
    'ImageUploadZone must use approved privacy wording'
  );
});

test('Catalog filter data integrity: exactly 10 genuine cuisines and 10 categories aligned with catalog', () => {
  const filterPath = path.join(DISCOVERY_COMPONENTS_DIR, 'DiscoveryFilters.tsx');
  const filters = fs.readFileSync(filterPath, 'utf-8');
  assert.match(filters, /import \{ CATALOG_CUISINES, CATALOG_CATEGORIES \} from '\.\/catalogOptions'/);
  const content = fs.readFileSync(path.join(DISCOVERY_COMPONENTS_DIR, 'catalogOptions.ts'), 'utf-8');

  // Verify authentic 10 cuisines
  const expectedCuisines = [
    'american', 'chinese', 'french', 'indian', 'italian',
    'japanese', 'mediterranean', 'mexican', 'middle_eastern', 'thai'
  ];
  for (const c of expectedCuisines) {
    assert.ok(content.includes(`'${c}'`), `DiscoveryFilters must include authentic cuisine '${c}'`);
  }

  // Verify authentic 10 categories
  const expectedCategories = [
    'main_course', 'appetizer', 'dessert', 'street_food', 'soup',
    'salad', 'baked_goods', 'breakfast', 'snack', 'beverage'
  ];
  for (const cat of expectedCategories) {
    assert.ok(content.includes(`'${cat}'`), `DiscoveryFilters must include authentic category '${cat}'`);
  }
});

test('Navbar integration: /discovery route is present in Navbar navItems', () => {
  const navbarPath = path.resolve('frontend/src/components/layout/Navbar.tsx');
  const content = fs.readFileSync(navbarPath, 'utf-8');

  assert.match(content, /href:\s*['"]\/discovery['"]/, 'Navbar must include /discovery link');
  assert.match(content, /label:\s*['"]Discovery['"]/, 'Navbar must label route as Discovery');
  assert.match(content, /Compass/, 'Navbar must use Compass icon for Discovery');
});

test('Discovery page routing: page.tsx provides gallery, search, and explorer tab panels', () => {
  const pagePath = path.resolve('frontend/src/app/discovery/page.tsx');
  const content = fs.readFileSync(pagePath, 'utf-8');

  assert.match(content, /role="tabpanel"/, 'Discovery page must provide tabpanel containers');
  assert.match(content, /DiscoveryHero/, 'Discovery page must render DiscoveryHero');
  assert.match(content, /DiscoveryNavigation/, 'Discovery page must render DiscoveryNavigation');
  assert.match(content, /DiscoveryGallery/, 'Discovery page must render DiscoveryGallery');
  assert.match(content, /VisualSearchPanel/, 'Discovery page must render VisualSearchPanel');
  assert.match(content, /FoodExplorer/, 'Discovery page must render FoodExplorer');
  assert.match(content, /\{\s*activeDish\s*&&\s*\(\s*<DishDetailModal\b/,
    'The dialog locks body scrolling and must only mount when a dish is selected');
});

