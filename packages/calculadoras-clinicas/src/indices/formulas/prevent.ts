import { extendedTables } from './prevent-tables';

/** PREVENT. Lipídios em mg/dL, pressão em mmHg e TFGe em mL/min/1,73 m². */
export interface PreventInput {
  age: number;
  bmi: number;
  bpTreatment: boolean;
  cholesterol: number;
  diabetes: boolean;
  egfr: number;
  hdl: number;
  primaryPrevention: boolean;
  sex: 'F' | 'M';
  smoking: boolean;
  statin: boolean;
  systolicBP: number;
}

export const preventLimits = {
  age: [30, 79],
  bmi: [18.5, 39.9],
  cholesterol: [130, 320],
  egfr: [15, 140],
  hdl: [20, 100],
  systolicBP: [90, 180],
} as const;

function predictors(input: PreventInput) {
  const age = (input.age - 55) / 10;
  const hdl = (input.hdl * 0.02586 - 1.3) / 0.3;
  const nonHdl = (input.cholesterol - input.hdl) * 0.02586 - 3.5;
  const pressure = (Math.max(110, input.systolicBP) - 130) / 20;
  const bmi = Math.max(0, input.bmi - 30) / 5;
  const renal = Math.max(0, 60 - input.egfr) / 15;
  const diabetic = Number(input.diabetes);
  const smoker = Number(input.smoking);
  const treated = Number(input.bpTreatment);
  const statin = Number(input.statin);
  return {
    age,
    ageBmi: age * bmi,
    ageDiabetes: age * diabetic,
    ageHdl: age * hdl,
    ageNonHdl: age * nonHdl,
    agePressure: age * pressure,
    ageRenal: age * renal,
    ageSmoking: age * smoker,
    ageSquared: age ** 2,
    bmi,
    bmiLow: (Math.min(30, input.bmi) - 25) / 5,
    constant: 1,
    diabetic,
    hdl,
    nonHdl,
    pressure,
    pressureLow: Math.min(0, input.systolicBP - 110) / 20,
    renal,
    renalHigh: (90 - Math.max(60, input.egfr)) / 15,
    smoker,
    statin,
    treated,
    treatedLipids: statin * nonHdl,
    treatedPressure: treated * pressure,
  };
}

type Terms = ReturnType<typeof predictors>;
// Khan et al., doi:10.1161/CIRCULATIONAHA.123.067626, suplemento.
// Colunas em pares feminino/masculino: DCV total, aterosclerose, insuficiência cardíaca.
type Coefficients = Record<keyof Terms, [number, number, number, number, number, number]>;

const ten: Coefficients = {
  age: [0.7939329, 0.7688528, 0.719883, 0.7099847, 0.8998235, 0.8972642],
  ageBmi: [0, 0, 0, 0, -0.003878, 0.0068126],
  ageDiabetes: [-0.27057, -0.2251948, -0.2417542, -0.2018525, -0.3581041, -0.3040924],
  ageHdl: [0.0306769, 0.0191169, 0.0325692, 0.0232747, 0, 0],
  ageNonHdl: [-0.0819715, -0.0517874, -0.0567839, -0.0300005, 0, 0],
  agePressure: [-0.0946348, -0.1049477, -0.1035985, -0.0927024, -0.0946663, -0.1289201],
  ageRenal: [-0.1637806, -0.1543702, -0.1671492, -0.1217081, -0.1884289, -0.1797778],
  ageSmoking: [-0.078715, -0.0895067, -0.0791142, -0.0970527, -0.1159453, -0.1401688],
  ageSquared: [0, 0, 0, 0, 0, 0],
  bmi: [0, 0, 0, 0, 0.2997706, 0.3726929],
  bmiLow: [0, 0, 0, 0, -0.0072294, -0.0485841],
  constant: [-3.307728, -3.031168, -3.819975, -3.500655, -4.310409, -3.946391],
  diabetic: [0.8667604, 0.7692857, 0.8348585, 0.7189597, 1.038346, 0.923776],
  hdl: [-0.1606857, -0.0954431, -0.151185, -0.1144285, 0, 0],
  nonHdl: [0.0305239, 0.0736174, 0.1176967, 0.1658663, 0, 0],
  pressure: [0.3600781, 0.3362658, 0.3592852, 0.3239977, 0.3576505, 0.3634461],
  pressureLow: [-0.2394003, -0.4347345, -0.0835358, -0.2837212, -0.4559771, -0.6811466],
  renal: [0.6045917, 0.5378979, 0.4864619, 0.3690075, 0.7451638, 0.6926917],
  renalHigh: [0.0433769, 0.0164827, 0.0397779, 0.0203619, 0.0557087, 0.0251827],
  smoker: [0.5360739, 0.4386871, 0.4831078, 0.3956973, 0.583916, 0.5023736],
  statin: [-0.1477655, -0.1337349, -0.0592374, -0.0865581, 0, 0],
  treated: [0.3151672, 0.288879, 0.2265309, 0.2036522, 0.3534442, 0.2980922],
  treatedLipids: [0.1197879, 0.150273, 0.0844423, 0.114563, 0, 0],
  treatedPressure: [-0.0663612, -0.0475924, -0.0395762, -0.0322916, -0.0981511, -0.0497731],
};

