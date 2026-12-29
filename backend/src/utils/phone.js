/**
 * Normalize and validate Ethiopian mobile phone numbers.
 * Supported formats:
 *   0912345678 / 0712345678
 *   912345678  / 712345678
 *   251912345678 / 251712345678
 *   +251912345678 / +251712345678
 * Separators (spaces, dashes, parentheses) are ignored.
 */
export function normalizeEthiopianPhone(raw) {
  if (typeof raw !== 'string') {
    return { isValid: false, normalized: '', display: '', local: '' };
  }

  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    return { isValid: false, normalized: '', display: '', local: '' };
  }

  let digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (!/^\d+$/.test(digits)) {
    return { isValid: false, normalized: '', display: '', local: '' };
  }

  // Convert local / short / international Ethiopian mobile forms to canonical 251[79]XXXXXXXX
  let subscriber = null;
  if (digits.length === 10 && /^0[79]\d{8}$/.test(digits)) {
    subscriber = digits.slice(1);
  } else if (digits.length === 9 && /^[79]\d{8}$/.test(digits)) {
    subscriber = digits;
  } else if (digits.length === 12 && /^251[79]\d{8}$/.test(digits)) {
    subscriber = digits.slice(3);
  }

  if (!subscriber) {
    return { isValid: false, normalized: '', display: '', local: '' };
  }

  const normalized = `251${subscriber}`;
  const local = `0${subscriber}`;
  const display = `+251 ${subscriber.slice(0, 3)} ${subscriber.slice(3, 6)} ${subscriber.slice(6)}`;

  return {
    isValid: true,
    normalized,
    display,
    local,
  };
}

/**
 * Convert a raw search input into regex-safe digit patterns for partial Ethiopian phone search.
 * Example: "0912" -> matches "251912...", "+251912345678" -> matches "251912345678"
 */
export function extractPhoneSearchTokens(rawQuery) {
  if (typeof rawQuery !== 'string') return [];
  const cleaned = rawQuery.trim().replace(/[\s\-().]/g, '');
  const strippedPlus = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (!/^\d{3,}$/.test(strippedPlus)) return [];

  const tokens = new Set([strippedPlus]);
  if (strippedPlus.startsWith('0') && strippedPlus.length >= 2) {
    tokens.add(`251${strippedPlus.slice(1)}`);
  } else if (/^[79]/.test(strippedPlus)) {
    tokens.add(`251${strippedPlus}`);
  }
  return Array.from(tokens);
}

export function normalizeText(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function escapeRegex(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
