import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateProviderHoldings } from '../src/provider.js'

const entry = { name: 'Test Fund', amc: 'Test Mutual Fund', codes: ['124567'] }
const route = { slug: 'test-fund', amc: 'test', code: '124567' }
const now = new Date('2026-12-07T00:00:00Z')
const stock = { t: 'equity', isin: 'INE040A01034', name: 'HDFC Bank', cr: 80, pct: 8, sector: 'Financial Services' }
const repo = { t: 'repo', isin: 'TREPS', name: 'Repo', cr: 920, pct: 92 }
function payload(holdings = [stock, repo], equity = 8) {
  return { api: 'amcs.fund/api/v1', data: { holdings, scheme: { slug: 'test-fund', amc: 'test',
    amfi: 124567, as_of: '2026-10-31', aum: 1000, n: holdings.length, equity_pct: equity } } }
}

test('secondary holdings match the AMFI code and reconcile to the NAV denominator', () => {
  const fund = validateProviderHoldings(payload(), entry, route, now)
  assert.equal(fund.snapshot.includedEquityWeight, 8)
  assert.equal(fund.snapshot.holdings.length, 1)
  assert.equal(fund.snapshot.holdings[0].weight, 8)
  assert.equal(fund.snapshot.method, 'secondary')
  assert.equal(validateProviderHoldings(payload([repo], 0), entry, route, now).snapshot.noDirectEquity, true)
})

test('secondary source refuses invalid identity, incomplete holdings, bad weights and duplicates', () => {
  const invalid = payload()
  invalid.data.scheme.n = 3
  assert.throws(() => validateProviderHoldings(invalid, entry, route, now), /completeness/)
  assert.throws(() => validateProviderHoldings(payload(), entry, { ...route, code: '111111' }, now), /identity/)
  assert.throws(() => validateProviderHoldings(payload([{ ...stock, cr: 35 }]), entry, route, now), /position failed/)
  assert.throws(() => validateProviderHoldings(payload([stock, stock], 16), entry, route, now), /Duplicate/)
  assert.throws(() => validateProviderHoldings(payload([repo], 22), entry, route, now), /reconcile/)
})


test('a missing secondary scheme code can only use the indexed exact name within the matched AMC', () => {
  const response = payload()
  response.data.scheme.amfi = null
  response.data.scheme.name = 'Test Fund'
  const namedRoute = { slug: route.slug, amc: route.amc, name: 'testfund' }
  assert.equal(validateProviderHoldings(response, entry, namedRoute, now).snapshot.holdings.length, 1)
  response.data.scheme.name = 'Different Fund'
  assert.throws(() => validateProviderHoldings(response, entry, namedRoute, now), /identity/)
})
