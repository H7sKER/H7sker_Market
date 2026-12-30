import {
  convertHHXToLegalMinor,
  formatHHX,
  formatLegalAmount,
  type DisplayCurrency,
} from './walletLogic';
import type { MarketProductInput } from '../types/market';

/**
 * Exact exchange ratio required across H7SKER Wallet and H7SKER Market:
 * 1,256.00 HHX Coins (125,600 minor units) = 60 Candy tokens.
 */
export const HHX_UNITS_PER_CANDY_PACK = 125_600;
export const CANDY_PER_PACK = 60;
export const CANDY_CODE_REGEX = /^CNDY-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

const CANDY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function secureRandomInt(max: number): number {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/** Generate a single-use Candy voucher code: CNDY-XXXX-XXXX-XXXX */
export function generateCandyCode(): string {
  const block = () => {
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += CANDY_ALPHABET[secureRandomInt(CANDY_ALPHABET.length)];
    }
    return out;
  };
  return `CNDY-${block()}-${block()}-${block()}`;
}

/** Auto-format or extract a Candy redeem code even when pasted inside extra text. */
export function formatCandyCodeInput(raw: string): string {
  const upper = raw.toUpperCase();
  const match = upper.match(/CNDY[\s\-_]*([A-Z0-9]{4})[\s\-_]*([A-Z0-9]{4})[\s\-_]*([A-Z0-9]{4})/);
  if (match) {
    return `CNDY-${match[1]}-${match[2]}-${match[3]}`;
  }
  const cleaned = upper.replace(/[^A-Z0-9]/g, '').slice(0, 16);
  const parts: string[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.slice(i, i + 4));
  }
  return parts.join('-');
}

export function isValidCandyCode(raw: string): boolean {
  return CANDY_CODE_REGEX.test(formatCandyCodeInput(raw));
}

export function formatCandy(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.trunc(amount)) : 0;
  return safe.toLocaleString('en-US');
}

export interface CandyPackQuote {
  packs: number;
  hhxUnits: number;
  hhxFormatted: string;
  candyAmount: number;
  legalMinor: number;
  legalFormatted: string;
}

/** Compute exact HHX Coin & Legal Wallet costs for N Candy packs (1 pack = 1,256 HHX = 60 Candy). */
export function computeCandyPackQuote(
  packsRaw: number,
  legalCurrency: DisplayCurrency = 'USD'
): CandyPackQuote {
  const packs = Math.max(1, Math.min(25, Math.floor(Number.isFinite(packsRaw) ? packsRaw : 1)));
  const hhxUnits = packs * HHX_UNITS_PER_CANDY_PACK;
  const candyAmount = packs * CANDY_PER_PACK;
  const legalMinor = convertHHXToLegalMinor(hhxUnits, legalCurrency);
  return {
    packs,
    hhxUnits,
    hhxFormatted: formatHHX(hhxUnits),
    candyAmount,
    legalMinor,
    legalFormatted: formatLegalAmount(legalMinor, legalCurrency),
  };
}

export function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeOwnerHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24);
}

export function formatVersionSummary(product: {
  releaseVersion: string;
  hasVersionRange: boolean;
  versionFrom: string;
  versionTo: string;
}): string {
  const rel = product.releaseVersion.trim() || 'v1.0';
  if (product.hasVersionRange && product.versionFrom.trim() && product.versionTo.trim()) {
    return `${rel} · ${product.versionFrom.trim()} – ${product.versionTo.trim()}`;
  }
  return rel;
}

export function validateMarketProductInput(input: MarketProductInput): string | null {
  if (input.name.trim().length < 2 || input.name.trim().length > 80) {
    return 'Product name must be between 2 and 80 characters.';
  }
  if (input.description.trim().length < 10 || input.description.trim().length > 1500) {
    return 'Description must be between 10 and 1,500 characters.';
  }
  if (!input.releaseVersion.trim() || input.releaseVersion.trim().length > 24) {
    return 'Enter a release version (e.g. v2.4).';
  }
  if (input.hasVersionRange) {
    if (!input.versionFrom.trim() || !input.versionTo.trim()) {
      return 'Enter both start and end compatibility versions when version range is enabled.';
    }
    if (input.versionFrom.trim().length > 20 || input.versionTo.trim().length > 20) {
      return 'Version range values must be 20 characters or fewer.';
    }
  }
  if (!input.ownerName.trim() || input.ownerName.trim().length > 50) {
    return 'Enter the creator/owner display name.';
  }
  const handle = normalizeOwnerHandle(input.ownerHandle);
  if (!/^[a-zA-Z0-9_]{2,24}$/.test(handle)) {
    return 'Owner @handle must be 2–24 letters, numbers, or underscores.';
  }
  if (!Number.isInteger(input.priceCandy) || input.priceCandy < 1 || input.priceCandy > 1_000_000) {
    return 'Price must be a whole number of Candy (minimum 1 Candy).';
  }
  if (!isValidHttpUrl(input.fileUrl)) {
    return 'Enter a valid download file link starting with https:// or http://';
  }
  if (input.coverImageUrl.trim() && !isValidHttpUrl(input.coverImageUrl)) {
    return 'Cover image URL must start with https:// or http:// (or leave blank to use default artwork).';
  }
  if (input.coverImageUrl.trim().length > 500) {
    return 'Cover image URL must be 500 characters or fewer.';
  }
  return null;
}
