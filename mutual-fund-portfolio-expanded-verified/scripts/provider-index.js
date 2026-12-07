import { readFile, rename, writeFile } from 'node:fs/promises'
import { schemeNameKey } from '../src/provider.js'

const endpoint = 'https://amcs.fund/api/v1'
const target = new URL('../public/data/provider-index.json', import.meta.url)
const cataloguePath = new URL('../public/data/catalogue.json', import.meta.url)
const validSlug = slug => typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)

async function json(path) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(endpoint + path, { redirect: 'error', signal: AbortSignal.timeout(16000) })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const body = await response.json()
      if (body.api !== 'amcs.fund/api/v1') throw new Error('Unrecognized index response')
      return body.data
    } catch (error) {
      if (attempt === 1) throw error
    }
  }
}

async function main() {
  const directory = JSON.parse(await readFile(cataloguePath))
  const { amcs } = await json('/amcs')
  if (!Array.isArray(amcs) || amcs.length < 40 || amcs.some(amc => !validSlug(amc.slug))) {
    throw new Error('Incomplete fund-house index')
  }
  const lookup = new Map()
  const names = new Map()
  for (const entry of directory.schemes) {
    for (const code of entry.codes) lookup.set(code, entry)
    const key = entry.amc + ':' + schemeNameKey(entry.name)
    if (!names.has(key)) names.set(key, entry)
    else names.set(key, null)
  }
  const found = new Map()
  for (let offset = 0; offset < amcs.length; offset += 5) {
    await Promise.all(amcs.slice(offset, offset + 5).map(async amc => {
      const data = await json('/amc/' + amc.slug)
      if (!Array.isArray(data.schemes)) throw new Error('Incomplete scheme index for ' + amc.slug)
      const byCode = data.schemes.filter(item => lookup.has(String(item.amfi)) && item.amc === amc.slug)
      const houses = new Set(byCode.map(item => lookup.get(String(item.amfi)).amc))
      const house = houses.size === 1 && byCode.length >= 3 ? [...houses][0] : null
      for (const item of data.schemes) {
        const code = String(item.amfi)
        const name = typeof item.name === 'string' ? schemeNameKey(item.name) : ''
        const entry = lookup.get(code) ?? (house && item.amfi == null && name ? names.get(house + ':' + name) : null)
        if (entry && item.amc === amc.slug && validSlug(item.slug)) {
          if (!found.has(entry.id)) found.set(entry.id, new Map())
          const route = item.amfi == null ? { slug: item.slug, name, amc: amc.slug } : { slug: item.slug, code, amc: amc.slug }
          found.get(entry.id).set(item.slug, route)
        }
      }
    }))
  }
  const links = Object.fromEntries([...found].filter(([, options]) => options.size === 1)
    .sort(([a], [b]) => a.localeCompare(b)).map(([id, options]) => [id, [...options.values()][0]]))
  let previous
  try { previous = JSON.parse(await readFile(target)) } catch (error) { if (error.code !== 'ENOENT') throw error }
  if (Object.keys(links).length < Math.max(900, Object.keys(previous?.links ?? {}).length * 0.85)) {
    throw new Error('Fewer scheme matches than expected')
  }
  console.log(Object.keys(links).length + ' scheme matches across ' + new Set(Object.values(links).map(link => link.amc)).size + ' AMC indices')
  if (JSON.stringify(links) === JSON.stringify(previous?.links)) return
  const temporary = new URL(target.href + '.' + process.pid + '.tmp')
  await writeFile(temporary, JSON.stringify({ version: 1, indexedAt: new Date().toISOString(), links }) + '\n')
  await rename(temporary, target)
}

main().catch(error => { console.error('Secondary scheme index retained: ' + error.message); process.exitCode = 1 })
