/**
 * Zero-dependency deterministic tax, e-invoicing & IBAN validators extracted from Aurevouch.
 * https://aurevouch.com/tools
 */

const ARABIC_DIGIT_MAP = {
  '\u0660': '0', '\u0661': '1', '\u0662': '2', '\u0663': '3', '\u0664': '4',
  '\u0665': '5', '\u0666': '6', '\u0667': '7', '\u0668': '8', '\u0669': '9',
  '\u06F0': '0', '\u06F1': '1', '\u06F2': '2', '\u06F3': '3', '\u06F4': '4',
  '\u06F5': '5', '\u06F6': '6', '\u06F7': '7', '\u06F8': '8', '\u06F9': '9'
}

export function normalizeDigits(raw = '') {
  return String(raw || '')
    .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => ARABIC_DIGIT_MAP[ch] || ch)
    .replace(/[\s\-_\u200B-\u200F\u202A-\u202E]/g, '')
    .trim()
}

function mod97NumericString(numStr = '') {
  let rem = 0
  for (let i = 0; i < numStr.length; i++) {
    rem = (rem * 10 + Number(numStr[i])) % 97
  }
  return rem
}

function luhnMod10(digits = '') {
  if (!/^\d+$/.test(digits)) return false
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return sum % 10 === 0
}

const IBAN_LENGTHS = Object.freeze({
  AL: 28, AD: 24, AT: 20, AZ: 28, BH: 22, BE: 16, BA: 20, BR: 29, BG: 22,
  BY: 28, CR: 22, HR: 21, CY: 28, CZ: 24, DK: 18, DO: 28, EE: 20, EG: 29,
  FO: 18, FI: 18, FR: 27, GE: 22, DE: 22, GI: 23, GR: 27, GL: 18, GT: 28,
  HU: 28, IS: 26, IE: 22, IL: 23, IQ: 23, IT: 27, JO: 30, KZ: 20, KW: 30,
  LV: 21, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LY: 25, MK: 19, MT: 31,
  MR: 27, MU: 30, MC: 27, MD: 24, ME: 22, NL: 18, NO: 15, PK: 24, PS: 29,
  PL: 28, PT: 25, QA: 29, RO: 24, SM: 27, SA: 24, SC: 31, SD: 18, RS: 22,
  SK: 24, SI: 19, ES: 24, ST: 25, SV: 28, SE: 24, CH: 21, TL: 23, TN: 24,
  TR: 26, UA: 29, AE: 23, GB: 22, VA: 22, VG: 24, XK: 20
})

export function validateLeitwegId(raw = '') {
  const s = String(raw || '').trim().toUpperCase().replace(/\s+/g, '')
  const m = /^(\d{2,12})(?:-([A-Z0-9]{1,30}))?-(\d{2})$/.exec(s)
  if (!m) {
    return { valid: false, input: s, error: 'Expected German Leitweg-ID format GG[BBB]-[AAA...]-PP.' }
  }
  const coarse = m[1]
  const fine = m[2] || ''
  const expanded = `${coarse}${fine}`
    .split('')
    .map((ch) => (/\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55)))
    .join('')
  const expected = String(98 - mod97NumericString(`${expanded}00`)).padStart(2, '0')
  return {
    valid: expected === m[3],
    input: s,
    expectedCheckDigit: expected,
    actualCheckDigit: m[3],
    suggestedId: fine ? `${coarse}-${fine}-${expected}` : `${coarse}-${expected}`
  }
}

export function validateBelgianKbo0208(raw = '') {
  const digits = String(raw || '').replace(/^0208:/i, '').replace(/^BE/i, '').replace(/[^\d]/g, '')
  const padded = digits.length === 9 ? `0${digits}` : digits
  if (!/^[01]\d{9}$/.test(padded)) {
    return { valid: false, input: raw, error: 'Belgian KBO/BCE endpoint requires 10 digits starting with 0 or 1.' }
  }
  const base = Number(padded.slice(0, 8))
  const expected = 97 - (base % 97)
  const actual = Number(padded.slice(8))
  return {
    valid: expected === actual,
    kbo: padded,
    peppolEasEndpoint: `0208:${padded}`,
    expectedCheckDigit: String(expected).padStart(2, '0')
  }
}

