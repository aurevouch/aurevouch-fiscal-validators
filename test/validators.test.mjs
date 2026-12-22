import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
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
} from '../index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CLI_PATH = path.resolve(__dirname, '../bin/cli.mjs')

function encodeTlvTag(tag, valueBuf) {
  const len = valueBuf.length
  if (len <= 0xff) {
    return Buffer.concat([Buffer.from([tag, len]), valueBuf])
  }
  return Buffer.concat([Buffer.from([tag, 0x82, (len >> 8) & 0xff, len & 0xff]), valueBuf])
}

function runCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [CLI_PATH, ...args], {
      encoding: 'utf8'
    })
    return { status: 0, stdout }
  } catch (err) {
    return { status: err.status ?? 1, stdout: String(err.stdout || ''), stderr: String(err.stderr || '') }
  }
}

test('normalizeDigits converts Arabic-Indic and Persian digits and strips separators', () => {
  assert.equal(normalizeDigits('٣١٠١٢٢-٣٩٣٥ ٠٠٠٠٣'), '310122393500003')
  assert.equal(normalizeDigits('۱۰۰۰۰۰۰۰۰۰۰۰۰۰۳\u200F'), '100000000000003')
  assert.equal(normalizeDigits(''), '')
})

test('validateLeitwegId verifies ISO 7064 Mod 97-10 and suggests auto-repair', () => {
  const ok = validateLeitwegId('04011000-1234512345-06')
  assert.equal(ok.valid, true)
  assert.equal(ok.expectedCheckDigit, '06')

  const badCheck = validateLeitwegId('04011000-1234512345-99')
  assert.equal(badCheck.valid, false)
  assert.equal(badCheck.expectedCheckDigit, '06')
  assert.equal(badCheck.suggestedId, '04011000-1234512345-06')

  const malformed = validateLeitwegId('INVALID')
  assert.equal(malformed.valid, false)
  assert.match(malformed.error, /Expected German Leitweg-ID/)
})

test('validateBelgianKbo0208 validates Mod-97 and formats EAS 0208 endpoint', () => {
  const ok = validateBelgianKbo0208('0403.170.701')
  assert.equal(ok.valid, true)
  assert.equal(ok.kbo, '0403170701')
  assert.equal(ok.peppolEasEndpoint, '0208:0403170701')

  const prefixed = validateBelgianKbo0208('0208:0403170701')
  assert.equal(prefixed.valid, true)

  const nineDigits = validateBelgianKbo0208('403170701')
  assert.equal(nineDigits.valid, true)
  assert.equal(nineDigits.kbo, '0403170701')

  const bad = validateBelgianKbo0208('0403170702')
  assert.equal(bad.valid, false)
  assert.equal(bad.expectedCheckDigit, '01')

  const short = validateBelgianKbo0208('12345')
  assert.equal(short.valid, false)
})

test('validateIban checks structure, country length, and Mod-97', () => {
  assert.equal(validateIban('DE89 3704 0044 0532 0130 00').valid, true)
  assert.equal(validateIban('FR14 2004 1010 0505 0001 3M02 606').valid, true)
  assert.equal(validateIban('DE89370400440532013001').valid, false)
  assert.equal(validateIban('DE893704004405320130').valid, false)
  assert.equal(validateIban('XX89370400440532013000').valid, false)
  assert.equal(validateIban('not-an-iban').valid, false)
})

