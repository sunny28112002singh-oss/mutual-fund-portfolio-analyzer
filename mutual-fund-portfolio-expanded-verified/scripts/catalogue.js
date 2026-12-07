import { createHash } from 'node:crypto'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const sourceUrl = 'https://portal.amfiindia.com/spages/NAVAll.txt'
const target = new URL('../public/data/catalogue.json', import.meta.url)
const clean = text => text.trim().replace(/\s+/g, ' ')
const key = name => clean(name).normalize('NFKC').toLowerCase()

export function parseCatalogue(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const header = lines[0].split(';').map(clean)
  if (header[0] !== 'Scheme Code' || header[3] !== 'Scheme Name' ||
      header[4] !== 'Plan' || header[5] !== 'Option' || header[7] !== 'Date') {
    throw new Error('The AMFI catalogue header changed')
  }
  const issuerOwners = new Map()
  let labelledAmc = ''
  for (const raw of lines.slice(1)) {
    const line = clean(raw)
    if (!line) continue
    if (!line.includes(';')) {
      labelledAmc = /^(?:open ended|close ended|interval fund) schem/i.test(line) ? '' : line
      continue
    }
    for (const isin of line.split(';').slice(1, 3)) {
      const issuer = /^INF[A-Z0-9]{3}/.exec(isin)?.[0]
      if (!issuer || !labelledAmc) continue
      if (!issuerOwners.has(issuer)) issuerOwners.set(issuer, new Set())
      issuerOwners.get(issuer).add(labelledAmc)
    }
  }
  const grouped = new Map()
  const codes = new Map()
  let amc = ''
  let category = ''
  for (const raw of lines.slice(1)) {
    const line = clean(raw)
    if (!line) continue
    if (!line.includes(';')) {
      if (/^(?:open ended|close ended|interval fund) schem/i.test(line)) {
        category = line
        amc = ''
      } else {
        amc = line
      }
      continue
    }
    const [code, growthIsin, reinvestmentIsin, name, plan, option, , date, ...extra] = line.split(';').map(clean)
    const issuer = [growthIsin, reinvestmentIsin].find(isin => isin?.startsWith('INF'))?.slice(0, 6)
    const owners = issuerOwners.get(issuer)
    const fundHouse = amc || (owners?.size === 1 ? [...owners][0] : 'AMC unlabelled in AMFI feed')
    if (!category || !/^\d{5,8}$/.test(code) || !name || !/^\d{1,2}-[a-z]{3}-\d{4}$/i.test(date) || extra.length) {
      throw new Error('Invalid AMFI scheme record ' + code)
    }
    const group = key(fundHouse) + '\n' + key(name)
    const signature = JSON.stringify([group, plan, option])
    if (codes.has(code) && codes.get(code) !== signature) throw new Error('Conflicting AMFI scheme code ' + code)
    codes.set(code, signature)
    if (!grouped.has(group)) {
      grouped.set(group, { id: createHash('sha256').update(group).digest('hex').slice(0, 20), name, amc: fundHouse,
        categories: new Set(), codes: new Set(), options: new Set() })
    }
    const scheme = grouped.get(group)
    scheme.categories.add(category)
    scheme.codes.add(code)
    if (plan || option) scheme.options.add([plan, option].filter(Boolean).join(' '))
  }
  const schemes = [...grouped.values()].map(scheme => ({ ...scheme,
    categories: [...scheme.categories].sort(), codes: [...scheme.codes].sort(), options: [...scheme.options].sort() }))
    .sort((a, b) => a.amc.localeCompare(b.amc, 'en') || a.name.localeCompare(b.name, 'en'))
  return { sourceUrl, amcs: [...new Set(schemes.map(scheme => scheme.amc))], schemes }
}

async function refresh() {
  let previous
  try {
    previous = JSON.parse(await readFile(target, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  let latest
  let failure
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(25000), redirect: 'error' })
      if (!response.ok) throw new Error('AMFI returned HTTP ' + response.status)
      const decoder = new TextDecoder()
      let body = ''
      let bytes = 0
      for await (const chunk of response.body) {
        bytes += chunk.length
        if (bytes > 6 * 1024 * 1024) throw new Error('AMFI file exceeds size limit')
        body += decoder.decode(chunk, { stream: true })
      }
      latest = parseCatalogue(body + decoder.decode())
      if (latest.amcs.length < Math.max(40, (previous?.amcs.length ?? 0) * 0.85) ||
          latest.schemes.length < Math.max(900, (previous?.schemes.length ?? 0) * 0.85)) {
        throw new Error('AMFI catalogue appears incomplete')
      }
      break
    } catch (error) {
      failure = error
      latest = null
    }
  }
  if (!latest) throw failure
  const { schemes, amcs } = latest
  const totalCodes = schemes.reduce((sum, scheme) => sum + scheme.codes.length, 0)
  console.log('AMFI catalogue: ' + schemes.length + ' scheme names, ' + amcs.length + ' AMCs, ' + totalCodes + ' scheme codes')
  if (JSON.stringify(schemes) === JSON.stringify(previous?.schemes)) {
    console.log('AMFI scheme catalogue unchanged.')
    return
  }
  const temporary = new URL(target.href + '.' + process.pid + '.tmp')
  await writeFile(temporary, JSON.stringify({ version: 1, retrievedAt: new Date().toISOString(), ...latest }) + '\n')
  await rename(temporary, target)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) refresh().catch(error => {
  console.error('AMFI catalogue check failed: ' + error.message + '. Retained the previous catalogue if available.')
  process.exitCode = 1
})
