# Dashboard market data

Serve the repository over HTTP to view `dashboard/my_dashboard.html` (for example,
`python -m http.server 8000` from the repository root).

Economic indicators fetch public HTTPS feeds. Slow Convex and currency feeds are
cached locally for six hours to respect request limits. Refresh checks the feeds
while respecting that cache. Observation dates are shown, not just fetch times.
Metals are cached for 15 minutes. Missing feeds display Unavailable.

RSI, SPY close, the 200-day moving-average ratio, drawdown, and the Buffett
indicator use `market-snapshot.json`. Refresh this file with:

```
python dashboard/update_market_snapshot.py
```

The updater requires only Python's standard library and network access. It does
not commit or push. Publish the updated JSON with the rest of the site. There is
currently no scheduled updater. Equity snapshots older than seven days are marked
stale. The quarterly Buffett reading is marked stale after 270 days from its
quarter's start, allowing for quarterly publication lags. Its source and matching
GDP quarter are recorded in the JSON. Failed updates retain prior observations
and return a failing exit code.

The Buffett calculation uses Federal Reserve series LM883164115.Q, public
corporate equities at market value in millions USD, divided by matching-quarter
annualized nominal GDP in billions USD, after converting millions to billions.
SPY RSI uses Wilder's 14-period calculation over completed daily closes. These
are descriptive measures rather than trading instructions.

The ISS display updates every 500 ms by interpolating timestamped orbital
predictions from Where the ISS at?. It requests ten two-second predictions every
five seconds, pauses in hidden tabs, retries more slowly after errors, and never
extrapolates beyond the supplied time window. Coordinates are labeled as
interpolated orbital positions. No API key is required.
