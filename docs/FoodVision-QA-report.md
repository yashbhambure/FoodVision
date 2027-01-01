# FoodVision AI functional test report

**Follow-up — The four reproducible defects were fixed and retested.** The original findings and [API inventory](FoodVision-API-checks.csv) below describe the pre-fix build.

| Fix | Verification |
|---|---|
| My Dishes export | The browser downloaded JSON. The isolated API returned both empty and populated exports, then restored a deleted test dish with its recipe. |
| Test-Time Augmentation | The switch stayed enabled after reload. The same pizza sample returned 90.7% on both Overview and Analyzer with augmentation enabled, compared with 90.4% in the original single-pass run. The API reported both inference modes on request. |
| History previews | A new 64-pixel thumbnail loaded after reload. Older expired previews use the existing placeholder. Preview data stays in the browser and is excluded from exports. Older previews are dropped first under storage pressure. |
| Meal photos | All three generated image URLs returned data. Opening the saved plan displayed all three 128-pixel images. Previously saved nested thumbnail paths are normalized on the client. |
| Navigation, colors and metrics | All 14 pages rendered at 1280 and 390 pixels without page-wide overflow or browser errors. The isolated server logged no 404s. All color-token and metric-registration checks passed. The card radius test now matches the 15 px design. |
| Vision and assistant | Both YOLO models ran in the project environment without fallback. The local assistant resolved a text-only pizza question to the catalog serving. Discovery's Margherita Pizza ID returned a general pizza recipe with a variant notice. |

The production build succeeded. The frontend suite passed 235 tests with zero lint findings. The full backend and legacy run passed 692 tests. A later targeted run passed 26 checks, including five new regression tests and the assistant changes. The two backend counts overlap. These checks used disposable data, with no live cloud prompts, physical camera capture or independent accuracy study.

## Original audit

## What to fix first

| Priority | How to reproduce | Observed behavior and likely cause | Acceptance check |
| --- | --- | --- | --- |
| High | Teach a dish, open My Dishes and click **Export JSON**. | The UI reports HTTP 404 and “Taught dish 'export' not found.” In `backend/main.py` the dynamic dish route at line 955 matches before the export route at line 1072. The same failure occurred with an empty library. | Register the literal route first. Export both empty and populated libraries, then re-import the downloaded file and verify recipes and example counts. |
| High | In Settings enable **Test-Time Augmentation**, navigate to Analyzer, run a sample and return to Settings. | The switch resets. Settings stores only page state in `frontend/src/app/settings/page.tsx` at line 12. Analyzer line 55 and `InferencePipeline.tsx` line 133 pass a fixed false value. The API separately returned both TTA and single-pass modes on request. | Share and persist the setting. Check the inference mode returned for both workflows with the switch on and off. |
| Medium | Analyze two samples, open Prediction History and reload. | Two history entries and a saved feedback label persisted, but both image previews had zero natural width. Analyzer stores temporary blob URLs in durable records. See `frontend/src/app/analyzer/page.tsx` lines 48–64 and `components/panels/HistoryPanel.tsx` lines 448–450. | Use a durable local thumbnail under the project's privacy policy, or an intentional placeholder when photos are not retained. Verify after closing and reopening the page. |
| Medium | Generate a one-day plan and reopen it under Saved Meal Plans. | All three meal photos returned 404. The planner prepends an asset URL to a path that already includes the directory. The filename alone returned 200. See `backend/services/meal_planner_service.py` lines 412–414. | Resolve thumbnails with the same helper as Discovery and verify generated and previously saved plans. |

## Page checks

Browser checks used the production frontend at 1280 × 720 and 390 × 844. All routes rendered without document-wide horizontal overflow in their initial states. Interactions were sampled primarily on desktop. The table combines browser checks with direct API calls for the same features.

