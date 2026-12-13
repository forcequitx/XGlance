import { HOUR_S } from '../time.ts';
import type { CoinGecko } from './client.ts';

/** Units of each requested currency per US dollar, keyed by upper-case code; codes CoinGecko does not know are left out. Its
rates are per BTC, so each is divided by the dollar's. */
export async function exchangeRates(cg: CoinGecko, currencies: string[]): Promise<Record<string, number>> {
  const res = await cg.get<{ rates: Record<string, { value: number }> }>('/exchange_rates', HOUR_S / 2);
  const usd = res?.rates.usd?.value;
  if (!usd) throw new Error('CoinGecko exchange rates have no US dollar rate');
  return Object.fromEntries(
    currencies.flatMap((code) => {
      const value = res.rates[code]?.value;
      return value ? [[code.toUpperCase(), value / usd]] : [];
    }),
  );
}
