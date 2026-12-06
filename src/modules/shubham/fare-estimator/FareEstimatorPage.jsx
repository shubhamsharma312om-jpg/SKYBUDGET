/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calculator,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ChevronDown,
  SlidersHorizontal,
  MapPin,
  Calendar,
  ArrowLeftRight,
  RotateCcw,
  ChevronsUpDown,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Notification,
} from '../../../design-system';
import {
  checkCatBoostHealth,
  fetchModelInfo,
  fetchPredictionHistory,
  predictAirfare,
  seedCachedCatBoostPrediction,
} from '../../../services/predictionService';
import { getCachedSettings } from '../../../services/settingsService';
import { getStoredData, setStoredData, STORAGE_KEYS } from '../../../services/storageService';
import { formatDate } from '../../../shared/utilities/formatters';
import CityRoutePreview from '../../../shared/components/CityRoutePreview';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CITIES,
  CATBOOST_CLASSES,
  CATBOOST_STOPS,
  CATBOOST_TIMES,
  DEFAULT_ADVANCED_PREFERENCES,
  DEFAULT_HIDDEN_FLIGHT,
  DEFAULT_LEAD_DAYS,
  MAX_DAYS_LEFT,
  MIN_DAYS_LEFT,
  addDaysToIso,
  buildCatBoostPredictionPayload,
  calculateDaysLeft,
  formatCatBoostLabel,
  getLocalTodayIso,
  validateEstimatorInputs,
} from './fareEstimatorDefaults';
import {
  buildAirlineComparisonPayloads,
  computeAirlineComparisonSummary,
  buildHistoricalFareIntelligence,
  buildAlternativeDateCandidates,
  summarizeAlternativeDateResults,
  buildAlternativeRouteCandidates,
  summarizeAlternativeRouteResults,
  buildFareExplainabilityData,
} from './fareIntelligenceEngine';
import {
  buildPlannerPredictionContext,
  setTransientPlannerPredictionContext,
} from '../../pranay/event-planning/predictionContext';
import FareResultCard from './FareResultCard';
import {
  buildBookingContextFromPrediction,
  setTransientBookingContext,
} from '../booking/bookingUtils';
import AirlineComparisonSection from './components/AirlineComparisonSection';
import HistoricalFareIntelligenceSection from './components/HistoricalFareIntelligenceSection';
import FareOutlookSection from './components/FareOutlookSection';
import AlternativeDateFinderSection from './components/AlternativeDateFinderSection';
import AlternativeRoutesSection from './components/AlternativeRoutesSection';
import FareExplainabilitySection from './components/FareExplainabilitySection';

