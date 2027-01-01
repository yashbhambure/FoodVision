import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Navbar Layout, Responsive Breakpoints & Overflow Prevention Audit', () => {
  const rootDir = path.resolve(process.cwd());
  const navbarPath = path.join(rootDir, 'frontend', 'src', 'components', 'layout', 'Navbar.tsx');

  test('Navbar component file exists', () => {
    assert.ok(fs.existsSync(navbarPath), 'Navbar.tsx must exist');
  });

  const content = fs.readFileSync(navbarPath, 'utf8');

  test('All 13 Navigation Destinations are preserved with exact routes', () => {
    const requiredDestinations = [
      { href: '/', label: 'Overview' },
      { href: '/analyzer', label: 'Analyzer' },
      { href: '/discovery', label: 'Discovery' },
      { href: '/substitutions', label: 'Substitutions' },
      { href: '/nutrition', label: 'Nutrition' },
      { href: '/meal-planner', label: 'Planner' },
      { href: '/meal-plans', label: 'Saved' },
      { href: '/meal-history', label: 'Meal Logs' },
      { href: '/nutrition/insights', label: 'Analytics' },
      { href: '/dishes', label: 'My Dishes' },
      { href: '/history', label: 'History' },
      { href: '/insights', label: 'Insights' },
      { href: '/settings', label: 'Settings' },
    ];

    for (const dest of requiredDestinations) {
      assert.ok(
        content.includes(`href: '${dest.href}'`) || content.includes(`href: "${dest.href}"`),
        `Destination route ${dest.href} must be defined in Navbar.tsx`
      );
      assert.ok(
        content.includes(`label: '${dest.label}'`) || content.includes(`label: "${dest.label}"`),
        `Destination label "${dest.label}" must be defined in Navbar.tsx`
      );
    }
  });

  test('Navigation Priority Separation (Primary 6 vs Secondary 7)', () => {
    assert.ok(
      content.includes('primaryNavItems: NavItem[] = ['),
      'Navbar must define primaryNavItems for directly visible desktop links'
    );
    assert.ok(
      content.includes('secondaryNavItems: NavItem[] = ['),
      'Navbar must define secondaryNavItems for More dropdown'
    );
    for (const [group, count] of [['primaryNavItems', 6], ['secondaryNavItems', 7]]) {
      const items = content.split(group + ': NavItem[] = [')[1].split('];')[0];
      assert.equal((items.match(/href:/g) || []).length, count);
      assert.equal(content.split(group + '.map(').length - 1, 2, group + ' must render on mobile and desktop');
    }
  });

  test('Desktop "More" Dropdown Accessibility & State Attributes', () => {
    assert.ok(
      content.includes('id="more-menu-button"'),
      'More dropdown toggle button must have id="more-menu-button"'
    );
    assert.ok(
      content.includes('aria-expanded={moreMenuOpen}'),
      'More dropdown toggle button must bind aria-expanded'
    );
    assert.ok(
      content.includes('aria-haspopup="true"'),
      'More dropdown toggle button must expose aria-haspopup="true"'
    );
    assert.ok(
      content.includes('aria-controls="more-navigation-menu"'),
      'More dropdown toggle button must reference popup menu id'
    );
    assert.ok(
      content.includes('id="more-navigation-menu"'),
      'Dropdown popover container must have id="more-navigation-menu"'
    );
    assert.ok(
      content.includes('role="menu"'),
      'Dropdown popover container must have role="menu"'
    );
    assert.ok(
      content.includes('role="menuitem"'),
      'Secondary links inside dropdown popover must have role="menuitem"'
    );
  });

  test('Dismissal & Outside Click Handlers for Dropdown and Drawer', () => {
    // Escape key handling
    assert.ok(
      content.includes("e.key === 'Escape'") &&
        content.includes('setMobileMenuOpen(false)') &&
        content.includes('setMoreMenuOpen(false)'),
      'Navbar must dismiss both mobile drawer and more menu on Escape key'
    );

    // Outside click handling
    assert.ok(
      content.includes('handleClickOutside') &&
        content.includes('moreMenuRef.current') &&
        content.includes('setMoreMenuOpen(false)'),
      'Navbar must dismiss more menu when clicking outside'
    );

    // Route change auto-closing
    assert.ok(
      content.includes('setMobileMenuOpen(false)') &&
        content.includes('setMoreMenuOpen(false)') &&
        content.includes('if (menuPath !== pathname)') && content.includes('setMenuPath(pathname)'),
      'Navbar must close all open menus upon route change'
    );
  });

  test('Mobile & Tablet Navigation Drawer Accessibility (WCAG 2.2 AA)', () => {
    assert.ok(
      content.includes('id="mobile-navigation-drawer"'),
      'Mobile drawer must have id="mobile-navigation-drawer"'
    );
    assert.ok(
      content.includes('aria-label="Mobile navigation"'),
      'Mobile drawer must have aria-label="Mobile navigation"'
    );
    assert.ok(
      content.includes('aria-controls="mobile-navigation-drawer"'),
      'Mobile toggle button must bind aria-controls'
    );
    assert.ok(
      content.includes('aria-expanded={mobileMenuOpen}'),
      'Mobile toggle button must bind aria-expanded'
    );
  });

  test('Theme Toggle Button is Accessible and Independent', () => {
    assert.ok(
      content.includes('onClick={handleToggleTheme}'),
      'Theme toggle button must be connected to handleToggleTheme'
    );
    assert.ok(
      content.includes('aria-label={`Switch to ${activeTheme === \'dark\' ? \'light\' : \'dark\'} mode`}'),
      'Theme toggle must provide accessible label reflecting next state'
    );
    assert.ok(
      content.includes('min-h-[44px]') && content.includes('min-w-[44px]'),
      'Theme toggle button must satisfy WCAG 44x44px target requirement'
    );
  });

  test('Touch Target Compliance on Interactive Links', () => {
    assert.ok(
      content.includes('min-h-[44px] min-w-[44px] flex items-center'),
      'Primary links must satisfy 44x44px target bounds'
    );
    assert.ok(
      content.includes('min-h-[44px] w-full flex items-center'),
      'Mobile drawer items must satisfy 44px height bounds'
    );
  });
});

