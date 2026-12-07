import './style.css'
import { addFund, analyze, available, findFunds, isStale, MAX_FUNDS } from './calculate.js'
import { createPortfolio } from './portfolio.js'
import { initCatalogue } from './catalogue.js'
import { exampleFunds } from './example.js'

const $ = id => document.getElementById(id)
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
const format = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct = value => value > 0 && value < 0.005 ? '<0.01%' : format.format(value) + '%'
const stockPct = value => value === 0 ? 'Zero-valued' : pct(value ?? 0)
const pp = value => pct(value).replace('%', ' pp')
const dateLabel = value => value ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(value)) : '—'
const link = (url, text) => {
  try {
    if (new URL(url).protocol === 'https:') return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + text + ' →</a>'
  } catch { /* Omit unavailable links. */ }
  return ''
}
const fundSearch = $('fund-search')
const list = $('fund-list')
let funds = []
let selected = []
let matches = []
let active = -1
let open = false
let resultMode = ''

const bar = (label, value) => '<div class="sector-row"><span>' + esc(label) + '</span><strong>' + esc(pct(value)) + '</strong><div class="track" aria-hidden="true"><i style="width:' + Math.min(value, 100) + '%"></i></div></div>'
const table = (heading, rows, label) => '<div class="table-scroll" tabindex="0" role="region" aria-label="' + esc(label) + '"><table><thead>' + heading + '</thead><tbody>' + rows + '</tbody></table></div>'
const cells = (values, header = false) => '<tr>' + values.map(value => header ? '<th scope="col">' + value + '</th>' : '<td>' + value + '</td>').join('') + '</tr>'
const empty = message => '<p class="empty">' + esc(message) + '</p>'
const badge = (message, warning = false) => '<span class="badge' + (warning ? ' warning' : '') + '">' + esc(message) + '</span>'
const getStatus = fund => !available(fund) ? ['Holdings unavailable'] :
  [fund.check?.status === 'failed' && 'Source check failed', isStale(fund.snapshot.portfolioDate) && 'Stale snapshot'].filter(Boolean)

function renderDisclosures() {
  if (!funds.length) {
    $('disclosures').innerHTML = empty('Holdings unavailable')
    return
  }
  $('disclosures').innerHTML = table(cells(['Scheme', 'Holdings date', 'Included equity', 'Last published check', 'Official disclosure'], true),
    funds.map(fund => {
      const snapshot = fund.snapshot
      const statuses = getStatus(fund)
      return cells(['<strong>' + esc(fund.name) + '</strong><div class="status-list">' + (statuses.length ? statuses.map(status => badge(status, true)).join(' ') : badge('Verified')) + '</div>',
        esc(dateLabel(snapshot?.portfolioDate)), snapshot ? esc(pct(snapshot.includedEquityWeight)) : '—', esc(dateLabel(fund.check?.at)),
        link(snapshot?.disclosureUrl, 'AMC listing') + (snapshot ? ' · ' + link(snapshot.fileUrl, 'Workbook') : '') + (snapshot?.discoveryUrl ? ' · ' + link(snapshot.discoveryUrl, 'Source index') : '') || '—'])
    }).join(''), 'Fund disclosures')
}

function renderSelected() {
  $('counter').textContent = selected.length + ' / ' + MAX_FUNDS + ' selected'
  $('analyze').disabled = selected.length < 2
  $('selected').hidden = !selected.length
  $('selected').innerHTML = selected.map(id => {
    const fund = funds.find(item => item.id === id)
    return '<button type="button" class="chip" data-remove="' + esc(id) + '" aria-label="Remove ' + esc(fund.name) + '">' + esc(fund.name) + ' <span aria-hidden="true">×</span></button>'
  }).join('')
  const quick = ['hdfc-flexi', 'ppfas-flexi', 'nippon-small'].map(id => funds.find(fund => fund.id === id)).filter(available)
  $('quick-picks').hidden = !quick.length
  $('quick-picks').innerHTML = '<span>QUICK ADD</span>' + quick.map(fund =>
    '<button type="button" data-add="' + esc(fund.id) + '" ' + (selected.includes(fund.id) || selected.length === MAX_FUNDS ? 'disabled' : '') + '>' +
    '<span aria-hidden="true">+</span> ' + esc(fund.name.replace(/ Fund$/, '')) + '</button>').join('')
}

