import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('WCAG 2.2 Level AA & Responsive Design Contract Audit', () => {
  const rootDir = path.resolve(process.cwd());
  const frontendSrc = path.join(rootDir, 'frontend', 'src');

  test('Skip to Main Content Bypass Mechanism (WCAG 2.4.1 Bypass Blocks)', () => {
    const layoutPath = path.join(frontendSrc, 'app', 'layout.tsx');
    assert.ok(fs.existsSync(layoutPath), 'layout.tsx must exist');

    const layoutContent = fs.readFileSync(layoutPath, 'utf8');

    // Verify skip link href and text
    assert.ok(
      layoutContent.includes('href="#main-content"'),
      'Layout must include a skip link pointing to #main-content'
    );
    assert.ok(
      layoutContent.includes('Skip to main content'),
      'Skip link must have clear user-facing text "Skip to main content"'
    );
    assert.ok(
      layoutContent.includes('sr-only') && layoutContent.includes('focus:not-sr-only'),
      'Skip link must be visually hidden until keyboard focus is received'
    );

    // Verify target main content container
    assert.ok(
      layoutContent.includes('id="main-content"'),
      'Main container must have id="main-content"'
    );
    assert.ok(
      layoutContent.includes('tabIndex={-1}'),
      'Main container must have tabIndex={-1} to receive programmatic focus when skip link is activated'
    );
  });

  test('Navbar Navigation & Mobile Drawer Accessibility (WCAG 1.3.1, 4.1.2)', () => {
    const navbarPath = path.join(frontendSrc, 'components', 'layout', 'Navbar.tsx');
    assert.ok(fs.existsSync(navbarPath), 'Navbar.tsx must exist');

    const navbarContent = fs.readFileSync(navbarPath, 'utf8');

    // Desktop nav has aria-label
    assert.ok(
      navbarContent.includes('aria-label="Main navigation"'),
      'Desktop navigation must have aria-label="Main navigation"'
    );

    // Mobile menu toggle has proper ARIA attributes
    assert.ok(
      navbarContent.includes('aria-expanded={mobileMenuOpen}'),
      'Mobile menu toggle button must dynamically bind aria-expanded'
    );
    assert.ok(
      navbarContent.includes('aria-controls="mobile-navigation-drawer"'),
      'Mobile menu toggle button must bind aria-controls to drawer id'
    );
    assert.ok(
      navbarContent.includes('aria-label={mobileMenuOpen ? \'Close navigation menu\' : \'Open navigation menu\'}'),
      'Mobile menu toggle button must provide dynamic accessible labels'
    );

    // Mobile menu drawer container has matching id and navigation landmark
    assert.ok(
      navbarContent.includes('id="mobile-navigation-drawer"'),
      'Mobile navigation drawer must carry id="mobile-navigation-drawer"'
    );
    assert.ok(
      navbarContent.includes('aria-label="Mobile navigation"'),
      'Mobile navigation drawer must have aria-label="Mobile navigation"'
    );

    // Escape key listener for closing mobile menu
    assert.ok(
      navbarContent.includes("e.key === 'Escape'") && navbarContent.includes('setMobileMenuOpen(false)'),
      'Navbar must register an Escape key listener to close the mobile drawer'
    );

    // Active link exposes aria-current
    assert.ok(
      navbarContent.includes("aria-current={isActive ? 'page' : undefined}"),
      'Active navigation links must expose aria-current="page"'
    );
  });

  test('Modal Dialog Accessibility & Focus Trap Patterns (WCAG 2.1.2, 2.4.3, 4.1.2)', () => {
    const comparisonModalPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'NutritionalComparisonModal.tsx'
    );
    assert.ok(fs.existsSync(comparisonModalPath), 'NutritionalComparisonModal.tsx must exist');
    const compContent = fs.readFileSync(comparisonModalPath, 'utf8');

    // Role and ARIA bindings
    assert.ok(
      compContent.includes('role="dialog"'),
      'Comparison modal must have role="dialog"'
    );
    assert.ok(
      compContent.includes('aria-modal="true"'),
      'Comparison modal must have aria-modal="true"'
    );
    assert.ok(
      compContent.includes('aria-labelledby="comparison-modal-title"'),
      'Comparison modal must bind aria-labelledby to modal title id'
    );

    // Escape listener and focus restoration
    assert.ok(
      compContent.includes("e.key === 'Escape'"),
      'Comparison modal must dismiss on Escape key'
    );
    assert.ok(
      compContent.includes('prevActiveElementRef'),
      'Comparison modal must capture previous active element for focus restoration'
    );
    assert.ok(
      compContent.includes('document.body.style.overflow = \'hidden\''),
      'Comparison modal must lock background scroll while open'
    );

    // Preference management panel check
    const prefPanelPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'PreferenceManagementPanel.tsx'
    );
    const prefContent = fs.readFileSync(prefPanelPath, 'utf8');

    assert.ok(
      prefContent.includes('role="dialog"'),
      'Preference management panel must have role="dialog"'
    );
    assert.ok(
      prefContent.includes('aria-modal="true"'),
      'Preference management panel must have aria-modal="true"'
    );
    assert.ok(
      prefContent.includes('aria-labelledby="preferences-panel-title"'),
      'Preference management panel must have aria-labelledby'
    );
    assert.ok(
      prefContent.includes("e.key === 'Escape'"),
      'Preference management panel must dismiss on Escape key'
    );

    // Preference reset alert dialog check
    const resetDialogPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'PreferenceResetDialog.tsx'
    );
    const resetContent = fs.readFileSync(resetDialogPath, 'utf8');

    assert.ok(
      resetContent.includes('role="alertdialog"'),
      'Reset dialog must have role="alertdialog"'
    );
    assert.ok(
      resetContent.includes('aria-modal="true"'),
      'Reset dialog must have aria-modal="true"'
    );
    assert.ok(
      resetContent.includes('aria-labelledby="reset-dialog-title"'),
      'Reset dialog must have aria-labelledby'
    );
    assert.ok(
      resetContent.includes('aria-describedby="reset-dialog-description"'),
      'Reset dialog must have aria-describedby'
    );
  });

  test('Touch Target Minimums (WCAG 2.5.8 Target Size Minimum >= 44x44px)', () => {
    // Check ServingComparisonSelector buttons
    const servingSelectorPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'ServingComparisonSelector.tsx'
    );
    const servingContent = fs.readFileSync(servingSelectorPath, 'utf8');

    assert.ok(
      servingContent.includes('min-h-[44px]'),
      'Serving comparison mode buttons must satisfy min-h-[44px]'
    );
    assert.ok(
      servingContent.includes('aria-pressed='),
      'Serving comparison mode buttons must convey active state via aria-pressed'
    );

    // Check ComparisonHeader close button
    const headerPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'ComparisonHeader.tsx'
    );
    const headerContent = fs.readFileSync(headerPath, 'utf8');
    assert.ok(
      headerContent.includes('min-h-[44px]') && headerContent.includes('min-w-[44px]'),
      'ComparisonHeader close button must satisfy 44x44px touch target'
    );

    // Check RecommendationCard CTA
    const recCardPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'RecommendationCard.tsx'
    );
    const recContent = fs.readFileSync(recCardPath, 'utf8');
    assert.ok(
      recContent.includes('min-h-[44px]'),
      'RecommendationCard action buttons must satisfy min-h-[44px]'
    );
    assert.ok(
      recContent.includes('aria-expanded='),
      'RecommendationCard breakdown toggle must expose aria-expanded'
    );

    // Check PreferenceManagementPanel tabs and actions
    const prefPanelPath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'PreferenceManagementPanel.tsx'
    );
    const prefContent = fs.readFileSync(prefPanelPath, 'utf8');
    assert.ok(
      prefContent.includes('role="tablist"'),
      'Preference tabs container must use role="tablist"'
    );
    assert.ok(
      prefContent.includes('role="tab"') && prefContent.includes('aria-selected='),
      'Preference tabs must expose role="tab" and aria-selected'
    );
    assert.ok(
      prefContent.includes('role="tabpanel"'),
      'Preference tab panels must expose role="tabpanel"'
    );
  });

  test('Keyboard Accessible Data Table Regions (WCAG 2.1.1 Keyboard Navigation)', () => {
    const tablePath = path.join(
      frontendSrc,
      'components',
      'substitution',
      'NutrientComparisonTable.tsx'
    );
    const tableContent = fs.readFileSync(tablePath, 'utf8');

    assert.ok(
      tableContent.includes('tabIndex={0}'),
      'Nutrient comparison scroll container must have tabIndex={0} for keyboard scrolling'
    );
    assert.ok(
      tableContent.includes('role="region"'),
      'Nutrient comparison scroll container must have role="region"'
    );
    assert.ok(
      tableContent.includes('aria-label='),
      'Nutrient comparison scroll container must have accessible aria-label'
    );
    assert.ok(
      tableContent.includes('scope="col"'),
      'Data table headers must specify scope="col"'
    );

    // Semantic trade_off_type coloring
    assert.ok(
      tableContent.includes('text-emerald-400') &&
      tableContent.includes('text-rose-400') &&
      tableContent.includes('tradeOffType'),
      'Table deltas must apply semantic favorable/adverse/neutral coloring'
    );
  });

  test('Reduced Motion and Global Focus Indicators (WCAG 2.2 AA SC 2.3.3 & 2.4.11)', () => {
    const cssPath = path.join(frontendSrc, 'index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert.ok(
      cssContent.includes('@media (prefers-reduced-motion: reduce)'),
      'CSS must implement @media (prefers-reduced-motion: reduce)'
    );

    const globalsPath = path.join(frontendSrc, 'app', 'globals.css');
    const globalsContent = fs.readFileSync(globalsPath, 'utf8');

    assert.ok(
      globalsContent.includes(':focus-visible'),
      'globals.css must specify global :focus-visible outline style'
    );
  });

  test('DishesPanel & HistoryPanel Modal Keyboard Accessibility', () => {
    const dishesPath = path.join(frontendSrc, 'components', 'panels', 'DishesPanel.tsx');
    const dishesContent = fs.readFileSync(dishesPath, 'utf8');

    assert.ok(
      dishesContent.includes('role="dialog"') && dishesContent.includes('aria-modal="true"'),
      'DishesPanel modals must have role="dialog" and aria-modal="true"'
    );
    assert.ok(
      dishesContent.includes("e.key === 'Escape'"),
      'DishesPanel modals must listen for Escape key'
    );

    const historyPath = path.join(frontendSrc, 'components', 'panels', 'HistoryPanel.tsx');
    const historyContent = fs.readFileSync(historyPath, 'utf8');

    assert.ok(
      historyContent.includes('role="dialog"') && historyContent.includes('aria-modal="true"'),
      'HistoryPanel picker modal must have role="dialog" and aria-modal="true"'
    );
    assert.ok(
      historyContent.includes("e.key === 'Escape'"),
      'HistoryPanel picker modal must listen for Escape key'
    );
  });
});

