import { USD, type Money } from '@xglance/shared/format';

import type { Currency } from './config';
import { sendMessage } from './messages';

/** The chosen currency with its exchange rate from the background; US dollars when the rate cannot be loaded. */
export async function loadMoney(currency: Currency): Promise<Money> {
  if (currency === 'USD') return USD;
  const rates = await sendMessage('exchangeRates').catch(() => null);
  const rate = rates?.[currency];
  return rate ? { currency, rate } : USD;
}
