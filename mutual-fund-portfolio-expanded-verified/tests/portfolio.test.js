import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reviewPortfolio } from '../src/portfolio.js'

const snapshot = (weight, portfolioDate) => ({ validation: 'verified', portfolioDate,
  holdings: [{ isin: 'INE040A01034', name: 'HDFC Bank', sector: 'Financial Services', weight }] })

test('portfolio exposures use the full entered value, including amounts with unknown holdings', () => {
  const review = reviewPortfolio([
    { name: 'Fund A', amount: 200, fund: { snapshot: snapshot(8, '2026-10-31') } },
    { name: 'Fund B', amount: 300, fund: { snapshot: snapshot(10, '2026-09-30') } },
    { name: 'Unverified fund', amount: 500 },
  ])
  assert.equal(review.total, 1000)
  assert.equal(review.covered, 50)
  assert.equal(review.equity, 4.6)
  assert.equal(review.stocks[0].contributors.length, 2)
  assert.equal(review.sectors[0][1], 4.6)
  assert.deepEqual(review.dates, ['2026-09-30', '2026-10-31'])
})

test('a portfolio with unknown holdings has no exposure rows and invalid amounts yield no result', () => {
  assert.deepEqual(reviewPortfolio([{ name: 'No data', amount: 100 }]).stocks, [])
  assert.equal(reviewPortfolio([{ amount: -100 }]), null)
  assert.equal(reviewPortfolio([{ amount: NaN }]), null)
})
