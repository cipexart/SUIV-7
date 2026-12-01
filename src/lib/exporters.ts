import { Article, Attachement, Lot, ProjectSettings } from '../types/vrd';
import {
  computeDecompteForAttachement,
  getArticleMarketAmount,
  getArticleRealizedAmount,
  getArticleStatus,
} from './calculations';
import { diffDaysISO, formatCurrencyDH, formatDateDMY, formatMoroccanNumber } from './formatters';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export Attachement & Décompte Provisoire to Excel-compatible CSV (UTF-8 BOM)
 */
export function exportAttachementToExcel(
  att: Attachement,
  allAtts: Attachement[],
  articles: Article[],
  settings: ProjectSettings,
  lang: 'fr' | 'ar'
) {
  const artMap = new Map(articles.map((a) => [a.id, a]));
  const decompte = computeDecompteForAttachement(allAtts, att.id, articles, settings);

  const sep = ';';
  const rows: string[][] = [
    [settings.officeName, settings.projectName],
    [settings.marcheNo, `${att.number} — ${formatDateDMY(att.date)}`],
    [],
    [
      'N° Prix',
      lang === 'ar' ? 'التعيين' : 'Désignation',
      lang === 'ar' ? 'الوحدة' : 'Unité',
      lang === 'ar' ? 'الكمية في الفترة' : 'Qté Période',
      'PU HT (DH)',
      lang === 'ar' ? 'المبلغ HT (DH)' : 'Montant Période HT (DH)',
      lang === 'ar' ? 'الموقع / PK' : 'Localisation / PK',
      lang === 'ar' ? 'ملاحظات' : 'Observations',
    ],
  ];

  for (const line of att.lines) {
    const art = artMap.get(line.articleId);
    if (!art) continue;
    const lineHT = line.qtyPeriod * art.puHT;
    rows.push([
      art.prixNo,
      lang === 'ar' ? art.designationAr : art.designationFr,
      art.unit,
      line.qtyPeriod.toString().replace('.', ','),
      art.puHT.toString().replace('.', ','),
      lineHT.toFixed(2).replace('.', ','),
      line.location,
      line.notes,
    ]);
  }

  if (decompte) {
    rows.push([]);
    rows.push(['DECOMPTE PROVISOIRE', att.number]);
    rows.push(['Montant Cumulé Travaux HT', decompte.cumulTravauxHT.toFixed(2).replace('.', ',')]);
    rows.push(['Montant Antérieur HT', decompte.previousTravauxHT.toFixed(2).replace('.', ',')]);
    rows.push(['Montant Période HT', decompte.periodTravauxHT.toFixed(2).replace('.', ',')]);
    rows.push(['Retenue de garantie période', decompte.retenueGarantiePeriod.toFixed(2).replace('.', ',')]);
    rows.push(['TVA (20%)', decompte.tvaAmount.toFixed(2).replace('.', ',')]);
    rows.push(['Net à payer TTC (DH)', decompte.netAPayerTTC.toFixed(2).replace('.', ',')]);
  }

  const csvContent =
    '\uFEFF' +
    rows
      .map((r) =>
        r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(sep)
      )
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${att.number}_${settings.marcheNo.replace(/[^a-zA-Z0-9]/g, '_')}.csv`);
}

/**
 * Export Bordereau des prix to Excel-compatible CSV
 */
export function exportBordereauToExcel(articles: Article[], lots: Lot[], lang: 'fr' | 'ar') {
  const lotMap = new Map(lots.map((l) => [l.id, l]));
  const sep = ';';
  const rows: string[][] = [
    [
      'Lot',
      'N° Prix',
      lang === 'ar' ? 'التعيين' : 'Désignation',
      lang === 'ar' ? 'الوحدة' : 'Unité',
      'Qté Marché',
      'PU HT',
      'Montant Marché HT',
      'Qté Réalisée',
      '% Réalisé',
      'Montant Réalisé HT',
    ],
  ];

  for (const a of articles) {
    const lot = lotMap.get(a.lotId);
    const mkt = getArticleMarketAmount(a);
    const real = getArticleRealizedAmount(a);
    const pct = a.qtyMarket > 0 ? (a.qtyRealized / a.qtyMarket) * 100 : 0;
    rows.push([
      lot ? lot.code : a.lotId,
      a.prixNo,
      lang === 'ar' ? a.designationAr : a.designationFr,
      a.unit,
      a.qtyMarket.toString().replace('.', ','),
      a.puHT.toString().replace('.', ','),
      mkt.toFixed(2).replace('.', ','),
      a.qtyRealized.toString().replace('.', ','),
      pct.toFixed(1).replace('.', ','),
      real.toFixed(2).replace('.', ','),
    ]);
  }

  const csv =
    '\uFEFF' +
    rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(sep)).join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), 'Bordereau_VRD_Atalayoun.csv');
}

/**
 * Render the interactive Gantt chart directly to a crisp PNG image via HTML5 Canvas
 */
export function exportGanttToPNG(
  lots: Lot[],
  articles: Article[],
  settings: ProjectSettings,
  startDateISO: string,
  endDateISO: string,
  lang: 'fr' | 'ar'
) {
  const totalDays = Math.max(30, diffDaysISO(startDateISO, endDateISO));
  const labelWidth = 340;
  const chartWidth = 1100;
  const width = labelWidth + chartWidth + 40;
  const rowHeight = 28;
  const headerHeight = 96;

  // Build rows (Lots + Articles)
  type RowItem = { type: 'lot'; lot: Lot } | { type: 'art'; art: Article };
  const rows: RowItem[] = [];
  for (const lot of lots) {
    rows.push({ type: 'lot', lot });
    for (const art of articles.filter((a) => a.lotId === lot.id)) {
      rows.push({ type: 'art', art });
    }
  }

  const height = headerHeight + rows.length * rowHeight + 40;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = '#0f2942';
  ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Plus Jakarta Sans, sans-serif';
  ctx.fillText(
    `${settings.officeName} — ${lang === 'ar' ? 'مخطط غانت للأشغال' : 'Planning Gantt VRD'} (${settings.marcheNo})`,
    24,
    28
  );
  ctx.font = '12px Plus Jakarta Sans, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    `${settings.projectName} | OS: ${formatDateDMY(settings.osDate)} | ${settings.durationMonths} mois`,
    24,
    48
  );

  // Month grid
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 64, width, 32);
  ctx.strokeStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(width, 96);
  ctx.stroke();

  const monthsCount = settings.durationMonths;
  for (let m = 0; m <= monthsCount; m++) {
    const x = labelWidth + (m / monthsCount) * chartWidth;
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x, height - 20);
    ctx.stroke();
    if (m < monthsCount) {
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.fillText(`M${m + 1}`, x + 8, 84);
    }
  }

  const todayISO = new Date().toISOString().slice(0, 10);
  const todayRatio = Math.min(1, Math.max(0, diffDaysISO(startDateISO, todayISO) / totalDays));
  const todayX = labelWidth + todayRatio * chartWidth;

  const statusColors: Record<string, string> = {
    not_started: '#94a3b8',
    in_progress: '#2563eb',
    completed: '#16a34a',
    delayed: '#dc2626',
    paused: '#ea580c',
  };

  rows.forEach((row, idx) => {
    const y = headerHeight + idx * rowHeight;
    if (row.type === 'lot') {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, y, width, rowHeight);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Plus Jakarta Sans, sans-serif';
      const title = `${row.lot.code} — ${lang === 'ar' ? row.lot.nameAr : row.lot.nameFr}`;
      ctx.fillText(title.slice(0, 44), 16, y + 18);
    } else {
      const a = row.art;
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#fafafa';
      ctx.fillRect(0, y, width, rowHeight);
      ctx.fillStyle = '#334155';
      ctx.font = '11px Plus Jakarta Sans, sans-serif';
      const title = `${a.prixNo} · ${lang === 'ar' ? a.designationAr : a.designationFr}`;
      ctx.fillText(title.slice(0, 46), 24, y + 18);

      const sRatio = Math.max(0, diffDaysISO(startDateISO, a.plannedStart) / totalDays);
      const eRatio = Math.min(1, diffDaysISO(startDateISO, a.plannedEnd) / totalDays);
      const bx = labelWidth + sRatio * chartWidth;
      const bw = Math.max(8, (eRatio - sRatio) * chartWidth);

      // Planned gray bar
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(bx, y + 6, bw, 7);

      // Actual bar
      const pct = a.qtyMarket > 0 ? Math.min(1, a.qtyRealized / a.qtyMarket) : 0;
      const st = getArticleStatus(a);
      ctx.fillStyle = statusColors[st] || '#2563eb';
      ctx.fillRect(bx, y + 15, Math.max(4, bw * pct), 7);

      if (a.isCritical) {
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx - 1, y + 5, bw + 2, 18);
        ctx.lineWidth = 1;
      }

      ctx.fillStyle = '#475569';
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText(`${formatMoroccanNumber(pct * 100, 0)}%`, bx + bw + 6, y + 18);
    }
  });

  // Today red line
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(todayX, 64);
  ctx.lineTo(todayX, height - 20);
  ctx.stroke();

  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `Gantt_VRD_Atalayoun_${todayISO}.png`);
    }
  }, 'image/png');
}

/**
 * Compress uploaded image file to lightweight base64 JPEG for localStorage safety
 */
export function compressImageFile(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export { formatCurrencyDH };
