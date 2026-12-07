import { available } from './calculate.js'
import { createProviderLoader } from './provider.js'
import { equityScope } from './equity-scope.js'

const key = value => value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '')
const display = value => value.replace(/^[^(]+\(/, '').replace(/\)$/, '')
const $ = id => document.getElementById(id)
const perPage = 25

export async function initCatalogue(funds, addFund, addToPortfolio) {
  const search = $('catalogue-search')
  const amc = $('catalogue-amc')
  const status = $('catalogue-status')
  const scope = $('catalogue-scope')
  const previous = $('catalogue-prev')
  const next = $('catalogue-next')
  const count = $('catalogue-count')
  const results = $('catalogue-results')
  try {
    const [response, providerIndex] = await Promise.all([
      fetch(import.meta.env.BASE_URL + 'data/catalogue.json', { signal: AbortSignal.timeout(12000) }),
      fetch(import.meta.env.BASE_URL + 'data/provider-index.json', { signal: AbortSignal.timeout(3500) })
        .then(response => response.ok ? response.json() : null).catch(() => null),
    ])
    const links = providerIndex?.version === 1 ? providerIndex.links ?? {} : {}
    const loadHoldings = createProviderLoader()
    const notice = $('catalogue-notice')
    if (!response.ok) throw new Error('Could not load AMFI directory')
    const data = await response.json()
    if (data.version !== 1 || !Array.isArray(data.schemes) || !Array.isArray(data.amcs)) throw new Error('Invalid AMFI directory')
    const verified = new Map(funds.filter(available).map(fund => [key(fund.amc) + ':' + key(fund.name), fund]))
    const legacyNames = new Map()
    for (const fund of funds.filter(available)) {
      for (const name of fund.aliases) {
        const id = key(fund.amc) + ':' + key(name)
        if (legacyNames.has(id) && legacyNames.get(id) !== fund) legacyNames.set(id, null)
        else if (!legacyNames.has(id)) legacyNames.set(id, fund)
      }
    }
    const entries = data.schemes.map(scheme => {
      const id = key(scheme.amc) + ':' + key(scheme.name)
      return { ...scheme, scope: equityScope(scheme), route: links[scheme.id], fund: verified.get(id) || legacyNames.get(id),
        searchable: [scheme.name, scheme.amc, ...scheme.codes, ...scheme.options, ...scheme.categories].map(key) }
    })
    const formatter = new Intl.NumberFormat('en-IN')
    for (const name of data.amcs) amc.add(new Option(name, name))
    for (const element of [search, amc, status, scope]) element.disabled = false
    let page = 0
    function render() {
      const terms = search.value.trim().split(/\s+/).map(key).filter(Boolean)
      const matches = entries.filter(entry => (!amc.value || entry.amc === amc.value) &&
        (!scope.value || entry.scope === scope.value) &&
        (!status.value ||
          status.value === 'verified' && available(entry.fund) ||
          status.value === 'secondary' && entry.route && !entry.fund ||
          status.value === 'unavailable' && !entry.fund && !entry.route) &&
        terms.every(term => entry.searchable.some(field => field.includes(term))))
      const pages = Math.max(1, Math.ceil(matches.length / perPage))
      page = Math.min(page, pages - 1)
      count.textContent = formatter.format(matches.length) + ' of ' + formatter.format(entries.length) +
        ' scheme names · ' + data.amcs.length + ' fund houses'
      $('catalogue-pages').hidden = pages === 1
      $('catalogue-page').textContent = 'Page ' + (page + 1) + ' of ' + pages
      previous.disabled = page === 0
      next.disabled = page >= pages - 1
      results.replaceChildren()
      if (!matches.length) {
        results.textContent = 'No schemes match these filters.'
        return
      }
      const container = document.createElement('div')
      container.className = 'table-scroll'
      container.tabIndex = 0
      container.setAttribute('role', 'region')
      container.setAttribute('aria-label', 'AMFI scheme directory')
      const table = document.createElement('table')
      const heading = table.createTHead().insertRow()
      for (const title of ['Scheme', 'AMC', 'AMFI category', 'Holdings']) {
        const th = document.createElement('th')
        th.scope = 'col'
        th.textContent = title
        heading.append(th)
      }
      const body = table.createTBody()
      for (const entry of matches.slice(page * perPage, (page + 1) * perPage)) {
        const row = body.insertRow()
        row.insertCell().textContent = entry.name
        row.insertCell().textContent = entry.amc
        row.insertCell().textContent = entry.categories.map(display).join(' · ')
        const cell = row.insertCell()
        const label = document.createElement('span')
        label.className = 'badge'
        function setLabel() {
          label.textContent = entry.fund?.snapshot?.noDirectEquity ? 'No direct equity reported' : available(entry.fund) ?
            (entry.fund.snapshot.method === 'secondary' ? 'Validated secondary holdings' : 'Verified holdings') :
            (entry.route ? 'Secondary holdings on demand' : 'Holdings unavailable')
        }
        setLabel()
        cell.append(label)
        function action(text, ariaLabel, callback) {
          const button = document.createElement('button')
          button.className = 'secondary catalogue-add'
          button.type = 'button'
          button.textContent = text
          button.setAttribute('aria-label', ariaLabel)
          button.addEventListener('click', async () => {
            button.disabled = true
            notice.textContent = ''
            try {
              if (!entry.fund && entry.route) {
                label.textContent = 'Checking holdings…'
                entry.fund = await loadHoldings(entry, entry.route)
              }
              callback(entry)
            } catch (error) {
              notice.textContent = entry.name + ' · ' + error.message
              if (text === 'Add to portfolio') addToPortfolio(entry)
            } finally {
              setLabel()
              button.disabled = false
            }
          })
          cell.append(button)
        }
        action('Add to portfolio', 'Add ' + entry.name + ' to portfolio', addToPortfolio)
        if (available(entry.fund) || (!entry.fund && entry.route)) {
          action('Compare', 'Add ' + (entry.fund?.name || entry.name), item => {
            if (!available(item.fund)) {
              notice.textContent = item.name + ' · No direct equity reported. You can include its value in your portfolio review.'
              return
            }
            addFund(item.fund)
            $('fund-search').focus()
          })
        }
      }
      container.append(table)
      results.append(container)
    }
    const reset = () => { page = 0; render() }
    search.addEventListener('input', reset)
    amc.addEventListener('change', reset)
    status.addEventListener('change', reset)
    scope.addEventListener('change', reset)
    previous.addEventListener('click', () => { page--; render() })
    next.addEventListener('click', () => { page++; render() })
    render()
  } catch {
    count.textContent = 'AMFI directory unavailable. Try reloading this page.'
  }
}
