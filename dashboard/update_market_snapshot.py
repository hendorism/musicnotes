"""Refresh the dashboard snapshot: python dashboard/update_market_snapshot.py"""
import csv
import io
import json
import math
import re
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

OUTPUT = Path(__file__).with_name('market-snapshot.json')
FED_URL = 'https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip'
GDP_URL = 'https://convextrade.com/api/public/data/GDP?start=2020-01-01'
SPY_URL = 'https://query1.finance.yahoo.com/v8/finance/chart/SPY?range=2y&interval=1d'


def download(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Dashboard data updater)'})
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read()


def wilder_rsi(closes, period=14):
    if len(closes) <= period:
        raise ValueError('Not enough daily closes for RSI')
    changes = [b-a for a, b in zip(closes, closes[1:])]
    gain = sum(max(d, 0) for d in changes[:period])/period
    loss = sum(max(-d, 0) for d in changes[:period])/period
    for change in changes[period:]:
        gain = (gain*(period-1)+max(change, 0))/period
        loss = (loss*(period-1)+max(-change, 0))/period
    return 50.0 if gain == loss == 0 else 100.0 if loss == 0 else 100-100/(1+gain/loss)


def price_metrics(chart, now):
    result = chart['chart']['result'][0]
    quotes = result['indicators']['quote'][0]['close']
    today = now.astimezone(timezone.utc).date()
    close_time = result['meta']['currentTradingPeriod']['regular']['end']
    completed = [(timestamp, float(close)) for timestamp, close in zip(result['timestamp'], quotes)
                 if close is not None and math.isfinite(float(close)) and close > 0
                 and (datetime.fromtimestamp(timestamp, timezone.utc).date() < today
                      or now.timestamp() >= close_time)]
    if len(completed) < 252:
        raise ValueError('Need 252 completed daily prices')
    closes = [close for _, close in completed]
    date = datetime.fromtimestamp(completed[-1][0], timezone.utc).date().isoformat()
    values = {'spy': closes[-1], 'rsi': wilder_rsi(closes),
              'sma': closes[-1]/(sum(closes[-200:])/200),
              'drawdown': (closes[-1]/max(closes[-252:])-1)*100}
    return {key: {'value': value, 'date': date, 'source': SPY_URL} for key, value in values.items()}


def fed_equity_points(payload):
    with zipfile.ZipFile(io.BytesIO(payload)) as archive:
        for name in archive.namelist():
            if not name.endswith('.csv'):
                continue
            text = archive.read(name).decode('utf-8-sig')
            if 'LM883164115.Q' not in text.splitlines()[0]:
                continue
            points = {}
            for row in csv.DictReader(io.StringIO(text)):
                match = re.fullmatch(r'(\d{4}):Q([1-4])', row['date'])
                value = row.get('LM883164115.Q', '')
                if match and value not in ('', 'ND'):
                    year, quarter = map(int, match.groups())
                    points[f'{year}-{(quarter-1)*3+1:02d}-01'] = float(value)
            if points:
                return points
    raise ValueError('Public corporate equity series missing from Fed release')


def buffett_metric(equities, gdp):
    common = sorted(set(equities) & set(gdp))
    if not common:
        raise ValueError('No matching equity/GDP quarter')
    date = common[-1]
    if equities[date] <= 0 or gdp[date] <= 0:
        raise ValueError('Invalid market-cap or GDP observation')
    return {'value': equities[date]/1000/gdp[date]*100, 'date': date,
            'equityMillionsUSD': equities[date], 'gdpBillionsUSD': gdp[date],
            'source': FED_URL, 'gdpSource': GDP_URL,
            'method': 'LM883164115.Q / 1000 / GDP * 100; matched quarter, quarterly market value / annualized nominal GDP'}


def main():
    now = datetime.now(timezone.utc)
    saved = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {'metrics': {}}
    errors = {}
    try:
        saved['metrics'].update(price_metrics(json.loads(download(SPY_URL)), now))
    except Exception as error:
        errors['equities'] = str(error)
    try:
        equities = fed_equity_points(download(FED_URL))
        result = json.loads(download(GDP_URL))
        gdp = {p['date']: float(p['value']) for p in result['data'] if p['value'] is not None}
        saved['metrics']['buffett'] = buffett_metric(equities, gdp)
    except Exception as error:
        errors['buffett'] = str(error)
    saved['checkedAt'] = now.isoformat()
    saved['errors'] = errors
    OUTPUT.write_text(json.dumps(saved, indent=2, allow_nan=False)+'\n', encoding='utf-8')
    print(json.dumps({'dates': {key: value['date'] for key, value in saved['metrics'].items()}, 'errors': errors}))
    if errors:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