export default function FareEstimatorPage() {
  const navigate = useNavigate();
  const [modelStatus, setModelStatus] = useState('connecting'); // 'connected' | 'connecting' | 'unavailable'
  const [healthData, setHealthData] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [healthError, setHealthError] = useState(null);

  // 3 Primary User Inputs
  const [sourceCity, setSourceCity] = useState('Delhi');
  const [destinationCity, setDestinationCity] = useState('Mumbai');
  const [bookingDate, setBookingDate] = useState(() => getLocalTodayIso());
  const [departureDate, setDepartureDate] = useState(() =>
    addDaysToIso(getLocalTodayIso(), DEFAULT_LEAD_DAYS)
  );

  // Collapsible Advanced Travel Preferences (collapsed by default; prefilled from saved Settings)
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [airline, setAirline] = useState(
    () => getCachedSettings().travelPreferences.defaultAirline || DEFAULT_ADVANCED_PREFERENCES.airline
  );
  const [flightNumber, setFlightNumber] = useState(DEFAULT_HIDDEN_FLIGHT);
  const [departureTime, setDepartureTime] = useState(
    () =>
      getCachedSettings().travelPreferences.defaultDepartureTime ||
      DEFAULT_ADVANCED_PREFERENCES.departureTime
  );
  const [arrivalTime, setArrivalTime] = useState(
    () =>
      getCachedSettings().travelPreferences.defaultArrivalTime ||
      DEFAULT_ADVANCED_PREFERENCES.arrivalTime
  );
  const [duration, setDuration] = useState(
    () =>
      getCachedSettings().travelPreferences.defaultDuration || DEFAULT_ADVANCED_PREFERENCES.duration
  );
  const [stops, setStops] = useState(
    () => getCachedSettings().travelPreferences.defaultStops || DEFAULT_ADVANCED_PREFERENCES.stops
  );
  const [classType, setClassType] = useState(
    () =>
      getCachedSettings().travelPreferences.defaultTravelClass ||
      DEFAULT_ADVANCED_PREFERENCES.classType
  );

  // Primary Prediction State
  const [loading, setLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [submittedSnapshot, setSubmittedSnapshot] = useState(null);
  const [predictionMeta, setPredictionMeta] = useState(null);
  const [predictionError, setPredictionError] = useState(null);

  // Previous prediction reference & staged alternative selection notice (Sections 8 & 10)
  const [previousPredictionRef, setPreviousPredictionRef] = useState(null);
  const [stagedSelectionNotice, setStagedSelectionNotice] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  // Independent Collapsible Section Visibility (expanding/collapsing never triggers network calls)
  const [openSections, setOpenSections] = useState({
    airlineComparison: true,
    historicalIntelligence: true,
    fareOutlook: true,
    alternativeDates: true,
    alternativeRoutes: false,
    explainability: false,
  });

  // Section 4: Airline Comparison State
  const [airlineRows, setAirlineRows] = useState([]);
  const [airlineLoading, setAirlineLoading] = useState(false);

  // Section 5 & 6: Historical Fare Intelligence & Outlook State
  const [serverHistoryRecords, setServerHistoryRecords] = useState([]);
  const [localSavedEstimates, setLocalSavedEstimates] = useState(() => {
    const stored = getStoredData(STORAGE_KEYS.ESTIMATES, []);
    return Array.isArray(stored) ? stored : [];
  });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [savingCarriersToHistory, setSavingCarriersToHistory] = useState(false);

  // Section 7: Smart Alternative Date Finder State
  const [dateWindowRadius, setDateWindowRadius] = useState(3);
  const [dateRows, setDateRows] = useState([]);
  const [dateLoading, setDateLoading] = useState(false);

  // Section 8: AI Route Alternatives State
  const [routeRows, setRouteRows] = useState([]);
  const [routeLoading, setRouteLoading] = useState(false);

  // AbortController ref to cancel obsolete background comparison requests
  const analysisAbortRef = useRef(null);
  const dateAbortRef = useRef(null);

  const toggleSection = useCallback((sectionKey) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  }, []);

  const expandOrCollapseAll = useCallback((expand) => {
    setOpenSections({
      airlineComparison: expand,
      historicalIntelligence: expand,
      fareOutlook: expand,
      alternativeDates: expand,
      alternativeRoutes: expand,
      explainability: expand,
    });
  }, []);

  const checkStatus = useCallback(async (force = false) => {
    setModelStatus('connecting');
    setHealthError(null);

    const health = await checkCatBoostHealth({ force });
    setHealthData(health);

    if (health.connected && health.model_loaded) {
      setModelStatus('connected');
      try {
        const info = await fetchModelInfo();
        setModelInfo(info);
      } catch {
        setModelInfo(null);
      }
    } else {
      setModelStatus('unavailable');
      setModelInfo(null);
      setHealthError(
        health.error || 'CatBoost upstream service is unreachable or model is not loaded.'
      );
    }
  }, []);

  useEffect(() => {
    checkStatus(false);
    return () => {
      if (analysisAbortRef.current) analysisAbortRef.current.abort();
      if (dateAbortRef.current) dateAbortRef.current.abort();
    };
  }, [checkStatus]);

  const daysLeft = useMemo(
    () => calculateDaysLeft(bookingDate, departureDate),
    [bookingDate, departureDate]
  );

  const minDepartureDate = useMemo(
    () => addDaysToIso(bookingDate, MIN_DAYS_LEFT),
    [bookingDate]
  );

  const maxDepartureDate = useMemo(
    () => addDaysToIso(bookingDate, MAX_DAYS_LEFT),
    [bookingDate]
  );

  const bookingWindowHint = useMemo(() => {
    if (daysLeft === null) return 'Select a valid departure date';
    if (daysLeft < 0) return 'Invalid: departure date is before booking date';
    if (daysLeft < MIN_DAYS_LEFT) return `Minimum ${MIN_DAYS_LEFT} day ahead required`;
    if (daysLeft > MAX_DAYS_LEFT) {
      return `${daysLeft} days ahead (max ${MAX_DAYS_LEFT} days supported)`;
    }
    return `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} before departure`;
  }, [daysLeft]);

  const isBookingWindowInvalid =
    daysLeft === null || daysLeft < MIN_DAYS_LEFT || daysLeft > MAX_DAYS_LEFT;

  const handleSwapCities = () => {
    setSourceCity(destinationCity);
    setDestinationCity(sourceCity);
    setPredictionError(null);
  };

  const handleResetAdvanced = () => {
    const today = getLocalTodayIso();
    const prefs = getCachedSettings().travelPreferences;
    setAirline(prefs.defaultAirline || DEFAULT_ADVANCED_PREFERENCES.airline);
    setFlightNumber(DEFAULT_HIDDEN_FLIGHT);
    setDepartureTime(prefs.defaultDepartureTime || DEFAULT_ADVANCED_PREFERENCES.departureTime);
    setArrivalTime(prefs.defaultArrivalTime || DEFAULT_ADVANCED_PREFERENCES.arrivalTime);
    setDuration(prefs.defaultDuration || DEFAULT_ADVANCED_PREFERENCES.duration);
    setStops(prefs.defaultStops || DEFAULT_ADVANCED_PREFERENCES.stops);
    setClassType(prefs.defaultTravelClass || DEFAULT_ADVANCED_PREFERENCES.classType);
    setBookingDate(today);
    setPredictionError(null);
  };

  // Load genuine historical prediction records from FastAPI (/api/fare/history) and local storage
  const loadHistoricalIntelligence = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const historyRes = await fetchPredictionHistory();
      const serverList = Array.isArray(historyRes?.predictions) ? historyRes.predictions : [];
      setServerHistoryRecords(serverList);
    } catch {
      // Keep existing serverHistoryRecords if fetch fails
    } finally {
      const localList = getStoredData(STORAGE_KEYS.ESTIMATES, []);
      setLocalSavedEstimates(Array.isArray(localList) ? localList : []);
      setHistoryLoading(false);
    }
  }, []);

  // Part 2: Run Airline-wise Predicted Fare Comparison (changes ONLY airline parameter)
  const executeAirlineComparison = useCallback(
    async (baseSnapshot, primaryResult, activeModelInfo, signal) => {
      const items = buildAirlineComparisonPayloads(baseSnapshot, activeModelInfo);
      const initialRows = items.map((item) => {
        if (item.isSelectedAirline && typeof primaryResult?.predicted_price === 'number') {
          return {
            ...item,
            status: 'completed',
            predictedFare: primaryResult.predicted_price,
            error: null,
          };
        }
        return {
          ...item,
          status: 'loading',
          predictedFare: null,
          error: null,
        };
      });

      setAirlineRows(initialRows);
      setAirlineLoading(true);

      await Promise.all(
        initialRows.map(async (row) => {
          if (row.status === 'completed') return;
          try {
            const res = await predictAirfare(row.payload, {
              recordHistory: false,
              useCache: true,
              signal,
              origin: 'airline_comparison',
            });
            if (signal?.aborted) return;
            setAirlineRows((prev) =>
              prev.map((r) =>
                r.airlineCode === row.airlineCode
                  ? {
                      ...r,
                      status: 'completed',
                      predictedFare: res.predicted_price,
                      error: null,
                    }
                  : r
              )
            );
          } catch (err) {
            if (signal?.aborted || err?.name === 'AbortError') return;
            setAirlineRows((prev) =>
              prev.map((r) =>
                r.airlineCode === row.airlineCode
                  ? {
                      ...r,
                      status: 'unavailable',
                      predictedFare: null,
                      error: err?.message || 'Prediction unavailable',
                    }
                  : r
              )
            );
          }
        })
      );

      if (!signal?.aborted) {
        setAirlineLoading(false);
      }
    },
    []
  );

  // Part 4: Run Smart Alternative Date Finder (changes ONLY departureDate -> days_left within 1..49)
  const executeAlternativeDateScan = useCallback(
    async (baseBookingDate, baseDepartureDate, baseSnapshot, primaryResult, radius, signal) => {
      const candidates = buildAlternativeDateCandidates({
        bookingDate: baseBookingDate,
        departureDate: baseDepartureDate,
        submittedSnapshot: baseSnapshot,
        windowRadius: radius,
      });

      const initialRows = candidates.map((cand) => {
        if (!cand.isEligible) {
          return {
            ...cand,
            status: 'out_of_range',
            predictedFare: null,
            error: cand.outOfRangeReason,
          };
        }
        if (cand.isOriginalDate && typeof primaryResult?.predicted_price === 'number') {
          return {
            ...cand,
            status: 'completed',
            predictedFare: primaryResult.predicted_price,
            error: null,
          };
        }
        return {
          ...cand,
          status: 'loading',
          predictedFare: null,
          error: null,
        };
      });

      setDateRows(initialRows);
      setDateLoading(true);

      await Promise.all(
        initialRows.map(async (row) => {
          if (!row.isEligible || row.status === 'completed') return;
          try {
            const res = await predictAirfare(row.payload, {
              recordHistory: false,
              useCache: true,
              signal,
              origin: 'date_comparison',
            });
            if (signal?.aborted) return;
            setDateRows((prev) =>
              prev.map((r) =>
                r.departureDate === row.departureDate
                  ? {
                      ...r,
                      status: 'completed',
                      predictedFare: res.predicted_price,
                      error: null,
                    }
                  : r
              )
            );
          } catch (err) {
            if (signal?.aborted || err?.name === 'AbortError') return;
            setDateRows((prev) =>
              prev.map((r) =>
                r.departureDate === row.departureDate
                  ? {
                      ...r,
                      status: 'unavailable',
                      predictedFare: null,
                      error: err?.message || 'Prediction unavailable',
                    }
                  : r
              )
            );
          }
        })
      );

      if (!signal?.aborted) {
        setDateLoading(false);
      }
    },
    []
  );

  // Part 5: Run AI Route Alternatives (evaluates supported domestic city combinations)
  const executeAlternativeRouteScan = useCallback(
    async (baseSnapshot, primaryResult, activeModelInfo, signal) => {
      const candidates = buildAlternativeRouteCandidates({
        submittedSnapshot: baseSnapshot,
        modelInfo: activeModelInfo,
        scope: 'same_origin_and_dest',
      });

      const initialRows = candidates.map((cand) => {
        if (cand.isOriginalRoute && typeof primaryResult?.predicted_price === 'number') {
          return {
            ...cand,
            status: 'completed',
            predictedFare: primaryResult.predicted_price,
            error: null,
          };
        }
        return {
          ...cand,
          status: 'loading',
          predictedFare: null,
          error: null,
        };
      });

      setRouteRows(initialRows);
      setRouteLoading(true);

      await Promise.all(
        initialRows.map(async (row) => {
          if (row.status === 'completed') return;
          try {
            const res = await predictAirfare(row.payload, {
              recordHistory: false,
              useCache: true,
              signal,
              origin: 'route_comparison',
            });
            if (signal?.aborted) return;
            setRouteRows((prev) =>
              prev.map((r) =>
                r.routeKey === row.routeKey
                  ? {
                      ...r,
                      status: 'completed',
                      predictedFare: res.predicted_price,
                      error: null,
                    }
                  : r
              )
            );
          } catch (err) {
            if (signal?.aborted || err?.name === 'AbortError') return;
            setRouteRows((prev) =>
              prev.map((r) =>
                r.routeKey === row.routeKey
                  ? {
                      ...r,
                      status: 'unavailable',
                      predictedFare: null,
                      error: err?.message || 'Prediction unavailable',
                    }
                  : r
              )
            );
          }
        })
      );

      if (!signal?.aborted) {
        setRouteLoading(false);
      }
    },
    []
  );

  // Primary Prediction + Automatic Integrated Intelligence Workflow (Part 7, Section 12)
  const runPrediction = async () => {
    const validationErr = validateEstimatorInputs({
      sourceCity,
      destinationCity,
      bookingDate,
      departureDate,
      duration,
    });
    if (validationErr) {
      setPredictionError(validationErr);
      return;
    }

    const sanitizedFlight = String(flightNumber || DEFAULT_HIDDEN_FLIGHT).trim() || DEFAULT_HIDDEN_FLIGHT;

    // Cancel any obsolete background comparison requests from a previous run
    if (analysisAbortRef.current) {
      analysisAbortRef.current.abort();
    }
    if (dateAbortRef.current) {
      dateAbortRef.current.abort();
    }

    // Preserve previous primary prediction reference if one existed before this new run
    if (predictionResult && submittedSnapshot && predictionMeta) {
      setPreviousPredictionRef({
        sourceCity: submittedSnapshot.source_city,
        destinationCity: submittedSnapshot.destination_city,
        departureDate: predictionMeta.departureDate,
        airline: submittedSnapshot.airline,
        travelClass: submittedSnapshot.class,
        predictedPrice: predictionResult.predicted_price,
      });
    }

    setPredictionError(null);
    setStagedSelectionNotice(null);
    setActionFeedback(null);
    setLoading(true);

    const basePayload = {
      ...buildCatBoostPredictionPayload({
        airline,
        sourceCity,
        destinationCity,
        departureTime,
        arrivalTime,
        stops,
        classType,
        duration,
        bookingDate,
        departureDate,
      }),
      flight: sanitizedFlight,
    };

    try {
      const result = await predictAirfare(basePayload, {
        recordHistory: true,
        departureDate,
        bookingDate,
        origin: 'primary',
      });

      // Seed exact primary prediction into canonical cache for instant reuse across comparisons
      seedCachedCatBoostPrediction(basePayload, result);

      const now = new Date();
      const nextMeta = {
        departureDate,
        bookingDate,
        predictedAtIso: now.toISOString(),
        predictedAt: now.toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      };

      setPredictionResult(result);
      setSubmittedSnapshot(basePayload);
      setPredictionMeta(nextMeta);

      if (modelStatus !== 'connected') {
        checkStatus(true);
      }

      // Automatically initiate all 4 intelligence pipelines independently
      const controller = new AbortController();
      analysisAbortRef.current = controller;

      executeAirlineComparison(basePayload, result, modelInfo, controller.signal);
      executeAlternativeDateScan(
        bookingDate,
        departureDate,
        basePayload,
        result,
        dateWindowRadius,
        controller.signal
      );
      executeAlternativeRouteScan(basePayload, result, modelInfo, controller.signal);
      loadHistoricalIntelligence();
    } catch (err) {
      setPredictionError(
        err.message || 'Failed to generate airfare prediction from the deployed CatBoost model.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    if (loading) return;
    await runPrediction();
  };

  // Re-run only failed airline comparisons
  const handleRetryFailedAirlines = useCallback(async () => {
    if (!submittedSnapshot) return;
    setAirlineLoading(true);
    const failedRows = airlineRows.filter((r) => r.status === 'unavailable');
    setAirlineRows((prev) =>
      prev.map((r) => (r.status === 'unavailable' ? { ...r, status: 'loading', error: null } : r))
    );

    await Promise.all(
      failedRows.map(async (row) => {
        try {
          const res = await predictAirfare(row.payload, {
            recordHistory: false,
            useCache: true,
            origin: 'airline_comparison',
          });
          setAirlineRows((prev) =>
            prev.map((r) =>
              r.airlineCode === row.airlineCode
                ? { ...r, status: 'completed', predictedFare: res.predicted_price, error: null }
                : r
            )
          );
        } catch (err) {
          setAirlineRows((prev) =>
            prev.map((r) =>
              r.airlineCode === row.airlineCode
                ? { ...r, status: 'unavailable', error: err?.message || 'Prediction failed' }
                : r
            )
          );
        }
      })
    );
    setAirlineLoading(false);
  }, [airlineRows, submittedSnapshot]);

  // Handle changing the configurable date search window radius (Section 7)
  const handleChangeDateWindowRadius = useCallback(
    (nextRadius) => {
      setDateWindowRadius(nextRadius);
      if (!submittedSnapshot || !predictionResult || !predictionMeta) return;
      if (dateAbortRef.current) {
        dateAbortRef.current.abort();
      }
      const controller = new AbortController();
      dateAbortRef.current = controller;
      executeAlternativeDateScan(
        predictionMeta.bookingDate,
        predictionMeta.departureDate,
        submittedSnapshot,
        predictionResult,
        nextRadius,
        controller.signal
      );
    },
    [executeAlternativeDateScan, predictionMeta, predictionResult, submittedSnapshot]
  );

  // Re-run only failed alternative date predictions
  const handleRetryFailedDates = useCallback(async () => {
    if (!submittedSnapshot) return;
    setDateLoading(true);
    const failedRows = dateRows.filter((r) => r.isEligible && r.status === 'unavailable');
    setDateRows((prev) =>
      prev.map((r) =>
        r.isEligible && r.status === 'unavailable' ? { ...r, status: 'loading', error: null } : r
      )
    );

    await Promise.all(
      failedRows.map(async (row) => {
        try {
          const res = await predictAirfare(row.payload, {
            recordHistory: false,
            useCache: true,
            origin: 'date_comparison',
          });
          setDateRows((prev) =>
            prev.map((r) =>
              r.departureDate === row.departureDate
                ? { ...r, status: 'completed', predictedFare: res.predicted_price, error: null }
                : r
            )
          );
        } catch (err) {
          setDateRows((prev) =>
            prev.map((r) =>
              r.departureDate === row.departureDate
                ? { ...r, status: 'unavailable', error: err?.message || 'Prediction failed' }
                : r
            )
          );
        }
      })
    );
    setDateLoading(false);
  }, [dateRows, submittedSnapshot]);

  // Re-run only failed alternative route predictions
  const handleRetryFailedRoutes = useCallback(async () => {
    if (!submittedSnapshot) return;
    setRouteLoading(true);
    const failedRows = routeRows.filter((r) => r.status === 'unavailable');
    setRouteRows((prev) =>
      prev.map((r) => (r.status === 'unavailable' ? { ...r, status: 'loading', error: null } : r))
    );

    await Promise.all(
      failedRows.map(async (row) => {
        try {
          const res = await predictAirfare(row.payload, {
            recordHistory: false,
            useCache: true,
            origin: 'route_comparison',
          });
          setRouteRows((prev) =>
            prev.map((r) =>
              r.routeKey === row.routeKey
                ? { ...r, status: 'completed', predictedFare: res.predicted_price, error: null }
                : r
            )
          );
        } catch (err) {
          setRouteRows((prev) =>
            prev.map((r) =>
              r.routeKey === row.routeKey
                ? { ...r, status: 'unavailable', error: err?.message || 'Prediction failed' }
                : r
            )
          );
        }
      })
    );
    setRouteLoading(false);
  }, [routeRows, submittedSnapshot]);

  // Section 8: Alternative Date Selection (never silently overwrites original prediction)
  const handleSelectAlternativeDate = useCallback(
    (nextDepartureDate) => {
      if (!nextDepartureDate) return;
      setDepartureDate(nextDepartureDate);
      setPredictionError(null);
      const nextDaysLeft = calculateDaysLeft(bookingDate, nextDepartureDate);
      setStagedSelectionNotice(
        `Departure date updated to ${formatDate(
          nextDepartureDate
        )} (${nextDaysLeft} days left). Your original prediction (${formatDate(
          predictionMeta?.departureDate || ''
        )}) remains active as your reference until you click Predict Fare.`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [bookingDate, predictionMeta?.departureDate]
  );

  // Section 10: Alternative Route Selection (never silently overwrites original prediction)
  const handleSelectAlternativeRoute = useCallback(
    ({ sourceCity: nextSource, destinationCity: nextDest }) => {
      if (!nextSource || !nextDest) return;
      setSourceCity(nextSource);
      setDestinationCity(nextDest);
      setPredictionError(null);
      setStagedSelectionNotice(
        `Route updated to ${nextSource} → ${nextDest} in the Estimator form. Your original prediction (${
          submittedSnapshot?.source_city || ''
        } → ${
          submittedSnapshot?.destination_city || ''
        }) remains preserved until you click Predict Fare.`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [submittedSnapshot]
  );

  // Airline selection from Section 4 (loads into form, preserves original prediction)
  const handleSelectAirlineInForm = useCallback(
    (nextAirlineCode) => {
      if (!nextAirlineCode) return;
      setAirline(nextAirlineCode);
      setAdvancedOpen(true);
      setPredictionError(null);
      setStagedSelectionNotice(
        `Airline updated to ${formatCatBoostLabel(
          nextAirlineCode
        )} in Advanced Travel Preferences. Your original prediction (${formatCatBoostLabel(
          submittedSnapshot?.airline || ''
        )}) remains preserved until you click Predict Fare.`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [submittedSnapshot]
  );

  // Save current primary prediction to local saved estimates (STORAGE_KEYS.ESTIMATES)
  const handleSaveCurrentPredictionToLocal = useCallback(() => {
    if (!predictionResult || !submittedSnapshot) return;
    const currentStored = getStoredData(STORAGE_KEYS.ESTIMATES, []);
    const list = Array.isArray(currentStored) ? currentStored : [];
    const newEntry = {
      id: `EST-${Date.now()}`,
      savedAt: new Date().toISOString(),
      departureDate: predictionMeta?.departureDate || departureDate,
      bookingDate: predictionMeta?.bookingDate || bookingDate,
      source_city: submittedSnapshot.source_city,
      destination_city: submittedSnapshot.destination_city,
      airline: submittedSnapshot.airline,
      class: submittedSnapshot.class,
      stops: submittedSnapshot.stops,
      duration: submittedSnapshot.duration,
      days_left: submittedSnapshot.days_left,
      predictedPrice: predictionResult.predicted_price,
      predicted_price: predictionResult.predicted_price,
      currency: predictionResult.currency || 'INR',
    };
    const nextList = [newEntry, ...list].slice(0, 60);
    setStoredData(STORAGE_KEYS.ESTIMATES, nextList);
    setLocalSavedEstimates(nextList);
    setActionFeedback({
      variant: 'success',
      title: 'Prediction Saved to Historical Estimates',
      message: `Saved ${submittedSnapshot.source_city} → ${submittedSnapshot.destination_city} (${formatCatBoostLabel(
        submittedSnapshot.airline
      )}) to historical route records.`,
    });
  }, [bookingDate, departureDate, predictionMeta, predictionResult, submittedSnapshot]);

  // Persist genuine evaluated carrier predictions from Section 01 into route history
  const handleSaveEvaluatedCarriersToHistory = useCallback(async () => {
    const completedCarriers = airlineRows.filter(
      (r) => r.status === 'completed' && typeof r.predictedFare === 'number'
    );
    if (completedCarriers.length === 0 || !submittedSnapshot) return;

    setSavingCarriersToHistory(true);
    try {
      const currentStored = getStoredData(STORAGE_KEYS.ESTIMATES, []);
      const list = Array.isArray(currentStored) ? currentStored : [];
      const nowMs = Date.now();

      const addedEntries = completedCarriers.map((r, idx) => ({
        id: `CARRIER-HIST-${nowMs}-${idx}`,
        savedAt: new Date(nowMs - (completedCarriers.length - idx) * 1000).toISOString(),
        departureDate: predictionMeta?.departureDate || departureDate,
        bookingDate: predictionMeta?.bookingDate || bookingDate,
        source_city: submittedSnapshot.source_city,
        destination_city: submittedSnapshot.destination_city,
        airline: r.airlineCode,
        class: submittedSnapshot.class,
        stops: submittedSnapshot.stops,
        duration: submittedSnapshot.duration,
        days_left: submittedSnapshot.days_left,
        predictedPrice: r.predictedFare,
        predicted_price: r.predictedFare,
        currency: 'INR',
      }));

      const nextList = [...addedEntries, ...list].slice(0, 100);
      setStoredData(STORAGE_KEYS.ESTIMATES, nextList);
      setLocalSavedEstimates(nextList);
      setActionFeedback({
        variant: 'success',
        title: 'Carrier Predictions Added to Route History',
        message: `Recorded ${completedCarriers.length} genuine CatBoost carrier predictions for ${submittedSnapshot.source_city} → ${submittedSnapshot.destination_city}. Historical Trends and AI Fare Outlook have been updated.`,
      });
    } finally {
      setSavingCarriersToHistory(false);
    }
  }, [airlineRows, bookingDate, departureDate, predictionMeta, submittedSnapshot]);

  // Phase 16 Integration: Plan This Trip -> Event Planner
  const handlePlanThisTrip = useCallback(() => {
    const predictionContext = buildPlannerPredictionContext({
      predictionResult,
      submittedSnapshot,
      predictionMeta,
    });
    if (!predictionContext) return;
    setTransientPlannerPredictionContext(predictionContext);
    navigate('/events/planning', { state: { predictionContext } });
  }, [navigate, predictionResult, submittedSnapshot, predictionMeta]);

  // Booking Integration: Book This Flight Now -> Flight Booking Flow
  const handleBookThisFlight = useCallback(() => {
    const bookingContext = buildBookingContextFromPrediction({
      predictionResult,
      submittedSnapshot,
      predictionMeta,
    });
    if (!bookingContext) return;
    setTransientBookingContext(bookingContext);
    navigate('/booking', { state: { bookingContext } });
  }, [navigate, predictionResult, submittedSnapshot, predictionMeta]);

  // Derived Intelligence Data for Sections 4–9
  const airlineSummary = useMemo(
    () =>
      computeAirlineComparisonSummary(
        airlineRows,
        submittedSnapshot?.airline || airline,
        predictionResult?.predicted_price ?? null
      ),
    [airline, airlineRows, predictionResult?.predicted_price, submittedSnapshot?.airline]
  );

  const historicalData = useMemo(
    () =>
      buildHistoricalFareIntelligence({
        serverPredictions: serverHistoryRecords,
        localSavedPredictions: localSavedEstimates,
        submittedSnapshot,
        predictionResult,
        predictionMeta,
      }),
    [
      localSavedEstimates,
      predictionMeta,
      predictionResult,
      serverHistoryRecords,
      submittedSnapshot,
    ]
  );

  const dateSummary = useMemo(
    () =>
      summarizeAlternativeDateResults(
        dateRows,
        predictionResult?.predicted_price ?? null
      ),
    [dateRows, predictionResult?.predicted_price]
  );

  const routeSummary = useMemo(
    () =>
      summarizeAlternativeRouteResults(
        routeRows,
        predictionResult?.predicted_price ?? null
      ),
    [predictionResult?.predicted_price, routeRows]
  );

  const explainabilityData = useMemo(
    () =>
      buildFareExplainabilityData({
        submittedSnapshot,
        predictionResult,
        predictionMeta,
        modelInfo,
        airlineSummary,
        dateSummary,
        routeSummary,
      }),
    [
      airlineSummary,
      dateSummary,
      modelInfo,
      predictionMeta,
      predictionResult,
      routeSummary,
      submittedSnapshot,
    ]
  );

  const activeVersion = modelInfo?.model_version || healthData?.model_version || null;
  const activeModelName = modelInfo?.model_name || healthData?.model_name || 'CatBoost Regressor';
  const hasPrimaryPrediction = Boolean(predictionResult && submittedSnapshot);

  return (
    <div
      className={`space-y-6 mx-auto transition-all ${
        hasPrimaryPrediction ? 'max-w-7xl' : 'max-w-6xl'
      }`}
    >
      {/* HEADER: AI Fare Estimator + CatBoost Connection Status + Recheck Status */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
            <Calculator className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-[#172033]">AI Fare Estimator</h1>
              {modelStatus === 'connected' && (
                <Badge variant="success" dot>
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  Connected{activeVersion ? ` · v${activeVersion}` : ''}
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
                  Model Unavailable
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#64748B] mt-0.5">
              Predict domestic Indian airfare and compare carriers, historical trends, alternative dates, and routes using the deployed CatBoost Regressor.
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => checkStatus(true)}
          disabled={modelStatus === 'connecting'}
          icon={RefreshCw}
        >
          Recheck Status
        </Button>
      </div>

      {healthError && modelStatus === 'unavailable' && (
        <Notification
          variant="error"
          title="Model Service Notice"
          message={healthError}
          action={
            <Button variant="danger" size="sm" onClick={() => checkStatus(true)}>
              Retry Connection
            </Button>
          }
        />
      )}

      {actionFeedback && (
        <Notification
          variant={actionFeedback.variant}
          title={actionFeedback.title}
          message={actionFeedback.message}
          onDismiss={() => setActionFeedback(null)}
        />
      )}

      {/* TOP WORKSPACE: SECTION 1 (Quick Fare Estimation) + SECTION 2 (Advanced Travel Preferences) + SECTION 3 (Primary Prediction Result) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Section 1 & Section 2 */}
        <div className={hasPrimaryPrediction ? 'lg:col-span-7' : 'lg:col-span-8'}>
          <Card
            title="Quick Fare Estimation"
            subtitle="Choose your route and departure date to estimate airfare and launch multi-dimensional CatBoost intelligence"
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
            <form onSubmit={handlePredict} className="space-y-5" noValidate>
              {/* 3 Prominent Primary Input Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Source City */}
                <div className="rounded-xl border border-[#DFD8CA] bg-gradient-to-b from-[#FAF7EF] to-[#FFFFFF] p-4 space-y-2.5 transition-all hover:border-[#2563EB]/45 sb-card-surface">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#142B4A]">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] inline-flex items-center justify-center">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    Origin Hub
                  </div>
                  <Select
                    label="Source City"
                    required
                    value={sourceCity}
                    onChange={(e) => {
                      setSourceCity(e.target.value);
                      setPredictionError(null);
                    }}
                    options={CATBOOST_CITIES}
                  />
                </div>

                {/* 2. Destination City */}
                <div className="rounded-xl border border-[#DFD8CA] bg-gradient-to-b from-[#FAF7EF] to-[#FFFFFF] p-4 space-y-2.5 transition-all hover:border-[#2563EB]/45 sb-card-surface">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#142B4A]">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] inline-flex items-center justify-center">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    Destination Hub
                  </div>
                  <Select
                    label="Destination City"
                    required
                    value={destinationCity}
                    onChange={(e) => {
                      setDestinationCity(e.target.value);
                      setPredictionError(null);
                    }}
                    options={CATBOOST_CITIES}
                  />
                </div>

                {/* 3. Departure Date */}
                <div className="rounded-xl border border-[#DFD8CA] bg-gradient-to-b from-[#FAF7EF] to-[#FFFFFF] p-4 space-y-2.5 transition-all hover:border-[#2563EB]/45 sb-card-surface">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#142B4A]">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] inline-flex items-center justify-center">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    Travel Date
                  </div>
                  <Input
                    label="Departure Date"
                    type="date"
                    required
                    min={minDepartureDate || undefined}
                    max={maxDepartureDate || undefined}
                    value={departureDate}
                    error={isBookingWindowInvalid ? bookingWindowHint : undefined}
                    helperText={!isBookingWindowInvalid ? bookingWindowHint : undefined}
                    onChange={(e) => {
                      setDepartureDate(e.target.value);
                      setPredictionError(null);
                    }}
                  />
                </div>
              </div>

              {/* Dynamic City Visual Preview for Selected Route */}
              <CityRoutePreview
                sourceCity={sourceCity}
                destinationCity={destinationCity}
                compact
              />

              {/* SECTION 2: Collapsible Advanced Travel Preferences (Collapsed by Default) */}
              <div className="rounded-xl border border-[#DFD8CA] bg-[#FFFFFF] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={advancedOpen}
                  aria-controls="advanced-travel-preferences-panel"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left bg-[#FFFFFF] hover:bg-[#F6F8FC] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SlidersHorizontal
                      className="w-4 h-4 text-[#2563EB] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-[#172033] block">
                        Advanced Travel Preferences
                      </span>
                      <span className="text-xs text-[#64748B] truncate block">
                        {formatCatBoostLabel(airline)} · {flightNumber || DEFAULT_HIDDEN_FLIGHT} ·{' '}
                        {classType} · {formatCatBoostLabel(stops)} · {duration} hrs ·{' '}
                        {formatCatBoostLabel(departureTime)} → {formatCatBoostLabel(arrivalTime)}
                      </span>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${
                      advancedOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {advancedOpen && (
                  <div
                    id="advanced-travel-preferences-panel"
                    className="px-4 pb-4 pt-3 border-t border-[#E2E8F0] bg-[#F6F8FC]/60 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#64748B]">
                        All advanced parameters are pre-filled with validated CatBoost defaults.
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={RotateCcw}
                        onClick={handleResetAdvanced}
                      >
                        Reset Defaults
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <Select
                        label="Airline"
                        size="sm"
                        value={airline}
                        onChange={(e) => setAirline(e.target.value)}
                        options={CATBOOST_AIRLINES}
                      />

                      <Input
                        label="Flight Number"
                        size="sm"
                        value={flightNumber}
                        onChange={(e) => setFlightNumber(e.target.value)}
                        helperText="Default: AI-505"
                      />

                      <Select
                        label="Travel Class"
                        size="sm"
                        value={classType}
                        onChange={(e) => setClassType(e.target.value)}
                        options={CATBOOST_CLASSES}
                      />

                      <Select
                        label="Number of Stops"
                        size="sm"
                        value={stops}
                        onChange={(e) => setStops(e.target.value)}
                        options={CATBOOST_STOPS}
                      />

                      <Select
                        label="Departure Time"
                        size="sm"
                        value={departureTime}
                        onChange={(e) => setDepartureTime(e.target.value)}
                        options={CATBOOST_TIMES}
                      />

                      <Select
                        label="Arrival Time"
                        size="sm"
                        value={arrivalTime}
                        onChange={(e) => setArrivalTime(e.target.value)}
                        options={CATBOOST_TIMES}
                      />

                      <Input
                        label="Duration (Hours)"
                        size="sm"
                        type="number"
                        step="0.05"
                        min="0.1"
                        max="48"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        helperText="Default: 3.75 hrs (0.1–48)"
                      />

                      <Input
                        label="Booking Date"
                        size="sm"
                        type="date"
                        value={bookingDate}
                        onChange={(e) => {
                          setBookingDate(e.target.value);
                          setPredictionError(null);
                        }}
                        helperText={
                          daysLeft !== null && daysLeft >= 1 && daysLeft <= 49
                            ? `Days left: ${daysLeft}d (1–49d)`
                            : 'Computes days_left (1–49d)'
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {predictionError && (
                <Notification
                  variant="error"
                  title="Prediction input / request error"
                  message={predictionError}
                  action={
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={runPrediction}
                      disabled={loading}
                    >
                      Retry
                    </Button>
                  }
                />
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                icon={Sparkles}
                className="w-full"
              >
                {loading ? 'Predicting Fare...' : 'Predict Fare'}
              </Button>
            </form>
          </Card>
        </div>

        {/* Right: SECTION 3 — Primary Prediction Result */}
        <div className={hasPrimaryPrediction ? 'lg:col-span-5' : 'lg:col-span-4'}>
          <FareResultCard
            predictionResult={predictionResult}
            submittedSnapshot={submittedSnapshot}
            predictionMeta={predictionMeta}
            modelInfo={modelInfo}
            activeModelName={activeModelName}
            onBookFlight={handleBookThisFlight}
            onPlanTrip={handlePlanThisTrip}
            previousPredictionRef={previousPredictionRef}
            stagedSelectionNotice={stagedSelectionNotice}
            onRunStagedPrediction={runPrediction}
            loading={loading}
          />
        </div>
      </div>

      {/* EXPANDED AI FARE INTELLIGENCE WORKSPACE (Sections 4 through 9, rendered after a successful primary prediction) */}
      {hasPrimaryPrediction && (
        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div>
              <h2 className="text-lg font-bold text-[#172033] tracking-tight">
                AI Fare Comparison &amp; Intelligence Workspace
              </h2>
              <p className="text-xs text-[#64748B]">
                All comparisons below are generated exclusively by the deployed CatBoost Regressor model for{' '}
                <strong className="text-[#172033]">
                  {submittedSnapshot.source_city} → {submittedSnapshot.destination_city}
                </strong>{' '}
                ({formatDate(predictionMeta?.departureDate)} · {submittedSnapshot.days_left}d ahead).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={ChevronsUpDown}
                onClick={() => expandOrCollapseAll(true)}
              >
                Expand All
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => expandOrCollapseAll(false)}
              >
                Collapse All
              </Button>
            </div>
          </div>

          {/* SECTION 4: Airline-wise Predicted Fare Comparison */}
          <AirlineComparisonSection
            isOpen={openSections.airlineComparison}
            onToggle={() => toggleSection('airlineComparison')}
            airlineSummary={airlineSummary}
            loading={airlineLoading}
            onRetryFailed={handleRetryFailedAirlines}
            onSelectAirlineInForm={handleSelectAirlineInForm}
            submittedSnapshot={submittedSnapshot}
          />

          {/* SECTION 5: Historical Fare Intelligence */}
          <HistoricalFareIntelligenceSection
            isOpen={openSections.historicalIntelligence}
            onToggle={() => toggleSection('historicalIntelligence')}
            historicalData={historicalData}
            loading={historyLoading}
            onRefreshHistory={loadHistoricalIntelligence}
            onSaveCurrentPredictionToLocal={handleSaveCurrentPredictionToLocal}
            onSaveEvaluatedCarriersToHistory={handleSaveEvaluatedCarriersToHistory}
            submittedSnapshot={submittedSnapshot}
            savingToHistory={savingCarriersToHistory}
          />

          {/* SECTION 6: AI Fare Increase/Decrease Outlook */}
          <FareOutlookSection
            isOpen={openSections.fareOutlook}
            onToggle={() => toggleSection('fareOutlook')}
            outlook={historicalData.outlook}
            onSaveEvaluatedCarriersToHistory={handleSaveEvaluatedCarriersToHistory}
            savingToHistory={savingCarriersToHistory}
          />

          {/* SECTION 7: Smart Alternative Date Finder */}
          <AlternativeDateFinderSection
            isOpen={openSections.alternativeDates}
            onToggle={() => toggleSection('alternativeDates')}
            dateSummary={dateSummary}
            windowRadius={dateWindowRadius}
            onChangeWindowRadius={handleChangeDateWindowRadius}
            loading={dateLoading}
            onRetryFailed={handleRetryFailedDates}
            onSelectAlternativeDate={handleSelectAlternativeDate}
            activeFormDepartureDate={departureDate}
            submittedSnapshot={submittedSnapshot}
          />

          {/* SECTION 8: AI Route Alternatives */}
          <AlternativeRoutesSection
            isOpen={openSections.alternativeRoutes}
            onToggle={() => toggleSection('alternativeRoutes')}
            routeSummary={routeSummary}
            loading={routeLoading}
            onRetryFailed={handleRetryFailedRoutes}
            onSelectAlternativeRoute={handleSelectAlternativeRoute}
            activeFormSourceCity={sourceCity}
            activeFormDestinationCity={destinationCity}
            submittedSnapshot={submittedSnapshot}
          />

          {/* SECTION 9: Why This Fare? */}
          <FareExplainabilitySection
            isOpen={openSections.explainability}
            onToggle={() => toggleSection('explainability')}
            explainabilityData={explainabilityData}
          />
        </div>
      )}
    </div>
  );
}
