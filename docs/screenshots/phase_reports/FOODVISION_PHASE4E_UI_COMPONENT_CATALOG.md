# FoodVision AI — Phase 4E UI Component Catalog
## Intelligent Search, Advanced Filtering & Client-Side Personalization Components

**Document Version:** 1.0.0  
**Phase:** Phase 4E — Frontend Architecture  
**Date:** 2026-11-03  
**Status:** Complete & Verified  

---

## 1. Architectural Architecture & Component Hierarchy

Phase 4E introduces an intelligent visual and semantic discovery experience that seamlessly integrates with the 160-dish reference gallery, client-side preferences (`foodvision_discovery_preferences_v1`), and responsive accessibility standards.

```
DiscoveryPage (frontend/src/app/discovery/page.tsx)
 ├── DiscoveryHero (Phase 4D)
 ├── DiscoveryNavigation (Phase 4D)
 ├── DiscoveryGallery Tab
 │    ├── PersonalizedRecommendations (Phase 4E)
 │    ├── FavoriteDishes (Phase 4E)
 │    ├── RecentlyViewedDishes (Phase 4E)
 │    └── DiscoveryGallery (Curated 160-dish grid)
 ├── VisualSearch Tab
 │    └── VisualSearchPanel (Phase 4D)
 ├── FoodExplorer Tab (Phase 4E)
 │    └── FoodExplorer (Phase 4E Container)
 │         ├── DiscoverySearchBar (Phase 4E)
 │         │    └── SearchSuggestions (Phase 4E)
 │         ├── DiscoverySortControl (Phase 4E)
 │         ├── DiscoveryFilters (Phase 4D / Phase 4E updated)
 │         ├── DiscoveryAdvancedFilters (Phase 4E)
 │         ├── ActiveFilterChips (Phase 4E)
 │         └── DiscoveryGallery (Paginated filtered results)
 ├── DishDetailModal (Enhanced Phase 4E with favorite toggle & recents tracking)
 └── PersonalizationPanel (Phase 4E Preferences Management Modal)
```

---

## 2. Component Specifications

### 2.1 `DiscoverySearchBar`
- **Source File:** `frontend/src/components/discovery/DiscoverySearchBar.tsx`
- **Role:** Interactive search input supporting debounced keystroke handling, query clear action, real-time suggestion popup, and search execution.
- **Props Interface:**
  ```typescript
  interface DiscoverySearchBarProps {
    value: string;
    onChange: (query: string) => void;
    onSearchSubmit?: (query: string) => void;
    placeholder?: string;
    className?: string;
  }
  ```
- **Interactions:**
  - Debounced autocomplete suggestion fetching (250ms).
  - Clear button (Escape or direct click) resets query.
  - Enter key triggers immediate search submit and stores term in client-side recent searches.
- **Accessibility:**
  - `role="searchbox"`, `aria-label="Search food dishes and ingredients"`.
  - Minimum touch target for clear button is $\ge 44\text{px} \times 44\text{px}$.
  - Arrow navigation moves focus through suggestion list.

---

### 2.2 `SearchSuggestions`
- **Source File:** `frontend/src/components/discovery/SearchSuggestions.tsx`
- **Role:** Dropdown list displaying real-time autocomplete suggestions categorized by Dish, Ingredient, or Cuisine.
- **Props Interface:**
  ```typescript
  interface SearchSuggestionsProps {
    suggestions: SearchSuggestionItem[];
    isLoading?: boolean;
    onSelectSuggestion: (item: SearchSuggestionItem) => void;
    onClose: () => void;
  }
  ```
- **Accessibility:**
  - `role="listbox"`, `aria-label="Search suggestions"`.
  - Suggestion items have `role="option"` and `tabIndex={0}`.
  - Supports keyboard navigation (Up/Down arrows, Enter to select, Escape to close).

---

### 2.3 `DiscoverySortControl`
- **Source File:** `frontend/src/components/discovery/DiscoverySortControl.tsx`
- **Role:** Accessible dropdown selector allowing users to reorder search results by relevance, alphabetical name, calories, or protein.
- **Props Interface:**
  ```typescript
  interface DiscoverySortControlProps {
    currentSort: string;
    onSortChange: (sortKey: string) => void;
    className?: string;
  }
  ```
- **Available Options:**
  - `relevance`: Best Match
  - `name_asc`: Dish Name (A-Z)
  - `name_desc`: Dish Name (Z-A)
  - `calories_asc`: Calories (Low to High)
  - `calories_desc`: Calories (High to Low)
  - `protein_desc`: Protein (High to Low)
- **Accessibility:**
  - `aria-label="Sort dishes by"` on native select element.
  - Minimum height constraint `min-h-[44px]` for touch targets.

---

### 2.4 `DiscoveryAdvancedFilters`
- **Source File:** `frontend/src/components/discovery/DiscoveryAdvancedFilters.tsx`
- **Role:** Collapsible drawer offering multi-dimensional filtering across meal types, dietary tags, ingredient inclusion/exclusion, and numerical nutritional sliders (calories, protein, carbs, fat).
- **Props Interface:**
  ```typescript
  interface DiscoveryAdvancedFiltersProps {
    params: DiscoverySearchParams;
    onUpdateParams: (updates: Partial<DiscoverySearchParams>) => void;
    onResetAll: () => void;
    isOpen: boolean;
    onToggleOpen: () => void;
  }
  ```
