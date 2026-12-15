import { describe, expect, it } from 'vitest';

import {
  calculateEGFR,
  calculateKFRE,
  calculateNonHdl,
  calculatePrevent,
  CALCULATOR_REGISTRY,
  ckmAge,
  classifyKidney,
  immuneAlerts,
  metabolicCriteria,
  normalizedImmuneScore,
  referenceChange,
} from '../../indices';

const example = {
  age: 50,
  sex: 'F',
  systolicBP: 160,
  bpTreatment: true,
  cholesterol: 200,
  hdl: 45,
  statin: false,
  diabetes: true,
  smoking: false,
  egfr: 90,
  bmi: 35,
  primaryPrevention: true,
} as const;

describe('PREVENT', () => {
  it.each([
    [{ hba1c: 6 }, 11.59948, 46.84717],
    [{ uacr: 18 }, 14.16106, 51.88485],
    [{ hba1c: 6, uacr: 18 }, 11.38093, 45.82714],
  ] as const)(
    'uses supplemental coefficients for %o but keeps base risk age',
    (labs, ten, thirty) => {
      const result = calculatePrevent(example, labs)!;
      expect(result.tenYear.total).toBeCloseTo(ten, 4);
      expect(result.thirtyYear?.total).toBeCloseTo(thirty, 4);
      expect(result.riskAge).toBe(calculatePrevent(example)?.riskAge);
    },
  );
  it('does not silently ignore invalid supplemental measurements', () => {
    expect(calculatePrevent(example, { uacr: 0 })).toBeNull();
    expect(calculatePrevent(example, { hba1c: 16 })).toBeNull();
  });
  it('matches Khan S25 and the supplemental workbook', () => {
    const result = calculatePrevent(example)!;
    expect(result.tenYear.total).toBeCloseTo(14.7, 1);
    expect(result.tenYear.ascvd).toBeCloseTo(9.2, 1);
    expect(result.tenYear.hf).toBeCloseTo(8.1, 1);
    expect(result.thirtyYear?.total).toBeCloseTo(53, 1);
    expect(result.thirtyYear?.ascvd).toBeCloseTo(35.4, 1);
    expect(result.thirtyYear?.hf).toBeCloseTo(39, 1);
    expect(result.riskAge).toBeCloseTo(75.4, 1);
  });
  it('matches preventr for a man with low pressure and reduced filtration', () => {
    const result = calculatePrevent({
      ...example,
      age: 45,
      sex: 'M',
      systolicBP: 100,
      bpTreatment: false,
      cholesterol: 190,
      hdl: 60,
      statin: true,
      diabetes: false,
      smoking: true,
      egfr: 45,
      bmi: 24,
    })!;
    expect(result.tenYear.total).toBeCloseTo(4.572307, 5);
    expect(result.tenYear.ascvd).toBeCloseTo(2.398062, 5);
    expect(result.tenYear.hf).toBeCloseTo(3.166537, 5);
    expect(result.thirtyYear?.total).toBeCloseTo(19.09632, 4);
    expect(result.thirtyYear?.ascvd).toBeCloseTo(9.906168, 5);
    expect(result.thirtyYear?.hf).toBeCloseTo(13.55113, 4);
  });
  it('respects eligibility by horizon', () => {
    expect(calculatePrevent({ ...example, age: 59 })?.thirtyYear).toBeTruthy();
    expect(calculatePrevent({ ...example, age: 60 })?.thirtyYear).toBeNull();
    for (const invalid of [
      { age: 29 },
      { age: 80 },
      { bmi: 40 },
      { egfr: NaN },
      { primaryPrevention: false },
    ])
      expect(calculatePrevent({ ...example, ...invalid })).toBeNull();
  });
});

