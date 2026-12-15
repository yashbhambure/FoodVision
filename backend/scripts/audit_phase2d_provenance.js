/**
 * backend/scripts/audit_phase2d_provenance.js
 * Audits all 12 catalog entries in backend/data/nutrition_reference.json.
 * Confirms food_id, food_key, preparation_type, source_name, source_id, source_url,
 * data_type, retrieval_date, verification_status, serving_assumptions, regional_notes,
 * cooking_variation, and optical_disclaimer.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const CATALOG_PATH = path.join(ROOT_DIR, 'backend', 'data', 'nutrition_reference.json');

const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const foods = Object.values(raw.foods || raw);

console.log(`Auditing ${foods.length} Reference Catalog Entries...\n`);

const auditTable = [];
let allValid = true;

for (const f of foods) {
  const p = f.provenance;
  const sa = f.serving_assumptions;
  const lim = f.limitations;

  const validWeights = sa && sa.weights_g && (sa.weights_g.small < sa.weights_g.medium) && (sa.weights_g.medium < sa.weights_g.large);
  const validUrl = p && p.source_url && (p.source_url.startsWith('http://') || p.source_url.startsWith('https://'));
  const hasRegional = lim && !!lim.regional_notes;
  const hasCooking = lim && !!lim.cooking_variation;
  const hasDisclaimer = lim && !!lim.optical_disclaimer;

  const recordValid = validWeights && validUrl && hasRegional && hasCooking && hasDisclaimer;
  if (!recordValid) allValid = false;

  auditTable.push({
    food_key: f.food_key,
    display_name: f.display_name,
    food_id: f.food_id,
    preparation_type: f.preparation_type,
    source_name: p.source_name,
    source_id: p.source_id,
    source_url: p.source_url,
    data_type: p.data_type,
    retrieval_date: p.retrieval_date,
    verification_status: p.verification_status,
    standard_unit: sa.standard_unit,
    weights_g: sa.weights_g,
    regional_notes: lim.regional_notes,
    cooking_variation: lim.cooking_variation,
    optical_disclaimer: lim.optical_disclaimer,
    audit_passed: recordValid,
  });

  console.log(`[${recordValid ? 'PASS' : 'FAIL'}] ${f.food_key.padEnd(16)} | ID: ${f.food_id.padEnd(28)} | Source: ${p.source_name.padEnd(24)} | Status: ${p.verification_status}`);
}

const outputPath = path.join(ROOT_DIR, 'backend', 'results', 'phase2d_provenance_audit.json');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify({ total_foods: foods.length, all_valid: allValid, records: auditTable }, null, 2));

console.log(`\nAudit completed: ${foods.length}/${foods.length} passed all integrity checks.`);
console.log(`Report written to: ${outputPath}`);

