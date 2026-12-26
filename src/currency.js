// Currency helpers. Vendor prices stay in USD; every rupee amount is built
// here from the current USD→INR rate. The rate is fetched from a public
// exchange-rate endpoint at page load, cached in localStorage, and falls back
// to a cached or fixed planning rate when offline. Change the fallback here.

export const DEFAULT_USD_TO_INR = 90;
const RATE_CACHE_KEY = 'signal-usd-inr-rate-v1';
const PINNED_RATE_KEY = 'signal-usd-inr-pinned'; // test hook: skip live fetch
const RATE_MAX_AGE_MS = 60 * 60 * 1000; // refresh cached rate after 1 hour
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const DATE_LABEL = /^\d{1,2} [A-Z][a-z]{2} \d{4}$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

let currentRate = DEFAULT_USD_TO_INR;
let currentInfo = {
  rate: DEFAULT_USD_TO_INR,
  live: false,
  source: 'Fixed planning rate',
  date: null,
};
let pinnedRate = null;

function validRate(value) {
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 10 && rate <= 1000;
}

function roundRate(value) {
  return Math.round(value * 100) / 100;
}

function store() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function cleanText(value, fallback, maxLength) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;
}

function formatRateDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!match) return '';
  return `${Number(match[3])} ${MONTHS[Number(match[2]) - 1] || ''} ${match[1]}`.trim();
}

function readCache() {
  const raw = store()?.getItem(RATE_CACHE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !validRate(parsed.rate)) return null;
    const fetchedAt = Number(parsed.fetchedAt);
    const now = Date.now();
    // Ignore bad timestamps and future timestamps that would never expire.
    if (!Number.isFinite(fetchedAt) || fetchedAt > now + MAX_CLOCK_SKEW_MS) return null;
    return {
      rate: roundRate(Number(parsed.rate)),
      live: true,
      source: cleanText(parsed.source, 'Live exchange rate', 60),
      date: DATE_LABEL.test(parsed.date || '')
        ? parsed.date
        : formatRateDate(new Date(fetchedAt).toISOString().slice(0, 10)),
      fetchedAt,
    };
  } catch {
    return null;
  }
}

function writeCache(info) {
  try {
    store()?.setItem(RATE_CACHE_KEY, JSON.stringify({ ...info, fetchedAt: Date.now() }));
  } catch {
    // Storage can be blocked in private modes. The live rate still works in memory.
  }
}

export function getRateInfo() {
  return { ...currentInfo };
}

export function setUsdToInr(rate, info = {}) {
  if (!validRate(rate)) return false;
  const rounded = roundRate(Number(rate));
  currentRate = rounded;
  currentInfo = {
    rate: rounded,
    live: Boolean(info.live),
    source: cleanText(info.source, info.live ? 'Live exchange rate' : 'Fixed planning rate', 60),
    date: typeof info.date === 'string' && info.date ? info.date : null,
  };
  return true;
}

/** Convert a USD amount to a rounded INR planning amount. */
export function usdToInrAmount(usd) {
  return Math.round(Math.max(0, Number(usd) || 0) * currentRate);
}

function formatIndianUnit(value) {
  return value.toFixed(2).replace(/\.?0+$/, '');
}

/** Compact INR text: ₹, thousands, lakh (L), and crore (Cr). */
export function formatInr(amount) {
  const value = Math.max(0, Math.round(Number(amount) || 0));
  if (value === 0) return '₹0';
  if (value >= 1_00_00_000) return `₹${formatIndianUnit(value / 1_00_00_000)}Cr`;
  if (value >= 1_00_000) return `₹${formatIndianUnit(value / 1_00_000)}L`;
  return `₹${value.toLocaleString('en-IN')}`;
}

/** Full INR text with Indian digit grouping. */
export function formatInrFull(amount) {
  return `₹${Math.round(Math.max(0, Number(amount) || 0)).toLocaleString('en-IN')}`;
}

/** Convert a USD amount at the current rate and format it as INR. */
export function inr(usd) {
  return formatInr(usdToInrAmount(usd));
}

/** Short sentence section used in the footer, hints, and exports. */
export function rateLabel() {
  const { rate, live, source, date } = currentInfo;
  const conversion = `₹${roundRate(rate)} = $1`;
  if (live) return `live rate ${conversion} (${source}, updated ${date || 'today'})`;
  return `fixed planning rate ${conversion}`;
}

/**
 * Read a pinned test rate or the cached live rate before the first render.
 * Returns current rate info plus `refresh` (true when a network refresh is due).
 */
export function initExchangeRate() {
  const pinnedRaw = store()?.getItem(PINNED_RATE_KEY);
  if (pinnedRaw != null && validRate(pinnedRaw)) {
    pinnedRate = roundRate(Number(pinnedRaw));
    setUsdToInr(pinnedRate, { live: false });
    return { ...currentInfo, refresh: false };
  }
  pinnedRate = null;
  const cached = readCache();
  if (cached) {
    setUsdToInr(cached.rate, cached);
    return { ...currentInfo, refresh: Date.now() - cached.fetchedAt >= RATE_MAX_AGE_MS };
  }
  setUsdToInr(DEFAULT_USD_TO_INR, { live: false });
  return { ...currentInfo, refresh: true };
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveRate() {
  // Primary: ExchangeRate-API open endpoint (daily update, no key).
  try {
    const data = await fetchJson('https://open.er-api.com/v6/latest/USD');
    const rate = Number(data?.rates?.INR);
    if (data?.result === 'success' && validRate(rate)) {
      const parsed = data.time_last_update_utc ? new Date(data.time_last_update_utc) : null;
      const iso = parsed && !Number.isNaN(parsed.getTime())
        ? parsed.toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
      return { rate, live: true, source: 'ExchangeRate-API', date: formatRateDate(iso) };
    }
  } catch {
    // Try the fallback endpoint below.
  }
  // Fallback: ECB reference rates via Frankfurter (no key).
  try {
    const data = await fetchJson('https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR');
    const rate = Number(data?.rates?.INR);
    if (validRate(rate)) {
      return { rate, live: true, source: 'ECB via Frankfurter', date: formatRateDate(data.date) };
    }
  } catch {
    // Offline or blocked: keep the cached or fixed planning rate.
  }
  return null;
}

/** Fetch a fresh live rate when the cached value is old. Never throws. */
export async function refreshExchangeRate() {
  if (pinnedRate !== null) return getRateInfo();
  const cached = readCache();
  if (cached && Date.now() - cached.fetchedAt < RATE_MAX_AGE_MS) return getRateInfo();
  const live = await fetchLiveRate();
  if (!live) return getRateInfo();
  setUsdToInr(live.rate, live);
  writeCache(getRateInfo());
  return getRateInfo();
}
