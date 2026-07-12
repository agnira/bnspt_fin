import { useState, useEffect, useCallback } from 'react';
import type { MarketData } from '../types';
import { CURRENCY_RATES } from '../types';

const CACHE_KEY = 'studio-finance-market-data';
const CACHE_TTL = 15 * 60 * 1000;

const DEFAULTS: MarketData = {
  idx30: { price: 7000, change_pct: null, updated_at: null },
  usd_idr: CURRENCY_RATES.USDT,
  inflation_rate: 2.8,
  sbn_avg_yield: 6.85,
  gold_idr_per_gram: 1_250_000,
  usdt_idr: CURRENCY_RATES.USDT,
  last_updated: null,
};

function loadCached(): { data: MarketData; timestamp: number } | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { data: parsed.data, timestamp: parsed.timestamp };
    }
  } catch {
    // ignore parse errors
  }
  return null;
}

function saveCached(data: MarketData) {
  localStorage.setItem(CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }));
}

export function useMarketData() {
  const [data, setData] = useState<MarketData>(() => {
    const cached = loadCached();
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return { ...cached.data, usd_idr: CURRENCY_RATES.USD, usdt_idr: CURRENCY_RATES.USDT };
    }
    return { ...DEFAULTS, usd_idr: CURRENCY_RATES.USD, usdt_idr: CURRENCY_RATES.USDT };
  });
  const [loading, setLoading] = useState(true);
  const [isStale, setIsStale] = useState(false);

  const fetchMarketData = useCallback(async () => {
    setLoading(true);
    const cached = loadCached();
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setData({ ...cached.data, usd_idr: CURRENCY_RATES.USD, usdt_idr: CURRENCY_RATES.USDT });
      setIsStale(false);
      setLoading(false);
      return;
    }

    setIsStale(!!cached);

    const updated: MarketData = { ...data };

    try {
      const [goldRes, usdtRes] = await Promise.allSettled([
        fetch('https://api.binance.com/api/v3/ticker/price?symbol=XAUUSDT').then(r => r.json()),
        fetch('https://api.binance.com/api/v3/ticker/price?symbol=USDTIDR').then(r => r.json()),
      ]);

      if (goldRes.status === 'fulfilled' && goldRes.value?.price) {
        const xauUsd = parseFloat(goldRes.value.price);
        const usdToIdr = CURRENCY_RATES.USD;
        const gramsPerOz = 31.1035;
        updated.gold_idr_per_gram = (xauUsd * usdToIdr) / gramsPerOz;
      }

      if (usdtRes.status === 'fulfilled' && usdtRes.value?.price) {
        updated.usdt_idr = parseFloat(usdtRes.value.price);
      }

      updated.usd_idr = CURRENCY_RATES.USD;
      updated.last_updated = new Date().toISOString();
      saveCached(updated);
      setIsStale(false);
    } catch {
      // use fallback values on network error
    }

    setData(updated);
    setLoading(false);
  }, [data]);

  useEffect(() => {
    let cancelled = false;
    fetchMarketData().then(() => {
      if (!cancelled) {
        // fetch complete
      }
    });
    return () => { cancelled = true; };
  }, [fetchMarketData]);

  const setManualOverride = useCallback((key: keyof MarketData, value: number) => {
    setData(prev => {
      const next = { ...prev, [key]: value };
      saveCached(next);
      return next;
    });
  }, []);

  return { data, loading, isStale, refresh: fetchMarketData, setManualOverride };
}