export function validateIban(raw = '') {
  const compact = String(raw || '').replace(/[\s-]+/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(compact)) {
    return { valid: false, iban: compact, error: 'Invalid IBAN structure.' }
  }
  const cc = compact.slice(0, 2)
  const expectedLen = IBAN_LENGTHS[cc]
  if (!expectedLen) {
    return { valid: false, iban: compact, countryCode: cc, error: `Unsupported IBAN country code ${cc}.` }
  }
  if (compact.length !== expectedLen) {
    return { valid: false, iban: compact, countryCode: cc, error: `${cc} IBAN must be ${expectedLen} characters (got ${compact.length}).` }
  }
  const rearranged = compact.slice(4) + compact.slice(0, 4)
  const numeric = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  return {
    valid: mod97NumericString(numeric) === 1,
    iban: compact,
    countryCode: cc
  }
}

export function classifyArt6Postcode(countryCode = '', postalCode = '') {
  const rawCc = String(countryCode || '').trim().toUpperCase()
  const cc = rawCc === 'GR' ? 'EL' : rawCc === 'UK' ? 'GB' : rawCc
  const rawZip = String(postalCode || '').trim().toUpperCase().replace(/\s+/g, '')
  const zip = rawZip.replace(/^(?:ES|FR|DE|IT|EL|GR|FI|AX)-?/, '')
  if (rawCc === 'IC' || (cc === 'ES' && /^(?:35|38)\d{3}$/.test(zip))) {
    return { excluded: true, code: 'ES-IC-EXCL', region: 'Canary Islands (IGIC)' }
  }
  if (rawCc === 'EA' || (cc === 'ES' && /^(?:51|52)\d{3}$/.test(zip))) {
    return { excluded: true, code: 'EA', region: 'Ceuta / Melilla (IPSI)' }
  }
  if (rawCc === 'AX' || (cc === 'FI' && /^(?:AX-?)?22\d{3}$/.test(rawZip.replace(/^FI-?/, '')))) {
    return { excluded: true, code: 'AX', region: 'Åland Islands' }
  }
  if (cc === 'EL' && zip === '63086') {
    return { excluded: true, code: 'GR-EXCL', region: 'Mount Athos' }
  }
  if (cc === 'IT' && (zip === '23041' || zip === '22061')) {
    return { excluded: true, code: 'IT-EXCL', region: zip === '23041' ? 'Livigno' : 'Campione d’Italia' }
  }
  if (cc === 'DE' && (zip === '27498' || zip === '78266')) {
    return { excluded: true, code: 'DE-EXCL', region: zip === '27498' ? 'Helgoland' : 'Büsingen am Hochrhein' }
  }
  if (['GP', 'MQ', 'GF', 'RE', 'YT', 'BL', 'MF', 'PM', 'WF', 'PF', 'NC'].includes(rawCc) || (cc === 'FR' && /^(?:97[1-8]|98[678])\d{2}$/.test(zip))) {
    return { excluded: true, code: 'FR-DOM', region: 'French Overseas Department / Territory' }
  }
  if (cc === 'XI' || (cc === 'GB' && /^BT\d/i.test(zip))) {
    return { excluded: false, code: 'XI-WINDSOR', region: 'Northern Ireland (XI Goods Protocol)' }
  }
  return { excluded: false, code: null, region: null }
}

