# aurevouch-fiscal-validators

Zero-dependency, deterministic validators for **EU VAT checksums**, **EU VAT Directive Art. 6 excluded postcodes**, **German Leitweg-ID (ISO 7064 Mod 97-10)**, **Belgian Peppol `0208:` KBO/BCE**, **IBAN**, **GCC TRN (KSA/UAE/BH/OM with Arabic-Indic digit normalization)**, and **ZATCA Phase 2 Base64 TLV QR Codes (Tags 1–9)**.

Built and extracted directly from [Aurevouch](https://aurevouch.com/tools) — pure ESM with full TypeScript declarations (`index.d.ts`) and a CLI binary (`aurevouch-validate`).

## Install

```bash
npm install aurevouch-fiscal-validators
```

Or run directly via `npx`:

```bash
npx aurevouch-validate leitweg 04011000-1234512345-06
npx aurevouch-validate art6 ES 35001
npx aurevouch-validate gcc-trn ٣١٠١٢٢٣٩٣٥٠٠٠٠٣
npx aurevouch-validate eu-vat BE0403170701
```

## Quick Start (ESM + TypeScript)

```js
import {
  classifyArt6Postcode,
  normalizeDigits,
  validateBelgianKbo0208,
  validateEuVatId,
  validateGccTrn,
  validateIban,
  validateLeitwegId,
  validateZatcaTlv,
  verifyEuVatChecksum
} from 'aurevouch-fiscal-validators'

// 1. Detect EU Art. 6 excluded territories (Canary Islands, Helgoland, Livigno, DOM) & NI (XI)
classifyArt6Postcode('ES', '35001')
// => { excluded: true, code: 'ES-IC-EXCL', region: 'Canary Islands (IGIC)' }

classifyArt6Postcode('DE', '27498')
// => { excluded: true, code: 'DE-EXCL', region: 'Helgoland' }

classifyArt6Postcode('GB', 'BT1 5GS')
// => { excluded: false, code: 'XI-WINDSOR', region: 'Northern Ireland (XI Goods Protocol)' }

// 2. German B2G XRechnung Leitweg-ID check + auto-repair suggestion
validateLeitwegId('04011000-1234512345-06')
// => { valid: true, input: '04011000-1234512345-06', expectedCheckDigit: '06', actualCheckDigit: '06', suggestedId: '04011000-1234512345-06' }

// 3. Belgian KBO/BCE -> Peppol BIS 3.0 EAS 0208 endpoint
validateBelgianKbo0208('0403.170.701')
// => { valid: true, kbo: '0403170701', peppolEasEndpoint: '0208:0403170701', expectedCheckDigit: '01' }

// 4. EU VAT ID syntax & national checksum verification
validateEuVatId('FR40303265045')
// => { valid: true, countryCode: 'FR', vatNumber: '40303265045', fullVatId: 'FR40303265045', checksumChecked: true }

// 5. GCC TRN with Eastern Arabic-Indic (٠-٩) & Persian (۰-۹) digit normalization
validateGccTrn('٣١٠١٢٢٣٩٣٥٠٠٠٠٣')
// => { valid: true, jurisdiction: 'SA', scheme: 'ZATCA VAT TIN', standardVatPct: 15, normalized: '310122393500003' }

validateGccTrn('100000000000003')
// => { valid: true, jurisdiction: 'AE', scheme: 'UAE FTA TRN', standardVatPct: 5, normalized: '100000000000003', pintAeTin: '1000000000' }

// 6. ZATCA Phase 1 & Phase 2 Base64 TLV QR decoder (Tags 1–9 + 700-char ceiling)
validateZatcaTlv(base64QrString)
```

## Covered EU Art. 6 Territories & Special Protocols

| Country | Postal Code / ISO | Classification | Regime |
| :--- | :--- | :--- | :--- |
| Spain (`ES` / `IC`) | `35xxx`, `38xxx` | `ES-IC-EXCL` | Canary Islands (IGIC) |
| Spain (`ES` / `EA`) | `51xxx`, `52xxx` | `EA` | Ceuta / Melilla (IPSI) |
| Germany (`DE`) | `27498`, `78266` | `DE-EXCL` | Helgoland / Büsingen am Hochrhein |
| Italy (`IT`) | `23041`, `22061` | `IT-EXCL` | Livigno / Campione d’Italia |
| Greece (`EL` / `GR`) | `63086` | `GR-EXCL` | Mount Athos |
| Finland (`FI` / `AX`) | `22xxx` | `AX` | Åland Islands |
| France (`FR` / DOM) | `971xx–978xx`, `986xx–988xx` | `FR-DOM` | French Overseas Departments / Territories |
| UK / Northern Ireland (`GB` / `XI`) | `BT*` / `XI` | `XI-WINDSOR` | Windsor Framework (EU goods protocol) |

## CLI Reference

| Command | Arguments | Exit Code |
| :--- | :--- | :--- |
| `eu-vat` | `<vatId> [fallbackCC]` | `0` valid, `1` invalid |
| `leitweg` | `<leitwegId>` | `0` valid, `1` invalid |
| `kbo0208` | `<kbo>` | `0` valid, `1` invalid |
| `iban` | `<iban>` | `0` valid, `1` invalid |
| `art6` | `<countryCode> <postcode>` | `0` (JSON classification) |
| `gcc-trn` | `<trn>` | `0` valid, `1` invalid |
| `zatca-tlv` | `<base64>` | `0` mandatory Tags 1–5 present, `1` invalid |

## Interactive Zero-Login Browser Calculators

Prefer testing files visually in the browser without uploading sensitive invoices?

- All Tools Hub: https://aurevouch.com/tools
- Shopify EU VAT & Art. 6 Exemption Checker: https://aurevouch.com/tools/shopify-vat-exemption-checker
- E-Rechnung / XRechnung 3.0 / ZUGFeRD Viewer (Local XML): https://aurevouch.com/tools/e-rechnung-viewer
- EN 16931 XML Validator (`BR-DE-15`, `BR-CO-16`): https://aurevouch.com/tools/en16931-xml-validator
- Peppol UBL 2.1 ↔ Factur-X CII Converter: https://aurevouch.com/tools/ubl-cii-e-invoice-converter
- Leitweg-ID, Peppol `0208` & IBAN Checker: https://aurevouch.com/tools/peppol-leitweg-iban-checker
- ZATCA Phase 2 TLV QR & GCC TRN Validator: https://aurevouch.com/tools/zatca-qr-tlv-gcc-trn-validator
- Embeddable Widgets (`<script async>`): `https://aurevouch.com/embed/eu-vat-widget.js` (`data-widget="eu-vat-calculator" | "en16931-validator" | "peppol-leitweg-checker" | "zatca-tlv-decoder"`)

## License

MIT © 2026 Aurevouch