function renderMatches() {
  matches = findFunds(funds.filter(available), fundSearch.value)
  list.hidden = !open
  fundSearch.setAttribute('aria-expanded', String(open))
  fundSearch.removeAttribute('aria-activedescendant')
  if (!open) return
  list.innerHTML = matches.map((fund, index) => {
    const chosen = selected.includes(fund.id)
    const disabled = chosen || selected.length === MAX_FUNDS
    return '<div id="option-' + index + '" role="option" aria-selected="' + (index === active) + '" aria-disabled="' + disabled +
      '" class="option" data-option="' + index + '"><strong>' + esc(fund.name) + '</strong><span>' + esc(fund.amc + ' · ' + fund.category) +
      (chosen ? ' · Already selected' : '') + '</span></div>'
  }).join('') || '<p class="empty" role="option" aria-disabled="true">No verified schemes match your search.</p>'
  if (active >= 0) {
    const option = $('option-' + active)
    fundSearch.setAttribute('aria-activedescendant', option.id)
    option.scrollIntoView({ block: 'nearest' })
  }
}

function hideResults() {
  $('results').hidden = true
  resultMode = ''
}

function selectFund(id) {
  const next = addFund(selected, funds.find(fund => fund.id === id))
  if (next === selected) return
  hideResults()
  selected = next
  open = false
  active = -1
  fundSearch.value = ''
  $('selector-status').textContent = selected.length === MAX_FUNDS ? 'Selection limit reached.' :
    selected.length === 1 ? 'Select one more fund to analyze overlap.' : ''
  renderSelected()
  renderMatches()
  fundSearch.focus()
  open = false
  renderMatches()
}

