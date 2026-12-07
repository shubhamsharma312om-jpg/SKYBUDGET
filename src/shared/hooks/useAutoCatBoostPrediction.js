/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildCatBoostPredictionPayload,
  buildPredictionInputKey,
  validateEstimatorInputs,
} from '../../modules/shubham/fare-estimator/fareEstimatorDefaults';
import { predictAirfare } from '../../services/predictionService';

function validateCompleteFlightInputs(inputs) {
  const baseErr = validateEstimatorInputs({
    sourceCity: inputs.sourceCity,
    destinationCity: inputs.destinationCity,
    bookingDate: inputs.bookingDate,
    departureDate: inputs.departureDate,
    duration: inputs.duration,
  });
  if (baseErr) return baseErr;

  if (!String(inputs.airline || '').trim()) {
    return 'Airline is required for CatBoost prediction.';
  }
  if (!String(inputs.flight || '').trim()) {
    return 'Flight number is required for CatBoost prediction.';
  }
  if (!String(inputs.classType || '').trim()) {
    return 'Travel class is required for CatBoost prediction.';
  }
  if (!String(inputs.stops || '').trim()) {
    return 'Stops value is required for CatBoost prediction.';
  }
  if (!String(inputs.departureTime || '').trim() || !String(inputs.arrivalTime || '').trim()) {
    return 'Departure and arrival time slots are required for CatBoost prediction.';
  }
  return null;
}

/**
 * Shared CatBoost prediction consistency controller.
 * - Supports INHERITED mode (locked context from AI Fare Estimator) and DIRECT mode (auto-predict & auto re-predict).
 * - Synchronously detects stale predictions the instant any model-related input changes.
 * - Protects against out-of-order network responses via sequence numbers + AbortController + key matching.
 * - Never fabricates fares on API failures.
 */
