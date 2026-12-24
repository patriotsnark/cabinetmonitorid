import test from 'node:test';
import assert from 'node:assert/strict';
import { assess, classify, normalize, overlapDays, round2 } from '../src/scoring.js';
import { criteria as C, indicators as I, dimensions as D } from '../data/methodology.js';
import { institutions } from '../data/institutions.js';

const criteria = C.map(([code, weight]) => ({ code, weight }));
const indicators = I.map(([code, criterion_code, dimension_code, weight, method, params], id) => ({ id, code, criterion_code, dimension_code, weight, method, params }));
const all = (score, skip = () => false) => new Map(indicators.filter((i) => !skip(i)).map((i) => {
  const v = { id: i.id, target: 100, actual: score };
  if (i.method === 'lower') return [i.id, { id: i.id, baseline: 100, target: 0, actual: 100 - score }];
  if (i.method === 'band') return [i.id, { id: i.id, actual: 60 + score * 0.35 }];
  if (i.method === 'scale') return [i.id, { id: i.id, actual: 4 }];
  return [i.id, v];
}));
const plain = indicators.map((i) => ({ ...i, method: 'higher', params: {} }));
const flat = (score, skip = () => false) => new Map(plain.filter((i) => !skip(i)).map((i) => [i.id, { id: i.id, target: 100, actual: score }]));

