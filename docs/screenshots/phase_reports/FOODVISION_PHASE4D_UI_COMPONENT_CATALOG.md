# FOODVISION AI — PHASE 4D UI COMPONENT CATALOG
## Unified Visual Food Discovery Interface Components

**Project:** FoodVision AI — Intelligent Food Understanding & Personalized Nutrition System  
**Phase:** Phase 4D — Unified Visual Food Discovery Interface  
**Framework:** Next.js 15 / React 19 / Tailwind CSS / TypeScript  
**Design Standard:** WCAG 2.2 Level AA / Mobile-First Responsive  

---

## 1. Overview & Architecture

Phase 4D establishes a unified visual food discovery suite at `/discovery`. The UI is organized into modular, reusable, accessible components located in `frontend/src/components/discovery/`.

### Core Design Principles:
- **Strict Metric Naming:** Similarity scores are strictly labeled **Visual Similarity** or **Cosine-based Visual Similarity Score** in $[-1.0, 1.0]$ or percentage format ($0.0\%$ to $100.0\%$). Zero references to "probability", "accuracy", or "Euclidean proximity".
- **Scientific Integrity:** Prominently displays the authoritative disclaimer: *"Visual similarity reflects ConvNeXt-Tiny visual feature proximity in the 768-dimensional embedding space. High similarity indicates visual appearance and compositional resemblance, but does NOT imply recipe, ingredient, or nutritional equivalence."*
- **Privacy Assurance:** User-uploaded query images are processed in-memory via FastAPI multipart streaming and never written to permanent disk storage.
- **Accessibility & Touch Standards:** All interactive buttons and controls meet WCAG 2.5.8 target size minimums ($\ge 44 \times 44$px). Modal dialogs adhere to WCAG 2.1.2 / 2.4.3 / 4.1.2 with focus management and Escape key dismissal. Tab navigation adheres to WAI-ARIA tablist/tab design patterns.

---

## 2. Component Inventory & Specification

### 2.1 DiscoveryHero (`DiscoveryHero.tsx`)
- **Purpose:** Engaging entry hero section introducing the visual discovery capabilities, architecture specifications, and primary navigation shortcuts.
- **Props:**
  ```typescript
  interface DiscoveryHeroProps {
    activeTab: 'gallery' | 'search' | 'explorer';
    onTabChange: (tab: 'gallery' | 'search' | 'explorer') => void;
    gallerySize?: number;
  }
  ```
- **Visual Features:**
  - Ambient radial background glow using CSS variables (`--accent-cyan`, `--accent-purple`).
  - Architecture capability pills: "160 Curated Dishes", "768-D Feature Embeddings", "Cosine Similarity Engine".
  - Quick mode toggle buttons with hover transitions and active gradient indicators.
- **Accessibility:** Header semantic hierarchy with `h1`, minimum 44px touch targets on buttons.

---

### 2.2 DiscoveryNavigation (`DiscoveryNavigation.tsx`)
- **Purpose:** Accessible sub-navigation bar switching between the three discovery modes (Explore Gallery, Visual Search, Food Explorer).
- **Props:**
  ```typescript
  interface DiscoveryNavigationProps {
    activeTab: 'gallery' | 'search' | 'explorer';
    onTabChange: (tab: 'gallery' | 'search' | 'explorer') => void;
    resultCount?: number;
  }
  ```
- **ARIA Semantics:**
  - Container uses `role="tablist"` with `aria-label="Discovery view navigation"`.
  - Buttons use `role="tab"`, `aria-selected="true|false"`, `aria-controls="discovery-panel-{id}"`.
  - Full keyboard navigation: Left/Right and Up/Down arrows cycle tabs; Home/End jump to first/last tab.
  - Interactive targets $\ge 44$px height.

---

### 2.3 DiscoveryFilters (`DiscoveryFilters.tsx`)
- **Purpose:** Filter controls for the reference gallery and Food Explorer.
- **Props:**
  ```typescript
  interface DiscoveryFiltersProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
    selectedCuisine: string;
    onCuisineChange: (cuisine: string) => void;
    selectedCategory: string;
    onCategoryChange: (category: string) => void;
    onReset: () => void;
    totalResults?: number;
  }
  ```
