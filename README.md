# ArbScope Pro — Android spot arbitrage scanner

## Included
- `index.html` — dashboard
- `style.css` — responsive dark theme
- `app.js` — public ticker + order-book scanner
- `manifest.json` — installable web-app metadata

## Run
Open `index.html` in a browser or deploy the folder to GitHub Pages / Netlify / another static host. HTTPS hosting is recommended. On Android Chrome, open the deployed site, browser menu → **Add to Home screen**.

## Important limitations
- Scanner only. It never places orders and requires no API keys.
- Reads public spot USDT ticker data from Binance, MEXC and Bitget.
- Filters by **gross spread in basis points**. 100 bps = 1.00%.
- Estimated net spread subtracts the editable taker fee estimates only.
- Use “Check depth” to fetch order books for the selected pair and simulate a trade size.
- The 24h quote-volume filter is a conservative liquidity screen. Bitget's ticker endpoint supplies quote volume; if unavailable, the volume field may be `n/a` and the pair will not pass a positive minimum volume filter.
- Direct browser requests depend on each exchange allowing CORS. If your browser/network blocks an exchange, its status will show an error. A small HTTPS proxy/backend is then required.
- No scanner can guarantee execution at displayed prices. Check fees, order-book depth, withdrawal/network status, transfer times, minimum order sizes, and account restrictions before trading.
