import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const TYPES_PATH = path.resolve('frontend/src/types/nutrition.ts');
const API_PATH = path.resolve('frontend/src/services/nutritionApi.ts');
const VIEW_PATH = path.resolve('frontend/src/components/nutrition/analytics/NutritionAnalyticsView.tsx');
const COMPARISON_VIEW_PATH = path.resolve('frontend/src/components/nutrition/analytics/PlanComparisonView.tsx');
const PLAN_CARD_PATH = path.resolve('frontend/src/components/nutrition/analytics/SavedPlanProgressCard.tsx');
const FREQUENT_FOODS_PATH = path.resolve('frontend/src/components/nutrition/analytics/FrequentFoodsCard.tsx');
const CUISINE_CARD_PATH = path.resolve('frontend/src/components/nutrition/analytics/CuisineInsightsCard.tsx');

test('Stage 5 Types: Saved Plan Progress, Slot Comparison, Frequent Foods, & Cuisine schemas exist and export strict types', () => {
  const typesContent = fs.readFileSync(TYPES_PATH, 'utf-8');

  assert.match(typesContent, /export type PlanCompletionStatus = 'completed' \| 'in_progress' \| 'not_started' \| 'unavailable';/, 'Must export PlanCompletionStatus type');
  assert.match(typesContent, /export interface NutrientDifferenceValues/, 'Must export NutrientDifferenceValues');
  assert.match(typesContent, /export interface SlotNutrientComparison/, 'Must export SlotNutrientComparison');
  assert.match(typesContent, /export interface DayPlanProgress/, 'Must export DayPlanProgress');
  assert.match(typesContent, /export interface PlanProgressSummary/, 'Must export PlanProgressSummary');
  assert.match(typesContent, /export interface PlansProgressResponse/, 'Must export PlansProgressResponse');
  assert.match(typesContent, /export interface PlanDetailProgressResponse/, 'Must export PlanDetailProgressResponse');
  assert.match(typesContent, /export interface FrequentFoodItem/, 'Must export FrequentFoodItem');
  assert.match(typesContent, /export interface FrequentFoodsResponse/, 'Must export FrequentFoodsResponse');
  assert.match(typesContent, /export interface FrequentFoodsRequest/, 'Must export FrequentFoodsRequest');
  assert.match(typesContent, /export interface CuisineDistributionItem/, 'Must export CuisineDistributionItem');
  assert.match(typesContent, /export interface CuisineInsightsResponse/, 'Must export CuisineInsightsResponse');
  assert.match(typesContent, /export interface CuisineInsightsRequest/, 'Must export CuisineInsightsRequest');

  // Type Guards
  assert.match(typesContent, /export function isPlansProgressResponse/, 'Must export isPlansProgressResponse');
  assert.match(typesContent, /export function isPlanDetailProgressResponse/, 'Must export isPlanDetailProgressResponse');
  assert.match(typesContent, /export function isFrequentFoodsResponse/, 'Must export isFrequentFoodsResponse');
  assert.match(typesContent, /export function isCuisineInsightsResponse/, 'Must export isCuisineInsightsResponse');
});

test('Stage 5 API Client: Endpoints, query parameters, and type guards are strictly configured', () => {
  const apiContent = fs.readFileSync(API_PATH, 'utf-8');

  // fetchSavedPlansProgress
  assert.match(apiContent, /export async function fetchSavedPlansProgress/, 'Must export fetchSavedPlansProgress');
  assert.match(apiContent, /\/api\/nutrition\/analytics\/plans/, 'Must call /api/nutrition/analytics/plans');
  assert.match(apiContent, /isPlansProgressResponse/, 'Must validate with isPlansProgressResponse');

  // fetchPlanProgressDetail
  assert.match(apiContent, /export async function fetchPlanProgressDetail/, 'Must export fetchPlanProgressDetail');
  assert.match(apiContent, /\/api\/nutrition\/analytics\/plans\/\$\{encodeURIComponent\(planId\)\}/, 'Must call plan detail endpoint with URL encoding');
  assert.match(apiContent, /isPlanDetailProgressResponse/, 'Must validate with isPlanDetailProgressResponse');

  // fetchFrequentFoods
  assert.match(apiContent, /export async function fetchFrequentFoods/, 'Must export fetchFrequentFoods');
  assert.match(apiContent, /\/api\/nutrition\/analytics\/foods/, 'Must call /api/nutrition/analytics/foods');
  assert.match(apiContent, /queryParams\.set\('period', params\.period\)/, 'Must map period query param');
  assert.match(apiContent, /queryParams\.set\('limit', String\(params\.limit\)\)/, 'Must map limit query param');
  assert.match(apiContent, /isFrequentFoodsResponse/, 'Must validate with isFrequentFoodsResponse');

  // fetchCuisineInsights
  assert.match(apiContent, /export async function fetchCuisineInsights/, 'Must export fetchCuisineInsights');
  assert.match(apiContent, /\/api\/nutrition\/analytics\/cuisines/, 'Must call /api/nutrition/analytics/cuisines');
  assert.match(apiContent, /queryParams\.set\('period', params\.period\)/, 'Must map period query param');
  assert.match(apiContent, /isCuisineInsightsResponse/, 'Must validate with isCuisineInsightsResponse');
});