function renderResults(comparisonFunds, isExample = false) {
  const resultRoot = $('results')
  try {
    const { pairs, highest, stocks, sectors, heldByAll, mismatch } = analyze(comparisonFunds)
    resultMode = isExample ? 'example' : 'live'
    const names = comparisonFunds.map(fund => esc(fund.name))
    const weights = (rows, label, heading = true) => rows.length ? table(heading ? cells(['Company', 'Sector', ...names], true) : '',
      rows.map(stock => cells(['<strong>' + esc(stock.name) + '</strong><small>' + esc(stock.isin) + '</small>', esc(stock.sector),
        ...stock.weights.map(weight => esc(stockPct(weight)))] )).join(''), label) : empty('No stocks to display.')
    const pairIndex = (i, j) => pairs.findIndex(pair => pair.i === Math.min(i, j) && pair.j === Math.max(i, j))
    const pairButton = (index, body, attrs = '') => '<button type="button" data-pair="' + index + '" ' + attrs + '>' + body + '</button>'
    const summary = highest.shared[0]
    const headers = ['Fund', ...names.map((name, index) => '<abbr title="' + name + '">' + (index + 1) + '</abbr>')]
    const label = pair => names[pair.i] + ' and ' + names[pair.j] + ', ' + esc(pct(pair.score)) + ' overlap, ' + pair.shared.length + ' shared stocks'
    const grid = comparisonFunds.map((fund, i) => '<tr><th scope="row"><span class="fund-index">' + (i + 1) + '</span> ' + names[i] +
      '</th>' + comparisonFunds.map((_, j) => {
        if (i === j) return '<td class="diagonal">—</td>'
        const index = pairIndex(i, j)
        const pair = pairs[index]
        return '<td class="heat-cell">' + pairButton(index, '<strong>' + esc(pct(pair.score)) + '</strong><small>' + pair.shared.length + ' shared</small>',
          'class="heat level-' + Math.min(4, Math.floor(pair.score / 20)) + '" aria-pressed="false" aria-label="' + label(pair) + '"') + '</td>'
      }).join('') + '</tr>').join('')
    const notices = comparisonFunds.flatMap(fund => getStatus(fund).map(status => esc(fund.name + ' · ' + status)))
    resultRoot.innerHTML = `
      <section class="results-heading">
        <div>${isExample ? badge('Fictional example', true) : badge(comparisonFunds.some(fund => fund.snapshot.method === 'secondary') ? 'Includes validated secondary holdings' : 'Verified AMC disclosures')}<h2 id="results-title" tabindex="-1">Overlap analysis</h2></div>
        <span>${comparisonFunds.length} funds · ${pairs.length} ${pairs.length === 1 ? 'pair' : 'pairs'}</span>
      </section>
      ${isExample ? '<p class="callout">These fictional funds demonstrate the calculation.</p>' : ''}
      ${mismatch ? '<p class="callout">These funds report different portfolio months. Check the date shown for each fund before interpreting the overlap.</p>' : ''}
      ${!isExample && notices.length ? '<p class="callout">' + notices.join('<br>') + '</p>' : ''}
      <section class="metrics" aria-label="Highest-overlap pair">
        <div class="panel metric metric-emphasis"><span>Highest overlap</span><strong>${esc(pct(highest.score))}</strong><p>${names[highest.i]} + ${names[highest.j]}</p></div>
        <div class="panel metric"><span>Shared stocks in this pair</span><strong>${highest.shared.length}</strong><p>Unique equity ISINs</p></div>
        <div class="panel metric"><span>Largest contributor</span><strong class="company-metric">${summary ? esc(summary.name) : '—'}</strong><p>${summary ? esc(pp(summary.contribution)) + ' of weighted overlap' : 'No common stocks'}</p></div>
      </section>
      <section class="panel result-panel"><h3>Pairwise heatmap</h3><p>Choose any pair to see which stocks contribute to its overlap.</p>
        <div class="desktop-heat">${table(cells(headers, true), grid, 'Pairwise overlap heatmap')}</div>
        <div class="mobile-pairs">${pairs.map((pair, i) => pairButton(i, '<span>' + names[pair.i] + ' + ' + names[pair.j] +
          '</span><strong>' + esc(pct(pair.score)) + '</strong><small>' + pair.shared.length + ' shared stocks</small>', 'class="mobile-pair" aria-pressed="false"')).join('')}</div>
        <div id="pair-details" aria-live="polite"></div>
      </section>
      <section class="panel result-panel"><h3>Held by all selected funds</h3><p>${heldByAll.length} stocks appear in every selected fund.</p>${weights(heldByAll, 'Stocks held by all selected funds')}</section>
      <section class="panel result-panel"><div class="holdings-title"><div><h3>All holdings</h3><p>${stocks.length} distinct stocks across selected funds.</p></div>
        <div class="holdings-controls"><label>Find a stock<input id="holdings-search" type="search" placeholder="Company, ISIN or sector"></label>
        <label>Sort by<select id="holdings-sort"><option value="name">Company A–Z</option><option value="sector">Sector A–Z</option>
        ${names.map((name, i) => '<option value="' + i + '">' + name + ' (weight ↓)</option>').join('')}</select></label></div></div><div id="union"></div></section>
      <section class="panel result-panel"><h3>Sector exposure</h3><p>Funds can share sector exposure while holding different stocks. Weights are percentages of total scheme net assets.</p>
        <div class="sector-grid">${sectors.map((entries, i) => '<article class="sector-card"><h4>' + names[i] + '</h4>' +
          entries.map(([sector, weight]) => bar(sector, weight)).join('') + '</article>').join('')}</div></section>`

    function renderPair(index) {
      const pair = pairs[index]
      for (const button of resultRoot.querySelectorAll('[data-pair]')) button.setAttribute('aria-pressed', String(Number(button.dataset.pair) === index))
      const [left, right] = [comparisonFunds[pair.i], comparisonFunds[pair.j]]
      const facts = [left, right].map(fund => '<span><strong>' + esc(fund.name) + '</strong> · ' + esc(dateLabel(fund.snapshot.portfolioDate)) +
        ' · ' + esc(pct(fund.snapshot.includedEquityWeight)) + ' included equity ' + link(fund.snapshot.disclosureUrl, fund.snapshot.method === 'secondary' ? 'Secondary source' : 'Official disclosure') + '</span>').join('')
      $('pair-details').innerHTML = '<div class="pair-heading"><h4>' + names[pair.i] + ' × ' + names[pair.j] + '</h4><strong>' +
        esc(pct(pair.score)) + ' overlap</strong></div><div class="pair-facts">' + facts + '</div>' +
        (pair.mismatch ? '<p class="callout">Different portfolio months</p>' : '') +
        (pair.shared.length ? table(cells(['Company', 'Sector', names[pair.i], names[pair.j], 'Contribution'], true),
          pair.shared.map(stock => cells(['<strong>' + esc(stock.name) + '</strong><small>' + esc(stock.isin) + '</small>',
            esc(stock.sector), esc(stockPct(stock.left)), esc(stockPct(stock.right)), '<strong>' + esc(pp(stock.contribution)) + '</strong>'])).join(''),
          'Ranked shared holdings') : empty('No shared stocks in these verified portfolios.'))
    }
    function renderUnion() {
      const query = $('holdings-search').value.trim().toLowerCase()
      const sort = $('holdings-sort').value
      const rows = stocks.filter(stock => [stock.name, stock.isin, stock.sector].some(value => value.toLowerCase().includes(query)))
      if (sort !== 'name') rows.sort((a, b) => sort === 'sector' ? a.sector.localeCompare(b.sector) || a.name.localeCompare(b.name) :
        (b.weights[Number(sort)] ?? 0) - (a.weights[Number(sort)] ?? 0) || a.name.localeCompare(b.name))
      $('union').innerHTML = weights(rows, 'All holdings')
    }
    resultRoot.onclick = event => {
      const button = event.target.closest('[data-pair]')
      if (button) renderPair(Number(button.dataset.pair))
    }
    $('holdings-search').addEventListener('input', renderUnion)
    $('holdings-sort').addEventListener('change', renderUnion)
    renderPair(pairs.indexOf(highest))
    renderUnion()
    resultRoot.hidden = false
    $('results-title').focus()
  } catch (error) {
    resultRoot.innerHTML = '<p role="alert" class="callout">' + esc(error.message) + '</p>'
    resultRoot.hidden = false
  }
}

