import {
  Article,
  ArticleStatus,
  Attachement,
  Lot,
  NonConformity,
  ProjectSettings,
  VRDProjectState,
} from '../types/vrd';
import { addDaysISO, addMonthsISO, diffDaysISO, getTodayISO } from './formatters';

/**
 * Official Market HT total from CPS (16 197 430,00 DH)
 */
export const OFFICIAL_MARKET_HT = 16197430;

/**
 * Compute line amount HT = Quantité × Prix Unitaire HT
 */
export function getArticleMarketAmount(article: Article): number {
  return article.qtyMarket * article.puHT;
}

/**
 * Compute realized amount HT for an article
 */
export function getArticleRealizedAmount(article: Article): number {
  return article.qtyRealized * article.puHT;
}

/**
 * Compute realized percentage (can exceed 100% if dépassement under Art. 30)
 */
export function getArticleProgressPct(article: Article): number {
  if (article.qtyMarket <= 0) return 0;
  return (article.qtyRealized / article.qtyMarket) * 100;
}

/**
 * Determine semantic status of an article based on realized qty, pause flag, and planned dates
 */
export function getArticleStatus(article: Article, referenceDateISO = getTodayISO()): ArticleStatus {
  if (article.isPaused) return 'paused';
  const pct = getArticleProgressPct(article);
  if (pct >= 99.95) return 'completed';

  // Compare with expected linear progress up to referenceDateISO
  const totalDays = Math.max(1, diffDaysISO(article.plannedStart, article.plannedEnd));
  const elapsedDays = diffDaysISO(article.plannedStart, referenceDateISO);

  if (elapsedDays > totalDays && pct < 99.95) {
    return 'delayed';
  }
  if (elapsedDays > 7) {
    const expectedPct = Math.min(100, (elapsedDays / totalDays) * 100);
    // Delayed if behind planned linear curve by more than 15 percentage points
    if (expectedPct - pct > 15) {
      return 'delayed';
    }
  }

  if (article.qtyRealized > 0) return 'in_progress';
  return 'not_started';
}

/**
 * Compute commencement date (OS + 1 day per Moroccan CCAG-T / CPS)
 * and contractual end date (+ 16 months)
 */
export function getContractDates(settings: ProjectSettings) {
  const commencementDate = addDaysISO(settings.osDate, 1);
  const contractualEndDate = addMonthsISO(commencementDate, settings.durationMonths);
  const totalContractDays = Math.max(1, diffDaysISO(commencementDate, contractualEndDate));
  return {
    commencementDate,
    contractualEndDate,
    totalContractDays,
  };
}

export interface LotStats {
  lot: Lot;
  calculatedTotalHT: number;
  officialTotalHT: number;
  discrepancyHT: number;
  realizedHT: number;
  remainingHT: number;
  progressPct: number;
  articlesCount: number;
  completedCount: number;
  inProgressCount: number;
  delayedCount: number;
  status: ArticleStatus;
}

/**
 * Aggregate financial and execution metrics per Lot
 */
export function computeLotStats(
  lots: Lot[],
  articles: Article[],
  referenceDateISO = getTodayISO()
): LotStats[] {
  return lots.map((lot) => {
    const lotArticles = articles.filter((a) => a.lotId === lot.id);
    const calculatedTotalHT = lotArticles.reduce((sum, a) => sum + getArticleMarketAmount(a), 0);
    const realizedHT = lotArticles.reduce((sum, a) => sum + getArticleRealizedAmount(a), 0);
    const officialTotalHT = lot.officialTotalHT > 0 ? lot.officialTotalHT : calculatedTotalHT;
    const discrepancyHT = officialTotalHT - calculatedTotalHT;
    const progressPct = calculatedTotalHT > 0 ? (realizedHT / calculatedTotalHT) * 100 : 0;

    let completedCount = 0;
    let inProgressCount = 0;
    let delayedCount = 0;
    lotArticles.forEach((a) => {
      const st = getArticleStatus(a, referenceDateISO);
      if (st === 'completed') completedCount++;
      else if (st === 'delayed') delayedCount++;
      else if (st === 'in_progress') inProgressCount++;
    });

    let status: ArticleStatus = 'not_started';
    if (completedCount === lotArticles.length && lotArticles.length > 0) status = 'completed';
    else if (delayedCount > 0) status = 'delayed';
    else if (inProgressCount > 0 || realizedHT > 0) status = 'in_progress';

    return {
      lot,
      calculatedTotalHT,
      officialTotalHT,
      discrepancyHT,
      realizedHT,
      remainingHT: Math.max(0, officialTotalHT - realizedHT),
      progressPct,
      articlesCount: lotArticles.length,
      completedCount,
      inProgressCount,
      delayedCount,
      status,
    };
  });
}