- **Controls:**
  - Text search with clear button.
  - Cuisine horizontal scrollable pill bar (Indian, Italian, Mexican, American, Japanese, Chinese, French, Thai, Spanish, etc.).
  - Category horizontal scrollable pill bar (Curry, Pasta, Pizza, Salad, Soup, Dessert, Breakfast, etc.).
  - Total dish counter and active filter reset button.

---

### 2.4 DiscoveryPagination (`DiscoveryPagination.tsx`)
- **Purpose:** Accessible pagination control for reference catalog browsing.
- **Props:**
  ```typescript
  interface DiscoveryPaginationProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    totalItems?: number;
    pageSize?: number;
    className?: string;
  }
  ```
- **Features:**
  - Previous / Next buttons with `disabled` state handling.
  - Page number calculation with ellipsis truncation (`1 … 4 5 6 … 8`).
  - Readout: "Showing X–Y of Z dishes".
  - All button targets meet `min-h-[44px]` and `min-w-[44px]`.

---

### 2.5 DiscoveryFoodCard (`DiscoveryFoodCard.tsx`)
- **Purpose:** Primary grid card displaying a reference gallery dish.
- **Props:**
  ```typescript
  interface DiscoveryFoodCardProps {
    item: DiscoveryCatalogItem;
    onSelect: (item: DiscoveryCatalogItem) => void;
  }
  ```
- **Features:**
  - Optimized 512×512 WebP image loading with smooth zoom on hover and graceful error fallback.
  - Cuisine and category overlaid badges.
  - USDA Verified indicator pill for validated nutrition profiles.
  - Calorie / portion preview snippet.
  - "Details" action button triggering the comprehensive detail modal.

---

### 2.6 DiscoveryGallery (`DiscoveryGallery.tsx`)
- **Purpose:** Responsive grid container displaying catalog items.
- **Props:**
  ```typescript
  interface DiscoveryGalleryProps {
    catalogData?: DiscoveryCatalogResponse | null;
    isLoading: boolean;
    error?: string | null;
    onRetry?: () => void;
    onPageChange: (page: number) => void;
    onSelectDish: (dish: DiscoveryCatalogItem) => void;
    onResetFilters?: () => void;
  }
  ```
- **Responsive Layout:**
  - Desktop ($\ge 1280$px): 4 columns
  - Desktop ($1024$–$1279$px): 3 columns
  - Tablet ($640$–$1023$px): 2 columns
  - Mobile ($< 640$px): 1 column
- **States:** Loading (`DiscoveryGridSkeleton`), Error (alert with retry), Empty (actionable message + reset filters), Populated (card grid + pagination).

---

### 2.7 ImageUploadZone (`ImageUploadZone.tsx`)
- **Purpose:** Drag-and-drop file upload zone for visual similarity search.
- **Props:**
  ```typescript
  interface ImageUploadZoneProps {
    onImageSelected: (file: File) => void;
    className?: string;
  }
  ```
- **Validation & Guardrails:**
  - Client-side size validation against 10 MB maximum.
  - Client-side MIME type verification: JPEG, PNG, WebP.
  - Clear, accessible error banner on invalid input.
  - Drag-over highlight styling with dashed border animation.
  - Keyboard trigger via Space/Enter key.

---

### 2.8 SearchPreview (`SearchPreview.tsx`)
- **Purpose:** Inspection and parameter tuning interface for staged query images.
- **Props:**
  ```typescript
  interface SearchPreviewProps {
    imageFile: File;
    onRemove: () => void;
    onSearch: (topK: number, similarityThreshold?: number | null) => void;
    isSearching: boolean;
  }
  ```
- **Controls:**
  - Image preview with file name and size.
  - Top-K slider ($1 \le K \le 20$, default 5).
  - Optional minimum similarity threshold checkbox and slider ($0.0 \le \text{threshold} \le 1.0$).
  - Primary CTA: "Find Visually Similar Dishes" with spinner animation during inference.

---

### 2.9 SimilarityResultCard (`SimilarityResultCard.tsx`)
- **Purpose:** Displays a single ranked similarity match from the reference gallery.
- **Props:**
  ```typescript
  interface SimilarityResultCardProps {
    result: VisualSimilarityResult;
    rank: number;
    onSelect: (dishId: string) => void;
  }
  ```
- **Visual Similarity Badge:**
  - Strictly labeled: **Visual Similarity** (or **Cosine-based Visual Similarity Score**).
  - Percentage and 4-decimal tooltip display.
  - Color-coded: emerald ($>80\%$), cyan ($65\%\text{--}80\%$), amber ($<65\%$).
