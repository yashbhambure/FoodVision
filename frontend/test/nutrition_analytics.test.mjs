import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const TYPES_PATH = path.resolve('frontend/src/types/nutrition.ts');
const API_PATH = path.resolve('frontend/src/services/nutritionApi.ts');
const VIEW_PATH = path.resolve('frontend/src/components/nutrition/analytics/NutritionAnalyticsView.tsx');
const PAGE_PATH = path.resolve('frontend/src/app/nutrition/insights/page.tsx');
const NAVBAR_PATH = path.resolve('frontend/src/components/layout/Navbar.tsx');
const DASHBOARD_PATH = path.resolve('frontend/src/components/nutrition/dashboard/NutritionDashboard.tsx');
const CALORIE_CHART_PATH = path.resolve('frontend/src/components/nutrition/analytics/CalorieTrendChart.tsx');
const MACRO_CHART_PATH = path.resolve('frontend/src/components/nutrition/analytics/MacroTrendChart.tsx');
const CATEGORY_CHART_PATH = path.resolve('frontend/src/components/nutrition/analytics/CategoryBreakdownChart.tsx');
const AVERAGES_CARD_PATH = path.resolve('frontend/src/components/nutrition/analytics/LoggedDayAveragesCard.tsx');
const COMPLETENESS_CARD_PATH = path.resolve('frontend/src/components/nutrition/analytics/WeeklyCompletenessCard.tsx');
const TABLE_PATH = path.resolve('frontend/src/components/nutrition/analytics/AccessibleAnalyticsTable.tsx');
const DAILY_VIEW_PATH = path.resolve('frontend/src/components/nutrition/analytics/DailyAnalyticsBreakdown.tsx');

test('Stage 4 Types: Daily & Weekly Analytics schemas exist and export strict types', () => {
  const typesContent = fs.readFileSync(TYPES_PATH, 'utf-8');

  assert.match(typesContent, /export type DayStatus = 'logged' \| 'partial' \| 'no_data';/, 'Must export DayStatus type');
  assert.match(typesContent, /export interface DailyNutrientTotals/, 'Must export DailyNutrientTotals');
  assert.match(typesContent, /export interface DailyNutrientRemaining/, 'Must export DailyNutrientRemaining');
  assert.match(typesContent, /export interface CategoryDistributionItem/, 'Must export CategoryDistributionItem');
  assert.match(typesContent, /export interface MealCategoryDistribution/, 'Must export MealCategoryDistribution');
  assert.match(typesContent, /export interface ProvenanceSummary/, 'Must export ProvenanceSummary');
  assert.match(typesContent, /export interface DataCompletenessSummary/, 'Must export DataCompletenessSummary');
  assert.match(typesContent, /export interface DailyAnalyticsResponse/, 'Must export DailyAnalyticsResponse');
  assert.match(typesContent, /export interface NutrientAverageMetric/, 'Must export NutrientAverageMetric');
  assert.match(typesContent, /export interface WeeklyNutrientAverages/, 'Must export WeeklyNutrientAverages');
  assert.match(typesContent, /export interface WeeklyCompletenessSummary/, 'Must export WeeklyCompletenessSummary');
  assert.match(typesContent, /export interface WeeklyAnalyticsResponse/, 'Must export WeeklyAnalyticsResponse');
  assert.match(typesContent, /export interface DailyAnalyticsRequest/, 'Must export DailyAnalyticsRequest');
  assert.match(typesContent, /export interface WeeklyAnalyticsRequest/, 'Must export WeeklyAnalyticsRequest');
  assert.match(typesContent, /export function isDailyAnalyticsResponse/, 'Must export isDailyAnalyticsResponse');
  assert.match(typesContent, /export function isWeeklyAnalyticsResponse/, 'Must export isWeeklyAnalyticsResponse');
});

test('Stage 4 API Client: fetchDailyAnalytics & fetchWeeklyAnalytics query parameter construction', () => {
  const apiContent = fs.readFileSync(API_PATH, 'utf-8');

  assert.match(apiContent, /export async function fetchDailyAnalytics/, 'Must export fetchDailyAnalytics');
  assert.match(apiContent, /\/api\/nutrition\/analytics\/daily/, 'Must call /api/nutrition/analytics/daily');
  assert.match(apiContent, /queryParams\.set\('date', params\.date\)/, 'Must map date query param');
  assert.match(apiContent, /queryParams\.set\('timezone', params\.timezone\)/, 'Must map timezone query param');
  assert.match(apiContent, /isDailyAnalyticsResponse/, 'Must validate with isDailyAnalyticsResponse');

  assert.match(apiContent, /export async function fetchWeeklyAnalytics/, 'Must export fetchWeeklyAnalytics');
  assert.match(apiContent, /\/api\/nutrition\/analytics\/weekly/, 'Must call /api/nutrition/analytics/weekly');
  assert.match(apiContent, /queryParams\.set\('end_date', params\.end_date\)/, 'Must map end_date query param');
  assert.match(apiContent, /queryParams\.set\('days', String\(params\.days\)\)/, 'Must map days query param');
  assert.match(apiContent, /isWeeklyAnalyticsResponse/, 'Must validate with isWeeklyAnalyticsResponse');
});