export interface ProjectKPIs {
  totalOfficialHT: number;
  totalCalculatedHT: number;
  totalDiscrepancyHT: number;
  totalRealizedHT: number;
  totalRemainingHT: number;
  financialProgressPct: number;
  timeProgressPct: number;
  plannedProgressAtTodayPct: number;
  spi: number; // Schedule Performance Index = Actual % / Planned %
  elapsedDays: number;
  remainingDays: number;
  totalContractDays: number;
  commencementDate: string;
  contractualEndDate: string;
  notStartedCount: number;
  inProgressCount: number;
  completedCount: number;
  delayedCount: number;
  pausedCount: number;
  openNCCount: number;
  validatedAttachementsCount: number;
}

/**
 * Compute planned financial progress % at a given ISO date by integrating each article's
 * planned linear distribution between plannedStart and plannedEnd.
 */
export function computePlannedProgressAtDate(articles: Article[], dateISO: string): number {
  const totalAmount = articles.reduce((s, a) => s + getArticleMarketAmount(a), 0);
  if (totalAmount <= 0) return 0;

  let plannedAmount = 0;
  for (const art of articles) {
    const artAmount = getArticleMarketAmount(art);
    if (dateISO >= art.plannedEnd) {
      plannedAmount += artAmount;
    } else if (dateISO > art.plannedStart) {
      const dur = Math.max(1, diffDaysISO(art.plannedStart, art.plannedEnd));
      const elap = diffDaysISO(art.plannedStart, dateISO);
      plannedAmount += artAmount * Math.min(1, Math.max(0, elap / dur));
    }
  }
  return (plannedAmount / totalAmount) * 100;
}

/**
 * Compute all top-level Dashboard KPIs
 */
export function computeProjectKPIs(
  state: VRDProjectState,
  referenceDateISO = getTodayISO()
): ProjectKPIs {
  const { settings, lots, articles, attachements, nonConformities } = state;
  const { commencementDate, contractualEndDate, totalContractDays } = getContractDates(settings);

  const rawElapsed = diffDaysISO(commencementDate, referenceDateISO);
  const elapsedDays = Math.max(0, Math.min(totalContractDays, rawElapsed));
  const remainingDays = Math.max(0, diffDaysISO(referenceDateISO, contractualEndDate));
  const timeProgressPct = (elapsedDays / totalContractDays) * 100;

  const totalOfficialLotsHT = lots.reduce((s, l) => s + l.officialTotalHT, 0);
  const newPricesHT = articles
    .filter((a) => a.isNewPrice)
    .reduce((s, a) => s + getArticleMarketAmount(a), 0);
  const totalOfficialHT = totalOfficialLotsHT + newPricesHT;

  const totalCalculatedHT = articles.reduce((s, a) => s + getArticleMarketAmount(a), 0);
  const totalDiscrepancyHT = totalOfficialHT - totalCalculatedHT;
  const totalRealizedHT = articles.reduce((s, a) => s + getArticleRealizedAmount(a), 0);
  const totalRemainingHT = Math.max(0, totalOfficialHT - totalRealizedHT);

  // Financial progress divides realized HT by official market HT (16 197 430 DH + any new prices)
  const financialProgressPct = totalOfficialHT > 0 ? (totalRealizedHT / totalOfficialHT) * 100 : 0;
  const plannedProgressAtTodayPct = computePlannedProgressAtDate(articles, referenceDateISO);

  // SPI = Actual Financial Progress / Planned Progress at reference date
  const spi =
    plannedProgressAtTodayPct > 0.5
      ? financialProgressPct / plannedProgressAtTodayPct
      : financialProgressPct > 0
      ? 1.0
      : 1.0;

  let notStartedCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let delayedCount = 0;
  let pausedCount = 0;

  for (const a of articles) {
    const st = getArticleStatus(a, referenceDateISO);
    if (st === 'not_started') notStartedCount++;
    else if (st === 'in_progress') inProgressCount++;
    else if (st === 'completed') completedCount++;
    else if (st === 'delayed') delayedCount++;
    else if (st === 'paused') pausedCount++;
  }

  const openNCCount = nonConformities.filter((nc: NonConformity) => nc.status !== 'levee').length;
  const validatedAttachementsCount = attachements.filter((att) => att.status === 'valide').length;

  return {
    totalOfficialHT,
    totalCalculatedHT,
    totalDiscrepancyHT,
    totalRealizedHT,
    totalRemainingHT,
    financialProgressPct,
    timeProgressPct,
    plannedProgressAtTodayPct,
    spi,
    elapsedDays,
    remainingDays,
    totalContractDays,
    commencementDate,
    contractualEndDate,
    notStartedCount,
    inProgressCount,
    completedCount,
    delayedCount,
    pausedCount,
    openNCCount,
    validatedAttachementsCount,
  };
}

