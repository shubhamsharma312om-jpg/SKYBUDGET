/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Globe, Info, Route } from 'lucide-react';
import { Badge, Button } from '../../../design-system';
import {
  addDaysToIso,
  getLocalTodayIso,
} from '../../shubham/fare-estimator/fareEstimatorDefaults';
import { optimizeSightseeingRoute } from '../../india-explorer/services/routingService';
import {
  HUB_BY_CODE,
  buildDefaultLegFlightConfig,
  createDefaultJourneyState,
  validateAndAnalyzeJourney,
} from '../services/journeyValidation';
import {
  computeJourneySummary,
  estimateMultiCityFlightFares,
} from '../services/journeyPlannerService';
import {
  buildIntelligentDayWiseItinerary,
  computeAutoDayOffsetsForCity,
} from '../services/itineraryBuilderService';
import {
  computeFullJourneyBudget,
  createDefaultHospitalityBudgetState,
} from '../services/budgetEstimatorService';
import {
  computeMultiCityTransportBudget,
  createDefaultTransportBudgetState,
} from '../services/transportEstimatorService';
import {
  computeAttractionTicketsBudget,
  computeMiscellaneousBudget,
  createDefaultExtrasBudgetState,
} from '../services/extrasEstimatorService';
import JourneyBuilderCard from '../components/JourneyBuilderCard';
import FlightEstimatesSection from '../components/FlightEstimatesSection';
import CitySightseeingPlannerSection from '../components/CitySightseeingPlannerSection';
import TransportBudgetSection from '../components/TransportBudgetSection';
import JourneyTimelineSection from '../components/JourneyTimelineSection';
import MultiCityJourneyMap from '../components/MultiCityJourneyMap';
import AccommodationBudgetSection from '../components/AccommodationBudgetSection';
import FoodBudgetSection from '../components/FoodBudgetSection';
import CityBudgetBreakdownSection from '../components/CityBudgetBreakdownSection';
import ExtrasBudgetSection from '../components/ExtrasBudgetSection';
import JourneyBudgetDashboardSection from '../components/JourneyBudgetDashboardSection';

let stopCounter = 100;
function makeStopId(prefix = 'stop') {
  stopCounter += 1;
  return `${prefix}-${Date.now()}-${stopCounter}`;
}

function buildPresetJourney(presetId) {
  const today = getLocalTodayIso();
  if (presetId === 'two-city') {
    const d1 = addDaysToIso(today, 7);
    const d2 = addDaysToIso(today, 10);
    return {
      bookingDate: today,
      travellers: 2,
      includeOriginSightseeing: true,
      originStartDate: d1,
      includeReturn: true,
      returnDate: d2,
      finalCityStayEndDate: d2,
      returnFlightConfig: {
        airline: 'Indigo',
        classType: 'Economy',
        stops: 'zero',
        departureTime: 'Evening',
        arrivalTime: 'Night',
        duration: '2.25',
        flight: '6E-506',
      },
      stops: [
        { stopId: makeStopId('orig'), cityCode: 'HYD', departureDate: null, flightConfig: null },
        {
          stopId: makeStopId('dest'),
          cityCode: 'DEL',
          departureDate: d1,
          flightConfig: buildDefaultLegFlightConfig(HUB_BY_CODE.HYD, HUB_BY_CODE.DEL),
        },
      ],
    };
  }

  if (presetId === 'six-city') {
    const codes = ['HYD', 'DEL', 'BOM', 'BLR', 'CCU', 'MAA'];
    const stops = codes.map((code, idx) => {
      if (idx === 0) {
        return { stopId: makeStopId('orig'), cityCode: code, departureDate: null, flightConfig: null };
      }
      return {
        stopId: makeStopId('dest'),
        cityCode: code,
        departureDate: addDaysToIso(today, 5 + (idx - 1) * 3),
        flightConfig: buildDefaultLegFlightConfig(
          HUB_BY_CODE[codes[idx - 1]],
          HUB_BY_CODE[code]
        ),
      };
    });
    const endIso = addDaysToIso(today, 20);
    return {
      bookingDate: today,
      travellers: 4,
      includeOriginSightseeing: false,
      originStartDate: addDaysToIso(today, 5),
      includeReturn: true,
      returnDate: endIso,
      finalCityStayEndDate: endIso,
      returnFlightConfig: {
        airline: 'Air_India',
        classType: 'Economy',
        stops: 'zero',
        departureTime: 'Evening',
        arrivalTime: 'Night',
        duration: '1.50',
        flight: 'AI-542',
      },
      stops,
    };
  }

  return createDefaultJourneyState(today);
}