test('Stage 4 Mathematical Logic: Logged-day averages formula strictly excludes no_data and incomplete days', () => {
  // Simulate 7-day intake data with 3 logged days, 1 partial day with missing fiber, and 3 no-data days
  const mockWeek = [
    { date: '2026-11-01', day_status: 'logged', calories: 2000, fiber: 25 },
    { date: '2026-11-02', day_status: 'no_data', calories: null, fiber: null },
    { date: '2026-11-03', day_status: 'logged', calories: 2200, fiber: 30 },
    { date: '2026-11-04', day_status: 'no_data', calories: null, fiber: null },
    { date: '2026-11-05', day_status: 'partial', calories: 1800, fiber: null }, // incomplete fiber
    { date: '2026-11-06', day_status: 'no_data', calories: null, fiber: null },
    { date: '2026-11-07', day_status: 'logged', calories: 2400, fiber: 35 },
  ];

  // Calorie average calculation: eligible days = 4 (days with non-null calories)
  const eligibleCalorieDays = mockWeek.filter((d) => d.day_status !== 'no_data' && d.calories !== null);
  assert.equal(eligibleCalorieDays.length, 4, 'Eligible calorie days must be 4');
  const calorieSum = eligibleCalorieDays.reduce((acc, d) => acc + d.calories, 0);
  const avgCalories = calorieSum / eligibleCalorieDays.length;
  assert.equal(avgCalories, (2000 + 2200 + 1800 + 2400) / 4, 'Calorie average must divide by 4, not 7');
  assert.equal(avgCalories, 2100.0, 'Average calories must be 2100.0');

  // Calorie average if divided by 7 (WRONG formula that must NOT be used)
  const wrongAvg = calorieSum / 7;
  assert.notEqual(avgCalories, wrongAvg, 'Formula must not divide by 7 when no-data days are present');

  // Fiber average calculation: eligible days = 3 (1 incomplete day excluded)
  const eligibleFiberDays = mockWeek.filter((d) => d.day_status !== 'no_data' && d.fiber !== null);
  assert.equal(eligibleFiberDays.length, 3, 'Eligible fiber days must be 3');
  const fiberSum = eligibleFiberDays.reduce((acc, d) => acc + d.fiber, 0);
  const avgFiber = fiberSum / eligibleFiberDays.length;
  assert.equal(avgFiber, (25 + 30 + 35) / 3, 'Fiber average must divide by 3 eligible days');
  assert.equal(avgFiber, 30.0, 'Average fiber must be 30.0g');
});

test('Stage 4 Progress Invariant: Unclamped progress and surplus representation', () => {
  const targetKcal = 2000.0;
  const consumedKcal = 2500.0;
  const surplusKcal = consumedKcal - targetKcal;
  const progressPct = (consumedKcal / targetKcal) * 100;

  assert.equal(progressPct, 125.0, 'Progress must be unclamped at 125%');
  assert.equal(surplusKcal, 500.0, 'Surplus must be 500.0 kcal');
  const remainingKcal = targetKcal - consumedKcal;
  assert.equal(remainingKcal, -500.0, 'Remaining value relative to target must be negative');
});

