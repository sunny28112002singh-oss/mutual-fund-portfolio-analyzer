import XLSX from 'xlsx'
import { validIsin } from '../src/isin.js'
export { validIsin } from '../src/isin.js'

const tidy = value => String(value ?? '').trim().replace(/\s+/g, ' ')
const key = value => tidy(value).toLowerCase().replace(/[^a-z0-9]/g, '')
const round = value => Number(value.toFixed(8))

export function monthEnd(text) {
  const match = tidy(text).replace(/(\d)(st|nd|rd|th)\b/gi, '$1').match(/(\d{1,2})[-_ ]([a-z]{3,9})[-_ ,]+(\d{4}|\d{2})\b|([a-z]{3,9})[-_ ](\d{1,2})[-_ ,]+(\d{4}|\d{2})\b/i)
  if (!match) return null
  const [, dayFirst, monthSecond, yearFirst, monthFirst, daySecond, yearSecond] = match
  const month = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
    .indexOf((monthSecond || monthFirst).slice(0, 3).toLowerCase()) + 1
  const year = Number(yearFirst || yearSecond) + ((yearFirst || yearSecond).length === 2 ? 2000 : 0)
  const day = Number(dayFirst || daySecond)
  if (!month || day !== new Date(Date.UTC(year, month, 0)).getUTCDate()) return null
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
}

export function percentage(cell) {
  if (typeof cell?.v === 'number') return round(cell.v * (cell.z?.includes('%') ? 100 : 1))
  const text = tidy(cell?.v)
  if (/^\$?-?\d+(\.\d+)?%?$/.test(text)) return Number(text.replace(/[$%]/g, ''))
  return NaN
}

const sectorGroups = {
  'Financial Services': 'Banks|Finance|Insurance|Capital Markets|Financial Technology (Fintech)',
  'Information Technology': 'IT - Software|IT - Services|Computers - Software & Consulting|Computer Software: Programming, Data Processing|Computer Software: Prepackaged Software',
  'Healthcare': 'Pharmaceuticals & Biotechnology|Healthcare Services|Healthcare Equipment & Supplies',
  'Consumer Discretionary': 'Retailing|Consumer Durables|Automobiles|Auto Components|Leisure Services|Textiles & Apparels|Consumer Services|Catalog/Specialty Distribution',
  'Consumer Staples': 'Diversified FMCG|Food Products|Beverages|Personal Products|Agricultural Food & Other Products',
  'Industrials': 'Construction|Transport Services|Transport Infrastructure|Electrical Equipment|Aerospace & Defense|Agricultural, Commercial & Construction Vehicles|Industrial Products|Industrial Manufacturing|Fertilizers & Agrochemicals|Commercial Services & Supplies|Engineering Services',
  'Materials': 'Ferrous Metals|Non - Ferrous Metals|Metals & Minerals Trading|Cement & Cement Products|Chemicals & Petrochemicals|Paper, Forest & Jute Products',
  'Energy': 'Petroleum Products|Consumable Fuels|Oil|Gas|Oil & Gas',
  'Utilities': 'Power|Other Utilities',
  'Communication Services': 'Telecom - Services|Telecom - Equipment & Accessories|Entertainment|Media|Movies & Entertainment|Media & Entertainment',
  'Real Estate': 'Realty|Real Estate',
  'Diversified': 'Diversified',
}
const sectorMap = new Map(Object.entries(sectorGroups).flatMap(([sector, labels]) =>
  [sector, ...labels.split('|')].map(label => [key(label), sector])))