export function verifyEuVatChecksum(countryCode = '', vatNumber = '') {
  const up = String(countryCode || '').trim().toUpperCase()
  const cc = up === 'GR' ? 'EL' : up
  const num = String(vatNumber || '').toUpperCase().trim()
  if (!cc || !num) return { checked: false, valid: true }
  if (cc === 'BE' && /^[01]\d{9}$/.test(num)) return { checked: true, valid: Number(num.slice(8, 10)) === (97 - (Number(num.slice(0, 8)) % 97)) }
  if (cc === 'DE' && /^\d{9}$/.test(num)) {
    if (num[0] === '0') return { checked: true, valid: false }
    let p = 10
    for (let i = 0; i < 8; i++) { let s = (Number(num[i]) + p) % 10; if (s === 0) s = 10; p = (2 * s) % 11 }
    return { checked: true, valid: Number(num[8]) === ((11 - p) % 10) }
  }
  if (cc === 'FR' && /^[A-HJ-NP-Z0-9]{2}\d{9}$/.test(num)) {
    const k = num.slice(0, 2); const siren = Number(num.slice(2))
    if (/^\d{2}$/.test(k)) return { checked: true, valid: Number(k) === ((12 + 3 * (siren % 97)) % 97) }
    const al = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'; const s1 = al.indexOf(k[0]); const s2 = al.indexOf(k[1])
    if (s1 < 0 || s2 < 0) return { checked: true, valid: false }
    const c = s1 < 10 ? s1 * 24 + s2 - 10 : s1 * 34 + s2 - 100
    return { checked: true, valid: ((siren + 1 + Math.floor(c / 11)) % 11) === (c % 11) }
  }
  if (cc === 'NL' && /^\d{9}B\d{2}$/.test(num)) {
    let w11 = 0; for (let i = 0; i < 8; i++) w11 += Number(num[i]) * (9 - i)
    if ((w11 % 11) === Number(num[8])) return { checked: true, valid: true }
    return { checked: true, valid: mod97NumericString(`2321${num.replace('B', '11')}`) === 1 }
  }
  if (cc === 'IT' && /^\d{11}$/.test(num)) {
    let s = 0
    for (let i = 0; i < 10; i++) { const d = Number(num[i]); s += i % 2 === 0 ? d : (d * 2 > 9 ? d * 2 - 9 : d * 2) }
    const prov = Number(num.slice(7, 10))
    const pOk = (prov >= 1 && prov <= 111) || [120, 121, 151, 152, 888, 999].includes(prov)
    return { checked: true, valid: Number(num[10]) === ((10 - (s % 10)) % 10) && pOk }
  }
  if (cc === 'ES' && /^(?:[A-Z]\d{7}[A-Z0-9]|\d{8}[A-Z])$/.test(num)) {
    const nl = 'TRWAGMYFPDXBNJZSQVHLCKE'
    if (/^\d{8}[A-Z]$/.test(num)) return { checked: true, valid: num[8] === nl[Number(num.slice(0, 8)) % 23] }
    if (/^[XYZ]\d{7}[A-Z]$/.test(num)) return { checked: true, valid: num[8] === nl[Number({ X: '0', Y: '1', Z: '2' }[num[0]] + num.slice(1, 8)) % 23] }
    if (/^[A-HJ-NP-SUVW]\d{7}[0-9A-J]$/.test(num)) {
      let sE = 0; let sO = 0
      for (let i = 0; i < 7; i++) { const d = Number(num[i + 1]); if (i % 2 === 0) { const t = d * 2; sO += Math.floor(t / 10) + (t % 10) } else sE += d }
      const cN = (10 - ((sE + sO) % 10)) % 10; const cL = 'JABCDEFGHI'[cN]; const h = num[0]; const l = num[8]
      const ok = /^[ABEH]/.test(h) ? (Number(l) === cN && /[0-9]/.test(l)) : (/^[KLMNPQRSW]/.test(h) ? l === cL : (/[A-Z]/.test(l) ? l === cL : Number(l) === cN))
      return { checked: true, valid: ok }
    }
    return { checked: true, valid: false }
  }
  if (cc === 'PL' && /^\d{10}$/.test(num)) {
    const w = [6, 5, 7, 2, 3, 4, 5, 6, 7]; let s = 0; for (let i = 0; i < 9; i++) s += Number(num[i]) * w[i]
    return { checked: true, valid: (s % 11) !== 10 && (s % 11) === Number(num[9]) }
  }
  if (cc === 'PT' && /^\d{9}$/.test(num)) {
    let s = 0; for (let i = 0; i < 8; i++) s += Number(num[i]) * (9 - i)
    const r = 11 - (s % 11); return { checked: true, valid: Number(num[8]) === (r >= 10 ? 0 : r) }
  }
  if (cc === 'DK' && /^\d{8}$/.test(num)) {
    const w = [2, 7, 6, 5, 4, 3, 2, 1]; let s = 0; for (let i = 0; i < 8; i++) s += Number(num[i]) * w[i]
    return { checked: true, valid: s % 11 === 0 }
  }
  if (cc === 'AT' && /^U\d{8}$/.test(num)) {
    let s = 0; for (let i = 1; i < 8; i++) { const n = Number(num[i]) * (i % 2 === 1 ? 1 : 2); s += Math.floor(n / 10) + (n % 10) }
    return { checked: true, valid: Number(num[8]) === ((10 - ((s + 4) % 10)) % 10) }
  }
  if (cc === 'FI' && /^\d{8}$/.test(num)) {
    const w = [7, 9, 10, 5, 8, 4, 2]; let s = 0; for (let i = 0; i < 7; i++) s += Number(num[i]) * w[i]
    const r = s % 11; return { checked: true, valid: r !== 1 && Number(num[7]) === (r === 0 ? 0 : 11 - r) }
  }
  if (cc === 'SE' && /^\d{12}$/.test(num)) {
    let s = 0; for (let i = 0; i < 9; i++) { const n = Number(num[i]) * (i % 2 === 0 ? 2 : 1); s += n > 9 ? n - 9 : n }
    const suffix = Number(num.slice(10))
    return { checked: true, valid: Number(num[9]) === ((10 - (s % 10)) % 10) && suffix >= 1 && suffix <= 99 }
  }
  if (cc === 'EL' && /^\d{9}$/.test(num)) {
    let s = 0; for (let i = 0; i < 8; i++) s += Number(num[i]) * (1 << (8 - i))
    return { checked: true, valid: Number(num[8]) === ((s % 11) % 10) }
  }
  if ((cc === 'GB' || cc === 'XI') && /^(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/.test(num)) {
    if (num.startsWith('GD') || num.startsWith('HA')) return { checked: true, valid: true }
    const digits = num.slice(0, 9)
    let s = 0; for (let i = 0; i < 7; i++) s += Number(digits[i]) * (8 - i)
    const two = Number(digits.slice(7, 9)); const s1 = s % 97; const r1 = s1 === 0 ? 0 : 97 - s1; const r2 = (r1 + 42) % 97
    return { checked: true, valid: two === r1 || two === r2 }
  }
  if (cc === 'RO' && /^\d{2,10}$/.test(num)) {
    const revW = [2, 3, 5, 7, 1, 2, 3, 5, 7]; const body = num.slice(0, -1).split('').reverse(); let s = 0
    for (let i = 0; i < body.length; i++) s += Number(body[i]) * revW[i]
    return { checked: true, valid: Number(num[num.length - 1]) === ((s * 10) % 11) % 10 }
  }
  if (cc === 'SK' && /^\d{10}$/.test(num)) {
    return { checked: true, valid: /^[1234789]/.test(num[0]) && BigInt(num) % 11n === 0n }
  }
  if (cc === 'SI' && /^\d{8}$/.test(num)) {
    let s = 0; for (let i = 0; i < 7; i++) s += Number(num[i]) * (8 - i)
    const rem = 11 - (s % 11); const c = rem === 10 ? 0 : rem === 11 ? -1 : rem
    return { checked: true, valid: c >= 0 && Number(num[7]) === c }
  }
  if (cc === 'LU' && /^\d{8}$/.test(num)) {
    return { checked: true, valid: Number(num.slice(0, 6)) % 89 === Number(num.slice(6, 8)) }
  }
  if (cc === 'HR' && /^\d{11}$/.test(num)) {
    let prod = 10
    for (let i = 0; i < 10; i++) { let s = (Number(num[i]) + prod) % 10; if (s === 0) s = 10; prod = (2 * s) % 11 }
    return { checked: true, valid: Number(num[10]) === (11 - prod) % 10 }
  }
  if (cc === 'IE' && /^(\d{7}[A-Z]{1,2}|\d[A-Z+*]\d{5}[A-Z])$/.test(num)) {
    const ieAlph = 'WABCDEFGHIJKLMNOPQRSTUV'
    if (/^\d[A-Z+*]\d{5}[A-Z]$/.test(num)) {
      const norm = `0${num.slice(2, 7)}${num[0]}`; let s = 0
      for (let i = 0; i < 7; i++) s += Number(norm[i]) * (8 - i)
      return { checked: true, valid: num[7] === ieAlph[s % 23] }
    }
    let s = 0; for (let i = 0; i < 7; i++) s += Number(num[i]) * (8 - i)
    if (num.length === 9) { const tv = ieAlph.indexOf(num[8]); if (tv >= 0) s += tv * 9 }
    return { checked: true, valid: num[7] === ieAlph[s % 23] }
  }
  if (cc === 'EE' && /^\d{9}$/.test(num)) {
    const w = [3, 7, 1, 3, 7, 1, 3, 7]; let s = 0; for (let i = 0; i < 8; i++) s += Number(num[i]) * w[i]
    return { checked: true, valid: Number(num[8]) === ((10 - (s % 10)) % 10) }
  }
  if (cc === 'HU' && /^\d{8}$/.test(num)) {
    const w = [9, 7, 3, 1, 9, 7, 3]; let s = 0; for (let i = 0; i < 7; i++) s += Number(num[i]) * w[i]
    return { checked: true, valid: Number(num[7]) === ((10 - (s % 10)) % 10) }
  }
  if (cc === 'CY' && /^[0134569]\d{7}[A-Z]$/.test(num)) {
    const cyOdd = { 0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21 }; let s = 0
    for (let i = 0; i < 8; i++) { const d = Number(num[i]); s += i % 2 === 0 ? cyOdd[d] : d }
    return { checked: true, valid: num[8] === String.fromCharCode(65 + (s % 26)) }
  }
  if (cc === 'LT' && /^(\d{9}|\d{12})$/.test(num)) {
    const w1 = num.length === 9 ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2]
    const w2 = num.length === 9 ? [3, 4, 5, 6, 7, 8, 9, 1] : [3, 4, 5, 6, 7, 8, 9, 1, 2, 3, 4]
    let s1 = 0; for (let i = 0; i < w1.length; i++) s1 += Number(num[i]) * w1[i]
    let rem = s1 % 11
    if (rem === 10) {
      let s2 = 0; for (let i = 0; i < w2.length; i++) s2 += Number(num[i]) * w2[i]
      rem = s2 % 11; if (rem === 10) rem = 0
    }
    return { checked: true, valid: Number(num[num.length - 1]) === rem }
  }
  if (cc === 'LV' && /^\d{11}$/.test(num)) {
    if (Number(num[0]) > 3) {
      const w = [9, 1, 4, 8, 3, 10, 2, 5, 7, 6]; let s = 0
      for (let i = 0; i < 10; i++) s += Number(num[i]) * w[i]
      const rem = (3 - (s % 11) + 11) % 11
      return { checked: true, valid: rem < 10 && Number(num[10]) === rem }
    }
    const dd = Number(num.slice(0, 2)); const mm = Number(num.slice(2, 4))
    return { checked: true, valid: dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 }
  }
  if (cc === 'MT' && /^\d{8}$/.test(num) && Number(num.slice(0, 6)) > 100000) {
    const w = [3, 4, 6, 7, 8, 9]; let s = 0; for (let i = 0; i < 6; i++) s += Number(num[i]) * w[i]
    return { checked: true, valid: Number(num.slice(6, 8)) === (37 - (s % 37)) }
  }
  if (cc === 'CZ' && /^\d{8,10}$/.test(num)) {
    if (num.length === 8) {
      if (num[0] === '9') return { checked: true, valid: false }
      const w = [8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < 7; i++) s += Number(num[i]) * w[i]
      const rem = s % 11; const c = rem === 0 ? 1 : rem === 1 ? 0 : 11 - rem
      return { checked: true, valid: Number(num[7]) === c }
    }
    if (num.length === 9 && num.startsWith('6')) {
      const w = [8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < 7; i++) s += Number(num[i + 1]) * w[i]
      const rem = s % 11; const c = rem === 0 ? 1 : rem === 1 ? 0 : 11 - rem
      return { checked: true, valid: Number(num[8]) === [8, 7, 6, 5, 4, 3, 2, 1, 0, 9, 8][c] }
    }
    if (num.length === 10) return { checked: true, valid: BigInt(num) % 11n === 0n }
    const yy = Number(num.slice(0, 2)); const mm = Number(num.slice(2, 4)) % 50; const dd = Number(num.slice(4, 6))
    return { checked: true, valid: yy <= 53 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 }
  }
  if (cc === 'BG' && /^\d{9,10}$/.test(num)) {
    if (num.length === 9) {
      let s1 = 0; for (let i = 0; i < 8; i++) s1 += Number(num[i]) * (i + 1)
      let rem = s1 % 11
      if (rem === 10) {
        let s2 = 0; for (let i = 0; i < 8; i++) s2 += Number(num[i]) * (i + 3)
        rem = s2 % 11; if (rem === 10) rem = 0
      }
      return { checked: true, valid: Number(num[8]) === rem }
    }
    const wE = [2, 4, 8, 5, 10, 9, 7, 3, 6]; const wP = [21, 19, 17, 13, 11, 9, 7, 3, 1]
    let sE = 0; let sP = 0
    for (let i = 0; i < 9; i++) { sE += Number(num[i]) * wE[i]; sP += Number(num[i]) * wP[i] }
    return { checked: true, valid: ((sE % 11) % 10) === Number(num[9]) || (sP % 10) === Number(num[9]) }
  }
  if (cc === 'CH' && /^E?\d{9}(?:MWST|TVA|IVA|VAT)?$/.test(num)) {
    const d = num.replace(/^E/, '').slice(0, 9); const w = [5, 4, 3, 2, 7, 6, 5, 4]; let s = 0
    for (let i = 0; i < 8; i++) s += Number(d[i]) * w[i]
    const rem = 11 - (s % 11); const c = rem === 11 ? 0 : rem === 10 ? -1 : rem
    return { checked: true, valid: c >= 0 && Number(d[8]) === c }
  }
  if (cc === 'NO' && /^\d{9}(?:MVA)?$/.test(num)) {
    const d = num.slice(0, 9); const w = [3, 2, 7, 6, 5, 4, 3, 2]; let s = 0
    for (let i = 0; i < 8; i++) s += Number(d[i]) * w[i]
    const rem = 11 - (s % 11); const c = rem === 11 ? 0 : rem === 10 ? -1 : rem
    return { checked: true, valid: c >= 0 && Number(d[8]) === c }
  }
  return { checked: false, valid: true }
}

