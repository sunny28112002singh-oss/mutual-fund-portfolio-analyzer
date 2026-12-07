import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseCatalogue } from '../scripts/catalogue.js'

const head = 'Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date'
const sample = [head, 'Open Ended Schemes(Equity Scheme)', 'Example Mutual Fund',
  '100001;INF001KXXXXX;-;Example Equity Fund;Direct Plan;Growth;10;04-Dec-2026',
  '100002;INF001KXXXXY;-;Example Equity Fund;Regular Plan;IDCW;9;04-Dec-2026',
  'Open Ended Schemes(Debt Scheme)',
  '100003;INF001KXXXXZ;-;Example Debt Fund;;;9;04-Dec-2026',
].join('\r\n')
test('AMFI catalogue groups plan codes and resolves an omitted header using an unambiguous official issuer', () => {
  const result = parseCatalogue(sample)
  assert.deepEqual(result.amcs, ['Example Mutual Fund'])
  assert.equal(result.schemes.length, 2)
  assert.deepEqual(result.schemes[1].codes, ['100001', '100002'])
  assert.deepEqual(result.schemes[1].options, ['Direct Plan Growth', 'Regular Plan IDCW'])
  assert.equal(Object.hasOwn(result.schemes[1], 'nav'), false)
  assert.throws(() => parseCatalogue(sample.replace('Scheme Code', 'Price')), /header changed/)
})
test('bundled directory covers thousands of scheme names with unique AMFI codes', () => {
  const catalogue = JSON.parse(readFileSync(new URL('../public/data/catalogue.json', import.meta.url)))
  assert.ok(catalogue.amcs.length >= 50)
  assert.ok(catalogue.schemes.length >= 3000)
  const codes = catalogue.schemes.flatMap(entry => entry.codes)
  assert.equal(new Set(codes).size, codes.length)
  assert.ok(catalogue.amcs.includes('UTI Mutual Fund'))
})
