import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Pencil,
  RotateCcw,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { formatDateDMY } from '../lib/formatters';
import { normalizeWeather } from '../data/journalDefaults';
import { Article, JournalEntry, JournalPhoto } from '../types/vrd';

interface JournalMapViewProps {
  entries: JournalEntry[];
  articleMap: Map<string, Article>;
  onEditEntry: (entry: JournalEntry) => void;
}

interface ParsedCoords {
  lat: number;
  lng: number;
}

interface MapPhotoItem {
  photo: JournalPhoto;
  entry: JournalEntry;
  gpsLabel: string;
}

interface MapPinCluster {
  id: string;
  lat: number;
  lng: number;
  gpsLabel: string;
  entries: JournalEntry[];
  photos: MapPhotoItem[];
}

/**
 * Parse GPS strings such as:
 * - "35.1978° N, 2.8935° W (Atalayoun)"
 * - "35.1962, -2.8910"
 */
function parseGpsCoords(raw?: string): ParsedCoords | null {
  if (!raw) return null;

  // Pattern 1: directional degrees e.g. 35.1978° N, 2.8935° W
  const dirMatch = raw.match(
    /(-?\d+(?:\.\d+)?)\s*°?\s*([NSns])\s*[,;\s]+\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EWew])/
  );
  if (dirMatch) {
    let lat = parseFloat(dirMatch[1]);
    let lng = parseFloat(dirMatch[3]);
    if (dirMatch[2].toUpperCase() === 'S') lat = -Math.abs(lat);
    if (dirMatch[4].toUpperCase() === 'W') lng = -Math.abs(lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }

  // Pattern 2: signed decimal pair e.g. 35.1978, -2.8935
  const decMatch = raw.match(/(-?\d+(?:\.\d+)?)\s*[,;\s]+\s*(-?\d+(?:\.\d+)?)/);
  if (decMatch) {
    const lat = parseFloat(decMatch[1]);
    const lng = parseFloat(decMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  return null;
}

export const JournalMapView: React.FC<JournalMapViewProps> = ({
  entries,
  articleMap,
  onEditEntry,
}) => {
  const { t, isRTL } = useI18n();
  const [photosOnly, setPhotosOnly] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [photoSlideIdx, setPhotoSlideIdx] = useState(0);

  const { pins, unlocatedEntries } = useMemo(() => {
    const clusterMap = new Map<string, MapPinCluster>();
    const unlocated: JournalEntry[] = [];

    const addToCluster = (
      coords: ParsedCoords,
      gpsLabel: string,
      entry: JournalEntry,
      photo?: JournalPhoto
    ) => {
      const key = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
      let cluster = clusterMap.get(key);
      if (!cluster) {
        cluster = {
          id: key,
          lat: coords.lat,
          lng: coords.lng,
          gpsLabel,
          entries: [],
          photos: [],
        };
        clusterMap.set(key, cluster);
      }
      if (!cluster.entries.some((e) => e.id === entry.id)) {
        cluster.entries.push(entry);
      }
      if (photo && !cluster.photos.some((p) => p.photo.id === photo.id)) {
        cluster.photos.push({ photo, entry, gpsLabel });
      }
    };

    for (const entry of entries) {
      let entryHasLocation = false;
      const entryCoords = parseGpsCoords(entry.geoLocation);

      if (entry.photos.length > 0) {
        for (const ph of entry.photos) {
          const phCoords = parseGpsCoords(ph.geo) || entryCoords;
          if (phCoords) {
            entryHasLocation = true;
            addToCluster(phCoords, ph.geo || entry.geoLocation || '', entry, ph);
          }
        }
      }

      if (entryCoords && (!photosOnly || entry.photos.length > 0)) {
        entryHasLocation = true;
        addToCluster(entryCoords, entry.geoLocation || '', entry);
      }

      if (!entryHasLocation) {
        unlocated.push(entry);
      }
    }

    const list = Array.from(clusterMap.values()).filter((p) =>
      photosOnly ? p.photos.length > 0 : true
    );
    return { pins: list, unlocatedEntries: unlocated };
  }, [entries, photosOnly]);

  const activePin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) || pins[0] || null,
    [pins, selectedPinId]
  );

  // Compute map coordinate bounding box with safe padding
  const bounds = useMemo(() => {
    const defaultMinLat = 35.1952;
    const defaultMaxLat = 35.1994;
    const defaultMinLng = -2.8958;
    const defaultMaxLng = -2.8898;

    if (pins.length === 0) {
      return {
        minLat: defaultMinLat,
        maxLat: defaultMaxLat,
        minLng: defaultMinLng,
        maxLng: defaultMaxLng,
      };
    }

    const lats = pins.map((p) => p.lat);
    const lngs = pins.map((p) => p.lng);
    let minLat = Math.min(...lats, defaultMinLat);
    let maxLat = Math.max(...lats, defaultMaxLat);
    let minLng = Math.min(...lngs, defaultMinLng);
    let maxLng = Math.max(...lngs, defaultMaxLng);

    const latPad = Math.max(0.0008, (maxLat - minLat) * 0.18);
    const lngPad = Math.max(0.001, (maxLng - minLng) * 0.18);
    minLat -= latPad;
    maxLat += latPad;
    minLng -= lngPad;
    maxLng += lngPad;

    return { minLat, maxLat, minLng, maxLng };
  }, [pins]);

  const projectPoint = (lat: number, lng: number) => {
    const xPct = ((lng - bounds.minLng) / Math.max(0.0001, bounds.maxLng - bounds.minLng)) * 100;
    const yPct =
      100 - ((lat - bounds.minLat) / Math.max(0.0001, bounds.maxLat - bounds.minLat)) * 100;
    return {
      xPct: Math.max(6, Math.min(94, xPct)),
      yPct: Math.max(8, Math.min(92, yPct)),
    };
  };

  const latTicks = useMemo(() => {
    return [0.2, 0.4, 0.6, 0.8].map((r) => ({
      ratio: r * 100,
      label: `${(bounds.maxLat - r * (bounds.maxLat - bounds.minLat)).toFixed(4)}°`,
    }));
  }, [bounds]);

  const lngTicks = useMemo(() => {
    return [0.2, 0.4, 0.6, 0.8].map((r) => {
      const val = bounds.minLng + r * (bounds.maxLng - bounds.minLng);
      return {
        ratio: r * 100,
        label: `${Math.abs(val).toFixed(4)}° ${val < 0 ? 'W' : 'E'}`,
      };
    });
  }, [bounds]);

  const totalGeotaggedPhotos = useMemo(
    () => pins.reduce((s, p) => s + p.photos.length, 0),
    [pins]
  );

  const handleSelectPin = (pinId: string) => {
    setSelectedPinId(pinId);
    setPhotoSlideIdx(0);
  };

  const activePhotoItem =
    activePin && activePin.photos.length > 0
      ? activePin.photos[Math.min(photoSlideIdx, activePin.photos.length - 1)]
      : null;

  const activeEntry = activePhotoItem?.entry || activePin?.entries[0] || null;

  return (
    <div className="space-y-4">
      {/* Map Controls Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.journal.mapTitle}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.journal.mapSubtitle} · {pins.length} {t.journal.geotaggedItems} ·{' '}
            {totalGeotaggedPhotos} {t.journal.photos}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setPhotosOnly(false)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                !photosOnly
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.journal.allGeotagged}
            </button>
            <button
              type="button"
              onClick={() => setPhotosOnly(true)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                photosOnly
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.journal.photosOnly}
            </button>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 p-1 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Zoom -"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono-num font-semibold text-slate-700 dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Zoom +"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                title={t.journal.resetZoom}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Split: Topographic Grid Map + Selected Pin Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Interactive Topographic Coordinate Grid */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          {pins.length === 0 ? (
            <div className="h-[420px] flex flex-col items-center justify-center text-center gap-2 text-xs text-slate-500">
              <MapPin className="h-8 w-8 text-slate-300 dark:text-slate-700" />
              <p>{t.journal.noGeotagged}</p>
            </div>
          ) : (
            <div
              dir="ltr"
              className="relative h-[430px] sm:h-[470px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-auto"
            >
              <div
                className="relative w-full h-full min-h-[420px] origin-center transition-transform duration-200"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
              >
                {/* SVG Cartographic Layer: Grid, Lagoon contour, VRD Site Axes */}
                <svg
                  viewBox="0 0 1000 600"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  {/* Lagoon edge tint (Marchica West/North-East coastal context) */}
                  <path
                    d="M 0 0 L 1000 0 L 1000 120 Q 760 155 540 108 Q 270 65 0 135 Z"
                    className="fill-sky-100/70 dark:fill-sky-950/40"
                  />
                  {/* Primary VRD road corridor guide lines */}
                  <path
                    d="M 80 430 Q 380 310 920 265"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeDasharray="10 6"
                    className="text-slate-300 dark:text-slate-700"
                  />
                  <path
                    d="M 260 540 L 440 165"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeDasharray="8 6"
                    className="text-slate-300 dark:text-slate-700"
                  />

                  {/* Coordinate Grid Lines */}
                  {latTicks.map((tick) => (
                    <line
                      key={`lat-${tick.ratio}`}
                      x1="0"
                      y1={(tick.ratio / 100) * 600}
                      x2="1000"
                      y2={(tick.ratio / 100) * 600}
                      stroke="currentColor"
                      strokeWidth="1"
                      className="text-slate-200 dark:text-slate-800"
                    />
                  ))}
                  {lngTicks.map((tick) => (
                    <line
                      key={`lng-${tick.ratio}`}
                      x1={(tick.ratio / 100) * 1000}
                      y1="0"
                      x2={(tick.ratio / 100) * 1000}
                      y2="600"
                      stroke="currentColor"
                      strokeWidth="1"
                      className="text-slate-200 dark:text-slate-800"
                    />
                  ))}
                </svg>

                {/* Lat / Lon Coordinate Axis Labels */}
                {latTicks.map((tick) => (
                  <span
                    key={`lat-lbl-${tick.ratio}`}
                    style={{ top: `${tick.ratio}%` }}
                    className="absolute left-2 -translate-y-1/2 text-xs font-mono-num text-slate-700 dark:text-slate-300 pointer-events-none select-none bg-slate-50/90 dark:bg-slate-950/90 px-1 rounded"
                  >
                    {tick.label} N
                  </span>
                ))}
                {lngTicks.map((tick) => (
                  <span
                    key={`lng-lbl-${tick.ratio}`}
                    style={{ left: `${tick.ratio}%` }}
                    className="absolute bottom-2 -translate-x-1/2 text-xs font-mono-num text-slate-700 dark:text-slate-300 pointer-events-none select-none bg-slate-50/90 dark:bg-slate-950/90 px-1 rounded"
                  >
                    {tick.label}
                  </span>
                ))}

                {/* Cartographic Context Labels */}
                <span className="absolute top-3 left-1/2 -translate-x-1/2 text-xs font-semibold tracking-wide text-sky-800/80 dark:text-sky-300/80 pointer-events-none">
                  Lagune de Marchica · Atalayoun
                </span>

                {/* North Compass & Metric Scale */}
                <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs font-mono-num font-bold text-slate-800 dark:text-slate-100 pointer-events-none">
                  <Compass className="h-3.5 w-3.5 text-orange-600" />
                  <span>N</span>
                </div>
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-slate-800 dark:text-slate-200 pointer-events-none">
                  <div className="flex items-center justify-between gap-4 mb-0.5">
                    <span>0</span>
                    <span>100 m</span>
                    <span>200 m</span>
                  </div>
                  <div className="h-1 w-24 bg-slate-800 dark:bg-slate-200 flex">
                    <span className="w-1/2 h-full bg-white dark:bg-slate-900 border-y border-slate-800 dark:border-slate-200" />
                  </div>
                </div>

                {/* Plotted Pin Markers */}
                {pins.map((pin) => {
                  const { xPct, yPct } = projectPoint(pin.lat, pin.lng);
                  const isSelected = activePin?.id === pin.id;
                  const leadPhoto = pin.photos[0]?.photo;

                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => handleSelectPin(pin.id)}
                      style={{ left: `${xPct}%`, top: `${yPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none transition-transform ${
                        isSelected ? 'z-20 scale-110' : 'z-10 hover:z-20 hover:scale-105'
                      }`}
                      title={`${pin.gpsLabel} (${formatDateDMY(pin.entries[0].date)})`}
                    >
                      {leadPhoto ? (
                        <div
                          className={`relative p-0.5 rounded-xl bg-white dark:bg-slate-800 shadow-lg border-2 transition-colors ${
                            isSelected
                              ? 'border-orange-600 ring-4 ring-orange-500/25'
                              : 'border-[#0f2942] dark:border-sky-400'
                          }`}
                        >
                          <img
                            src={leadPhoto.dataUrl}
                            alt={leadPhoto.caption}
                            className="h-11 w-14 object-cover rounded-lg"
                            referrerPolicy="no-referrer"
                          />
                          {pin.photos.length > 1 && (
                            <span className="absolute -top-2 -right-2 h-5 min-w-[20px] px-1 rounded-full bg-orange-600 text-white text-xs font-bold font-mono-num flex items-center justify-center shadow">
                              {pin.photos.length}
                            </span>
                          )}
                          <span
                            className={`block mx-auto -mb-2 mt-0.5 h-2.5 w-2.5 rotate-45 border-r-2 border-b-2 bg-white dark:bg-slate-800 ${
                              isSelected
                                ? 'border-orange-600'
                                : 'border-[#0f2942] dark:border-sky-400'
                            }`}
                          />
                        </div>
                      ) : (
                        <div
                          className={`h-9 w-9 rounded-full flex items-center justify-center shadow-md border-2 transition-colors ${
                            isSelected
                              ? 'bg-orange-600 text-white border-white ring-4 ring-orange-500/25'
                              : 'bg-[#0f2942] text-white border-white dark:border-slate-800'
                          }`}
                        >
                          <MapPin className="h-4 w-4" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Side Inspector Panel */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-4">
          {!activePin || !activeEntry ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-xs text-slate-500">
              <Camera className="h-8 w-8 text-slate-300 dark:text-slate-700 mb-2" />
              <p>{t.journal.selectPinHint}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Inspector Header */}
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-num font-bold text-sm text-slate-900 dark:text-slate-100">
                      {formatDateDMY(activeEntry.date)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {String(
                        (t.journal as Record<string, unknown>)[normalizeWeather(activeEntry.weather)] ||
                          activeEntry.weather
                      )}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="inline-flex items-center gap-1 font-mono-num text-slate-600 dark:text-slate-300">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {activeEntry.workersCount}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono-num text-sky-700 dark:text-sky-400">
                    <MapPin className="h-3.5 w-3.5 text-orange-600 shrink-0" />
                    <span>{activePhotoItem?.gpsLabel || activePin.gpsLabel}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onEditEntry(activeEntry)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                >
                  <Pencil className="h-3.5 w-3.5 text-sky-600" />
                  <span>{t.app.edit}</span>
                </button>
              </div>

              {/* Photo Viewer */}
              {activePhotoItem ? (
                <div className="space-y-2">
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    <img
                      src={activePhotoItem.photo.dataUrl}
                      alt={activePhotoItem.photo.caption}
                      className="h-52 w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    {activePin.photos.length > 1 && (
                      <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex items-center justify-between pointer-events-none">
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoSlideIdx(
                              (i) => (i - 1 + activePin.photos.length) % activePin.photos.length
                            )
                          }
                          className="pointer-events-auto h-7 w-7 rounded-full bg-slate-900/70 text-white flex items-center justify-center hover:bg-slate-900"
                        >
                          <ChevronLeft className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoSlideIdx((i) => (i + 1) % activePin.photos.length)
                          }
                          className="pointer-events-auto h-7 w-7 rounded-full bg-slate-900/70 text-white flex items-center justify-center hover:bg-slate-900"
                        >
                          <ChevronRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {activePhotoItem.photo.caption || formatDateDMY(activeEntry.date)}
                    </span>
                    {activePin.photos.length > 1 && (
                      <span className="font-mono-num text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                        {photoSlideIdx + 1} / {activePin.photos.length}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                  {t.journal.noPhotosFound}
                </div>
              )}

              {/* Log Details */}
              <div className="space-y-2 text-xs">
                <div>
                  <div className="font-bold text-slate-700 dark:text-slate-300">
                    {t.journal.worksSummary}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                    {activeEntry.worksSummary}
                  </p>
                </div>

                {activeEntry.articleIds.length > 0 && (
                  <div className="text-xs text-sky-700 dark:text-sky-400 font-medium font-mono-num">
                    {t.journal.linkedArticles}:{' '}
                    {activeEntry.articleIds
                      .map((id) => articleMap.get(id)?.prixNo)
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}

                {activeEntry.issues && activeEntry.issues !== 'RAS.' && (
                  <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-amber-900 dark:text-amber-200">
                    <span className="font-bold">{t.journal.issues}: </span>
                    {activeEntry.issues}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quick Pin Switcher Strip */}
          {pins.length > 1 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.journal.geotaggedItems} ({pins.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pins.map((pin) => (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => handleSelectPin(pin.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold border transition-colors ${
                      activePin?.id === pin.id
                        ? 'bg-[#0f2942] text-white border-[#0f2942] dark:bg-orange-600 dark:border-orange-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {formatDateDMY(pin.entries[0].date)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Unlocated Logs Notice */}
      {unlocatedEntries.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {t.journal.unlocatedLogs} ({unlocatedEntries.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {unlocatedEntries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onEditEntry(entry)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span className="font-mono-num font-semibold">{formatDateDMY(entry.date)}</span>
                <span className="text-slate-500 truncate max-w-[200px]">{entry.worksSummary}</span>
                <Pencil className="h-3 w-3 text-sky-600" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
