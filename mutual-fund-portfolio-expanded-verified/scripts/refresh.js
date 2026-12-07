import { load } from 'cheerio'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { schemes, sources } from './registry.js'
import { monthEnd, parseWorkbook } from './parser.js'

const datasetPath = new URL('../public/data/holdings.json', import.meta.url)

function officialUrl(input, source, base = source.page) {
  const url = new URL(input, base)
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !source.hosts.includes(url.hostname) ||
      (source.pathPrefix && !url.pathname.startsWith(source.pathPrefix))) {
    throw new Error('URL outside approved official hosts')
  }
  return url
}

async function download(input, source, limit, options = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let url = officialUrl(input, source)
      const signal = AbortSignal.timeout(20000)
      for (let i = 0; i < 4; i++) {
        const response = await fetch(url, { signal, redirect: 'manual', ...options, headers: { 'User-Agent': 'MutualFundPortfolioOverlap/1.0', ...options.headers } })
        if (response.status >= 300 && response.status < 400 && response.headers.has('location')) {
          await response.body?.cancel()
          url = officialUrl(response.headers.get('location'), source, url)
          continue
        }
        if (!response.ok || !response.body) {
          await response.body?.cancel()
          throw new Error('HTTP ' + response.status)
        }
        let bytes = 0
        const chunks = []
        for await (const chunk of response.body) {
          bytes += chunk.length
          if (bytes > limit) throw new Error('Download size exceeds limit')
          chunks.push(chunk)
        }
        return Buffer.concat(chunks)
      }
      throw new Error('Too many redirects')
    } catch (error) {
      if (attempt === 1) throw error
      await new Promise(resolve => setTimeout(resolve, 750))
    }
  }
}

const nameKey = value => value.toLowerCase().replace(/[^a-z0-9]/g, '')

export function discover(html, scheme, listedDate) {
  const source = sources[scheme.source]
  const $ = load(html)
  const candidates = new Map()
  const hrefs = $('a[href]').toArray().map(anchor => $(anchor).attr('href'))
  if (scheme.source === 'hdfc') {
    for (const script of $('script').toArray()) {
      const contents = $(script).text()
      for (const match of contents.matchAll(/"url"\s*:\s*"(https:\/\/files\.hdfcfund\.com[^"]+\.xlsx(?:\?[^"]*)?)"/gi)) hrefs.push(match[1])
    }
  }
  for (const href of hrefs) {
    try {
      const file = officialUrl(href, source)
      const filename = decodeURIComponent(file.pathname.split('/').at(-1))
      if (!/\.xlsx?$/i.test(filename)) continue
      const stem = filename.replace(/\.xlsx?$/i, '')
      const match = {
        lic: () => /^LIC MF Monthly Equity Portfolio_/i.test(stem),
        sbi: () => /^all-schemes-monthly-portfolio---as-on-/i.test(stem),
        hdfc: () => nameKey(stem.split(/\s+-\s+/)[0]) === 'monthly' + nameKey(scheme.name),
        nippon: () => /^nimf-monthly-portfolio-/i.test(stem),
        ppfas: () => stem.toLowerCase().startsWith(scheme.sheet.toLowerCase() + '_ppfas_monthly_portfolio_report_'),
      }[scheme.source]()
      const licMonth = stem.match(/_([a-z]{3})-(\d{2})/i)
      const date = scheme.source === 'lic' && licMonth ?
        [28, 29, 30, 31].map(day => monthEnd(day + ' ' + licMonth[1] + ' 20' + licMonth[2])).find(Boolean) : monthEnd(stem)
      if (match && date && (!listedDate || date === listedDate)) candidates.set(file.href, { date, fileUrl: file.href })
    } catch {
      // Ignore unrelated or malformed links on the disclosure page.
    }
  }
  const sorted = [...candidates.values()].sort((a, b) => b.date.localeCompare(a.date))
  if (!sorted.length) throw new Error('No recognized monthly workbook on official listing')
  return sorted.filter(candidate => candidate.date === sorted[0].date)
}

const disclosureIndex = { page: 'https://amcs.fund/methodology#sources', hosts: ['amcs.fund'] }

export function discoverIndexedWorkbook(data, scheme) {
  const source = sources[scheme.source]
  if (!Array.isArray(data?.sources) || !Array.isArray(data.schemes)) throw new Error('Invalid AMC source index')
  const normalizeIndexName = name => nameKey(name.replace(/\(.*$/, '').replace(/focussed/ig, 'focused'))
  const schemeDate = data.schemes.find(item => normalizeIndexName(item.name) === normalizeIndexName(scheme.name))?.as_of ||
    (scheme.source === 'one360' ? data.amc?.as_of : null)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(schemeDate ?? '')) throw new Error('Scheme date missing from source index')
  const files = new Set()
  for (const input of data.sources) {
    try {
      const url = officialUrl(input, source)
      const filename = decodeURIComponent(url.pathname.split('/').at(-1))
      const match = scheme.source === 'one360' ?
        /^IN_MF_MONTHLY_PORTFOLIO_.*\.xlsx$/i.test(filename) :
        scheme.source === 'axis' ? /^Monthly_Portfolio_\d{2}_\d{2}_\d{4}.*\.xlsx$/i.test(filename) :
        filename.toLowerCase().startsWith(scheme.sheet.toLowerCase() + '_') && /\.xlsx$/i.test(filename)
      if (match) files.add(url.href)
    } catch {
      // The index may list regional mirrors or archives. Read only allowlisted AMC files.
    }
  }
  if (!files.size) throw new Error('No official workbook in source index')
  return [...files].map(fileUrl => ({ fileUrl, date: schemeDate }))
}

async function licDisclosure(source, scheme) {
  const today = new Date()
  const endpoint = new URL('/downloads/consolidated-portfolio-files', source.page)
  for (let offset = 1; offset <= 4; offset++) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - offset, 1))
    const expected = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)
    const html = (await download(endpoint, source, 2 * 1024 * 1024, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest', Referer: source.page },
      body: new URLSearchParams({ id: '639', month: String(date.getUTCMonth() + 1), year: String(date.getUTCFullYear()) }),
    })).toString()
    try {
      return discover(html, scheme, expected)
    } catch (error) {
      if (offset === 4) throw error
    }
  }
}

