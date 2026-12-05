/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calculator,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  SlidersHorizontal,
  MapPin,
  Calendar,
  ArrowLeftRight,
  RotateCcw,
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
  predictAirfare,
} from '../../../services/predictionService';
import { getCachedSettings } from '../../../services/settingsService';
import { CATBOOST_PROJECT_LINKS } from './catboostReportExport';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CITIES,
  CATBOOST_CLASSES,
  CATBOOST_STOPS,
  CATBOOST_TIMES,
  DEFAULT_ADVANCED_PREFERENCES,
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
  buildPlannerPredictionContext,
  setTransientPlannerPredictionContext,
} from '../../pranay/event-planning/predictionContext';
import FareResultCard from './FareResultCard';

export default function FareEstimatorPage() {
  const navigate = useNavigate();
  const [modelStatus, setModelStatus] = useState('connecting'); // 'connected' | 'connecting' | 'unavailable'
  const [healthData, setHealthData] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [modelInfoError, setModelInfoError] = useState(null);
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

  const [loading, setLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [submittedSnapshot, setSubmittedSnapshot] = useState(null);
  const [predictionMeta, setPredictionMeta] = useState(null);
  const [predictionError, setPredictionError] = useState(null);

  const checkStatus = useCallback(async (force = false) => {
    setModelStatus('connecting');
    setHealthError(null);
    setModelInfoError(null);

    const health = await checkCatBoostHealth({ force });
    setHealthData(health);

    if (health.connected && health.model_loaded) {
      setModelStatus('connected');
      try {
        const info = await fetchModelInfo();
        setModelInfo(info);
      } catch (err) {
        setModelInfo(null);
        setModelInfoError(err.message || 'Unable to load model metadata from upstream API.');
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
    setDepartureTime(prefs.defaultDepartureTime || DEFAULT_ADVANCED_PREFERENCES.departureTime);
    setArrivalTime(prefs.defaultArrivalTime || DEFAULT_ADVANCED_PREFERENCES.arrivalTime);
    setDuration(prefs.defaultDuration || DEFAULT_ADVANCED_PREFERENCES.duration);
    setStops(prefs.defaultStops || DEFAULT_ADVANCED_PREFERENCES.stops);
    setClassType(prefs.defaultTravelClass || DEFAULT_ADVANCED_PREFERENCES.classType);
    setBookingDate(today);
    setPredictionError(null);
  };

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

    setPredictionError(null);
    setLoading(true);
    setPredictionResult(null);

    const payload = buildCatBoostPredictionPayload({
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
    });

    try {
      const result = await predictAirfare(payload);
      const now = new Date();
      setPredictionResult(result);
      setSubmittedSnapshot(payload);
      setPredictionMeta({
        departureDate,
        bookingDate,
        predictedAtIso: now.toISOString(),
        predictedAt: now.toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      });
      if (modelStatus !== 'connected') {
        checkStatus(true);
      }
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

  const activeVersion = modelInfo?.model_version || healthData?.model_version || null;
  const activeModelName = modelInfo?.model_name || healthData?.model_name || 'CatBoost Regressor';

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
              Estimate domestic Indian airfare instantly using the connected CatBoost prediction model.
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

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Simplified Primary Inputs + Collapsible Advanced Preferences */}
        <div className="lg:col-span-2 space-y-6">
          <Card
            title="Quick Fare Estimation"
            subtitle="Choose your route and departure date to estimate airfare with smart Air India defaults"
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
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2.5 transition-colors hover:border-[#CBD5E1]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    Origin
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
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2.5 transition-colors hover:border-[#CBD5E1]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    Destination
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
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2.5 transition-colors hover:border-[#CBD5E1]">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                    <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center">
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

              {/* Collapsible Advanced Travel Preferences */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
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
                        {formatCatBoostLabel(airline)} · {classType} · {formatCatBoostLabel(stops)} ·{' '}
                        {duration} hrs · {formatCatBoostLabel(departureTime)} →{' '}
                        {formatCatBoostLabel(arrivalTime)}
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
                        All advanced parameters are optional and pre-filled with validated CatBoost defaults.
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      <Select
                        label="Airline"
                        size="sm"
                        value={airline}
                        onChange={(e) => setAirline(e.target.value)}
                        options={CATBOOST_AIRLINES}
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
                        helperText="Default: 3.75 hrs (0.1 – 48 hrs)"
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
                            ? `Auto-computed lead window: ${daysLeft} days`
                            : 'Used to compute lead window (1–49 days)'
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
                {loading ? 'Predicting Fare...' : 'PREDICT FARE'}
              </Button>
            </form>
          </Card>
        </div>

        {/* Right: Prediction Result + Model Metadata + Links */}
        <div className="space-y-6">
          <FareResultCard
            predictionResult={predictionResult}
            submittedSnapshot={submittedSnapshot}
            predictionMeta={predictionMeta}
            modelInfo={modelInfo}
            activeModelName={activeModelName}
            onPlanTrip={handlePlanThisTrip}
          />

          <Card title="Model Information" subtitle="Live metadata from /api/fare/model-info">
            {modelInfo ? (
              <div className="space-y-2 text-xs text-[#172033] mt-2">
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Model Name:</span>
                  <span className="font-semibold">{modelInfo.model_name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Version:</span>
                  <span className="font-semibold">v{modelInfo.model_version}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Algorithm:</span>
                  <span className="font-semibold">{modelInfo.algorithm}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Iterations / Depth:</span>
                  <span className="font-semibold">
                    {modelInfo.iterations} / {modelInfo.depth}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Learning Rate:</span>
                  <span className="font-semibold">{modelInfo.learning_rate}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Currency:</span>
                  <span className="font-semibold">{modelInfo.currency}</span>
                </div>

                {modelInfo.evaluation_metrics && (
                  <div className="pt-2 border-b border-[#E2E8F0] pb-2">
                    <span className="block text-[11px] font-semibold text-[#64748B] mb-1.5">
                      Evaluation Metrics (Test Set)
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#F6F8FC] rounded-lg px-2.5 py-1.5 border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">R² Score</span>
                        <span className="font-bold text-[#172033]">
                          {modelInfo.evaluation_metrics.R2}
                        </span>
                      </div>
                      <div className="bg-[#F6F8FC] rounded-lg px-2.5 py-1.5 border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">MAE</span>
                        <span className="font-bold text-[#172033]">
                          ₹{modelInfo.evaluation_metrics.MAE}
                        </span>
                      </div>
                      <div className="bg-[#F6F8FC] rounded-lg px-2.5 py-1.5 border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">RMSE</span>
                        <span className="font-bold text-[#172033]">
                          ₹{modelInfo.evaluation_metrics.RMSE}
                        </span>
                      </div>
                      <div className="bg-[#F6F8FC] rounded-lg px-2.5 py-1.5 border border-[#E2E8F0]">
                        <span className="text-[10px] text-[#64748B] block">MAPE</span>
                        <span className="font-bold text-[#172033]">
                          {modelInfo.evaluation_metrics.MAPE}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {Array.isArray(modelInfo.features) && modelInfo.features.length > 0 && (
                  <div className="pt-1">
                    <span className="block text-[11px] font-semibold text-[#64748B] mb-1.5">
                      Supported Features ({modelInfo.features.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {modelInfo.features.map((feat) => (
                        <span
                          key={feat}
                          className="px-2 py-0.5 bg-[#F6F8FC] border border-[#E2E8F0] rounded text-[10px] font-mono text-[#172033]"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : modelInfoError ? (
              <p className="text-xs text-[#DC2626] mt-2">{modelInfoError}</p>
            ) : (
              <p className="text-xs text-[#64748B] mt-2">
                {modelStatus === 'connecting'
                  ? 'Loading model metadata from deployed CatBoost API...'
                  : 'Model metadata unavailable until upstream connects.'}
              </p>
            )}
          </Card>

          <Card
            title="CatBoost Deployment Links"
            subtitle="Official live API endpoints & model repository"
          >
            <ul className="space-y-2 mt-2 text-xs">
              {CATBOOST_PROJECT_LINKS.map((link) => (
                <li
                  key={link.url}
                  className="flex items-center justify-between gap-2 py-1.5 border-b border-[#E2E8F0] last:border-0"
                >
                  <span className="font-medium text-[#172033]">{link.label}</span>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-medium shrink-0"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