export function useAutoCatBoostPrediction({
  inputs,
  lockedContext = null,
  enabled = true,
  origin = 'primary',
  debounceMs = 320,
}) {
  const isLocked = Boolean(
    lockedContext &&
      lockedContext.prediction_id &&
      typeof lockedContext.predicted_price === 'number' &&
      Number.isFinite(lockedContext.predicted_price)
  );

  const currentInputKey = useMemo(
    () => buildPredictionInputKey(inputs),
    [
      inputs.sourceCity,
      inputs.destinationCity,
      inputs.departureDate,
      inputs.bookingDate,
      inputs.airline,
      inputs.flight,
      inputs.departureTime,
      inputs.arrivalTime,
      inputs.stops,
      inputs.classType,
      inputs.duration,
    ]
  );

  const hasRequiredThreeInputs = Boolean(
    inputs.sourceCity && inputs.destinationCity && inputs.departureDate
  );

  const validationError = useMemo(() => {
    if (isLocked) return null;
    if (!hasRequiredThreeInputs) return null;
    return validateCompleteFlightInputs(inputs);
  }, [isLocked, hasRequiredThreeInputs, inputs]);

  const [verifiedEntry, setVerifiedEntry] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [retryCounter, setRetryCounter] = useState(0);

  const requestSeqRef = useRef(0);
  const latestKeyRef = useRef(currentInputKey);
  const abortRef = useRef(null);

  latestKeyRef.current = currentInputKey;

  useEffect(() => {
    if (isLocked || !enabled) {
      if (abortRef.current) abortRef.current.abort();
      setLoading(false);
      return undefined;
    }

    if (!hasRequiredThreeInputs || validationError) {
      if (abortRef.current) abortRef.current.abort();
      setLoading(false);
      setApiError('');
      return undefined;
    }

    if (verifiedEntry && verifiedEntry.inputKey === currentInputKey) {
      setLoading(false);
      setApiError('');
      return undefined;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }

    const seq = ++requestSeqRef.current;
    const expectedKey = currentInputKey;
    const controller = new AbortController();
    abortRef.current = controller;

    setApiError('');
    setLoading(true);

    const snapshotInputs = { ...inputs };
    const timerId = setTimeout(async () => {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      const payload = buildCatBoostPredictionPayload(snapshotInputs);
      try {
        const result = await predictAirfare(payload, {
          recordHistory: true,
          departureDate: snapshotInputs.departureDate,
          bookingDate: snapshotInputs.bookingDate,
          origin,
          signal: controller.signal,
        });

        if (
          controller.signal.aborted ||
          seq !== requestSeqRef.current ||
          expectedKey !== latestKeyRef.current
        ) {
          return;
        }

        const now = new Date();
        const contextRecord = Object.freeze({
          prediction_id: result.prediction_id || result.id || null,
          input_key: expectedKey,
          source_city: payload.source_city,
          destination_city: payload.destination_city,
          departure_date: snapshotInputs.departureDate,
          booking_date: snapshotInputs.bookingDate,
          days_left: payload.days_left,
          airline: payload.airline,
          flight: result.flight || payload.flight,
          departure_time: payload.departure_time,
          arrival_time: payload.arrival_time,
          class: payload.class,
          stops: payload.stops,
          duration: payload.duration,
          predicted_price: result.predicted_price,
          currency: result.currency || 'INR',
          model: result.model || 'CatBoost Regressor',
          model_version:
            result.model_version !== undefined && result.model_version !== null
              ? String(result.model_version)
              : '2.0',
          predicted_at: result.predicted_at || now.toISOString(),
          predicted_at_display: now.toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
          route: result.route || `${payload.source_city} to ${payload.destination_city}`,
          source_module: origin,
        });

        setVerifiedEntry({
          inputKey: expectedKey,
          context: contextRecord,
        });
        setApiError('');
        setLoading(false);
      } catch (err) {
        if (
          controller.signal.aborted ||
          err?.name === 'AbortError' ||
          seq !== requestSeqRef.current ||
          expectedKey !== latestKeyRef.current
        ) {
          return;
        }
        setApiError(
          err?.message || 'Unable to generate CatBoost airfare prediction. Please retry.'
        );
        setLoading(false);
      }
    }, debounceMs);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [
    isLocked,
    enabled,
    hasRequiredThreeInputs,
    validationError,
    currentInputKey,
    retryCounter,
    origin,
    debounceMs,
  ]);

  const retry = useCallback(() => {
    setVerifiedEntry(null);
    setApiError('');
    setRetryCounter((c) => c + 1);
  }, []);

  const activeContext = useMemo(() => {
    if (isLocked) return lockedContext;
    if (verifiedEntry && verifiedEntry.inputKey === currentInputKey && !apiError && !loading) {
      return verifiedEntry.context;
    }
    return null;
  }, [isLocked, lockedContext, verifiedEntry, currentInputKey, apiError, loading]);

  const isStale = Boolean(
    !isLocked &&
      verifiedEntry &&
      verifiedEntry.inputKey !== currentInputKey
  );

  const isValid = Boolean(
    activeContext &&
      activeContext.prediction_id &&
      typeof activeContext.predicted_price === 'number' &&
      Number.isFinite(activeContext.predicted_price) &&
      activeContext.predicted_price > 0 &&
      !loading &&
      !validationError &&
      !apiError
  );

  const status = isLocked
    ? 'verified'
    : !hasRequiredThreeInputs
    ? 'incomplete'
    : validationError
    ? 'invalid_inputs'
    : loading
    ? 'loading'
    : apiError
    ? 'error'
    : isValid
    ? 'verified'
    : 'stale';

  return {
    mode: isLocked ? 'INHERITED' : 'DIRECT',
    isLocked,
    status,
    isValid,
    isStale,
    hasRequiredThreeInputs,
    loading,
    error: apiError || validationError || '',
    validationError: validationError || '',
    apiError: apiError || '',
    inputKey: currentInputKey,
    predictionContext: activeContext,
    previousContext: !isLocked && isStale ? verifiedEntry?.context || null : null,
    retry,
  };
}
