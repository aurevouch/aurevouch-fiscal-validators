export interface LeitwegIdResult {
  valid: boolean;
  input: string;
  expectedCheckDigit?: string;
  actualCheckDigit?: string;
  suggestedId?: string;
  error?: string;
}

export interface BelgianKbo0208Result {
  valid: boolean;
  kbo?: string;
  peppolEasEndpoint?: string;
  expectedCheckDigit?: string;
  input?: string;
  error?: string;
}

export interface IbanResult {
  valid: boolean;
  iban: string;
  countryCode?: string;
  error?: string;
}

export interface Art6PostcodeResult {
  excluded: boolean;
  code:
    | 'ES-IC-EXCL'
    | 'EA'
    | 'AX'
    | 'GR-EXCL'
    | 'IT-EXCL'
    | 'DE-EXCL'
    | 'FR-DOM'
    | 'XI-WINDSOR'
    | null;
  region: string | null;
}

export interface EuVatChecksumResult {
  checked: boolean;
  valid: boolean;
}

export interface EuVatValidationResult {
  valid: boolean;
  countryCode?: string;
  vatNumber?: string;
  fullVatId: string;
  checksumChecked?: boolean;
}

export type GccJurisdiction = 'SA' | 'AE' | 'BH' | 'OM' | 'INVALID';

export interface GccTrnResult {
  valid: boolean;
  jurisdiction: GccJurisdiction;
  scheme?: string;
  standardVatPct?: number;
  normalized: string;
  pintAeTin?: string;
}

export interface ZatcaTlvTag {
  tag: number;
  byteLength: number;
  value: string;
}

export type ZatcaPhase =
  | 'PHASE_1_BASIC_TLV'
  | 'PHASE_2_STANDARD'
  | 'PHASE_2_SIMPLIFIED_CSID';

export interface ZatcaTlvResult {
  ok: boolean;
  phase?: ZatcaPhase;
  charLength?: number;
  within700Limit?: boolean;
  tags?: ZatcaTlvTag[];
  error?: string;
}

/**
 * Normalizes Eastern Arabic-Indic (٠-٩) and Persian (۰-۹) digits to ASCII 0-9
 * and strips whitespace, hyphens, underscores, and bidi control marks.
 */
export function normalizeDigits(raw?: string): string;

/**
 * Validates a German B2G XRechnung Leitweg-ID using ISO 7064 Mod 97-10
 * and returns a suggested corrected ID when the check digit differs.
 */
export function validateLeitwegId(raw?: string): LeitwegIdResult;

/**
 * Validates a Belgian KBO/BCE enterprise number (Mod 97) and formats it
 * as a Peppol BIS 3.0 EAS `0208:` endpoint identifier.
 */
export function validateBelgianKbo0208(raw?: string): BelgianKbo0208Result;

/**
 * Validates an IBAN structure, country length, and Mod-97 checksum.
 */
export function validateIban(raw?: string): IbanResult;

/**
 * Detects EU VAT Directive 2006/112/EC Article 6 excluded territories
 * (Canary Islands, Ceuta/Melilla, Åland, Mount Athos, Livigno, Campione d'Italia,
 * Helgoland, Büsingen, French DOM) and Northern Ireland (XI Windsor Protocol).
 */
export function classifyArt6Postcode(
  countryCode?: string,
  postalCode?: string
): Art6PostcodeResult;

/**
 * Runs national checksum validation for EU/EEA/GB/XI VAT numbers.
 */
export function verifyEuVatChecksum(
  countryCode?: string,
  vatNumber?: string
): EuVatChecksumResult;

/**
 * Normalizes and validates an EU VAT ID (with optional fallback country code).
 */
export function validateEuVatId(
  rawInput?: string,
  fallbackCountry?: string
): EuVatValidationResult;

/**
 * Validates Saudi (ZATCA), UAE (FTA + PINT-AE 10-digit TIN), Bahrain (NBR),
 * and Oman (OTA) TRN/TIN numbers with Arabic-Indic digit normalization.
 */
export function validateGccTrn(raw?: string): GccTrnResult;

/**
 * Decodes a ZATCA Fatoora Base64 TLV QR payload (Tags 1-9), handles multi-byte
 * `0x82` lengths, detects Phase 1 vs Phase 2, and checks the 700-char QR ceiling.
 */
export function validateZatcaTlv(b64Input?: string): ZatcaTlvResult;
