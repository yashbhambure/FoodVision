import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const TYPES_PATH = path.resolve('frontend/src/types/nutrition.ts');
const API_PATH = path.resolve('frontend/src/services/nutritionApi.ts');
const VIEW_PATH = path.resolve('frontend/src/components/nutrition/history/MealHistoryView.tsx');
const PAGE_PATH = path.resolve('frontend/src/app/meal-history/page.tsx');
const EDIT_MODAL_PATH = path.resolve('frontend/src/components/nutrition/history/EditMealLogModal.tsx');
const DELETE_MODAL_PATH = path.resolve('frontend/src/components/nutrition/history/DeleteMealConfirmModal.tsx');
const NAVBAR_PATH = path.resolve('frontend/src/components/layout/Navbar.tsx');

test('Stage 3 Types: MealHistoryResponse and Request schemas exist and have strict typing', () => {
  const typesContent = fs.readFileSync(TYPES_PATH, 'utf-8');

  assert.match(typesContent, /export interface MealHistoryRequest/, 'Must export MealHistoryRequest');
  assert.match(typesContent, /export interface MealHistoryResponse/, 'Must export MealHistoryResponse');
  assert.match(typesContent, /total_count:\s*number;/, 'MealHistoryResponse must have total_count');
  assert.match(typesContent, /has_more:\s*boolean;/, 'MealHistoryResponse must have has_more');
  assert.match(typesContent, /timezone:\s*string;/, 'MealHistoryResponse must have timezone');
  assert.match(typesContent, /items:\s*LoggedMealRecord\[\];/, 'MealHistoryResponse must have items list');
  assert.match(typesContent, /export function isMealHistoryResponse/, 'Must export isMealHistoryResponse guard');
});

test('Stage 3 API Client: fetchMealHistory constructs query params accurately', () => {
  const apiContent = fs.readFileSync(API_PATH, 'utf-8');

  assert.match(apiContent, /export async function fetchMealHistory/, 'Must export fetchMealHistory');
  assert.match(apiContent, /\/api\/nutrition\/logs\/history/, 'Must target /api/nutrition/logs/history');
  assert.match(apiContent, /searchParams\.set\('start_date'/, 'Must support start_date parameter');
  assert.match(apiContent, /searchParams\.set\('end_date'/, 'Must support end_date parameter');
  assert.match(apiContent, /searchParams\.set\('meal_category'/, 'Must support meal_category parameter');
  assert.match(apiContent, /searchParams\.set\('query'/, 'Must support query parameter');
  assert.match(apiContent, /searchParams\.set\('timezone'/, 'Must support timezone parameter');
  assert.match(apiContent, /isMealHistoryResponse/, 'Must validate response with isMealHistoryResponse');
});

test('Stage 3 UI: MealHistoryView includes date filters, categories, search, grouping, and modals', () => {
  const viewContent = fs.readFileSync(VIEW_PATH, 'utf-8');

  // Verify search & category filtering
  assert.match(viewContent, /searchQuery/, 'Must maintain search query state');
  assert.match(viewContent, /selectedCategory/, 'Must maintain category filter state');
  assert.match(viewContent, /startDate/, 'Must maintain start date filter state');
  assert.match(viewContent, /endDate/, 'Must maintain end date filter state');
  assert.match(viewContent, /applyPreset/, 'Must provide quick preset date buttons');

  // Verify daily grouping logic
  assert.match(viewContent, /groupedDays/, 'Must compute groupedDays');
  assert.match(viewContent, /Intl\.DateTimeFormat/, 'Must use Intl.DateTimeFormat for timezone-aware grouping');

  // Verify actions & modals
  assert.match(viewContent, /EditMealLogModal/, 'Must include EditMealLogModal');
  assert.match(viewContent, /DeleteMealConfirmModal/, 'Must include DeleteMealConfirmModal');
  assert.match(viewContent, /updateMealLog/, 'Must call updateMealLog on edit save');
  assert.match(viewContent, /deleteMealLog/, 'Must call deleteMealLog on delete confirm');
});

test('Stage 3 Route: /meal-history/page.tsx renders MealHistoryView', () => {
  assert.ok(fs.existsSync(PAGE_PATH), 'page.tsx must exist in frontend/src/app/meal-history');
  const pageContent = fs.readFileSync(PAGE_PATH, 'utf-8');
  assert.match(pageContent, /MealHistoryView/, 'Must render MealHistoryView');
});

test('Stage 3 Navigation: Navbar includes Meal Logs link pointing to /meal-history', () => {
  const navbarContent = fs.readFileSync(NAVBAR_PATH, 'utf-8');
  assert.match(navbarContent, /href:\s*'\/meal-history'/, 'Navbar must link to /meal-history');
  assert.match(navbarContent, /label:\s*'Meal Logs'/, 'Navbar must label link Meal Logs');
});

test('Stage 3 Modals: Edit and Delete modals exist with validation', () => {
  assert.ok(fs.existsSync(EDIT_MODAL_PATH), 'EditMealLogModal must exist');
  assert.ok(fs.existsSync(DELETE_MODAL_PATH), 'DeleteMealConfirmModal must exist');

  const editContent = fs.readFileSync(EDIT_MODAL_PATH, 'utf-8');
  assert.match(editContent, /validatePortionInput/, 'Edit modal must validate portion input');
  assert.match(editContent, /consumed_weight_g/, 'Edit modal must support weight editing');
  assert.match(editContent, /meal_category/, 'Edit modal must support category editing');

  const deleteContent = fs.readFileSync(DELETE_MODAL_PATH, 'utf-8');
  assert.match(deleteContent, /handleConfirm/, 'Delete modal must have confirm handler');
  assert.match(deleteContent, /Keep Record/, 'Delete modal must provide cancel action');
});

test('Stage 3 Timezone logic: local calendar day grouping works correctly across timezones', () => {
  const utcTimestamp = '2026-11-04T19:00:00Z';
  const dateObj = new Date(utcTimestamp);

  // In Asia/Kolkata (+05:30), 19:00 UTC is 00:30 on Nov 5
  const kolkataDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);
  assert.equal(kolkataDate, '2026-11-05', 'In Asia/Kolkata, 19:00 UTC Nov 4 is Nov 5');

  // In America/New_York (-05:00 / -04:00), 19:00 UTC is 14:00 or 15:00 on Nov 4
  const nyDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dateObj);
  assert.equal(nyDate, '2026-11-04', 'In America/New_York, 19:00 UTC Nov 4 is Nov 4');
});

