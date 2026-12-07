const pooled = /fund of funds|\bfof\b|overseas fund of funds/i
const nonStock = /(?:gold|silver|liquid|gilt|debt|bond) (?:etf|index fund)|\bg[- ]sec\b|(?:1d rate liquid|liquid rate etf)|index funds - debt funds/i
const stockCategories = /equity schemes?|equity funds|equity etf|hybrid schemes?|index funds|other etfs|life cycle|children|retirement|\(growth\)/i

export function equityScope(scheme) {
  if (pooled.test(scheme.name) || scheme.categories.some(category => pooled.test(category))) return 'pooled'
  if (nonStock.test(scheme.name) || scheme.categories.every(category => nonStock.test(category))) return 'other'
  return scheme.categories.some(category => stockCategories.test(category)) ? 'possible' : 'other'
}
