export const CURRENCY_CHANGE_EVENT = "spendwise:currency-change";
export const CURRENCY_STORAGE_KEY = "spendwise_currency";
export const BASE_CURRENCY_STORAGE_KEY = "spendwise_base_currency";

export const SUPPORTED_CURRENCIES = [
  { code: "INR", symbol: "₹", locale: "en-IN", label: "Indian Rupee (₹)" },
  { code: "USD", symbol: "$", locale: "en-US", label: "US Dollar ($)" },
  { code: "EUR", symbol: "€", locale: "de-DE", label: "Euro (€)" },
  { code: "GBP", symbol: "£", locale: "en-GB", label: "British Pound (£)" },
];

const RATES_PER_USD = {
  USD: 1,
  INR: 85,
  EUR: 0.92,
  GBP: 0.79,
};

export const normalizeCurrency = (input) => {
  const rawCode = typeof input === "object" && input !== null ? input.code : input;
  const upper = String(rawCode || "INR").trim().toUpperCase();
  return SUPPORTED_CURRENCIES.some((c) => c.code === upper) ? upper : "INR";
};

export const getStoredCurrency = () => {
  if (typeof window === "undefined") return "INR";
  const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
  return normalizeCurrency(saved || "INR");
};

export const getStoredBaseCurrency = () => {
  if (typeof window === "undefined") return "INR";
  const saved = window.localStorage.getItem(BASE_CURRENCY_STORAGE_KEY);
  if (saved) {
    return normalizeCurrency(saved);
  }
  window.localStorage.setItem(BASE_CURRENCY_STORAGE_KEY, "INR");
  return "INR";
};

export const setStoredCurrency = (nextCurrency, options = {}) => {
  if (typeof window === "undefined") return "INR";
  const normalized = normalizeCurrency(nextCurrency);
  window.localStorage.setItem(CURRENCY_STORAGE_KEY, normalized);

  if (options.setAsBase) {
    window.localStorage.setItem(BASE_CURRENCY_STORAGE_KEY, normalized);
  } else if (!window.localStorage.getItem(BASE_CURRENCY_STORAGE_KEY)) {
    window.localStorage.setItem(BASE_CURRENCY_STORAGE_KEY, "INR");
  }

  window.dispatchEvent(
    new CustomEvent(CURRENCY_CHANGE_EVENT, { detail: { currency: normalized } })
  );
  return normalized;
};

/**
 * Converts a numeric amount from `fromCurrency` to `toCurrency`.
 */
export const convertCurrencyAmount = (amount, fromCurrency = "INR", toCurrency = "INR") => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;

  const from = normalizeCurrency(fromCurrency);
  const to = normalizeCurrency(toCurrency);
  if (from === to) return num;

  const usdRateFrom = RATES_PER_USD[from] || 1;
  const usdRateTo = RATES_PER_USD[to] || 1;

  const amountInUsd = num / usdRateFrom;
  return amountInUsd * usdRateTo;
};

/**
 * Formats an exact amount in its own native currency without converting.
 */
export const formatNativeCurrency = (amount, currencyCode = "INR", opts = {}) => {
  const { signed = false, decimals = 2 } = opts;
  const code = normalizeCurrency(currencyCode);
  const num = Number(amount) || 0;
  const absVal = Math.abs(num);
  const meta = SUPPORTED_CURRENCIES.find((c) => c.code === code) || SUPPORTED_CURRENCIES[0];

  const formattedNumber = new Intl.NumberFormat(meta.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absVal);

  let prefix = "";
  if (signed) {
    if (num > 0) prefix = "+";
    else if (num < 0) prefix = "-";
  } else if (num < 0) {
    prefix = "-";
  }

  return `${prefix}${meta.symbol}${formattedNumber}`;
};

export const getCurrentMonthStr = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

/**
 * Converts and formats a monetary value in the active display currency.
 */
export const formatCurrency = (amount, targetCurrency, opts = {}) => {
  const { signed = false, decimals = 2, sourceCurrency } = opts;
  const activeCurrency = normalizeCurrency(targetCurrency || getStoredCurrency());
  const baseCurrency = normalizeCurrency(sourceCurrency || getStoredBaseCurrency());

  const converted = convertCurrencyAmount(amount, baseCurrency, activeCurrency);
  return formatNativeCurrency(converted, activeCurrency, { signed, decimals });
};