export type Language = 'fr' | 'ar';
export type Theme = 'light' | 'dark';

export type NavTab =
  | 'dashboard'
  | 'gantt'
  | 'bordereau'
  | 'attachements'
  | 'journal'
  | 'essais'
  | 'nc'
  | 'reunions'
  | 'recolement'
  | 'rapports'
  | 'marche'
  | 'settings';

export type BordereauStatusFilter = 'all' | ArticleStatus | 'to_start';

export interface NavigationTarget {
  type: 'lot' | 'article' | 'attachement' | 'filter';
  id: string;
  tab: NavTab;
  lotId?: string;
  statusFilter?: BordereauStatusFilter;
  attachementStatus?: AttachementStatus | 'all';
  ncFilter?: 'all' | 'open' | NCStatus;
  timestamp: number;
}

export type ArticleStatus = 'not_started' | 'in_progress' | 'completed' | 'delayed' | 'paused';

export interface Lot {
  id: string;
  code: string;
  nameFr: string;
  nameAr: string;
  officialTotalHT: number;
  color: string;
}

export interface Article {
  id: string;
  lotId: string;
  prixNo: string;
  designationFr: string;
  designationAr: string;
  unit: string;
  qtyMarket: number;
  puHT: number;
  /** Official printed amount if CPS has a typographical discrepancy (e.g., 24-4-2, 24-7-1) */
  officialPrintedAmount?: number;
  qtyRealized: number;
  plannedStart: string; // YYYY-MM-DD
  plannedEnd: string;   // YYYY-MM-DD
  actualStart?: string; // YYYY-MM-DD
  actualEnd?: string;   // YYYY-MM-DD
  dependsOn?: string[]; // Article IDs
  isCritical?: boolean;
  isPaused?: boolean;
  isNewPrice?: boolean; // Art. 31 CCAP
  avenantRef?: string;
}

export type AttachementStatus = 'brouillon' | 'soumis' | 'valide';

export interface AttachementLine {
  id: string;
  articleId: string;
  qtyPeriod: number;
  location: string; // Rue / PK / Zone
  notes: string;
}

export interface Attachement {
  id: string;
  number: string; // e.g., "ATT-01"
  date: string;   // YYYY-MM-DD
  periodStart: string;
  periodEnd: string;
  status: AttachementStatus;
  lines: AttachementLine[];
  notes?: string;
  isAutoJournalSync?: boolean;
}

export type WeatherType =
  | 'ensoleille'
  | 'partiellement_nuageux'
  | 'nuageux'
  | 'pluie_legere'
  | 'pluie_forte'
  | 'vent_fort'
  | 'brouillard'
  | 'pluvieux';

export type JournalReportStatus = 'brouillon' | 'finalise' | 'signe';

export type ControlPerformedBy = 'laboratoire' | 'topographe' | 'entreprise' | 'bet_elite' | 'moa';
export type ControlResult = 'conforme' | 'non_conforme' | 'en_attente' | 'a_refaire';

export interface JournalStaffLine {
  id: string;
  category: string;
  entreprise: string;
  count: number;
  observation: string;
}

export interface JournalEquipmentLine {
  id: string;
  equipment: string;
  entreprise: string;
  count: number;
  observation: string;
}

export interface JournalWorkLine {
  id: string;
  articleId: string;
  location: string;
  pkStart?: string;
  pkEnd?: string;
  qty: number;
  observation: string;
}

export interface JournalControlLine {
  id: string;
  nature: string;
  location: string;
  pvRef: string;
  performedBy: ControlPerformedBy;
  result: ControlResult;
  ncId?: string;
}

export interface JournalVisas {
  titulaireName: string;
  titulaireDate: string;
  titulaireSignature?: string;
  moaName: string;
  moaDate: string;
  moaSignature?: string;
}

export interface JournalPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  location?: string;
  geo?: string;
}

export interface JournalEntry {
  id: string;
  reportNo: string;
  date: string; // YYYY-MM-DD (fixed upon save)
  status: JournalReportStatus;
  weather: WeatherType;
  temperatureC?: number;
  maitreOuvrage?: string;
  betSuivi?: string;
  entreprise?: string;
  author?: string;
  staffLines: JournalStaffLine[];
  equipmentLines: JournalEquipmentLine[];
  workLines: JournalWorkLine[];
  controlLines: JournalControlLine[];
  generalObservations: string;
  visas: JournalVisas;
  // Compatibility summary fields derived from structured sections
  workersCount: number;
  equipment: string;
  articleIds: string[];
  worksSummary: string;
  issues: string;
  instructions: string;
  photos: JournalPhoto[];
  geoLocation?: string;
  updatedAt?: string;
}

