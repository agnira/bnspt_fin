import { useState, useEffect } from 'react';
import { CURRENCY_RATES } from '../types';

const CACHE_KEY_RATE = 'studio-finance-usd-rate';
const CACHE_KEY_DATE = 'studio-finance-rate-date';

export function useExchangeRates() {
  const [usdToIdr, setUsdToIdr] = useState(CURRENCY_RATES.USD * 0.9);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const cachedRate = localStorage.getItem(CACHE_KEY_RATE);
    const cachedDate = localStorage.getItem(CACHE_KEY_DATE);

    if (cachedRate && cachedDate === today) {
      const rate = parseFloat(cachedRate);
      CURRENCY_RATES.USD = rate * 0.9;
      CURRENCY_RATES.USDT = rate;
      setUsdToIdr(rate * 0.9);
      setLoading(false);
      return;
    }

    fetch('https://open.er-api.com/v6/latest/USD')
      .then(r => r.json())
      .then(data => {
        const raw = data?.rates?.IDR ?? CURRENCY_RATES.USD;
        localStorage.setItem(CACHE_KEY_RATE, String(raw));
        localStorage.setItem(CACHE_KEY_DATE, today);
        CURRENCY_RATES.USD = raw * 0.9;
        CURRENCY_RATES.USDT = raw;
        setUsdToIdr(raw * 0.9);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return { usdToIdr, loading };
}
