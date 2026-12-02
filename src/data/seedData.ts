import {
  Article,
  Attachement,
  JournalEntry,
  LabTest,
  Lot,
  MaterialApproval,
  NonConformity,
  ProjectSettings,
  RecolementDoc,
  SiteMeeting,
  VRDProjectState,
} from '../types/vrd';
import { addDaysISO, getTodayISO } from '../lib/formatters';
import {
  autoGenerateScheduleDates,
  syncAttachementsAndArticlesWithJournal,
  syncRealizedFromValidatedAttachements,
} from '../lib/calculations';
import { createDefaultReferenceLists } from './journalDefaults';

function createFieldSnapshotDataUrl(title: string, zone: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0f2942"/>
        <stop offset="65%" stop-color="#1e4976"/>
        <stop offset="100%" stop-color="#334155"/>
      </linearGradient>
    </defs>
    <rect width="640" height="420" fill="url(#sky)"/>
    <path d="M0 265 L140 230 L290 252 L470 218 L640 248 L640 420 L0 420 Z" fill="#1e293b"/>
    <path d="M0 300 L640 280 L640 420 L0 420 Z" fill="#475569"/>
    <path d="M120 420 L250 292 L390 292 L520 420 Z" fill="#334155" stroke="${accent}" stroke-width="3"/>
    <line x1="320" y1="295" x2="320" y2="420" stroke="#f59e0b" stroke-width="3" stroke-dasharray="14 10"/>
    <rect x="24" y="24" width="592" height="68" rx="10" fill="#0f172a" fill-opacity="0.72" stroke="#ffffff" stroke-opacity="0.18"/>
    <text x="42" y="54" fill="#ffffff" font-family="sans-serif" font-size="19" font-weight="700">${title}</text>
    <text x="42" y="78" fill="#cbd5e1" font-family="monospace" font-size="13">${zone}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_LOTS: Lot[] = [
  {
    id: 'lot-1',
    code: 'LOT 1',
    nameFr: 'Travaux de Voirie',
    nameAr: 'أشغال الطرق',
    officialTotalHT: 9492200,
    color: '#0f4c81',
  },
  {
    id: 'lot-2',
    code: 'LOT 2',
    nameFr: "Travaux d'Assainissement",
    nameAr: 'أشغال التطهير السائل',
    officialTotalHT: 3310700,
    color: '#0d9488',
  },
  {
    id: 'lot-3',
    code: 'LOT 3',
    nameFr: 'Alimentation en Eau Potable',
    nameAr: 'التزويد بالماء الصالح للشرب',
    officialTotalHT: 578930,
    color: '#0284c7',
  },
  {
    id: 'lot-4',
    code: 'LOT 4',
    nameFr: 'Électrification et Éclairage Public',
    nameAr: 'الكهربة والإنارة العمومية',
    officialTotalHT: 826900,
    color: '#ea580c',
  },
  {
    id: 'lot-5',
    code: 'LOT 5',
    nameFr: 'Télécom',
    nameAr: 'شبكة الاتصالات',
    officialTotalHT: 356000,
    color: '#6366f1',
  },
  {
    id: 'lot-6',
    code: 'LOT 6',
    nameFr: 'Divers',
    nameAr: 'أشغال متنوعة',
    officialTotalHT: 1632700,
    color: '#64748b',
  },
];

interface RawSeedArticle {
  id: string;
  lotId: string;
  prixNo: string;
  designationFr: string;
  designationAr: string;
  unit: string;
  qtyMarket: number;
  puHT: number;
  officialPrintedAmount?: number;
  dependsOn?: string[];
}

const RAW_ARTICLES: RawSeedArticle[] = [
  // LOT 1 — VOIRIE (9 492 200,00)
  { id: 'art-1', lotId: 'lot-1', prixNo: '1', designationFr: 'Décapage du terrain sur une épaisseur de 20 cm y/c déracinage des arbres', designationAr: 'كشط التربة السطحية بسمك 20 سم مع اقتلاع الأشجار', unit: 'm²', qtyMarket: 9800, puHT: 20 },
  { id: 'art-2-1', lotId: 'lot-1', prixNo: '2-1', designationFr: 'Terrassements en déblais sur les emprises de la voirie', designationAr: 'أشغال الحفر في حرم الطرقات', unit: 'm3', qtyMarket: 7000, puHT: 50, dependsOn: ['art-1'] },
  { id: 'art-2-2', lotId: 'lot-1', prixNo: '2-2', designationFr: 'Terrassements en remblais sur les emprises de la voirie', designationAr: 'أشغال الردم والرص في حرم الطرقات', unit: 'm3', qtyMarket: 8000, puHT: 90, dependsOn: ['art-2-1'] },
  { id: 'art-3-1', lotId: 'lot-1', prixNo: '3-1', designationFr: 'Couche de base en GNA 0/31.5', designationAr: 'طبقة الأساس من الحصى غير المعالج GNA 0/31.5', unit: 'm3', qtyMarket: 6500, puHT: 160, dependsOn: ['art-3-4'] },
  { id: 'art-3-2', lotId: 'lot-1', prixNo: '3-2', designationFr: "Couche d'imprégnation", designationAr: 'طبقة التشريب بالرابط الهيدروكربوني', unit: 'm²', qtyMarket: 14000, puHT: 13, dependsOn: ['art-3-1'] },
  { id: 'art-3-3', lotId: 'lot-1', prixNo: '3-3', designationFr: 'Bicouche y/c liant', designationAr: 'تكسية ثنائية الطبقة مع الرابط', unit: 'm²', qtyMarket: 300, puHT: 60, dependsOn: ['art-3-2'] },
  { id: 'art-3-4', lotId: 'lot-1', prixNo: '3-4', designationFr: 'Couche de base en GNF1 0/40', designationAr: 'طبقة الأساس السفلي من الحصى GNF1 0/40', unit: 'm3', qtyMarket: 4600, puHT: 160, dependsOn: ['art-2-2'] },
  { id: 'art-3-5', lotId: 'lot-1', prixNo: '3-5', designationFr: 'Revêtement en pavé autobloquant de 6cm', designationAr: 'تبليط بالبلاط المتشابك بسمك 6 سم', unit: 'm²', qtyMarket: 10000, puHT: 160, dependsOn: ['art-4-1', 'art-4-3'] },
  { id: 'art-3-6', lotId: 'lot-1', prixNo: '3-6', designationFr: 'Revêtement en pierre Gourougou sur sol, mur et façade', designationAr: 'تكسية بحجر غوروغو للأرضيات والجدران والواجهات', unit: 'm²', qtyMarket: 2000, puHT: 500 },
  { id: 'art-3-7', lotId: 'lot-1', prixNo: '3-7', designationFr: "Couche de roulement en enrobé (0/10) de 6cm d'épaisseur", designationAr: 'طبقة السير من الخرسانة الإسفلتية (0/10) بسمك 6 سم', unit: 'm²', qtyMarket: 15000, puHT: 130, dependsOn: ['art-3-2'] },
  { id: 'art-4-1', lotId: 'lot-1', prixNo: '4-1', designationFr: 'Fourniture, transport et pose des bordures T4', designationAr: 'توريد ونقل ووضع حواف الأرصفة من نوع T4', unit: 'ml', qtyMarket: 2400, puHT: 110, dependsOn: ['art-3-4'] },
  { id: 'art-4-2', lotId: 'lot-1', prixNo: '4-2', designationFr: 'Fourniture, transport et pose des bordures CC1', designationAr: 'توريد ونقل ووضع حواف مجاري المياه CC1', unit: 'ml', qtyMarket: 2400, puHT: 120, dependsOn: ['art-3-4'] },
  { id: 'art-4-3', lotId: 'lot-1', prixNo: '4-3', designationFr: 'Fourniture, transport et pose des bordures P1', designationAr: 'توريد ونقل ووضع حواف الممرات P1', unit: 'ml', qtyMarket: 8400, puHT: 80, dependsOn: ['art-3-4'] },
  { id: 'art-5', lotId: 'lot-1', prixNo: '5', designationFr: 'Béton de propreté B10', designationAr: 'خرسانة النظافة B10', unit: 'm3', qtyMarket: 24, puHT: 750 },
  { id: 'art-6', lotId: 'lot-1', prixNo: '6', designationFr: 'Gros béton', designationAr: 'خرسانة كبيرة الحجم (Gros béton)', unit: 'm3', qtyMarket: 18, puHT: 900 },
  { id: 'art-7-1', lotId: 'lot-1', prixNo: '7-1', designationFr: 'Fourniture et mise en œuvre du béton B35 XM2', designationAr: 'توريد وصب الخرسانة B35 XM2 المقاومة للوسط البحري', unit: 'm3', qtyMarket: 100, puHT: 1400 },
  { id: 'art-7-2', lotId: 'lot-1', prixNo: '7-2', designationFr: 'Fourniture et mise en œuvre du béton B25', designationAr: 'توريد وصب الخرسانة B25', unit: 'm3', qtyMarket: 60, puHT: 1300 },
  { id: 'art-7-3', lotId: 'lot-1', prixNo: '7-3', designationFr: 'Aciers Fe500 pour béton armé', designationAr: 'فولاذ التسليح Fe500 للخرسانة المسلحة', unit: 'kg', qtyMarket: 16000, puHT: 14 },

  // LOT 2 — ASSAINISSEMENT (3 310 700,00)
  { id: 'art-8', lotId: 'lot-2', prixNo: '8', designationFr: 'Terrassements en déblais en tranchée', designationAr: 'أشغال الحفر في الخنادق لشبكة التطهير', unit: 'm3', qtyMarket: 4300, puHT: 80, dependsOn: ['art-1'] },
  { id: 'art-9-1', lotId: 'lot-2', prixNo: '9-1', designationFr: 'Canalisation PVC/PEHD DN300 y/c remblais et lit de pose', designationAr: 'قنوات PVC/PEHD قطر 300 مم مع فرشة الرمل والردم', unit: 'ml', qtyMarket: 2600, puHT: 350, dependsOn: ['art-8'] },
  { id: 'art-9-2', lotId: 'lot-2', prixNo: '9-2', designationFr: 'Canalisation DN400', designationAr: 'قنوات التطهير قطر 400 مم', unit: 'ml', qtyMarket: 2200, puHT: 450, dependsOn: ['art-8'] },
  { id: 'art-9-3', lotId: 'lot-2', prixNo: '9-3', designationFr: 'Canalisation DN500', designationAr: 'قنوات التطهير قطر 500 مم', unit: 'ml', qtyMarket: 100, puHT: 450, dependsOn: ['art-8'] },
  { id: 'art-9-4', lotId: 'lot-2', prixNo: '9-4', designationFr: 'Canalisation DN600', designationAr: 'قنوات التطهير قطر 600 مم', unit: 'ml', qtyMarket: 100, puHT: 450, dependsOn: ['art-8'] },
  { id: 'art-10-1', lotId: 'lot-2', prixNo: '10-1', designationFr: 'Regards de visite (ou à grille) profondeur ≤ 2m', designationAr: 'غرف التفتيش (أو بالشبكة) بعمق ≤ 2 م', unit: 'U', qtyMarket: 30, puHT: 2500, dependsOn: ['art-9-1'] },
  { id: 'art-10-2', lotId: 'lot-2', prixNo: '10-2', designationFr: 'Regards de visite profondeur 2m < Pr ≤ 4m', designationAr: 'غرف التفتيش بعمق بين 2 م و 4 م', unit: 'U', qtyMarket: 10, puHT: 4000, dependsOn: ['art-9-2'] },
  { id: 'art-10-3', lotId: 'lot-2', prixNo: '10-3', designationFr: 'Regards de visite profondeur > 4m', designationAr: 'غرف التفتيش بعمق يفوق 4 م', unit: 'U', qtyMarket: 2, puHT: 8000, dependsOn: ['art-9-2'] },
  { id: 'art-11', lotId: 'lot-2', prixNo: '11', designationFr: 'Échelles (4 m) pour regards de visite', designationAr: 'سلالم (4 م) لغرف التفتيش', unit: 'U', qtyMarket: 4, puHT: 2000 },
  { id: 'art-12', lotId: 'lot-2', prixNo: '12', designationFr: "Bouches d'égout à grille ou à avaloir sur conduite", designationAr: 'فتحات تصريف مياه الأمطار بالشبكة أو الجانبية', unit: 'U', qtyMarket: 60, puHT: 2000 },
  { id: 'art-13-1', lotId: 'lot-2', prixNo: '13-1', designationFr: 'Regard de branchement EP type simple (70x70)', designationAr: 'غرفة ربط مياه الأمطار بسيطة (70×70)', unit: 'U', qtyMarket: 20, puHT: 2000 },
  { id: 'art-13-2', lotId: 'lot-2', prixNo: '13-2', designationFr: 'Regard de branchement EU type simple (70x70)', designationAr: 'غرفة ربط المياه العادمة بسيطة (70×70)', unit: 'U', qtyMarket: 20, puHT: 2000 },
  { id: 'art-14', lotId: 'lot-2', prixNo: '14', designationFr: 'Regard borgne ou Clips', designationAr: 'غرفة صماء أو وصلات Clips', unit: 'U', qtyMarket: 10, puHT: 2000 },
  { id: 'art-15', lotId: 'lot-2', prixNo: '15', designationFr: "Appareil siphoïde pour bouche d'égout", designationAr: 'جهاز سيفون مانع للروائح لفتحات التصريف', unit: 'U', qtyMarket: 60, puHT: 1700 },
  { id: 'art-16', lotId: 'lot-2', prixNo: '16', designationFr: 'Mise à niveau et réhabilitation des ouvrages des réseaux existants', designationAr: 'تسوية وتأهيل منشآت الشبكات القائمة', unit: 'U', qtyMarket: 5, puHT: 900 },
  { id: 'art-17-1', lotId: 'lot-2', prixNo: '17-1', designationFr: 'Cadre et tampons classe D400 pour regard de visite', designationAr: 'إطار وأغطية من فئة D400 لغرف التفتيش', unit: 'U', qtyMarket: 30, puHT: 1700 },
  { id: 'art-17-2', lotId: 'lot-2', prixNo: '17-2', designationFr: 'Cadre et grille classe D400 pour regard à grille (40x80)', designationAr: 'إطار وشبكة تصريف فئة D400 (40×80)', unit: 'U', qtyMarket: 60, puHT: 2100 },
  { id: 'art-17-3', lotId: 'lot-2', prixNo: '17-3', designationFr: "Cadre et tampons classe D250 pour bouche d'égout avec bouche rapportée", designationAr: 'إطار وأغطية فئة D250 لفتحات تصريف مياه الأمطار', unit: 'U', qtyMarket: 12, puHT: 1600 },
  { id: 'art-18', lotId: 'lot-2', prixNo: '18', designationFr: 'Station de relevage y/c tour à charbon actif (10 m3/h, HMT 22 m)', designationAr: 'محطة الضخ والرفع مع برج الكربون النشط (10 م³/س، علو 22 م)', unit: 'U', qtyMarket: 3, puHT: 75000 },
  { id: 'art-19', lotId: 'lot-2', prixNo: '19', designationFr: "Essai d'étanchéité et écoulement du réseau EU/EP (PVC, fonte, PEHD)", designationAr: 'اختبار الكتامة والجريان لشبكة التطهير', unit: 'ml', qtyMarket: 4500, puHT: 20, dependsOn: ['art-9-1', 'art-9-2'] },

  // LOT 3 — AEP (578 930,00 official vs 556 930,00 calculated)
  { id: 'art-20-1', lotId: 'lot-3', prixNo: '20-1', designationFr: 'Conduite PVC PN16 DN160 y/c terrassements, lit de pose, grillage avertisseur, pièces spéciales', designationAr: 'أنابيب الماء PVC PN16 قطر 160 مم مع الحفر والفرشة وشريط التحذير', unit: 'ml', qtyMarket: 1000, puHT: 200 },
  { id: 'art-20-2', lotId: 'lot-3', prixNo: '20-2', designationFr: 'Conduite PVC PN16 DN90', designationAr: 'أنابيب الماء PVC PN16 قطر 90 مم', unit: 'ml', qtyMarket: 200, puHT: 130 },
  { id: 'art-21-1', lotId: 'lot-3', prixNo: '21-1', designationFr: 'Regard pour piquage', designationAr: 'غرفة الربط بالشبكة الرئيسية', unit: 'U', qtyMarket: 1, puHT: 600 },
  { id: 'art-21-2', lotId: 'lot-3', prixNo: '21-2', designationFr: 'Regard pour vannes de sectionnement', designationAr: 'غرفة صمامات القطع والعزل', unit: 'U', qtyMarket: 4, puHT: 1300 },
  { id: 'art-21-3', lotId: 'lot-3', prixNo: '21-3', designationFr: "Regard pour poteaux d'incendie", designationAr: 'غرفة فوهات الحريق', unit: 'U', qtyMarket: 1, puHT: 1000 },
  { id: 'art-21-4', lotId: 'lot-3', prixNo: '21-4', designationFr: 'Regard pour ventouse', designationAr: 'غرفة صمام تفريغ الهواء', unit: 'U', qtyMarket: 1, puHT: 1000 },
  { id: 'art-21-5', lotId: 'lot-3', prixNo: '21-5', designationFr: 'Regard pour vidange', designationAr: 'غرفة تفريغ الشبكة', unit: 'U', qtyMarket: 1, puHT: 1200 },
  { id: 'art-22', lotId: 'lot-3', prixNo: '22', designationFr: "Poteau d'incendie sous regard y/c compteur, stabilisateur et raccords", designationAr: 'فوهة الحريق تحت الغرفة مع العداد ومثبت الضغط والوصلات', unit: 'U', qtyMarket: 1, puHT: 20000 },
  { id: 'art-23-1', lotId: 'lot-3', prixNo: '23-1', designationFr: 'Équipement pour vidange', designationAr: 'تجهيزات التفريغ الكاملة', unit: 'U', qtyMarket: 2, puHT: 20000 },
  { id: 'art-23-2', lotId: 'lot-3', prixNo: '23-2', designationFr: 'Équipement pour ventouse', designationAr: 'تجهيزات صمامات الهواء الكاملة', unit: 'U', qtyMarket: 6, puHT: 22500 },
  { id: 'art-24-1-1', lotId: 'lot-3', prixNo: '24-1-1', designationFr: 'Té à 3 brides DN150/DN150', designationAr: 'وصلة T ثلاثية الشفاه DN150/DN150', unit: 'U', qtyMarket: 4, puHT: 1800 },
  { id: 'art-24-1-2', lotId: 'lot-3', prixNo: '24-1-2', designationFr: 'Té à 3 brides DN150/DN80', designationAr: 'وصلة T ثلاثية الشفاه DN150/DN80', unit: 'U', qtyMarket: 2, puHT: 1400 },
  { id: 'art-24-2-1', lotId: 'lot-3', prixNo: '24-2-1', designationFr: 'Vanne de sectionnement DN80', designationAr: 'صمام قطع وعزل قطر 80 مم', unit: 'U', qtyMarket: 4, puHT: 1200 },
  { id: 'art-24-2-2', lotId: 'lot-3', prixNo: '24-2-2', designationFr: 'Vanne de sectionnement DN150', designationAr: 'صمام قطع وعزل قطر 150 مم', unit: 'U', qtyMarket: 4, puHT: 1700 },
  { id: 'art-24-3-1', lotId: 'lot-3', prixNo: '24-3-1', designationFr: 'Joint de démontage DN80', designationAr: 'وصلة تفكيك قطر 80 مم', unit: 'U', qtyMarket: 4, puHT: 1500 },
  { id: 'art-24-3-2', lotId: 'lot-3', prixNo: '24-3-2', designationFr: 'Joint de démontage DN150', designationAr: 'وصلة تفكيك قطر 150 مم', unit: 'U', qtyMarket: 4, puHT: 2200 },
  { id: 'art-24-4-1', lotId: 'lot-3', prixNo: '24-4-1', designationFr: 'Manchette de traversée DN80', designationAr: 'جلبة عبور الجدران قطر 80 مم', unit: 'U', qtyMarket: 10, puHT: 800 },
  { id: 'art-24-4-2', lotId: 'lot-3', prixNo: '24-4-2', designationFr: 'Manchette de traversée DN150', designationAr: 'جلبة عبور الجدران قطر 150 مم', unit: 'U', qtyMarket: 10, puHT: 500, officialPrintedAmount: 18000 },
  { id: 'art-24-5-1', lotId: 'lot-3', prixNo: '24-5-1', designationFr: 'Raccord bride major DN160/DN150', designationAr: 'وصلة شفة كبرى DN160/DN150', unit: 'U', qtyMarket: 24, puHT: 800 },
  { id: 'art-24-5-2', lotId: 'lot-3', prixNo: '24-5-2', designationFr: 'Raccord bride major DN90/DN80', designationAr: 'وصلة شفة كبرى DN90/DN80', unit: 'U', qtyMarket: 24, puHT: 500 },
  { id: 'art-24-6', lotId: 'lot-3', prixNo: '24-6', designationFr: 'Stabilisateur de pression S3D DN150', designationAr: 'مثبت الضغط S3D قطر 150 مم', unit: 'U', qtyMarket: 2, puHT: 3800 },
  { id: 'art-24-7-1', lotId: 'lot-3', prixNo: '24-7-1', designationFr: 'Joints Gibault DN200', designationAr: 'وصلة جيبو Gibault قطر 200 مم', unit: 'U', qtyMarket: 1, puHT: 1000, officialPrintedAmount: 10000 },
  { id: 'art-24-7-2', lotId: 'lot-3', prixNo: '24-7-2', designationFr: 'Joints Gibault DN160', designationAr: 'وصلة جيبو Gibault قطر 160 مم', unit: 'U', qtyMarket: 1, puHT: 850 },
  { id: 'art-24-7-3', lotId: 'lot-3', prixNo: '24-7-3', designationFr: 'Joints Gibault DN110', designationAr: 'وصلة جيبو Gibault قطر 110 مم', unit: 'U', qtyMarket: 1, puHT: 550 },
  { id: 'art-24-7-4', lotId: 'lot-3', prixNo: '24-7-4', designationFr: 'Joints Gibault DN90', designationAr: 'وصلة جيبو Gibault قطر 90 مم', unit: 'U', qtyMarket: 1, puHT: 330 },
  { id: 'art-25', lotId: 'lot-3', prixNo: '25', designationFr: 'Tiges cadmiées (fourniture et pose)', designationAr: 'قضبان ملولبة مجلفنة (توريد وتركيب)', unit: 'U', qtyMarket: 100, puHT: 150 },
  { id: 'art-26', lotId: 'lot-3', prixNo: '26', designationFr: 'Boulons cadmiés (fourniture et pose)', designationAr: 'براغي وصواميل مجلفنة (توريد وتركيب)', unit: 'U', qtyMarket: 200, puHT: 40 },
  { id: 'art-27', lotId: 'lot-3', prixNo: '27', designationFr: 'Lavage, désinfection et rinçage des conduites', designationAr: 'غسل وتعقيم وتشطيف القنوات', unit: 'ml', qtyMarket: 1200, puHT: 15, dependsOn: ['art-20-1', 'art-20-2'] },

  // LOT 4 — ÉLECTRIFICATION ET ÉCLAIRAGE PUBLIC (826 900,00)
  { id: 'art-28', lotId: 'lot-4', prixNo: '28', designationFr: 'Boîte de jonction câble PR USP 18/30 kV y/c ouverture/fermeture de tranchée', designationAr: 'علبة وصل كابل الجهد المتوسط 18/30 kV مع فتح وردم الخندق', unit: 'U', qtyMarket: 16, puHT: 2800 },
  { id: 'art-29', lotId: 'lot-4', prixNo: '29', designationFr: "Boîte d'extrémité synthétique type intérieur", designationAr: 'علبة نهاية كابل اصطناعية من النوع الداخلي', unit: 'U', qtyMarket: 16, puHT: 1800 },
  { id: 'art-30-1', lotId: 'lot-4', prixNo: '30-1', designationFr: 'Fourniture câble PR USP 18/30 kV alu unipolaire 1x150 mm² (S26)', designationAr: 'توريد كابل ألومنيوم أحادي القطب 18/30 kV مقطع 1×150 مم²', unit: 'ml', qtyMarket: 2700, puHT: 114 },
  { id: 'art-30-2', lotId: 'lot-4', prixNo: '30-2', designationFr: 'Mise en œuvre du câble y/c ouverture/fermeture de tranchée', designationAr: 'مد وتمرير الكابل مع فتح وردم الخندق', unit: 'ml', qtyMarket: 2700, puHT: 25, dependsOn: ['art-30-1'] },
  { id: 'art-31', lotId: 'lot-4', prixNo: '31', designationFr: 'Rabattement canalisation enterrée 1ère ou 2ème catégorie', designationAr: 'خفض مستوى قناة مدفونة من الفئة الأولى أو الثانية', unit: 'ml', qtyMarket: 100, puHT: 200 },
  { id: 'art-32', lotId: 'lot-4', prixNo: '32', designationFr: 'Tube annelé double paroi souple 450N Ø110 (tranchée normale)', designationAr: 'أنبوب مموج مزدوج الجدار مرن 450N قطر 110 مم (خندق عادي)', unit: 'ml', qtyMarket: 4000, puHT: 35 },
  { id: 'art-33', lotId: 'lot-4', prixNo: '33', designationFr: 'Tube annelé double paroi rigide 750N Ø110 (traversée)', designationAr: 'أنبوب مموج مزدوج الجدار صلب 750N قطر 110 مم (عبور الطرق)', unit: 'ml', qtyMarket: 400, puHT: 60 },
  { id: 'art-34', lotId: 'lot-4', prixNo: '34', designationFr: 'Massif pour candélabre', designationAr: 'قاعدة خرسانية لأعمدة الإنارة العمومية', unit: 'U', qtyMarket: 160, puHT: 1100 },
  { id: 'art-35', lotId: 'lot-4', prixNo: '35', designationFr: 'Regard de tirage', designationAr: 'غرفة سحب الكوابل الكهربائية', unit: 'U', qtyMarket: 40, puHT: 450 },

  // LOT 5 — TÉLÉCOM (356 000,00)
  { id: 'art-36-1', lotId: 'lot-5', prixNo: '36-1', designationFr: 'Canalisation type CPS4', designationAr: 'قنوات الاتصالات من نوع CPS4', unit: 'ml', qtyMarket: 1600, puHT: 80 },
  { id: 'art-36-2', lotId: 'lot-5', prixNo: '36-2', designationFr: 'Canalisation type CPS6', designationAr: 'قنوات الاتصالات من نوع CPS6', unit: 'ml', qtyMarket: 700, puHT: 150 },
  { id: 'art-37', lotId: 'lot-5', prixNo: '37', designationFr: 'Enrobage traversée en béton type CPS4C', designationAr: 'تغليف خرساني لعبور الطريق نوع CPS4C', unit: 'ml', qtyMarket: 40, puHT: 120 },
  { id: 'art-38', lotId: 'lot-5', prixNo: '38', designationFr: 'Enrobage traversée en béton type CPS6C', designationAr: 'تغليف خرساني لعبور الطريق نوع CPS6C', unit: 'ml', qtyMarket: 30, puHT: 140 },
  { id: 'art-39-1', lotId: 'lot-5', prixNo: '39-1', designationFr: 'Chambre PNS2 préfabriquée', designationAr: 'غرفة اتصالات مسبقة الصنع PNS2', unit: 'U', qtyMarket: 8, puHT: 8000 },
  { id: 'art-39-2', lotId: 'lot-5', prixNo: '39-2', designationFr: 'Chambre PNS3 préfabriquée', designationAr: 'غرفة اتصالات مسبقة الصنع PNS3', unit: 'U', qtyMarket: 4, puHT: 10000 },
  { id: 'art-39-3', lotId: 'lot-5', prixNo: '39-3', designationFr: 'Regard type B', designationAr: 'غرفة تفتيش اتصالات نوع B', unit: 'U', qtyMarket: 1, puHT: 10000 },

  // LOT 6 — DIVERS (1 632 700,00)
  { id: 'art-40-1', lotId: 'lot-6', prixNo: '40-1', designationFr: 'Dépose des bordures existantes', designationAr: 'إزالة حواف الأرصفة القائمة', unit: 'ml', qtyMarket: 300, puHT: 15 },
  { id: 'art-40-2', lotId: 'lot-6', prixNo: '40-2', designationFr: 'Dépose de pavé existant', designationAr: 'إزالة البلاط القائم', unit: 'm²', qtyMarket: 1000, puHT: 15 },
  { id: 'art-41', lotId: 'lot-6', prixNo: '41', designationFr: 'Fourniture et pose de géotextile', designationAr: 'توريد وفرش نسيج الجيوتكستيل', unit: 'm²', qtyMarket: 7600, puHT: 17 },
  { id: 'art-42', lotId: 'lot-6', prixNo: '42', designationFr: 'Fourniture et pose du gabion', designationAr: 'توريد وتركيب السلال الحجرية (Gabions)', unit: 'm3', qtyMarket: 2700, puHT: 420 },
  { id: 'art-43', lotId: 'lot-6', prixNo: '43', designationFr: 'Fourniture et mise en œuvre des enrochements 0,1/200 kg', designationAr: 'توريد ووضع كتل التكسية الصخرية 0,1/200 كغ', unit: 'm3', qtyMarket: 1000, puHT: 350 },
];

export function createSeedProjectState(): VRDProjectState {
  // Position OS date ~95 days before today so 3 full months of progress are immediately visible and alive
  const today = getTodayISO();
  const osDate = addDaysISO(today, -95);

  const settings: ProjectSettings = {
    officeName: 'Elite Études',
    betSuiviName: 'ELITE ENGINEERING',
    projectName:
      "Travaux d'achèvement et d'aménagement des réseaux VRD de la Cité d'Atalayoun – Province de Nador",
    marcheNo: 'Marché N°12/MM/26',
    aoRef: 'AO ouvert 08/AO/MM/26',
    maitreOuvrage: 'MARCHICA MED S.A',
    entreprise: 'TAFILALET TRAVAUX S.A.R.L.',
    subcontractors: [
      'TAFILALET TRAVAUX S.A.R.L.',
      'Sous-traitant Réseaux Secs / Élec',
      'Sous-traitant Enrobés / Pavage',
      'Laboratoire / Topographe',
    ],
    users: ['MOHAMED JALI', 'Technicien BET Elite', 'Conducteur Travaux Tafilalet'],
    defaultAuthor: 'MOHAMED JALI',
    osDate,
    durationMonths: 16,
    tvaRate: 0.2,
    retenueGarantieRate: 0.1,
    retenueGarantieCapRate: 0.07,
    penaltyPerDayRate: '1/1000 du montant du marché par jour calendaire (plafonnée à 10%)',
    cautionDefinitive: '3% du montant initial du marché (à constituer sous 30 jours)',
    delaiGarantieMonths: 12,
    intervenants: {
      bet: 'ELITE ENGINEERING (Maîtrise d’œuvre / Suivi & Contrôle VRD)',
      concessionnaires: 'ONEE Branche Eau / ONEE Branche Électricité / Opérateurs Télécom',
      topographe: 'Cabinet Topographique Agréé IGT – Nador',
      laboratoire: 'Laboratoire Public d’Essais et d’Études (LPEE / Laboratoire agréé)',
    },
    defaultLang: 'fr',
    defaultTheme: 'light',
    delayThresholdPct: 10,
  };

  const baseArticles: Article[] = RAW_ARTICLES.map((r) => ({
    ...r,
    qtyRealized: 0,
    plannedStart: osDate,
    plannedEnd: addDaysISO(osDate, 60),
  }));

  const scheduledArticles = autoGenerateScheduleDates(baseArticles, osDate, 16);

  // Create 3 realistic validated monthly Attachements covering the first 3 months
  const m1Start = addDaysISO(osDate, 1);
  const m1End = addDaysISO(osDate, 30);
  const m2Start = addDaysISO(osDate, 31);
  const m2End = addDaysISO(osDate, 60);
  const m3Start = addDaysISO(osDate, 61);
  const m3End = addDaysISO(osDate, 90);

  const attachements: Attachement[] = [
    {
      id: 'att-1',
      number: 'ATT-01',
      date: addDaysISO(m1End, 2),
      periodStart: m1Start,
      periodEnd: m1End,
      status: 'valide',
      notes: 'Installation de chantier, décapage des emprises et dépose existante secteur Nord.',
      lines: [
        { id: 'l-1', articleId: 'art-1', qtyPeriod: 5200, location: 'Voies V1, V2 & Corniche Nord (PK 0+000 à 0+450)', notes: 'Décapage 20cm + dessouchage validé par topo' },
        { id: 'l-2', articleId: 'art-40-1', qtyPeriod: 300, location: 'Avenue Principale Atalayoun', notes: 'Dépose complète des bordures endommagées' },
        { id: 'l-3', articleId: 'art-40-2', qtyPeriod: 650, location: 'Esplanade Sud', notes: 'Récupération pavés réutilisables' },
        { id: 'l-4', articleId: 'art-2-1', qtyPeriod: 1850, location: 'Voie V1 & V2', notes: 'Déblais en terrain rocheux/meuble' },
      ],
    },
    {
      id: 'att-2',
      number: 'ATT-02',
      date: addDaysISO(m2End, 3),
      periodStart: m2Start,
      periodEnd: m2End,
      status: 'valide',
      notes: 'Poursuite terrassements généraux et démarrage tranchées assainissement collecteur principal.',
      lines: [
        { id: 'l-5', articleId: 'art-1', qtyPeriod: 4600, location: 'Secteur Est & Zones Villa', notes: 'Achèvement décapage (100%)' },
        { id: 'l-6', articleId: 'art-2-1', qtyPeriod: 2950, location: 'Voies V3, V4 & Giratoire', notes: 'Déblais vers mise en dépôt' },
        { id: 'l-7', articleId: 'art-2-2', qtyPeriod: 2400, location: 'Zone Basse Corniche', notes: 'Remblais compactés par couches de 25cm' },
        { id: 'l-8', articleId: 'art-8', qtyPeriod: 1950, location: 'Collecteur EU/EP Axe A', notes: 'Tranchée blindée profondeur 2.8m' },
        { id: 'l-9', articleId: 'art-9-1', qtyPeriod: 920, location: 'Antennes R1 à R4', notes: 'Pose DN300 sur lit de sable 15cm' },
        { id: 'l-10', articleId: 'art-42', qtyPeriod: 450, location: 'Talus Lagune Zone Est', notes: 'Soutènement en gabions galvanisés' },
      ],
    },
    {
      id: 'att-3',
      number: 'ATT-03',
      date: addDaysISO(m3End, 2),
      periodStart: m3Start,
      periodEnd: m3End,
      status: 'valide',
      notes: 'Pose collecteurs DN400, regards de visite, démarrage AEP DN160 et génie civil station de relevage.',
      lines: [
        { id: 'l-11', articleId: 'art-2-1', qtyPeriod: 1400, location: 'Voie V5 & Parkings', notes: 'Réglage fond de forme' },
        { id: 'l-12', articleId: 'art-2-2', qtyPeriod: 2800, location: 'Plateforme Résidentielle', notes: 'Essais plaque conformes > 50 MPa' },
        { id: 'l-13', articleId: 'art-8', qtyPeriod: 1500, location: 'Collecteur Principal Sud', notes: 'Terrassement en tranchée' },
        { id: 'l-14', articleId: 'art-9-1', qtyPeriod: 880, location: 'Antennes R5 à R8', notes: 'Remblaiement primaire sable' },
        { id: 'l-15', articleId: 'art-9-2', qtyPeriod: 1150, location: 'Collecteur Principal EP', notes: 'Pose DN400 CR8' },
        { id: 'l-16', articleId: 'art-10-1', qtyPeriod: 16, location: 'Regards R1 à R16', notes: 'Regards ≤ 2m en béton B25' },
        { id: 'l-17', articleId: 'art-10-2', qtyPeriod: 4, location: 'Regards C1 à C4', notes: 'Regards 2m < Pr ≤ 4m' },
        { id: 'l-18', articleId: 'art-20-1', qtyPeriod: 520, location: 'Boucle AEP Nord', notes: 'PVC PN16 DN160 + grillage bleu' },
        { id: 'l-19', articleId: 'art-41', qtyPeriod: 2400, location: 'Fond de forme Voie V1', notes: 'Géotextile 200 g/m² sous GNF' },
        { id: 'l-20', articleId: 'art-43', qtyPeriod: 320, location: 'Protection Berges Lagune', notes: 'Enrochements 0,1/200 kg' },
      ],
    },
  ];

  // Sync realized quantities and set actualStart dates on started articles
  const syncedArticles = syncRealizedFromValidatedAttachements(scheduledArticles, attachements).map(
    (art) => {
      if (art.qtyRealized > 0) {
        const isDone = art.qtyRealized >= art.qtyMarket;
        return {
          ...art,
          actualStart: art.plannedStart,
          actualEnd: isDone ? addDaysISO(art.plannedStart, 35) : undefined,
        };
      }
      return art;
    }
  );

  // Set one non-started past-due or slightly behind item for realistic alerts if needed,
  // e.g., art-40-2 (1000 m² planned early, 650 realized) will naturally show as 'delayed' because plannedEnd ~ M2!

  const journal: JournalEntry[] = [
    {
      id: 'j-1',
      reportNo: 'RJ-003',
      date: addDaysISO(today, -1),
      status: 'finalise',
      weather: 'ensoleille',
      temperatureC: 24,
      maitreOuvrage: 'MARCHICA MED S.A',
      betSuivi: 'ELITE ENGINEERING',
      entreprise: 'TAFILALET TRAVAUX S.A.R.L.',
      author: 'MOHAMED JALI',
      staffLines: [
        { id: 'st-1-1', category: 'Chef de chantier', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '' },
        { id: 'st-1-2', category: "Chef d'équipe", entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 2, observation: 'Équipe assainissement & AEP' },
        { id: 'st-1-3', category: 'Canalisateur', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 8, observation: 'Pose DN400 & AEP DN160' },
        { id: 'st-1-4', category: 'Coffreur', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 4, observation: 'Regards R17-R18' },
        { id: 'st-1-5', category: 'Ferrailleur', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 3, observation: '' },
        { id: 'st-1-6', category: "Conducteur d'engins", entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 4, observation: '' },
        { id: 'st-1-7', category: 'Chauffeur camion', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 4, observation: '' },
        { id: 'st-1-8', category: 'Manœuvre', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 12, observation: '' },
      ],
      equipmentLines: [
        { id: 'eq-1-1', equipment: 'Pelle sur chenilles', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 2, observation: 'CAT 320' },
        { id: 'eq-1-2', equipment: 'Niveleuse', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: 'Voie 6-5' },
        { id: 'eq-1-3', equipment: 'Compacteur à bille', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: 'BW213' },
        { id: 'eq-1-4', equipment: 'Camion benne', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 4, observation: '15T' },
      ],
      workLines: [
        { id: 'wk-1-1', articleId: 'art-9-2', location: 'Collecteur Principal EU/EP', pkStart: '0+255', pkEnd: '0+340', qty: 85, observation: 'En cours' },
        { id: 'wk-1-2', articleId: 'art-10-1', location: 'Collecteur Principal EU/EP', pkStart: 'R17', pkEnd: 'R18', qty: 2, observation: 'En cours' },
        { id: 'wk-1-3', articleId: 'art-20-1', location: 'Boucle AEP Nord', pkStart: '0+120', pkEnd: '0+165', qty: 45, observation: 'En cours' },
      ],
      controlLines: [
        { id: 'ct-1-1', nature: 'Contrôle topographique (implantation / nivellement)', location: 'Collecteur Principal EU/EP', pvRef: 'PV-TOPO-19', performedBy: 'topographe', result: 'conforme' },
        { id: 'ct-1-2', nature: 'Réception fond de fouille', location: 'Boucle AEP Nord', pvRef: 'REC-FF-14', performedBy: 'bet_elite', result: 'conforme' },
      ],
      generalObservations:
        "Présence d'un câble MT non signalé au PK 0+340 nécessitant sondage manuel.\nInstruction donnée à l'entreprise : Arrêt du terrassement mécanique au PK 0+340 jusqu'à repérage contradictoire avec ONEE Électricité.",
      visas: {
        titulaireName: 'M. Bennani',
        titulaireDate: addDaysISO(today, -1),
        moaName: 'M. Karimi',
        moaDate: addDaysISO(today, -1),
      },
      workersCount: 38,
      equipment: '2 Pelle sur chenilles, 1 Niveleuse, 1 Compacteur à bille, 4 Camion benne',
      articleIds: ['art-9-2', 'art-10-1', 'art-20-1'],
      worksSummary:
        "Pose de 85 ml de canalisation DN400 sur l'axe principal EP, coffrage et ferraillage de 2 regards de visite R17-R18, et ouverture de 45 ml de conduite AEP DN160.",
      issues: 'Présence d’un câble MT non signalé au PK 0+340 nécessitant sondage manuel.',
      instructions:
        'Arrêt du terrassement mécanique au PK 0+340 jusqu’à repérage contradictoire avec ONEE Électricité.',
      photos: [
        {
          id: 'ph-seed-1',
          dataUrl: createFieldSnapshotDataUrl(
            'Pose Collecteur EP DN400 & Tranchée AEP',
            'PK 0+340 · Axe Principal Atalayoun',
            '#0d9488'
          ),
          caption: 'Pose canalisation EP DN400 et repérage câble MT au PK 0+340',
          location: 'Collecteur Principal EU/EP',
          geo: '35.1978° N, 2.8935° W',
        },
      ],
      geoLocation: '35.1978° N, 2.8935° W (Atalayoun)',
    },
    {
      id: 'j-2',
      reportNo: 'RJ-002',
      date: addDaysISO(today, -3),
      status: 'signe',
      weather: 'vent_fort',
      temperatureC: 27,
      maitreOuvrage: 'MARCHICA MED S.A',
      betSuivi: 'ELITE ENGINEERING',
      entreprise: 'TAFILALET TRAVAUX S.A.R.L.',
      author: 'MOHAMED JALI',
      staffLines: [
        { id: 'st-2-1', category: 'Chef de chantier', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '' },
        { id: 'st-2-2', category: 'Maçon', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 6, observation: 'Montage gabions' },
        { id: 'st-2-3', category: "Conducteur d'engins", entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 4, observation: '' },
        { id: 'st-2-4', category: 'Chauffeur camion', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 5, observation: '' },
        { id: 'st-2-5', category: 'Manœuvre', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 18, observation: '' },
      ],
      equipmentLines: [
        { id: 'eq-2-1', equipment: 'Pelle sur chenilles', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 2, observation: '' },
        { id: 'eq-2-2', equipment: 'Chargeuse', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '' },
        { id: 'eq-2-3', equipment: 'Camion-citerne', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: 'Arrosage plateforme' },
        { id: 'eq-2-4', equipment: 'Compacteur à bille', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '' },
      ],
      workLines: [
        { id: 'wk-2-1', articleId: 'art-2-2', location: 'Esplanade Sud', pkStart: '0+000', pkEnd: '0+180', qty: 180, observation: 'Achevé' },
        { id: 'wk-2-2', articleId: 'art-42', location: 'Protection Berges Lagune', pkStart: '0+050', pkEnd: '0+120', qty: 45, observation: 'En cours' },
      ],
      controlLines: [
        { id: 'ct-2-1', nature: 'Proctor modifié', location: 'Esplanade Sud', pvRef: 'PV-LPEE-41', performedBy: 'laboratoire', result: 'conforme' },
      ],
      generalObservations:
        'Intempéries : Vent fort (Chergui) ralentissant le réglage fin.\nContrôle Proctor modifié réalisé par LPEE sur la couche N°4.',
      visas: {
        titulaireName: 'M. Bennani',
        titulaireDate: addDaysISO(today, -3),
        moaName: 'M. Karimi',
        moaDate: addDaysISO(today, -3),
      },
      workersCount: 34,
      equipment: '2 Pelle sur chenilles, 1 Chargeuse, 1 Camion-citerne, 1 Compacteur à bille',
      articleIds: ['art-2-2', 'art-42'],
      worksSummary:
        'Mise en œuvre de 180 m³ de remblais compactés sur plateforme Sud avec arrosage et montage de 45 m³ de cages gabions.',
      issues: 'Vent fort (Chergui) ralentissant le réglage fin.',
      instructions: 'Contrôle Proctor modifié demandé au laboratoire sur la couche N°4.',
      photos: [
        {
          id: 'ph-seed-2',
          dataUrl: createFieldSnapshotDataUrl(
            'Remblais Compactés & Gabions Plateforme Sud',
            'Couche N°4 · Contrôle Proctor OPM',
            '#f59e0b'
          ),
          caption: 'Compactage remblais couche N°4 et montage cages gabions',
          location: 'Esplanade Sud',
          geo: '35.1962° N, 2.8910° W',
        },
      ],
      geoLocation: '35.1962° N, 2.8910° W (Atalayoun)',
    },
    {
      id: 'j-3',
      reportNo: 'RJ-001',
      date: addDaysISO(today, -6),
      status: 'signe',
      weather: 'nuageux',
      temperatureC: 21,
      maitreOuvrage: 'MARCHICA MED S.A',
      betSuivi: 'ELITE ENGINEERING',
      entreprise: 'TAFILALET TRAVAUX S.A.R.L.',
      author: 'MOHAMED JALI',
      staffLines: [
        { id: 'st-3-1', category: 'Chef de chantier', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '' },
        { id: 'st-3-2', category: 'Coffreur', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 8, observation: 'Regards C3-C4' },
        { id: 'st-3-3', category: 'Ferrailleur', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 6, observation: '' },
        { id: 'st-3-4', category: "Conducteur d'engins", entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 4, observation: '' },
        { id: 'st-3-5', category: 'Manœuvre', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 22, observation: '' },
      ],
      equipmentLines: [
        { id: 'eq-3-1', equipment: 'Pelle sur chenilles', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 2, observation: '' },
        { id: 'eq-3-2', equipment: 'Rouleau mixte', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '' },
        { id: 'eq-3-3', equipment: 'Camion toupie', entreprise: 'TAFILALET TRAVAUX S.A.R.L.', count: 1, observation: '8 m³ béton B25' },
      ],
      workLines: [
        { id: 'wk-3-1', articleId: 'art-10-2', location: 'Collecteur Principal EU/EP', pkStart: 'C3', pkEnd: 'C4', qty: 2, observation: 'Achevé' },
        { id: 'wk-3-2', articleId: 'art-41', location: 'Voie V1', pkStart: '0+000', pkEnd: '0+150', qty: 600, observation: 'Achevé' },
      ],
      controlLines: [
        { id: 'ct-3-1', nature: 'Éprouvettes béton', location: 'Collecteur Principal EU/EP', pvRef: 'PV-BET-12', performedBy: 'laboratoire', result: 'conforme' },
        { id: 'ct-3-2', nature: 'Réception ferraillage', location: 'Collecteur Principal EU/EP', pvRef: 'REC-FER-08', performedBy: 'bet_elite', result: 'conforme' },
      ],
      generalObservations:
        'Coulage béton B25 conforme avec prélèvement de 6 éprouvettes pour écrasement à 7j et 28j.',
      visas: {
        titulaireName: 'M. Bennani',
        titulaireDate: addDaysISO(today, -6),
        moaName: 'M. Karimi',
        moaDate: addDaysISO(today, -6),
      },
      workersCount: 41,
      equipment: '2 Pelle sur chenilles, 1 Rouleau mixte, 1 Camion toupie',
      articleIds: ['art-10-2', 'art-41', 'art-43'],
      worksSummary:
        'Coulage béton B25 des regards profonds C3 et C4, déroulage de 600 m² de géotextile anti-contaminant sur Voie V1.',
      issues: 'RAS.',
      instructions: 'Prélever 6 éprouvettes de béton pour écrasement à 7j et 28j.',
      photos: [
        {
          id: 'ph-seed-3',
          dataUrl: createFieldSnapshotDataUrl(
            'Bétonnage Regards C3-C4 & Géotextile V1',
            'Voie V1 · Béton B25 + Éprouvettes 7j/28j',
            '#38bdf8'
          ),
          caption: 'Coulage regards profonds C3-C4 et pose géotextile Voie V1',
          location: 'Voie V1',
          geo: '35.1984° N, 2.8942° W',
        },
      ],
      geoLocation: '35.1984° N, 2.8942° W (Atalayoun)',
    },
  ];

  const labTests: LabTest[] = [
    {
      id: 'lt-1',
      type: 'compactage',
      titleFr: 'Essai de compactage à la plaque EV2 — Plateforme V1',
      titleAr: 'اختبار الرص باللوحة EV2 — الطريق V1',
      date: addDaysISO(today, -12),
      location: 'Voie V1 PK 0+100 à 0+350',
      articleId: 'art-2-2',
      measuredValue: 'EV2 = 64 MPa | K = 98,5% OPM',
      requiredStandard: 'EV2 ≥ 50 MPa | K ≥ 95% OPM (CPT Art. 14)',
      status: 'conforme',
      laboratory: 'LPEE Nador',
      attachmentName: 'PV_Compactage_V1_01.pdf',
    },
    {
      id: 'lt-2',
      type: 'granulometrie',
      titleFr: 'Analyse granulométrique & CBR — GNF1 0/40 (Carrière)',
      titleAr: 'تحليل التدرج الحبيبي و CBR — طبقة GNF1 0/40',
      date: addDaysISO(today, -8),
      location: 'Stock carrière / Lot 1',
      articleId: 'art-3-4',
      measuredValue: 'CBR = 86% | IP = Non mesurable | LA = 24',
      requiredStandard: 'CBR ≥ 80% | LA ≤ 30 (GMTR)',
      status: 'conforme',
      laboratory: 'LPEE Nador',
      attachmentName: 'Fiche_GNF1_Carriere.pdf',
    },
    {
      id: 'lt-3',
      type: 'beton',
      titleFr: 'Écrasement éprouvettes béton B25 (7 jours) — Regards C1-C4',
      titleAr: 'اختبار مقاومة الضغط للخرسانة B25 (7 أيام) — غرف التفتيش',
      date: addDaysISO(today, -5),
      location: 'Collecteur Principal Sud',
      articleId: 'art-10-2',
      measuredValue: 'fc7 = 21,4 MPa (Affaissement Cône Abrams: 8 cm)',
      requiredStandard: 'fc28 ≥ 25 MPa | Slump 7–10 cm',
      status: 'conforme',
      laboratory: 'LPEE Nador',
      attachmentName: 'PV_Beton_B25_7j.pdf',
    },
    {
      id: 'lt-4',
      type: 'etancheite',
      titleFr: "Essai d'étanchéité à l'eau — Collecteur DN300 (R1–R8)",
      titleAr: 'اختبار الكتامة بالماء — قناة التطهير DN300',
      date: addDaysISO(today, -2),
      location: 'Antennes R1 à R4 (420 ml)',
      articleId: 'art-19',
      measuredValue: 'Perte = 0,09 l/m² (< 0,15 l/m²)',
      requiredStandard: 'Perte ≤ 0,15 l/m² sur 30 min (Prix 19 CPT)',
      status: 'conforme',
      laboratory: 'BET Elite Études / Entreprise',
    },
    {
      id: 'lt-5',
      type: 'pression_aep',
      titleFr: 'Essai de pression 16 bar — Conduite PVC PN16 DN160',
      titleAr: 'اختبار الضغط 16 بار — قناة الماء الصالح للشرب DN160',
      date: addDaysISO(today, 5),
      location: 'Boucle AEP Nord (520 ml)',
      articleId: 'art-20-1',
      measuredValue: 'Planifié',
      requiredStandard: 'Pression épreuve 16 bar pendant 2h sans chute > 0,2 bar',
      status: 'planifie',
      laboratory: 'ONEE Eau / BET',
    },
    {
      id: 'lt-6',
      type: 'topographie',
      titleFr: 'Levé de récolement fil d’eau — Collecteur EP DN400',
      titleAr: 'الرفع الطبوغرافي لمنسوب قاع القناة — المجمع الرئيسي DN400',
      date: addDaysISO(today, -4),
      location: 'Regards R12 à R16',
      articleId: 'art-9-2',
      measuredValue: 'Écart pente +1,2 mm/m au regard R15',
      requiredStandard: 'Tolérance ±5 mm sur côte radier',
      status: 'non_conforme',
      laboratory: 'Topographe IGT Nador',
    },
  ];

  const materials: MaterialApproval[] = [
    {
      id: 'mat-1',
      materialNameFr: 'Tubes PVC-U Assainissement CR8 DN300 & DN400',
      materialNameAr: 'أنابيب التطهير PVC-U صنف CR8 قطر 300 و400 مم',
      supplier: 'Ferra / Plastumar Maroc',
      lotId: 'lot-2',
      submissionDate: addDaysISO(osDate, 10),
      approvalDate: addDaysISO(osDate, 16),
      status: 'approuve',
      referenceDoc: 'FT-ASS-01 / Certificat NM 05.6.082',
      notes: 'Validé par MO et BET après vérification des joints élastomères.',
    },
    {
      id: 'mat-2',
      materialNameFr: 'Conduites PVC Pression PN16 DN160 & DN90 (AEP)',
      materialNameAr: 'أنابيب الماء الصالح للشرب PVC PN16 قطر 160 و90 مم',
      supplier: 'Dimatit',
      lotId: 'lot-3',
      submissionDate: addDaysISO(osDate, 20),
      approvalDate: addDaysISO(osDate, 27),
      status: 'approuve',
      referenceDoc: 'FT-AEP-02 / Attestation ACS',
      notes: 'Conforme aux prescriptions ONEE Eau.',
    },
    {
      id: 'mat-3',
      materialNameFr: 'Géotextile non-tissé 200 g/m² + Gabions galvanisés',
      materialNameAr: 'نسيج الجيوتكستيل 200 غ/م² وسلال الحجر المجلفنة',
      supplier: 'Maccaferri / TexoMaroc',
      lotId: 'lot-6',
      submissionDate: addDaysISO(osDate, 15),
      approvalDate: addDaysISO(osDate, 21),
      status: 'approuve',
      referenceDoc: 'FT-DIV-01',
      notes: 'Agréé sans réserve.',
    },
    {
      id: 'mat-4',
      materialNameFr: 'Pavés autobloquants 6cm teinte sable / gris',
      materialNameAr: 'البلاط المتشابك بسمك 6 سم (لون رملي / رمادي)',
      supplier: 'Africaine des Bétons / Menara Préfa',
      lotId: 'lot-1',
      submissionDate: addDaysISO(today, -10),
      status: 'sous_reserve',
      referenceDoc: 'FT-VOI-04',
      notes: 'En attente de validation de la planche d’essai couleur par MARCHICA MED.',
    },
    {
      id: 'mat-5',
      materialNameFr: 'Câbles MT 18/30 kV Alu 1x150 mm² (S26) & Fourreaux',
      materialNameAr: 'كوابل الجهد المتوسط 18/30 kV وأغلفة الحماية المموجة',
      supplier: 'Nexans Maroc',
      lotId: 'lot-4',
      submissionDate: addDaysISO(today, -4),
      status: 'en_attente',
      referenceDoc: 'FT-ELEC-01',
      notes: 'Soumis pour visa ONEE Branche Électricité.',
    },
  ];

  const nonConformities: NonConformity[] = [
    {
      id: 'nc-1',
      code: 'NC-01',
      title: 'Contre-pente locale sur tronçon DN400 (R14–R15)',
      description:
        'Le levé topographique du fil d’eau montre un fléchissement de 2,5 cm au droit du joint R15 entraînant une stagnation d’eau.',
      articleId: 'art-9-2',
      location: 'Collecteur EP entre R14 et R15',
      severity: 'majeure',
      status: 'en_cours',
      responsible: 'Chef de chantier Tafilalet Travaux',
      openedDate: addDaysISO(today, -4),
      dueDate: addDaysISO(today, 3),
    },
    {
      id: 'nc-2',
      code: 'NC-02',
      title: 'Absence de grillage avertisseur sur 35 ml de tranchée AEP',
      description:
        'Lors du contrôle avant remblaiement définitif au PK 0+280, le grillage avertisseur bleu n’était pas posé à 30 cm au-dessus de la génératrice supérieure.',
      articleId: 'art-20-1',
      location: 'Boucle AEP Nord PK 0+280',
      severity: 'mineure',
      status: 'levee',
      responsible: 'Conducteur de travaux VRD',
      openedDate: addDaysISO(today, -15),
      dueDate: addDaysISO(today, -12),
      closedDate: addDaysISO(today, -11),
    },
    {
      id: 'nc-3',
      code: 'NC-03',
      title: 'Stockage non protégé des ciments & aciers près de la lagune',
      description:
        'Palettes de ciment CPJ45 et barres Fe500 exposées à l’humidité marine sans bâchage ni calage hors sol.',
      articleId: 'art-7-3',
      location: 'Base vie Est — Aire de ferraillage',
      severity: 'critique',
      status: 'ouverte',
      responsible: 'Responsable QSE Entreprise',
      openedDate: addDaysISO(today, -2),
      dueDate: addDaysISO(today, 2),
    },
  ];

  const meetings: SiteMeeting[] = [
    {
      id: 'pv-1',
      number: 'PV-07',
      date: addDaysISO(today, -7),
      title: 'Réunion hebdomadaire de chantier N°07 — Coordination Réseaux & Voirie',
      attendees: [
        'M. Karimi (MO – MARCHICA MED S.A)',
        'Technicien Suivi VRD (BET Elite Études)',
        'M. Bennani (Directeur Travaux – TAFILALET TRAVAUX)',
        'Ingénieur Topographe (Cabinet IGT)',
      ],
      agendaPoints: [
        'Point d’avancement du Lot 1 (Terrassements) et Lot 2 (Collecteurs)',
        'Validation des plans d’exécution de la station de relevage (Prix 18)',
        'Levée de la NC-01 sur le tronçon R14–R15',
        'Approvisionnement des matériaux GNF1 et pavés autobloquants',
      ],
      decisions: [
        'Reprise immédiate du calage du tronçon R14–R15 avant réception du lit de pose.',
        'Présentation de la planche d’essai pavé 6cm (Prix 3-5) prévue la semaine prochaine.',
        'Validation de l’Attachement N°03 et transmission pour paiement.',
      ],
      actions: [
        {
          id: 'act-1',
          description: 'Reprendre la pente R14–R15 et fournir nouveau levé IGT',
          responsible: 'TAFILALET TRAVAUX',
          dueDate: addDaysISO(today, 3),
          done: false,
        },
        {
          id: 'act-2',
          description: 'Transmettre dossier d’exécution électrique MT aux services ONEE',
          responsible: 'Elite Études / Entreprise',
          dueDate: addDaysISO(today, 5),
          done: true,
        },
        {
          id: 'act-3',
          description: 'Mettre en place abri couvert pour stockage aciers Fe500',
          responsible: 'TAFILALET TRAVAUX',
          dueDate: addDaysISO(today, 2),
          done: false,
        },
      ],
    },
  ];

  const recolement: RecolementDoc[] = [
    { id: 'rec-1', categoryFr: 'Plans de Récolement', categoryAr: 'مخططات التنفيذ النهائية', titleFr: 'Plans de récolement Voirie (tracé en plan, profils en long & travers)', titleAr: 'مخططات التنفيذ للطرقات (المسقط الأفقي والمقاطع الطولية والعرضية)', status: 'en_preparation', reference: 'REC-VOI-01', notes: 'Mise à jour continue selon levés topo.' },
    { id: 'rec-2', categoryFr: 'Plans de Récolement', categoryAr: 'مخططات التنفيذ النهائية', titleFr: 'Plans de récolement Assainissement EU/EP (côtes tampon & radier)', titleAr: 'مخططات التنفيذ لشبكة التطهير السائل', status: 'en_preparation', reference: 'REC-ASS-01', notes: 'Tronçons R1–R12 relevés.' },
    { id: 'rec-3', categoryFr: 'Plans de Récolement', categoryAr: 'مخططات التنفيذ النهائية', titleFr: 'Plans de récolement Réseau AEP (conduites, vannes, ventouses, PI)', titleAr: 'مخططات التنفيذ لشبكة الماء الصالح للشرب', status: 'manquant', reference: 'REC-AEP-01', notes: 'À établir après essai 16 bar.' },
    { id: 'rec-4', categoryFr: 'Plans de Récolement', categoryAr: 'مخططات التنفيذ النهائية', titleFr: 'Plans de récolement Électricité MT/BT, Éclairage Public & Télécom', titleAr: 'مخططات التنفيذ لشبكتي الكهرباء والاتصالات', status: 'manquant', reference: 'REC-SEC-01', notes: 'Conformément aux visas concessionnaires.' },
    { id: 'rec-5', categoryFr: 'PV & Essais Laboratoire', categoryAr: 'محاضر واختبارات المختبر', titleFr: 'Dossier complet des PV de compactage (Proctor, EV2) & GNF/GNA', titleAr: 'ملف محاضر اختبارات الرص والطبقات الحصوية', status: 'depose', updatedDate: addDaysISO(today, -8), reference: 'PV-LAB-01', notes: 'Lot partiel Secteur Nord déposé.' },
    { id: 'rec-6', categoryFr: 'PV & Essais Laboratoire', categoryAr: 'محاضر واختبارات المختبر', titleFr: 'PV d’essais d’étanchéité assainissement (Prix 19) & pression/désinfection AEP (Prix 27)', titleAr: 'محاضر اختبارات الكتامة والضغط والتعقيم', status: 'en_preparation', reference: 'PV-ESS-02', notes: 'Essai étanchéité R1-R8 validé.' },
    { id: 'rec-7', categoryFr: 'Fiches Techniques & Agréments', categoryAr: 'البطاقات التقنية والموافقات', titleFr: 'Classeur des fiches techniques et agréments MO validés', titleAr: 'ملف البطاقات التقنية وموافقات صاحب المشروع', status: 'valide', updatedDate: addDaysISO(today, -15), reference: 'AGR-ALL-01', notes: 'Lots 2, 3 et 6 complets; Lot 1 et 4 en cours.' },
    { id: 'rec-8', categoryFr: 'Dossier Administratif', categoryAr: 'الملف الإداري', titleFr: 'Attachements contradictoires, Décompte Définitif & PV de Réception Provisoire', titleAr: 'الكشوفات الحضورية والحساب النهائي ومحضر الاستلام المؤقت', status: 'en_preparation', reference: 'ADM-RP-01', notes: 'Attachements 01 à 03 archivés.' },
  ];

  const { attachements: syncedAttachements, articles: finalArticles } =
    syncAttachementsAndArticlesWithJournal(syncedArticles, attachements, journal);

  return {
    settings,
    lots: DEFAULT_LOTS,
    articles: finalArticles,
    attachements: syncedAttachements,
    journal,
    labTests,
    materials,
    nonConformities,
    meetings,
    recolement,
    referenceLists: createDefaultReferenceLists(),
  };
}
