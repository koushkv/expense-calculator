import { parseISODate, today, addDays } from './dates';

export interface CurrencyInfo {
  code: string;
  label: string;
  locale?: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'INR', label: 'Indian Rupee (₹)', locale: 'en-IN' },
  { code: 'USD', label: 'US Dollar ($)', locale: 'en-US' },
  { code: 'EUR', label: 'Euro (€)' },
  { code: 'GBP', label: 'British Pound (£)', locale: 'en-GB' },
  { code: 'AED', label: 'UAE Dirham (AED)', locale: 'en-AE' },
  { code: 'SAR', label: 'Saudi Riyal (SAR)' },
  { code: 'QAR', label: 'Qatari Riyal (QAR)' },
  { code: 'KWD', label: 'Kuwaiti Dinar (KWD)' },
  { code: 'OMR', label: 'Omani Rial (OMR)' },
  { code: 'SGD', label: 'Singapore Dollar (S$)', locale: 'en-SG' },
  { code: 'MYR', label: 'Malaysian Ringgit (RM)', locale: 'en-MY' },
  { code: 'AUD', label: 'Australian Dollar (A$)', locale: 'en-AU' },
  { code: 'NZD', label: 'New Zealand Dollar (NZ$)', locale: 'en-NZ' },
  { code: 'CAD', label: 'Canadian Dollar (C$)', locale: 'en-CA' },
  { code: 'LKR', label: 'Sri Lankan Rupee (Rs)' },
  { code: 'NPR', label: 'Nepalese Rupee (Rs)' },
  { code: 'PKR', label: 'Pakistani Rupee (Rs)' },
  { code: 'BDT', label: 'Bangladeshi Taka (৳)' },
  { code: 'ZAR', label: 'South African Rand (R)', locale: 'en-ZA' },
  { code: 'NGN', label: 'Nigerian Naira (₦)' },
  { code: 'KES', label: 'Kenyan Shilling (KSh)' },
  { code: 'JPY', label: 'Japanese Yen (¥)' },
  { code: 'CNY', label: 'Chinese Yuan (¥)' },
  { code: 'PHP', label: 'Philippine Peso (₱)' },
  { code: 'IDR', label: 'Indonesian Rupiah (Rp)' },
  { code: 'BRL', label: 'Brazilian Real (R$)' },
  { code: 'MXN', label: 'Mexican Peso (MX$)' },
  { code: 'CHF', label: 'Swiss Franc (CHF)' },
];

const REGION_CURRENCY: Record<string, string> = {
  IN: 'INR', US: 'USD', GB: 'GBP', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', OM: 'OMR',
  SG: 'SGD', MY: 'MYR', AU: 'AUD', NZ: 'NZD', CA: 'CAD', LK: 'LKR', NP: 'NPR', PK: 'PKR',
  BD: 'BDT', ZA: 'ZAR', NG: 'NGN', KE: 'KES', JP: 'JPY', CN: 'CNY', PH: 'PHP', ID: 'IDR',
  BR: 'BRL', MX: 'MXN', CH: 'CHF', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR',
  IE: 'EUR', PT: 'EUR', BE: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
};

export function browserLocale(): string {
  if (typeof navigator === 'undefined') return 'en-US';
  return navigator.language || 'en-US';
}

const ZONE_CURRENCY: Record<string, string> = {
  'Asia/Kolkata': 'INR', 'Asia/Calcutta': 'INR', 'Asia/Dubai': 'AED', 'Asia/Riyadh': 'SAR', 'Asia/Qatar': 'QAR',
  'Asia/Kuwait': 'KWD', 'Asia/Muscat': 'OMR', 'Asia/Singapore': 'SGD', 'Asia/Kuala_Lumpur': 'MYR', 'Asia/Colombo': 'LKR',
  'Asia/Kathmandu': 'NPR', 'Asia/Katmandu': 'NPR', 'Asia/Karachi': 'PKR', 'Asia/Dhaka': 'BDT', 'Europe/London': 'GBP',
  'Africa/Johannesburg': 'ZAR', 'Africa/Lagos': 'NGN', 'Africa/Nairobi': 'KES', 'Asia/Tokyo': 'JPY', 'Asia/Manila': 'PHP',
  'Asia/Jakarta': 'IDR', 'Pacific/Auckland': 'NZD',
};

