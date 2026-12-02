import {
  Article,
  JournalEntry,
  ProjectSettings,
  ReferenceListItem,
  ReferenceLists,
  VRDProjectState,
  WeatherType,
} from '../types/vrd';

/**
 * Built-in clean vector emblem for Marchica Med S.A (fallback when no custom PNG is uploaded)
 */
export const DEFAULT_MOA_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48" width="120" height="48">
    <rect width="120" height="48" rx="8" fill="#0f2942"/>
    <path d="M12 32 Q26 16 40 28 T68 24 T96 29" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M12 37 Q30 24 48 34 T84 31 T108 35" fill="none" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/>
    <text x="60" y="19" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="10" font-weight="700" letter-spacing="0.8">MARCHICA MED</text>
  </svg>`
)}`;

/**
 * Built-in clean vector emblem for BET Elite Engineering (fallback when no custom logo is uploaded)
 */
export const DEFAULT_BET_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48" width="120" height="48">
    <rect width="120" height="48" rx="8" fill="#0f2942"/>
    <polygon points="14,34 24,14 34,34" fill="none" stroke="#ea580c" stroke-width="2.4" stroke-linejoin="round"/>
    <text x="74" y="22" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="9.5" font-weight="700">ELITE</text>
    <text x="74" y="34" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="7.5" font-weight="600">ENGINEERING</text>
  </svg>`
)}`;

function toRefItems(prefix: string, items: Array<[string, string]>): ReferenceListItem[] {
  return items.map(([labelFr, labelAr], idx) => ({
    id: `${prefix}-${idx + 1}`,
    labelFr,
    labelAr,
    visible: true,
    order: idx,
  }));
}

