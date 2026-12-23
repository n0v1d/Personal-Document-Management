import type { CategoryId } from './categories.ts';

export interface Guess {
  category?: CategoryId;
  number?: string;
}

// Aadhaar numbers carry a Verhoeff check digit, which rules out random 12-digit strings.
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function verhoeffValid(digits: string): boolean {
  let c = 0;
  [...digits].reverse().forEach((ch, i) => (c = D[c][P[i % 8][Number(ch)]]));
  return c === 0;
}

// Order matters: a vehicle insurance policy also mentions registration, so specific documents come first.
const KEYWORDS: [CategoryId, RegExp][] = [
  ['passport', /republic of india[\s\S]*passport|passport no|p<ind/i],
  ['pan', /permanent account number|income tax department/i],
  ['aadhaar', /aadhaar|unique identification authority|\buidai\b|आधार/i],
  ['vehicle', /pollution under control|\bpuc\b|certificate of registration|registration certificate|driving licen[cs]e/i],
  ['insurance', /insurance|policy (no|number|schedule)|sum (insured|assured)|premium/i],
  ['electricity', /electricity|kwh|units consumed|vidyut|discom/i],
  ['warranty', /warranty|guarantee card/i],
  ['education', /university|board of .*education|mark ?sheet|semester|degree|diploma|school certificate/i],
  ['property', /sale deed|sub[- ]registrar|property tax|khata|encumbrance|conveyance|lease (deed|agreement)/i],
];

export function categorize(text: string): Guess {
  const category = KEYWORDS.find(([, re]) => re.test(text))?.[0];

  const aadhaar = text.match(/(?<!\d)[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?![ -]?\d)/g)
    ?.map((m) => m.replace(/\D/g, ''))
    .find(verhoeffValid);
  if (aadhaar && (!category || category === 'aadhaar')) return { category: 'aadhaar', number: aadhaar };

  const pan = text.match(/\b[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]\b/)?.[0];
  if (pan && (!category || category === 'pan')) return { category: 'pan', number: pan };

  if (category === 'passport') return { category, number: text.match(/\b[A-PR-WY]\d{7}\b/)?.[0] };

  const vehicleReg = text.match(/\b[A-Z]{2}[ -]?\d{1,2}[ -]?[A-Z]{1,3}[ -]?\d{4}\b/)?.[0];
  if (category === 'vehicle') return { category, number: vehicleReg };

  return { category };
}
