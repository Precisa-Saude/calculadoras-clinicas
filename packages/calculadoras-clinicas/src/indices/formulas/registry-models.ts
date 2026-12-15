import type { CalculatorInputs } from '../types';
import { calculateEGFR } from './kidney';
import { calculatePrevent } from './prevent';
import { metabolicCriteria } from './prevention';

const flag = (value: boolean | number | undefined) =>
  typeof value === 'boolean' ? value : undefined;

/** Entradas do PREVENT a partir do contrato das calculadoras do registro. */
export function preventFromInputs({ age, biomarkers, bmi, sex, userInputs }: CalculatorInputs) {
  const knownCVD = flag(userInputs?.knownCVD);
  const bpTreatment = flag(userInputs?.bpTreatment);
  const diabetes = flag(userInputs?.diabetes);
  const smoking = flag(userInputs?.smoking);
  const statin = flag(userInputs?.statin);
  const systolicBP = userInputs?.systolicBP;
  if (
    age == null ||
    sex == null ||
    bmi == null ||
    knownCVD == null ||
    bpTreatment == null ||
    diabetes == null ||
    smoking == null ||
    statin == null ||
    typeof systolicBP !== 'number'
  )
    return null;
  const egfr = calculateEGFR({ age, biomarkers, sex });
  if (egfr == null) return null;
  return calculatePrevent({
    age,
    bmi,
    bpTreatment,
    cholesterol: biomarkers.Cholesterol ?? NaN,
    diabetes,
    egfr,
    hdl: biomarkers.HDL ?? NaN,
    primaryPrevention: !knownCVD,
    sex,
    smoking,
    statin,
    systolicBP,
  });
}

/** Risco de doença cardiovascular total em 10 anos pelo PREVENT básico, em %. */
export const calculatePreventRisk = (inputs: CalculatorInputs): number | null =>
  preventFromInputs(inputs)?.tenYear.total ?? null;

/**
 * Número de critérios de síndrome metabólica presentes, de 0 a 5. A glicemia
 * é tratada como de jejum, como nos demais índices que a usam.
 */
export const calculateMetabolicCount = ({
  biomarkers,
  sex,
  userInputs,
}: CalculatorInputs): number | null => {
  if (sex == null || !userInputs) return null;
  const bpTreatment = flag(userInputs.bpTreatment);
  const glucoseTreatment = flag(userInputs.glucoseTreatment);
  const hdlTreatment = flag(userInputs.hdlTreatment);
  const triglycerideTreatment = flag(userInputs.triglycerideTreatment);
  const { diastolicBP, systolicBP, waist } = userInputs;
  if (
    bpTreatment == null ||
    glucoseTreatment == null ||
    hdlTreatment == null ||
    triglycerideTreatment == null ||
    typeof diastolicBP !== 'number' ||
    typeof systolicBP !== 'number' ||
    typeof waist !== 'number'
  )
    return null;
  return (
    metabolicCriteria({
      bpTreatment,
      diastolicBP,
      fasting: true,
      glucose: biomarkers.Glucose ?? NaN,
      glucoseTreatment,
      hdl: biomarkers.HDL ?? NaN,
      hdlTreatment,
      sex,
      systolicBP,
      triglycerides: biomarkers.Triglycerides ?? NaN,
      triglycerideTreatment,
      waist,
    })?.count ?? null
  );
};