export function createDefaultReferenceLists(): ReferenceLists {
  return {
    staffCategories: toRefItems('cat', [
      ['Chef de chantier', 'رئيس الورش'],
      ['Conducteur de travaux', 'مسير الأشغال'],
      ["Chef d'équipe", 'رئيس فريق'],
      ["Conducteur d'engins", 'سائق آليات'],
      ['Chauffeur camion', 'سائق شاحنة'],
      ['Maçon', 'بناء'],
      ['Coffreur', 'نجار الخرسانة (Coffreur)'],
      ['Ferrailleur', 'حداد تسليح'],
      ['Paveur', 'مبلط'],
      ['Canalisateur', 'مركب القنوات'],
      ['Électricien', 'كهربائي'],
      ['Soudeur/Plombier', 'لحام / سباك'],
      ['Topographe (aide)', 'مساعد طبوغرافي'],
      ['Manœuvre', 'عامل يدوي'],
      ['Gardien', 'حارس'],
      ['Agent de sécurité', 'عون سلامة ووقاية'],
    ]),
    equipmentTypes: toRefItems('eng', [
      ['Pelle sur chenilles', 'حفارة مجنزرة'],
      ['Pelle sur pneus', 'حفارة بعجلات'],
      ['Mini-pelle', 'حفارة صغيرة (Mini-pelle)'],
      ['Chargeuse', 'جرافة تحميل (Chargeuse)'],
      ['Bulldozer', 'جرافة تسوية (Bulldozer)'],
      ['Niveleuse', 'آلة التسوية (Niveleuse)'],
      ['Compacteur à bille', 'مدحلة أسطوانية'],
      ['Compacteur à pneus', 'مدحلة بعجلات مطاطية'],
      ['Compacteur vibrant (plaque)', 'رصاصة اهتزازية'],
      ['Rouleau mixte', 'مدحلة مزدوجة'],
      ['Finisseur', 'آلة فرش الإسفلت (Finisseur)'],
      ['Camion benne', 'شاحنة قلابة'],
      ['Camion-citerne', 'شاحنة صهريج'],
      ['Camion toupie', 'شاحنة خلاطة خرسانة'],
      ['Pompe à béton', 'مضخة الخرسانة'],
      ['Grue/Camion-grue', 'رافعة / شاحنة رافعة'],
      ['Brise-roche (BRH)', 'مطرقة تكسير الصخور (BRH)'],
      ['Groupe électrogène', 'مولد كهربائي'],
      ['Vibreur à béton', 'رجاج الخرسانة'],
      ['Scie à sol', 'منشار أرضي'],
      ["Pompe d'épuisement", 'مضخة نزح المياه'],
      ['Cuve à eau', 'خزان ماء'],
    ]),
    locations: toRefItems('loc', [
      ['Voie 6-5', 'الطريق Voie 6-5'],
      ['Voie V1', 'الطريق V1'],
      ['Voie V2', 'الطريق V2'],
      ['Voie V3', 'الطريق V3'],
      ['Voie V4', 'الطريق V4'],
      ['Voie V5', 'الطريق V5'],
      ['Corniche Nord', 'الكورنيش الشمالي'],
      ['Collecteur Principal EU/EP', 'المجمع الرئيسي للتطهير EU/EP'],
      ['Boucle AEP Nord', 'حلقة الماء الصالح للشرب الشمالية'],
      ['Station de Relevage SR1', 'محطة الضخ SR1'],
      ['Esplanade Sud', 'الساحة الجنوبية'],
      ['Giratoire Principal', 'المدار الرئيسي'],
      ['Zone Villas Est', 'منطقة الفيلات الشرقية'],
      ['Protection Berges Lagune', 'حماية ضفاف البحيرة'],
    ]),
    controlNatures: toRefItems('ctrl', [
      ['Proctor modifié', 'اختبار بروكتور المعدل (OPM)'],
      ['Densité in situ / Plaque', 'الكثافة الميدانية / اختبار اللوحة EV2'],
      ['Granulométrie', 'تحليل التدرج الحبيبي'],
      ['CBR', 'مؤشر تحمل كاليفورنيا (CBR)'],
      ['Équivalent de sable', 'معادل الرمل (ES)'],
      ["Affaissement (cône d'Abrams)", 'اختبار الهبوط (مخروط أبرامز)'],
      ['Éprouvettes béton', 'أسطوانات مقاومة الخرسانة'],
      ["Essai d'étanchéité collecteur", 'اختبار كتامة قناة التطهير'],
      ['Essai de pression AEP', 'اختبار ضغط شبكة الماء AEP'],
      ['Désinfection', 'غسل وتعقيم الشبكة'],
      ['Contrôle topographique (implantation / nivellement)', 'مراقبة طبوغرافية (التثبيت / التسوية)'],
      ['Réception fond de fouille', 'استلام قاع الحفر'],
      ['Réception GNF/GNA', 'استلام طبقة GNF/GNA'],
      ['Réception ferraillage', 'استلام التسليح'],
      ['Réception coffrage', 'استلام القوالب (Coffrage)'],
      ['Contrôle des matériaux (agrément)', 'مراقبة واعتماد المواد'],
    ]),
  };
}

export const WEATHER_OPTIONS: Array<{ value: WeatherType; iconKey: string }> = [
  { value: 'ensoleille', iconKey: 'sun' },
  { value: 'partiellement_nuageux', iconKey: 'cloud-sun' },
  { value: 'nuageux', iconKey: 'cloud' },
  { value: 'pluie_legere', iconKey: 'cloud-drizzle' },
  { value: 'pluie_forte', iconKey: 'cloud-rain' },
  { value: 'vent_fort', iconKey: 'wind' },
  { value: 'brouillard', iconKey: 'cloud-fog' },
];

export const WORK_OBSERVATION_CHIPS: Array<{ id: string; fr: string; ar: string }> = [
  { id: 'en_cours', fr: 'En cours', ar: 'جاري التنفيذ' },
  { id: 'acheve', fr: 'Achevé', ar: 'منتهي' },
  { id: 'reprise', fr: 'Reprise nécessaire', ar: 'يستوجب إعادة التنفيذ' },
  { id: 'arret_meteo', fr: 'Arrêt météo', ar: 'توقف بسبب الطقس' },
];

export const GENERAL_OBS_CHIPS: Array<{ id: string; fr: string; ar: string }> = [
  { id: 'retard_mat', fr: 'Retard livraison matériaux', ar: 'تأخر توريد المواد' },
  { id: 'panne_engin', fr: 'Panne engin', ar: 'عطل آلية' },
  { id: 'intemperies', fr: 'Intempéries', ar: 'تقلبات جوية' },
  { id: 'interference', fr: 'Interférence réseaux existants', ar: 'تداخل مع شبكات قائمة' },
  { id: 'autorisation', fr: "Manque d'autorisation", ar: 'نقص في الترخيص' },
  { id: 'instruction', fr: "Instruction donnée à l'entreprise", ar: 'تعليمة موجهة للمقاولة' },
];

