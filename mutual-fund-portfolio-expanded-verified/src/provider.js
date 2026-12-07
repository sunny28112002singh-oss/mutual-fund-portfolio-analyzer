import { validIsin } from './isin.js'

const source = 'https://amcs.fund'
export const schemeNameKey = value => value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '')
const sectorAliases = {
  'Automobile and Auto Components': 'Consumer Discretionary',
  'Capital Goods': 'Industrials',
  'Construction': 'Industrials',
  'Construction Materials': 'Materials',
  'Consumer Durables': 'Consumer Discretionary',
  'Consumer Services': 'Consumer Discretionary',
  'Fast Moving Consumer Goods': 'Consumer Staples',
  'Forest Materials': 'Materials',
  'Media Entertainment & Publication': 'Communication Services',
  'Metals & Mining': 'Materials',
  'Oil Gas & Consumable Fuels': 'Energy',
  'Power': 'Utilities',
  'Telecommunication': 'Communication Services',
  'Services': 'Industrials',
  'Chemicals': 'Materials',
  'Textiles': 'Consumer Discretionary',
}
const sectors = new Set(['Financial Services', 'Information Technology', 'Healthcare', 'Consumer Discretionary',
  'Consumer Staples', 'Industrials', 'Materials', 'Energy', 'Utilities', 'Communication Services', 'Real Estate', 'Diversified'])
const normalizeSector = raw => sectors.has(raw) ? raw : sectorAliases[raw] || 'Unclassified'

function isMonthEnd(value, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') || value > now.toISOString().slice(0, 10)) return false
  const [year, month, day] = value.split('-').map(Number)
  return month >= 1 && month <= 12 && day === new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function validateProviderHoldings(payload, entry, route, now = new Date()) {
  const { scheme, holdings } = payload?.data ?? {}
  const identity = route.code ? String(scheme?.amfi) === route.code && entry.codes.includes(route.code) :
    scheme?.amfi == null && typeof scheme?.name === 'string' && route.name === schemeNameKey(scheme.name) &&
    route.name === schemeNameKey(entry.name)
  if (payload?.api !== 'amcs.fund/api/v1' || !scheme || scheme.slug !== route.slug || scheme.amc !== route.amc ||
      !identity ||
      !isMonthEnd(scheme.as_of, now) || !Number.isFinite(scheme.aum) || scheme.aum <= 0 ||
      !Number.isFinite(scheme.equity_pct) || scheme.equity_pct < 0 ||
      !Array.isArray(holdings) || !holdings.length || holdings.length !== scheme.n || holdings.length > 5000) {
    throw new Error('Could not confirm this scheme’s identity, holdings date or completeness.')
  }
  const positions = new Set()
  const stocks = new Map()
  let includedEquityWeight = 0
  for (const row of holdings) {
    if (!row || typeof row.t !== 'string' || !row.t) throw new Error('Holdings asset classification is incomplete.')
    if (row.t !== 'equity') continue
    const { isin, name, cr, pct, sector, qty } = row
    if (typeof isin !== 'string' || !validIsin(isin) || isin.startsWith('INF') || typeof name !== 'string' || !name.trim() ||
        /\b(?:reits?|invits?|etfs?)\b|mutual fund|preference shares?|\bwarrants?\b/i.test(name) ||
        !Number.isFinite(cr) || cr < 0 || !Number.isFinite(pct) || pct < 0 ||
        (qty != null && (!Number.isFinite(qty) || qty < 0)) ||
        Math.abs(pct - cr / scheme.aum * 100) > 0.15) {
      throw new Error('A reported equity position failed validation.')
    }
    const signature = JSON.stringify([isin, qty ?? null, cr, pct])
    if (positions.has(signature)) throw new Error('Duplicate equity positions in disclosure.')
    positions.add(signature)
    const weight = pct || cr / scheme.aum * 100
    if (!stocks.has(isin)) stocks.set(isin, { isin, name, sector: normalizeSector(sector), weight: 0 })
    stocks.get(isin).weight += weight
    includedEquityWeight += weight
  }
  if (includedEquityWeight > 105 || Math.abs(includedEquityWeight - scheme.equity_pct) > 0.4 + positions.size * 0.006 ||
      (!stocks.size && scheme.equity_pct > 0)) {
    throw new Error('Equity holdings do not reconcile to the reported total.')
  }
  return { id: 'provider-' + route.slug, name: entry.name, amc: entry.amc, category: scheme.cat || 'Mutual fund',
    aliases: [entry.name, ...entry.codes], check: { status: 'ok', at: now.toISOString() },
    snapshot: { validation: 'verified', method: 'secondary', portfolioDate: scheme.as_of, includedEquityWeight,
      noDirectEquity: !stocks.size, holdings: [...stocks.values()], disclosureUrl: source + '/scheme/' + route.slug } }
}

export function createProviderLoader() {
  const pending = new Map()
  return async (entry, route) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route?.slug ?? '')) throw new Error('No matched holdings source.')
    const key = entry.id + ':' + route.slug
    if (!pending.has(key)) {
      pending.set(key, (async () => {
        const response = await fetch(source + '/api/v1/scheme/' + route.slug, {
          signal: AbortSignal.timeout(12000), credentials: 'omit', referrerPolicy: 'no-referrer',
        })
        if (!response.ok) throw new Error('Holdings source returned HTTP ' + response.status + '.')
        return validateProviderHoldings(await response.json(), entry, route)
      })().catch(error => { pending.delete(key); throw error }))
    }
    return pending.get(key)
  }
}
