function positive(...values: number[]) {
  return values.every((v) => Number.isFinite(v) && v > 0);
}

// KDIGO 2024. Linhas G1 a G5; colunas A1 a A3.
export const kidneyGrid = [
  ['low', 'moderate', 'high'],
  ['low', 'moderate', 'high'],
  ['moderate', 'high', 'very-high'],
  ['high', 'very-high', 'very-high'],
  ['very-high', 'very-high', 'very-high'],
  ['very-high', 'very-high', 'very-high'],
] as const;
export const kidneyStages = ['G1', 'G2', 'G3a', 'G3b', 'G4', 'G5'] as const;

/** TFGe em mL/min/1,73 m² e relação albumina/creatinina urinária em mg/g. */
export function classifyKidney(egfr: number, uacr: number) {
  if (!positive(egfr) || !Number.isFinite(uacr) || uacr < 0) return null;
  const row = [90, 60, 45, 30, 15, 0].findIndex((limit) => egfr >= limit);
  const column = uacr < 30 ? 0 : uacr < 300 ? 1 : 2;
  return {
    albumin: `A${column + 1}`,
    column,
    risk: kidneyGrid[row]![column],
    row,
    stage: kidneyStages[row]!,
  };
}

/** KFRE, quatro variáveis, calibração fora da América do Norte. Risco em %. */
export function calculateKFRE(input: {
  age: number;
  sex: 'F' | 'M';
  egfr: number;
  uacr: number;
  confirmedCKD: boolean;
}) {
  const { age, confirmedCKD, egfr, sex, uacr } = input;
  if (
    confirmedCKD !== true ||
    !Number.isInteger(age) ||
    age < 18 ||
    !['F', 'M'].includes(sex) ||
    !positive(egfr, uacr) ||
    egfr >= 60
  )
    return null;
  const factor = Math.exp(
    -0.2201 * (age / 10 - 7.036) +
      0.2467 * (Number(sex === 'M') - 0.5642) -
      0.5567 * (egfr / 5 - 7.222) +
      0.451 * (Math.log(uacr) - 5.137),
  );
  return { fiveYear: 100 * (1 - 0.9365 ** factor), twoYear: 100 * (1 - 0.9832 ** factor) };
}

/** Diretriz Brasileira de Dislipidemias 2025. Categoria definida clinicamente. */
export const nonHdlTargets = {
  alto: 100,
  baixo: 145,
  extremo: 70,
  intermediário: 130,
  'muito alto': 80,
} as const;
export function calculateNonHdl(total: number, hdl: number, category: keyof typeof nonHdlTargets) {
  if (!positive(total, hdl) || total <= hdl || !Object.hasOwn(nonHdlTargets, category)) return null;
  const value = total - hdl;
  const target = nonHdlTargets[category];
  return { atGoal: value < target, target, value };
}

export interface MetabolicInput {
  bpTreatment: boolean;
  diastolicBP: number;
  fasting: boolean;
  glucose: number;
  glucoseTreatment: boolean;
  hdl: number;
  hdlTreatment: boolean;
  sex: 'F' | 'M';
  systolicBP: number;
  triglycerides: number;
  triglycerideTreatment: boolean;
  waist: number;
}

/** Consenso harmonizado (2009), cintura IDF para América do Sul, adultos. */
export function metabolicCriteria(input: MetabolicInput) {
  const {
    bpTreatment,
    diastolicBP,
    fasting,
    glucose,
    glucoseTreatment,
    hdl,
    hdlTreatment,
    sex,
    systolicBP,
    triglycerides,
    triglycerideTreatment,
    waist,
  } = input;
  if (
    fasting !== true ||
    !['F', 'M'].includes(sex) ||
    !positive(waist, glucose, triglycerides, hdl, systolicBP, diastolicBP) ||
    systolicBP <= diastolicBP ||
    [bpTreatment, glucoseTreatment, triglycerideTreatment, hdlTreatment].some(
      (v) => typeof v !== 'boolean',
    )
  )
    return null;
  const criteria = {
    glucose: glucose >= 100 || glucoseTreatment,
    hdl: hdl < (sex === 'F' ? 50 : 40) || hdlTreatment,
    pressure: systolicBP >= 130 || diastolicBP >= 85 || bpTreatment,
    triglycerides: triglycerides >= 150 || triglycerideTreatment,
    waist: waist >= (sex === 'F' ? 80 : 90),
  };
  const count = Object.values(criteria).filter(Boolean).length;
  return { count, criteria, meetsCriteria: count >= 3 };
}

/** RCV bilateral simétrico a 95%. Coeficientes de variação em porcentagem. */
export function referenceChange(
  previous: number,
  current: number,
  analyticalCV: number,
  withinPersonCV: number,
) {
  if (!positive(previous, current, analyticalCV, withinPersonCV)) return null;
  const threshold = 1.96 * Math.SQRT2 * Math.hypot(analyticalCV, withinPersonCV);
  const delta = (100 * (current - previous)) / previous;
  if (!Number.isFinite(delta) || !Number.isFinite(threshold)) return null;
  return { delta, exceeds: Math.abs(delta) > threshold, threshold };
}
