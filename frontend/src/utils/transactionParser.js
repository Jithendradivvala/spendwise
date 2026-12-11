const MERCHANT_CATEGORY_RULES = [
  { pattern: /\b(swiggy|zomato|blinkit|zepto|instamart|dominos|pizza\s*hut|mcdonald|kfc|starbucks|cafe|coffee|restaurant|dining|food)\b/i, category: "Food" },
  { pattern: /\b(uber|ola|rapido|metro|irctc|redbus|indigo|air\s*india|petrol|fuel|indian\s*oil|hpcl|bpcl|fastag|toll|parking|cab|auto|transport)\b/i, category: "Transport" },
  { pattern: /\b(amazon|flipkart|myntra|ajio|nykaa|meesho|ikea|decathlon|store|mart|retail|shopping)\b/i, category: "Shopping" },
  { pattern: /\b(electricity|bescom|tsspdcl|tgnpdcl|msedcl|water\s*bill|gas\s*bill|broadband|airtel|jio|vi\s*prepaid|postpaid|dth|utility|utilities|bill)\b/i, category: "Utilities" },
  { pattern: /\b(apollo|medplus|1mg|pharmeasy|pharmacy|hospital|clinic|doctor|diagnostic|lab|health|dental)\b/i, category: "Healthcare" },
  { pattern: /\b(netflix|spotify|prime\s*video|hotstar|jiohotstar|bookmyshow|pvr|inox|cinema|movie|youtube\s*premium|subscription)\b/i, category: "Entertainment" },
  { pattern: /\b(rent|lease|maintenance|society|housing)\b/i, category: "Housing" },
  { pattern: /\b(salary|payroll|dividend|interest|refund|cashback|stipend)\b/i, category: "Income" },
];