- **Features & Safety Disclaimers:**
  - Ingredient-based discovery exclusions (dishes containing excluded ingredients are filtered out).
  - Prominent nutrition disclaimer: *"Nutritional values are calculated per 100g reference serving based on standardized culinary estimates."*
  - Includes quick reset action for clearing non-default bounds.
- **Accessibility:**
  - `aria-expanded` and `aria-controls` on drawer trigger button.
  - All range sliders and inputs have explicit associated labels and ARIA descriptors.

---

### 2.5 `ActiveFilterChips`
- **Source File:** `frontend/src/components/discovery/ActiveFilterChips.tsx`
- **Role:** Removable tag chips summarizing all currently active filter parameters, with one-click individual removals and a "Clear all" button.
- **Props Interface:**
  ```typescript
  interface ActiveFilterChipsProps {
    params: DiscoverySearchParams;
    onRemoveParam: (key: keyof DiscoverySearchParams) => void;
    onClearAll: () => void;
  }
  ```
- **Accessibility:**
  - Removable chips feature `aria-label="Remove filter: {label}"`.
  - Touch targets adhere to WCAG 2.2 AA $\ge 44\text{px}$ touch target requirement.

---

### 2.6 `PersonalizationPanel`
- **Source File:** `frontend/src/components/discovery/PersonalizationPanel.tsx`
- **Role:** Accessible modal dialog allowing users to manage dietary restrictions, preferred cuisines, health/wellness goals, and view/clear local discovery history.
- **Props Interface:**
  ```typescript
  interface PersonalizationPanelProps {
    isOpen: boolean;
    onClose: () => void;
    onPreferencesUpdated: (prefs: DiscoveryPreferences) => void;
  }
  ```
- **Privacy & Storage:**
  - Stored strictly in browser LocalStorage under `foodvision_discovery_preferences_v1`.
  - Zero server-side tracking, cookies, or account synchronization.
  - Features clear one-click "Reset all preferences" and "Clear browsing history" actions.
- **Accessibility:**
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby="personalization-modal-title"`.
  - Escape key listener, auto-focus management, and trapped focus handling.

---

### 2.7 `PersonalizedRecommendations`
- **Source File:** `frontend/src/components/discovery/PersonalizedRecommendations.tsx`
- **Role:** Banner displayed at the top of the Gallery tab surfacing dishes tailored to the user's client-side preferences with transparent, explainable match reasons.
- **Props Interface:**
  ```typescript
  interface PersonalizedRecommendationsProps {
    items: DiscoveryCatalogItem[];
    preferences: DiscoveryPreferences;
    onOpenPreferences: () => void;
    onSelectDish: (dish: DiscoveryCatalogItem) => void;
  }
  ```
- **Transparency Invariant:**
  - Every recommended dish card shows explicit tags explaining why it was surfaced (e.g. *"Matches your Indian cuisine preference"*, *"High Protein goal"*).
  - Never conflates visual similarity with preference matching.

---

### 2.8 `FavoriteDishes` & `RecentlyViewedDishes`
- **Source Files:**
  - `frontend/src/components/discovery/FavoriteDishes.tsx`
  - `frontend/src/components/discovery/RecentlyViewedDishes.tsx`
- **Role:** Horizontal scrollable carousels displaying user-saved favorites and recently inspected catalog items from browser storage.
- **Features:**
  - Instant removal/unfavoriting.
  - Graceful empty states when no items have been saved.
  - Safe hydration with client-side mount checks to prevent SSR hydration mismatches.

---

### 2.9 `FoodExplorer`
- **Source File:** `frontend/src/components/discovery/FoodExplorer.tsx`
- **Role:** Container component orchestrating the complete search, filter, and pagination experience for the `'explorer'` tab.
- **Props Interface:**
  ```typescript
  interface FoodExplorerProps {
    searchParams: DiscoverySearchParams;
    onUpdateSearchParams: (updates: Partial<DiscoverySearchParams>) => void;
    onRemoveFilterParam: (key: keyof DiscoverySearchParams) => void;
    onResetAllFilters: () => void;
    searchData?: DiscoveryCatalogResponse | null;
    isSearchLoading: boolean;
    searchError?: string | null;
    isAdvancedFiltersOpen: boolean;
    onToggleAdvancedFilters: () => void;
    onRetrySearch: () => void;
    onSelectDish: (dish: DiscoveryCatalogItem) => void;
  }
  ```

---

## 3. WCAG 2.2 AA Compliance Summary

| Requirement | Implementation Detail | Status |
|---|---|---|
| **SC 1.4.3 Contrast (Minimum)** | All text meets $\ge 4.5:1$ contrast against light and dark background tokens | PASS |
| **SC 2.1.1 Keyboard** | All interactive search bars, chips, modal dialogs, and sliders are fully operable via keyboard | PASS |
| **SC 2.4.3 Focus Order** | Modal dialogs trap focus logically and restore focus to triggering elements on close | PASS |
| **SC 2.4.7 Focus Visible** | Distinct 2px primary focus outlines on all focused controls | PASS |
| **SC 2.5.8 Target Size** | All interactive buttons, chips, and selects enforce $\ge 44\text{px} \times 44\text{px}$ touch targets | PASS |
| **SC 4.1.2 Name, Role, Value** | Proper ARIA roles (`searchbox`, `listbox`, `option`, `dialog`, `tabpanel`) throughout | PASS |