export function validateEuVatId(rawInput = '', fallbackCountry = '') {
  const cleaned = String(rawInput || '').toUpperCase().replace(/[^A-Z0-9+*]/g, '')
  const lead = cleaned.slice(0, 2)
  const cc = /^[A-Z]{2}$/.test(lead) ? (lead === 'GR' ? 'EL' : lead) : (String(fallbackCountry || '').toUpperCase() === 'GR' ? 'EL' : String(fallbackCountry || '').toUpperCase())
  const num = /^[A-Z]{2}$/.test(lead) ? cleaned.slice(2) : cleaned
  if (!cc || !num) return { valid: false, fullVatId: cleaned }
  const cs = verifyEuVatChecksum(cc, num)
  return { valid: !cs.checked || cs.valid, countryCode: cc, vatNumber: num, fullVatId: `${cc}${num}`, checksumChecked: cs.checked }
}

export function validateGccTrn(raw = '') {
  const compact = normalizeDigits(raw).toUpperCase().replace(/[^A-Z0-9]/g, '')
  if ((/^3\d{13}3$/.test(compact) && luhnMod10(compact.slice(0, 10))) || compact === '399999999900003') {
    return { valid: true, jurisdiction: 'SA', scheme: 'ZATCA VAT TIN', standardVatPct: 15, normalized: compact }
  }
  if (/^100\d{12}$/.test(compact)) {
    return { valid: true, jurisdiction: 'AE', scheme: 'UAE FTA TRN', standardVatPct: 5, normalized: compact, pintAeTin: compact.slice(0, 10) }
  }
  if (/^2\d{14}$/.test(compact)) {
    return { valid: true, jurisdiction: 'BH', scheme: 'Bahrain NBR VAT', standardVatPct: 10, normalized: compact }
  }
  if (/^OM\d{9,15}$/.test(compact)) {
    return { valid: true, jurisdiction: 'OM', scheme: 'Oman OTA VAT', standardVatPct: 5, normalized: compact }
  }
  return { valid: false, jurisdiction: 'INVALID', normalized: compact }
}