async function sbiListings(source) {
  const now = new Date()
  const endpoint = new URL('/ajaxcall/CMS/GetSchemePortfolioSheets', source.page)
  const pages = await Promise.all(Array.from({ length: 3 }, async (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index - 1, 1))
    const PSMonth = date.toLocaleString('en', { month: 'long', timeZone: 'UTC' })
    return (await download(endpoint, source, 2 * 1024 * 1024, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=utf-8', 'X-Requested-With': 'XMLHttpRequest', Referer: source.page },
      body: JSON.stringify({ FundId: 0, PSYear: String(date.getUTCFullYear()), PSMonth, PSFrequency: 'Monthly' }),
    })).toString()
  }))
  return pages.join('\n')
}

export function publishOutcome(previous, next, checkedAt, error) {
  if (error) {
    const check = previous?.check?.status === 'failed' ? previous.check : { status: 'failed', at: checkedAt }
    return { snapshot: previous?.snapshot ?? null, check }
  }
  const old = previous?.snapshot
  const unchanged = old?.sha256 === next.sha256 && old?.fileUrl === next.fileUrl &&
    old.includedEquityWeight === next.includedEquityWeight && JSON.stringify(old.holdings) === JSON.stringify(next.holdings)
  const snapshot = unchanged ? old : next
  const check = unchanged && previous.check?.status === 'ok' ? previous.check : { status: 'ok', at: checkedAt }
  return { snapshot, check }
}

const workbookLimit = 28 * 1024 * 1024

function makeSnapshot(buffer, scheme, fileUrl, checkedAt, date, imported = false) {
  const signature = buffer.subarray(0, 4).toString('hex')
  if (!['504b0304', 'd0cf11e0'].includes(signature)) throw new Error('Expected an Excel workbook')
  const parsed = parseWorkbook(buffer, scheme, date)
  if (parsed.portfolioDate > checkedAt.slice(0, 10)) throw new Error('Future portfolio date')
  const source = sources[scheme.source]
  return { ...parsed, retrievedAt: checkedAt, disclosureUrl: source.page, fileUrl,
    ...(source.index ? { discoveryUrl: 'https://amcs.fund/amc/' + source.index } : {}),
    sha256: createHash('sha256').update(buffer).digest('hex'), imported }
}