export function normalizeWeather(w?: string): WeatherType {
  if (!w) return 'ensoleille';
  if (w === 'pluvieux') return 'pluie_legere';
  const valid: WeatherType[] = [
    'ensoleille',
    'partiellement_nuageux',
    'nuageux',
    'pluie_legere',
    'pluie_forte',
    'vent_fort',
    'brouillard',
  ];
  return valid.includes(w as WeatherType) ? (w as WeatherType) : 'ensoleille';
}

export function formatJournalReportNumber(indexOneBased: number): string {
  return `RJ-${String(Math.max(1, indexOneBased)).padStart(3, '0')}`;
}

/**
 * Derive legacy-compatible summary strings and counts from a structured JournalEntry
 */
export function buildJournalCompatFields(
  entry: Partial<JournalEntry>,
  articleMap: Map<string, Article>
): Pick<JournalEntry, 'workersCount' | 'equipment' | 'articleIds' | 'worksSummary'> {
  const staffLines = entry.staffLines || [];
  const equipmentLines = entry.equipmentLines || [];
  const workLines = entry.workLines || [];

  const workersCount =
    staffLines.length > 0
      ? staffLines.reduce((sum, s) => sum + (Number(s.count) || 0), 0)
      : Number(entry.workersCount) || 0;

  const equipment =
    equipmentLines.length > 0
      ? equipmentLines
          .filter((e) => (e.equipment || '').trim() && (Number(e.count) || 0) > 0)
          .map((e) => `${e.count} ${e.equipment}`)
          .join(', ')
      : entry.equipment || '';

  const articleIds =
    workLines.length > 0
      ? Array.from(new Set(workLines.map((w) => w.articleId).filter(Boolean)))
      : entry.articleIds || [];

  let worksSummary = entry.worksSummary || '';
  if (workLines.length > 0) {
    worksSummary = workLines
      .filter((w) => w.articleId)
      .map((w) => {
        const art = articleMap.get(w.articleId);
        const prixLabel = art ? `Prix ${art.prixNo}` : w.articleId;
        const unit = art?.unit || '';
        const loc = [w.location, w.pkStart && w.pkEnd ? `${w.pkStart}→${w.pkEnd}` : w.pkStart || w.pkEnd]
          .filter(Boolean)
          .join(' ');
        return `${prixLabel}: ${w.qty} ${unit}${loc ? ` (${loc})` : ''}${w.observation ? ` — ${w.observation}` : ''}`;
      })
      .join(' ; ');
  }

  return {
    workersCount,
    equipment,
    articleIds,
    worksSummary,
  };
}

/**
 * Safely migrate any legacy JournalEntry (from localStorage or imported JSON) into the full structured model
 */
