#!/usr/bin/env node
import {
  classifyArt6Postcode,
  validateBelgianKbo0208,
  validateEuVatId,
  validateGccTrn,
  validateIban,
  validateLeitwegId,
  validateZatcaTlv
} from '../index.mjs'

const [cmd = '', arg1 = '', arg2 = ''] = process.argv.slice(2)

const USAGE = `aurevouch-validate — Zero-dependency EU VAT, Peppol, XRechnung & ZATCA CLI

Usage:
  aurevouch-validate <command> <value> [extra]

Commands:
  eu-vat <vatId> [fallbackCC]   Normalize & checksum-verify an EU/XI/GB VAT ID
  leitweg <id>                  Validate German Leitweg-ID (ISO 7064 Mod 97-10)
  kbo0208 <kbo>                 Validate Belgian KBO/BCE & format Peppol 0208:
  iban <iban>                   Validate IBAN country length & Mod-97 checksum
  art6 <countryCode> <postcode> Classify EU Art. 6 excluded territory / NI (XI)
  gcc-trn <trn>                 Validate KSA/UAE/BH/OM TRN (handles Arabic digits)
  zatca-tlv <base64>            Decode ZATCA Tags 1-9 TLV QR & 700-char check

Examples:
  aurevouch-validate eu-vat DE123456789
  aurevouch-validate eu-vat 0403170701 BE
  aurevouch-validate leitweg 04011000-1234512345-06
  aurevouch-validate art6 ES 35001
  aurevouch-validate gcc-trn ٣١٠١٢٢٣٩٣٥٠٠٠٠٣
`

function out(obj, ok = true) {
  process.stdout.write(`${JSON.stringify(obj, null, 2)}\n`)
  process.exit(ok ? 0 : 1)
}

if (!cmd || cmd === '-h' || cmd === '--help' || cmd === 'help') {
  process.stdout.write(USAGE)
  process.exit(cmd ? 0 : 1)
}

switch (cmd) {
  case 'eu-vat': {
    const r = validateEuVatId(arg1, arg2)
    out(r, r.valid)
    break
  }
  case 'leitweg': {
    const r = validateLeitwegId(arg1)
    out(r, r.valid)
    break
  }
  case 'kbo0208': {
    const r = validateBelgianKbo0208(arg1)
    out(r, r.valid)
    break
  }
  case 'iban': {
    const r = validateIban(arg1)
    out(r, r.valid)
    break
  }
  case 'art6': {
    out(classifyArt6Postcode(arg1, arg2), true)
    break
  }
  case 'gcc-trn': {
    const r = validateGccTrn(arg1)
    out(r, r.valid)
    break
  }
  case 'zatca-tlv': {
    const r = validateZatcaTlv(arg1)
    out(r, r.ok)
    break
  }
  default:
    process.stderr.write(`Unknown command: ${cmd}\n\n${USAGE}`)
    process.exit(1)
}