export default function MultiCityJourneyPlannerPage() {
  const navigate = useNavigate();

  const [journey, setJourney] = useState(() => createDefaultJourneyState());
  const [flightPredictionState, setFlightPredictionState] = useState({
    estimating: false,
    health: null,
    estimatesByLegId: {},
    totalEstimatedAirfare: null,
    estimatedCount: 0,
    unavailableCount: 0,
    allEstimated: false,
    dirty: false,
  });

  const [activeStopId, setActiveStopId] = useState('stop-dest-2');
  const [selectedAttractionsByStopId, setSelectedAttractionsByStopId] = useState({});
  const [cityRoutesByStopId, setCityRoutesByStopId] = useState({});
  const [cityPaceByStopId, setCityPaceByStopId] = useState({});
  const [cityStartTimeByStopId, setCityStartTimeByStopId] = useState({});
  const [attractionDayOffsetByStopId, setAttractionDayOffsetByStopId] = useState({});
  const [focusCityRequest, setFocusCityRequest] = useState(null);
  const [cityOptimizingByStopId, setCityOptimizingByStopId] = useState({});
  const [cityRouteErrorByStopId, setCityRouteErrorByStopId] = useState({});
  const [budgetState, setBudgetState] = useState(() =>
    createDefaultHospitalityBudgetState()
  );
  const [transportState, setTransportState] = useState(() =>
    createDefaultTransportBudgetState()
  );
  const [extrasState, setExtrasState] = useState(() =>
    createDefaultExtrasBudgetState()
  );
  const [maxAvailableBudget, setMaxAvailableBudget] = useState('');

  const sightseeingSectionRef = useRef(null);
  const predictAbortRef = useRef(null);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      predictAbortRef.current?.abort();
    };
  }, []);

  const validationResult = useMemo(
    () => validateAndAnalyzeJourney(journey),
    [journey]
  );

  useEffect(() => {
    if (!validationResult.cityWindows.some((cw) => cw.stopId === activeStopId)) {
      setActiveStopId(validationResult.cityWindows[0]?.stopId || '');
    }
  }, [validationResult.cityWindows, activeStopId]);

  const markFaresDirty = useCallback(() => {
    setFlightPredictionState((prev) =>
      Object.keys(prev.estimatesByLegId).length > 0 ? { ...prev, dirty: true } : prev
    );
  }, []);

  const handleChangeOriginCity = useCallback(
    (cityCode) => {
      setJourney((prev) => ({
        ...prev,
        stops: prev.stops.map((s, idx) =>
          idx === 0 ? { ...s, cityCode } : s
        ),
      }));
      if (journey.stops[0]?.stopId) {
        const originId = journey.stops[0].stopId;
        setSelectedAttractionsByStopId((prev) => ({ ...prev, [originId]: [] }));
        setCityRoutesByStopId((prev) => {
          const next = { ...prev };
          delete next[originId];
          return next;
        });
      }
      markFaresDirty();
    },
    [journey.stops, markFaresDirty]
  );

  const handleUpdateDestinationStop = useCallback(
    (stopId, patch) => {
      setJourney((prev) => ({
        ...prev,
        stops: prev.stops.map((s) => {
          if (s.stopId !== stopId) return s;
          if (patch.cityCode && patch.cityCode !== s.cityCode) {
            setSelectedAttractionsByStopId((p) => ({ ...p, [stopId]: [] }));
            setCityRoutesByStopId((r) => {
              const nextR = { ...r };
              delete nextR[stopId];
              return nextR;
            });
            setBudgetState((b) => {
              if (!b.cityOverrides[stopId]) return b;
              const nextOverrides = { ...b.cityOverrides };
              delete nextOverrides[stopId];
              return { ...b, cityOverrides: nextOverrides };
            });
            setTransportState((t) => {
              if (!t.citySettings[stopId]) return t;
              const nextSettings = { ...t.citySettings };
              delete nextSettings[stopId];
              return { ...t, citySettings: nextSettings };
            });
          }
          return { ...s, ...patch };
        }),
      }));
      markFaresDirty();
    },
    [markFaresDirty]
  );

  const handleAddDestination = useCallback(
    (cityCode) => {
      setJourney((prev) => {
        const lastLegDate =
          prev.stops[prev.stops.length - 1]?.departureDate ||
          addDaysToIso(prev.bookingDate || getLocalTodayIso(), 7);
        const suggestedDate = addDaysToIso(lastLegDate, 2) || lastLegDate;
        const newStop = {
          stopId: makeStopId('dest'),
          cityCode,
          departureDate: suggestedDate,
          flightConfig: buildDefaultLegFlightConfig(
            HUB_BY_CODE[prev.stops[prev.stops.length - 1]?.cityCode],
            HUB_BY_CODE[cityCode]
          ),
        };
        const updatedEndDate =
          addDaysToIso(suggestedDate, 2) || prev.finalCityStayEndDate;
        return {
          ...prev,
          stops: [...prev.stops, newStop],
          returnDate: prev.includeReturn ? updatedEndDate : prev.returnDate,
          finalCityStayEndDate: updatedEndDate,
        };
      });
      markFaresDirty();
    },
    [markFaresDirty]
  );

  const handleRemoveDestination = useCallback(
    (stopId) => {
      setJourney((prev) => ({
        ...prev,
        stops: prev.stops.filter((s) => s.stopId !== stopId),
      }));
      setSelectedAttractionsByStopId((prev) => {
        const next = { ...prev };
        delete next[stopId];
        return next;
      });
      setCityRoutesByStopId((prev) => {
        const next = { ...prev };
        delete next[stopId];
        return next;
      });
      setBudgetState((prev) => {
        if (!prev.cityOverrides[stopId]) return prev;
        const nextOverrides = { ...prev.cityOverrides };
        delete nextOverrides[stopId];
        return { ...prev, cityOverrides: nextOverrides };
      });
      setTransportState((prev) => {
        if (!prev.citySettings[stopId]) return prev;
        const nextSettings = { ...prev.citySettings };
        delete nextSettings[stopId];
        return { ...prev, citySettings: nextSettings };
      });
      markFaresDirty();
    },
    [markFaresDirty]
  );

  const handleMoveDestination = useCallback(
    (stopId, delta) => {
      setJourney((prev) => {
        const idx = prev.stops.findIndex((s) => s.stopId === stopId);
        const targetIdx = idx + delta;
        if (idx < 1 || targetIdx < 1 || targetIdx >= prev.stops.length) {
          return prev;
        }
        const nextStops = [...prev.stops];
        const temp = nextStops[idx];
        nextStops[idx] = nextStops[targetIdx];
        nextStops[targetIdx] = temp;
        return { ...prev, stops: nextStops };
      });
      markFaresDirty();
    },
    [markFaresDirty]
  );

  const handleUpdateJourneyField = useCallback(
    (field, value) => {
      setJourney((prev) => ({ ...prev, [field]: value }));
      markFaresDirty();
    },
    [markFaresDirty]
  );

  const handleUpdateReturnFlightConfig = useCallback(
    (patch) => {
      setJourney((prev) => ({
        ...prev,
        returnFlightConfig: {
          ...(prev.returnFlightConfig || {
            airline: 'Indigo',
            classType: 'Economy',
            stops: 'zero',
            departureTime: 'Evening',
            arrivalTime: 'Night',
            duration: '2.25',
            flight: 'AI-505',
          }),
          ...patch,
        },
      }));
      markFaresDirty();
    },
    [markFaresDirty]
  );

  const handleLoadPreset = useCallback((presetId) => {
    predictAbortRef.current?.abort();
    const nextJourney = buildPresetJourney(presetId);
    setJourney(nextJourney);
    setSelectedAttractionsByStopId({});
    setCityRoutesByStopId({});
    setCityStartTimeByStopId({});
    setAttractionDayOffsetByStopId({});
    setCityRouteErrorByStopId({});
    setBudgetState(createDefaultHospitalityBudgetState());
    setTransportState(createDefaultTransportBudgetState());
    setExtrasState(createDefaultExtrasBudgetState());
    setFlightPredictionState({
      estimating: false,
      health: null,
      estimatesByLegId: {},
      totalEstimatedAirfare: null,
      estimatedCount: 0,
      unavailableCount: 0,
      allEstimated: false,
      dirty: false,
    });
    setActiveStopId(nextJourney.stops[1]?.stopId || nextJourney.stops[0]?.stopId || '');
  }, []);

  const handleEstimateFares = useCallback(async () => {
    if (!validationResult.isValid || validationResult.legs.length === 0) {
      return;
    }
    predictAbortRef.current?.abort();
    const controller = new AbortController();
    predictAbortRef.current = controller;

    setFlightPredictionState((prev) => ({ ...prev, estimating: true, dirty: false }));
    try {
      const outcome = await estimateMultiCityFlightFares({
        validationResult,
        signal: controller.signal,
      });
      if (!isMountedRef.current || controller.signal.aborted) return;
      setFlightPredictionState({
        estimating: false,
        ...outcome,
        dirty: false,
      });
    } catch (err) {
      if (!isMountedRef.current || err?.name === 'AbortError') return;
      setFlightPredictionState((prev) => ({ ...prev, estimating: false }));
    }
  }, [validationResult]);

  const handleToggleAttraction = useCallback((stopId, place) => {
    setSelectedAttractionsByStopId((prev) => {
      const list = prev[stopId] || [];
      const exists = list.some((p) => p.id === place.id);
      const nextList = exists ? list.filter((p) => p.id !== place.id) : [...list, place];
      return { ...prev, [stopId]: nextList };
    });
    setCityRouteErrorByStopId((prev) => ({ ...prev, [stopId]: '' }));
  }, []);

  const handleSetAttractionsForStop = useCallback((stopId, places) => {
    setSelectedAttractionsByStopId((prev) => ({ ...prev, [stopId]: places }));
    setCityRouteErrorByStopId((prev) => ({ ...prev, [stopId]: '' }));
  }, []);

  const handleChangeCityPace = useCallback((stopId, pace) => {
    setCityPaceByStopId((prev) => ({ ...prev, [stopId]: pace }));
  }, []);

  const handleChangeCityStartTime = useCallback((stopId, startMinutes) => {
    setCityStartTimeByStopId((prev) => ({ ...prev, [stopId]: startMinutes }));
  }, []);

  const handleAutoRedistributeCity = useCallback((stopId, routeResult, spanDays) => {
    const stops = routeResult?.itineraryStops || [];
    const balancedOffsets = computeAutoDayOffsetsForCity(stops, spanDays);
    setAttractionDayOffsetByStopId((prev) => ({
      ...prev,
      [stopId]: balancedOffsets,
    }));
  }, []);

  const handleMoveAttractionDay = useCallback(
    (stopId, placeId, targetDayOffset, spanDays) => {
      const clamped = Math.min(Math.max(0, targetDayOffset), Math.max(0, spanDays - 1));
      setAttractionDayOffsetByStopId((prev) => ({
        ...prev,
        [stopId]: {
          ...(prev[stopId] || {}),
          [placeId]: clamped,
        },
      }));
    },
    []
  );

  const handleFocusCityOnMap = useCallback((hub) => {
    if (!hub) return;
    setFocusCityRequest({ hub, nonce: Date.now() });
  }, []);

  const handleOptimizeCityRoute = useCallback(
    async (cityWindow, pace = 'balanced') => {
      if (!cityWindow?.hub) return;
      const picks = selectedAttractionsByStopId[cityWindow.stopId] || [];
      if (picks.length === 0) return;

      setCityOptimizingByStopId((prev) => ({ ...prev, [cityWindow.stopId]: true }));
      setCityRouteErrorByStopId((prev) => ({ ...prev, [cityWindow.stopId]: '' }));

      try {
        const result = await optimizeSightseeingRoute({
          cityHub: cityWindow.hub,
          selectedAttractions: picks,
          startTimeMinutes:
            cityStartTimeByStopId[cityWindow.stopId] ||
            cityWindow.recommendedStartMinutes ||
            540,
          maxHours: Math.max(1, cityWindow.availableHours || 8),
          pace,
          forceRecalculate: true,
        });
        if (!isMountedRef.current) return;
        setCityRoutesByStopId((prev) => ({ ...prev, [cityWindow.stopId]: result }));
      } catch (err) {
        if (!isMountedRef.current) return;
        setCityRouteErrorByStopId((prev) => ({
          ...prev,
          [cityWindow.stopId]:
            err?.message || `Unable to optimize local road route for ${cityWindow.cityName}.`,
        }));
      } finally {
        if (isMountedRef.current) {
          setCityOptimizingByStopId((prev) => ({ ...prev, [cityWindow.stopId]: false }));
        }
      }
    },
    [selectedAttractionsByStopId, cityStartTimeByStopId]
  );

  const summary = useMemo(
    () =>
      computeJourneySummary({
        validationResult,
        legEstimatesById: flightPredictionState.estimatesByLegId,
        cityRoutesByStopId,
      }),
    [validationResult, flightPredictionState.estimatesByLegId, cityRoutesByStopId]
  );

  const transportBreakdown = useMemo(
    () =>
      computeMultiCityTransportBudget({
        validationResult,
        cityRoutesByStopId,
        transportState,
      }),
    [validationResult, cityRoutesByStopId, transportState]
  );

  const ticketBreakdown = useMemo(
    () =>
      computeAttractionTicketsBudget({
        validationResult,
        selectedAttractionsByStopId,
        travellers: validationResult.travellers,
        attractionFeeOverrides: extrasState.attractionFeeOverrides,
      }),
    [
      validationResult,
      selectedAttractionsByStopId,
      extrasState.attractionFeeOverrides,
    ]
  );

  const miscBreakdown = useMemo(
    () =>
      computeMiscellaneousBudget({
        travellers: validationResult.travellers,
        extrasState,
      }),
    [validationResult.travellers, extrasState]
  );

  const budgetBreakdown = useMemo(
    () =>
      computeFullJourneyBudget({
        journey,
        validationResult,
        budgetState,
        flightPredictionState,
        cityRoutesByStopId,
        transportBreakdown,
        ticketBreakdown,
        miscBreakdown,
        contingencyPct: extrasState.contingencyPct,
      }),
    [
      journey,
      validationResult,
      budgetState,
      flightPredictionState,
      cityRoutesByStopId,
      transportBreakdown,
      ticketBreakdown,
      miscBreakdown,
      extrasState.contingencyPct,
    ]
  );

  const timelineDays = useMemo(
    () =>
      buildIntelligentDayWiseItinerary({
        validationResult,
        legEstimatesById: flightPredictionState.estimatesByLegId,
        cityRoutesByStopId,
        selectedAttractionsByStopId,
        budgetBreakdown,
        transportBreakdown,
        ticketBreakdown,
        cityStartTimeByStopId,
        cityPaceByStopId,
        attractionDayOffsetByStopId,
      }),
    [
      validationResult,
      flightPredictionState.estimatesByLegId,
      cityRoutesByStopId,
      selectedAttractionsByStopId,
      budgetBreakdown,
      transportBreakdown,
      ticketBreakdown,
      cityStartTimeByStopId,
      cityPaceByStopId,
      attractionDayOffsetByStopId,
    ]
  );

  const handleSetAttractionFeeOverride = useCallback((placeId, rawVal) => {
    setExtrasState((prev) => {
      const next = { ...prev.attractionFeeOverrides };
      if (rawVal === '' || rawVal === null || rawVal === undefined) {
        delete next[placeId];
      } else {
        next[placeId] = rawVal;
      }
      return { ...prev, attractionFeeOverrides: next };
    });
  }, []);

  const handleResetAttractionFeeOverride = useCallback((placeId) => {
    setExtrasState((prev) => {
      const next = { ...prev.attractionFeeOverrides };
      delete next[placeId];
      return { ...prev, attractionFeeOverrides: next };
    });
  }, []);

  const handleUpdateMiscCategory = useCallback((catId, patch) => {
    setExtrasState((prev) => ({
      ...prev,
      miscCategories: {
        ...prev.miscCategories,
        [catId]: {
          ...(prev.miscCategories[catId] || {}),
          ...patch,
        },
      },
    }));
  }, []);

  const handleAddCustomMiscItem = useCallback((item) => {
    setExtrasState((prev) => ({
      ...prev,
      customMiscItems: [
        ...prev.customMiscItems,
        {
          id: `misc-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          label: item.label,
          billingType: item.billingType || 'FIXED_GROUP',
          amount: item.amount ?? '',
        },
      ],
    }));
  }, []);

  const handleUpdateCustomMiscItem = useCallback((itemId, patch) => {
    setExtrasState((prev) => ({
      ...prev,
      customMiscItems: prev.customMiscItems.map((it) =>
        it.id === itemId ? { ...it, ...patch } : it
      ),
    }));
  }, []);

  const handleRemoveCustomMiscItem = useCallback((itemId) => {
    setExtrasState((prev) => ({
      ...prev,
      customMiscItems: prev.customMiscItems.filter((it) => it.id !== itemId),
    }));
  }, []);

  const handleChangeContingencyPct = useCallback((rawVal) => {
    setExtrasState((prev) => ({ ...prev, contingencyPct: rawVal }));
  }, []);

  const handleChangeAccommodationCategory = useCallback((catId) => {
    setBudgetState((prev) => ({ ...prev, accommodationCategory: catId }));
  }, []);

  const handleChangeOccupancy = useCallback((occ) => {
    setBudgetState((prev) => ({ ...prev, occupancyPerRoom: occ }));
  }, []);

  const handleChangeFoodCategory = useCallback((catId) => {
    setBudgetState((prev) => ({ ...prev, foodCategory: catId }));
  }, []);

  const handleChangeMealsPerDay = useCallback((meals) => {
    setBudgetState((prev) => ({ ...prev, mealsPerDay: meals }));
  }, []);

  const handleUpdateCityBudgetOverride = useCallback((stopId, field, rawVal) => {
    setBudgetState((prev) => {
      const prevCity = prev.cityOverrides[stopId] || {};
      const nextCity = { ...prevCity };
      if (rawVal === '' || rawVal === null || rawVal === undefined) {
        delete nextCity[field];
      } else {
        nextCity[field] = rawVal;
      }
      return {
        ...prev,
        cityOverrides: {
          ...prev.cityOverrides,
          [stopId]: nextCity,
        },
      };
    });
  }, []);

  const handleResetCityBudgetField = useCallback((stopId, field) => {
    setBudgetState((prev) => {
      const prevCity = prev.cityOverrides[stopId];
      if (!prevCity || !(field in prevCity)) return prev;
      const nextCity = { ...prevCity };
      delete nextCity[field];
      return {
        ...prev,
        cityOverrides: {
          ...prev.cityOverrides,
          [stopId]: nextCity,
        },
      };
    });
  }, []);

  const handleChangeDefaultTransportMode = useCallback((modeId) => {
    setTransportState((prev) => ({ ...prev, defaultMode: modeId }));
  }, []);

  const handleUpdateCityTransportSetting = useCallback((stopId, field, rawVal) => {
    setTransportState((prev) => {
      const prevCity = prev.citySettings[stopId] || {};
      const nextCity = { ...prevCity };
      if (rawVal === '' || rawVal === null || rawVal === undefined) {
        delete nextCity[field];
      } else {
        nextCity[field] = rawVal;
        if (field === 'mode') {
          // Clear stale custom baseFare/perKmRate when switching mode so new mode defaults apply cleanly
          delete nextCity.baseFare;
          delete nextCity.perKmRate;
        }
      }
      return {
        ...prev,
        citySettings: {
          ...prev.citySettings,
          [stopId]: nextCity,
        },
      };
    });
  }, []);

  const handleResetCityTransportField = useCallback((stopId, field) => {
    setTransportState((prev) => {
      const prevCity = prev.citySettings[stopId];
      if (!prevCity || !(field in prevCity)) return prev;
      const nextCity = { ...prevCity };
      delete nextCity[field];
      return {
        ...prev,
        citySettings: {
          ...prev.citySettings,
          [stopId]: nextCity,
        },
      };
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0F766E] text-[#FFFFFF] flex items-center justify-center shadow-sm shrink-0">
            <Globe className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#142B4A] tracking-tight">
                Multi-City Smart Journey Planner
              </h1>
              <Badge variant="info" size="sm">
                <Route className="w-3 h-3 mr-1 inline" aria-hidden="true" />
                Smart India Explorer · Phases 5–9
              </Badge>
            </div>
            <p className="text-xs text-[#64748B] mt-1 max-w-3xl">
              Plan continuous family itineraries across India&apos;s six connected airport hubs — combining CatBoost airfare estimates, local road sightseeing routes, ground transport costs, and city-by-city accommodation &amp; food budgeting.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/india-explorer')}
          >
            Back to India Explorer
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Compass}
            onClick={() =>
              navigate(
                `/india-explorer/${(HUB_BY_CODE[journey.stops[1]?.cityCode || journey.stops[0]?.cityCode]?.city || 'hyderabad').toLowerCase()}`
              )
            }
          >
            Open City Discovery View
          </Button>
        </div>
      </div>

      {/* Scope Clarity Notice */}
      <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Dedicated Multi-City Planning Workflow:</strong> Uses SKYBUDGET&apos;s deployed CatBoostRegressor API for airfare estimates and Google Places / Google Routes v2 / OSRM for ground sightseeing. Independent from Event Planner, Bookings, and Payment workflows.
        </p>
      </div>

      {/* Step 1 & 2: Multi-City Sequence Builder & Date/Connection Validation */}
      <JourneyBuilderCard
        journey={journey}
        validationResult={validationResult}
        estimatingFares={flightPredictionState.estimating}
        onChangeOriginCity={handleChangeOriginCity}
        onUpdateDestinationStop={handleUpdateDestinationStop}
        onAddDestination={handleAddDestination}
        onRemoveDestination={handleRemoveDestination}
        onMoveDestination={handleMoveDestination}
        onUpdateJourneyField={handleUpdateJourneyField}
        onUpdateReturnFlightConfig={handleUpdateReturnFlightConfig}
        onLoadPreset={handleLoadPreset}
        onEstimateFares={handleEstimateFares}
      />

      {/* Step 6: Interactive Multi-City Journey Map (Flight Arcs + Local Road Polylines) */}
      <MultiCityJourneyMap
        validationResult={validationResult}
        flightPredictionState={flightPredictionState}
        cityRoutesByStopId={cityRoutesByStopId}
        transportBreakdown={transportBreakdown}
        focusCityRequest={focusCityRequest}
      />

      {/* Step 3: CatBoost Flight Estimates Per Leg & Combined */}
      <FlightEstimatesSection
        validationResult={validationResult}
        flightPredictionState={flightPredictionState}
        onRetryEstimates={handleEstimateFares}
      />

      {/* Step 4: City-Wise Attraction Selection & Phase 4 Route Optimization */}
      <div ref={sightseeingSectionRef}>
        <CitySightseeingPlannerSection
          validationResult={validationResult}
          activeStopId={activeStopId}
          onChangeActiveStopId={setActiveStopId}
          selectedAttractionsByStopId={selectedAttractionsByStopId}
          cityRoutesByStopId={cityRoutesByStopId}
          cityPaceByStopId={cityPaceByStopId}
          cityOptimizingByStopId={cityOptimizingByStopId}
          cityRouteErrorByStopId={cityRouteErrorByStopId}
          onToggleAttraction={handleToggleAttraction}
          onSetAttractionsForStop={handleSetAttractionsForStop}
          onChangeCityPace={handleChangeCityPace}
          onOptimizeCityRoute={handleOptimizeCityRoute}
        />
      </div>

      {/* Phase 7: Smart Local Transportation Cost Estimator */}
      <TransportBudgetSection
        transportBreakdown={transportBreakdown}
        onChangeDefaultMode={handleChangeDefaultTransportMode}
        onUpdateCityTransportSetting={handleUpdateCityTransportSetting}
        onResetCityTransportField={handleResetCityTransportField}
        onFocusCitySightseeing={(stopId) => setActiveStopId(stopId)}
      />

      {/* Phase 10: Intelligent Day-Wise Multi-City Itinerary */}
      <JourneyTimelineSection
        timelineDays={timelineDays}
        cityStartTimeByStopId={cityStartTimeByStopId}
        cityPaceByStopId={cityPaceByStopId}
        cityOptimizingByStopId={cityOptimizingByStopId}
        onSelectCityTab={(stopId) => {
          setActiveStopId(stopId);
          sightseeingSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }}
        onChangeCityStartTime={handleChangeCityStartTime}
        onChangeCityPace={handleChangeCityPace}
        onRecalculateCityItinerary={handleOptimizeCityRoute}
        onAutoRedistributeCity={handleAutoRedistributeCity}
        onMoveAttractionDay={handleMoveAttractionDay}
        onRemoveAttraction={handleToggleAttraction}
        onFocusCityOnMap={handleFocusCityOnMap}
      />

      {/* Phase 6: Accommodation Budget Estimator */}
      <AccommodationBudgetSection
        budgetBreakdown={budgetBreakdown}
        onChangeCategory={handleChangeAccommodationCategory}
        onChangeOccupancy={handleChangeOccupancy}
        onUpdateCityOverride={handleUpdateCityBudgetOverride}
        onResetCityField={handleResetCityBudgetField}
      />

      {/* Phase 6: Food Budget Estimator */}
      <FoodBudgetSection
        budgetBreakdown={budgetBreakdown}
        onChangeFoodCategory={handleChangeFoodCategory}
        onChangeMealsPerDay={handleChangeMealsPerDay}
        onUpdateCityOverride={handleUpdateCityBudgetOverride}
        onResetCityField={handleResetCityBudgetField}
      />

      {/* Phase 6: City-Wise Hospitality Comparison */}
      <CityBudgetBreakdownSection budgetBreakdown={budgetBreakdown} />

      {/* Phase 9: Attraction Tickets, Miscellaneous Expenses & Contingency */}
      <ExtrasBudgetSection
        ticketBreakdown={ticketBreakdown}
        miscBreakdown={miscBreakdown}
        contingencyInfo={budgetBreakdown.contingency}
        contingencyPct={extrasState.contingencyPct}
        onSetAttractionFeeOverride={handleSetAttractionFeeOverride}
        onResetAttractionFeeOverride={handleResetAttractionFeeOverride}
        onUpdateMiscCategory={handleUpdateMiscCategory}
        onAddCustomMiscItem={handleAddCustomMiscItem}
        onUpdateCustomMiscItem={handleUpdateCustomMiscItem}
        onRemoveCustomMiscItem={handleRemoveCustomMiscItem}
        onChangeContingencyPct={handleChangeContingencyPct}
      />

      {/* Phase 8 & 9: Smart Complete Journey Financial Dashboard */}
      <JourneyBudgetDashboardSection
        journey={journey}
        validationResult={validationResult}
        summary={summary}
        budgetState={budgetState}
        transportState={transportState}
        budgetBreakdown={budgetBreakdown}
        transportBreakdown={transportBreakdown}
        ticketBreakdown={ticketBreakdown}
        miscBreakdown={miscBreakdown}
        contingencyPct={extrasState.contingencyPct}
        flightPredictionState={flightPredictionState}
        cityRoutesByStopId={cityRoutesByStopId}
        timelineDays={timelineDays}
        maxAvailableBudget={maxAvailableBudget}
        onChangeMaxBudget={setMaxAvailableBudget}
      />
    </div>
  );
}