const AMOUNT_PATTERNS = [
  /(?:rs\.?|inr|₹)\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i,
  /(?:usd|\$)\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i,
  /([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)\s*(?:rs\.?|inr|₹|usd|\$)/i,
  /(?:debited|credited|paid|spent|received|sent|refunded|reversed)\s+(?:by|for|of)?\s*(?:rs\.?|inr|₹|\$)?\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i,
];

const REF_PATTERNS = [
  /\b(?:upi\s*ref(?:erence)?(?:\s*no|\s*id)?|ref(?:\s*no|\s*id)?|utr|rrn|txn\s*id|transaction\s*id)[:\s#-]*([a-zA-Z0-9_-]{6,30})\b/i,
];

const ACCOUNT_PATTERNS = [
  /\b(?:a\/c|ac|acct|account|card)\s*(?:no\.?|number|ending\s*(?:in|with)?)?\s*[xX*]*([0-9]{3,6})\b/i,
];

const cleanMerchantName = (raw) => {
  if (!raw) return null;
  return raw
    .replace(/\s+(?:on|at|via|using|ref|utr|rrn|txn|a\/c|ac|account|dated)\b.*$/i, "")
    .replace(/[^a-zA-Z0-9&.'\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
};

export const suggestCategoryFromText = (text = "", merchant = "", customMappings = []) => {
  const combined = `${merchant || ""} ${text || ""}`.trim();
  if (!combined) {
    return { category: "Unknown", confidence: "low", matchedBy: "none" };
  }

  for (const mapping of customMappings) {
    const keyword = String(mapping?.keyword || mapping?.merchant || "").trim();
    if (!keyword) continue;
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(combined)) {
      return {
        category: mapping.category || "Unknown",
        confidence: "high",
        matchedBy: "user_mapping",
      };
    }
  }

  for (const rule of MERCHANT_CATEGORY_RULES) {
    if (rule.pattern.test(combined)) {
      return {
        category: rule.category,
        confidence: "medium",
        matchedBy: "rule",
      };
    }
  }

  return { category: "Unknown", confidence: "low", matchedBy: "none" };
};

const detectCurrency = (text = "", fallback = "INR") => {
  if (/(?:usd|\$)/i.test(text)) return "USD";
  if (/(?:rs\.?|inr|₹)/i.test(text)) return "INR";
  if (/€|\beur\b/i.test(text)) return "EUR";
  if (/£|\bgbp\b/i.test(text)) return "GBP";
  return fallback;
};

const detectStatus = (lowerText) => {
  if (
    /\b(failed|failure|declined|rejected|unsuccessful|could\s*not\s*be\s*processed|insufficient\s*funds| bounced)\b/i.test(
      lowerText
    )
  ) {
    return "failed";
  }

  if (/\b(reversal|reversed|chargeback)\b/i.test(lowerText)) {
    return "reversal";
  }

  if (/\b(refund|refunded|cashback)\b/i.test(lowerText)) {
    return "refund";
  }

  if (/\b(pending|in\s*progress|processing|awaiting\s*settlement)\b/i.test(lowerText)) {
    return "pending";
  }

  if (
    /\b(debited|credited|paid|received|sent|completed|successful|transferred)\b/i.test(
      lowerText
    )
  ) {
    return "successful";
  }

  return "ambiguous";
};

const detectPaymentMethod = (lowerText, sourceApp = "") => {
  const src = String(sourceApp || "").toLowerCase();
  if (
    /\b(upi|gpay|google\s*pay|phonepe|paytm|bhim|cred|amazon\s*pay)\b/i.test(lowerText) ||
    /(phonepe|gpay|paytm|bhim|cred)/.test(src)
  ) {
    return "UPI";
  }
  if (/\b(card|credit\s*card|debit\s*card|pos|visa|mastercard|rupay)\b/i.test(lowerText)) {
    return "Card";
  }
  if (/\b(neft|rtgs|imps|bank\s*transfer|a\/c|account)\b/i.test(lowerText)) {
    return "Bank Transfer";
  }
  return "Other";
};

const detectDirection = (lowerText, status) => {
  const isSelfTransfer =
    /\b(self\s*transfer|transfer\s*to\s*self|own\s*account|between\s*(?:your|my)\s*accounts)\b/i.test(
      lowerText
    );

  if (isSelfTransfer) {
    return { type: "transfer", direction: "self_transfer", isSelfTransfer: true };
  }

  if (status === "refund") {
    return { type: "income", direction: "credit", isSelfTransfer: false };
  }

  if (status === "reversal") {
    return { type: "income", direction: "reversal", isSelfTransfer: false };
  }

  const hasCredit = /\b(credited|received|deposited|added\s*to\s*wallet)\b/i.test(lowerText);
  const hasDebit = /\b(debited|paid|spent|sent|withdrawn|purchase)\b/i.test(lowerText);

  if (hasCredit && !hasDebit) {
    return { type: "income", direction: "credit", isSelfTransfer: false };
  }
  if (hasDebit && !hasCredit) {
    return { type: "expense", direction: "debit", isSelfTransfer: false };
  }
  if (hasCredit && hasDebit) {
    return { type: "expense", direction: "debit", isSelfTransfer: false };
  }

  return { type: null, direction: "unknown", isSelfTransfer: false };
};

const extractMerchant = (text) => {
  const patterns = [
    /(?:towards\s+upi\s+payment\s+to|upi\s+payment\s+to|paid\s+to|sent\s+to|transfer\s+to|at\s+merchant|at)\s+([A-Za-z0-9&.'\-\s]{2,50})/i,
    /(?:from|received\s+from|credited\s+by)\s+([A-Za-z0-9&.'\-\s]{2,50})/i,
  ];

  for (const pat of patterns) {
    const match = text.match(pat);
    if (match?.[1]) {
      const cleaned = cleanMerchantName(match[1]);
      if (cleaned && !/^(your|my|an?|the)\s+(account|a\/c|bank|card)$/i.test(cleaned)) {
        return cleaned;
      }
    }
  }
  return null;
};

const extractAmount = (text) => {
  for (const pat of AMOUNT_PATTERNS) {
    const match = text.match(pat);
    if (match?.[1]) {
      const parsed = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return null;
};

const extractReferenceId = (text) => {
  for (const pat of REF_PATTERNS) {
    const match = text.match(pat);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
};

const extractAccountLast4 = (text) => {
  for (const pat of ACCOUNT_PATTERNS) {
    const match = text.match(pat);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
};

/**
 * Parses a payment notification or bank alert into structured transaction draft fields.
 * Never treats ambiguous or failed messages as confirmed successful transactions.
 */
export const parseTransactionMessage = (
  rawText = "",
  {
    sourceApp = "",
    timestamp = null,
    defaultCurrency = "INR",
    customMappings = [],
  } = {}
) => {
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();

  const amount = extractAmount(text);
  const currency = detectCurrency(text, defaultCurrency);
  const status = detectStatus(lower);
  const paymentMethod = detectPaymentMethod(lower, sourceApp);
  const { type, direction, isSelfTransfer } = detectDirection(lower, status);
  const merchant = extractMerchant(text);
  const referenceId = extractReferenceId(text);
  const accountLast4 = extractAccountLast4(text);

  const categorySuggestion = suggestCategoryFromText(text, merchant || "", customMappings);

  const parsedDate = timestamp ? new Date(timestamp) : new Date();
  const date = !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : new Date().toISOString();

  const isActionable =
    amount !== null &&
    amount > 0 &&
    !isSelfTransfer &&
    type !== null &&
    (status === "successful" || status === "pending" || status === "refund" || status === "reversal");

  const resolvedStatus =
    !isActionable && status === "successful" ? "ambiguous" : status;

  return {
    amount,
    currency,
    type,
    direction,
    isSelfTransfer,
    merchant,
    paymentMethod,
    status: resolvedStatus,
    isActionable,
    category: categorySuggestion.category,
    categoryConfidence: categorySuggestion.confidence,
    date,
    referenceId,
    accountLast4,
    sourceApp: sourceApp || null,
  };
};