/** Best guess for a new project's currency: time zone first (phones often use "English (US)"), then language region. */
export function guessCurrency(locale = browserLocale()): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && ZONE_CURRENCY[zone]) return ZONE_CURRENCY[zone];
    if (zone?.startsWith('Australia/')) return 'AUD';
  } catch {
    /* ignore */
  }
  const region = locale.split('-')[1]?.toUpperCase();
  return (region && REGION_CURRENCY[region]) || 'INR';
}

function localeFor(currency: string): string {
  const known = CURRENCIES.find((c) => c.code === currency)?.locale;
  return known || browserLocale();
}

const fmtCache = new Map<string, Intl.NumberFormat>();
function nf(key: string, locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  let f = fmtCache.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale, opts);
    } catch {
      f = new Intl.NumberFormat('en-US', { ...opts, style: 'decimal' });
    }
    fmtCache.set(key, f);
  }
  return f;
}

/** ₹1,25,000 — whole numbers by default, paise/cents only when present. */
export function money(value: number, currency: string, opts: { decimals?: boolean } = {}): string {
  const v = Number.isFinite(value) ? value : 0;
  const hasFraction = Math.abs(v - Math.round(v)) > 0.004;
  const digits = opts.decimals || hasFraction ? 2 : 0;
  const locale = localeFor(currency);
  return nf(`m|${currency}|${digits}`, locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
}

/** Short form for chart axes and tight spaces: ₹1.2L, $45K. */
export function moneyCompact(value: number, currency: string): string {
  const locale = localeFor(currency);
  return nf(`c|${currency}`, locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Number.isFinite(value) ? value : 0);
}

export function currencySymbol(currency: string): string {
  const parts = nf(`s|${currency}`, localeFor(currency), {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value || currency;
}

export function number(value: number, maxDigits = 2): string {
  return nf(`n|${maxDigits}`, browserLocale(), { maximumFractionDigits: maxDigits }).format(value);
}

export function percent(fraction: number): string {
  if (!Number.isFinite(fraction)) return '–';
  const p = fraction * 100;
  if (p > 0 && p < 1) return '<1%';
  return `${Math.round(p)}%`;
}

const dfCache = new Map<string, Intl.DateTimeFormat>();
function df(key: string, opts: Intl.DateTimeFormatOptions) {
  let f = dfCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(browserLocale(), opts);
    dfCache.set(key, f);
  }
  return f;
}

/** 30 Nov 2026 */
export function dateLong(iso: string): string {
  return df('long', { day: 'numeric', month: 'short', year: 'numeric' }).format(parseISODate(iso));
}

/** Mon, 30 Nov */
export function dateWithWeekday(iso: string): string {
  const now = today();
  const sameYear = iso.slice(0, 4) === now.slice(0, 4);
  return df(sameYear ? 'wd' : 'wdy', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(parseISODate(iso));
}

/** Today / Yesterday / Mon, 30 Nov */
export function dateFriendly(iso: string): string {
  const now = today();
  if (iso === now) return 'Today';
  if (iso === addDays(now, -1)) return 'Yesterday';
  return dateWithWeekday(iso);
}

/** 30 Nov */
export function dateShort(iso: string): string {
  return df('short', { day: 'numeric', month: 'short' }).format(parseISODate(iso));
}

/** Nov 2026 / Nov (with `short`) */
export function monthLabel(month: string, short = false): string {
  const d = parseISODate(`${month}-01`);
  return df(short ? 'ms' : 'ml', short ? { month: 'short' } : { month: 'long', year: 'numeric' }).format(d);
}

export function timeAgo(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${number(n, 0)} ${n === 1 ? one : many}`;
}