export interface SCurvePoint {
  monthIndex: number;
  label: string;
  plannedPct: number;
  actualPct: number | null;
  plannedHT: number;
  actualHT: number | null;
}

/**
 * Generate monthly S-Curve series across the 16-month contractual duration
 * Planned curve uses article schedules; Actual curve uses validated attachements + current realized state
 */
export function computeSCurveData(
  state: VRDProjectState,
  referenceDateISO = getTodayISO()
): SCurvePoint[] {
  const { settings, articles, attachements } = state;
  const { commencementDate } = getContractDates(settings);
  const totalOfficialHT =
    state.lots.reduce((s, l) => s + l.officialTotalHT, 0) +
    articles.filter((a) => a.isNewPrice).reduce((s, a) => s + getArticleMarketAmount(a), 0);

  const months = settings.durationMonths;
  const points: SCurvePoint[] = [];

  // Map validated attachements by periodEnd
  const validatedAtts = [...attachements]
    .filter((att) => att.status === 'valide')
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));

  const articlePriceMap = new Map(articles.map((a) => [a.id, a.puHT]));

  for (let m = 0; m <= months; m++) {
    const monthDateISO = m === 0 ? commencementDate : addMonthsISO(commencementDate, m);
    const plannedPct = m === 0 ? 0 : Number(computePlannedProgressAtDate(articles, monthDateISO).toFixed(2));
    const plannedHT = (plannedPct / 100) * totalOfficialHT;

    let actualPct: number | null = null;
    let actualHT: number | null = null;

    if (m === 0) {
      actualPct = 0;
      actualHT = 0;
    } else if (monthDateISO <= addDaysISO(referenceDateISO, 15)) {
      // Sum validated attachement lines up to monthDateISO
      let cumHT = 0;
      for (const att of validatedAtts) {
        if (att.periodEnd <= monthDateISO) {
          for (const line of att.lines) {
            cumHT += line.qtyPeriod * (articlePriceMap.get(line.articleId) ?? 0);
          }
        }
      }
      // If we are in the current month (closest to today), align with total realized if higher
      const totalRealizedHT = articles.reduce((s, a) => s + getArticleRealizedAmount(a), 0);
      if (
        monthDateISO >= referenceDateISO ||
        diffDaysISO(monthDateISO, referenceDateISO) < 30
      ) {
        cumHT = Math.max(cumHT, totalRealizedHT);
      }
      actualHT = cumHT;
      actualPct = totalOfficialHT > 0 ? Number(((cumHT / totalOfficialHT) * 100).toFixed(2)) : 0;
    }

    points.push({
      monthIndex: m,
      label: `M${m}`,
      plannedPct,
      actualPct,
      plannedHT,
      actualHT,
    });
  }

  return points;
}

