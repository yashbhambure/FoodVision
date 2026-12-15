import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const TYPES_PATH = path.resolve('frontend/src/types/nutrition.ts');
const API_PATH = path.resolve('frontend/src/services/nutritionApi.ts');
const INVENTORY_CARD_PATH = path.resolve('frontend/src/components/nutrition/privacy/DataInventoryCard.tsx');
const EXPORT_DIALOG_PATH = path.resolve('frontend/src/components/nutrition/privacy/ExportOptionsDialog.tsx');
const EXPORT_CARD_PATH = path.resolve('frontend/src/components/nutrition/privacy/ExportDataCard.tsx');
const RESET_DIALOG_PATH = path.resolve('frontend/src/components/nutrition/privacy/ResetNutritionProfileDialog.tsx');
const PURGE_DIALOG_PATH = path.resolve('frontend/src/components/nutrition/privacy/DeleteAllUserDataDialog.tsx');
const VIEW_PATH = path.resolve('frontend/src/components/nutrition/privacy/PrivacySettingsView.tsx');
const PAGE_PATH = path.resolve('frontend/src/app/settings/privacy/page.tsx');
const SETTINGS_PANEL_PATH = path.resolve('frontend/src/components/panels/SettingsPanel.tsx');

// ============================================================================
// 1. STAGE 6 TYPES & CONTRACTS
// ============================================================================

test('Stage 6 Types: Inventory, Export, Reset & Deletion schemas and type guards', () => {
  const content = fs.readFileSync(TYPES_PATH, 'utf-8');

  // Interfaces
  assert.match(content, /export interface PrivacyInventoryItem/, 'Must export PrivacyInventoryItem');
  assert.match(content, /export interface PrivacyInventoryResponse/, 'Must export PrivacyInventoryResponse');
  assert.match(content, /export interface ExportMetadata/, 'Must export ExportMetadata');
  assert.match(content, /export interface NutritionDataExportJSON/, 'Must export NutritionDataExportJSON');
  assert.match(content, /export type ExportFormat = 'json' \| 'csv';/, 'Must export ExportFormat');
  assert.match(content, /export type CsvExportSection = 'meal_logs' \| 'saved_plans' \| 'profile';/, 'Must export CsvExportSection');
  assert.match(content, /export interface ExportNutritionDataRequest/, 'Must export ExportNutritionDataRequest');
  assert.match(content, /export interface ResetProfileResponse/, 'Must export ResetProfileResponse');
  assert.match(content, /export interface DeleteAllUserDataRequest/, 'Must export DeleteAllUserDataRequest');
  assert.match(content, /export interface DeleteAllUserDataResponse/, 'Must export DeleteAllUserDataResponse');

  // Type Guards
  assert.match(content, /export function isPrivacyInventoryResponse/, 'Must export isPrivacyInventoryResponse');
  assert.match(content, /export function isNutritionDataExportJSON/, 'Must export isNutritionDataExportJSON');
  assert.match(content, /export function isResetProfileResponse/, 'Must export isResetProfileResponse');
  assert.match(content, /export function isDeleteAllUserDataResponse/, 'Must export isDeleteAllUserDataResponse');
});

// ============================================================================
// 2. STAGE 6 API CLIENT
// ============================================================================