export function migrateJournalEntry(
  raw: Partial<JournalEntry>,
  index: number,
  settings: ProjectSettings
): JournalEntry {
  const entrepriseDefault = raw.entreprise || settings.entreprise || 'TAFILALET TRAVAUX S.A.R.L';
  const staffLines = Array.isArray(raw.staffLines)
    ? raw.staffLines
    : [
        {
          id: `st-mig-${index}-1`,
          category: 'Chef de chantier',
          entreprise: entrepriseDefault,
          count: 1,
          observation: '',
        },
        {
          id: `st-mig-${index}-2`,
          category: 'Manœuvre',
          entreprise: entrepriseDefault,
          count: Math.max(0, (Number(raw.workersCount) || 1) - 1),
          observation: raw.worksSummary ? 'Migré depuis fiche simplifiée' : '',
        },
      ];

  const equipmentLines = Array.isArray(raw.equipmentLines)
    ? raw.equipmentLines
    : raw.equipment
      ? [
          {
            id: `eq-mig-${index}-1`,
            equipment: raw.equipment,
            entreprise: entrepriseDefault,
            count: 1,
            observation: '',
          },
        ]
      : [];

  const workLines = Array.isArray(raw.workLines)
    ? raw.workLines
    : (raw.articleIds || []).map((artId, wIdx) => ({
        id: `wk-mig-${index}-${wIdx}`,
        articleId: artId,
        location: raw.geoLocation || 'Voie V1',
        qty: 0,
        observation: raw.worksSummary || '',
      }));

  const controlLines = Array.isArray(raw.controlLines) ? raw.controlLines : [];

  const generalObservations =
    raw.generalObservations ??
    [raw.issues && raw.issues !== 'RAS.' ? `Aléas: ${raw.issues}` : '', raw.instructions ? `Instructions: ${raw.instructions}` : '']
      .filter(Boolean)
      .join('\n');

  return {
    id: raw.id || `j-${Date.now()}-${index}`,
    reportNo: raw.reportNo || formatJournalReportNumber(index + 1),
    date: raw.date || new Date().toISOString().slice(0, 10),
    status: raw.status || 'finalise',
    weather: normalizeWeather(raw.weather),
    temperatureC: raw.temperatureC,
    maitreOuvrage: raw.maitreOuvrage || settings.maitreOuvrage || 'MARCHICA MED S.A',
    betSuivi: raw.betSuivi || settings.betSuiviName || 'ELITE ENGINEERING',
    entreprise: entrepriseDefault,
    author: raw.author || settings.defaultAuthor || 'MOHAMED JALI',
    staffLines,
    equipmentLines,
    workLines,
    controlLines,
    generalObservations,
    visas: raw.visas || {
      titulaireName: '',
      titulaireDate: raw.date || '',
      moaName: '',
      moaDate: '',
    },
    workersCount: Number(raw.workersCount) || 0,
    equipment: raw.equipment || '',
    articleIds: Array.isArray(raw.articleIds) ? raw.articleIds : [],
    worksSummary: raw.worksSummary || '',
    issues: raw.issues || '',
    instructions: raw.instructions || '',
    photos: Array.isArray(raw.photos) ? raw.photos : [],
    geoLocation: raw.geoLocation,
    updatedAt: raw.updatedAt,
  };
}

/**
 * Default extended settings & referenceLists migration helper
 */
export function migrateProjectState(raw: VRDProjectState): VRDProjectState {
  const settings: ProjectSettings = {
    ...raw.settings,
    delayThresholdPct: raw.settings.delayThresholdPct ?? 10,
    betSuiviName: raw.settings.betSuiviName || 'ELITE ENGINEERING',
    subcontractors:
      raw.settings.subcontractors && raw.settings.subcontractors.length > 0
        ? raw.settings.subcontractors
        : [
            raw.settings.entreprise || 'TAFILALET TRAVAUX S.A.R.L',
            'Sous-traitant Réseaux Secs / Élec',
            'Sous-traitant Enrobés / Pavage',
            'Laboratoire / Topographe',
          ],
    users:
      raw.settings.users && raw.settings.users.length > 0
        ? raw.settings.users
        : ['MOHAMED JALI', 'Technicien BET Elite', 'Conducteur Travaux Tafilalet'],
    defaultAuthor: raw.settings.defaultAuthor || 'MOHAMED JALI',
  };

  const defaults = createDefaultReferenceLists();
  const referenceLists: ReferenceLists = {
    staffCategories: raw.referenceLists?.staffCategories?.length
      ? raw.referenceLists.staffCategories
      : defaults.staffCategories,
    equipmentTypes: raw.referenceLists?.equipmentTypes?.length
      ? raw.referenceLists.equipmentTypes
      : defaults.equipmentTypes,
    locations: raw.referenceLists?.locations?.length
      ? raw.referenceLists.locations
      : defaults.locations,
    controlNatures: raw.referenceLists?.controlNatures?.length
      ? raw.referenceLists.controlNatures
      : defaults.controlNatures,
  };

  const sortedOldFirst = [...(raw.journal || [])].sort((a, b) => a.date.localeCompare(b.date));
  const migratedAsc = sortedOldFirst.map((j, idx) => migrateJournalEntry(j, idx, settings));
  const journal = migratedAsc.sort((a, b) => b.date.localeCompare(a.date));

  return {
    ...raw,
    settings,
    referenceLists,
    journal,
  };
}
