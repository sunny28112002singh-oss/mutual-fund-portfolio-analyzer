export const MAX_FUNDS = 10
const normalize = text => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
export const findFunds = (funds, query) => {
  const words = normalize(query).split(' ').filter(Boolean)
  return funds.filter(fund => [fund.name, fund.amc, fund.category, ...fund.aliases].some(label =>
    words.every(word => normalize(label).includes(word))))
}

export const available = fund => fund?.snapshot?.validation === 'verified' && fund.snapshot.holdings.length > 0
export const addFund = (ids, fund) => available(fund) && ids.length < MAX_FUNDS && !ids.includes(fund.id) ? [...ids, fund.id] : ids
export const isStale = (date, now = new Date()) => {
  if (!date) return true
  const [year, month] = date.split('-').map(Number)
  const deadline = Date.UTC(year, month + 1, 10, 18, 30)
  return now.getTime() >= deadline
}
const precise = n => Number(n.toFixed(8))

export function analyze(funds) {
  if (funds.length < 2 || funds.length > MAX_FUNDS || new Set(funds.map(fund => fund.id)).size !== funds.length) {
    throw new Error('Select 2–10 distinct funds.')
  }
  if (!funds.every(available)) throw new Error('Holdings unavailable')
  const stockMaps = funds.map(fund => new Map(fund.snapshot.holdings.map(stock => [stock.isin, stock])))
  const pairs = []
  for (const [i, left] of stockMaps.entries()) {
    for (let j = i + 1; j < funds.length; j++) {
      const shared = [...left.values()].flatMap(stock => {
        const right = stockMaps[j].get(stock.isin)
        if (!right) return []
        return [{ ...stock, left: stock.weight, right: right.weight, contribution: Math.min(stock.weight, right.weight) }]
      }).sort((a, b) => b.contribution - a.contribution || a.name.localeCompare(b.name))
      pairs.push({ i, j, shared, score: precise(shared.reduce((sum, stock) => sum + stock.contribution, 0)),
        mismatch: funds[i].snapshot.portfolioDate !== funds[j].snapshot.portfolioDate })
    }
  }
  const union = new Map()
  const sectors = funds.map((fund, index) => {
    const totals = new Map()
    for (const stock of fund.snapshot.holdings) {
      if (!union.has(stock.isin)) union.set(stock.isin, { ...stock, weights: Array(funds.length).fill(null) })
      union.get(stock.isin).weights[index] = stock.weight
      totals.set(stock.sector, precise((totals.get(stock.sector) ?? 0) + stock.weight))
    }
    return [...totals].sort((a, b) => b[1] - a[1])
  })
  const stocks = [...union.values()].sort((a, b) => a.name.localeCompare(b.name))
  const highest = pairs.reduce((best, pair) => pair.score > best.score ? pair : best)
  return { pairs, highest, stocks, sectors, heldByAll: stocks.filter(stock => stock.weights.every(weight => weight !== null)),
    mismatch: pairs.some(pair => pair.mismatch) }
}