export function validateZatcaTlv(b64Input = '') {
  const cleaned = String(b64Input || '').replace(/\s+/g, '').trim()
  if (!cleaned || !/^[A-Za-z0-9+/=_-]+$/.test(cleaned)) {
    return { ok: false, error: 'Invalid Base64 TLV string.' }
  }
  const buf = Buffer.from(cleaned.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
  const tryStrict = () => {
    const out = []
    let p = 0
    while (p < buf.length) {
      const tag = buf[p++]
      if (p >= buf.length) return null
      const len = buf[p++]
      if (p + len > buf.length) return null
      out.push({ tag, len, slice: buf.subarray(p, p + len) })
      p += len
    }
    return p === buf.length ? out : null
  }
  let entries = tryStrict()
  if (!entries) {
    entries = []
    let off = 0
    while (off < buf.length) {
      const tag = buf[off++]
      if (off >= buf.length) return { ok: false, error: `Truncated length at Tag ${tag}` }
      const b1 = buf[off++]
      let len = b1
      if (b1 === 0x82 && off + 2 <= buf.length) {
        const l2 = (buf[off] << 8) | buf[off + 1]
        if (l2 >= 256 && off + 2 + l2 <= buf.length) {
          len = l2
          off += 2
        }
      }
      if (off + len > buf.length) return { ok: false, error: `Truncated value at Tag ${tag}` }
      entries.push({ tag, len, slice: buf.subarray(off, off + len) })
      off += len
    }
  }
  const tags = entries.map(({ tag, len, slice }) => ({
    tag,
    byteLength: len,
    value: tag >= 6 && tag <= 9 ? slice.toString('base64') : slice.toString('utf8')
  }))
  const byTag = Object.fromEntries(tags.map((t) => [t.tag, t.value]))
  const hasMandatory = [1, 2, 3, 4, 5].every((t) => Boolean(byTag[t]))
  return {
    ok: hasMandatory,
    phase: byTag[6] || byTag[7] || byTag[8] ? (byTag[9] ? 'PHASE_2_SIMPLIFIED_CSID' : 'PHASE_2_STANDARD') : 'PHASE_1_BASIC_TLV',
    charLength: cleaned.length,
    within700Limit: cleaned.length <= 700,
    tags
  }
}