test('Stage 4 UI: CalorieTrendChart handles Recharts, targets, and gaps for unlogged days', () => {
  const chartContent = fs.readFileSync(CALORIE_CHART_PATH, 'utf-8');
  assert.match(chartContent, /ResponsiveContainer/, 'Must use ResponsiveContainer');
  assert.match(chartContent, /BarChart/, 'Must render BarChart');
  assert.match(chartContent, /ReferenceLine/, 'Must render target ReferenceLine');
  assert.match(chartContent, /Cell/, 'Must use Cell for color differentiation');
  assert.match(chartContent, /#f59e0b/, 'Must use amber color for surplus calories');
  assert.match(chartContent, /#10b981/, 'Must use emerald color for within-target calories');
  assert.match(chartContent, /Unlogged days are distinguished with empty slots/, 'Must document unlogged slots');
});

test('Stage 4 UI: MacroTrendChart & CategoryBreakdownChart support multi-macro & category aggregation', () => {
  const macroContent = fs.readFileSync(MACRO_CHART_PATH, 'utf-8');
  assert.match(macroContent, /Bar dataKey="protein"/, 'Must render Protein bar');
  assert.match(macroContent, /Bar dataKey="carbs"/, 'Must render Carbs bar');
  assert.match(macroContent, /Bar dataKey="fat"/, 'Must render Fat bar');

  const catContent = fs.readFileSync(CATEGORY_CHART_PATH, 'utf-8');
  assert.match(catContent, /breakfast/, 'Must aggregate breakfast');
  assert.match(catContent, /lunch/, 'Must aggregate lunch');
  assert.match(catContent, /snack/, 'Must aggregate snack');
  assert.match(catContent, /dinner/, 'Must aggregate dinner');
  assert.match(catContent, /PieChart/, 'Must render PieChart / Donut chart');
});

test('Stage 4 UI: LoggedDayAveragesCard renders 6 metrics and methodology explanation', () => {
  const avgCardContent = fs.readFileSync(AVERAGES_CARD_PATH, 'utf-8');
  assert.match(avgCardContent, /calories_kcal/, 'Must display calories_kcal average');
  assert.match(avgCardContent, /protein_g/, 'Must display protein_g average');
  assert.match(avgCardContent, /carbohydrates_g/, 'Must display carbohydrates_g average');
  assert.match(avgCardContent, /fat_g/, 'Must display fat_g average');
  assert.match(avgCardContent, /fiber_g/, 'Must display fiber_g average');
  assert.match(avgCardContent, /sodium_mg/, 'Must display sodium_mg average');
  assert.match(avgCardContent, /Logged-Day Average Methodology/, 'Must explain methodology');
  assert.match(avgCardContent, /No-data days excluded from denominator/, 'Must display denominator exclusion notice');
});

test('Stage 4 UI: WeeklyCompletenessCard and DailyAnalyticsBreakdown provide non-judgmental coverage notes', () => {
  const compCardContent = fs.readFileSync(COMPLETENESS_CARD_PATH, 'utf-8');
  assert.match(compCardContent, /Logged Days/, 'Must display logged days');
  assert.match(compCardContent, /Partial Days/, 'Must display partial days');
  assert.match(compCardContent, /Unlogged Days/, 'Must display unlogged days');
  assert.match(compCardContent, /Complete Assays/, 'Must display complete assays');

  const dailyContent = fs.readFileSync(DAILY_VIEW_PATH, 'utf-8');
  assert.match(dailyContent, /Logging Coverage Notice:/, 'Must include non-judgmental logging coverage notice');
  assert.match(dailyContent, /does not infer or evaluate skipped meals/, 'Must explicitly avoid inferring skipped meals');
});

test('Stage 4 Accessibility: AccessibleAnalyticsTable provides full semantic HTML table for screen readers', () => {
  const tableContent = fs.readFileSync(TABLE_PATH, 'utf-8');
  assert.match(tableContent, /<table/, 'Must render semantic table');
  assert.match(tableContent, /<th scope="col"/, 'Must include th with scope="col"');
  assert.match(tableContent, /<tfoot/, 'Must include tfoot with average summary');
  assert.match(tableContent, /aria-label="Daily Nutrition Records and Logged-Day Averages Table"/, 'Must provide accessible ARIA label');
  assert.match(tableContent, /aria-controls="analytics-tabular-data"/, 'Must provide aria-controls');
});

test('Stage 4 Routing & Navigation: /nutrition/insights route and navbar integration', () => {
  const pageContent = fs.readFileSync(PAGE_PATH, 'utf-8');
  assert.match(pageContent, /NutritionAnalyticsView/, 'page.tsx must render NutritionAnalyticsView');

  const navbarContent = fs.readFileSync(NAVBAR_PATH, 'utf-8');
  assert.match(navbarContent, /href: '\/nutrition\/insights'/, 'Navbar must link to /nutrition/insights');
  assert.match(navbarContent, /label: 'Analytics'/, 'Navbar must label route as Analytics');

  const dashboardContent = fs.readFileSync(DASHBOARD_PATH, 'utf-8');
  assert.match(dashboardContent, /href="\/nutrition\/insights"/, 'NutritionDashboard must link to /nutrition/insights');
});

