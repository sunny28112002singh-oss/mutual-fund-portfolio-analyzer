import { available, isStale } from './calculate.js'

const disclosed = fund => available(fund) || Boolean(fund?.snapshot?.validation === 'verified' && fund.snapshot.noDirectEquity)

export function reviewPortfolio(rows) {
  if (!rows.length || rows.some(row => !Number.isFinite(row.amount) || row.amount <= 0)) return null
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  if (!Number.isFinite(total)) return null
  const stocks = new Map()
  const sectors = new Map()
  const dates = new Set()
  let covered = 0
  let equity = 0
  for (const row of rows) {
    if (!disclosed(row.fund)) continue
    const fraction = row.amount / total
    covered += fraction * 100
    dates.add(row.fund.snapshot.portfolioDate)
    for (const stock of row.fund.snapshot.holdings) {
      const weight = fraction * stock.weight
      if (!stocks.has(stock.isin)) stocks.set(stock.isin, { name: stock.name, isin: stock.isin, weight: 0, contributors: [] })
      const record = stocks.get(stock.isin)
      record.weight += weight
      if (weight > 0) record.contributors.push({ name: row.name, weight })
      sectors.set(stock.sector, (sectors.get(stock.sector) ?? 0) + weight)
      equity += weight
    }
  }
  return { total, covered, equity, dates: [...dates].sort(),
    stocks: [...stocks.values()].sort((a, b) => b.weight - a.weight),
    sectors: [...sectors].sort((a, b) => b[1] - a[1]),
    stale: rows.some(row => disclosed(row.fund) && (isStale(row.fund.snapshot.portfolioDate) || row.fund.check?.status === 'failed')),
  }
}

const snapshotLabel = fund => disclosed(fund) ?
  fund.snapshot.portfolioDate + (fund.snapshot.noDirectEquity ? ' · No direct equity reported' : '') :
  'Holdings unavailable'
const percent = n => (n > 0 && n < 0.005 ? '<0.01' : n.toFixed(2)) + '%'
const byId = id => document.getElementById(id)
const append = (parent, tag, value) => {
  const element = document.createElement(tag)
  element.textContent = value
  parent.append(element)
  return element
}

export function createPortfolio() {
  const rows = new Map()
  const body = byId('portfolio-positions')
  const outcome = byId('portfolio-outcome')
  const formatAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

  function table(title, headings, data) {
    if (!data.length) return
    append(outcome, 'h3', title)
    const wrapper = append(outcome, 'div', '')
    wrapper.className = 'table-scroll'
    wrapper.tabIndex = 0
    wrapper.setAttribute('role', 'region')
    wrapper.setAttribute('aria-label', title)
    const grid = append(wrapper, 'table', '')
    const header = grid.createTHead().insertRow()
    for (const name of headings) append(header, 'th', name).scope = 'col'
    const tbody = grid.createTBody()
    for (const values of data) {
      const tr = tbody.insertRow()
      for (const value of values) tr.insertCell().textContent = value
    }
  }

  function render() {
    byId('portfolio-empty').hidden = rows.size > 0
    byId('portfolio-inputs').hidden = !rows.size
    outcome.replaceChildren()
    const result = reviewPortfolio([...rows.values()])
    if (!result) {
      if (rows.size) append(outcome, 'p', 'Enter an amount above ₹0 for every fund to see your portfolio exposure.')
      return
    }
    append(outcome, 'p', formatAmount.format(result.total) + ' entered · ' + percent(result.covered) +
      ' in funds with verified holdings · ' + percent(result.equity) + ' in identified direct equity')
    if (result.covered < 99.999999) {
      append(outcome, 'p', 'Review funds with missing holdings first. Their allocation stays in the portfolio total and their stock and sector exposure is unknown.').className = 'callout'
    }
    if ([...rows.values()].some(row => row.fund?.snapshot?.method === 'secondary')) {
      const link = append(append(outcome, 'p', 'Secondary holdings source '), 'a', 'amcs.fund')
      link.href = 'https://amcs.fund/methodology#sources'
    }
    if (result.dates.length) append(outcome, 'p', 'Holdings dates ' + result.dates.join(', '))
    if (result.dates.length > 1 || result.stale) {
      append(outcome, 'p', 'Check disclosure dates and source status before acting on these figures. Some holdings may be out of date or from different months.').className = 'callout'
    }
    const shared = result.stocks.find(stock => stock.contributors.length > 1)
    if (shared) {
      append(outcome, 'p', 'Review ' + shared.name + ', your largest identified stock exposure held by more than one fund. It accounts for ' +
        percent(shared.weight) + ' of your entered portfolio. Check which funds contribute below.').className = 'callout'
    }
    if (result.sectors.length) {
      const [sector, weight] = result.sectors[0]
      append(outcome, 'p', 'Your largest identified sector is ' + sector + ' at ' + percent(weight) +
        ' of the entered portfolio. Review whether that exposure fits your intended allocation.')
    }
    table('Direct stock exposure', ['Company', 'ISIN', 'Portfolio weight', 'Contributing funds'],
      result.stocks.filter(stock => stock.weight > 0).map(stock => [stock.name, stock.isin, percent(stock.weight),
        stock.contributors.sort((a, b) => b.weight - a.weight).map(item => item.name + ' ' + percent(item.weight)).join(' · ')]))
    table('Direct sector exposure', ['Sector', 'Portfolio weight'], result.sectors.filter(([, weight]) => weight > 0)
      .map(([sector, weight]) => [sector, percent(weight)]))
  }

  return function add(entry) {
    const id = entry.fund?.snapshot?.method === 'secondary' ? entry.id : entry.fund?.id ?? entry.id
    if (rows.has(id)) {
      const existing = rows.get(id)
      if (entry.fund && !existing.fund) {
        existing.fund = entry.fund
        existing.dateCell.textContent = snapshotLabel(entry.fund)
        render()
      }
      existing.input.focus()
      return
    }
    const data = { name: entry.name, fund: entry.fund, amount: NaN }
    const tr = body.insertRow()
    tr.insertCell().textContent = entry.name
    data.dateCell = tr.insertCell()
    data.dateCell.textContent = snapshotLabel(entry.fund)
    const input = append(tr.insertCell(), 'input', '')
    input.type = 'number'
    input.min = '0.01'
    input.step = '0.01'
    input.inputMode = 'decimal'
    input.setAttribute('aria-label', 'Amount in rupees for ' + entry.name)
    input.addEventListener('input', () => { data.amount = input.valueAsNumber; render() })
    data.input = input
    const remove = append(tr.insertCell(), 'button', 'Remove')
    remove.type = 'button'
    remove.className = 'secondary'
    remove.setAttribute('aria-label', 'Remove ' + entry.name + ' from portfolio')
    remove.addEventListener('click', () => {
      rows.delete(id)
      tr.remove()
      render()
      byId('portfolio-title').focus()
    })
    rows.set(id, data)
    render()
    input.focus()
  }
}