| Page | Outcome | Evidence |
| --- | --- | --- |
| Overview | Working in tested flows | Expanded Top-1 details, switched theme and ran the pizza workflow. It reported Pizza at 90.4%. The random sample service returned data. |
| Analyzer | Partial | All six bundled samples matched their filenames. The API accepted explanations, regions, neighbors, features and contrast requests. A corrupted file returned 422. TTA is ignored by the UI. |
| Discovery | Working in tested flows | Searched for pizza, opened Aloo Gobi, saved a favorite and verified it after reload. Image similarity returned Margherita Pizza first for the pizza sample. |
| Substitutions | Working in tested flows | Filtering French fries for vegan alternatives returned Edamame and Falafel out of 11 candidates. Comparison and preference requests succeeded. |
| My Dishes | Partial | Teaching, adding examples, renaming, thumbnail retrieval, recipe save/read/delete and deletion worked. Import restored one dish from a test fixture. Browser export failed, preventing a true download-and-restore test. |
| Prediction History | Partial | Two records and feedback survived reload. The thumbnails broke. |
| Model Insights | Review needed | All eight sections opened. The project’s metric verification script flagged nine unregistered performance figures. Verify their sources before presenting the figures. |
| Nutrition | Working in tested flows | Changed the calorie target to 2,150. A 150 g Margherita Pizza entry contributed 372.9 kcal, displayed as 373. |
| Nutrition trends | Working in tested flows | Weekly, daily, plan progress and advanced insights showed the test meal and consistent rounded calories. |
| Meal History | Working in tested flows | The meal and its note appeared. Editing the weight to 100 g recalculated the result to 248.6 kcal. Deleting the entry succeeded. |
| Meal Planner | Partial | Generated single-meal, one-day, three-day and seven-day plans. Item replacement worked. Thumbnail URLs failed. |
| Saved Meal Plans | Partial | Saved, listed, reopened and deleted a plan. The same thumbnail defect appeared. |
| Settings | Partial | Theme persisted across reload, model status displayed and mobile navigation opened. TTA reset after navigation and reload. |
| Privacy & Data | Working in tested flows | Checked inventory, JSON and CSV export responses, profile reset and deletion against a separate test database. An incorrect confirmation was rejected and retained the test meal. The correct confirmation cleared it. |

## Automated checks and additional findings

- **Frontend** — 235 of 235 tests passed. TypeScript passed. Lint produced 158 warnings and zero errors, including 98 unused-variable warnings and 47 state updates inside effects.
- **Backend and legacy suites** — The first run passed 668 of 692 tests. A targeted rerun passed 10 Discovery checks after adding the missing asynchronous test runner and one origin check after restoring the default allowed origins. Two provider configuration checks and one offline recipe test passed under their expected settings. Across these runs 682 distinct tests passed and 10 remained unresolved. This is a combined result across configurations.
- **Five contrast failures** — The project’s token tests measured dark and light control borders at 2.06 and 2.38 against a target of 3, a dark panel border at 1.91 against 3, light success text at 4.07 against 4.5 and light error text at 4.38 against 4.5. Confirm the affected controls in context. These checks alone cannot establish whole-site accessibility compliance.
- **Five other test failures** — One metric-registration check flagged nine figures, including worked examples in `MetricCalculationsSection.tsx`. One geometry test expects 12 px while the current design uses 15 px. Two timezone tests place November 2026 records outside the seven-day test window. One masking test supplies a dummy string but expects a prefix and suffix unrelated to that input. The latter four appear to need test maintenance.
- **Static navigation** — The test server recorded 157 repeated 404 responses for Next.js prefetch files. For example, the browser requested `/analyzer/__next.analyzer.__PAGE__.txt` while the export contains `/analyzer/__next.analyzer/__PAGE__.txt`. Pages remained reachable. Check static serving and client-side transitions before release.
- **API coverage** — [All 86 documented method and path combinations](FoodVision-API-checks.csv) were exercised. 85 returned a successful HTTP response for at least one input. A success code alone does not validate every response field. For example, recipe lookup accepted `pizza` but returned 404 for the Discovery ID `dish_margherita_pizza_017`. Confirm which identifier callers should supply.

## Environment and limits

The browser used a copy of the production export with the app's API address pointed to an isolated local server. All write, reset, import and deletion tests used disposable records. No application source or user data was changed.

The project’s Python 3.12 environment lacks `ultralytics`, so detection and segmentation ran in whole-image fallback mode there. The running Python 3.13 app loaded both YOLO models and returned one pizza detection and one segmented region with no fallback. Its portion service returned one estimate. Six ingredients were inferred from a recipe and the model identified none visually on that sample. The sample verifies that the models ran. It cannot establish accuracy across other photos.

The running app reported Gemini as its provider. Checks covered provider discovery, local chat and reset, offline recipe generation and manual recipes. No live cloud prompts or images were sent. The local assistant returned an unidentified-food answer to a text-only pizza question without recognition context. Physical camera capture, real phone hardware, other browsers, cloud response quality and real-world portion accuracy remain unverified.