export const normalizeSector = raw => sectorMap.get(key(tidy(raw).replace(/#+$/, ''))) ?? 'Unclassified'

const equity = /^equity\s*&\s*equity related(?: foreign investments)?$/i
const equityDetail = /^(?:\(?[a-z]\)\s*)?(?:listed\s*\/\s*awaiting listing.*|unlisted|equity(?: shares)?|arbitrage)$/i
const excluded = /\breits?\b|\binvits?\b|investment trusts?|mutual fund|\betfs?\b|preference|debt|money market|derivative|\bothers\b|warrants?|treps|cash/i

export function parseWorkbook(buffer, scheme, listedDate) {
  const workbook = XLSX.read(buffer, { cellNF: true, cellDates: true, sheetRows: 2500, sheets: scheme.sheet ? [scheme.sheet] : undefined })
  const sheetName = scheme.sheet || (workbook.SheetNames.length === 1 && workbook.SheetNames[0])
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) throw new Error('Expected scheme worksheet is missing')
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: true, range: 0 })
  const header = rows.findIndex(row => row.some(value => key(value) === 'isin') &&
    row.some(value => /^nameoftheinstrument(?:issuer)?$/.test(key(value))))
  if (header < 0 || header > 30) throw new Error('Holdings header is missing')
  const preamble = rows.slice(0, header).flat().map(tidy)
  if (!preamble.some(value => key(value.split(/\(|\s+-\s+an\s/i)[0]) === key(scheme.name))) throw new Error('Scheme identity mismatch')
  const datedRow = rows.slice(0, header).find(row => row.some(value => typeof value === 'string' && /portfolio.*as on/i.test(value)) &&
    row.some(value => value instanceof Date))
  const dateCell = datedRow?.find(value => value instanceof Date)
  const dateFromCell = dateCell ? monthEnd(dateCell.toUTCString().slice(5, 16)) : null
  const portfolioDate = dateFromCell || preamble.filter(value => /portfolio.*as on/i.test(value)).map(monthEnd).find(Boolean)
  if (!portfolioDate || listedDate && listedDate !== portfolioDate) throw new Error('Month-end date mismatch')
  const headings = rows[header].map(key)
  const col = {
    id: headings.indexOf('isin'), name: headings.findIndex(v => /^nameoftheinstrument(?:issuer)?$/.test(v)),
    sector: headings.findIndex(v => /^(industry|sector|ratingindustry)/.test(v)),
    qty: headings.indexOf('quantity'), value: headings.findIndex(v => /^(marketfairvalue|marketvalue)/.test(v)),
    weight: headings.findIndex(v => /^(?:rounded)?(?:tonav|tonetassets|toaum|ofnav|ofnetassets)$/.test(v)),
  }
  if (Object.values(col).some(value => value < 0)) throw new Error('Missing required holding column')
  const getCell = (r, c) => sheet[XLSX.utils.encode_cell({ r, c })]
  const label = row => tidy(row[col.name]) || tidy(row[col.id])
  const totalRow = rows.findIndex((row, i) => i > header && /^grand total(?: \(aum\))?$/i.test(label(row)))
  if (totalRow < 0) throw new Error('Grand total missing')
  const nav = Number(rows[totalRow][col.value])
  if (!(nav > 0) || Math.abs(percentage(getCell(totalRow, col.weight)) - 100) > 0.1 ||
      !Number.isFinite(percentage(getCell(totalRow, col.weight)))) throw new Error('Invalid scheme NAV total')

  const positions = new Map()
  let active = false
  let section = []
  let verifiedSections = 0

  for (let r = header + 1; r < totalRow; r++) {
    const row = rows[r]
    const title = label(row)
    const isin = tidy(row[col.id]).toUpperCase()
    if (active && (row[col.name] && (isin || Number(row[col.qty]) > 0))) {
      const name = tidy(row[col.name]).replace(/[£#$*^†]+$/g, '').trim()
      const value = Number(row[col.value])
      const quantity = Number(row[col.qty])
      const weightCell = getCell(r, col.weight)
      const implied = value / nav * 100
      const weight = scheme.source === 'sbi' && weightCell?.v === '#' && value === 0 ? 0 :
        scheme.source === 'hdfc' && weightCell?.v === '@' && implied < 0.01 ? 0 : percentage(weightCell)
      if (/\b(?:reits?|invits?|etfs?)\b|mutual fund|units? of|preference shares?|\bwarrants?\b/i.test(name)) {
        throw new Error('Non-stock instrument in equity block at row ' + (r + 1))
      }
      if (!validIsin(isin) || !name || !(quantity > 0) || value < 0 || !Number.isFinite(weight) ||
          weight < 0 || !Number.isFinite(implied) || Math.abs(weight - implied) > 0.04) {
        throw new Error('Invalid equity position at row ' + (r + 1))
      }
      section.push({ isin, name, rawSector: tidy(row[col.sector]), value, quantity, weight: weight || implied })
      continue
    }
    if ((/^sub\s*total$/i.test(title) || scheme.source === 'sbi' && /^total$/i.test(title)) && active) {
      const expected = /^nil$/i.test(tidy(row[col.value])) ? 0 : Number(row[col.value] ?? 0)
      const actual = section.reduce((sum, row) => sum + row.value, 0)
      if (!Number.isFinite(expected) || Math.abs(actual - expected) > Math.max(0.1, expected * 0.00001)) {
        throw new Error('Equity subtotal does not reconcile at row ' + (r + 1))
      }
      if (section.length) verifiedSections++
      for (const position of section) {
        const signature = [position.isin, position.quantity, position.value].join(':')
        if (positions.has(signature)) throw new Error('Duplicate position at row ' + (r + 1))
        positions.set(signature, position)
      }
      section = []
      continue
    }
    if (scheme.source === 'sbi' && /foreign securities and \/or overseas etf/i.test(title)) {
      if (!/^nil$/i.test(tidy(row[col.value]))) throw new Error('SBI foreign block needs individual asset classification')
      active = false
    } else if (scheme.source === 'sbi' && /debt instruments|real estate investment trust/i.test(title)) active = false
    else if (scheme.source === 'sbi' && /^b\) unlisted$/i.test(title)) active = true
    else if (equity.test(title)) active = true
    else if (/^total$/i.test(title) || excluded.test(title)) active = false
    else if (title && !equityDetail.test(title) && !(scheme.source === 'ppfas' && /^special situation$/i.test(title)) && active) throw new Error('Unknown equity section at row ' + (r + 1) + ' (' + title + ')')
    if (!active && section.length) throw new Error('Unreconciled equity section')
  }
  if (section.length || !verifiedSections) throw new Error('Incomplete equity block')

  const holdings = new Map()
  for (const { isin, name, rawSector, weight } of positions.values()) {
    const prior = holdings.get(isin)
    const sector = normalizeSector(rawSector)
    if (prior && prior.sector !== sector && sector !== 'Unclassified' && prior.sector !== 'Unclassified') {
      throw new Error('Conflicting industry classifications for ' + isin)
    }
    holdings.set(isin, { isin, name: prior?.name || name, sector: prior?.sector === 'Unclassified' ? sector : prior?.sector || sector,
      assetType: 'Direct long equity', weight: round((prior?.weight || 0) + weight) })
  }

  const includedEquityWeight = round([...holdings.values()].reduce((sum, row) => sum + row.weight, 0))
  const minimumEquity = scheme.source === 'lic' &&
    ['Children’s Fund', 'Equity Savings', 'Multi Asset Allocation', 'Balanced Advantage', 'Arbitrage', 'Aggressive Hybrid', 'ELSS'].includes(scheme.category) ? 1 : 60
  if (holdings.size < 10 || includedEquityWeight < minimumEquity || includedEquityWeight > 105) throw new Error('Incomplete or implausible equity book')
  const options = rows.slice(totalRow + 1).flat().map(key)
  const singlePlanETF = scheme.category === 'Equity ETF' && (
    scheme.source === 'lic' && options.includes('regularplangrowthoption') && !options.some(value => /^directplan/.test(value)) ||
    scheme.source === 'one360' && options.includes('regulargrowthoption') && !options.some(value => /^directgrowth/.test(value)) ||
    scheme.source === 'nippon' && scheme.sheet === 'RD' && options.includes('navperunitrs')
  )
  const ulisOptions = scheme.source === 'lic' && scheme.sheet === 'LEULIS' &&
    options.includes('regularplanidcwreinvestmentoption') && options.includes('directplanidcwreinvestmentoption')
  if (!singlePlanETF && !ulisOptions && (!options.some(value => value.includes('direct') && value.includes('growth')) ||
      !options.some(value => (value.includes('idcw') || value.includes('incomedistributioncumcapitalwithdrawal'))) || !options.some(value => value.includes('growth') && !value.includes('direct')))) {
    throw new Error('Shared share-class options could not be verified')
  }
  return { portfolioDate, includedEquityWeight, validation: 'verified', holdings: [...holdings.values()].sort((a, b) => a.isin.localeCompare(b.isin)) }
}