describe('kidney', () => {
  it.each([
    [90, 29, 'G1', 'A1', 'low'],
    [60, 30, 'G2', 'A2', 'moderate'],
    [45, 300, 'G3a', 'A3', 'very-high'],
    [30, 0, 'G3b', 'A1', 'high'],
    [15, 100, 'G4', 'A2', 'very-high'],
    [14, 12, 'G5', 'A1', 'very-high'],
  ] as const)('classifies %s and %s', (egfr, uacr, stage, albumin, risk) => {
    expect(classifyKidney(egfr, uacr)).toMatchObject({ stage, albumin, risk });
  });
  it('only estimates KFRE with confirmed CKD, positive ACR and G3–5', () => {
    const input = { age: 60, egfr: 30, sex: 'M', uacr: 300, confirmedCKD: true } as const;
    expect(calculateKFRE(input)?.twoYear).toBeCloseTo(5.862864);
    expect(calculateKFRE(input)?.fiveYear).toBeCloseTo(20.85982);
    for (const invalid of [{ age: 17 }, { egfr: 60 }, { uacr: 0 }, { confirmedCKD: false }])
      expect(calculateKFRE({ ...input, ...invalid })).toBeNull();
    expect(classifyKidney(50, -1)).toBeNull();
  });
});

it('distinguishes a strict target and inclusive screening criteria', () => {
  expect(calculateNonHdl(170, 40, 'intermediário')?.atGoal).toBe(false);
  expect(calculateNonHdl(169, 40, 'intermediário')?.atGoal).toBe(true);
  const data = {
    sex: 'F',
    waist: 80,
    glucose: 99,
    triglycerides: 149,
    hdl: 50,
    systolicBP: 120,
    diastolicBP: 85,
    bpTreatment: false,
    hdlTreatment: false,
    glucoseTreatment: true,
    triglycerideTreatment: false,
    fasting: true,
  } as const;
  expect(metabolicCriteria(data)).toMatchObject({ count: 3, meetsCriteria: true });
  expect(metabolicCriteria({ ...data, sex: 'M' })).toMatchObject({
    count: 2,
    meetsCriteria: false,
  });
  expect(metabolicCriteria({ ...data, fasting: false })).toBeNull();
});

it('uses absolute change and rejects a zero denominator', () => {
  expect(referenceChange(100, 86, 3, 4)?.threshold).toBeCloseTo(13.8593);
  expect(referenceChange(100, 86, 3, 4)?.exceeds).toBe(true);
  expect(referenceChange(100, 113, 3, 4)?.exceeds).toBe(false);
  expect(referenceChange(0, 1, 3, 4)).toBeNull();
});

it('reproduces the CKM and wearable plateaus', () => {
  const device = { restingRate: 55, steps: 10000, sleep: 8, activeMinutes: 520 };
  const result = ckmAge(50, 3, 95, 0.35, device)!;
  expect(result.clinical).toBeCloseTo(47.27);
  expect(result.wearableOnly).toBeCloseTo(44.865, 2);
  expect(ckmAge(50, 3, 95, 2)?.clinical).toBe(50);
  expect(ckmAge(50, 5.1, 24, 6)?.clinical).toEqual(ckmAge(50, 5.1, 24, 5)?.clinical);
  expect(ckmAge(50, 4, 60, 3, { ...device, activeMinutes: 245 })?.wearableOnly).toBeCloseTo(
    50 + 10 * Math.log(0.88 * 0.76),
  );
  expect(ckmAge(50, 3.5, 75, 2, { ...device, steps: 8000, activeMinutes: 0 })?.wearableOnly).toBe(
    50,
  );
  expect(ckmAge(50, 3, 95, 2, { ...device, sleep: 25 })).toBeNull();
  // Entradas negativas ou nulas não são medidas válidas
  expect(ckmAge(-50, 3, 95, 2)).toBeNull();
  expect(ckmAge(50, 3, 95, -2)).toBeNull();
  expect(ckmAge(50, 0, 95, 2)).toBeNull();
});

