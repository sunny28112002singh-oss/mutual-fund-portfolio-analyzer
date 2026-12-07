import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addFund, analyze, findFunds, isStale } from '../src/calculate.js'
import { exampleFunds } from '../src/example.js'
import { schemes } from '../scripts/registry.js'

test('weighted overlap adds the smaller weights and ranks the contributions', () => {
  const result = analyze(exampleFunds)
  assert.equal(result.highest.score, 9)
  assert.equal(result.highest.shared.length, 2)
  assert.deepEqual(result.highest.shared.map(stock => stock.contribution), [5, 4])
  assert.deepEqual(result.heldByAll.map(stock => stock.weights), [[8, 5], [4, 6]])
  assert.deepEqual(result.sectors[0], [['Financial Services', 8], ['Information Technology', 4]])
})

test('verified portfolios can have zero overlap while missing holdings cannot', () => {
  const [a, b] = structuredClone(exampleFunds)
  b.snapshot.holdings = [{ isin: 'other', name: 'Other Company', sector: 'Energy', weight: 3 }]
  const result = analyze([a, b])
  assert.equal(result.highest.score, 0)
  assert.equal(result.highest.shared.length, 0)
  assert.equal(result.heldByAll.length, 0)
  assert.deepEqual(result.stocks.find(stock => stock.isin === 'other').weights, [null, 3])
  assert.throws(() => analyze([a, { ...b, snapshot: null }]), /Holdings unavailable/)
})

test('mismatched portfolio months are surfaced independently of staleness', () => {
  const [a, b] = structuredClone(exampleFunds)
  b.snapshot.portfolioDate = '2026-09-30'
  assert.equal(analyze([a, b]).highest.mismatch, true)
  assert.equal(isStale(a.snapshot.portfolioDate, new Date('2026-12-10T18:29:59Z')), false)
  assert.equal(isStale(a.snapshot.portfolioDate, new Date('2026-12-10T18:30:00Z')), true)
})

test('search aliases resolve to one underlying scheme and cannot be selected twice', () => {
  const [a] = findFunds(schemes, 'HDFC Equity Fund – Direct Plan Growth')
  const [b] = findFunds(schemes, 'HDFC Flexi Cap Fund Regular IDCW')
  assert.equal(a.id, b.id)
  const selected = addFund([], { ...a, snapshot: exampleFunds[0].snapshot })
  assert.deepEqual(addFund(selected, { ...b, snapshot: exampleFunds[0].snapshot }), [a.id])
  assert.throws(() => analyze([exampleFunds[0], exampleFunds[0]]), /distinct/)
})

test('2, 3 and 10 funds generate the expected number of pairs', () => {
  const funds = Array.from({ length: 10 }, (_, i) => ({ ...exampleFunds[i % 2], id: String(i) }))
  for (const [n, count] of [[2, 1], [3, 3], [10, 45]]) {
    assert.equal(analyze(funds.slice(0, n)).pairs.length, count)
  }
  assert.throws(() => analyze([exampleFunds[0]]), /2–10/)
  assert.throws(() => analyze([...funds, { ...exampleFunds[0], id: '11' }]), /2–10/)
})


test('a disclosed zero-valued position still counts as a shared holding', () => {
  const [left, right] = structuredClone(exampleFunds)
  left.snapshot.holdings[0].weight = 0
  const result = analyze([left, right])
  assert.equal(result.highest.shared.length, 2)
  assert.equal(result.highest.score, 4)
  assert.equal(result.heldByAll.length, 2)
})