- **Attribution:** Compact photographer and CC license string.
- **Action:** "Explore Dish Details" button ($\ge 44$px).

---

### 2.10 SimilarityResults (`SimilarityResults.tsx`)
- **Purpose:** Container for ranked search candidates.
- **Props:**
  ```typescript
  interface SimilarityResultsProps {
    response: VisualSimilarityResponse;
    queryImageFile: File;
    onReset: () => void;
    onSelectDish: (dishId: string) => void;
  }
  ```
- **Features:**
  - Header summary bar with query image thumbnail, total results, and server latency readout ($X\text{ ms}$).
  - Authoritative scientific notice regarding visual feature proximity vs recipe/nutritional equivalence.
  - Ranked list of `SimilarityResultCard` components.
  - "Search Another Image" button.

---

### 2.11 VisualSearchPanel (`VisualSearchPanel.tsx`)
- **Purpose:** State machine coordinating the visual similarity search workflow.
- **States Managed:**
  - `idle / upload`: Shows `ImageUploadZone`.
  - `staged / preview`: Shows `SearchPreview`.
  - `searching`: Displays animated skeleton with `aria-live="polite"`.
  - `results`: Renders `SimilarityResults`.
  - `error`: Renders dismissible error banner.

---

### 2.12 FoodExplorer (`FoodExplorer.tsx`)
- **Purpose:** Interactive catalog discovery workspace uniting cuisine filters, category pills, live text search, and paginated gallery browsing.

---

### 2.13 NutritionSummary (`NutritionSummary.tsx`)
- **Purpose:** Comprehensive macronutrient breakdown and provenance indicator.
- **Props:**
  ```typescript
  interface NutritionSummaryProps {
    nutrition?: NutritionSummaryType | null;
    serving?: ServingAssumptions | null;
    provenance?: string;
    className?: string;
  }
  ```
- **Badges & Elements:**
  - Provenance badge: `USDA Verified` (green) vs `Estimated Reference` (amber).
  - Serving description and net portion weight in grams.
  - Macronutrient cards: Calories (kcal), Protein (g), Carbohydrates (g), Fat (g), Dietary Fiber (g), Sodium (mg).

---

### 2.14 AttributionDetails (`AttributionDetails.tsx`)
- **Purpose:** Legal licensing and attribution display.
- **Props:**
  ```typescript
  interface AttributionDetailsProps {
    attribution?: AssetAttribution | null;
    className?: string;
    compact?: boolean;
  }
  ```
- **Provenance Information:**
  - Credited photographer / author.
  - License identifier with link to legal deed (e.g., CC BY 2.0, CC BY-SA 4.0, CC0).
  - Source repository link (Wikimedia Commons).
  - Verbatim mandatory attribution string.

---

### 2.15 DishDetailModal (`DishDetailModal.tsx`)
- **Purpose:** Full culinary and nutritional profile dialog.
- **Props:**
  ```typescript
  interface DishDetailModalProps {
    dishOrId: DiscoveryCatalogItem | DiscoveryDishDetails | string | null;
    onClose: () => void;
  }
  ```
- **Accessibility:**
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby="dish-detail-modal-title"`.
  - Escape key dismiss handler.
  - Focus trap with initial focus directed to the close button.
  - Body scroll lock during modal display.
  - Dismissible via close icon, backdrop click, or footer button.

---

### 2.16 DiscoverySkeleton (`DiscoverySkeleton.tsx`)
- **Purpose:** Smooth loading placeholders for cards, grids, and ranked results.
- **Components:** `DiscoveryCardSkeleton`, `DiscoveryGridSkeleton`, `SimilarityResultSkeleton`.
- **Accessibility:** Marked with `aria-hidden="true"` or `role="status"` with screen-reader text.

---

## 3. Integration & Global Routing

- **Route:** `frontend/src/app/discovery/page.tsx`
- **Navbar Entry:** Added to desktop and mobile navigation menus with `Compass` icon and `/discovery` link.
- **Theme Support:** Fully reactive to dark and light modes via CSS design tokens (`--color-bg`, `--color-surface-1`, `--color-surface-2`, `--color-text`, `--card-border`, `--accent-cyan`, `--accent-purple`).