describe('calculadoras do registro para PREVENT e síndrome metabólica', () => {
  const find = (id: string) => CALCULATOR_REGISTRY.find((c) => c.id === id)!;
  const answers = {
    bpTreatment: true,
    diabetes: true,
    knownCVD: false,
    smoking: false,
    statin: false,
    systolicBP: 160,
  };
  const person = { age: 50, bmi: 35, sex: 'F' as const };
  const biomarkers = { Cholesterol: 200, Creatinine: 0.8, HDL: 45 };

  it('calcula o risco total do PREVENT com a TFGe estimada pela creatinina', () => {
    const egfr = calculateEGFR({ ...person, biomarkers })!;
    const expected = calculatePrevent({
      ...person,
      bpTreatment: true,
      cholesterol: 200,
      diabetes: true,
      egfr,
      hdl: 45,
      primaryPrevention: true,
      smoking: false,
      statin: false,
      systolicBP: 160,
    })!;
    const risk = find('prevent').calculate({ ...person, biomarkers, userInputs: answers });
    expect(risk).toBeCloseTo(expected.tenYear.total, 10);
    expect(risk).toBeGreaterThan(7.5);
  });

  it('não calcula o PREVENT com doença cardiovascular conhecida ou resposta ausente', () => {
    const prevent = find('prevent');
    expect(
      prevent.calculate({ ...person, biomarkers, userInputs: { ...answers, knownCVD: true } }),
    ).toBeNull();
    const { statin: _statin, ...partial } = answers;
    expect(prevent.calculate({ ...person, biomarkers, userInputs: partial })).toBeNull();
  });

  it('separa o PREVENT em menor, aumentado e alto em 7,5% e 20%', () => {
    expect(find('prevent').riskZones.map((z) => [z.min, z.max])).toEqual([
      [0, 7.5],
      [7.5, 20],
      [20, 100],
    ]);
  });

  it('conta os critérios de síndrome metabólica e marca a triagem a partir de três', () => {
    const metabolic = find('metabolic-syndrome');
    const inputs = {
      bpTreatment: false,
      diastolicBP: 70,
      glucoseTreatment: false,
      hdlTreatment: false,
      systolicBP: 105,
      triglycerideTreatment: false,
      waist: 95,
    };
    const labs = { Glucose: 96, HDL: 59, Triglycerides: 65 };
    expect(metabolic.calculate({ biomarkers: labs, sex: 'M', userInputs: inputs })).toBe(1);
    expect(
      metabolic.calculate({
        biomarkers: { Glucose: 108, HDL: 45, Triglycerides: 155 },
        sex: 'F',
        userInputs: { ...inputs, bpTreatment: true, glucoseTreatment: true, waist: 85 },
      }),
    ).toBe(5);
    expect(metabolic.calculate({ biomarkers: labs, sex: 'M', userInputs: {} })).toBeNull();
    expect(metabolic.riskZones[1]).toMatchObject({ level: 'moderate', min: 3 });
  });
});

