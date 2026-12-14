import test from 'node:test';
import assert from 'node:assert/strict';
import { assessIngredient, assessIngredientList, splitIngredients } from '../src/lib/knowledge.js';
import { overview, materialStatus, auditReadiness, findByName } from '../src/lib/compliance.js';
import { sampleData } from '../src/lib/sample.js';

test('split nested ingredient list', () => {
  assert.deepEqual(splitIngredients('Ingredients: wheat flour, margarine (palm oil, E471), sugar.'), ['wheat flour', 'margarine (palm oil, E471)', 'sugar']);
});

test('assess ingredients', () => {
  assert.equal(assessIngredient('Gelatin').level, 'critical');
  assert.equal(assessIngredient('lemak babi').level, 'prohibited');
  assert.equal(assessIngredient('Rum essence').level, 'prohibited');
  assert.equal(assessIngredient('Halal rum flavour').level, 'critical');
  assert.equal(assessIngredient('Emulsifier (INS 471)').level, 'critical');
  assert.equal(assessIngredient('E 471').level, 'critical');
  assert.equal(assessIngredient('Garam').level, 'low');
  assert.equal(assessIngredient('Water').level, 'low');
  assert.equal(assessIngredient('Wine vinegar').level, 'critical');
  assert.equal(assessIngredient('Xanthan').level, 'unknown');
  assert.equal(assessIngredient('Hamburger bun').level, 'unknown');
  assert.equal(assessIngredient('air, garam').level, 'low');
});

test('list verdict', () => {
  const r = assessIngredientList('Sugar, wheat flour, E471, gelatin, salt');
  assert.equal(r.verdict, 'needs-certificates');
  assert.equal(assessIngredientList('water, salt').verdict, 'low-risk');
  assert.equal(assessIngredientList('flour, angciu').verdict, 'not-halal');
});

test('sample overview', () => {
  const today = new Date('2026-12-14T08:00:00Z');
  const { materials, products } = sampleData(today);
  const ov = overview({ materials, products, today });
  const st = Object.fromEntries(ov.materials.map((m) => [m.id, m.status]));
  assert.equal(st['m-yeast'], 'expired');
  assert.equal(st['m-sugar'], 'expiring');
  assert.equal(st['m-improver'], 'missing');
  assert.equal(st['m-rum'], 'prohibited');
  assert.equal(st['m-egg'], 'exempt');
  assert.equal(st['m-salt'], 'exempt');
  assert.equal(st['m-flour'], 'valid');
  const ps = Object.fromEntries(ov.products.map((p) => [p.id, p.status]));
  assert.equal(ps['p-bolu'], 'prohibited');
  assert.equal(ps['p-pudding'], 'expiring');
  assert.equal(ov.totals.productsAtRisk, 4);
  const a = auditReadiness({ materials, products, today });
  assert.ok(a.score < 100);
  console.log(JSON.stringify(ov.totals), a.score);
});

test('find by name', () => {
  const { materials } = sampleData();
  assert.equal(findByName(materials, 'gelatin')[0].id, 'm-gelatin');
});