fundSearch.addEventListener('input', () => { active = -1; open = true; renderMatches() })
fundSearch.addEventListener('click', () => { open = true; renderMatches() })
fundSearch.addEventListener('keydown', event => {
  if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault()
    open = true
    const length = matches.length
    if (length) active = active < 0 ? (event.key === 'ArrowDown' ? 0 : length - 1) :
      (active + (event.key === 'ArrowDown' ? 1 : -1) + length) % length
    renderMatches()
  } else if (event.key === 'Enter' && open && matches[active]) {
    event.preventDefault()
    selectFund(matches[active].id)
  } else if (['Escape', 'Tab'].includes(event.key) && open) {
    if (event.key === 'Escape') event.preventDefault()
    open = false
    active = -1
    renderMatches()
  }
})
$('browse').addEventListener('click', () => { open = !open; active = -1; fundSearch.focus(); renderMatches() })
list.addEventListener('click', event => {
  const option = event.target.closest('[data-option]')
  if (option) selectFund(matches[Number(option.dataset.option)].id)
})
document.addEventListener('click', event => {
  if (open && !event.target.closest('.search-control')) { open = false; active = -1; renderMatches() }
})
$('quick-picks').addEventListener('click', event => {
  const button = event.target.closest('[data-add]')
  if (button) selectFund(button.dataset.add)
})
$('selected').addEventListener('click', event => {
  const button = event.target.closest('[data-remove]')
  if (!button) return
  selected = selected.filter(id => id !== button.dataset.remove)
  if (resultMode === 'live') hideResults()
  $('selector-status').textContent = selected.length < 2 ? 'Select at least two funds to analyze overlap.' : ''
  renderSelected()
  renderMatches()
  fundSearch.focus()
})
$('analyze').addEventListener('click', () => renderResults(selected.map(id => funds.find(fund => fund.id === id))))
$('example').addEventListener('click', () => renderResults(exampleFunds, true))
for (const anchor of document.querySelectorAll('a[href="#methodology"]')) {
  anchor.addEventListener('click', () => { $('methodology').open = true })
}
if (location.hash === '#methodology') $('methodology').open = true

async function init() {
  try {
    const response = await fetch(import.meta.env.BASE_URL + 'data/holdings.json', { signal: AbortSignal.timeout(12000) })
    if (!response.ok) throw new Error('Holdings unavailable')
    const data = await response.json()
    if (data.version !== 1 || !Array.isArray(data.funds)) throw new Error('Holdings unavailable')
    funds = data.funds
    const verified = funds.filter(available)
    fundSearch.disabled = !verified.length
    $('browse').disabled = !verified.length
    $('selector-status').textContent = verified.length ? 'Select at least two funds to analyze overlap.' : 'Holdings unavailable. Try reloading this page.'
    $('source-fact').textContent = verified.length ? verified.length + ' verified schemes across ' +
      new Set(verified.map(fund => fund.amc)).size + ' AMCs' : 'Holdings unavailable'
    renderSelected()
    renderMatches()
  } catch {
    $('selector-status').textContent = 'Holdings unavailable. Try reloading this page.'
    $('source-fact').textContent = 'Holdings unavailable'
  }
  renderDisclosures()
}
init().then(() => initCatalogue(funds, fund => {
  if (!funds.some(item => item.id === fund.id)) funds.push(fund)
  selectFund(fund.id)
}, createPortfolio()))
