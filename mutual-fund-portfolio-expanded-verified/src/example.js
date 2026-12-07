const stock = (isin, name, sector, weight) => ({ isin, name, sector, weight })
const x = ['EXXXXXXXXXX1', 'Example Company X', 'Financial Services']
const y = ['EXXXXXXXXXX2', 'Example Company Y', 'Information Technology']

export const exampleFunds = ['A', 'B'].map((letter, index) => ({
  id: letter, name: 'Example Fund ' + letter, category: 'Fictional example',
  snapshot: { validation: 'verified', portfolioDate: '2026-10-31', includedEquityWeight: index ? 11 : 12,
    holdings: [stock(...x, index ? 5 : 8), stock(...y, index ? 6 : 4)] },
}))
