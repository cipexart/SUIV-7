import React, { createContext, useCallback, useEffect, useState } from 'react';
import {
  Article,
  Attachement,
  JournalEntry,
  LabTest,
  Language,
  Lot,
  MaterialApproval,
  NavigationTarget,
  NavTab,
  NonConformity,
  ProjectSettings,
  RecolementDoc,
  ReferenceListItem,
  ReferenceListKey,
  SiteMeeting,
  Theme,
  VRDProjectState,
} from '../types/vrd';
import { createSeedProjectState } from '../data/seedData';
import {
  createDefaultReferenceLists,
  migrateProjectState,
} from '../data/journalDefaults';
import {
  autoGenerateScheduleDates,
  syncAttachementsAndArticlesWithJournal,
} from '../lib/calculations';
import { getTodayISO } from '../lib/formatters';

const STORAGE_KEY = 'vrd_atalayoun_state_v1';
const THEME_KEY = 'vrd_atalayoun_theme_v1';
const LANG_KEY = 'vrd_atalayoun_lang_v1';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

interface ProjectContextValue {
  state: VRDProjectState;
  lang: Language;
  theme: Theme;
  activeTab: NavTab;
  situationDate: string;
  globalSearch: string;
  navigationTarget: NavigationTarget | null;
  toasts: ToastItem[];
  setLang: (l: Language) => void;
  toggleLang: () => void;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setActiveTab: (tab: NavTab) => void;
  setSituationDate: (dateISO: string) => void;
  setGlobalSearch: (q: string) => void;
  navigateToTarget: (target: Omit<NavigationTarget, 'timestamp'>) => void;
  clearNavigationTarget: () => void;
  addToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  // Project mutations
  updateSettings: (partial: Partial<ProjectSettings>, regenerateSchedule?: boolean) => void;
  addLot: (lot: Lot) => void;
  updateLot: (lotId: string, partial: Partial<Lot>) => void;
  deleteLot: (lotId: string) => void;
  updateArticle: (articleId: string, partial: Partial<Article>) => void;
  addArticle: (article: Article) => void;
  deleteArticle: (articleId: string) => void;
  autoScheduleGantt: () => void;
  addAttachement: (att: Attachement) => void;
  updateAttachement: (attId: string, partial: Partial<Attachement>) => void;
  deleteAttachement: (attId: string) => void;
  addJournalEntry: (entry: JournalEntry) => void;
  updateJournalEntry: (id: string, partial: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;
  addLabTest: (test: LabTest) => void;
  updateLabTest: (id: string, partial: Partial<LabTest>) => void;
  deleteLabTest: (id: string) => void;
  addMaterialApproval: (mat: MaterialApproval) => void;
  updateMaterialApproval: (id: string, partial: Partial<MaterialApproval>) => void;
  deleteMaterialApproval: (id: string) => void;
  addNonConformity: (nc: NonConformity) => void;
  updateNonConformity: (id: string, partial: Partial<NonConformity>) => void;
  deleteNonConformity: (id: string) => void;
  addSiteMeeting: (pv: SiteMeeting) => void;
  updateSiteMeeting: (id: string, partial: Partial<SiteMeeting>) => void;
  deleteSiteMeeting: (id: string) => void;
  updateRecolementDoc: (id: string, partial: Partial<RecolementDoc>) => void;
  addRecolementDoc: (doc: RecolementDoc) => void;
  deleteRecolementDoc: (id: string) => void;
  addReferenceItem: (listKey: ReferenceListKey, labelFr: string, labelAr?: string) => void;
  updateReferenceLists: (listKey: ReferenceListKey, items: ReferenceListItem[]) => void;
  resetReferenceLists: () => void;
  exportProjectJSON: () => string;
  importProjectJSON: (jsonStr: string) => boolean;
  resetDemoData: () => void;
}

export const ProjectContext = createContext<ProjectContextValue | null>(null);

function loadInitialState(): VRDProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VRDProjectState;
      if (parsed && parsed.settings && Array.isArray(parsed.articles) && parsed.articles.length > 0) {
        const migrated = migrateProjectState(parsed);
        const synced = syncAttachementsAndArticlesWithJournal(
          migrated.articles,
          migrated.attachements,
          migrated.journal
        );
        return {
          ...migrated,
          attachements: synced.attachements,
          articles: synced.articles,
        };
      }
    }
  } catch {
    // Fallback to seed
  }
  return createSeedProjectState();
}

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<VRDProjectState>(loadInitialState);

  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'ar' || saved === 'fr' ? saved : state.settings.defaultLang || 'fr';
  });

  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' || saved === 'light' ? saved : state.settings.defaultTheme || 'light';
  });

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [situationDate, setSituationDateState] = useState<string>(() => getTodayISO());
  const [globalSearch, setGlobalSearch] = useState('');
  const [navigationTarget, setNavigationTarget] = useState<NavigationTarget | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const setSituationDate = useCallback((dateISO: string) => {
    setSituationDateState(dateISO || getTodayISO());
  }, []);

  // Persist project state in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota warning ignored silently
    }
  }, [state]);

  // Apply RTL/LTR and lang attribute on <html>
  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Apply Tailwind v4 .dark class on <html>
  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const addToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setLang = useCallback((l: Language) => setLangState(l), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'fr' ? 'ar' : 'fr')), []);
  const setTheme = useCallback((t: Theme) => setThemeState(t), []);
  const toggleTheme = useCallback(() => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')), []);

  const navigateToTarget = useCallback((target: Omit<NavigationTarget, 'timestamp'>) => {
    setActiveTab(target.tab);
    setGlobalSearch('');
    setNavigationTarget({ ...target, timestamp: Date.now() });
  }, []);

  const clearNavigationTarget = useCallback(() => {
    setNavigationTarget(null);
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<ProjectSettings>, regenerateSchedule = false) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, ...partial };
        const nextArticles = regenerateSchedule
          ? autoGenerateScheduleDates(prev.articles, nextSettings.osDate, nextSettings.durationMonths)
          : prev.articles;
        return {
          ...prev,
          settings: nextSettings,
          articles: nextArticles,
        };
      });
    },
    []
  );

  const addLot = useCallback((lot: Lot) => {
    setState((prev) => ({
      ...prev,
      lots: [...prev.lots, lot],
    }));
  }, []);

  const updateLot = useCallback((lotId: string, partial: Partial<Lot>) => {
    setState((prev) => ({
      ...prev,
      lots: prev.lots.map((l) => (l.id === lotId ? { ...l, ...partial } : l)),
    }));
  }, []);

  const deleteLot = useCallback((lotId: string) => {
    setState((prev) => {
      const removedIds = new Set(prev.articles.filter((a) => a.lotId === lotId).map((a) => a.id));
      return {
        ...prev,
        lots: prev.lots.filter((l) => l.id !== lotId),
        articles: prev.articles.filter((a) => a.lotId !== lotId),
        attachements: prev.attachements.map((att) => ({
          ...att,
          lines: att.lines.filter((ln) => !removedIds.has(ln.articleId)),
        })),
      };
    });
  }, []);

  const updateArticle = useCallback((articleId: string, partial: Partial<Article>) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((a) => (a.id === articleId ? { ...a, ...partial } : a)),
    }));
  }, []);

  const addArticle = useCallback((article: Article) => {
    setState((prev) => ({
      ...prev,
      articles: [...prev.articles, article],
    }));
  }, []);

  const deleteArticle = useCallback((articleId: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles
        .filter((a) => a.id !== articleId)
        .map((a) => ({
          ...a,
          dependsOn: a.dependsOn?.filter((d) => d !== articleId),
        })),
      attachements: prev.attachements.map((att) => ({
        ...att,
        lines: att.lines.filter((ln) => ln.articleId !== articleId),
      })),
    }));
  }, []);

  const autoScheduleGantt = useCallback(() => {
    setState((prev) => ({
      ...prev,
      articles: autoGenerateScheduleDates(
        prev.articles,
        prev.settings.osDate,
        prev.settings.durationMonths
      ),
    }));
  }, []);

  const addAttachement = useCallback((att: Attachement) => {
    setState((prev) => {
      const nextAttsRaw = [...prev.attachements, att];
      const { attachements, articles } = syncAttachementsAndArticlesWithJournal(
        prev.articles,
        nextAttsRaw,
        prev.journal
      );
      return { ...prev, attachements, articles };
    });
  }, []);

  const updateAttachement = useCallback((attId: string, partial: Partial<Attachement>) => {
    setState((prev) => {
      const nextAttsRaw = prev.attachements.map((a) => (a.id === attId ? { ...a, ...partial } : a));
      const { attachements, articles } = syncAttachementsAndArticlesWithJournal(
        prev.articles,
        nextAttsRaw,
        prev.journal
      );
      return { ...prev, attachements, articles };
    });
  }, []);

  const deleteAttachement = useCallback((attId: string) => {
    setState((prev) => {
      const nextAttsRaw = prev.attachements.filter((a) => a.id !== attId);
      const { attachements, articles } = syncAttachementsAndArticlesWithJournal(
        prev.articles,
        nextAttsRaw,
        prev.journal
      );
      return { ...prev, attachements, articles };
    });
  }, []);

  const addJournalEntry = useCallback((entry: JournalEntry) => {
    setState((prev) => {
      const nextJournal = [entry, ...prev.journal].sort((a, b) => b.date.localeCompare(a.date));
      const { attachements, articles } = syncAttachementsAndArticlesWithJournal(
        prev.articles,
        prev.attachements,
        nextJournal
      );
      return {
        ...prev,
        journal: nextJournal,
        attachements,
        articles,
      };
    });
  }, []);

  const updateJournalEntry = useCallback((id: string, partial: Partial<JournalEntry>) => {
    setState((prev) => {
      const nextJournal = prev.journal
        .map((j) => (j.id === id ? { ...j, ...partial } : j))
        .sort((a, b) => b.date.localeCompare(a.date));
      const { attachements, articles } = syncAttachementsAndArticlesWithJournal(
        prev.articles,
        prev.attachements,
        nextJournal
      );
      return {
        ...prev,
        journal: nextJournal,
        attachements,
        articles,
      };
    });
  }, []);

  const deleteJournalEntry = useCallback((id: string) => {
    setState((prev) => {
      const nextJournal = prev.journal.filter((j) => j.id !== id);
      const { attachements, articles } = syncAttachementsAndArticlesWithJournal(
        prev.articles,
        prev.attachements,
        nextJournal
      );
      return {
        ...prev,
        journal: nextJournal,
        attachements,
        articles,
      };
    });
  }, []);

  const addLabTest = useCallback((test: LabTest) => {
    setState((prev) => ({ ...prev, labTests: [test, ...prev.labTests] }));
  }, []);

  const updateLabTest = useCallback((id: string, partial: Partial<LabTest>) => {
    setState((prev) => ({
      ...prev,
      labTests: prev.labTests.map((t) => (t.id === id ? { ...t, ...partial } : t)),
    }));
  }, []);

  const deleteLabTest = useCallback((id: string) => {
    setState((prev) => ({ ...prev, labTests: prev.labTests.filter((t) => t.id !== id) }));
  }, []);

  const addMaterialApproval = useCallback((mat: MaterialApproval) => {
    setState((prev) => ({ ...prev, materials: [mat, ...prev.materials] }));
  }, []);

  const updateMaterialApproval = useCallback((id: string, partial: Partial<MaterialApproval>) => {
    setState((prev) => ({
      ...prev,
      materials: prev.materials.map((m) => (m.id === id ? { ...m, ...partial } : m)),
    }));
  }, []);

  const deleteMaterialApproval = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      materials: prev.materials.filter((m) => m.id !== id),
    }));
  }, []);

  const addNonConformity = useCallback((nc: NonConformity) => {
    setState((prev) => ({ ...prev, nonConformities: [nc, ...prev.nonConformities] }));
  }, []);

  const updateNonConformity = useCallback((id: string, partial: Partial<NonConformity>) => {
    setState((prev) => ({
      ...prev,
      nonConformities: prev.nonConformities.map((n) => (n.id === id ? { ...n, ...partial } : n)),
    }));
  }, []);

  const deleteNonConformity = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      nonConformities: prev.nonConformities.filter((n) => n.id !== id),
    }));
  }, []);

  const addSiteMeeting = useCallback((pv: SiteMeeting) => {
    setState((prev) => ({ ...prev, meetings: [pv, ...prev.meetings] }));
  }, []);

  const updateSiteMeeting = useCallback((id: string, partial: Partial<SiteMeeting>) => {
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.map((m) => (m.id === id ? { ...m, ...partial } : m)),
    }));
  }, []);

  const deleteSiteMeeting = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      meetings: prev.meetings.filter((m) => m.id !== id),
    }));
  }, []);

  const updateRecolementDoc = useCallback((id: string, partial: Partial<RecolementDoc>) => {
    setState((prev) => ({
      ...prev,
      recolement: prev.recolement.map((d) => (d.id === id ? { ...d, ...partial } : d)),
    }));
  }, []);

  const addRecolementDoc = useCallback((doc: RecolementDoc) => {
    setState((prev) => ({ ...prev, recolement: [...prev.recolement, doc] }));
  }, []);

  const deleteRecolementDoc = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      recolement: prev.recolement.filter((d) => d.id !== id),
    }));
  }, []);

  const addReferenceItem = useCallback(
    (listKey: ReferenceListKey, labelFr: string, labelAr?: string) => {
      const cleanFr = labelFr.trim();
      if (!cleanFr) return;
      const cleanAr = (labelAr || '').trim() || cleanFr;
      setState((prev) => {
        const currentLists = prev.referenceLists || createDefaultReferenceLists();
        const existing = currentLists[listKey] || [];
        if (existing.some((i) => i.labelFr.toLowerCase() === cleanFr.toLowerCase())) {
          return prev;
        }
        const nextItem: ReferenceListItem = {
          id: `${listKey}-${Date.now()}`,
          labelFr: cleanFr,
          labelAr: cleanAr,
          visible: true,
          order: existing.length,
        };
        return {
          ...prev,
          referenceLists: {
            ...currentLists,
            [listKey]: [...existing, nextItem],
          },
        };
      });
    },
    []
  );

  const updateReferenceLists = useCallback(
    (listKey: ReferenceListKey, items: ReferenceListItem[]) => {
      setState((prev) => {
        const currentLists = prev.referenceLists || createDefaultReferenceLists();
        return {
          ...prev,
          referenceLists: {
            ...currentLists,
            [listKey]: items.map((it, idx) => ({ ...it, order: idx })),
          },
        };
      });
    },
    []
  );

  const resetReferenceLists = useCallback(() => {
    setState((prev) => ({
      ...prev,
      referenceLists: createDefaultReferenceLists(),
    }));
  }, []);

  const exportProjectJSON = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importProjectJSON = useCallback((jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr) as VRDProjectState;
      if (parsed && parsed.settings && Array.isArray(parsed.articles) && Array.isArray(parsed.lots)) {
        const migrated = migrateProjectState(parsed);
        const synced = syncAttachementsAndArticlesWithJournal(
          migrated.articles,
          migrated.attachements,
          migrated.journal
        );
        setState({
          ...migrated,
          attachements: synced.attachements,
          articles: synced.articles,
        });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedProjectState();
    setState(fresh);
  }, []);

  return (
    <ProjectContext.Provider
      value={{
        state,
        lang,
        theme,
        activeTab,
        situationDate,
        globalSearch,
        navigationTarget,
        toasts,
        setLang,
        toggleLang,
        setTheme,
        toggleTheme,
        setActiveTab,
        setSituationDate,
        setGlobalSearch,
        navigateToTarget,
        clearNavigationTarget,
        addToast,
        dismissToast,
        updateSettings,
        addLot,
        updateLot,
        deleteLot,
        updateArticle,
        addArticle,
        deleteArticle,
        autoScheduleGantt,
        addAttachement,
        updateAttachement,
        deleteAttachement,
        addJournalEntry,
        updateJournalEntry,
        deleteJournalEntry,
        addLabTest,
        updateLabTest,
        deleteLabTest,
        addMaterialApproval,
        updateMaterialApproval,
        deleteMaterialApproval,
        addNonConformity,
        updateNonConformity,
        deleteNonConformity,
        addSiteMeeting,
        updateSiteMeeting,
        deleteSiteMeeting,
        updateRecolementDoc,
        addRecolementDoc,
        deleteRecolementDoc,
        addReferenceItem,
        updateReferenceLists,
        resetReferenceLists,
        exportProjectJSON,
        importProjectJSON,
        resetDemoData,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};
