import { readFile } from 'node:fs/promises'
import { equityScope } from '../src/equity-scope.js'
import { schemeNameKey } from '../src/provider.js'

const data = new URL('../public/data/', import.meta.url)
const get = async name => JSON.parse(await readFile(new URL(name + '.json', data), 'utf8'))
const [catalogue, provider, holdings] = await Promise.all([get('catalogue'), get('provider-index'), get('holdings')])
const [path, reportDate = catalogue.retrievedAt.slice(0, 10)] = process.argv.slice(2)
if (!path || !/^\d{4}-\d{2}-\d{2}$/.test(reportDate)) {
  throw new Error('Usage: npm run audit:equity -- /path/to/NAVAll.txt [YYYY-MM-DD]')
}
const cutoff = Date.parse(reportDate) - 30 * 24 * 60 * 60 * 1000
const navDates = new Map()
for (const line of (await readFile(path, 'utf8')).split(/\r?\n/)) {
  const cells = line.split(';')
  if (!/^\d+$/.test(cells[0])) continue
  const time = Date.parse(cells[7])
  if (Number.isFinite(time)) navDates.set(cells[0], Math.max(time, navDates.get(cells[0]) ?? 0))
}
const primary = new Set(holdings.funds.filter(fund => fund.snapshot?.validation === 'verified')
  .flatMap(fund => [fund.name, ...fund.aliases].map(name => schemeNameKey(fund.amc) + ':' + schemeNameKey(name))))
const equity = catalogue.schemes.filter(scheme => equityScope(scheme) === 'possible' &&
  scheme.codes.some(code => (navDates.get(code) ?? 0) >= cutoff))
const gaps = equity.filter(scheme => !provider.links[scheme.id] &&
  !primary.has(schemeNameKey(scheme.amc) + ':' + schemeNameKey(scheme.name)))
console.log('Possible direct-equity schemes with a NAV reported in the prior 30 days: ' + equity.length)
console.log('Matched holdings route or bundled verified workbook: ' + (equity.length - gaps.length))
console.log('No matched source: ' + gaps.length)
for (const gap of gaps) console.log(gap.amc + ' | ' + gap.name)