test('classifyArt6Postcode detects excluded territories and Northern Ireland XI', () => {
  assert.deepEqual(classifyArt6Postcode('ES', '35001'), { excluded: true, code: 'ES-IC-EXCL', region: 'Canary Islands (IGIC)' })
  assert.deepEqual(classifyArt6Postcode('ES', '38002'), { excluded: true, code: 'ES-IC-EXCL', region: 'Canary Islands (IGIC)' })
  assert.deepEqual(classifyArt6Postcode('ES', '51001'), { excluded: true, code: 'EA', region: 'Ceuta / Melilla (IPSI)' })
  assert.deepEqual(classifyArt6Postcode('DE', '27498'), { excluded: true, code: 'DE-EXCL', region: 'Helgoland' })
  assert.deepEqual(classifyArt6Postcode('DE', '78266'), { excluded: true, code: 'DE-EXCL', region: 'Büsingen am Hochrhein' })
  assert.deepEqual(classifyArt6Postcode('IT', '23041'), { excluded: true, code: 'IT-EXCL', region: 'Livigno' })
  assert.deepEqual(classifyArt6Postcode('IT', '22061'), { excluded: true, code: 'IT-EXCL', region: 'Campione d’Italia' })
  assert.deepEqual(classifyArt6Postcode('GR', '63086'), { excluded: true, code: 'GR-EXCL', region: 'Mount Athos' })
  assert.deepEqual(classifyArt6Postcode('FI', '22100'), { excluded: true, code: 'AX', region: 'Åland Islands' })
  assert.deepEqual(classifyArt6Postcode('FR', '97100'), { excluded: true, code: 'FR-DOM', region: 'French Overseas Department / Territory' })
  assert.deepEqual(classifyArt6Postcode('GB', 'BT1 5GS'), { excluded: false, code: 'XI-WINDSOR', region: 'Northern Ireland (XI Goods Protocol)' })
  assert.deepEqual(classifyArt6Postcode('DE', '10115'), { excluded: false, code: null, region: null })
})

test('verifyEuVatChecksum and validateEuVatId cover major EU member states', () => {
  // Known checksum-valid IDs
  assert.equal(verifyEuVatChecksum('BE', '0403170701').valid, true)
  assert.equal(verifyEuVatChecksum('BE', '0403170702').valid, false)
  assert.equal(verifyEuVatChecksum('DE', '129274202').valid, true)
  assert.equal(verifyEuVatChecksum('DE', '129274203').valid, false)
  assert.equal(verifyEuVatChecksum('FR', '40303265045').valid, true)
  assert.equal(verifyEuVatChecksum('PL', '5260250995').valid, true)
  assert.equal(verifyEuVatChecksum('ES', 'B84530526').valid, true)
  assert.equal(verifyEuVatChecksum('NL', '004495445B01').valid, true)
  assert.equal(verifyEuVatChecksum('NL', '804166418B01').valid, false)
  assert.equal(verifyEuVatChecksum('AT', 'U10223006').valid, true)
  // Edge cases synced with main Aurevouch engine
  assert.equal(verifyEuVatChecksum('DE', '012345679').valid, false)
  assert.equal(verifyEuVatChecksum('SE', '556703748501').valid, true)
  assert.equal(verifyEuVatChecksum('SE', '556703748502').valid, true)
  assert.equal(verifyEuVatChecksum('SE', '556703748500').valid, false)
  assert.equal(verifyEuVatChecksum('BG', '121519588').valid, true)
  assert.equal(verifyEuVatChecksum('BG', '121519589').valid, false)
  assert.equal(verifyEuVatChecksum('NO', '995525828MVA').valid, true)
  assert.equal(verifyEuVatChecksum('CH', 'E105805649').checked, true)
  assert.equal(verifyEuVatChecksum('CZ', '25123891').valid, true)
  assert.equal(verifyEuVatChecksum('CZ', '7103192745').valid, true)

  const norm = validateEuVatId('GR094019245')
  assert.equal(norm.countryCode, 'EL')
  assert.equal(norm.fullVatId, 'EL094019245')
  assert.equal(norm.checksumChecked, true)

  const withFallback = validateEuVatId('0403.170.701', 'BE')
  assert.equal(withFallback.valid, true)
  assert.equal(withFallback.fullVatId, 'BE0403170701')

  const empty = validateEuVatId('')
  assert.equal(empty.valid, false)
})

test('validateGccTrn validates KSA, UAE (+ PINT-AE TIN), BH, OM and Arabic-Indic digits', () => {
  const ksa = validateGccTrn('٣١٠١٢٢٣٩٣٥٠٠٠٠٣')
  assert.equal(ksa.valid, true)
  assert.equal(ksa.jurisdiction, 'SA')
  assert.equal(ksa.normalized, '310122393500003')

  const ksaSandbox = validateGccTrn('399999999900003')
  assert.equal(ksaSandbox.valid, true)

  const uae = validateGccTrn('100000000000003')
  assert.equal(uae.valid, true)
  assert.equal(uae.jurisdiction, 'AE')
  assert.equal(uae.pintAeTin, '1000000000')

  const bh = validateGccTrn('200000000000001')
  assert.equal(bh.valid, true)
  assert.equal(bh.jurisdiction, 'BH')

  const om = validateGccTrn('OM1100000001')
  assert.equal(om.valid, true)
  assert.equal(om.jurisdiction, 'OM')

  const bad = validateGccTrn('12345')
  assert.equal(bad.valid, false)
  assert.equal(bad.jurisdiction, 'INVALID')
})

