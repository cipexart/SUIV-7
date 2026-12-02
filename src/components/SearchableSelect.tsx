import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
  group?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  onAddNew?: (label: string) => void;
  addNewPrefix?: string;
  className?: string;
  disabled?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  onChange,
  options,
  placeholder,
  onAddNew,
  addNewPrefix,
  className = '',
  disabled = false,
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      `${o.label} ${o.sublabel || ''} ${o.group || ''}`.toLowerCase().includes(q)
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    const groups: Array<{ group: string; items: SearchableOption[] }> = [];
    const map = new Map<string, SearchableOption[]>();
    for (const item of filtered) {
      const g = item.group || '';
      const arr = map.get(g) || [];
      arr.push(item);
      map.set(g, arr);
    }
    map.forEach((items, group) => groups.push({ group, items }));
    return groups;
  }, [filtered]);

  const trimmedQuery = query.trim();
  const exactExists = useMemo(
    () =>
      trimmedQuery.length > 0 &&
      options.some(
        (o) =>
          o.label.toLowerCase() === trimmedQuery.toLowerCase() ||
          o.value.toLowerCase() === trimmedQuery.toLowerCase()
      ),
    [options, trimmedQuery]
  );

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setQuery('');
  };

  const handleCreateNew = () => {
    if (!onAddNew || !trimmedQuery) return;
    onAddNew(trimmedQuery);
    onChange(trimmedQuery);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-start text-xs text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:border-sky-500 disabled:opacity-60"
      >
        <span className="truncate font-medium">
          {selectedOption ? selectedOption.label : value || placeholder || t.journal.searchableHint}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full min-w-[240px] max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/60">
            <Search className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false);
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (filtered.length > 0) handleSelect(filtered[0].value);
                  else if (onAddNew && trimmedQuery) handleCreateNew();
                }
              }}
              placeholder={placeholder || t.journal.searchableHint}
              className="flex-1 bg-transparent text-xs text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {grouped.length === 0 && !onAddNew && (
              <div className="px-3 py-3 text-xs text-slate-500 text-center">{t.app.noResults}</div>
            )}

            {grouped.map((g) => (
              <div key={g.group || '_ungrouped'}>
                {g.group && (
                  <div className="px-3 py-1 text-xs font-bold text-sky-800 dark:text-sky-300 bg-slate-50 dark:bg-slate-800/80 border-y border-slate-100 dark:border-slate-800 sticky top-0">
                    {g.group}
                  </div>
                )}
                {g.items.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full px-3 py-2 text-start text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 font-bold'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                      {isSelected && <Check className="h-3.5 w-3.5 text-sky-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ))}

            {onAddNew && trimmedQuery && !exactExists && (
              <button
                type="button"
                onClick={handleCreateNew}
                className="w-full px-3 py-2.5 text-start text-xs font-bold text-orange-700 dark:text-orange-300 bg-orange-50/70 dark:bg-orange-950/30 hover:bg-orange-100 dark:hover:bg-orange-950/50 border-t border-orange-200 dark:border-orange-800/60 flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {addNewPrefix || t.journal.addNewOptionPrefix} « {trimmedQuery} »
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