test('brief weights are exact and total 100', () => {
  assert.deepEqual(C.map((c) => c[1]), [25, 25, 15, 15, 10, 10]);
  assert.equal(C.reduce((s, c) => s + c[1], 0), 100);
});
test('indicator weights total 100 in every criterion', () => {
  for (const [code] of C) assert.equal(I.filter((i) => i[1] === code).reduce((s, i) => s + i[3], 0), 100, code);
});
test('each indicator sits in exactly one known dimension and all five are used', () => {
  const known = new Set(D.map((d) => d[0]));
  assert.ok(I.every((i) => known.has(i[2])));
  assert.equal(new Set(I.map((i) => i[2])).size, 5);
});
test('classification boundaries match the brief', () => {
  for (const [s, c] of [[100, 'outstanding'], [90, 'outstanding'], [89.99, 'strong'], [80, 'strong'], [79.99, 'satisfactory'], [70, 'satisfactory'], [69.99, 'below'], [60, 'below'], [59.99, 'poor'], [0, 'poor'], [null, 'insufficient']]) assert.equal(classify(s), c, String(s));
});
test('no score can fall between two bands', () => {
  for (let i = 0; i <= 100000; i++) classify(i / 1000);
  assert.equal(classify(89.994), 'strong'); assert.equal(classify(89.995), 'outstanding');
  assert.throws(() => classify(101)); assert.equal(round2(1.005), 1.01);
});
test('normalization covers every method', () => {
  const n = (o) => normalize(o);
  assert.equal(n({ method: 'higher', target: 80, actual: 40 }), 50);
  assert.equal(n({ method: 'higher', target: 80, actual: 200 }), 100);
  assert.equal(n({ method: 'higher', baseline: 50, target: 100, actual: 75 }), 50);
  assert.equal(n({ method: 'higher', actual: 75 }), null);
  assert.equal(n({ method: 'lower', target: 10, actual: 20 }), 50);
  assert.equal(n({ method: 'lower', target: 10, actual: 5 }), 100);
  assert.equal(n({ method: 'lower', baseline: 5, target: 0, actual: 1 }), 80);
  const band = { method: 'band', params: { low: 95, high: 100, floor: 60, ceil: 110 } };
  assert.equal(n({ ...band, actual: 97 }), 100); assert.equal(n({ ...band, actual: 77.5 }), 50); assert.equal(n({ ...band, actual: 105 }), 50); assert.equal(n({ ...band, actual: 10 }), 0);
  const scale = { method: 'scale', params: { levels: [{ value: 4, score: 100 }, { value: 3, score: 60 }] } };
  assert.equal(n({ ...scale, actual: 3 }), 60); assert.equal(n({ ...scale, actual: 9 }), null);
});
test('uniform evidence yields the same overall and dimension scores', () => {
  const r = assess({ criteria, indicators: plain, values: flat(83), tenureDays: 365 });
  assert.equal(r.overall, 83); assert.equal(r.classification, 'strong'); assert.equal(r.completeness, 100);
  for (const d of Object.values(r.dimensions)) assert.equal(d.score, 83);
});
test('hand-calculated weighted total', () => {
  const by = { policy: 80, outcome: 60, budget: 90, reform: 70, accountability: 100, alignment: 50 };
  const values = new Map(plain.map((i) => [i.id, { id: i.id, target: 100, actual: by[i.criterion_code] }]));
  assert.equal(assess({ criteria, indicators: plain, values, tenureDays: 365 }).overall, 74); // 20+15+13.5+10.5+10+5
});
test('a missing criterion blocks the score and weights are not redistributed', () => {
  const r = assess({ criteria, indicators: plain, values: flat(95, (i) => i.criterion_code === 'alignment'), tenureDays: 365 });
  assert.equal(r.overall, null); assert.equal(r.classification, 'insufficient'); assert.equal(r.completeness, 90);
  assert.equal(r.criteria.find((c) => c.code === 'policy').score, 95);
  assert.deepEqual(r.reasons.map((x) => x.criterion), ['alignment']);
});
test('coverage threshold is 60 percent of indicator weight', () => {
  const at = (codes) => assess({ criteria, indicators: plain, values: flat(80, (i) => i.criterion_code === 'policy' && !codes.includes(i.code)), tenureDays: 365 }).criteria[0];
  assert.equal(at(['P1', 'P2']).score, 80); assert.equal(at(['P1', 'P2']).coverage, 65);
  assert.equal(at(['P1', 'P3']).score, null); assert.equal(at(['P1', 'P3']).coverage, 55);
});
test('short or unknown tenure blocks the score', () => {
  assert.equal(assess({ criteria, indicators: plain, values: flat(90), tenureDays: 89 }).overall, null);
  assert.equal(assess({ criteria, indicators: plain, values: flat(90), tenureDays: 90 }).overall, 90);
  assert.equal(assess({ criteria, indicators: plain, values: flat(90), tenureDays: null }).reasons[0].code, 'tenure_unknown');
});
test('no evidence means insufficient, never zero', () => {
  const r = assess({ criteria, indicators, values: new Map(), tenureDays: 365 });
  assert.equal(r.overall, null); assert.equal(r.completeness, 0);
});
test('real methods stay inside 0 to 100', () => {
  for (const s of [0, 33, 77, 100]) { const r = assess({ criteria, indicators, values: all(s), tenureDays: 365 }); assert.ok(r.overall >= 0 && r.overall <= 100); }
});
test('wrong weights are refused', () => assert.throws(() => assess({ criteria: criteria.slice(1), indicators, values: new Map() })));
test('tenure overlap counts whole days', () => {
  assert.equal(overlapDays('2024-10-21', null, '2026-01-01', '2026-12-31'), 365);
  assert.equal(overlapDays('2026-10-01', null, '2026-01-01', '2026-12-31'), 92);
  assert.equal(overlapDays('2027-01-01', null, '2026-01-01', '2026-12-31'), 0);
  assert.equal(overlapDays(null, null, '2026-01-01', '2026-12-31'), null);
});
test('every institution adapts P2, O1 and O2 in both languages', () => {
  assert.equal(new Set(institutions.map((i) => i.code)).size, institutions.length);
  for (const i of institutions) { assert.deepEqual(Object.keys(i.slots), ['P2', 'O1', 'O2']); for (const s of Object.values(i.slots)) assert.ok(s.name_id && s.name_en && s.method && s.unit, i.code); }
});
