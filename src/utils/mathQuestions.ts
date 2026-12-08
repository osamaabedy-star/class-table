/**
 * مولّد أسئلة الرياضيات الموحد للألعاب التفاعلية
 * يدعم قسم الضرب والقسمة (× ÷) وقسم الجمع والطرح (+ −) مع التحكم بعدد الخانات وإعادة التجميع
 */

import { toHindi } from './format';

export type MathTrack = 'mul_div' | 'add_sub';
export type MulDivOpMode = 'multi' | 'divi' | 'mixed';
export type AddSubOpMode = 'add' | 'sub' | 'add_sub';
export type RegroupMode = 'all' | 'no_regroup' | 'with_regroup';

export interface AddSubConfig {
  opMode: AddSubOpMode;
  firstDigits: 1 | 2 | 3;
  secondDigits: 1 | 2 | 3;
  regroup: RegroupMode;
}

export interface GeneratedMathQuestion {
  a: number;
  b: number;
  op: '×' | '÷' | '+' | '−';
  answer: number;
  text: string;
  options: number[];
}

export const DEFAULT_ADD_SUB_CONFIG: AddSubConfig = {
  opMode: 'add_sub',
  firstDigits: 2,
  secondDigits: 2,
  regroup: 'all'
};

function randInt(min: number, max: number): number {
  if (max <= min) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function minForDigits(d: 1 | 2 | 3): number {
  return d === 1 ? 1 : d === 2 ? 10 : 100;
}

function maxForDigits(d: 1 | 2 | 3): number {
  return d === 1 ? 9 : d === 2 ? 99 : 999;
}

function hasAdditionCarry(a: number, b: number): boolean {
  let x = a;
  let y = b;
  while (x > 0 || y > 0) {
    if ((x % 10) + (y % 10) >= 10) return true;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

function hasSubtractionBorrow(a: number, b: number): boolean {
  let x = a;
  let y = b;
  while (x > 0 || y > 0) {
    if ((x % 10) < (y % 10)) return true;
    x = Math.floor(x / 10);
    y = Math.floor(y / 10);
  }
  return false;
}

function buildNoRegroupAddition(d1: 1 | 2 | 3, d2: 1 | 2 | 3): { a: number; b: number } {
  const maxD = Math.max(d1, d2);
  let a = 0;
  let b = 0;

  for (let pos = 0; pos < maxD; pos++) {
    const pow = Math.pow(10, pos);
    const aHas = pos < d1;
    const bHas = pos < d2;
    const aLeading = pos === d1 - 1;
    const bLeading = pos === d2 - 1;

    let da = 0;
    let db = 0;

    if (aHas && bHas) {
      const minA = aLeading ? 1 : 0;
      const minB = bLeading ? 1 : 0;
      const maxA = Math.min(9, 9 - minB);
      da = randInt(minA, maxA);
      db = randInt(minB, 9 - da);
    } else if (aHas) {
      da = randInt(aLeading ? 1 : 0, 9);
    } else if (bHas) {
      db = randInt(bLeading ? 1 : 0, 9);
    }

    a += da * pow;
    b += db * pow;
  }

  return { a, b };
}

function buildNoRegroupSubtraction(highD: 1 | 2 | 3, lowD: 1 | 2 | 3): { a: number; b: number } {
  const d1 = Math.max(highD, lowD) as 1 | 2 | 3;
  const d2 = Math.min(highD, lowD) as 1 | 2 | 3;

  for (let attempt = 0; attempt < 25; attempt++) {
    let a = 0;
    let b = 0;
    for (let pos = 0; pos < d1; pos++) {
      const pow = Math.pow(10, pos);
      const aLeading = pos === d1 - 1;
      const bHas = pos < d2;
      const bLeading = pos === d2 - 1;

      if (bHas) {
        const minB = bLeading ? 1 : 0;
        const maxA = 9;
        const minA = Math.max(aLeading ? 1 : 0, minB);
        const da = randInt(minA, maxA);
        const db = randInt(minB, da);
        a += da * pow;
        b += db * pow;
      } else {
        const da = randInt(aLeading ? 1 : 0, 9);
        a += da * pow;
      }
    }
    if (a > b && !hasSubtractionBorrow(a, b)) {
      return { a, b };
    }
  }

  const a = maxForDigits(d1);
  const b = minForDigits(d2);
  return { a, b };
}

function buildAddSubOptions(answer: number, optionsCount: number, isSmall: boolean): number[] {
  const opts = new Set<number>([answer]);
  const baseDeltas = isSmall
    ? [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]
    : [1, -1, 2, -2, 10, -10, 9, -9, 11, -11, 20, -20, answer >= 120 ? 100 : 5, answer >= 120 ? -100 : -5];

  const candidates = baseDeltas
    .map(d => answer + d)
    .filter(v => v > 0 && v !== answer);

  candidates.sort(() => Math.random() - 0.5);
  for (const c of candidates) {
    opts.add(c);
    if (opts.size >= optionsCount) break;
  }

  let offset = 1;
  while (opts.size < optionsCount) {
    const up = answer + offset;
    if (up > 0 && !opts.has(up)) opts.add(up);
    if (opts.size >= optionsCount) break;
    const down = answer - offset;
    if (down > 0 && !opts.has(down)) opts.add(down);
    offset++;
  }

  return Array.from(opts).sort(() => Math.random() - 0.5);
}

export function generateSingleAddSubQuestion(
  config: AddSubConfig,
  optionsCount: number = 4
): GeneratedMathQuestion {
  const op: '+' | '−' =
    config.opMode === 'add'
      ? '+'
      : config.opMode === 'sub'
      ? '−'
      : Math.random() < 0.5
      ? '+'
      : '−';

  let a = 1;
  let b = 1;

  if (op === '+') {
    if (config.regroup === 'no_regroup') {
      const pair = buildNoRegroupAddition(config.firstDigits, config.secondDigits);
      a = pair.a;
      b = pair.b;
    } else if (config.regroup === 'with_regroup') {
      let found = false;
      for (let i = 0; i < 60; i++) {
        const ca = randInt(minForDigits(config.firstDigits), maxForDigits(config.firstDigits));
        const cb = randInt(minForDigits(config.secondDigits), maxForDigits(config.secondDigits));
        if (hasAdditionCarry(ca, cb)) {
          a = ca;
          b = cb;
          found = true;
          break;
        }
      }
      if (!found) {
        a = randInt(5, 9);
        b = randInt(10 - a, 9);
      }
    } else {
      a = randInt(minForDigits(config.firstDigits), maxForDigits(config.firstDigits));
      b = randInt(minForDigits(config.secondDigits), maxForDigits(config.secondDigits));
    }

    const answer = a + b;
    const isSmall = config.firstDigits === 1 && config.secondDigits === 1;
    return {
      a,
      b,
      op,
      answer,
      text: `${toHindi(a)} + ${toHindi(b)}`,
      options: buildAddSubOptions(answer, optionsCount, isSmall)
    };
  }

  // الطرح: نضمن دائماً أن المطروح منه أكبر من المطروح (ناتج موجب)
  const highD = Math.max(config.firstDigits, config.secondDigits) as 1 | 2 | 3;
  const lowD = Math.min(config.firstDigits, config.secondDigits) as 1 | 2 | 3;

  if (config.regroup === 'no_regroup') {
    const pair = buildNoRegroupSubtraction(highD, lowD);
    a = pair.a;
    b = pair.b;
  } else if (config.regroup === 'with_regroup') {
    if (highD === 1 && lowD === 1) {
      // في رقم واحد مع الاستلاف نستخدم الأعداد ١١–١٨ ناقص ٢–٩ ليتدرب الطالب على الاستلاف الحقيقي
      const tensSub = randInt(11, 18);
      const onesA = tensSub % 10;
      b = randInt(onesA + 1, 9);
      a = tensSub;
    } else {
      let found = false;
      for (let i = 0; i < 80; i++) {
        const ca = randInt(minForDigits(highD), maxForDigits(highD));
        const cb = randInt(minForDigits(lowD), Math.min(ca - 1, maxForDigits(lowD)));
        if (ca > cb && hasSubtractionBorrow(ca, cb)) {
          a = ca;
          b = cb;
          found = true;
          break;
        }
      }
      if (!found) {
        a = Math.max(minForDigits(highD) + 1, randInt(minForDigits(highD) + 2, maxForDigits(highD)));
        b = randInt(minForDigits(lowD), Math.min(a - 1, maxForDigits(lowD)));
      }
    }
  } else {
    a = randInt(Math.max(2, minForDigits(highD)), maxForDigits(highD));
    b = randInt(minForDigits(lowD), Math.min(a - 1, maxForDigits(lowD)));
    if (a <= b) {
      a = b + randInt(1, 5);
    }
  }

  const answer = a - b;
  const isSmall = highD === 1 && lowD === 1;
  return {
    a,
    b,
    op: '−',
    answer,
    text: `${toHindi(a)} − ${toHindi(b)}`,
    options: buildAddSubOptions(answer, optionsCount, isSmall)
  };
}

export function generateAddSubQuestions(
  config: AddSubConfig,
  count: number,
  optionsCount: number = 4
): GeneratedMathQuestion[] {
  const list: GeneratedMathQuestion[] = [];
  const seen = new Set<string>();
  let guard = 0;

  while (list.length < count && guard < count * 8) {
    guard++;
    const q = generateSingleAddSubQuestion(config, optionsCount);
    const key = `${q.a}${q.op}${q.b}`;
    if (!seen.has(key) || guard > count * 4) {
      seen.add(key);
      list.push(q);
    }
  }

  return list;
}

export function generateMulDivQuestions(
  selectedTables: number[],
  opMode: MulDivOpMode,
  count: number,
  optionsCount: number = 4,
  maxFactor: number = 12
): GeneratedMathQuestion[] {
  const valid = selectedTables.length > 0 ? selectedTables : [2, 3, 4, 5, 6, 7, 8, 9, 10];
  const pool: Array<{ a: number; b: number; op: '×' | '÷'; answer: number }> = [];

  for (const table of valid) {
    for (let f = 1; f <= maxFactor; f++) {
      if (opMode === 'multi' || opMode === 'mixed') {
        pool.push({ a: table, b: f, op: '×', answer: table * f });
      }
      if (opMode === 'divi' || opMode === 'mixed') {
        pool.push({ a: table * f, b: table, op: '÷', answer: f });
      }
    }
  }

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const chosen: Array<{ a: number; b: number; op: '×' | '÷'; answer: number }> = [];
  while (chosen.length < count) {
    for (const item of shuffle(pool)) {
      chosen.push(item);
      if (chosen.length >= count) break;
    }
  }

  return chosen.map(item => {
    const opts = new Set<number>([item.answer]);
    const candidates = [
      item.answer + 1,
      item.answer - 1,
      item.answer + 2,
      item.answer - 2,
      item.op === '×' ? item.answer + item.a : item.b + 1,
      item.op === '×' ? item.answer - item.a : item.b - 1,
      item.answer + 3,
      item.answer + 4
    ].filter(x => x > 0 && x !== item.answer);
    candidates.sort(() => Math.random() - 0.5);
    for (const c of candidates) {
      opts.add(c);
      if (opts.size >= optionsCount) break;
    }
    let fb = 1;
    while (opts.size < optionsCount) {
      if (fb !== item.answer) opts.add(fb);
      fb++;
    }

    return {
      a: item.a,
      b: item.b,
      op: item.op,
      answer: item.answer,
      text: `${toHindi(item.a)} ${item.op} ${toHindi(item.b)}`,
      options: Array.from(opts).sort(() => Math.random() - 0.5)
    };
  });
}
