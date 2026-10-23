import importlib.util
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

spec = importlib.util.spec_from_file_location('metrics', Path(__file__).with_name('update_market_snapshot.py'))
metrics = importlib.util.module_from_spec(spec)
spec.loader.exec_module(metrics)

class MetricsTests(unittest.TestCase):
    def test_wilder_reference(self):
        prices=[44.34,44.09,44.15,43.61,44.33,44.83,45.10,45.42,45.84,46.08,45.89,46.03,45.61,46.28,46.28]
        self.assertAlmostEqual(metrics.wilder_rsi(prices),70.464135,places=5)
        self.assertAlmostEqual(metrics.wilder_rsi(prices+[46]),66.249619,places=5)

    def test_rsi_extremes(self):
        self.assertEqual(metrics.wilder_rsi(list(range(30))),100)
        self.assertEqual(metrics.wilder_rsi(list(range(30,0,-1))),0)
        self.assertEqual(metrics.wilder_rsi([1]*30),50)
        with self.assertRaises(ValueError): metrics.wilder_rsi([1]*14)

    def test_buffett_units_and_matching_quarter(self):
        value=metrics.buffett_metric({'2026-01-01':60000000,'2026-04-01':90000000},{'2026-01-01':30000,'2026-07-01':40000})
        self.assertEqual(value['value'],200)
        self.assertEqual(value['date'],'2026-01-01')
        with self.assertRaises(ValueError): metrics.buffett_metric({'a':1},{'b':2})

    def test_partial_session_excluded(self):
        now=datetime(2026,10,22,18,tzinfo=timezone.utc)
        stamps=[int((now-timedelta(days=300-i)).timestamp()) for i in range(301)]
        chart={'chart':{'result':[{'meta':{'currentTradingPeriod':{'regular':{'end':int(now.timestamp()+7200)}}},'timestamp':stamps,'indicators':{'quote':[{'close':[100]*300+[200]}]}}]}}
        result=metrics.price_metrics(chart,now)
        self.assertEqual(result['spy']['value'],100)
        self.assertEqual(result['spy']['date'],'2026-10-21')
        self.assertEqual(result['sma']['value'],1)
        self.assertEqual(result['drawdown']['value'],0)
        self.assertEqual(metrics.price_metrics(chart,now+timedelta(hours=3))['spy']['value'],200)

if __name__=='__main__': unittest.main()
