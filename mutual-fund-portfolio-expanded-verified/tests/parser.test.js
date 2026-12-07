import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import XLSX from 'xlsx'
import { monthEnd, normalizeSector, parseWorkbook, percentage, validIsin } from '../scripts/parser.js'
import { discover, discoverIndexedWorkbook, publishOutcome } from '../scripts/refresh.js'
import { schemes } from '../scripts/registry.js'

const [scheme] = schemes
const holdings = ['INE090A01021', 'INE040A01034', 'INE238A01034', 'INE062A01020', 'INE758T01015',
  'INE237A01036', 'INE123W01016', 'INE018A01030', 'INE397D01024', 'INE646L01027']
const rowsFor = () => [
  [scheme.name], ['Monthly Portfolio Statement as on October 31, 2026'],
  ['Name of the Instrument', 'ISIN', 'Industry / Rating', 'Quantity', 'Market/Fair Value', '% to Net Assets'],
  ['Equity & Equity Related'], ['(a) Listed / awaiting listing on Stock Exchanges'],
  ...holdings.map((isin, index) => ['Company ' + index, isin, 'Banks', 11, 750, index % 2 ? 0.075 : 7.5]),
  ['Subtotal', '', '', '', 7500, 75],
  ['Arbitrage'], ['Company 0', holdings[0], 'Banks', 1, 100, 1], ['Subtotal', '', '', '', 100, 1],
  ['(b) Units issued by REIT'], ['Property trust', 'INE040A01034', 'Realty', 100, 800, 8],
  ['Subtotal', '', '', '', 800, 8], ['Total', '', '', '', 8400, 84],
  ['Cash'], ['Grand Total', '', '', '', 10000, 100],
  ['Direct Growth'], ['Regular Growth'], ['IDCW'],
]
function workbook(rows = rowsFor()) {
  const sheet = XLSX.utils.aoa_to_sheet(rows)
  for (let row = 6; row <= 15; row++) {
    if (sheet['F' + row].v < 1) sheet['F' + row].z = '0.00%'
  }
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Fund')
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx' })
}

test('reads Excel percent formats and plain numeric percentages without guessing scale', () => {
  assert.equal(percentage({ v: 0.0825, z: '0.00%' }), 8.25)
  assert.equal(percentage({ v: 0.0825, z: '0.00' }), 0.0825)
  assert.equal(percentage({ v: 8.25, z: '0.00' }), 8.25)
  assert.equal(percentage({ v: '$0.00%' }), 0)
  assert.ok(Number.isNaN(percentage({ v: 'NIL' })))
})

test('verifies sections, excludes fund units, and combines genuinely separate positions', () => {
  const parsed = parseWorkbook(workbook(), scheme, '2026-10-31')
  assert.equal(parsed.holdings.length, 10)
  assert.equal(parsed.includedEquityWeight, 76)
  assert.equal(parsed.holdings.find(stock => stock.isin === holdings[0]).weight, 8.5)
  assert.equal(parsed.holdings[0].sector, 'Financial Services')
  assert.equal(normalizeSector('Custom unsupported classification'), 'Unclassified')
})

test('rejects duplicate sections, corrupt data, missing totals and wrong scheme or dates', () => {
  const rows = rowsFor()
  // Make the duplicate section reconcile so that the duplicate check is reached.
  rows[17] = ['Company 0', holdings[0], 'Banks', 11, 750, 7.5]
  rows[18] = ['Subtotal', '', '', '', 750, 7.5]
  assert.throws(() => parseWorkbook(workbook(rows), scheme), /Duplicate position/)
  const invalid = rowsFor()
  invalid[5][1] = 'INE090A01022'
  assert.equal(validIsin(invalid[5][1]), false)
  assert.throws(() => parseWorkbook(workbook(invalid), scheme), /Invalid equity position/)
  const incomplete = rowsFor()
  incomplete[15][4] = 7350
  assert.throws(() => parseWorkbook(workbook(incomplete), scheme), /does not reconcile/)
  assert.throws(() => parseWorkbook(workbook(), { ...scheme, name: 'Unrelated Fund' }), /identity/)
  assert.throws(() => parseWorkbook(workbook(), scheme, '2026-09-30'), /date mismatch/)
  assert.equal(monthEnd('31-Oct-26'), '2026-10-31')
  assert.equal(monthEnd('30-Oct-26'), null)
})