export interface ReferenceListItem {
  id: string;
  labelFr: string;
  labelAr: string;
  visible: boolean;
  order: number;
}

export type ReferenceListKey =
  | 'staffCategories'
  | 'equipmentTypes'
  | 'locations'
  | 'controlNatures';

export interface ReferenceLists {
  staffCategories: ReferenceListItem[];
  equipmentTypes: ReferenceListItem[];
  locations: ReferenceListItem[];
  controlNatures: ReferenceListItem[];
}

export type LabTestType =
  | 'compactage'
  | 'granulometrie'
  | 'beton'
  | 'etancheite'
  | 'pression_aep'
  | 'desinfection'
  | 'topographie';

export type TestResultStatus = 'planifie' | 'conforme' | 'non_conforme';

export interface LabTest {
  id: string;
  type: LabTestType;
  titleFr: string;
  titleAr: string;
  date: string;
  location: string;
  articleId?: string;
  measuredValue: string;
  requiredStandard: string;
  status: TestResultStatus;
  laboratory: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
}

export type MaterialApprovalStatus = 'en_attente' | 'approuve' | 'refuse' | 'sous_reserve';

export interface MaterialApproval {
  id: string;
  materialNameFr: string;
  materialNameAr: string;
  supplier: string;
  lotId: string;
  submissionDate: string;
  approvalDate?: string;
  status: MaterialApprovalStatus;
  referenceDoc: string;
  notes: string;
}

export type NCSeverity = 'mineure' | 'majeure' | 'critique';
export type NCStatus = 'ouverte' | 'en_cours' | 'levee';

export interface NonConformity {
  id: string;
  code: string; // NC-01
  title: string;
  description: string;
  articleId?: string;
  location: string;
  severity: NCSeverity;
  status: NCStatus;
  responsible: string;
  openedDate: string;
  dueDate: string;
  closedDate?: string;
  photoDataUrl?: string;
}

export interface MeetingAction {
  id: string;
  description: string;
  responsible: string;
  dueDate: string;
  done: boolean;
}

export interface SiteMeeting {
  id: string;
  number: string; // PV-01
  date: string;
  title: string;
  attendees: string[];
  agendaPoints: string[];
  decisions: string[];
  actions: MeetingAction[];
}

export type RecolementStatus = 'manquant' | 'en_preparation' | 'depose' | 'valide';

export interface RecolementDoc {
  id: string;
  categoryFr: string;
  categoryAr: string;
  titleFr: string;
  titleAr: string;
  status: RecolementStatus;
  updatedDate?: string;
  reference: string;
  notes: string;
}

export interface ProjectSettings {
  officeName: string;
  officeLogoDataUrl?: string;
  ownerLogoDataUrl?: string;
  betSuiviName?: string;
  projectName: string;
  marcheNo: string;
  aoRef: string;
  maitreOuvrage: string;
  entreprise: string;
  subcontractors?: string[];
  users?: string[];
  defaultAuthor?: string;
  osDate: string; // YYYY-MM-DD (Commencement = OS + 1 day)
  durationMonths: number; // 16
  tvaRate: number; // 0.20
  retenueGarantieRate: number; // 0.10 (7% or 10% max 7% CPS — user asked 10% max configurable)
  retenueGarantieCapRate: number; // 0.07 or 0.10
  penaltyPerDayRate: string; // 1/1000 du montant du marché par jour (plafond 10%)
  cautionDefinitive: string; // 3% du montant initial TTC/HT
  delaiGarantieMonths: number; // 12 months between RP and RD
  intervenants: {
    bet: string;
    concessionnaires: string;
    topographe: string;
    laboratoire: string;
  };
  defaultLang: Language;
  defaultTheme: Theme;
  delayThresholdPct: number; // Default 10 percentage points behind planned
}

export interface VRDProjectState {
  settings: ProjectSettings;
  lots: Lot[];
  articles: Article[];
  attachements: Attachement[];
  journal: JournalEntry[];
  labTests: LabTest[];
  materials: MaterialApproval[];
  nonConformities: NonConformity[];
  meetings: SiteMeeting[];
  recolement: RecolementDoc[];
  referenceLists?: ReferenceLists;
}
