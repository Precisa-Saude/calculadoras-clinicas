/** Protótipos para pesquisa. Não usar na classificação clínica. */
export interface WearableSummary {
  activeMinutes: number;
  restingRate: number;
  sleep: number;
  steps: number;
}

// Esmaeilpour et al., arXiv:2603.27787v4, seções 4.10.4 e 4.11.
function activityLogRisk(minutes: number) {
  const points = [
    [115, 1],
    [245, 0.76],
    [418, 0.71],
    [500, 0.68],
  ] as const;
  let previous: readonly [number, number] = points[0];
  if (minutes <= previous[0]) return 0;
  for (const point of points.slice(1)) {
    if (minutes <= point[0])
      return (
        Math.log(previous[1]) +
        (Math.log(point[1] / previous[1]) * (minutes - previous[0])) / (point[0] - previous[0])
      );
    previous = point;
  }
  return Math.log(0.68);
}

export function ckmAge(
  age: number,
  ratio: number,
  egfr: number,
  homa: number,
  wearable?: WearableSummary,
) {
  if (![age, ratio, egfr, homa].every((v) => Number.isFinite(v) && v > 0) || age < 18) return null;
  const cholesterol = Math.log(ratio < 3.5 ? 1 : ratio < 4 ? 1.14 : ratio <= 5 ? 1.46 : 1.86);
  const renal = Math.log(
    egfr >= 90 ? 1 : egfr >= 75 ? 1.09 : egfr >= 60 ? 1.1 : egfr >= 30 ? 1.31 : 2.2,
  );
  const insulin = (Math.min(5, homa) - 2) * Math.log(1.18);
  const labDelta = (cholesterol + renal + insulin) / 0.1;
  const clinical = Math.max(18, age + labDelta);
  const contributions = {
    cholesterol: cholesterol / 0.1,
    insulin: insulin / 0.1,
    renal: renal / 0.1,
  };
  if (!wearable) return { clinical, combined: null, contributions, wearableOnly: null };
  const { activeMinutes, restingRate, sleep, steps } = wearable;
  if (
    ![restingRate, steps, sleep, activeMinutes].every((v) => Number.isFinite(v) && v >= 0) ||
    sleep > 24 ||
    restingRate === 0
  )
    return null;
  const pulse =
    (Math.max(0, Math.min(restingRate, 80) - 60) / 10) * Math.log(1.08) +
    (Math.max(0, restingRate - 80) / 10) * Math.log(1.33);
  const walking = ((Math.min(9000, steps) - 8000) / 1000) * Math.log(0.88);
  const rest = Math.max(0, 6 - sleep) * Math.log(1.2) + Math.max(0, sleep - 9) * Math.log(1.34);
  const deviceDelta = (pulse + walking + rest + activityLogRisk(activeMinutes)) / 0.1;
  return {
    clinical,
    combined: Math.max(18, age + labDelta + deviceDelta),
    contributions,
    wearableOnly: Math.max(18, age + deviceDelta),
  };
}

// Índice imunológico normalizado (NIS) de Hernández-Orozco et al.,
// Comput Biol Med 2026;208:111628 (arXiv:2303.01444). Segue o código dos
// autores (Score.py e Expected.csv, doi 10.5281/zenodo.10426175): o centro de
// cada medida é o ponto médio da faixa de referência e a distância satura em
// três meias amplitudes.
// Faixa de referência: mínimo e máximo para homens, depois para mulheres.
// Hb e CHCM em g/L, hematócrito em L/L, hemácias em 10¹²/L, demais contagens em 10⁹/L.
const nisRanges = {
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

export type ImmunePanel = Record<keyof typeof nisRanges, number>;
export type ImmuneAlert = 'amber' | 'green' | 'red';

/** Distância de cada medida ao centro da faixa, em meias amplitudes. */
function immuneDistances(sex: 'F' | 'M', panel: ImmunePanel) {
  if (!['F', 'M'].includes(sex)) return null;
  const distances = {} as Record<keyof ImmunePanel, number>;
  for (const key of Object.keys(nisRanges) as (keyof ImmunePanel)[]) {
    const value = panel[key];
    if (!Number.isFinite(value) || value < 0 || (key === 'hct' && value > 1)) return null;
    const [minM, maxM, minF, maxF] = nisRanges[key];
    const [min, max] = sex === 'F' ? [minF, maxF] : [minM, maxM];
    distances[key] = Math.abs(value - (min + max) / 2) / ((max - min) / 2);
  }
  return distances;
}

/** Nota de 0 a 10, em que 10 é ter as 13 medidas no centro da faixa. */
export function normalizedImmuneScore(sex: 'F' | 'M', panel: ImmunePanel) {
  const distances = immuneDistances(sex, panel);
  if (!distances) return null;
  const values = Object.values(distances);
  const squared = values.reduce((sum, d) => sum + Math.min(1, d / 3) ** 2, 0);
  return 10 * (1 - Math.sqrt(squared / values.length));
}

/**
 * Alertas por cores do mesmo artigo (CCIS). Cada medida fica verde dentro da
 * faixa de referência, âmbar até meia amplitude além dela e vermelha acima
 * disso. O resultado geral é âmbar com uma a três medidas em âmbar, e
 * vermelho com mais de três em âmbar ou qualquer medida em vermelho.
 *
 * O texto do artigo define assim. O `Score.py` publicado mede a distância até
 * o limite mais distante da faixa, o que marca de vermelho toda medida fora
 * dela, e promove a vermelho a partir de três medidas em âmbar.
 */
export function immuneAlerts(sex: 'F' | 'M', panel: ImmunePanel) {
  const distances = immuneDistances(sex, panel);
  if (!distances) return null;
  const alerts = {} as Record<keyof ImmunePanel, ImmuneAlert>;
  const counts = { amber: 0, green: 0, red: 0 };
  for (const key of Object.keys(distances) as (keyof ImmunePanel)[]) {
    // Folga para o arredondamento de ponto flutuante no limite da faixa
    const d = distances[key] - 1e-9;
    const alert: ImmuneAlert = d <= 1 ? 'green' : d <= 2 ? 'amber' : 'red';
    alerts[key] = alert;
    counts[alert] += 1;
  }
  const flag: ImmuneAlert =
    counts.red > 0 || counts.amber > 3 ? 'red' : counts.amber > 0 ? 'amber' : 'green';
  return { alerts, counts, flag };
}
