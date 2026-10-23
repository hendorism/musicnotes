/* Economic metrics: source observations, never synthetic live market quotes. */
(() => {
  const SIX_HOURS = 6 * 60 * 60 * 1000;
  const rows = [
    ['Currency', 'usdToMxn', 'Dollar → pesos', 'Mexican pesos received for one U.S. dollar. A higher reading means the dollar buys more pesos. This is an indicative reference rate, not the retail rate or fees offered by a bank.', 'https://www.exchangerate-api.com/'],
    ['Currency', 'mxnToUsd', 'Peso → dollars', 'U.S. dollars received for one Mexican peso, calculated as the reciprocal of USD/MXN. A higher reading means the peso buys more dollars. Actual exchange services include spreads and fees.', 'https://www.exchangerate-api.com/'],
    ['Metals', 'gold', 'Gold', 'The spot price of a troy ounce of gold in U.S. dollars. Gold is sensitive to real interest rates, currency moves, and demand for defensive assets. Spot prices exclude dealer premiums and storage costs.', 'https://api.gold-api.com/price/XAU'],
    ['Metals', 'silver', 'Silver', 'The spot price of a troy ounce of silver in U.S. dollars. Silver combines investment demand with industrial uses, so it can respond to manufacturing trends as well as precious-metal sentiment.', 'https://api.gold-api.com/price/XAG'],
    ['Metals', 'goldSilver', 'Gold / silver', 'Gold price divided by silver price, using dollars per troy ounce for both. It shows how many ounces of silver equal one ounce of gold. A high ratio means gold is expensive relative to silver, not necessarily that either metal must reverse.', 'https://convextrade.com/metrics/gold'],
    ['Energy', 'wti', 'WTI crude oil', 'West Texas Intermediate is a benchmark for U.S. light sweet crude oil, quoted in dollars per barrel. It reflects oil supply, demand, inventories, transport constraints, and geopolitical risk. This is a daily spot observation, not a live futures quote.', 'https://fred.stlouisfed.org/series/DCOILWTICO'],
    ['Energy', 'brent', 'Brent crude oil', 'Brent is a global crude-oil benchmark quoted in dollars per barrel. Comparing Brent with WTI helps distinguish global oil conditions from U.S. supply and transport conditions. The displayed value is a daily spot observation.', 'https://fred.stlouisfed.org/series/DCOILBRENTEU'],
    ['Energy', 'gas', 'Henry Hub natural gas', 'The U.S. natural-gas spot benchmark at Henry Hub in Louisiana, in dollars per million British thermal units (MMBtu). Weather, storage, production, and LNG exports influence it. These units differ from crude oil, so the prices are not directly comparable.', 'https://fred.stlouisfed.org/series/DHHNGSP'],
    ['Energy', 'oilSpread', 'Brent − WTI', 'Brent spot price minus WTI spot price, in dollars per barrel, using the latest date shared by both series. A positive spread means Brent commands a premium. The gap can reflect quality, geography, transport costs, and regional supply conditions.', 'https://convextrade.com/metrics/dcoilbrenteu'],
    ['Markets & valuation', 'buffett', 'Buffett indicator', 'U.S. publicly traded corporate equity market value divided by annualized nominal GDP, multiplied by 100. This quarterly Federal Reserve / BEA version compares market size with economic output. A high ratio can indicate rich valuations, but global earnings, interest rates, and changing market structure limit comparisons with history. It is not a short-term timing signal.', 'https://fred.stlouisfed.org/series/BOGZ1LM883164115Q'],
    ['Markets & valuation', 'rsi', 'SPY RSI · 14-day', 'The Relative Strength Index measures momentum on a scale from 0 to 100. This reading uses Wilder smoothing of gains and losses over 14 trading days of completed SPY daily closing prices. Readings above 70 are often called overbought and below 30 oversold, but strong trends can remain extreme. RSI is asset-specific and does not predict a reversal by itself.', 'https://chartschool.stockcharts.com/table-of-contents/technical-indicators-and-overlays/technical-indicators/relative-strength-index-rsi'],
    ['Markets & valuation', 'spy', 'SPY close', 'The last completed daily closing price of SPY, the ETF that tracks the S&P 500. It provides context for the RSI and moving-average metrics below. This is a daily snapshot rather than a live intraday quote.', 'https://finance.yahoo.com/quote/SPY/'],
    ['Markets & valuation', 'sma', 'SPY / 200-day average', 'SPY closing price divided by its simple average over the last 200 trading-day closes. A ratio above 1 means SPY is above that long-term trend line; below 1 means it is below. Moving averages lag prices and can give repeated false signals in choppy markets.', 'https://finance.yahoo.com/quote/SPY/'],
    ['Markets & valuation', 'drawdown', 'SPY 252-day drawdown', 'The percentage distance of the latest completed SPY close below its highest close over the last 252 trading sessions, approximately one trading year. Zero means a new closing high within that window. This measures recent downside from a peak, not future risk or an intraday 52-week high.', 'https://finance.yahoo.com/quote/SPY/'],
    ['Markets & valuation', 'vix', 'VIX', 'The Cboe Volatility Index summarizes approximately 30-day expected S&P 500 volatility implied by options prices. Higher values mean options imply larger moves, not necessarily falling prices. This is the latest published daily close.', 'https://www.cboe.com/tradable_products/vix/'],
    ['Rates & economy', 'treasury', '10-year Treasury', 'The annualized yield on U.S. 10-year Treasury debt. It is a benchmark for borrowing costs and reflects expectations for inflation, growth, and future interest rates. Bond prices generally move in the opposite direction to yields.', 'https://fred.stlouisfed.org/series/DGS10'],
    ['Rates & economy', 'curve', '10-year − 2-year yield', 'The 10-year Treasury yield minus the 2-year yield, shown in percentage points. A negative spread is an inverted yield curve, historically associated with tighter policy and elevated recession risk. It is an imperfect signal with a variable lead time.', 'https://fred.stlouisfed.org/series/T10Y2Y'],
    ['Rates & economy', 'credit', 'High-yield credit spread', 'The ICE BofA U.S. high-yield option-adjusted spread measures the extra yield lower-rated corporate bonds offer over a Treasury curve, in percentage points. Wider spreads suggest investors demand more compensation for credit and liquidity risk.', 'https://fred.stlouisfed.org/series/BAMLH0A0HYM2'],
    ['Rates & economy', 'unemployment', 'U.S. unemployment', 'The seasonally adjusted share of the civilian labor force without a job who are available and actively looking for work. This monthly measure excludes people outside the labor force and does not fully capture underemployment.', 'https://fred.stlouisfed.org/series/UNRATE']
  ];
  const body = document.getElementById('economicRows');
  let group;
  for (const [section, id, label, explanation, url] of rows) {
    if (group !== section) {
      group = section;
      const tr = body.insertRow(); tr.className = 'metric-group';
      const th = document.createElement('th'); th.colSpan = 3; th.scope = 'colgroup'; th.textContent = group; tr.append(th);
    }
    const tr = body.insertRow();
    const name = tr.insertCell();
    const details = document.createElement('details');
    const summary = document.createElement('summary'); summary.textContent = label;
    const description = document.createElement('div'); description.className = 'metric-description';
    const p = document.createElement('p'); p.textContent = explanation;
    const link = document.createElement('a'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Source / methodology ↗';
    description.append(p, link); details.append(summary, description); name.append(details);
    const value = tr.insertCell(); value.id = id + 'Value'; value.textContent = 'Loading...';
    const date = tr.insertCell(); date.id = id + 'Date'; date.className = 'indicator-source'; date.textContent = '—';
  }
  function show(id, value, date) {
    document.getElementById(id + 'Value').textContent = value;
    document.getElementById(id + 'Date').textContent = date || '—';
  }
  function dateLabel(date) { return String(date).slice(0, 10); }
  async function json(url) {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 15000);
    try { const r = await fetch(url, {signal: controller.signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(timer); }
  }
  // Persist slow feeds to stay within the public API's daily request budget.
  const pending = new Map();
  async function cached(url, ttl = SIX_HOURS) {
    const key = 'dashboard-metrics-v1:' + url;
    try { const saved = JSON.parse(localStorage.getItem(key)); if (saved && Date.now() - saved.time < ttl) return saved.data; } catch (_) {}
    if (pending.has(url)) return pending.get(url);
    const promise = json(url).then(data => { try {localStorage.setItem(key, JSON.stringify({time:Date.now(), data}));} catch (_) {} return data; }).finally(() => pending.delete(url));
    pending.set(url, promise); return promise;
  }
  async function series(id) {
    const data = await cached('https://convextrade.com/api/public/data/' + id);
    const points = data.data.filter(p => p.value !== null && p.value !== '' && Number.isFinite(Number(p.value))).map(p => ({date:p.date, value:Number(p.value)})).sort((a,b) => a.date.localeCompare(b.date));
    if (!points.length) throw new Error(id + ': no observations');
    return points;
  }
  const definitions = [
    ['wti','DCOILWTICO','$','/bbl'], ['brent','DCOILBRENTEU','$','/bbl'], ['gas','DHHNGSP','$','/MMBtu'],
    ['vix','VIXCLS','',''], ['treasury','DGS10','','%'], ['curve','T10Y2Y','',' pp'], ['credit','BAMLH0A0HYM2','',' pp'], ['unemployment','UNRATE','','%']
  ];
  let busy = false;
  async function refresh() {
    if (busy) return; busy = true;
    const button = document.getElementById('refreshIndicators'); button.disabled = true;
    for (const [,id] of rows) show(id,'Loading...');
    const tasks = definitions.map(async ([id, ticker, prefix, suffix]) => {
      const points = await series(ticker); const latest = points[points.length-1];
      show(id, prefix + latest.value.toFixed(2) + suffix, dateLabel(latest.date));
    });
    tasks.push((async () => {
      const [wti, brent] = await Promise.all([series('DCOILWTICO'), series('DCOILBRENTEU')]);
      const byDate = new Map(wti.map(p => [p.date,p.value]));
      const common = [...brent].reverse().find(p => byDate.has(p.date));
      if (!common) throw new Error('No matching oil dates');
      show('oilSpread', '$' + (common.value-byDate.get(common.date)).toFixed(2) + '/bbl',dateLabel(common.date));
    })());
    tasks.push((async () => {
      const data = await cached('https://open.er-api.com/v6/latest/USD');
      const rate = Number(data.rates?.MXN); if (data.result !== 'success' || !Number.isFinite(rate) || rate <= 0) throw new Error('Invalid FX rate');
      const date = new Date(data.time_last_update_unix * 1000).toISOString().slice(0,10);
      show('usdToMxn',rate.toFixed(4) + ' MXN',date); show('mxnToUsd',(1/rate).toFixed(5) + ' USD',date);
    })());
    tasks.push((async () => {
      const metals = await Promise.all(['XAU','XAG'].map(async ticker => {
        const data = await cached('https://api.gold-api.com/price/' + ticker, 15*60*1000);
        if (!Number.isFinite(data.price) || data.price <= 0 || !data.updatedAt) throw new Error('Invalid metal quote');
        return {price:data.price, date:new Date(data.updatedAt).toISOString().slice(0,10)};
      }));
      show('gold','$'+metals[0].price.toFixed(2)+'/oz',metals[0].date); show('silver','$'+metals[1].price.toFixed(2)+'/oz',metals[1].date);
      show('goldSilver',(metals[0].price/metals[1].price).toFixed(2),metals.map(m=>m.date).sort()[0]);
    })());
    tasks.push((async () => {
      const data = await json('market-snapshot.json');
      for (const id of ['buffett','rsi','spy','sma','drawdown']) {
        const metric = data.metrics?.[id]; if (!metric || !Number.isFinite(metric.value) || !metric.date) continue;
        const age = (Date.now()-Date.parse(metric.date+'T00:00:00Z'))/86400000;
        const stale = age > (id === 'buffett' ? 270 : 7);
        const prefix = id === 'spy' ? '$' : '';
        const suffix = ['buffett','drawdown'].includes(id) ? '%' : id === 'sma' ? '×' : '';
        const asOf = id === 'buffett' ? metric.date.slice(0,4)+' Q'+(Math.floor((Number(metric.date.slice(5,7))-1)/3)+1) : metric.date;
        show(id,prefix+metric.value.toFixed(2)+suffix+(stale ? ' (stale)' : ''),asOf);
      }
    })());
    const results = await Promise.allSettled(tasks);
    for (const [,id] of rows) if (document.getElementById(id+'Value').textContent === 'Loading...') show(id,'Unavailable');
    const failed = results.filter(r=>r.status === 'rejected').length || rows.filter(([,id])=>document.getElementById(id+'Value').textContent === 'Unavailable').length;
    document.getElementById('indicatorUpdated').textContent = 'Checked ' + new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}) + (failed ? ' · some feeds unavailable' : ' · cached feeds respected');
    button.disabled = false; busy = false;
  }
  document.getElementById('refreshIndicators').addEventListener('click',refresh);
  refresh(); setInterval(() => {if (!document.hidden) refresh();}, SIX_HOURS);

  // Batch orbital predictions, then interpolate locally at 2 Hz (not two API calls/sec).
  let positions = [], issBusy = false, nextFetch = 0, issError = '';
  async function fetchISS() {
    if (document.hidden || issBusy || Date.now()<nextFetch) return;
    issBusy = true; nextFetch = Date.now()+5000;
    try {
      const now = Math.floor(Date.now()/1000);
      const timestamps = Array.from({length:10},(_,i)=>now+i*2).join(',');
      const data = await json('https://api.wheretheiss.at/v1/satellites/25544/positions?timestamps='+timestamps+'&units=kilometers');
      if (!Array.isArray(data) || data.length<2 || data.some(p=>![p.latitude,p.longitude,p.timestamp,p.altitude,p.velocity].every(Number.isFinite) || Math.abs(p.latitude)>90 || Math.abs(p.longitude)>180)) throw new Error('Invalid orbital positions');
      positions = data.sort((a,b)=>a.timestamp-b.timestamp); issError = '';
    } catch (_) {issError = 'Feed unavailable; retrying'; nextFetch=Date.now()+15000;}
    finally {issBusy=false;}
  }
  function renderISS() {
    if (document.hidden) return;
    const now=Date.now()/1000;
    const a=[...positions].reverse().find(p=>p.timestamp<=now);
    const b=positions.find(p=>p.timestamp>=now);
    const status=document.getElementById('issStatus');
    if (!a || !b) {
      document.getElementById('issLatitude').textContent='Unavailable'; document.getElementById('issLongitude').textContent='Unavailable';
      document.getElementById('issDetails').textContent=''; document.getElementById('issMap').href='https://wheretheiss.at/';
      status.textContent=issError || 'Waiting for current orbital positions...'; return;
    }
    const fraction=a.timestamp===b.timestamp ? 0 : (now-a.timestamp)/(b.timestamp-a.timestamp);
    const lat=a.latitude+(b.latitude-a.latitude)*fraction;
    const delta=((b.longitude-a.longitude+540)%360)-180;
    const lon=((a.longitude+delta*fraction+540)%360)-180;
    document.getElementById('issLatitude').textContent=Math.abs(lat).toFixed(4)+'° '+(lat<0?'S':'N');
    document.getElementById('issLongitude').textContent=Math.abs(lon).toFixed(4)+'° '+(lon<0?'W':'E');
    document.getElementById('issDetails').textContent='Altitude '+a.altitude.toFixed(0)+' km · speed '+a.velocity.toFixed(0)+' km/h';
    status.textContent=(issError ? issError+' · ' : '')+'Interpolated orbital position · '+new Date().toLocaleTimeString();
    document.getElementById('issMap').href='https://www.openstreetmap.org/?mlat='+lat.toFixed(4)+'&mlon='+lon.toFixed(4)+'#map=3/'+lat.toFixed(4)+'/'+lon.toFixed(4);
  }
  fetchISS(); setInterval(fetchISS,1000); setInterval(renderISS,500);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){nextFetch=0;fetchISS();}});
})();