async function main() {
  let previous
  try {
    previous = JSON.parse(await readFile(datasetPath, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    previous = { funds: [] }
  }
  const oldById = new Map(previous.funds.map(fund => [fund.id, fund]))
  const checkedAt = new Date().toISOString()
  const [command, id, file, url] = process.argv.slice(2)
  const isImport = command === '--import'
  const importScheme = schemes.find(scheme => scheme.id === id)
  if ((command && !isImport) || (isImport && (!importScheme || !file || !url))) {
    throw new Error('Usage: npm run refresh or npm run import -- SCHEME_ID FILE OFFICIAL_FILE_URL')
  }
  const pages = new Map()
  const workbooks = new Map()
  function cached(cache, key, loader) {
    if (!cache.has(key)) cache.set(key, loader())
    return cache.get(key)
  }
  let failures = 0
  const funds = await Promise.all(schemes.map(async scheme => {
    const { id, name, amc, category, aliases } = scheme
    const meta = { id, name, amc, category, aliases }
    const old = oldById.get(id)
    const source = sources[scheme.source]
    if (isImport && scheme !== importScheme) return old ?? { ...meta, snapshot: null, check: null }
    try {
      let next
      if (isImport) {
        const fileUrl = officialUrl(url, source).href
        const buffer = await readFile(file)
        if (buffer.length > workbookLimit) throw new Error('Workbook size exceeds limit')
        const claimedDate = monthEnd(decodeURIComponent(new URL(fileUrl).pathname.split('/').at(-1)))
        next = makeSnapshot(buffer, scheme, fileUrl, checkedAt, claimedDate, true)
      } else {
        let candidates
        if (scheme.source === 'lic') {
          candidates = await cached(pages, source.page, () => licDisclosure(source, scheme))
        } else if (source.index) {
          const endpoint = 'https://amcs.fund/api/v1/amc/' + source.index
          const listing = await cached(pages, endpoint, async () => JSON.parse(await download(endpoint, disclosureIndex, 8 * 1024 * 1024)).data)
          candidates = discoverIndexedWorkbook(listing, scheme)
        } else {
          const html = await cached(pages, source.page, async () => scheme.source === 'sbi' ? sbiListings(source) : (await download(source.page, source, 6 * 1024 * 1024)).toString())
          candidates = discover(html, scheme)
        }
        if (old?.snapshot?.imported && (old.snapshot.portfolioDate > candidates[0].date ||
            old.snapshot.portfolioDate === candidates[0].date && !candidates.some(candidate => candidate.fileUrl === old.snapshot.fileUrl))) {
          console.log(id + ': kept manual import (' + old.snapshot.portfolioDate + ')')
          return { ...meta, snapshot: old.snapshot, check: old.check }
        }
        const validated = []
        for (const candidate of candidates) {
          const buffer = await cached(workbooks, candidate.fileUrl, () => download(candidate.fileUrl, source, workbookLimit))
          validated.push(makeSnapshot(buffer, scheme, candidate.fileUrl, checkedAt, candidate.date))
        }
        if (new Set(validated.map(item => item.sha256)).size > 1) throw new Error('Conflicting official workbooks for the same month')
        next = validated.find(item => item.fileUrl === old?.snapshot?.fileUrl) || validated[0]
      }
      if (old?.snapshot?.portfolioDate > next.portfolioDate) throw new Error('Latest listed workbook predates last verified snapshot')
      console.log(id + ': verified ' + next.portfolioDate + ', ' + next.holdings.length + ' stocks, ' + next.includedEquityWeight + '%')
      return { ...meta, ...publishOutcome(old, next, checkedAt) }
    } catch (error) {
      if (isImport) throw error
      failures++
      console.warn(id + ': ' + error.message + (error.cause?.code ? ' (' + error.cause.code + ')' : '') + '; retained last verified snapshot if available')
      return { ...meta, ...publishOutcome(old, null, checkedAt, error) }
    }
  }))
  if (!funds.some(fund => fund.snapshot)) throw new Error('No verified snapshot available to publish')
  const dataset = { version: 1, funds }
  if (JSON.stringify(previous) !== JSON.stringify(dataset)) {
    const temporary = new URL(datasetPath.href + '.' + process.pid + '.tmp')
    await writeFile(temporary, JSON.stringify(dataset, null, 2) + '\n')
    await rename(temporary, datasetPath)
    console.log('Published updated holdings or source status.')
  } else {
    console.log('Holdings and published status unchanged.')
  }
  if (failures) process.exitCode = 2
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1 })
}