test('validateZatcaTlv decodes Phase 1, Phase 2 (Tags 1-9), multi-byte 0x82, and flags >700 chars', () => {
  const p1Buf = Buffer.concat([
    encodeTlvTag(1, Buffer.from('Riyadh Gulf Trading Co.', 'utf8')),
    encodeTlvTag(2, Buffer.from('310122393500003', 'utf8')),
    encodeTlvTag(3, Buffer.from('2026-12-21T12:00:00Z', 'utf8')),
    encodeTlvTag(4, Buffer.from('1150.00', 'utf8')),
    encodeTlvTag(5, Buffer.from('150.00', 'utf8'))
  ])
  const p1Res = validateZatcaTlv(p1Buf.toString('base64'))
  assert.equal(p1Res.ok, true)
  assert.equal(p1Res.phase, 'PHASE_1_BASIC_TLV')
  assert.equal(p1Res.within700Limit, true)
  assert.equal(p1Res.tags.length, 5)

  const p2LongBuf = Buffer.concat([
    p1Buf,
    encodeTlvTag(6, Buffer.from('a'.repeat(32), 'utf8')),
    encodeTlvTag(7, Buffer.from('s'.repeat(64), 'utf8')),
    encodeTlvTag(8, Buffer.from('k'.repeat(88), 'utf8')),
    encodeTlvTag(9, Buffer.alloc(350, 0x41))
  ])
  const p2Res = validateZatcaTlv(p2LongBuf.toString('base64'))
  assert.equal(p2Res.ok, true)
  assert.equal(p2Res.phase, 'PHASE_2_SIMPLIFIED_CSID')
  assert.equal(p2Res.within700Limit, false)
  assert.equal(p2Res.tags.length, 9)
  assert.equal(p2Res.tags[8].byteLength, 350)

  // Strict 1-byte uint8 length 130 (0x82) must NOT be misparsed as BER extended length
  const tlv130 = Buffer.concat([
    Buffer.from([1, 130]), Buffer.alloc(130, 0x41),
    encodeTlvTag(2, Buffer.from('310122393500003', 'utf8')),
    encodeTlvTag(3, Buffer.from('2026-12-21T12:00:00Z', 'utf8')),
    encodeTlvTag(4, Buffer.from('1150.00', 'utf8')),
    encodeTlvTag(5, Buffer.from('150.00', 'utf8'))
  ])
  const res130 = validateZatcaTlv(tlv130.toString('base64'))
  assert.equal(res130.ok, true)
  assert.equal(res130.tags[0].byteLength, 130)

  const invalid = validateZatcaTlv('!!!not-base64!!!')
  assert.equal(invalid.ok, false)
})

test('CLI supports all 7 commands with accurate JSON output and exit codes', () => {
  const help = runCli(['--help'])
  assert.equal(help.status, 0)
  assert.match(help.stdout, /eu-vat/)

  const vatOk = runCli(['eu-vat', 'BE0403170701'])
  assert.equal(vatOk.status, 0)
  assert.equal(JSON.parse(vatOk.stdout).valid, true)

  const vatBad = runCli(['eu-vat', 'BE0403170702'])
  assert.equal(vatBad.status, 1)
  assert.equal(JSON.parse(vatBad.stdout).valid, false)

  const lwOk = runCli(['leitweg', '04011000-1234512345-06'])
  assert.equal(lwOk.status, 0)
  assert.equal(JSON.parse(lwOk.stdout).valid, true)

  const art6 = runCli(['art6', 'ES', '35001'])
  assert.equal(art6.status, 0)
  assert.equal(JSON.parse(art6.stdout).code, 'ES-IC-EXCL')

  const gcc = runCli(['gcc-trn', '٣١٠١٢٢٣٩٣٥٠٠٠٠٣'])
  assert.equal(gcc.status, 0)
  assert.equal(JSON.parse(gcc.stdout).jurisdiction, 'SA')
})
