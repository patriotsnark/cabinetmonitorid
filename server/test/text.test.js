import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseNumber, locateQuote, numberInText } from '../src/ingest.js';
import { extractWithRules, groundItems } from '../src/ai.js';
import { toCsv } from '../src/reports.js';
import { indicators as I, criteria, dimensions } from '../data/methodology.js';
import { institutions } from '../data/institutions.js';
import * as roster from '../data/roster.js';
import { explain } from '../src/explain.js';
import { assess } from '../src/scoring.js';

const ind = I.map(([code, criterion_code, dimension_code, weight, method, params, unit, name_id, name_en], id) => ({ id, code, criterion_code, dimension_code, weight, method, params, name_id, name_en }));
const read = (l) => JSON.parse(fs.readFileSync(new URL(`../../shared/i18n/${l}.json`, import.meta.url)));

test('Indonesian and English number formats', () => {
  for (const [s, n] of [['98,75', 98.75], ['1.234.567', 1234567], ['1.234,5', 1234.5], ['1,234.5', 1234.5], ['98.75', 98.75], ['3.450', 3450], ['-2,5', -2.5], ['Rp 12.500.000', 12500000]]) assert.equal(parseNumber(s), n, s);
  assert.equal(parseNumber('abc'), null);
  assert.ok(numberInText(93.4, 'nilai IKPA 93,40 dari target')); assert.ok(!numberInText(94, 'nilai IKPA 93,40'));
});
test('quotes are matched to the right page', () => {
  const pages = [{ page: 1, text: 'Pendahuluan' }, { page: 2, text: 'Nilai  IKPA\nsebesar 93,40' }];
  assert.equal(locateQuote(pages, 'nilai IKPA sebesar 93,40', 1), 2);
  assert.equal(locateQuote(pages, 'nilai IKPA sebesar 95,00'), null);
  assert.equal(locateQuote(pages, 'IKPA'), null, 'too short to prove anything');
});
const doc = [{ page: 1, text: 'LAPORAN KINERJA 2025\nPagu anggaran sebesar Rp10,5 triliun dengan realisasi sebesar Rp10,1 triliun atau 98,20%.\nNilai IKPA target 95,00 realisasi 93,40\nNilai SAKIP memperoleh 78,25\nBPK memberikan opini Wajar Tanpa Pengecualian atas laporan keuangan.' }, { page: 2, text: 'Nilai IKPA target 95,00 realisasi 91,10\nKementerian berkomitmen menyelesaikan 100 sekolah paling lambat Desember 2026.' }];
test('built-in extractor finds KPIs, budget, commitments and inconsistencies', () => {
  const { items } = groundItems(extractWithRules({ pages: doc, indicators: ind }), doc, ind);
  const k = (kind, code) => items.filter((i) => i.kind === kind && (!code || i.indicator_code === code));
  assert.deepEqual(k('indicator', 'B2').map((i) => [i.target, i.actual, i.page]), [[95, 93.4, 1], [95, 91.1, 2]]);
  assert.equal(k('indicator', 'G3')[0].actual, 78.25);
  assert.equal(k('indicator', 'A1')[0].actual, 4);
  assert.equal(k('budget')[0].ceiling_idr, 10.5e12); assert.equal(k('budget')[0].computed_pct, 96.19);
  assert.equal(k('commitment')[0].due_on, '2026-12-31');
  assert.equal(k('inconsistency').length, 2, 'stated percentage differs, and IKPA has two values');
  assert.ok(k('missing')[0].codes.includes('A2'));
});
test('fabricated AI output is discarded before anyone sees it', () => {
  const ok = { kind: 'indicator', indicator_code: 'B2', actual: 93.4, target: 95, text_id: 'a', text_en: 'b', quote: 'Nilai IKPA target 95,00 realisasi 93,40', page: 1 };
  const cases = [ok, { ...ok, quote: 'Nilai IKPA realisasi 99,90 persen' }, { ...ok, actual: 99.9 }, { ...ok, target: 90 }, { ...ok, indicator_code: 'ZZ' }, { ...ok, kind: 'score' }, { kind: 'finding', finding_kind: 'achievement', text_id: 'Hebat', text_en: 'Great', quote: 'menteri terbaik sepanjang masa' }, { ...ok, indicator_code: 'A1', actual: 4 }, { ...ok, quote: undefined }];
  const r = groundItems(cases, doc, ind);
  assert.equal(r.items.filter((i) => ['indicator', 'finding'].includes(i.kind)).length, 1); assert.equal(r.discarded, 8);
});
test('both languages share the same keys and placeholders', () => {
  const a = read('id'), b = read('en'); assert.deepEqual(Object.keys(a), Object.keys(b));
  const v = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k in a) { assert.ok(a[k] && b[k]); assert.equal(v(a[k]), v(b[k]), k); }
});
test('classification names match the brief word for word', () => {
  const src = fs.readFileSync(new URL('../src/scoring.js', import.meta.url), 'utf8');
  for (const s of ['Outstanding Performance', 'Kinerja Sangat Unggul', 'Strong Performance', 'Kinerja Baik', 'Satisfactory Performance', 'Kinerja Cukup Baik', 'Below Expectations', 'Kinerja di Bawah Ekspektasi', 'Poor Performance', 'Kinerja Buruk', 'Insufficient Data', 'Data Tidak Memadai']) assert.ok(src.includes(`'${s}'`), s);
});
test('roster is internally consistent and fully sourced', () => {
  const names = roster.active.map((r) => r[0]), codes = new Set(institutions.map((i) => i.code));
  assert.equal(new Set(names).size, names.length);
  for (const r of roster.active) { assert.ok(codes.has(r[1]), r[1]); assert.ok(roster.sources[r[7]], r[0]); assert.match(r[5], /^\d{4}-\d\d-\d\d$/); }
  for (const r of roster.former) assert.ok(!names.includes(r[0]), `${r[0]} is both active and former`);
  const seats = [...roster.active, ...roster.concurrent].filter((r) => r[2] !== 'deputy').map((r) => r[1] + r[2]);
  assert.equal(new Set(seats).size, seats.length, 'one head per institution');
  for (const v of roster.vacancies) assert.ok(!seats.includes(v[0] + v[1]), 'vacant seat is not also filled');
});
test('explanations carry identical figures in both languages', () => {
  const values = new Map(ind.map((i) => [i.id, { id: i.id, target: 100, actual: i.method === 'scale' ? 4 : 77, baseline: i.method === 'lower' ? 150 : null }]));
  const cr = criteria.map(([code, weight, name_id, name_en]) => ({ code, weight, name_id, name_en }));
  const result = assess({ criteria: cr, indicators: ind, values, tenureDays: 300 });
  const e = explain({ name: 'X', period: { name_id: 'Tahun 2026', name_en: 'Year 2026' }, result, criteria: cr, indicators: ind });
  const digits = (s) => s.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g).map(Number).sort();
  assert.deepEqual(digits(e.id), digits(e.en)); assert.ok(!/[;\u2014]/.test(e.id + e.en));
});
test('CSV output neutralizes spreadsheet formulas', () => assert.ok(toCsv({ head: ['a'], rows: [['=HYPERLINK("x")'], ['ok']] }).includes(`"'=HYPERLINK(""x"")"`)));
