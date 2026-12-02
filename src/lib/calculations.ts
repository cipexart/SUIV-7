import {
  Article,
  ArticleStatus,
  Attachement,
  AttachementLine,
  JournalEntry,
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
 * Compute planned linear progress % (0..100) for an article at referenceDateISO
 */
export function getArticlePlannedProgressPct(
  article: Article,
  referenceDateISO = getTodayISO()
): number {
  if (referenceDateISO <= article.plannedStart) return 0;
  if (referenceDateISO >= article.plannedEnd) return 100;
  const totalDays = Math.max(1, diffDaysISO(article.plannedStart, article.plannedEnd));
  const elapsedDays = diffDaysISO(article.plannedStart, referenceDateISO);
  return Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
}

/**
 * True if an article has passed its planned start date and still has zero realized quantity
 */
export function isArticleLateToStart(
  article: Article,
  referenceDateISO = getTodayISO()
): boolean {
  return !article.isPaused && article.qtyRealized <= 0 && referenceDateISO > article.plannedStart;
}

/**
 * Determine semantic status of an article based on realized qty, pause flag, planned dates, and threshold
 * Delayed if: (actualPct < plannedPct - delayThresholdPct) OR (past plannedStart and not started)
 */
export function getArticleStatus(
  article: Article,
  referenceDateISO = getTodayISO(),
  delayThresholdPct = 10
): ArticleStatus {
  if (article.isPaused) return 'paused';
  const pct = getArticleProgressPct(article);
  if (pct >= 99.95) return 'completed';

  const plannedPct = getArticlePlannedProgressPct(article, referenceDateISO);
  if (pct < plannedPct - delayThresholdPct) {
    return 'delayed';
  }
  if (referenceDateISO > article.plannedStart && article.qtyRealized <= 0) {
    return 'delayed';
  }

  if (article.qtyRealized > 0) return 'in_progress';
  return 'not_started';
}

/**
 * Count unique main Prix numbers (e.g. 43 Prix grouping 87 detailed articles)
 */
export function getMainPrixCount(articles: Article[]): number {
  return new Set(articles.map((a) => a.prixNo.split('-')[0].trim())).size;
}

/**
 * Return article realized quantities as of referenceDateISO.
 * For today or future dates, uses current live article quantities;
 * for past historical dates ("Situation au"), sums validated attachements up to that date.
 */
export function getArticlesAsOfDate(
  articles: Article[],
  attachements: Attachement[],
  referenceDateISO: string
): Article[] {
  const today = getTodayISO();
  if (referenceDateISO >= today) return articles;

  const hasValidated = attachements.some((att) => att.status === 'valide');
  if (!hasValidated) return articles;

  const qtyByArticle = new Map<string, number>();
  for (const att of attachements) {
    if (att.status !== 'valide') continue;
    if (att.periodEnd <= referenceDateISO) {
      for (const line of att.lines) {
        qtyByArticle.set(line.articleId, (qtyByArticle.get(line.articleId) ?? 0) + line.qtyPeriod);
      }
    }
  }
  return articles.map((art) => ({
    ...art,
    qtyRealized: qtyByArticle.get(art.id) ?? 0,
  }));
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
  plannedHT: number;
  remainingHT: number;
  progressPct: number;
  plannedPct: number;
  plannedStart: string;
  plannedEnd: string;
  isLateToStart: boolean;
  articlesCount: number;
  completedCount: number;
  inProgressCount: number;
  delayedCount: number;
  notStartedCount: number;
  toStartCount: number;
  pausedCount: number;
  status: ArticleStatus;
}

/**
 * Aggregate financial and execution metrics per Lot
 */
export function computeLotStats(
  lots: Lot[],
  articles: Article[],
  referenceDateISO = getTodayISO(),
  delayThresholdPct = 10
): LotStats[] {
  return lots.map((lot) => {
    const lotArticles = articles.filter((a) => a.lotId === lot.id);
    const calculatedTotalHT = lotArticles.reduce((sum, a) => sum + getArticleMarketAmount(a), 0);
    const realizedHT = lotArticles.reduce((sum, a) => sum + getArticleRealizedAmount(a), 0);
    const plannedHT = lotArticles.reduce((sum, a) => {
      const mkt = getArticleMarketAmount(a);
      const pPct = getArticlePlannedProgressPct(a, referenceDateISO);
      return sum + (mkt * pPct) / 100;
    }, 0);
    const officialTotalHT = lot.officialTotalHT > 0 ? lot.officialTotalHT : calculatedTotalHT;
    const discrepancyHT = officialTotalHT - calculatedTotalHT;
    const progressPct = calculatedTotalHT > 0 ? (realizedHT / calculatedTotalHT) * 100 : 0;
    const plannedPct = calculatedTotalHT > 0 ? (plannedHT / calculatedTotalHT) * 100 : 0;

    const plannedStart =
      lotArticles.length > 0
        ? lotArticles.reduce(
            (min, a) => (a.plannedStart < min ? a.plannedStart : min),
            lotArticles[0].plannedStart
          )
        : referenceDateISO;
    const plannedEnd =
      lotArticles.length > 0
        ? lotArticles.reduce(
            (max, a) => (a.plannedEnd > max ? a.plannedEnd : max),
            lotArticles[0].plannedEnd
          )
        : referenceDateISO;

    let completedCount = 0;
    let inProgressCount = 0;
    let delayedCount = 0;
    let notStartedCount = 0;
    let toStartCount = 0;
    let pausedCount = 0;

    lotArticles.forEach((a) => {
      const st = getArticleStatus(a, referenceDateISO, delayThresholdPct);
      if (st === 'completed') completedCount++;
      else if (st === 'delayed') delayedCount++;
      else if (st === 'in_progress') inProgressCount++;
      else if (st === 'paused') pausedCount++;
      else notStartedCount++;

      if (isArticleLateToStart(a, referenceDateISO)) toStartCount++;
    });

    const isLateToStart =
      lotArticles.length > 0 &&
      realizedHT <= 0 &&
      referenceDateISO > plannedStart &&
      lotArticles.some((a) => !a.isPaused);

    let status: ArticleStatus = 'not_started';
    if (completedCount === lotArticles.length && lotArticles.length > 0) status = 'completed';
    else if (lotArticles.length > 0 && pausedCount === lotArticles.length) status = 'paused';
    else if (progressPct < plannedPct - delayThresholdPct || isLateToStart) status = 'delayed';
    else if (inProgressCount > 0 || realizedHT > 0) status = 'in_progress';

    return {
      lot,
      calculatedTotalHT,
      officialTotalHT,
      discrepancyHT,
      realizedHT,
      plannedHT,
      remainingHT: Math.max(0, officialTotalHT - realizedHT),
      progressPct,
      plannedPct,
      plannedStart,
      plannedEnd,
      isLateToStart,
      articlesCount: lotArticles.length,
      completedCount,
      inProgressCount,
      delayedCount,
      notStartedCount,
      toStartCount,
      pausedCount,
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
  forecastEndDate: string | null;
  forecastVarianceDays: number | null;
  totalArticlesCount: number;
  mainPrixCount: number;
  notStartedCount: number;
  inProgressCount: number;
  completedCount: number;
  delayedCount: number;
  toStartCount: number;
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
    const pPct = getArticlePlannedProgressPct(art, dateISO);
    plannedAmount += (artAmount * pPct) / 100;
  }
  return (plannedAmount / totalAmount) * 100;
}

/**
 * Compute all top-level Dashboard KPIs at referenceDateISO
 */
export function computeProjectKPIs(
  state: VRDProjectState,
  referenceDateISO = getTodayISO()
): ProjectKPIs {
  const { settings, lots, attachements, nonConformities } = state;
  const delayThresholdPct = settings.delayThresholdPct ?? 10;
  const effectiveArticles = getArticlesAsOfDate(state.articles, attachements, referenceDateISO);

  const { commencementDate, contractualEndDate, totalContractDays } = getContractDates(settings);

  const rawElapsed = diffDaysISO(commencementDate, referenceDateISO);
  const elapsedDays = Math.max(0, Math.min(totalContractDays, rawElapsed));
  const remainingDays = Math.max(0, diffDaysISO(referenceDateISO, contractualEndDate));
  const timeProgressPct = (elapsedDays / totalContractDays) * 100;

  const totalOfficialLotsHT = lots.reduce((s, l) => s + l.officialTotalHT, 0);
  const newPricesHT = effectiveArticles
    .filter((a) => a.isNewPrice)
    .reduce((s, a) => s + getArticleMarketAmount(a), 0);
  const totalOfficialHT = totalOfficialLotsHT + newPricesHT;

  const totalCalculatedHT = effectiveArticles.reduce((s, a) => s + getArticleMarketAmount(a), 0);
  const totalDiscrepancyHT = totalOfficialHT - totalCalculatedHT;
  const totalRealizedHT = effectiveArticles.reduce((s, a) => s + getArticleRealizedAmount(a), 0);
  const totalRemainingHT = Math.max(0, totalOfficialHT - totalRealizedHT);

  // Financial progress divides realized HT by official market HT (16 197 430 DH + any new prices)
  const financialProgressPct = totalOfficialHT > 0 ? (totalRealizedHT / totalOfficialHT) * 100 : 0;
  const plannedProgressAtTodayPct = computePlannedProgressAtDate(effectiveArticles, referenceDateISO);

  // SPI = Actual Financial Progress (%) / Planned Financial Progress (%) at referenceDateISO
  const spi =
    plannedProgressAtTodayPct > 0.05
      ? financialProgressPct / plannedProgressAtTodayPct
      : 1.0;

  // Linear Forecast End Date at current actual pace
  let forecastEndDate: string | null = null;
  let forecastVarianceDays: number | null = null;
  if (rawElapsed > 0 && financialProgressPct > 0.1) {
    const projectedTotalDays = Math.min(
      totalContractDays * 5,
      Math.max(1, Math.round((rawElapsed * 100) / financialProgressPct))
    );
    forecastEndDate = addDaysISO(commencementDate, projectedTotalDays);
    forecastVarianceDays = diffDaysISO(contractualEndDate, forecastEndDate);
  }

  let notStartedCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let delayedCount = 0;
  let toStartCount = 0;
  let pausedCount = 0;

  for (const a of effectiveArticles) {
    const st = getArticleStatus(a, referenceDateISO, delayThresholdPct);
    if (st === 'not_started') notStartedCount++;
    else if (st === 'in_progress') inProgressCount++;
    else if (st === 'completed') completedCount++;
    else if (st === 'delayed') delayedCount++;
    else if (st === 'paused') pausedCount++;

    if (isArticleLateToStart(a, referenceDateISO)) toStartCount++;
  }

  const openNCCount = nonConformities.filter((nc: NonConformity) => nc.status !== 'levee').length;
  const validatedAttachementsCount = attachements.filter(
    (att) =>
      att.status === 'valide' &&
      (referenceDateISO >= getTodayISO() || att.periodEnd <= referenceDateISO)
  ).length;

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
    forecastEndDate,
    forecastVarianceDays,
    totalArticlesCount: effectiveArticles.length,
    mainPrixCount: getMainPrixCount(effectiveArticles),
    notStartedCount,
    inProgressCount,
    completedCount,
    delayedCount,
    toStartCount,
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
 * Planned curve uses article schedules; Actual curve uses validated attachements + realized state up to referenceDateISO
 */
export function computeSCurveData(
  state: VRDProjectState,
  referenceDateISO = getTodayISO()
): SCurvePoint[] {
  const { settings, attachements } = state;
  const effectiveArticles = getArticlesAsOfDate(state.articles, attachements, referenceDateISO);
  const { commencementDate } = getContractDates(settings);
  const totalOfficialHT =
    state.lots.reduce((s, l) => s + l.officialTotalHT, 0) +
    effectiveArticles.filter((a) => a.isNewPrice).reduce((s, a) => s + getArticleMarketAmount(a), 0);

  const months = settings.durationMonths;
  const points: SCurvePoint[] = [];

  // Map validated attachements by periodEnd up to referenceDateISO
  const validatedAtts = [...attachements]
    .filter((att) => att.status === 'valide' && att.periodEnd <= referenceDateISO)
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));

  const articlePriceMap = new Map(effectiveArticles.map((a) => [a.id, a.puHT]));
  const totalRealizedHT = effectiveArticles.reduce((s, a) => s + getArticleRealizedAmount(a), 0);

  for (let m = 0; m <= months; m++) {
    const monthDateISO = m === 0 ? commencementDate : addMonthsISO(commencementDate, m);
    const plannedPct = m === 0 ? 0 : Number(computePlannedProgressAtDate(effectiveArticles, monthDateISO).toFixed(2));
    const plannedHT = (plannedPct / 100) * totalOfficialHT;

    let actualPct: number | null = null;
    let actualHT: number | null = null;

    if (m === 0) {
      actualPct = 0;
      actualHT = 0;
    } else if (monthDateISO <= addDaysISO(referenceDateISO, 15)) {
      let cumHT = 0;
      for (const att of validatedAtts) {
        if (att.periodEnd <= monthDateISO) {
          for (const line of att.lines) {
            cumHT += line.qtyPeriod * (articlePriceMap.get(line.articleId) ?? 0);
          }
        }
      }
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
 * Compute pending (unvalidated) article quantities recorded in Daily Journal work lines
 * strictly after the latest validated Attachement periodEnd so there is zero double-counting.
 */
export function getPendingJournalQtyMap(
  attachements: Attachement[],
  journal: JournalEntry[]
): Map<string, number> {
  const validatedDates = attachements
    .filter((a) => a.status === 'valide')
    .map((a) => a.periodEnd)
    .sort();
  const lastValidatedEnd = validatedDates.length > 0 ? validatedDates[validatedDates.length - 1] : '';

  const map = new Map<string, number>();
  for (const entry of journal) {
    if (lastValidatedEnd && entry.date <= lastValidatedEnd) continue;
    for (const wk of entry.workLines || []) {
      if (!wk.articleId || !(Number(wk.qty) > 0)) continue;
      map.set(wk.articleId, (map.get(wk.articleId) ?? 0) + Number(wk.qty));
    }
  }
  return map;
}

/**
 * Synchronize daily report workLines into:
 * 1) A live unvalidated draft ("brouillon") Attachement fed automatically from daily reports
 *    recorded after the latest validated/submitted Attachement periodEnd.
 * 2) Article `qtyRealized` = Validated Attachements + Pending unvalidated Journal quantities.
 */
export function syncAttachementsAndArticlesWithJournal(
  articles: Article[],
  attachements: Attachement[],
  journal: JournalEntry[]
): { attachements: Attachement[]; articles: Article[] } {
  const lockedEnds = attachements
    .filter((a) => a.status === 'valide' || a.status === 'soumis')
    .map((a) => a.periodEnd)
    .sort();
  const lastLockedEnd = lockedEnds.length > 0 ? lockedEnds[lockedEnds.length - 1] : '';

  const unvalidatedEntries = journal.filter(
    (entry) =>
      (!lastLockedEnd || entry.date > lastLockedEnd) &&
      (entry.workLines || []).some((w) => w.articleId && Number(w.qty) > 0)
  );

  // Aggregate daily workLines by (articleId + location)
  const grouped = new Map<
    string,
    { articleId: string; location: string; qty: number; reports: string[] }
  >();

  let minDate = '';
  let maxDate = '';
  for (const entry of unvalidatedEntries) {
    if (!minDate || entry.date < minDate) minDate = entry.date;
    if (!maxDate || entry.date > maxDate) maxDate = entry.date;
    for (const wk of entry.workLines || []) {
      if (!wk.articleId || !(Number(wk.qty) > 0)) continue;
      const loc = (wk.location || '').trim() || 'Zone chantier';
      const key = `${wk.articleId}__${loc}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.qty += Number(wk.qty);
        if (entry.reportNo && !existing.reports.includes(entry.reportNo)) {
          existing.reports.push(entry.reportNo);
        }
      } else {
        grouped.set(key, {
          articleId: wk.articleId,
          location: loc,
          qty: Number(wk.qty),
          reports: entry.reportNo ? [entry.reportNo] : [],
        });
      }
    }
  }

  const autoLines: AttachementLine[] = Array.from(grouped.values()).map((g, idx) => ({
    id: `jline-${g.articleId}-${idx}`,
    articleId: g.articleId,
    qtyPeriod: Number(g.qty.toFixed(3)),
    location: g.location,
    notes:
      g.reports.length > 0
        ? `Journal (${g.reports.join(', ')}) — non validé`
        : 'Journal de chantier — non validé',
  }));

  const existingAutoDraftIdx = attachements.findIndex(
    (a) => a.isAutoJournalSync && a.status === 'brouillon'
  );
  const nonAutoAtts = attachements.filter((a) => !(a.isAutoJournalSync && a.status === 'brouillon'));
  const nextAtts = [...nonAutoAtts];

  if (autoLines.length > 0) {
    const existing = existingAutoDraftIdx >= 0 ? attachements[existingAutoDraftIdx] : undefined;
    const nextNum =
      existing?.number || `ATT-${String(nonAutoAtts.length + 1).padStart(2, '0')}`;
    const autoAtt: Attachement = {
      id: existing?.id || 'att-journal-auto',
      number: nextNum,
      date: maxDate || getTodayISO(),
      periodStart: minDate || getTodayISO(),
      periodEnd: maxDate || getTodayISO(),
      status: 'brouillon',
      isAutoJournalSync: true,
      notes: 'Alimentation automatique depuis les rapports journaliers (quantités en attente de validation).',
      lines: autoLines,
    };
    nextAtts.push(autoAtt);
  }

  // Recompute Article qtyRealized = validated attachements + unvalidated journal after last validated attachement
  const validatedQty = new Map<string, number>();
  for (const att of nextAtts) {
    if (att.status !== 'valide') continue;
    for (const line of att.lines) {
      validatedQty.set(line.articleId, (validatedQty.get(line.articleId) ?? 0) + line.qtyPeriod);
    }
  }
  const pendingJournalQty = getPendingJournalQtyMap(nextAtts, journal);

  const nextArticles = articles.map((art) => {
    const val = validatedQty.get(art.id) ?? 0;
    const pend = pendingJournalQty.get(art.id) ?? 0;
    return {
      ...art,
      qtyRealized: Number((val + pend).toFixed(3)),
    };
  });

  return { attachements: nextAtts, articles: nextArticles };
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