test('Stage 6 API Client: Endpoints, query parameters, content types & guards', () => {
  const content = fs.readFileSync(API_PATH, 'utf-8');

  // fetchPrivacyInventory
  assert.match(content, /export async function fetchPrivacyInventory/, 'Must export fetchPrivacyInventory');
  assert.match(content, /\/api\/nutrition\/privacy\/inventory/, 'Must call /api/nutrition/privacy/inventory');
  assert.match(content, /isPrivacyInventoryResponse/, 'Must validate with isPrivacyInventoryResponse');

  // exportNutritionDataJson
  assert.match(content, /export async function exportNutritionDataJson/, 'Must export exportNutritionDataJson');
  assert.match(content, /\/api\/nutrition\/privacy\/export/, 'Must call /api/nutrition/privacy/export');
  assert.match(content, /format:\s*'json'/, 'Must specify format=json');
  assert.match(content, /isNutritionDataExportJSON/, 'Must validate with isNutritionDataExportJSON');

  // exportNutritionDataBlob (CSV & binary downloads)
  assert.match(content, /export async function exportNutritionDataBlob/, 'Must export exportNutritionDataBlob');
  assert.match(content, /headers:\s*\{\s*Accept:\s*fmt === 'csv'\s*\?\s*'text\/csv'/s, 'Must request text/csv for CSV exports');
  assert.match(content, /content-disposition/, 'Must parse content-disposition header for suggested filename');

  // resetNutritionProfile
  assert.match(content, /export async function resetNutritionProfile/, 'Must export resetNutritionProfile');
  assert.match(content, /\/api\/nutrition\/privacy\/reset-profile/, 'Must call /api/nutrition/privacy/reset-profile');
  assert.match(content, /method:\s*'POST'/, 'Must make POST request for reset');
  assert.match(content, /isResetProfileResponse/, 'Must validate with isResetProfileResponse');

  // deleteAllUserData
  assert.match(content, /export async function deleteAllUserData/, 'Must export deleteAllUserData');
  assert.match(content, /\/api\/nutrition\/privacy\/user-data/, 'Must call /api/nutrition/privacy/user-data');
  assert.match(content, /method:\s*'DELETE'/, 'Must make DELETE request for user data');
  assert.match(content, /confirmation_phrase:\s*confirmationPhrase/, 'Must pass confirmation_phrase in body');
  assert.match(content, /isDeleteAllUserDataResponse/, 'Must validate with isDeleteAllUserDataResponse');
});

// ============================================================================
// 3. UI COMPONENTS & ACCESSIBILITY
// ============================================================================

test('Stage 6 Component: DataInventoryCard transparency & architecture disclosure', () => {
  assert.ok(fs.existsSync(INVENTORY_CARD_PATH), 'DataInventoryCard.tsx must exist');
  const content = fs.readFileSync(INVENTORY_CARD_PATH, 'utf-8');

  assert.match(content, /inventory\??\.storage_type/, 'Must display storage type');
  assert.match(content, /inventory\.database_path/, 'Must disclose local SQLite database path');
  assert.match(content, /inventory\.profile_id/, 'Must display profile ID partition');
  assert.match(content, /Local Single-User Architecture Disclosure/, 'Must include local architecture disclosure');
  assert.match(content, /item\.record_count/, 'Must render count per data category');
  assert.match(content, /CATEGORY_ICONS/, 'Must map accessible category icons');
});

test('Stage 6 Component: ExportOptionsDialog format selection & dialog semantics', () => {
  assert.ok(fs.existsSync(EXPORT_DIALOG_PATH), 'ExportOptionsDialog.tsx must exist');
  const content = fs.readFileSync(EXPORT_DIALOG_PATH, 'utf-8');

  assert.match(content, /role="dialog"/, 'Must have accessible dialog role');
  assert.match(content, /aria-modal="true"/, 'Must have aria-modal attribute');
  assert.match(content, /aria-labelledby="export-options-title"/, 'Must have accessible dialog labelling');
  assert.match(content, /JSON Snapshot/, 'Must offer JSON export option');
  assert.match(content, /CSV Spreadsheet/, 'Must offer CSV export option');
  assert.match(content, /include_profile/, 'Must support profile inclusion toggle');
  assert.match(content, /include_meal_logs/, 'Must support meal logs inclusion toggle');
  assert.match(content, /include_saved_plans/, 'Must support saved plans inclusion toggle');
  assert.match(content, /include_analytics/, 'Must support analytics inclusion toggle');
  assert.match(content, /csvSection === 'meal_logs'/, 'Must offer meal_logs CSV dataset');
  assert.match(content, /csvSection === 'saved_plans'/, 'Must offer saved_plans CSV dataset');
  assert.match(content, /csvSection === 'profile'/, 'Must offer profile CSV dataset');
  assert.match(content, /Export Transparency:/, 'Must document null vs zero separation');
});

test('Stage 6 Component: ExportDataCard quick downloads & browser triggers', () => {
  assert.ok(fs.existsSync(EXPORT_CARD_PATH), 'ExportDataCard.tsx must exist');
  const content = fs.readFileSync(EXPORT_CARD_PATH, 'utf-8');

  assert.match(content, /Full JSON Snapshot/, 'Must feature Quick JSON export');
  assert.match(content, /Meal History \(CSV\)/, 'Must feature Quick CSV export');
  assert.match(content, /RFC 4180/, 'Must mention RFC 4180 standard');
  assert.match(content, /triggerBrowserDownload/, 'Must implement browser download trigger');
  assert.match(content, /ExportOptionsDialog/, 'Must integrate ExportOptionsDialog');
  assert.match(content, /Advanced Export Options/, 'Must provide button to open options modal');
});

test('Stage 6 Component: ResetNutritionProfileDialog warnings & preserved data disclosure', () => {
  assert.ok(fs.existsSync(RESET_DIALOG_PATH), 'ResetNutritionProfileDialog.tsx must exist');
  const content = fs.readFileSync(RESET_DIALOG_PATH, 'utf-8');

  assert.match(content, /role="dialog"/, 'Must have accessible dialog role');
  assert.match(content, /aria-modal="true"/, 'Must have aria-modal attribute');
  assert.match(content, /WHAT WILL BE RESET:/, 'Must clearly specify what will be reset');
  assert.match(content, /WHAT WILL BE PRESERVED:/, 'Must reassure user that logs & plans are preserved');
  assert.match(content, /Medical disclaimer status reset to unacknowledged/, 'Must disclose disclaimer status reset');
  assert.match(content, /Reset Profile Settings/, 'Must have confirm button with clear label');
});

test('Stage 6 Component: DeleteAllUserDataDialog high-friction confirmation & danger banner', () => {
  assert.ok(fs.existsSync(PURGE_DIALOG_PATH), 'DeleteAllUserDataDialog.tsx must exist');
  const content = fs.readFileSync(PURGE_DIALOG_PATH, 'utf-8');

  assert.match(content, /DELETE MY FOODVISION DATA/, 'Must enforce exact phrase DELETE MY FOODVISION DATA');
  assert.match(content, /role="dialog"/, 'Must have accessible dialog role');
  assert.match(content, /Permanent & Irreversible Action/, 'Must display danger warning');
  assert.match(content, /disabled=\{!isConfirmed \|\| isDeleting\}/, 'Must disable delete button until exact phrase matches');
  assert.match(content, /onExportBeforeDelete/, 'Must support pre-deletion backup export suggestion');
});

test('Stage 6 View & Routing: PrivacySettingsView, Page Route, and Settings Navigation', () => {
  assert.ok(fs.existsSync(VIEW_PATH), 'PrivacySettingsView.tsx must exist');
  assert.ok(fs.existsSync(PAGE_PATH), 'Page route frontend/src/app/settings/privacy/page.tsx must exist');

  const viewContent = fs.readFileSync(VIEW_PATH, 'utf-8');
  assert.match(viewContent, /DataInventoryCard/, 'Must render DataInventoryCard');
  assert.match(viewContent, /ExportDataCard/, 'Must render ExportDataCard');
  assert.match(viewContent, /ResetNutritionProfileDialog/, 'Must wire ResetNutritionProfileDialog');
  assert.match(viewContent, /DeleteAllUserDataDialog/, 'Must wire DeleteAllUserDataDialog');
  assert.match(viewContent, /100% Local SQLite/, 'Must document local SQLite architecture');
  assert.match(viewContent, /Zero Cloud Tracking/, 'Must guarantee zero cloud tracking');

  const pageContent = fs.readFileSync(PAGE_PATH, 'utf-8');
  assert.match(pageContent, /PrivacySettingsView/, 'Page must render PrivacySettingsView');

  const settingsContent = fs.readFileSync(SETTINGS_PANEL_PATH, 'utf-8');
  assert.match(settingsContent, /\/settings\/privacy/, 'SettingsPanel must link to /settings/privacy');
  assert.match(settingsContent, /Personal Nutrition Privacy, Data Export & Deletion/, 'SettingsPanel must display privacy section');
});
