/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react';
import { Card, Button, Badge, Select, Notification } from '../../../design-system';
import { checkCatBoostHealth, predictAirfare } from '../../../services/predictionService';
import { getStoredData, setStoredData, STORAGE_KEYS } from '../../../services/storageService';
import { getCachedSettings } from '../../../services/settingsService';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CITIES,
  CATBOOST_CLASSES,
  DEFAULT_ADVANCED_PREFERENCES,
  DEFAULT_LEAD_DAYS,
  addDaysToIso,
  buildCatBoostPredictionPayload,
  getLocalTodayIso,
} from '../fare-estimator/fareEstimatorDefaults';
import {
  buildBookingWindowInsights,
  buildMonthGrid,
  buildPredictionCacheKey,
  buildSavedEstimateFingerprint,
  classifyRelativeFareTiers,
  computeFareComparison,
  isDateEligibleForCatBoost,
} from './fareCalendarUtils';
import FareCalendarGrid from './FareCalendarGrid';
import SelectedDateDetailsCard from './SelectedDateDetailsCard';
import FareComparisonPanel from './FareComparisonPanel';
import SavedPredictionsSection from './SavedPredictionsSection';

export default function PriceCalendarPage() {
  const [modelStatus, setModelStatus] = useState('connecting'); // 'connected' | 'connecting' | 'unavailable'
  const [healthData, setHealthData] = useState(null);
  const [healthError, setHealthError] = useState(null);

  // Route & Optional Preferences (reusing saved Settings -> Travel Preferences or defaults)
  const [sourceCity, setSourceCity] = useState('Delhi');
  const [destinationCity, setDestinationCity] = useState('Mumbai');
  const [airline, setAirline] = useState(
    () => getCachedSettings().travelPreferences.defaultAirline || DEFAULT_ADVANCED_PREFERENCES.airline
  );
  const [classType, setClassType] = useState(
    () =>
      getCachedSettings().travelPreferences.defaultTravelClass ||
      DEFAULT_ADVANCED_PREFERENCES.classType
  );

  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const [cursorMonth, setCursorMonth] = useState(() => {
    const view = getCachedSettings().general.defaultCalendarView;
    const [ty, tm] = getLocalTodayIso().split('-').map(Number);
    if (view === 'next_month') {
      return new Date(ty, tm, 1);
    }
    if (view === 'upcoming_window') {
      return new Date(ty, tm - 1, 1);
    }
    const defDate = addDaysToIso(getLocalTodayIso(), DEFAULT_LEAD_DAYS);
    const [y, m] = defDate.split('-').map(Number);
    return new Date(y, m - 1, 1);
  });
  const [selectedDate, setSelectedDate] = useState(() =>
    addDaysToIso(getLocalTodayIso(), DEFAULT_LEAD_DAYS)
  );
  const [compareDate, setCompareDate] = useState('');

  // Cache of successful CatBoost predictions keyed by route+prefs+date
  const [predictionsByKey, setPredictionsByKey] = useState(() => new Map());
  const [loadingDates, setLoadingDates] = useState({});
  const [errorsByDate, setErrorsByDate] = useState({});
  const [scanningMonth, setScanningMonth] = useState(false);
  const [scanProgress, setScanProgress] = useState(null);

  // Saved predictions persisted via existing storageService
  const [savedPredictions, setSavedPredictions] = useState(() => {
    const stored = getStoredData(STORAGE_KEYS.ESTIMATES, []);
    return Array.isArray(stored) ? stored : [];
  });
  const [saveFeedback, setSaveFeedback] = useState(null);

  const inFlightKeysRef = useRef(new Set());
  const scanCancelRef = useRef(false);
  const activeRouteContextRef = useRef('');

  const routeContextKey = `${sourceCity}|${destinationCity}|${airline}|${classType}`;
  activeRouteContextRef.current = routeContextKey;

  const hasRouteSelected = Boolean(sourceCity && destinationCity);
  const hasSameCities = hasRouteSelected && sourceCity === destinationCity;
  const hasValidRoute = hasRouteSelected && !hasSameCities;

  const checkStatus = useCallback(async (force = false) => {
    setModelStatus('connecting');
    setHealthError(null);
    const health = await checkCatBoostHealth({ force });
    setHealthData(health);
    if (health.connected && health.model_loaded) {
      setModelStatus('connected');
    } else {
      setModelStatus('unavailable');
      setHealthError(
        health.error || 'CatBoost prediction service is unreachable or waking up.'
      );
    }
  }, []);

  useEffect(() => {
    checkStatus(false);
  }, [checkStatus]);

  // Cancel any running month scan when route/preferences change or on unmount
  useEffect(() => {
    scanCancelRef.current = true;
    setScanningMonth(false);
    setScanProgress(null);
    setErrorsByDate({});
    setCompareDate('');
  }, [routeContextKey]);

  useEffect(() => {
    return () => {
      scanCancelRef.current = true;
    };
  }, []);

  const monthCells = useMemo(
    () => buildMonthGrid(cursorMonth.getFullYear(), cursorMonth.getMonth()),
    [cursorMonth]
  );

  const periodLabel = useMemo(
    () => cursorMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    [cursorMonth]
  );

  const eligibleMonthCells = useMemo(() => {
    if (!hasValidRoute) return [];
    return monthCells.filter(
      (cell) => cell.inCurrentMonth && isDateEligibleForCatBoost(todayIso, cell.iso).eligible
    );
  }, [monthCells, todayIso, hasValidRoute]);

  // Extract predictions belonging to active route/airline/class
  const activeRoutePredictions = useMemo(() => {
    if (!hasValidRoute) return [];
    const list = [];
    predictionsByKey.forEach((entry) => {
      if (
        entry.source_city === sourceCity &&
        entry.destination_city === destinationCity &&
        entry.airline === airline &&
        entry.class === classType &&
        entry.bookingDate === todayIso
      ) {
        list.push(entry);
      }
    });
    return list.sort((a, b) => a.departureDate.localeCompare(b.departureDate));
  }, [predictionsByKey, hasValidRoute, sourceCity, destinationCity, airline, classType, todayIso]);

  const { tiersByDate } = useMemo(
    () => classifyRelativeFareTiers(activeRoutePredictions),
    [activeRoutePredictions]
  );

  const selectedEntry = useMemo(() => {
    if (!hasValidRoute || !selectedDate) return null;
    const key = buildPredictionCacheKey({
      sourceCity,
      destinationCity,
      airline,
      classType,
      departureDate: selectedDate,
      bookingDate: todayIso,
    });
    return predictionsByKey.get(key) || null;
  }, [
    predictionsByKey,
    hasValidRoute,
    selectedDate,
    sourceCity,
    destinationCity,
    airline,
    classType,
    todayIso,
  ]);

  // Ensure compareDate defaults sensibly when multiple predictions exist
  useEffect(() => {
    const others = activeRoutePredictions.filter((p) => p.departureDate !== selectedDate);
    if (others.length === 0) {
      if (compareDate !== '') setCompareDate('');
      return;
    }
    if (!compareDate || !others.some((p) => p.departureDate === compareDate)) {
      const lowestOther = [...others].sort((a, b) => a.predictedPrice - b.predictedPrice)[0];
      setCompareDate(lowestOther.departureDate);
    }
  }, [activeRoutePredictions, selectedDate, compareDate]);

  const compareEntry = useMemo(
    () => activeRoutePredictions.find((p) => p.departureDate === compareDate) || null,
    [activeRoutePredictions, compareDate]
  );

  const comparison = useMemo(
    () => computeFareComparison(activeRoutePredictions, selectedEntry, compareEntry),
    [activeRoutePredictions, selectedEntry, compareEntry]
  );

  const insights = useMemo(
    () => buildBookingWindowInsights(activeRoutePredictions, tiersByDate),
    [activeRoutePredictions, tiersByDate]
  );

  const predictSingleDate = useCallback(
    async (departureDateIso) => {
      if (!hasValidRoute) return null;
      const eligibility = isDateEligibleForCatBoost(todayIso, departureDateIso);
      if (!eligibility.eligible) return null;

      const cacheKey = buildPredictionCacheKey({
        sourceCity,
        destinationCity,
        airline,
        classType,
        departureDate: departureDateIso,
        bookingDate: todayIso,
      });

      if (predictionsByKey.has(cacheKey)) {
        return predictionsByKey.get(cacheKey);
      }

      if (inFlightKeysRef.current.has(cacheKey)) {
        return null;
      }

      const contextSnapshot = routeContextKey;
      inFlightKeysRef.current.add(cacheKey);
      setLoadingDates((prev) => ({ ...prev, [departureDateIso]: true }));
      setErrorsByDate((prev) => {
        if (!prev[departureDateIso]) return prev;
        const next = { ...prev };
        delete next[departureDateIso];
        return next;
      });

      const savedTravelPrefs = getCachedSettings().travelPreferences;
      const payload = buildCatBoostPredictionPayload({
        airline,
        sourceCity,
        destinationCity,
        departureTime:
          savedTravelPrefs.defaultDepartureTime || DEFAULT_ADVANCED_PREFERENCES.departureTime,
        arrivalTime:
          savedTravelPrefs.defaultArrivalTime || DEFAULT_ADVANCED_PREFERENCES.arrivalTime,
        stops: savedTravelPrefs.defaultStops || DEFAULT_ADVANCED_PREFERENCES.stops,
        classType,
        duration: savedTravelPrefs.defaultDuration || DEFAULT_ADVANCED_PREFERENCES.duration,
        bookingDate: todayIso,
        departureDate: departureDateIso,
      });

      try {
        const res = await predictAirfare(payload);
        const entry = {
          ...payload,
          departureDate: departureDateIso,
          bookingDate: todayIso,
          predictedPrice: res.predicted_price,
          currency: res.currency || 'INR',
          model: res.model || 'CatBoost Regressor',
          model_version: res.model_version || null,
          predictedAt: new Date().toISOString(),
        };

        setPredictionsByKey((prev) => {
          const next = new Map(prev);
          next.set(cacheKey, entry);
          return next;
        });

        if (modelStatus !== 'connected') {
          setModelStatus('connected');
          setHealthError(null);
        }
        return entry;
      } catch (err) {
        if (activeRouteContextRef.current === contextSnapshot) {
          setErrorsByDate((prev) => ({
            ...prev,
            [departureDateIso]:
              err?.message || 'CatBoost API could not generate a prediction for this date.',
          }));
        }
        return null;
      } finally {
        inFlightKeysRef.current.delete(cacheKey);
        setLoadingDates((prev) => {
          if (!prev[departureDateIso]) return prev;
          const next = { ...prev };
          delete next[departureDateIso];
          return next;
        });
      }
    },
    [
      hasValidRoute,
      todayIso,
      sourceCity,
      destinationCity,
      airline,
      classType,
      predictionsByKey,
      routeContextKey,
      modelStatus,
    ]
  );

  const handleSelectDate = async (isoDate) => {
    setSelectedDate(isoDate);
    setSaveFeedback(null);
    if (!hasValidRoute) return;
    const eligibility = isDateEligibleForCatBoost(todayIso, isoDate);
    if (!eligibility.eligible) return;

    const key = buildPredictionCacheKey({
      sourceCity,
      destinationCity,
      airline,
      classType,
      departureDate: isoDate,
      bookingDate: todayIso,
    });
    if (!predictionsByKey.has(key)) {
      await predictSingleDate(isoDate);
    }
  };

  const handleScanMonth = async () => {
    if (!hasValidRoute || scanningMonth || eligibleMonthCells.length === 0) return;
    const pendingCells = eligibleMonthCells.filter((cell) => {
      const key = buildPredictionCacheKey({
        sourceCity,
        destinationCity,
        airline,
        classType,
        departureDate: cell.iso,
        bookingDate: todayIso,
      });
      return !predictionsByKey.has(key);
    });

    if (pendingCells.length === 0) {
      setSaveFeedback({
        variant: 'info',
        title: 'All eligible dates already predicted',
        message: 'Every eligible departure date in this month already has a cached CatBoost estimate.',
      });
      return;
    }

    scanCancelRef.current = false;
    setScanningMonth(true);
    setSaveFeedback(null);
    const contextAtStart = routeContextKey;
    let completed = 0;

    try {
      for (const cell of pendingCells) {
        if (scanCancelRef.current || activeRouteContextRef.current !== contextAtStart) {
          break;
        }
        setScanProgress({ completed, total: pendingCells.length, currentDate: cell.iso });
        await predictSingleDate(cell.iso);
        completed += 1;
        setScanProgress({ completed, total: pendingCells.length, currentDate: cell.iso });
        if (!scanCancelRef.current && completed < pendingCells.length) {
          await new Promise((r) => window.setTimeout(r, 120));
        }
      }
    } finally {
      setScanningMonth(false);
      setScanProgress(null);
    }
  };

  const handleStopScan = () => {
    scanCancelRef.current = true;
    setScanningMonth(false);
    setScanProgress(null);
  };

  const handleSwapCities = () => {
    setSourceCity(destinationCity);
    setDestinationCity(sourceCity);
  };

  const savedFingerprints = useMemo(
    () => new Set(savedPredictions.map((item) => buildSavedEstimateFingerprint(item))),
    [savedPredictions]
  );

  const isSelectedAlreadySaved = useMemo(() => {
    if (!selectedEntry) return false;
    return savedFingerprints.has(buildSavedEstimateFingerprint(selectedEntry));
  }, [selectedEntry, savedFingerprints]);

  const handleSavePrediction = (entry) => {
    if (!entry) return;
    const fp = buildSavedEstimateFingerprint(entry);
    if (savedFingerprints.has(fp)) {
      setSaveFeedback({
        variant: 'info',
        title: 'Already saved',
        message: 'This CatBoost fare prediction is already in your Saved Predictions list.',
      });
      return;
    }

    const nextRecord = {
      id: `EST-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
      savedAt: new Date().toISOString(),
    };
    const nextList = [nextRecord, ...savedPredictions];
    setSavedPredictions(nextList);
    setStoredData(STORAGE_KEYS.ESTIMATES, nextList);
    setSaveFeedback({
      variant: 'success',
      title: 'Prediction saved',
      message: `Saved estimate for ${entry.source_city} → ${entry.destination_city} (${entry.departureDate}).`,
    });
  };

  const handleRemoveSaved = (id) => {
    const nextList = savedPredictions.filter((item) => item.id !== id);
    setSavedPredictions(nextList);
    setStoredData(STORAGE_KEYS.ESTIMATES, nextList);
  };

  const handleClearAllSaved = () => {
    setSavedPredictions([]);
    setStoredData(STORAGE_KEYS.ESTIMATES, []);
  };

  const activeVersion = healthData?.model_version || null;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
            <CalendarDays className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-[#172033]">Fare Calendar & Price Intelligence</h1>
              {modelStatus === 'connected' && (
                <Badge variant="success" dot>
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  CatBoost Connected{activeVersion ? ` · v${activeVersion}` : ''}
                </Badge>
              )}
              {modelStatus === 'connecting' && (
                <Badge variant="warning">
                  <Clock className="w-3 h-3 animate-spin" aria-hidden="true" />
                  Connecting
                </Badge>
              )}
              {modelStatus === 'unavailable' && (
                <Badge variant="error">
                  <AlertCircle className="w-3 h-3" aria-hidden="true" />
                  API Unavailable
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#64748B] mt-0.5">
              Compare CatBoost Regressor fare estimates across eligible departure dates (1–49 days ahead).
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={RefreshCw}
          disabled={modelStatus === 'connecting'}
          onClick={() => checkStatus(true)}
        >
          Recheck API
        </Button>
      </div>

      {healthError && modelStatus === 'unavailable' && (
        <Notification
          variant="error"
          title="CatBoost API Unavailable"
          message={healthError}
          action={
            <Button type="button" variant="danger" size="sm" onClick={() => checkStatus(true)}>
              Retry Connection
            </Button>
          }
        />
      )}

      {saveFeedback && (
        <Notification
          variant={saveFeedback.variant}
          title={saveFeedback.title}
          message={saveFeedback.message}
          onDismiss={() => setSaveFeedback(null)}
        />
      )}

      {scanProgress && (
        <Notification
          variant="info"
          title="Generating CatBoost calendar predictions"
          message={`Completed ${scanProgress.completed} of ${scanProgress.total} eligible dates for ${sourceCity} → ${destinationCity}.`}
        />
      )}

      {/* Route & Preference Controls */}
      <Card
        title="Route & Travel Parameters"
        subtitle="Uses AI Fare Estimator defaults (Morning → Afternoon, One Stop, 3.75 hrs)"
        action={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={ArrowLeftRight}
            onClick={handleSwapCities}
          >
            Swap Cities
          </Button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Select
            label="Source City"
            required
            value={sourceCity}
            onChange={(e) => setSourceCity(e.target.value)}
            options={[{ value: '', label: 'Select Source City...' }, ...CATBOOST_CITIES]}
          />
          <Select
            label="Destination City"
            required
            value={destinationCity}
            onChange={(e) => setDestinationCity(e.target.value)}
            options={[{ value: '', label: 'Select Destination City...' }, ...CATBOOST_CITIES]}
          />
          <Select
            label="Airline (Optional)"
            value={airline}
            onChange={(e) => setAirline(e.target.value)}
            options={CATBOOST_AIRLINES}
          />
          <Select
            label="Travel Class (Optional)"
            value={classType}
            onChange={(e) => setClassType(e.target.value)}
            options={CATBOOST_CLASSES}
          />
        </div>

        {!hasRouteSelected && (
          <div className="mt-3">
            <Notification
              variant="warning"
              title="No route selected"
              message="Choose both a Source City and a Destination City to unlock CatBoost calendar predictions."
            />
          </div>
        )}

        {hasSameCities && (
          <div className="mt-3">
            <Notification
              variant="error"
              title="Invalid route"
              message="Source City and Destination City must be different."
            />
          </div>
        )}
      </Card>

      {/* Main Calendar + Selected Date Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2">
          <FareCalendarGrid
            hasValidRoute={hasValidRoute}
            periodLabel={periodLabel}
            monthCells={monthCells}
            todayIso={todayIso}
            bookingDate={todayIso}
            sourceCity={sourceCity}
            destinationCity={destinationCity}
            airline={airline}
            classType={classType}
            selectedDate={selectedDate}
            predictionsByKey={predictionsByKey}
            loadingDates={loadingDates}
            errorsByDate={errorsByDate}
            tiersByDate={tiersByDate}
            scanningMonth={scanningMonth}
            eligibleMonthCount={eligibleMonthCells.length}
            onPrevMonth={() =>
              setCursorMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
              )
            }
            onTodayMonth={() => {
              const now = new Date();
              setCursorMonth(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
            onNextMonth={() =>
              setCursorMonth(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
              )
            }
            onSelectDate={handleSelectDate}
            onScanMonth={handleScanMonth}
            onStopScan={handleStopScan}
          />
        </div>

        <div>
          <SelectedDateDetailsCard
            hasValidRoute={hasValidRoute}
            sourceCity={sourceCity}
            destinationCity={destinationCity}
            airline={airline}
            classType={classType}
            duration={DEFAULT_ADVANCED_PREFERENCES.duration}
            stops={DEFAULT_ADVANCED_PREFERENCES.stops}
            bookingDate={todayIso}
            selectedDate={selectedDate}
            selectedEntry={selectedEntry}
            tierInfo={selectedDate ? tiersByDate.get(selectedDate) : null}
            isLoading={Boolean(selectedDate && loadingDates[selectedDate])}
            cellError={selectedDate ? errorsByDate[selectedDate] : null}
            isAlreadySaved={isSelectedAlreadySaved}
            onPredictSelectedDate={predictSingleDate}
            onSavePrediction={handleSavePrediction}
          />
        </div>
      </div>

      {/* Fare Comparison & Booking Window Insights */}
      <FareComparisonPanel
        predictionsList={activeRoutePredictions}
        comparison={comparison}
        insights={insights}
        selectedDate={selectedDate}
        compareDate={compareDate}
        onChangeCompareDate={setCompareDate}
        onSelectInsightDate={(iso) => setSelectedDate(iso)}
      />

      {/* Saved Predictions */}
      <SavedPredictionsSection
        savedPredictions={savedPredictions}
        onRemoveSaved={handleRemoveSaved}
        onClearAllSaved={handleClearAllSaved}
      />
    </div>
  );
}
