# Mutual Fund Portfolio Overlap Analyzer

FundOverlap compares 2–10 Indian equity mutual funds using official monthly portfolio spreadsheets. It is a static, responsive Vite application. Browsers load the holdings snapshot and AMFI directory from same-origin JSON files and calculate results locally.

## Local setup

Use Node.js 24 and npm. The Vite development server supports hot reload. The preview serves the generated production bundle.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview -- --port 3000 --strictPort
```

Run `npm run test:browser` with the production preview running. Its default Chromium executable is `/usr/bin/chromium`. Set `CHROMIUM_PATH` and `TEST_URL` to use a different binary or preview address. The browser test exercises keyboard selection, alias deduplication, 2-, 3- and 10-fund comparisons, stock filtering and sorting, mobile pairs, a 9% example, mixed portfolio dates, staleness and missing or failed sources.

## Data coverage

The directory contains every scheme code in the bundled AMFI feed, grouped by fund house and AMFI’s published scheme name. On 7 December 2026 it listed 3,420 distinct fund-house/name combinations from 56 fund houses. Older entries may still appear in the feed. A directory entry is not a statement that the scheme is accepting investments. AMFI’s NAV values are discarded. Use `npm run catalogue` for a standalone directory refresh. A successful check with no scheme changes preserves the current file.

All 163 workbook-verified schemes were refreshed from their latest available listed full monthly workbooks on **7 December 2026**. These workbooks report holdings on **31 October 2026**. The dataset records the exact workbook URL and SHA-256 for each scheme. The site links to both the disclosure listing and workbook.

| Scheme | Scheme ID | Holdings date | Eligible stocks | Included equity |
| --- | --- | --- | ---: | ---: |
| HDFC Flexi Cap Fund | `hdfc-flexi` | 2026-10-31 | 83 | 95.43% |
| HDFC Large Cap Fund | `hdfc-large` | 2026-10-31 | 45 | 96.07% |
| HDFC Mid Cap Fund | `hdfc-mid` | 2026-10-31 | 79 | 93.09% |
| HDFC Small Cap Fund | `hdfc-small` | 2026-10-31 | 88 | 90.18% |
| HDFC Focused Fund | `hdfc-focused` | 2026-10-31 | 29 | 93.35% |
| Parag Parikh Flexi Cap Fund | `ppfas-flexi` | 2026-10-31 | 60 | 86.67% |
| Nippon India Flexi Cap Fund | `nippon-flexi` | 2026-10-31 | 86 | 99.09% |
| Nippon India Large Cap Fund | `nippon-large` | 2026-10-31 | 68 | 97.78% |
| Nippon India Growth Mid Cap Fund | `nippon-mid` | 2026-10-31 | 101 | 99.86% |
| Nippon India Small Cap Fund | `nippon-small` | 2026-10-31 | 260 | 97.36% |
| SBI Flexicap Fund | `sbi-flexi` | 2026-10-31 | 61 | 94.21% |
| SBI Large Cap Fund | `sbi-large` | 2026-10-31 | 54 | 97.73% |
| SBI Midcap Fund | `sbi-mid` | 2026-10-31 | 57 | 96.47% |
| SBI Smallcap Fund | `sbi-small` | 2026-10-31 | 63 | 83.88% |
| SBI ELSS Tax Saver Fund | `sbi-elss` | 2026-10-31 | 90 | 97.72% |
| Nippon India Multi Cap Fund | `nippon-multi` | 2026-10-31 | 123 | 97.80% |
| Nippon India Vision Large & Mid Cap Fund | `nippon-vision` | 2026-10-31 | 99 | 93.77% |
| Nippon India Focused Fund | `nippon-focused` | 2026-10-31 | 30 | 98.80% |
| Nippon India Value Fund | `nippon-value` | 2026-10-31 | 89 | 96.94% |
| HDFC Multi Cap Fund | `hdfc-multi` | 2026-10-31 | 117 | 98.49% |
| HDFC Value Fund | `hdfc-value` | 2026-10-31 | 81 | 99.40% |
| HDFC Dividend Yield Fund | `hdfc-dividend` | 2026-10-31 | 126 | 98.79% |
| Axis Large Cap Fund | `axis-large` | 2026-10-31 | 48 | 93.46% |
| Axis Midcap Fund | `axis-mid` | 2026-10-31 | 85 | 92.35% |
| Axis Small Cap Fund | `axis-small` | 2026-10-31 | 129 | 90.49% |
| Axis Flexi Cap Fund | `axis-flexi` | 2026-10-31 | 71 | 91.99% |
| Axis Multicap Fund | `axis-multi` | 2026-10-31 | 105 | 94.81% |
| Axis Large & Mid Cap Fund | `axis-large-mid` | 2026-10-31 | 96 | 94.12% |
| Axis Focused Fund | `axis-focused` | 2026-10-31 | 27 | 93.06% |
| Axis ELSS Tax Saver Fund | `axis-elss` | 2026-10-31 | 74 | 97.88% |
| Axis Value Fund | `axis-value` | 2026-10-31 | 83 | 90.99% |
| Axis Business Cycles Fund | `axis-cycles` | 2026-10-31 | 84 | 96.92% |
| Mirae Asset Flexi Cap Fund | `mirae-flexi` | 2026-10-31 | 86 | 99.12% |
| Mirae Asset Large & Midcap Fund | `mirae-large-mid` | 2026-10-31 | 81 | 99.10% |
| Nippon India ETF Nifty Dividend Opportunities 50 | `nippon-dividend-etf` | 2026-10-31 | 50 | 99.82% |
| 360 ONE Focused Fund | `360-focused` | 2026-10-31 | 29 | 97.16% |
| 360 ONE ELSS Tax Saver Nifty 50 Index Fund | `360-elss` | 2026-10-31 | 50 | 99.73% |
| 360 ONE MSCI India ETF | `360-msci` | 2026-10-31 | 165 | 96.94% |
| Parag Parikh Large Cap Fund | `ppfas-large` | 2026-10-31 | 101 | 99.36% |
| LIC MF Arbitrage Fund | `lic-learbf` | 2026-10-31 | 39 | 68.96% |
| LIC MF Balanced Advantage Fund | `lic-lebadf` | 2026-10-31 | 41 | 74.84% |
| LIC MF Aggressive Hybrid Fund | `lic-lebalf` | 2026-10-31 | 42 | 74.98% |
| LIC MF Banking and Financial Services Fund | `lic-lebfsf` | 2026-10-31 | 23 | 97.46% |
| LIC MF Children’s Fund | `lic-lechid` | 2026-10-31 | 31 | 78.01% |
| LIC MF Consumption Fund | `lic-lecosf` | 2026-10-31 | 54 | 94.08% |
| LIC MF Dividend Yield Fund | `lic-leddyf` | 2026-10-31 | 53 | 97.12% |
| LIC MF Healthcare Fund | `lic-ledhcf` | 2026-10-31 | 27 | 96.20% |
| LIC MF Mid Cap Fund | `lic-leemcf` | 2026-10-31 | 35 | 95.55% |
| LIC MF Equity Savings Fund | `lic-leeqsf` | 2026-10-31 | 56 | 68.07% |
| LIC MF Flexi Cap Fund | `lic-leeqtf` | 2026-10-31 | 32 | 97.93% |
| LIC MF Small Cap Fund | `lic-leescf` | 2026-10-31 | 48 | 92.14% |
| LIC MF Focused Fund | `lic-lefe30` | 2026-10-31 | 29 | 97.30% |
| LIC MF Large Cap Fund | `lic-legrow` | 2026-10-31 | 42 | 97.78% |
| LIC MF Infrastructure Fund | `lic-leinfa` | 2026-10-31 | 57 | 95.65% |
| LIC MF Nifty 50 Index Fund | `lic-leinnf` | 2026-10-31 | 50 | 99.94% |
| LIC MF BSE Sensex Index Fund | `lic-leinsx` | 2026-10-31 | 30 | 99.80% |
| LIC MF Value Fund | `lic-leltvf` | 2026-10-31 | 55 | 98.68% |
| LIC MF Multi Asset Allocation Fund | `lic-lemaaf` | 2026-10-31 | 45 | 68.18% |
| LIC MF Nifty Midcap 100 ETF | `lic-lemetf` | 2026-10-31 | 100 | 99.88% |
| LIC MF Manufacturing Fund | `lic-lemfgf` | 2026-10-31 | 52 | 90.48% |
| LIC MF Large & Mid Cap Fund | `lic-lemidf` | 2026-10-31 | 33 | 98.15% |
| LIC MF Multi Cap Fund | `lic-lemucf` | 2026-10-31 | 67 | 94.07% |
| LIC MF Nifty Next 50 Index Fund | `lic-leni50` | 2026-10-31 | 50 | 99.71% |
| LIC MF Nifty 100 ETF | `lic-let100` | 2026-10-31 | 100 | 99.90% |
| LIC MF ELSS Tax Saver Fund | `lic-letaxp` | 2026-10-31 | 53 | 97.79% |
| LIC MF Technology Fund | `lic-letecf` | 2026-10-31 | 29 | 94.19% |
| LIC MF Nifty 50 ETF | `lic-letf50` | 2026-10-31 | 50 | 99.97% |
| LIC MF BSE Sensex ETF | `lic-letfsx` | 2026-10-31 | 30 | 99.96% |
| LIC MF Unit Linked Insurance Scheme | `lic-leulis` | 2026-10-31 | 36 | 77.16% |
| Axis Children’s Fund | `axis-sheet-axiscgf` | 2026-10-31 | 97 | 71.23% |
| Axis Consumption Fund | `axis-sheet-axiscon` | 2026-10-31 | 58 | 99.50% |
| Axis Arbitrage Fund | `axis-sheet-axiseaf` | 2026-10-31 | 156 | 68.85% |
| Axis ESG Integration Strategy Fund | `axis-sheet-axisesg` | 2026-10-31 | 40 | 86.68% |
| Axis India Manufacturing Fund | `axis-sheet-axisimf` | 2026-10-31 | 70 | 93.41% |
| Axis Momentum Fund | `axis-sheet-axismif` | 2026-10-31 | 42 | 91.08% |
| Axis Nifty 50 Index Fund | `axis-sheet-axisn50` | 2026-10-31 | 50 | 100.05% |
| Axis Nifty Bank Index Fund | `axis-sheet-axisnbi` | 2026-10-31 | 14 | 100.00% |
| Axis Nifty 100 Index Fund | `axis-sheet-axisnif` | 2026-10-31 | 100 | 100.02% |
| Axis Nifty IT Index Fund | `axis-sheet-axisnit` | 2026-10-31 | 10 | 99.90% |
| AXIS NIFTY MIDCAP 50 INDEX FUND | `axis-sheet-axisnm50` | 2026-10-31 | 50 | 100.00% |
| Axis Nifty Next 50 Index Fund | `axis-sheet-axisnnf` | 2026-10-31 | 50 | 100.10% |
| AXIS NIFTY SMALLCAP 50 INDEX FUND | `axis-sheet-axisns50` | 2026-10-31 | 50 | 99.98% |
| Axis Quant Fund | `axis-sheet-axisqua` | 2026-10-31 | 26 | 88.97% |
| Axis Retirement Fund - Aggressive Plan | `axis-sheet-axisrap` | 2026-10-31 | 91 | 74.47% |
| Axis Retirement Fund - Dynamic Plan | `axis-sheet-axisrdp` | 2026-10-31 | 95 | 79.93% |
| Axis BSE Sensex Index Fund | `axis-sheet-axissif` | 2026-10-31 | 30 | 100.22% |
| Axis Services Opportunities Fund | `axis-sheet-axissof` | 2026-10-31 | 46 | 95.40% |
| Axis Innovation Fund | `axis-sheet-axisssf` | 2026-10-31 | 75 | 91.34% |
| NIPPON INDIA BANKING & FINANCIAL SERVICES FUND | `nippon-sheet-bf` | 2026-10-31 | 35 | 99.02% |
| NIPPON INDIA POWER & INFRA FUND | `nippon-sheet-ps` | 2026-10-31 | 86 | 99.36% |
| NIPPON INDIA PHARMA FUND | `nippon-sheet-ph` | 2026-10-31 | 37 | 99.62% |
| Nippon India Consumption Fund | `nippon-sheet-me` | 2026-10-31 | 44 | 98.89% |
| Nippon India ELSS Tax Saver Fund | `nippon-sheet-ts` | 2026-10-31 | 62 | 99.12% |
| NIPPON INDIA QUANT FUND | `nippon-sheet-qp` | 2026-10-31 | 32 | 93.98% |
| NIPPON INDIA INDEX FUND - NIFTY 50 PLAN | `nippon-sheet-nf` | 2026-10-31 | 50 | 99.95% |
| Nippon India Index Fund - BSE Sensex Plan | `nippon-sheet-sf` | 2026-10-31 | 30 | 99.99% |
| Nippon India Arbitrage Fund | `nippon-sheet-af` | 2026-10-31 | 164 | 67.48% |
| NIPPON INDIA RETIREMENT FUND - WEALTH CREATION SCHEME | `nippon-sheet-rw` | 2026-10-31 | 71 | 99.34% |
| Nippon India Nifty 50 Value 20 Index Fund | `nippon-sheet-nv` | 2026-10-31 | 20 | 99.93% |
| Nippon India Nifty Alpha Low Volatility 30 Index Fund | `nippon-sheet-nn` | 2026-10-31 | 30 | 99.98% |
| Nippon India Innovation Fund | `nippon-sheet-it` | 2026-10-31 | 59 | 98.86% |
| Nippon India Nifty IT Index Fund | `nippon-sheet-ix` | 2026-10-31 | 10 | 99.53% |
| Nippon India Nifty Bank Index Fund | `nippon-sheet-bx` | 2026-10-31 | 14 | 99.96% |
| Nippon India Nifty 500 Momentum 50 Index Fund | `nippon-sheet-mt` | 2026-10-31 | 50 | 100.00% |
| Nippon India Nifty Auto Index Fund | `nippon-sheet-an` | 2026-10-31 | 15 | 99.95% |
| Nippon India Nifty Realty Index Fund | `nippon-sheet-rn` | 2026-10-31 | 10 | 99.98% |
| Nippon India Active Momentum Fund | `nippon-sheet-am` | 2026-10-31 | 38 | 92.34% |
| Nippon India Nifty 500 Low Volatility 50 Index Fund | `nippon-sheet-lv` | 2026-10-31 | 50 | 99.83% |
| Nippon India Nifty 500 Quality 50 Index Fund | `nippon-sheet-qi` | 2026-10-31 | 49 | 99.79% |
| Nippon India BSE Sensex Next 30 Index Fund | `nippon-sheet-bs` | 2026-10-31 | 30 | 99.93% |
| Nippon India MNC Fund | `nippon-sheet-mc` | 2026-10-31 | 39 | 96.11% |
| Nippon India Nifty India Manufacturing Index Fund | `nippon-sheet-mg` | 2026-10-31 | 77 | 99.66% |
| SBI MNC Fund | `sbi-sheet-smglf` | 2026-10-31 | 49 | 97.18% |
| SBI Consumption Opportunities Fund | `sbi-sheet-scof` | 2026-10-31 | 47 | 96.75% |
| SBI Healthcare Opportunities Fund | `sbi-sheet-shof` | 2026-10-31 | 37 | 97.05% |
| SBI Nifty Index Fund | `sbi-sheet-snif` | 2026-10-31 | 50 | 99.95% |
| SBI Comma Fund | `sbi-sheet-smcomma` | 2026-10-31 | 40 | 89.72% |
| SBI Infrastructure Fund | `sbi-sheet-sif` | 2026-10-31 | 47 | 97.15% |
| SBI PSU Fund | `sbi-sheet-spsu` | 2026-10-31 | 24 | 98.95% |
| SBI Equity Minimum Variance Fund | `sbi-sheet-semvf` | 2026-10-31 | 50 | 99.19% |
| SBI RETIREMENT BENEFIT FUND - AGGRESSIVE PLAN | `sbi-sheet-srbfap` | 2026-10-31 | 57 | 97.74% |
| SBI RETIREMENT BENEFIT FUND - AGGRESSIVE HYBRID PLAN | `sbi-sheet-srbfahp` | 2026-10-31 | 57 | 79.15% |
| SBI Nifty Next 50 Index Fund | `sbi-sheet-snn50` | 2026-10-31 | 50 | 100.07% |
| SBI MultiCap Fund | `sbi-sheet-smcf` | 2026-10-31 | 71 | 97.16% |
| SBI Nifty Midcap 150 Index Fund | `sbi-sheet-snm150if` | 2026-10-31 | 149 | 99.10% |
| SBI Nifty Smallcap 250 Index Fund | `sbi-sheet-sns250if` | 2026-10-31 | 249 | 98.70% |
| SBI Dividend Yield Fund | `sbi-sheet-sdyf` | 2026-10-31 | 52 | 87.07% |
| SBI BSE Sensex Index Fund | `sbi-sheet-sbibsesensexif` | 2026-10-31 | 30 | 100.09% |
| SBI Nifty50 Equal Weight Index Fund | `sbi-sheet-sn50ewif` | 2026-10-31 | 50 | 100.02% |
| SBI Energy Opportunities Fund | `sbi-sheet-seof` | 2026-10-31 | 42 | 99.08% |
| SBI Automotive Opportunities Fund | `sbi-sheet-sbiaof` | 2026-10-31 | 35 | 97.65% |
| SBI Innovative Opportunities Fund | `sbi-sheet-siof` | 2026-10-31 | 38 | 96.72% |
| SBI Nifty India Consumption Index Fund | `sbi-sheet-snicif` | 2026-10-31 | 30 | 100.03% |
| SBI Quant Fund | `sbi-sheet-sqf` | 2026-10-31 | 34 | 97.94% |
| SBI Nifty Bank Index Fund | `sbi-sheet-snbif` | 2026-10-31 | 14 | 100.00% |
| SBI Nifty IT Index Fund | `sbi-sheet-snitif` | 2026-10-31 | 10 | 100.15% |
| SBI BSE PSU Bank Index Fund | `sbi-sheet-sbibsepsubankindexfund` | 2026-10-31 | 11 | 99.99% |
| SBI Nifty200 Quality 30 Index Fund | `sbi-sheet-sbinifty200quality30` | 2026-10-31 | 30 | 99.97% |
| SBI Nifty200 Momentum 30 Index Fund | `sbi-sheet-sbinifty200mom30` | 2026-10-31 | 30 | 99.96% |
| SBI Nifty100 Low Volatility 30 Index Fund | `sbi-sheet-sbinifty100lowvol30` | 2026-10-31 | 30 | 99.99% |
| HDFC Nifty Auto Index Fund | `hdfc-sheet-hdfcautoif` | 2026-10-31 | 15 | 100.05% |
| HDFC BSE India Sector Leaders Index Fund | `hdfc-sheet-hdfcbislif` | 2026-10-31 | 59 | 100.00% |
| HDFC Defence Fund | `hdfc-sheet-hdfcdfnfnd` | 2026-10-31 | 27 | 99.05% |
| HDFC Housing Opportunities Fund | `hdfc-sheet-hdfchof117` | 2026-10-31 | 36 | 96.86% |
| HDFC NIFTY100 Low Volatility 30 Index Fund | `hdfc-sheet-hdfcl30idf` | 2026-10-31 | 30 | 100.05% |
| HDFC Large  Mid Cap Fund | `hdfc-sheet-hdfclargef` | 2026-10-31 | 241 | 99.00% |
| HDFC Nifty LargeMidcap 250 Index Fund | `hdfc-sheet-hdfclm250f` | 2026-10-31 | 249 | 99.46% |
| HDFC NIFTY MIDCAP 150 INDEX FUND | `hdfc-sheet-hdfcmididf` | 2026-10-31 | 149 | 99.05% |
| HDFC NIFTY 100 Equal Weight Index Fund | `hdfc-sheet-hdfcn100ew` | 2026-10-31 | 100 | 99.75% |
| HDFC Consumption Fund | `hdfc-sheet-hdfcnccfnd` | 2026-10-31 | 51 | 99.67% |
| HDFC Nifty India Consumption Index Fund | `hdfc-sheet-hdfcniconf` | 2026-10-31 | 30 | 100.01% |
| HDFC Nifty 50 Index Fund | `hdfc-sheet-hdfcny` | 2026-10-31 | 50 | 100.02% |
| HDFC NIFTY 100 Index Fund | `hdfc-sheet-hdfcny100f` | 2026-10-31 | 100 | 99.92% |
| HDFC NIFTY Top 20 Equal Weight Index Fund | `hdfc-sheet-hdfcny20ew` | 2026-10-31 | 20 | 99.95% |
| HDFC NIFTY50 Equal weight Index Fund | `hdfc-sheet-hdfcny50ew` | 2026-10-31 | 50 | 99.97% |
| HDFC Nifty India Digital Index Fund | `hdfc-sheet-hdfcnydgtf` | 2026-10-31 | 50 | 99.92% |
| HDFC NIFTY Next 50 Index Fund | `hdfc-sheet-hdfcnynx50` | 2026-10-31 | 50 | 100.05% |
| HDFC Pharma and Healthcare Fund | `hdfc-sheet-hdfcpharhc` | 2026-10-31 | 38 | 98.79% |
| HDFC NIFTY REALTY INDEX FUND | `hdfc-sheet-hdfcrealif` | 2026-10-31 | 10 | 99.88% |
| HDFC BSE Sensex Index Fund | `hdfc-sheet-hdfcsx` | 2026-10-31 | 30 | 100.01% |
| HDFC Technology Fund | `hdfc-sheet-hdfctechfd` | 2026-10-31 | 27 | 99.30% |
| HDFC Transportation and Logistics Fund | `hdfc-sheet-hdfctralfd` | 2026-10-31 | 35 | 99.75% |
| HDFC Infrastructure Fund | `hdfc-sheet-hdinfg` | 2026-10-31 | 71 | 97.09% |

- **HDFC** refreshes automatically from the AMC’s disclosure page. Its listing embeds one versioned workbook URL per scheme. Exposure columns contain plain percentage points. [HDFC monthly portfolios](https://www.hdfcfund.com/statutory-disclosure/portfolio/monthly-portfolio)
- **Nippon India** refreshes automatically from the AMC’s consolidated monthly workbook. The adapter selects scheme worksheets and filters out fortnightly links. [Nippon India disclosure directory](https://mf.nipponindiaim.com/investor-service/downloads/factsheet-portfolio-and-other-disclosures)
- **PPFAS** refreshes automatically from the individual Flexi Cap and Large Cap workbooks. The parser includes direct foreign equity and physical shares in its arbitrage section. [PPFAS portfolio disclosure](https://amc.ppfas.com/downloads/portfolio-disclosure/)
- **SBI** refreshes automatically through the AMC’s public month-filtered disclosure listing. The adapter verifies named worksheets in its consolidated workbook and validates the AUM-denominated stock weights. [SBI monthly portfolio table](https://www.sbimf.com/portfolios) · [October workbook](https://www.sbimf.com/docs/default-source/scheme-portfolios/all-schemes-monthly-portfolio---as-on-31st-october-2026.xlsx?sfvrsn=95fe7a7e_2)
- **LIC** refreshes from the official consolidated equity workbook. During the audit, November’s listing had posted its debt workbook and the latest listed equity workbook was still for October. [LIC portfolio disclosures](https://www.licmf.com/downloads/monthly-portfolio)
- **360 ONE** refreshes from its official consolidated workbook via the public discovery index. The download is restricted to the AMC’s identified S3 bucket path. [360 ONE source index](https://amcs.fund/amc/360-one)
- **Axis and Mirae Asset** refresh automatically. The public amcs.fund disclosure index is queried for dates and workbook locations. Only allowlisted official AMC URLs are downloaded. Our parser checks dates, scheme identity, asset sections, ISINs, and reconciles workbook weights and subtotals. Primary workbook URLs and the discovery index are retained in the published snapshot. [Index methodology](https://amcs.fund/methodology#sources)
- **ICICI Prudential and UTI** have official archives indexed, but this release has no validated adapter for those archives. The app can fetch secondary holdings for matched schemes from both AMCs. No look-through is calculated for fund-of-funds. [ICICI Prudential downloads](https://www.icicipruamc.com/media-center/downloads) · [UTI scheme portfolio disclosure](https://www.utimf.com/downloads/scheme-wise-portfolio-disclosure)

## Portfolio review

Use **Add to portfolio** in the fund directory and enter each fund’s current value in rupees. The review accepts catalogue funds with and without verified holdings. It totals the values, multiplies verified equity holdings by each fund’s share of the total, and shows stock exposure, sector exposure, and each fund’s contribution. An amount entered for a fund with unavailable holdings remains in the denominator. Its underlying exposures stay unknown. The review highlights shared-stock concentration, sector concentration, and holdings coverage or date gaps. Inputs stay in memory in the current browser tab. The analysis covers direct stocks and offers review prompts without personalized trade instructions.

## Deploy on GitHub and Netlify

1. Unzip and commit the contents of the project folder at the root of a new GitHub repository. Include hidden files and directories, especially `.github/workflows/refresh-holdings.yml` and `.gitignore`.
2. In Netlify, select **Add new project → Import an existing project → GitHub**. Choose the repository and its default branch. Netlify reads `npm run build` and `dist` from `netlify.toml`.
3. Verify the deployed site loads `/data/holdings.json` with HTTP 200, then select two live schemes and run an analysis. Confirm the deployment is connected to the default branch so future commits publish automatically.
4. In GitHub, open **Actions → Refresh AMC holdings → Run workflow** on the default branch. The workflow requests write access to repository contents. If branch rules prevent the workflow bot from pushing, use the repository’s normal review and merge process for the generated JSON.
5. Inspect the run log. If the data or published source status changed, check that Netlify built the new commit. An unchanged run produces no commit or deploy.

The daily workflow refreshes both the AMFI directory and the supported AMC holdings. A directory change can also trigger a Netlify build. The scheduled workflow runs daily at 03:23 UTC (08:53 IST). GitHub can delay scheduled jobs. Public Netlify deployment and repository write access depend on the owner’s accounts.

## Refresh or manually import

```sh
npm run refresh
```

Use `NODE_USE_ENV_PROXY=1 npm run refresh` with Node 24 if your configured environment requires an HTTP proxy. Each run rediscovers the newest workbook per scheme and downloads it again, including same-month revisions. If an official listing gives conflicting files for the same month, the check fails safely and the owner can validate the correct file via import.

Download the supported scheme’s official spreadsheet and supply its official URL. The command validates using the same parser and refuses to roll a scheme back to an older month. If the URL contains a recognizable month-end date, it must match the workbook. Provide the exact URL from the AMC and review changes before committing.

```sh
npm run import -- hdfc-flexi /path/to/official.xlsx 'https://files.hdfcfund.com/path/to/official.xlsx'
npm test
npm run build
```

A manual import can cover any registered scheme. Automatic refresh respects a manual snapshot when the official listing still points to a different file for the same month or lists an older month. Once a newer month appears or the manual URL appears in the listing, automated checks resume for that scheme.

The browser shows portfolio date and the last **published** source check separately. Published check timestamps advance when holdings or the file revision changes or a scheme transitions between a successful and failed check. Daily check details are in GitHub Actions logs. An unchanged heartbeat does not trigger a Netlify build. A failed check preserves the last verified snapshot and publishes a warning upon transition. A scheme without a verified snapshot is marked “Holdings unavailable” and is absent from the live selector. The page flags a snapshot as stale at the start of the 11th day of the second month after the portfolio date, in India. For example, October holdings become stale on 11 December. A source can fail before a snapshot is stale.

## Add an AMC or scheme

1. Identify the official full monthly portfolio listing and workbook. Verify the month end, scheme identity, all equity positions, share-class options and percentage basis in the actual workbook.
2. Register the official HTTPS host allowlist, disclosure page, stable scheme ID, category, worksheet if applicable and verified aliases in `scripts/registry.js`.
3. Extend `discover` in `scripts/refresh.js` for the official listing format. Adapt `scripts/parser.js` for any different workbook layout and add regression tests for its percentage formats, section boundaries, excluded assets and reconciliation.
4. Run `npm run refresh`, inspect the source links and compare the normalized totals with the official workbook. Commit registry, parser, tests and verified dataset together.

## Calculation and validation

Weighted overlap is the sum of the smaller of each pair’s disclosed weights, matched by ISIN. The number of shared stocks counts distinct ISINs. “Held by all” is the intersection of the selected schemes’ stock sets. The full holdings table takes their union. Sector totals group the same eligible weights into consistent broad sectors. Unrecognized sector names appear as Unclassified.

Equity weights retain the total scheme net-assets denominator. Positive disclosed market values with weights rounded to zero are divided by total scheme net assets so small positions remain visible. The app shows positive values below its display precision as “<0.01%” and reported holdings with zero market value as “Zero-valued”. Equity includes direct long domestic and foreign shares, including the physical stock leg of arbitrage. Cash, debt, derivatives, REITs, InvITs and fund units are excluded. Each scheme’s share-class NAV notes establish Direct, Regular, Growth and IDCW as aliases of its one reported portfolio.

The parser validates official host, dated workbook, scheme identity, columns, security classification, quantity, ISIN checksum and NAV totals. It reconciles eligible sections to their disclosed market-value subtotals. Identical position records cause validation to fail, while distinct eligible positions for the same ISIN are combined. Weight checks tolerate normal disclosure rounding. Source changes that alter or obscure these checks can require an adapter update.

## Local deployment verification

The source ZIP includes the workflow, Netlify configuration, lockfile, tests, AMFI scheme directory and normalized holdings snapshot. It excludes installed packages, build output, raw downloaded workbooks and credentials. Local verification covered a fresh dependency install, development launch, the real official-source refresh, a same-source manual import, unit tests, the production build and Chromium verification against the generated bundle. GitHub and Netlify publication are owner steps.

## On-demand holdings across the market

The AMFI directory matches scheme codes to the public amcs.fund disclosure API. The secondary index links 2,117 scheme names across 55 AMC indices. It prefers exact AMFI codes. If the provider omits a code, the index requires an exact normalized scheme name within an AMC corroborated by at least three code matches. A match means the app can request the scheme’s holdings. It does not guarantee that the response exists, passes validation or contains direct stocks. The 163 bundled workbook-verified schemes take precedence.

Choose **Compare** or **Add to portfolio** next to a matched directory entry. The browser requests only the selected scheme’s identifier from the provider. Investor amounts stay in the browser tab. The app checks the returned AMFI code and AMC, month-end date, number of holdings, equity asset types, ISIN checksums, and equity weights against published AUM and totals. The comparison labels secondary holdings and links to the provider’s scheme page. No external holdings responses are stored in this repository or sent to Netlify. Direct stock and sector results do not include look-through positions. A verified absence of direct equity is labelled separately from a missing or invalid response.

The workflow refreshes the routing index daily with `npm run provider:index`. An unchanged index does not trigger a build. On-demand holdings are fetched independently when an investor selects a scheme. Provider uptime, coverage and timing affect availability. Client-facing deployments that require guaranteed coverage or uptime should have a provider agreement and an independent validation plan. [amcs.fund API and sources](https://amcs.fund/methodology#api)


## Direct-equity coverage audit

The 7 December 2026 check used AMFI categories to identify schemes likely to hold stocks directly. It included equity funds, qualifying ETFs and index funds, hybrids, and relevant solution-oriented funds. It excluded fund-of-funds and obvious bond, liquid, or commodity products. The count uses at least one NAV reported in the prior 30 days as a recency signal. It does not establish whether a scheme is open to new investments.

Of **1,420** schemes in that audit, **1,404** had a matching provider route or a bundled verified workbook. The app validates secondary holdings at selection time. A route is a source match and does not ensure the current response contains valid direct-equity holdings.

Open the directory and filter **Exposure category → May hold stocks directly**. To repeat the audit with a downloaded AMFI NAV file, run `npm run audit:equity -- /path/to/NAVAll.txt YYYY-MM-DD`. [AMFI scheme feed](https://portal.amfiindia.com/spages/NAVAll.txt)

The 16 schemes without a matched and usable holdings source at the audit date are listed below. Samco published a November holdings PDF without ISINs, so it remains unavailable for stock-level matching. [Samco holdings PDF](https://www.samcomf.com/download-holding-pdf/ESDGG)

- Axis Mutual Fund · Axis Nifty EV & New Age Automotive Index Fund
- Carnelian Mutual Fund · Carnelian Small Cap Fund
- Choice Mutual Fund · Choice Nifty 50 Index Fund
- Choice Mutual Fund · Choice Nifty Next 50 Index Fund
- Edelweiss Mutual Fund · Edelweiss Nifty Energy ETF
- Groww Mutual Fund · Groww Nifty India Railways PSU Index Fund
- Groww Mutual Fund · Groww Nifty Smallcap 250 Momentum Quality 100 Index Fund
- Kotak Mahindra Mutual Fund · Kotak Nifty Realty Index Fund
- Mirae Asset Mutual Fund · Mirae Asset BSE 500 Dividend Leaders 50 ETF
- Motilal Oswal Mutual Fund · Motilal Oswal Nifty Private Bank ETF
- Motilal Oswal Mutual Fund · Motilal Oswal Nifty PSU Bank ETF
- Motilal Oswal Mutual Fund · Motilal Oswal Nifty REITS & Realty ETF
- Motilal Oswal Mutual Fund · Motilal Oswal Nifty500 Growth 50 ETF
- Samco Mutual Fund · Samco Equity Savings Fund
- UTI Mutual Fund · UTI Nifty India New Age Consumption Index Fund
- Zerodha CASE Mutual Fund · Zerodha CASE BSE TOP 10 BANKS ETF