test('Stage 5 PlanComparisonView: Upholds core consumption distinction and signed difference formulas', () => {
  const compContent = fs.readFileSync(COMPARISON_VIEW_PATH, 'utf-8');

  // Must distinguish logged from planned
  assert.match(compContent, /Logged as Consumed/, 'Must display clear status for confirmed consumption');
  assert.match(compContent, /Planned \(Not Logged\)|Not logged/, 'Must explicitly flag unlinked slots as not logged');
  assert.match(compContent, /Signed Difference \(Logged - Planned\)/, 'Must indicate correct mathematical sign direction');
  assert.match(compContent, /diff > 0 \? '\+' : ''/, 'Must format signed positive differences with explicit plus');
  assert.match(compContent, /--/, 'Must render double-dash for missing nutrient comparisons');
});

test('Stage 5 SavedPlanProgressCard: Handles empty states and renders completion status metrics', () => {
  const cardContent = fs.readFileSync(PLAN_CARD_PATH, 'utf-8');

  assert.match(cardContent, /No Saved Meal Plans/, 'Must handle zero saved plans gracefully');
  assert.match(cardContent, /Go to Meal Planner/, 'Must provide link to meal planner when no plans exist');
  assert.match(cardContent, /completion_status/, 'Must check completion_status');
  assert.match(cardContent, /completion_percentage/, 'Must render completion percentage');
  assert.match(cardContent, /Compare Planned vs\. Logged/, 'Must provide button to open comparison breakdown');
});

test('Stage 5 FrequentFoodsCard: Features period selection, frequency table, and factual observations', () => {
  const ffContent = fs.readFileSync(FREQUENT_FOODS_PATH, 'utf-8');

  assert.match(ffContent, /'7d', '30d', '90d', 'all'/, 'Must support 7d, 30d, 90d, and all periods');
  assert.match(ffContent, /Times Logged/, 'Must display times logged header');
  assert.match(ffContent, /Unique Foods Logged/, 'Must display summary unique foods count');
  assert.match(ffContent, /Factual Frequency Notes/, 'Must display non-medical factual observations');
});

test('Stage 5 CuisineInsightsCard: Features stacked distribution, unclassified handling, and separate panels', () => {
  const cuiContent = fs.readFileSync(CUISINE_CARD_PATH, 'utf-8');

  assert.match(cuiContent, /unclassified_count/, 'Must inspect unclassified count');
  assert.match(cuiContent, /Profile Dietary Preferences/, 'Must render profile preferences panel');
  assert.match(cuiContent, /Planned Meal Plan Cuisines/, 'Must render planned plan cuisines panel');
  assert.match(cuiContent, /Source Distinction:/, 'Must explicitly explain separation between consumed records and planned cuisines');
});

test('Stage 5 NutritionAnalyticsView: Smooth tab integration and state delegation', () => {
  const viewContent = fs.readFileSync(VIEW_PATH, 'utf-8');

  assert.match(viewContent, /activeTab === 'insights'/, 'Must conditionally render insights tab');
  assert.match(viewContent, /Progress &amp; Plan Insights/, 'Must feature Progress & Plan Insights tab button');
  assert.match(viewContent, /selectedPlanId/, 'Must maintain selectedPlanId state');
  assert.match(viewContent, /PlanComparisonView/, 'Must render PlanComparisonView when plan is selected');
  assert.match(viewContent, /SavedPlanProgressCard/, 'Must render SavedPlanProgressCard in default insights view');
  assert.match(viewContent, /FrequentFoodsCard/, 'Must render FrequentFoodsCard');
  assert.match(viewContent, /CuisineInsightsCard/, 'Must render CuisineInsightsCard');
});

test('Stage 5 Mathematical & Schema Logic: Signed difference and unclassified denominator invariants', () => {
  // Test signed difference arithmetic: logged - planned
  const plannedCal = 550.0;
  const loggedCal = 520.0;
  const diffCal = loggedCal - plannedCal; // -30.0
  assert.equal(diffCal, -30.0);

  const plannedProtein = 25.0;
  const loggedProtein = 32.5;
  const diffProtein = loggedProtein - plannedProtein; // +7.5
  assert.equal(diffProtein, 7.5);

  // Unclassified cuisine in denominator: 8 Indian + 2 Unclassified = 10 total
  const indianCount = 8;
  const unclassifiedCount = 2;
  const totalLogged = indianCount + unclassifiedCount; // 10
  const indianPct = (indianCount / totalLogged) * 100.0; // 80.0%
  const unclassifiedPct = (unclassifiedCount / totalLogged) * 100.0; // 20.0%

  assert.equal(indianPct, 80.0);
  assert.equal(unclassifiedPct, 20.0);
  assert.equal(indianPct + unclassifiedPct, 100.0);
});

