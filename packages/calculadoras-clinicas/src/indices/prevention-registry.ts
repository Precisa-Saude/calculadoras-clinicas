import { DETAILS } from './details';
import { calculateMetabolicCount, calculatePreventRisk } from './formulas/registry-models';
import { RECOMMENDATIONS } from './recommendations';
import { REFERENCES } from './references';
import type { CalculatorDefinition, UserInputField } from './types';

export const waistField: UserInputField = {
  key: 'waist',
  label: 'Circunferência abdominal',
  max: 200,
  min: 40,
  placeholder: 'Ex: 85',
  type: 'number',
  unit: 'cm',
};

const bpTreatmentField: UserInputField = {
  key: 'bpTreatment',
  label: 'Em tratamento para pressão alta?',
  type: 'boolean',
};
const systolicField: UserInputField = {
  key: 'systolicBP',
  label: 'Pressão sistólica (número maior)',
  max: 250,
  min: 70,
  placeholder: 'Ex: 120',
  type: 'number',
  unit: 'mmHg',
};
const diastolicField: UserInputField = {
  key: 'diastolicBP',
  label: 'Pressão diastólica (número menor)',
  max: 150,
  min: 40,
  placeholder: 'Ex: 80',
  type: 'number',
  unit: 'mmHg',
};

export const prevent: CalculatorDefinition = {
  biomarkerDirections: { Cholesterol: 1, Creatinine: 1, HDL: -1 },
  calculate: calculatePreventRisk,
  description: 'Risco de um primeiro evento cardiovascular em 10 anos (AHA PREVENT)',
  detail: DETAILS['prevent']!,
  domain: 'cardiovascular',
  formatValue: (v) => `${v.toFixed(1)}%`,
  formula: 'Equações PREVENT (AHA), doença cardiovascular total',
  id: 'prevent',
  name: 'Risco PREVENT',
  recommendations: RECOMMENDATIONS['ascvd']!,
  references: REFERENCES['prevent']!,
  requiredBiomarkers: ['Cholesterol', 'HDL', 'Creatinine'],
  requiredProfile: ['age', 'sex', 'bmi'],
  // Faixas do PREVENT para doença cardiovascular total em 10 anos, da diretriz
  // de síndrome cardiovascular-renal-metabólica de 2026 (AHA/ACC/ADA/ASN).
  riskZones: [
    { color: 'emerald', label: 'Menor', level: 'low', max: 7.5, min: 0 },
    { color: 'amber', label: 'Aumentado', level: 'moderate', max: 20, min: 7.5 },
    { color: 'red', label: 'Alto', level: 'high', max: 100, min: 20 },
  ],
  userInputFields: [
    systolicField,
    bpTreatmentField,
    { key: 'smoking', label: 'Fumante atual?', type: 'boolean' },
    { key: 'diabetes', label: 'Diagnóstico de diabetes?', type: 'boolean' },
    { key: 'statin', label: 'Usa estatina?', type: 'boolean' },
    {
      key: 'knownCVD',
      label: 'Já teve infarto, AVC ou insuficiência cardíaca?',
      type: 'boolean',
    },
  ],
};

export const metabolicSyndrome: CalculatorDefinition = {
  biomarkerDirections: { Glucose: 1, HDL: -1, Triglycerides: 1 },
  calculate: calculateMetabolicCount,
  description: 'Critérios presentes, de 5, no consenso harmonizado',
  detail: DETAILS['metabolic-syndrome']!,
  domain: 'insulin-resistance',
  formatValue: (v) => v.toFixed(0),
  formula: 'Cintura, pressão, glicemia, triglicerídeos e HDL',
  id: 'metabolic-syndrome',
  name: 'Síndrome metabólica',
  recommendations: RECOMMENDATIONS['homa-ir']!,
  references: REFERENCES['metabolic-syndrome']!,
  requiredBiomarkers: ['Glucose', 'Triglycerides', 'HDL'],
  requiredProfile: ['sex'],
  riskZones: [
    { color: 'emerald', label: 'Menos de 3 critérios', level: 'low', max: 3, min: 0 },
    { color: 'amber', label: '3 ou mais critérios', level: 'moderate', max: 5, min: 3 },
  ],
  userInputFields: [
    { ...waistField },
    systolicField,
    diastolicField,
    bpTreatmentField,
    { key: 'glucoseTreatment', label: 'Usa remédio para glicemia alta?', type: 'boolean' },
    {
      key: 'triglycerideTreatment',
      label: 'Usa remédio para triglicerídeos altos?',
      type: 'boolean',
    },
    { key: 'hdlTreatment', label: 'Usa remédio para HDL baixo?', type: 'boolean' },
  ],
};