export interface DecompteProvisoire {
  attachementId: string;
  number: string;
  cumulTravauxHT: number;
  previousTravauxHT: number;
  periodTravauxHT: number;
  retenueGarantieCumul: number;
  retenueGarantiePrevious: number;
  retenueGarantiePeriod: number;
  baseTVA: number;
  tvaAmount: number;
  netAPayerTTC: number;
}

/**
 * Compute Décompte Provisoire up to a given Attachement index
 * Follows Moroccan public works accounting (Travaux cumulés - Retenue de garantie 10% plafonnée + TVA 20%)
 */
export function computeDecompteForAttachement(
  attachements: Attachement[],
  targetId: string,
  articles: Article[],
  settings: ProjectSettings
): DecompteProvisoire | null {
  const sorted = [...attachements].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
  const idx = sorted.findIndex((a) => a.id === targetId);
  if (idx === -1) return null;

  const puMap = new Map(articles.map((a) => [a.id, a.puHT]));
  const totalMarketHT = articles.reduce((s, a) => s + getArticleMarketAmount(a), 0);
  const retenueCapAmount = totalMarketHT * settings.retenueGarantieCapRate;

  const sumAttHT = (att: Attachement) =>
    att.lines.reduce((s, l) => s + l.qtyPeriod * (puMap.get(l.articleId) ?? 0), 0);

  let previousTravauxHT = 0;
  for (let i = 0; i < idx; i++) {
    previousTravauxHT += sumAttHT(sorted[i]);
  }
  const periodTravauxHT = sumAttHT(sorted[idx]);
  const cumulTravauxHT = previousTravauxHT + periodTravauxHT;

  const retenueGarantiePrevious = Math.min(
    retenueCapAmount,
    previousTravauxHT * settings.retenueGarantieRate
  );
  const retenueGarantieCumul = Math.min(
    retenueCapAmount,
    cumulTravauxHT * settings.retenueGarantieRate
  );
  const retenueGarantiePeriod = retenueGarantieCumul - retenueGarantiePrevious;

  const baseTVA = periodTravauxHT;
  const tvaAmount = periodTravauxHT * settings.tvaRate;
  const netAPayerTTC = periodTravauxHT + tvaAmount - retenueGarantiePeriod;

  return {
    attachementId: sorted[idx].id,
    number: sorted[idx].number,
    cumulTravauxHT,
    previousTravauxHT,
    periodTravauxHT,
    retenueGarantieCumul,
    retenueGarantiePrevious,
    retenueGarantiePeriod,
    baseTVA,
    tvaAmount,
    netAPayerTTC,
  };
}

/**
 * Recompute cumulative realized quantities on all articles from validated Attachements
 */
export function syncRealizedFromValidatedAttachements(
  articles: Article[],
  attachements: Attachement[]
): Article[] {
  const qtyByArticle = new Map<string, number>();
  for (const att of attachements) {
    if (att.status !== 'valide') continue;
    for (const line of att.lines) {
      qtyByArticle.set(line.articleId, (qtyByArticle.get(line.articleId) ?? 0) + line.qtyPeriod);
    }
  }
  return articles.map((art) => {
    const cumQty = qtyByArticle.get(art.id);
    return cumQty !== undefined ? { ...art, qtyRealized: cumQty } : { ...art, qtyRealized: 0 };
  });
}

/**
 * Auto-generate logical 16-month VRD schedule from OS date:
 * - Décapage / Terrassements: Months 1–5
 * - Assainissement + AEP + Réseaux secs (Élec / Télécom): Months 2–10
 * - GNF1 / GNA: Months 6–12
 * - Bordures T4 / CC1 / P1: Months 7–13
 * - Revêtements pavé / pierre / enrobé: Months 9–15
 * - Divers (Gabions, Enrochements, Géotextile): Months 3–14 as needed
 * - Essais / Désinfection / Réception: Months 14–16
 */