test('discovery checks newer months and preserves workbook revision URLs', () => {
  const older = 'https://files.hdfcfund.com/x/Monthly%20HDFC%20Flexi%20Cap%20Fund%20-%2031%20October%202026.xlsx'
  const newer = 'https://files.hdfcfund.com/x/Monthly%20HDFC%20Flexi%20Cap%20Fund%20-%2030%20November%202026.xlsx?VersionId=corrected'
  const page = '<script type="application/json">' + JSON.stringify([{ url: older }, { url: newer }]) + '</script>'
  assert.deepEqual(discover(page, scheme), [{ date: '2026-11-30', fileUrl: newer }])
  const nippon = schemes.find(item => item.source === 'nippon')
  const fortnight = '<a href="/NIMF-FORTNIGHTLY-PORTFOLIO-30-Nov-26.xls">Download</a>'
  const monthly = '<a href="/NIMF-MONTHLY-PORTFOLIO-31-Oct-26.xls">Download</a>'
  assert.equal(discover(fortnight + monthly, nippon)[0].date, '2026-10-31')
})

test('failure preserves snapshots, skips daily heartbeats and records recovery', () => {
  const snapshot = { sha256: 'old', fileUrl: 'https://example.test/month.xlsx', portfolioDate: '2026-10-31' }
  const ok = publishOutcome(undefined, snapshot, 'day 1')
  assert.deepEqual(publishOutcome(ok, snapshot, 'day 2'), ok)
  const failed = publishOutcome(ok, null, 'day 2', new Error('timeout'))
  assert.equal(failed.snapshot, snapshot)
  assert.deepEqual(failed.check, { status: 'failed', at: 'day 2' })
  assert.deepEqual(publishOutcome(failed, null, 'day 3', new Error('404')), failed)
  assert.equal(publishOutcome(failed, snapshot, 'day 4').check.status, 'ok')
  assert.equal(publishOutcome(undefined, null, 'day 4', new Error()).snapshot, null)
  const correction = publishOutcome(ok, { ...snapshot, sha256: 'new' }, 'day 5')
  assert.equal(correction.snapshot.sha256, 'new')
  assert.equal(correction.check.at, 'day 5')
})

test('committed dataset includes every registered scheme with source provenance', () => {
  const { version, funds } = JSON.parse(readFileSync(new URL('../public/data/holdings.json', import.meta.url)))
  assert.equal(version, 1)
  assert.ok(funds.length >= 10)
  assert.ok(new Set(funds.map(fund => fund.amc)).size >= 3)
  assert.deepEqual(funds.map(fund => fund.id), schemes.map(item => item.id))
  for (const fund of funds) {
    if (!fund.snapshot) continue
    assert.equal(fund.snapshot.validation, 'verified')
    assert.match(fund.snapshot.sha256, /^[a-f0-9]{64}$/)
    assert.ok(fund.snapshot.holdings.every(stock => validIsin(stock.isin) && stock.weight >= 0))
    assert.equal(new Set(fund.snapshot.holdings.map(stock => stock.isin)).size, fund.snapshot.holdings.length)
  }
})


test('a secondary discovery index can only direct refresh to an approved AMC workbook', () => {
  const axis = schemes.find(scheme => scheme.id === 'axis-mid')
  const fileUrl = 'https://www.axismf.com/reports/Monthly_Portfolio_31_10_2026_revision.xlsx'
  const data = {
    schemes: [{ name: axis.name, as_of: '2026-10-31' }],
    sources: ['https://unapproved.example/Monthly_Portfolio_31_10_2026.xlsx', fileUrl],
  }
  assert.deepEqual(discoverIndexedWorkbook(data, axis), [{ fileUrl, date: '2026-10-31' }])
  assert.throws(() => discoverIndexedWorkbook({ ...data, schemes: [] }, axis), /Scheme date missing/)
})