// Valores de referência obtidos ao executar o código dos autores (Score.py e
// Expected.csv, doi 10.5281/zenodo.10426175) com os mesmos painéis.
describe('índice imunológico normalizado (NIS)', () => {
  const ranges = {
    basophils: [0, 0.2, 0, 0.2],
    eosinophils: [0.1, 0.7, 0.1, 0.7],
    hct: [0.39, 0.5, 0.36, 0.47],
    hgb: [130, 180, 115, 165],
    lymphocytes: [0.5, 4.5, 0.5, 4.5],
    mch: [27, 32, 27, 32],
    mchc: [300, 370, 300, 370],
    mcv: [79, 101, 79, 101],
    monocytes: [0.2, 1.2, 0.2, 1.2],
    neutrophils: [2, 8, 2, 8],
    platelets: [150, 450, 150, 450],
    rbc: [4.3, 5.8, 3.9, 5.4],
    wbc: [4, 11, 4, 11],
  } as const;
  type Panel = Record<keyof typeof ranges, number>;
  /** Todas as medidas a `t` meias amplitudes acima do centro da faixa. */
  const at = (sex: 'F' | 'M', t: number) =>
    Object.fromEntries(
      Object.entries(ranges).map(([key, [minM, maxM, minF, maxF]]) => {
        const [min, max] = sex === 'F' ? [minF, maxF] : [minM, maxM];
        return [key, (min + max) / 2 + (t * (max - min)) / 2];
      }),
    ) as Panel;
  const example: Panel = {
    basophils: 0.06,
    eosinophils: 0.28,
    hct: 0.45,
    hgb: 157,
    lymphocytes: 1.73,
    mch: 33,
    mchc: 349,
    mcv: 94.5,
    monocytes: 0.42,
    neutrophils: 2.94,
    platelets: 294,
    rbc: 4.76,
    wbc: 5.43,
  };

  it.each([
    [0, 10],
    [0.5, 8.333333],
    [1, 6.666667],
    [2, 3.333333],
    [3, 0],
    [4, 0],
  ])('dá a mesma nota do código dos autores a %s meias amplitudes do centro', (t, score) => {
    expect(normalizedImmuneScore('M', at('M', t))).toBeCloseTo(score, 5);
    expect(normalizedImmuneScore('F', at('F', t))).toBeCloseTo(score, 5);
  });

  it('reproduz a nota do código dos autores em painéis mistos', () => {
    expect(normalizedImmuneScore('M', example)).toBeCloseTo(8.138043, 5);
    const three = { ...at('F', 0), hgb: 100, platelets: 520, wbc: 12.5 };
    expect(normalizedImmuneScore('F', three)).toBeCloseTo(7.597735, 5);
  });

  it('usa a faixa do sexo e exige hematócrito em fração e valores válidos', () => {
    expect(normalizedImmuneScore('F', at('M', 0))).toBeLessThan(10);
    expect(normalizedImmuneScore('M', { ...example, hct: 44 })).toBeNull();
    // O hematócrito é uma fração: 1 ainda é aceito, acima disso veio em porcentagem
    expect(normalizedImmuneScore('M', { ...example, hct: 1 })).not.toBeNull();
    expect(normalizedImmuneScore('M', { ...example, hct: 1.01 })).toBeNull();
    expect(normalizedImmuneScore('M', { ...example, basophils: NaN })).toBeNull();
    expect(immuneAlerts('M', { ...example, basophils: NaN })).toBeNull();
  });

  it('fica verde com todas as medidas dentro da faixa, inclusive no limite', () => {
    for (const t of [0, 0.5, 1])
      expect(immuneAlerts('M', at('M', t))).toMatchObject({
        counts: { amber: 0, green: 13, red: 0 },
        flag: 'green',
      });
  });

  it('marca âmbar até meia amplitude além da faixa e vermelho acima disso', () => {
    // HCM: faixa de 27 a 32 pg, meia amplitude de 2,5.
    const amber = immuneAlerts('M', example)!;
    expect(amber.alerts.mch).toBe('amber');
    expect(amber.counts).toEqual({ amber: 1, green: 12, red: 0 });
    expect(amber.flag).toBe('amber');
    expect(immuneAlerts('M', { ...example, mch: 34.5 })!.alerts.mch).toBe('amber');
    const red = immuneAlerts('M', { ...example, mch: 34.6 })!;
    expect(red.alerts.mch).toBe('red');
    expect(red.flag).toBe('red');
    expect(immuneAlerts('M', { ...example, mch: 24.4 })!.alerts.mch).toBe('red');
  });

  it('fica vermelho com mais de três medidas em âmbar', () => {
    const three = { ...at('F', 0), hgb: 100, platelets: 520, wbc: 12.5 };
    expect(immuneAlerts('F', three)).toMatchObject({
      counts: { amber: 3, green: 10, red: 0 },
      flag: 'amber',
    });
    const four = immuneAlerts('F', { ...three, mcv: 105 })!;
    expect(four.counts).toEqual({ amber: 4, green: 9, red: 0 });
    expect(four.flag).toBe('red');
  });
});