export function autoGenerateScheduleDates(
  articles: Article[],
  osDate: string,
  durationMonths = 16
): Article[] {
  const startBase = addDaysISO(osDate, 1);
  const scaleMonth = (m: number) => Math.round((m / 16) * durationMonths * 30);

  return articles.map((art) => {
    const p = art.prixNo;
    let startOffsetDays = 0;
    let endOffsetDays = 60;
    let isCritical = false;

    if (p === '1') {
      startOffsetDays = 0;
      endOffsetDays = scaleMonth(2.5);
      isCritical = true;
    } else if (p === '2-1' || p === '2-2') {
      startOffsetDays = scaleMonth(0.8);
      endOffsetDays = scaleMonth(5);
      isCritical = true;
    } else if (p === '3-4') {
      // GNF1
      startOffsetDays = scaleMonth(5.5);
      endOffsetDays = scaleMonth(10.5);
      isCritical = true;
    } else if (p === '3-1') {
      // GNA
      startOffsetDays = scaleMonth(7);
      endOffsetDays = scaleMonth(12);
      isCritical = true;
    } else if (p === '3-2' || p === '3-3') {
      // Imprégnation / Bicouche
      startOffsetDays = scaleMonth(9.5);
      endOffsetDays = scaleMonth(13.5);
    } else if (p === '3-5' || p === '3-6') {
      // Pavé / Pierre Gourougou
      startOffsetDays = scaleMonth(9);
      endOffsetDays = scaleMonth(14.8);
    } else if (p === '3-7') {
      // Enrobé
      startOffsetDays = scaleMonth(11.5);
      endOffsetDays = scaleMonth(15.2);
      isCritical = true;
    } else if (p.startsWith('4-')) {
      // Bordures
      startOffsetDays = scaleMonth(7);
      endOffsetDays = scaleMonth(13);
    } else if (['5', '6', '7-1', '7-2', '7-3'].includes(p)) {
      // Ouvrages béton voirie
      startOffsetDays = scaleMonth(4);
      endOffsetDays = scaleMonth(10);
    } else if (art.lotId === 'lot-2') {
      // Assainissement
      if (p === '8') {
        startOffsetDays = scaleMonth(1.5);
        endOffsetDays = scaleMonth(6);
        isCritical = true;
      } else if (p === '18') {
        startOffsetDays = scaleMonth(5);
        endOffsetDays = scaleMonth(13.5);
      } else if (p === '19') {
        startOffsetDays = scaleMonth(8.5);
        endOffsetDays = scaleMonth(14.5);
      } else if (p.startsWith('17-')) {
        startOffsetDays = scaleMonth(8);
        endOffsetDays = scaleMonth(14);
      } else {
        startOffsetDays = scaleMonth(2.2);
        endOffsetDays = scaleMonth(9.5);
      }
    } else if (art.lotId === 'lot-3') {
      // AEP
      if (p === '27') {
        startOffsetDays = scaleMonth(13.5);
        endOffsetDays = scaleMonth(15.5);
      } else {
        startOffsetDays = scaleMonth(3);
        endOffsetDays = scaleMonth(10);
      }
    } else if (art.lotId === 'lot-4') {
      // Électricité & EP
      startOffsetDays = scaleMonth(4);
      endOffsetDays = scaleMonth(12.5);
    } else if (art.lotId === 'lot-5') {
      // Télécom
      startOffsetDays = scaleMonth(4.5);
      endOffsetDays = scaleMonth(11.5);
    } else if (art.lotId === 'lot-6') {
      // Divers
      if (p === '40-1' || p === '40-2') {
        startOffsetDays = scaleMonth(0.3);
        endOffsetDays = scaleMonth(2);
      } else if (p === '41') {
        startOffsetDays = scaleMonth(4);
        endOffsetDays = scaleMonth(9);
      } else {
        startOffsetDays = scaleMonth(2);
        endOffsetDays = scaleMonth(11);
      }
    }

    return {
      ...art,
      plannedStart: addDaysISO(startBase, startOffsetDays),
      plannedEnd: addDaysISO(startBase, Math.max(startOffsetDays + 15, endOffsetDays)),
      isCritical,
    };
  });
}