const thirty: Coefficients = {
  age: [0.5503079, 0.4627309, 0.4669202, 0.3994099, 0.6254374, 0.5681541],
  ageBmi: [0, 0, 0, 0, -0.0035619, -0.0182831],
  ageDiabetes: [-0.3206166, -0.2585943, -0.2727793, -0.2159947, -0.404855, -0.3273572],
  ageHdl: [0.0301786, 0.0165865, 0.0316918, 0.020673, 0, 0],
  ageNonHdl: [-0.0751438, -0.0511759, -0.0521962, -0.0312619, 0, 0],
  agePressure: [-0.0998776, -0.1101437, -0.1046101, -0.0920935, -0.0974299, -0.1269124],
  ageRenal: [-0.1450788, -0.1166776, -0.1299149, -0.0712547, -0.1564215, -0.1342618],
  ageSmoking: [-0.1607862, -0.1566406, -0.1530907, -0.1548811, -0.1982991, -0.2043019],
  ageSquared: [-0.0928369, -0.0984281, -0.0893118, -0.0937484, -0.0983038, -0.1048388],
  bmi: [0, 0, 0, 0, 0.2525536, 0.26999],
  bmiLow: [0, 0, 0, 0, 0.0594874, 0.0833107],
  constant: [-1.318827, -1.148204, -1.974074, -1.736444, -2.205379, -1.95751],
  diabetic: [0.6793894, 0.5331276, 0.6296707, 0.4790257, 0.8330787, 0.6840338],
  hdl: [-0.1663306, -0.1029824, -0.1542255, -0.120203, 0, 0],
  nonHdl: [0.0409794, 0.0836088, 0.1256901, 0.1744643, 0, 0],
  pressure: [0.3299505, 0.2904325, 0.322949, 0.2753037, 0.3142295, 0.30324],
  pressureLow: [-0.1628654, -0.2140352, -0.0018093, -0.0665117, -0.3919241, -0.4761564],
  renal: [0.1857101, 0.1155556, 0.100106, -0.0218789, 0.2981642, 0.2541805],
  renalHigh: [0.0553528, 0.0603775, 0.0499663, 0.0602553, 0.0667159, 0.0638923],
  smoker: [0.3196112, 0.2141914, 0.268292, 0.1782635, 0.3438651, 0.2656273],
  statin: [-0.075688, -0.0272112, 0.0152476, 0.0135996, 0, 0],
  treated: [0.2894, 0.232714, 0.1875292, 0.1421182, 0.333921, 0.2583631],
  treatedLipids: [0.1071019, 0.134192, 0.0736147, 0.1013148, 0, 0],
  treatedPressure: [-0.056367, -0.0384488, -0.0276123, -0.0218265, -0.0893177, -0.0391938],
};

/** Probabilidades em porcentagem. A idade equivalente usa a DCV total em 10 anos. */
export function calculatePrevent(
  input: PreventInput,
  optional: { hba1c?: number; uacr?: number } = {},
) {
  const fields = Object.keys(preventLimits) as (keyof typeof preventLimits)[];
  if (
    input.primaryPrevention !== true ||
    !['F', 'M'].includes(input.sex) ||
    !Number.isInteger(input.age) ||
    [input.diabetes, input.smoking, input.bpTreatment, input.statin].some(
      (v) => typeof v !== 'boolean',
    ) ||
    fields.some((key) => {
      const [min, max] = preventLimits[key];
      return !Number.isFinite(input[key]) || input[key] < min || input[key] > max;
    })
  )
    return null;
  const { hba1c, uacr } = optional;
  if (hba1c !== undefined && (!Number.isFinite(hba1c) || hba1c < 4.5 || hba1c > 15)) return null;
  if (uacr !== undefined && (!Number.isFinite(uacr) || uacr < 0.1 || uacr > 25000)) return null;
  const model =
    hba1c === undefined
      ? uacr === undefined
        ? 'base'
        : 'uacr'
      : uacr === undefined
        ? 'hba1c'
        : 'full';
  const terms = {
    ...predictors(input),
    diabetesA1c: input.diabetes && hba1c !== undefined ? hba1c - 5.3 : 0,
    logUacr: uacr === undefined ? 0 : Math.log(uacr),
    missingSdi: 1,
    noDiabetesA1c: !input.diabetes && hba1c !== undefined ? hba1c - 5.3 : 0,
  };
  const female = input.sex === 'F';
  function risks(
    table: Coefficients | (typeof extendedTables)[keyof typeof extendedTables][10 | 30],
  ) {
    const coefficients: Partial<Record<keyof typeof terms, readonly number[]>> = table;
    function estimate(column: 0 | 2 | 4) {
      const index = female ? column : column + 1;
      let sum = 0;
      for (const key of Object.keys(coefficients) as (keyof typeof terms)[])
        sum += terms[key] * coefficients[key]![index]!;
      return 100 / (1 + Math.exp(-sum));
    }
    return { ascvd: estimate(2), hf: estimate(4), total: estimate(0) };
  }
  const tenYear = risks(ten);
  // Krishnan et al., doi:10.1001/jamacardio.2025.2427
  const riskAge = female
    ? 45.09746 + 11.27498 * Math.log(tenYear.total)
    : 41.55092 + 11.72711 * Math.log(tenYear.total);
  return {
    model,
    riskAge,
    tenYear: model === 'base' ? tenYear : risks(extendedTables[model][10]),
    thirtyYear:
      input.age < 60 ? risks(model === 'base' ? thirty : extendedTables[model][30]) : null,
  };
}
