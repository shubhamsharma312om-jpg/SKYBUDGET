/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Compass,
  ArrowLeft,
  Calculator,
  User,
  Users,
  Save,
  X,
  CheckCircle2,
  ArrowRight,
  Plane,
  FileText,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Film,
} from 'lucide-react';
import AmbientVideo from '../../../shared/components/AmbientVideo';
import CityRoutePreview from '../../../shared/components/CityRoutePreview';
import { SKYBUDGET_MEDIA } from '../../../shared/constants/mediaAssets';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  Notification,
  Modal,
} from '../../../design-system';
import { AIRPORTS } from '../../../shared/constants/airports';
import { createEvent, fetchPassengers } from '../../../services/travelApiService';
import { createBooking } from '../../../services/bookingsService';
import { getCachedSettings } from '../../../services/settingsService';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  CATBOOST_STOPS,
  DEFAULT_ADVANCED_PREFERENCES,
  formatCatBoostLabel,
} from '../../shubham/fare-estimator/fareEstimatorDefaults';
import {
  EVENT_STATUS_OPTIONS,
  GROUP_EVENT_TYPE_OPTIONS,
} from '../events/components/eventStatusUtils';
import PassengerFormModal from '../../sai/travellers/components/PassengerFormModal';
import PlannerStepper from './components/PlannerStepper';
import PredictionSummaryCard from './components/PredictionSummaryCard';
import PlannerPassengersStep from './components/PlannerPassengersStep';
import PlannerPassengerDetailsModal from './components/PlannerPassengerDetailsModal';
import PlannerFareSummaryStep from './components/PlannerFareSummaryStep';
import PlannerBudgetOverviewStep from './components/PlannerBudgetOverviewStep';
import PlannerReviewAndSaveStep from './components/PlannerReviewAndSaveStep';
import EventQuotationModal from './components/EventQuotationModal';
import { computeFareSummaryIntelligence } from './fareSummaryUtils';
import {
  computeEventBudgetIntelligence,
  createEmptyCategoryAllocations,
} from './budgetPlannerUtils';
import {
  PLANNER_STEPS,
  clearTransientPlannerPredictionContext,
  formatINRPrecise,
  getTransientPlannerPredictionContext,
  normalizeIncomingPredictionContext,
} from './predictionContext';

function buildAutoIndividualEventName(sourceCity, destinationCity, departureDate) {
  if (!sourceCity || !destinationCity) return 'Individual Travel Plan';
  const base = `${sourceCity} to ${destinationCity} Trip`;
  return departureDate ? `${base} (${departureDate})` : base;
}

export default function EventPlanningPage() {
  const location = useLocation();
  const navigate = useNavigate();

  // Original prediction context preserved in state so editing event details, managing passengers, or configuring discounts/budgets never alters it
  const [predictionContext, setPredictionContext] = useState(() => {
    const fromRoute = normalizeIncomingPredictionContext(location.state?.predictionContext);
    if (fromRoute) return fromRoute;
    return normalizeIncomingPredictionContext(getTransientPlannerPredictionContext());
  });

  const [activeStepId, setActiveStepId] = useState(1);
  const [showDestinationShowcase, setShowDestinationShowcase] = useState(true);

  // Step 1 — Event Information & Prefilled Flight Details State
  const [travelType, setTravelType] = useState('INDIVIDUAL');
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('Individual');
  const [organizerName, setOrganizerName] = useState('');
  const [status, setStatus] = useState('Planned');
  const [sourceCity, setSourceCity] = useState(() => predictionContext?.source_city || 'Delhi');
  const [destinationCity, setDestinationCity] = useState(
    () => predictionContext?.destination_city || 'Mumbai'
  );
  const [departureDate, setDepartureDate] = useState(
    () => predictionContext?.departure_date || ''
  );
  const [returnDate, setReturnDate] = useState('');

  // Prefilled Flight Parameters (Airline, Travel Class, Flight Duration, Stops)
  const [airline, setAirline] = useState(
    () =>
      predictionContext?.airline ||
      getCachedSettings().travelPreferences.defaultAirline ||
      DEFAULT_ADVANCED_PREFERENCES.airline
  );
  const [travelClass, setTravelClass] = useState(
    () =>
      predictionContext?.class ||
      getCachedSettings().travelPreferences.defaultTravelClass ||
      DEFAULT_ADVANCED_PREFERENCES.classType
  );
  const [flightDuration, setFlightDuration] = useState(() =>
    predictionContext?.duration !== null && predictionContext?.duration !== undefined
      ? String(predictionContext.duration)
      : getCachedSettings().travelPreferences.defaultDuration ||
        DEFAULT_ADVANCED_PREFERENCES.duration
  );
  const [stops, setStops] = useState(
    () =>
      predictionContext?.stops ||
      getCachedSettings().travelPreferences.defaultStops ||
      DEFAULT_ADVANCED_PREFERENCES.stops
  );

  const [eventDescription, setEventDescription] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');

  // Step 2 — Passenger Management, Ticket Count & Seat Preference State
  const [allPassengers, setAllPassengers] = useState([]);
  const [loadingPassengers, setLoadingPassengers] = useState(true);
  const [passengerLoadError, setPassengerLoadError] = useState('');
  const [selectedPassengers, setSelectedPassengers] = useState([]);
  const [ticketCountInput, setTicketCountInput] = useState('1');
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [passengerBanner, setPassengerBanner] = useState(null);

  // Passenger Modals State (Create / Edit / View Profile)
  const [isPassengerFormOpen, setIsPassengerFormOpen] = useState(false);
  const [editingPassenger, setEditingPassenger] = useState(null);
  const [viewingPassenger, setViewingPassenger] = useState(null);

  // Step 3 — Fare Summary & User-Provided Discount + Additional Charges State
  const [manualFareInput, setManualFareInput] = useState('');
  const [useManualFareOverride, setUseManualFareOverride] = useState(false);
  const [discountType, setDiscountType] = useState('NONE');
  const [discountScope, setDiscountScope] = useState('PER_PASSENGER');
  const [discountValueInput, setDiscountValueInput] = useState('');
  const [discountLabelInput, setDiscountLabelInput] = useState('');
  const [additionalChargesInput, setAdditionalChargesInput] = useState('0');
  const [additionalChargesLabelInput, setAdditionalChargesLabelInput] = useState('');

  // Step 4 — Complete Event Budget Planner State (Phase 19)
  const [totalEventBudgetInput, setTotalEventBudgetInput] = useState('');
  const [budgetNameInput, setBudgetNameInput] = useState('');
  const [categoryInputs, setCategoryInputs] = useState(createEmptyCategoryAllocations);
  const [airfareManuallyEdited, setAirfareManuallyEdited] = useState(false);
  const [confirmOverAllocation, setConfirmOverAllocation] = useState(false);

  // Collapsible Step 1 Secondary Sections (collapsed by default)
  const [flightContextOpen, setFlightContextOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  // Payment & Receipt State
  const [paymentMethod, setPaymentMethod] = useState('UPI / QR');
  const [demoPaymentStatus, setDemoPaymentStatus] = useState('Not Paid');
  const [savedEventBooking, setSavedEventBooking] = useState(null);

  // Quotation Modal State
  const [isQuotationModalOpen, setIsQuotationModalOpen] = useState(false);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);

  // Submission / Feedback State & In-Flight Lock to prevent duplicate event creation
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedEvent, setSavedEvent] = useState(null);
  const saveInFlightRef = useRef(false);

  // Load existing passengers from TiDB via FastAPI on mount
  const loadPassengersDirectory = useCallback(async () => {
    setLoadingPassengers(true);
    setPassengerLoadError('');
    try {
      const list = await fetchPassengers({ sort_by: 'passenger_code', sort_dir: 'asc' });
      setAllPassengers(Array.isArray(list) ? list : []);
    } catch (err) {
      setPassengerLoadError(
        err?.message || 'Unable to load passengers from TiDB Cloud.'
      );
    } finally {
      setLoadingPassengers(false);
    }
  }, []);

  useEffect(() => {
    loadPassengersDirectory();
  }, [loadPassengersDirectory]);

  // Sync if user arrives with a fresh navigation state from AI Fare Estimator
  useEffect(() => {
    const incoming = normalizeIncomingPredictionContext(location.state?.predictionContext);
    if (!incoming) return;
    setPredictionContext(incoming);
    setUseManualFareOverride(false);
    setSourceCity(incoming.source_city);
    setDestinationCity(incoming.destination_city);
    setDepartureDate(incoming.departure_date || '');
    if (incoming.airline) setAirline(incoming.airline);
    if (incoming.class) setTravelClass(incoming.class);
    if (incoming.duration !== null && incoming.duration !== undefined) {
      setFlightDuration(String(incoming.duration));
    }
    if (incoming.stops) setStops(incoming.stops);
    setActiveStepId(1);
    setSavedEvent(null);
    setFormError('');
  }, [location.state]);

  const cityOptions = useMemo(() => {
    const base = AIRPORTS.map((airport) => ({
      value: airport.city,
      label: `${airport.city} (${airport.code})`,
    }));
    const seen = new Set(base.map((item) => item.value));
    [
      sourceCity,
      destinationCity,
      predictionContext?.source_city,
      predictionContext?.destination_city,
    ].forEach((city) => {
      if (city && !seen.has(city)) {
        base.push({ value: city, label: city });
        seen.add(city);
      }
    });
    return base;
  }, [sourceCity, destinationCity, predictionContext]);

  const handleTravelTypeChange = (nextType) => {
    setFormError('');
    setTravelType(nextType);
    if (nextType === 'INDIVIDUAL') {
      setEventType('Individual');
      setOrganizerName('');
      if (selectedPassengers.length > 1) {
        const kept = selectedPassengers[0];
        setSelectedPassengers([kept]);
        setPassengerBanner({
          variant: 'info',
          title: 'Switched to Individual Travel (1 passenger maximum)',
          message: `Individual travel events support 1 traveller. Kept ${kept.full_name} (${kept.passenger_code}) as the assigned traveller.`,
        });
      }
    } else {
      setEventType((prev) => (prev === 'Individual' ? 'Corporate' : prev));
    }
  };

  // Passenger selection handlers (Step 2)
  const handleSelectPassenger = useCallback(
    (passenger) => {
      if (!passenger || !passenger.id) return;
      const targetId = Number(passenger.id);

      setSelectedPassengers((prev) => {
        const alreadyExists = prev.some((p) => Number(p.id) === targetId);
        if (alreadyExists) {
          setPassengerBanner({
            variant: 'warning',
            title: 'Duplicate assignment prevented',
            message: `${passenger.full_name} (${passenger.passenger_code || `#${passenger.id}`}) is already assigned to this event.`,
          });
          return prev;
        }

        if (travelType === 'INDIVIDUAL') {
          if (prev.length >= 1) {
            setPassengerBanner({
              variant: 'info',
              title: 'Individual traveller updated',
              message: `Replaced previous selection with ${passenger.full_name} (${passenger.passenger_code || `#${passenger.id}`}). Individual events allow 1 passenger.`,
            });
          } else {
            setPassengerBanner({
              variant: 'success',
              title: 'Individual traveller selected',
              message: `${passenger.full_name} (${passenger.passenger_code || `#${passenger.id}`}) assigned to this individual trip.`,
            });
          }
          return [passenger];
        }

        setPassengerBanner({
          variant: 'success',
          title: 'Passenger added to group roster',
          message: `${passenger.full_name} (${passenger.passenger_code || `#${passenger.id}`}) added. Total selected: ${prev.length + 1}.`,
        });
        return [...prev, passenger];
      });
    },
    [travelType]
  );

  const handleRemovePassenger = useCallback((passengerId) => {
    const targetId = Number(passengerId);
    setSelectedPassengers((prev) => {
      const removed = prev.find((p) => Number(p.id) === targetId);
      const next = prev.filter((p) => Number(p.id) !== targetId);
      if (removed) {
        setPassengerBanner({
          variant: 'info',
          title: 'Passenger removed from event',
          message: `${removed.full_name} (${removed.passenger_code || `#${removed.id}`}) was removed from this unsaved event roster.`,
        });
      }
      return next;
    });
  }, []);

  const handleToggleSelectFromProfile = useCallback(
    (passenger) => {
      if (!passenger?.id) return;
      const exists = selectedPassengers.some((p) => Number(p.id) === Number(passenger.id));
      if (exists) {
        handleRemovePassenger(passenger.id);
      } else {
        handleSelectPassenger(passenger);
      }
    },
    [selectedPassengers, handleRemovePassenger, handleSelectPassenger]
  );

  const handleClearSelectedPassengers = useCallback(() => {
    setSelectedPassengers([]);
    setPassengerBanner({
      variant: 'info',
      title: 'Event passenger selection cleared',
      message: 'All passengers have been unassigned from this unsaved event.',
    });
  }, []);

  const handlePassengerSavedInTiDB = useCallback(
    (savedPassenger, message) => {
      if (!savedPassenger || !savedPassenger.id) return;
      const savedId = Number(savedPassenger.id);
      const wasEdit = Boolean(editingPassenger?.id);

      setAllPassengers((prev) => {
        const exists = prev.some((p) => Number(p.id) === savedId);
        if (exists) {
          return prev.map((p) => (Number(p.id) === savedId ? { ...p, ...savedPassenger } : p));
        }
        return [savedPassenger, ...prev];
      });

      if (wasEdit) {
        setSelectedPassengers((prev) =>
          prev.map((p) => (Number(p.id) === savedId ? { ...p, ...savedPassenger } : p))
        );
        setPassengerBanner({
          variant: 'success',
          title: 'Passenger details updated in TiDB',
          message:
            message ||
            `${savedPassenger.full_name} (${savedPassenger.passenger_code}) was updated.`,
        });
      } else {
        setSelectedPassengers((prev) => {
          if (prev.some((p) => Number(p.id) === savedId)) return prev;
          if (travelType === 'INDIVIDUAL') {
            return [savedPassenger];
          }
          return [...prev, savedPassenger];
        });
        setPassengerBanner({
          variant: 'success',
          title: 'New passenger registered & assigned to event',
          message: `${savedPassenger.full_name} (${savedPassenger.passenger_code}) was saved to TiDB and added to this ${
            travelType === 'INDIVIDUAL' ? 'individual trip' : 'group roster'
          }.`,
        });
      }
    },
    [editingPassenger, travelType]
  );

  const handleResetDiscount = useCallback(() => {
    setDiscountType('NONE');
    setDiscountScope('PER_PASSENGER');
    setDiscountValueInput('');
    setDiscountLabelInput('');
  }, []);

  const resolvedEventName = useMemo(
    () =>
      eventName.trim() ||
      buildAutoIndividualEventName(sourceCity, destinationCity, departureDate),
    [eventName, sourceCity, destinationCity, departureDate]
  );

  const effectiveTicketCount = useMemo(() => {
    if (travelType === 'INDIVIDUAL') return 1;
    const parsed = Math.floor(Number(ticketCountInput) || 1);
    return Math.min(200, Math.max(1, parsed, selectedPassengers.length));
  }, [travelType, ticketCountInput, selectedPassengers.length]);

  const handleChangeTicketCount = useCallback((rawVal) => {
    const cleaned = String(rawVal ?? '').replace(/[^\d]/g, '');
    setTicketCountInput(cleaned || '1');
  }, []);

  const handleToggleSeat = useCallback(
    (seatId) => {
      setSelectedSeats((prev) => {
        if (prev.includes(seatId)) {
          return prev.filter((s) => s !== seatId);
        }
        if (prev.length >= effectiveTicketCount) {
          return prev;
        }
        return [...prev, seatId];
      });
    },
    [effectiveTicketCount]
  );

  const handleTrimExcessSeats = useCallback(() => {
    setSelectedSeats((prev) => prev.slice(0, effectiveTicketCount));
  }, [effectiveTicketCount]);

  // Step 3 — Live Fare & Discount Intelligence Calculation (Phase 18)
  const fareIntelligence = useMemo(
    () =>
      computeFareSummaryIntelligence({
        travelType,
        selectedPassengers,
        ticketCount: effectiveTicketCount,
        predictionContext,
        manualFareInput,
        useManualFareOverride,
        discountType,
        discountScope,
        discountValueInput,
        discountLabelInput,
        additionalChargesInput,
        additionalChargesLabelInput,
      }),
    [
      travelType,
      selectedPassengers,
      effectiveTicketCount,
      predictionContext,
      manualFareInput,
      useManualFareOverride,
      discountType,
      discountScope,
      discountValueInput,
      discountLabelInput,
      additionalChargesInput,
      additionalChargesLabelInput,
    ]
  );

  // Step 4 — Live Event Budget Intelligence Calculation (Phase 19)
  const budgetIntelligence = useMemo(
    () =>
      computeEventBudgetIntelligence({
        travelType,
        selectedPassengers,
        fareIntelligence,
        totalEventBudgetInput,
        categoryInputs,
        airfareManuallyEdited,
        confirmOverAllocation,
        budgetNameInput,
      }),
    [
      travelType,
      selectedPassengers,
      fareIntelligence,
      totalEventBudgetInput,
      categoryInputs,
      airfareManuallyEdited,
      confirmOverAllocation,
      budgetNameInput,
    ]
  );

  const handleCategoryAllocationChange = useCallback((catKey, val) => {
    if (catKey === 'airfare') {
      setAirfareManuallyEdited(true);
    }
    setCategoryInputs((prev) => ({
      ...prev,
      [catKey]: val,
    }));
  }, []);

  const handleSyncAirfareFromStep3 = useCallback(() => {
    const step3Final =
      fareIntelligence.hasValidBaseFare && fareIntelligence.finalEstimatedTotal !== null
        ? String(fareIntelligence.finalEstimatedTotal)
        : '';
    setAirfareManuallyEdited(false);
    setCategoryInputs((prev) => ({
      ...prev,
      airfare: step3Final,
    }));
  }, [fareIntelligence]);

  const handleResetBudgetAllocations = useCallback(() => {
    setTotalEventBudgetInput('');
    setBudgetNameInput('');
    setCategoryInputs(createEmptyCategoryAllocations());
    setAirfareManuallyEdited(false);
    setConfirmOverAllocation(false);
  }, []);

  // Structured integration state across all 5 steps
  const plannerState = useMemo(
    () => ({
      currentStep: activeStepId,
      eventDetails: {
        travelType,
        eventName: eventName.trim(),
        resolvedEventName,
        eventType: travelType === 'INDIVIDUAL' ? 'Individual' : eventType,
        organizerName: travelType === 'GROUP' ? organizerName.trim() : '',
        status,
        sourceCity,
        destinationCity,
        departureDate,
        returnDate,
        airline,
        travelClass,
        flightDuration: Number(flightDuration) || null,
        stops,
        predictedFare: predictionContext?.predicted_price ?? null,
        eventDescription: eventDescription.trim(),
        additionalNotes: additionalNotes.trim(),
      },
      passengers: {
        selectedPassengers,
        passengerIds: selectedPassengers.map((p) => Number(p.id)),
        totalPassengerCount: fareIntelligence.passengerCount,
      },
      fareSummary: fareIntelligence,
      budgetOverview: budgetIntelligence,
      predictionContext,
    }),
    [
      activeStepId,
      travelType,
      eventName,
      resolvedEventName,
      eventType,
      organizerName,
      status,
      sourceCity,
      destinationCity,
      departureDate,
      returnDate,
      airline,
      travelClass,
      flightDuration,
      stops,
      eventDescription,
      additionalNotes,
      selectedPassengers,
      fareIntelligence,
      budgetIntelligence,
      predictionContext,
    ]
  );

  const stepOneReady = Boolean(
    sourceCity &&
      destinationCity &&
      sourceCity !== destinationCity &&
      departureDate &&
      (!returnDate || returnDate >= departureDate) &&
      (travelType === 'INDIVIDUAL' || eventName.trim())
  );

  const stepTwoReady = selectedPassengers.length > 0;
  const stepThreeReady =
    fareIntelligence.hasValidBaseFare && fareIntelligence.discountConfiguration.isValid;
  const stepFourReady =
    budgetIntelligence.isBudgetStepValid &&
    (budgetIntelligence.hasConfiguredBudget || budgetIntelligence.totalPlannedExpenditure > 0);

  const hasUnsavedChanges = Boolean(
    !savedEvent &&
      (eventName.trim() ||
        selectedPassengers.length > 0 ||
        manualFareInput.trim() ||
        discountType !== 'NONE' ||
        totalEventBudgetInput.trim() ||
        eventDescription.trim() ||
        additionalNotes.trim())
  );

  const validateStepOneFields = () => {
    if (!sourceCity || !destinationCity) {
      setFormError('Both Source City and Destination City are required.');
      return false;
    }
    if (sourceCity === destinationCity) {
      setFormError('Source City and Destination City must be different.');
      return false;
    }
    if (!departureDate) {
      setFormError('Departure Date is required before continuing.');
      return false;
    }
    if (returnDate && returnDate < departureDate) {
      setFormError('Return Date cannot be earlier than Departure Date.');
      return false;
    }
    if (travelType === 'GROUP' && !eventName.trim()) {
      setFormError('Event Name is required for Group travel events.');
      return false;
    }
    return true;
  };

  const handleProceedToStep2 = () => {
    setFormError('');
    if (!validateStepOneFields()) return;
    setActiveStepId(2);
  };

  const handleProceedToStep3 = () => {
    setFormError('');
    if (!validateStepOneFields()) {
      setActiveStepId(1);
      return;
    }
    if (selectedSeats.length > effectiveTicketCount) {
      setFormError(
        `Selected seat preferences (${selectedSeats.length}) exceed ticket count (${effectiveTicketCount}). Trim excess seats in Step 2 before continuing.`
      );
      return;
    }
    setActiveStepId(3);
  };

  const handleProceedToStep4 = () => {
    setFormError('');
    if (!validateStepOneFields()) {
      setActiveStepId(1);
      return;
    }
    if (
      !fareIntelligence.manualFareValidation.isEmpty &&
      !fareIntelligence.manualFareValidation.isValid
    ) {
      setFormError(fareIntelligence.manualFareValidation.error);
      return;
    }
    if (!fareIntelligence.discountConfiguration.isValid) {
      setFormError(fareIntelligence.discountConfiguration.error);
      return;
    }
    setActiveStepId(4);
  };

  const handleProceedToStep5 = () => {
    setFormError('');
    if (!validateStepOneFields()) {
      setActiveStepId(1);
      return;
    }
    if (!budgetIntelligence.isBudgetStepValid) {
      setFormError(
        budgetIntelligence.overAllocationBlocked
          ? 'Please confirm over-allocation or adjust your Total Event Budget before proceeding to Step 5.'
          : 'Please resolve the invalid budget input fields before proceeding to Step 5.'
      );
      return;
    }
    setActiveStepId(5);
  };

  const executeCancelNavigation = () => {
    setIsCancelConfirmOpen(false);
    clearTransientPlannerPredictionContext();
    if (predictionContext?.source_module === 'ai_fare_estimator') {
      navigate('/fare-estimator');
    } else {
      navigate('/events');
    }
  };

  const handleCancelRequest = () => {
    if (hasUnsavedChanges) {
      setIsCancelConfirmOpen(true);
      return;
    }
    executeCancelNavigation();
  };

  const handleResetPlanner = () => {
    clearTransientPlannerPredictionContext();
    const prefs = getCachedSettings().travelPreferences;
    setPredictionContext(null);
    setTravelType('INDIVIDUAL');
    setEventName('');
    setEventType('Individual');
    setOrganizerName('');
    setStatus('Planned');
    setSourceCity('Delhi');
    setDestinationCity('Mumbai');
    setDepartureDate('');
    setReturnDate('');
    setAirline(prefs.defaultAirline || DEFAULT_ADVANCED_PREFERENCES.airline);
    setTravelClass(prefs.defaultTravelClass || DEFAULT_ADVANCED_PREFERENCES.classType);
    setFlightDuration(prefs.defaultDuration || DEFAULT_ADVANCED_PREFERENCES.duration);
    setStops(prefs.defaultStops || DEFAULT_ADVANCED_PREFERENCES.stops);
    setEventDescription('');
    setAdditionalNotes('');
    setSelectedPassengers([]);
    setTicketCountInput('1');
    setSelectedSeats([]);
    setPassengerBanner(null);
    setManualFareInput('');
    setUseManualFareOverride(false);
    setDiscountType('NONE');
    setDiscountScope('PER_PASSENGER');
    setDiscountValueInput('');
    setDiscountLabelInput('');
    setAdditionalChargesInput('0');
    setAdditionalChargesLabelInput('');
    setTotalEventBudgetInput('');
    setBudgetNameInput('');
    setCategoryInputs(createEmptyCategoryAllocations());
    setAirfareManuallyEdited(false);
    setConfirmOverAllocation(false);
    setFormError('');
    setSavedEvent(null);
    setSavedEventBooking(null);
    setPaymentMethod('UPI / QR');
    setDemoPaymentStatus('Not Paid');
    setFlightContextOpen(false);
    setNotesOpen(false);
    saveInFlightRef.current = false;
    setActiveStepId(1);
  };

  // Build planner_metadata payload for atomic TiDB persistence & quotation snapshots
  const buildPlannerMetadataPayload = useCallback(
    () => ({
      airline,
      travel_class: travelClass,
      flight_duration: Number(flightDuration) || null,
      stops,
      ticket_count: effectiveTicketCount,
      seat_preferences: selectedSeats,
      fare_summary: {
        fareSourceType: fareIntelligence.fareSourceType,
        originalCatBoostFare: fareIntelligence.originalCatBoostFare,
        activeFarePerPassenger: fareIntelligence.activeFarePerPassenger,
        passengerCount: fareIntelligence.passengerCount,
        estimatedTotalGroupFare: fareIntelligence.estimatedTotalGroupFare,
        appliedDiscountPerPassenger: fareIntelligence.appliedDiscountPerPassenger,
        appliedDiscountTotal: fareIntelligence.appliedDiscountTotal,
        effectiveDiscountPercentage: fareIntelligence.effectiveDiscountPercentage,
        additionalChargesAmount: fareIntelligence.additionalChargesAmount,
        additionalChargesLabel: fareIntelligence.additionalChargesLabel,
        finalEstimatedTotal: fareIntelligence.finalEstimatedTotal,
        averageFarePerPassenger: fareIntelligence.averageFarePerPassenger,
        discountConfiguration: fareIntelligence.discountConfiguration,
      },
      budget_overview: {
        budgetName: budgetIntelligence.budgetName,
        totalEventBudget: budgetIntelligence.totalAllocatedEventBudget,
        totalPlannedExpenditure: budgetIntelligence.totalPlannedExpenditure,
        remainingBudget: budgetIntelligence.remainingBudget,
        budgetUtilizationPct: budgetIntelligence.budgetUtilizationPct,
        statusKey: budgetIntelligence.statusKey,
        statusLabel: budgetIntelligence.statusLabel,
        allocations: budgetIntelligence.allocations,
      },
      prediction_context: predictionContext || null,
    }),
    [
      airline,
      travelClass,
      flightDuration,
      stops,
      effectiveTicketCount,
      selectedSeats,
      fareIntelligence,
      budgetIntelligence,
      predictionContext,
    ]
  );

  const handleSaveEvent = async (eOrOpts) => {
    if (eOrOpts && typeof eOrOpts.preventDefault === 'function') {
      eOrOpts.preventDefault();
    }

    // Strict guard against duplicate event creation from repeated clicks
    if (saveInFlightRef.current || submitting || savedEvent) {
      return;
    }

    setFormError('');

    if (!validateStepOneFields()) {
      if (activeStepId !== 1) {
        setActiveStepId(1);
      }
      return;
    }

    if (
      !fareIntelligence.manualFareValidation.isEmpty &&
      !fareIntelligence.manualFareValidation.isValid
    ) {
      setFormError(fareIntelligence.manualFareValidation.error);
      setActiveStepId(3);
      return;
    }

    if (selectedSeats.length > effectiveTicketCount) {
      setFormError(
        `Selected seat preferences (${selectedSeats.length}) exceed ticket count (${effectiveTicketCount}). Please adjust in Step 2.`
      );
      setActiveStepId(2);
      return;
    }

    if (!fareIntelligence.discountConfiguration.isValid) {
      setFormError(
        fareIntelligence.discountConfiguration.error ||
          'Please resolve the invalid discount value in Step 3 — Fare Summary before saving.'
      );
      setActiveStepId(3);
      return;
    }

    if (!fareIntelligence.additionalChargesValidation?.isValid) {
      setFormError(
        fareIntelligence.additionalChargesValidation.error ||
          'Please resolve the invalid additional expense amount in Step 3 before saving.'
      );
      setActiveStepId(3);
      return;
    }

    if (!budgetIntelligence.isBudgetStepValid) {
      setFormError(
        budgetIntelligence.overAllocationBlocked
          ? 'Planned category allocations exceed your Total Event Budget. Please adjust amounts or check the over-allocation confirmation box in Step 4.'
          : 'Please resolve the invalid budget field errors in Step 4 — Budget Overview before saving.'
      );
      setActiveStepId(4);
      return;
    }

    const issueInitialQuotation =
      eOrOpts && typeof eOrOpts === 'object' && 'issueInitialQuotation' in eOrOpts
        ? Boolean(eOrOpts.issueInitialQuotation)
        : true;

    const combinedDescriptionParts = [];
    if (eventDescription.trim()) {
      combinedDescriptionParts.push(eventDescription.trim());
    }
    if (additionalNotes.trim()) {
      combinedDescriptionParts.push(`Additional Notes: ${additionalNotes.trim()}`);
    }

    if (fareIntelligence.hasValidBaseFare) {
      const sourceTag = fareIntelligence.usingCatBoostFare
        ? 'CatBoost Predicted Estimate (Not a Live Ticket Price)'
        : 'User-Entered Manual Airfare';
      const discountSummaryPart = fareIntelligence.hasActiveDiscount
        ? `, User-Provided Discount: -${formatINRPrecise(
            fareIntelligence.appliedDiscountTotal
          )} (${fareIntelligence.effectiveDiscountPercentage}% off${
            fareIntelligence.discountConfiguration.userLabel
              ? ` · ${fareIntelligence.discountConfiguration.userLabel}`
              : ''
          })`
        : '';
      combinedDescriptionParts.push(
        `Fare Summary [${sourceTag}]: Base ${formatINRPrecise(
          fareIntelligence.activeFarePerPassenger
        )}/pax × ${fareIntelligence.passengerCount} pax = ${formatINRPrecise(
          fareIntelligence.estimatedTotalGroupFare
        )}${discountSummaryPart} → Final Estimated Total: ${formatINRPrecise(
          fareIntelligence.finalEstimatedTotal
        )} (${formatINRPrecise(fareIntelligence.averageFarePerPassenger)}/pax).`
      );
    }

    if (
      budgetIntelligence.hasConfiguredBudget ||
      budgetIntelligence.totalPlannedExpenditure > 0
    ) {
      combinedDescriptionParts.push(
        `Budget Plan: Allocated Cap ${formatINRPrecise(
          budgetIntelligence.totalAllocatedEventBudget
        )} | Planned Expenditure ${formatINRPrecise(
          budgetIntelligence.totalPlannedExpenditure
        )} (Airfare: ${formatINRPrecise(
          budgetIntelligence.airfareAllocation
        )}, Other: ${formatINRPrecise(
          budgetIntelligence.additionalPlannedExpenses
        )}) | Remaining: ${formatINRPrecise(budgetIntelligence.remainingBudget)}.`
      );
    }

    const deduplicatedPassengerIds = Array.from(
      new Set(selectedPassengers.map((p) => Number(p.id)).filter((id) => Number.isFinite(id)))
    );

    const payload = {
      travel_type: travelType,
      event_name: resolvedEventName,
      event_type: travelType === 'INDIVIDUAL' ? 'Individual' : eventType,
      organizer_name: travelType === 'GROUP' ? organizerName.trim() || null : null,
      source_city: sourceCity,
      destination_city: destinationCity,
      departure_date: departureDate,
      return_date: returnDate || null,
      passenger_count:
        travelType === 'INDIVIDUAL'
          ? 1
          : Math.max(effectiveTicketCount, deduplicatedPassengerIds.length, 1),
      description:
        combinedDescriptionParts.length > 0 ? combinedDescriptionParts.join('\n\n') : null,
      status,
      planner_metadata: buildPlannerMetadataPayload(),
      generate_initial_quotation: issueInitialQuotation,
    };

    if (travelType === 'INDIVIDUAL') {
      if (deduplicatedPassengerIds.length > 0) {
        payload.passenger_id = deduplicatedPassengerIds[0];
      }
    } else if (deduplicatedPassengerIds.length > 0) {
      payload.passenger_ids = deduplicatedPassengerIds;
    }

    // Create event-linked EVENT budget atomically in the same transaction when Total Event Budget > 0
    if (budgetIntelligence.hasConfiguredBudget) {
      payload.event_budget = {
        budget_name:
          budgetIntelligence.budgetName || `${resolvedEventName} — Event Budget`,
        allocated_amount: budgetIntelligence.totalAllocatedEventBudget,
        currency: 'INR',
      };
    }

    saveInFlightRef.current = true;
    setSubmitting(true);
    try {
      const created = await createEvent(payload);
      clearTransientPlannerPredictionContext();
      setSavedEvent(created);

      // Persist linked booking record for My Bookings & Receipt integration if a valid per-ticket fare exists
      const unitFare =
        fareIntelligence.activeFarePerPassenger ||
        predictionContext?.predicted_price ||
        0;
      if (unitFare > 0 && created?.id) {
        try {
          const paxCount = Math.max(1, Number(created.passenger_count || effectiveTicketCount || 1));
          const additionalBudget = Number(budgetIntelligence.additionalPlannedExpenses || 0);
          const airfareExtra = Number(fareIntelligence.additionalChargesAmount || 0);
          const combinedExtras = Math.round((airfareExtra + additionalBudget) * 100) / 100;

          const bookingPayload = {
            idempotency_key: `evt-bk-${created.id}`,
            save_as_draft: false,
            booking_source: 'EVENT_PLANNER',
            event_id: created.id,
            event_name: created.event_name,
            travel_type: travelType,
            organizer_name:
              organizerName.trim() ||
              selectedPassengers[0]?.full_name ||
              `${created.event_name} Organizer`,
            organizer_email: selectedPassengers[0]?.email || null,
            organizer_phone: selectedPassengers[0]?.phone || null,
            source_city: created.source_city,
            destination_city: created.destination_city,
            departure_date: String(created.departure_date || '').slice(0, 10),
            airline,
            flight_number: predictionContext?.flight || null,
            travel_class: travelClass,
            ticket_count: paxCount,
            seat_preferences: selectedSeats,
            passenger_details: selectedPassengers.map((p) => ({
              passenger_id: p.id,
              full_name: p.full_name,
              email: p.email || null,
              phone: p.phone || null,
              gender: p.gender || null,
            })),
            predicted_fare_per_ticket: fareIntelligence.originalCatBoostFare || null,
            unit_fare_inr: unitFare,
            fare_source_type: fareIntelligence.usingCatBoostFare
              ? 'CATBOOST_PREDICTED'
              : 'USER_ENTERED',
            discount_type: discountType,
            discount_scope: discountScope,
            discount_input_value: Number(discountValueInput) || 0,
            additional_charges_inr: combinedExtras,
            additional_charges_note:
              additionalBudget > 0
                ? 'Trip Charges & Event Budget Allocations'
                : fareIntelligence.additionalChargesLabel || null,
            payment_method: paymentMethod,
            demo_payment_status: demoPaymentStatus,
            receipt_meta: {
              airfare_charges_inr: airfareExtra,
              additional_budget_inr: additionalBudget,
              total_event_budget_inr: budgetIntelligence.totalAllocatedEventBudget || 0,
            },
            prediction_snapshot: predictionContext || null,
          };
          const createdBooking = await createBooking(bookingPayload);
          setSavedEventBooking(createdBooking);
        } catch (bkErr) {
          // Preserve successfully saved event even if booking sync reports an error
          setFormError(
            `Event ${created.event_code} saved to TiDB, but linking booking record encountered an issue: ${
              bkErr?.message || 'Unknown error'
            }`
          );
        }
      }

      loadPassengersDirectory();
    } catch (err) {
      setFormError(err?.message || 'Failed to save event to TiDB Cloud.');
    } finally {
      setSubmitting(false);
      saveInFlightRef.current = false;
    }
  };

  const selectedStepMeta = useMemo(
    () => PLANNER_STEPS.find((step) => step.id === activeStepId) || PLANNER_STEPS[0],
    [activeStepId]
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#172033]">Event Planner</h1>
              <Badge variant="info" size="sm">
                {selectedStepMeta.label}
              </Badge>
              {predictionContext && (
                <Badge variant="success" size="sm" dot>
                  Fare Context Attached
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#64748B] mt-0.5">
              Plan Event Details, Passengers &amp; Seats, Fare Summary, Budget Overview, and Payment &amp; Receipt.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeStepId === 1 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Film}
              onClick={() => setShowDestinationShowcase((prev) => !prev)}
            >
              {showDestinationShowcase ? 'Hide City Reel' : 'Show City Reel'}
            </Button>
          )}
          {savedEvent && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={FileText}
              onClick={() => setIsQuotationModalOpen(true)}
            >
              Generate Quotation ({savedEvent.event_code})
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/events')}
          >
            Back to Events
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Calculator}
            onClick={() => navigate('/fare-estimator')}
          >
            AI Fare Estimator
          </Button>
        </div>
      </div>

      {/* Imported Prediction Context Banner */}
      {predictionContext && !savedEvent && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <Plane className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-[#142B4A] space-y-0.5">
              <p className="font-semibold">
                Flight &amp; fare details populated from{' '}
                {predictionContext.source_module === 'planner_manual_predict'
                  ? 'Event Planner CatBoost check'
                  : 'AI Fare Estimator'}
                : {predictionContext.source_city} → {predictionContext.destination_city} ·{' '}
                <span className="tabular-nums">
                  {formatINRPrecise(predictionContext.predicted_price)}
                </span>{' '}
                ({formatCatBoostLabel(predictionContext.airline)} · {predictionContext.class})
              </p>
              <p className="text-[#475569]">
                CatBoost will not be called again when navigating between steps. No event or budget
                is saved until you explicitly confirm.
              </p>
            </div>
          </div>
          {predictionContext.departure_date && (
            <Badge variant="navy" size="sm">
              {predictionContext.departure_date}
            </Badge>
          )}
        </div>
      )}

      {/* Save Confirmation Banner */}
      {savedEvent && (
        <Notification
          variant="success"
          title={`Event ${savedEvent.event_code} saved to TiDB`}
          message={`"${savedEvent.event_name}" (${savedEvent.source_city} → ${
            savedEvent.destination_city
          }, Departure: ${String(savedEvent.departure_date || '').slice(0, 10)}) has been created with ${
            savedEvent.assigned_passengers_count ?? selectedPassengers.length
          } linked passenger(s)${
            savedEvent.budgets?.length > 0
              ? ` and Event Budget ${savedEvent.budgets[0].budget_code}`
              : ''
          }.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                icon={FileText}
                onClick={() => setIsQuotationModalOpen(true)}
              >
                Open Quotation Generator
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={ArrowRight}
                onClick={() => navigate('/events')}
              >
                View Events Directory
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleResetPlanner}
              >
                Plan Another Event
              </Button>
            </div>
          }
        />
      )}

      {/* Non-obstructive Indian Destinations Exploration Banner (Step 1) */}
      {activeStepId === 1 && showDestinationShowcase && (
        <section
          aria-label="Indian Destinations Travel Showcase"
          className="relative overflow-hidden rounded-2xl border border-[#C9C0AE] bg-[#10233E] shadow-[0_10px_28px_-10px_rgba(14,31,54,0.28)] min-h-[148px] sm:min-h-[164px] flex items-center"
        >
          <AmbientVideo
            src={SKYBUDGET_MEDIA.videos.travelPlaces.src}
            poster={SKYBUDGET_MEDIA.videos.travelPlaces.poster}
            alt={SKYBUDGET_MEDIA.videos.travelPlaces.alt}
            className="absolute inset-0 w-full h-full pointer-events-none"
            preload="metadata"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0A182B]/90 via-[#142B4A]/72 to-[#142B4A]/35"
            aria-hidden="true"
          />
          <div className="relative z-10 w-full px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FAF8F3]/15 backdrop-blur-md border border-[#FCD34D]/35 text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]">
                <Film className="w-3 h-3" aria-hidden="true" />
                Destination Exploration
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-[#FFFFFF] leading-tight">
                Plan Corporate &amp; Individual Travel Across India
              </h2>
              <p className="text-xs text-[#E2E8F0] leading-relaxed">
                Featured corridors spanning Hyderabad, Bangalore, Delhi, Mumbai, Chennai, and Kolkata — dynamically previewed below as you select your route.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDestinationShowcase(false)}
              className="self-start sm:self-end text-[11px] font-semibold text-[#FDE68A] hover:text-white bg-[#0A182B]/60 hover:bg-[#0A182B]/85 border border-white/20 px-3 py-1.5 rounded-lg backdrop-blur-sm transition-colors cursor-pointer shrink-0"
            >
              Hide Showcase
            </button>
          </div>
        </section>
      )}

      {/* 5-Step Progress Stepper */}
      <PlannerStepper
        activeStepId={activeStepId}
        onSelectStep={setActiveStepId}
        stepOneReady={stepOneReady || Boolean(savedEvent)}
        stepTwoReady={stepTwoReady || Boolean(savedEvent)}
        stepThreeReady={stepThreeReady || Boolean(savedEvent)}
        stepFourReady={stepFourReady || Boolean(savedEvent)}
        stepFiveCompleted={Boolean(savedEvent)}
        selectedPassengerCount={selectedPassengers.length}
        formattedFinalFare={
          fareIntelligence.hasValidBaseFare
            ? formatINRPrecise(fareIntelligence.finalEstimatedTotal)
            : ''
        }
        formattedTotalBudget={
          budgetIntelligence.hasConfiguredBudget
            ? formatINRPrecise(budgetIntelligence.totalAllocatedEventBudget)
            : ''
        }
      />

      {/* Global Validation Error Banner when triggered outside Step 1 */}
      {formError && activeStepId !== 1 && (
        <Notification
          variant="error"
          title="Event planner validation error"
          message={formError}
          onDismiss={() => setFormError('')}
        />
      )}

      {/* EVENT DETAILS */}
      {activeStepId === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <Card
              title="Event Details"
              subtitle="Configure core itinerary, travel mode, and event details"
              action={
                <Badge variant={travelType === 'GROUP' ? 'info' : 'navy'} size="sm">
                  {travelType === 'GROUP' ? 'Group Travel' : 'Individual Travel'}
                </Badge>
              }
            >
              <form onSubmit={handleSaveEvent} className="space-y-6" noValidate>
                {formError && (
                  <Notification
                    variant="error"
                    title="Event validation error"
                    message={formError}
                    onDismiss={() => setFormError('')}
                  />
                )}

                {/* Travel Type Selection */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                    Travel Type
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleTravelTypeChange('INDIVIDUAL')}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        travelType === 'INDIVIDUAL'
                          ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#172033]">
                          <User className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                          Individual Travel
                        </span>
                        {travelType === 'INDIVIDUAL' && (
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] mt-1">
                        Single-traveller trip (1 passenger). Group and organization details are not
                        required.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTravelTypeChange('GROUP')}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        travelType === 'GROUP'
                          ? 'border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#2563EB]/20'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#172033]">
                          <Users className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                          Group Travel
                        </span>
                        {travelType === 'GROUP' && (
                          <CheckCircle2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] mt-1">
                        Corporate, Family, Friends, Educational, or Other multi-passenger group
                        event.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Core Event Information */}
                <div className="space-y-3.5 pt-1 border-t border-[#E2E8F0]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A] pt-3">
                    Event Information
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label={
                        travelType === 'INDIVIDUAL'
                          ? 'Event Name (Optional)'
                          : 'Event Name'
                      }
                      required={travelType === 'GROUP'}
                      value={eventName}
                      onChange={(e) => {
                        setEventName(e.target.value);
                        setFormError('');
                      }}
                      placeholder={
                        travelType === 'INDIVIDUAL'
                          ? buildAutoIndividualEventName(
                              sourceCity,
                              destinationCity,
                              departureDate
                            )
                          : 'e.g. Annual Engineering Summit'
                      }
                      helperText={
                        travelType === 'INDIVIDUAL'
                          ? 'Optional for individual trips; auto-named from route if blank.'
                          : 'Required title identifying this group travel event.'
                      }
                    />

                    {travelType === 'GROUP' ? (
                      <Select
                        label="Group Type"
                        required
                        value={eventType === 'Individual' ? 'Corporate' : eventType}
                        onChange={(e) => setEventType(e.target.value)}
                        options={GROUP_EVENT_TYPE_OPTIONS}
                      />
                    ) : (
                      <Input
                        label="Event Type"
                        value="Individual"
                        disabled
                        helperText="Individual travel uses single-traveller defaults."
                      />
                    )}

                    {travelType === 'GROUP' && (
                      <Input
                        label="Group Organizer / Company Name (Optional)"
                        value={organizerName}
                        onChange={(e) => setOrganizerName(e.target.value)}
                        placeholder="e.g. Operations Desk or Organization Name"
                      />
                    )}

                    <Select
                      label="Initial Status"
                      required
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      options={EVENT_STATUS_OPTIONS}
                    />
                  </div>
                </div>

                {/* Route & Dates */}
                <div className="space-y-3.5 pt-1 border-t border-[#E2E8F0]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                      Route &amp; Schedule
                    </h3>
                    {predictionContext && (
                      <span className="text-[11px] font-medium text-[#2563EB]">
                        Pre-populated from CatBoost prediction
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Select
                      label="Source City"
                      required
                      value={sourceCity}
                      onChange={(e) => {
                        setSourceCity(e.target.value);
                        setFormError('');
                      }}
                      options={cityOptions}
                    />

                    <Select
                      label="Destination City"
                      required
                      value={destinationCity}
                      onChange={(e) => {
                        setDestinationCity(e.target.value);
                        setFormError('');
                      }}
                      options={cityOptions}
                    />

                    <Input
                      label="Departure Date"
                      type="date"
                      required
                      value={departureDate}
                      onChange={(e) => {
                        setDepartureDate(e.target.value);
                        setFormError('');
                      }}
                    />

                    <Input
                      label="Return Date (Optional)"
                      type="date"
                      min={departureDate || undefined}
                      value={returnDate}
                      onChange={(e) => {
                        setReturnDate(e.target.value);
                        setFormError('');
                      }}
                    />
                  </div>

                  {/* Dynamic City & Route Visual Preview */}
                  <CityRoutePreview
                    sourceCity={sourceCity}
                    destinationCity={destinationCity}
                    compact
                    className="mt-2"
                  />
                </div>

                {/* Collapsible Flight & Fare Context (Collapsed by default) */}
                <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={flightContextOpen}
                    onClick={() => setFlightContextOpen((prev) => !prev)}
                    className="w-full px-4 py-3 bg-[#F8FAFC] hover:bg-[#F1F5F9] flex items-center justify-between text-left cursor-pointer"
                  >
                    <div className="text-xs">
                      <span className="font-bold uppercase tracking-wider text-[#142B4A] block">
                        Flight &amp; Fare Context
                      </span>
                      <span className="text-[#64748B]">
                        {formatCatBoostLabel(airline)} · {travelClass} · {flightDuration} hrs ·{' '}
                        {predictionContext
                          ? `Predicted: ${formatINRPrecise(predictionContext.predicted_price)}`
                          : 'Optional flight parameters'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] shrink-0">
                      <span>{flightContextOpen ? 'Collapse' : 'Expand'}</span>
                      {flightContextOpen ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {flightContextOpen && (
                    <div className="p-4 border-t border-[#E2E8F0] bg-[#FFFFFF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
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
                        value={travelClass}
                        onChange={(e) => setTravelClass(e.target.value)}
                        options={CATBOOST_CLASSES}
                      />

                      <Input
                        label="Flight Duration (Hrs)"
                        size="sm"
                        type="number"
                        step="0.05"
                        min="0.1"
                        max="48"
                        value={flightDuration}
                        onChange={(e) => setFlightDuration(e.target.value)}
                      />

                      <Select
                        label="Stops"
                        size="sm"
                        value={stops}
                        onChange={(e) => setStops(e.target.value)}
                        options={CATBOOST_STOPS}
                      />

                      <Input
                        label="Predicted Fare"
                        size="sm"
                        value={
                          predictionContext
                            ? formatINRPrecise(predictionContext.predicted_price)
                            : 'Not predicted'
                        }
                        disabled
                      />
                    </div>
                  )}
                </div>

                {/* Collapsible Description & Additional Notes (Collapsed by default) */}
                <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={notesOpen}
                    onClick={() => setNotesOpen((prev) => !prev)}
                    className="w-full px-4 py-3 bg-[#F8FAFC] hover:bg-[#F1F5F9] flex items-center justify-between text-left cursor-pointer"
                  >
                    <div className="text-xs">
                      <span className="font-bold uppercase tracking-wider text-[#142B4A] block">
                        Description &amp; Additional Notes
                      </span>
                      <span className="text-[#64748B]">
                        {eventDescription.trim() || additionalNotes.trim()
                          ? 'Optional description / notes entered'
                          : 'Click to add optional agenda, itinerary, or internal notes'}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] shrink-0">
                      <span>{notesOpen ? 'Collapse' : 'Expand'}</span>
                      {notesOpen ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {notesOpen && (
                    <div className="p-4 border-t border-[#E2E8F0] bg-[#FFFFFF] space-y-3.5">
                      <Textarea
                        label="Event Description (Optional)"
                        rows={3}
                        value={eventDescription}
                        onChange={(e) => setEventDescription(e.target.value)}
                        placeholder="Purpose of travel, business agenda, or itinerary overview..."
                      />

                      <Textarea
                        label="Additional Notes (Optional)"
                        rows={2}
                        value={additionalNotes}
                        onChange={(e) => setAdditionalNotes(e.target.value)}
                        placeholder="Special scheduling reminders, terminal preferences, or internal remarks..."
                      />
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    icon={X}
                    onClick={handleCancelRequest}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {savedEvent && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleResetPlanner}
                      >
                        Plan Another Event
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="primary"
                      iconRight={ArrowRight}
                      onClick={handleProceedToStep2}
                      disabled={submitting}
                    >
                      Next: Passengers
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          </div>

          <div className="lg:sticky lg:top-6">
            <PredictionSummaryCard
              predictionContext={predictionContext}
              formSourceCity={sourceCity}
              formDestinationCity={destinationCity}
              formDepartureDate={departureDate}
              onPredictionAttached={(nextContext) => {
                setPredictionContext({
                  ...nextContext,
                  source_module: 'planner_manual_predict',
                });
                setUseManualFareOverride(false);
                if (nextContext.airline) setAirline(nextContext.airline);
                if (nextContext.class) setTravelClass(nextContext.class);
                if (nextContext.duration !== null && nextContext.duration !== undefined) {
                  setFlightDuration(String(nextContext.duration));
                }
                if (nextContext.stops) setStops(nextContext.stops);
              }}
              onOpenFullEstimator={() => navigate('/fare-estimator')}
            />
          </div>
        </div>
      )}

      {/* STEP 2 — PASSENGERS */}
      {activeStepId === 2 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <PlannerPassengersStep
                travelType={travelType}
                eventType={travelType === 'INDIVIDUAL' ? 'Individual' : eventType}
                organizerName={travelType === 'GROUP' ? organizerName.trim() : ''}
                airline={airline}
                travelClass={travelClass}
                ticketCount={effectiveTicketCount}
                onChangeTicketCount={handleChangeTicketCount}
                selectedSeats={selectedSeats}
                onToggleSeat={handleToggleSeat}
                onClearSeats={() => setSelectedSeats([])}
                onTrimExcessSeats={handleTrimExcessSeats}
                allPassengers={allPassengers}
                loadingPassengers={loadingPassengers}
                passengerLoadError={passengerLoadError}
                onRefreshPassengers={loadPassengersDirectory}
                selectedPassengers={selectedPassengers}
                passengerBanner={passengerBanner}
                onDismissBanner={() => setPassengerBanner(null)}
                onSelectPassenger={handleSelectPassenger}
                onRemovePassenger={handleRemovePassenger}
                onClearSelectedPassengers={handleClearSelectedPassengers}
                onOpenCreateModal={() => {
                  setEditingPassenger(null);
                  setIsPassengerFormOpen(true);
                }}
                onOpenEditModal={(passenger) => {
                  setEditingPassenger(passenger);
                  setIsPassengerFormOpen(true);
                }}
                onOpenViewModal={(passenger) => setViewingPassenger(passenger)}
                onBackToStep1={() => setActiveStepId(1)}
                onProceedToReview={handleProceedToStep3}
                onSaveEventClick={handleSaveEvent}
                submittingEvent={submitting}
              />
            </div>

            <div className="lg:sticky lg:top-6">
              <PredictionSummaryCard
                predictionContext={predictionContext}
                formSourceCity={sourceCity}
                formDestinationCity={destinationCity}
                formDepartureDate={departureDate}
                onPredictionAttached={(nextContext) => {
                  setPredictionContext({
                    ...nextContext,
                    source_module: 'planner_manual_predict',
                  });
                  setUseManualFareOverride(false);
                  if (nextContext.airline) setAirline(nextContext.airline);
                  if (nextContext.class) setTravelClass(nextContext.class);
                  if (nextContext.duration !== null && nextContext.duration !== undefined) {
                    setFlightDuration(String(nextContext.duration));
                  }
                  if (nextContext.stops) setStops(nextContext.stops);
                }}
                onOpenFullEstimator={() => navigate('/fare-estimator')}
              />
            </div>
          </div>
        </div>
      )}

      {/* FARE SUMMARY */}
      {activeStepId === 3 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <PlannerFareSummaryStep
                eventDetails={plannerState.eventDetails}
                fareIntelligence={fareIntelligence}
                manualFareInput={manualFareInput}
                onChangeManualFareInput={setManualFareInput}
                useManualFareOverride={useManualFareOverride}
                onToggleManualFareOverride={setUseManualFareOverride}
                discountType={discountType}
                onChangeDiscountType={(nextType) => {
                  setDiscountType(nextType);
                  if (nextType === 'NONE') {
                    setDiscountValueInput('');
                    setDiscountLabelInput('');
                  }
                }}
                discountScope={discountScope}
                onChangeDiscountScope={setDiscountScope}
                discountValueInput={discountValueInput}
                onChangeDiscountValueInput={setDiscountValueInput}
                discountLabelInput={discountLabelInput}
                onChangeDiscountLabelInput={setDiscountLabelInput}
                additionalChargesInput={additionalChargesInput}
                onChangeAdditionalChargesInput={setAdditionalChargesInput}
                additionalChargesLabelInput={additionalChargesLabelInput}
                onChangeAdditionalChargesLabelInput={setAdditionalChargesLabelInput}
                onResetDiscount={handleResetDiscount}
                onBackToStep2={() => setActiveStepId(2)}
                onManagePassengers={() => setActiveStepId(2)}
                onInspectNextStep={handleProceedToStep4}
                onSaveEventClick={handleSaveEvent}
                submittingEvent={submitting}
              />
            </div>

            <div className="lg:sticky lg:top-6">
              <PredictionSummaryCard
                predictionContext={predictionContext}
                formSourceCity={sourceCity}
                formDestinationCity={destinationCity}
                formDepartureDate={departureDate}
                onPredictionAttached={(nextContext) => {
                  setPredictionContext({
                    ...nextContext,
                    source_module: 'planner_manual_predict',
                  });
                  setUseManualFareOverride(false);
                  if (nextContext.airline) setAirline(nextContext.airline);
                  if (nextContext.class) setTravelClass(nextContext.class);
                  if (nextContext.duration !== null && nextContext.duration !== undefined) {
                    setFlightDuration(String(nextContext.duration));
                  }
                  if (nextContext.stops) setStops(nextContext.stops);
                }}
                onOpenFullEstimator={() => navigate('/fare-estimator')}
              />
            </div>
          </div>
        </div>
      )}

      {/* BUDGET OVERVIEW */}
      {activeStepId === 4 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <PlannerBudgetOverviewStep
                eventDetails={plannerState.eventDetails}
                budgetIntelligence={budgetIntelligence}
                totalEventBudgetInput={totalEventBudgetInput}
                onChangeTotalEventBudgetInput={setTotalEventBudgetInput}
                budgetNameInput={budgetNameInput}
                onChangeBudgetNameInput={setBudgetNameInput}
                onChangeCategoryAllocation={handleCategoryAllocationChange}
                onSyncAirfareFromStep3={handleSyncAirfareFromStep3}
                onAlignTotalBudgetToPlanned={(amt) =>
                  setTotalEventBudgetInput(amt > 0 ? String(amt) : '')
                }
                onAlignTotalBudgetWithBuffer={(amt) =>
                  setTotalEventBudgetInput(amt > 0 ? String(amt) : '')
                }
                onResetBudgetAllocations={handleResetBudgetAllocations}
                confirmOverAllocation={confirmOverAllocation}
                onToggleConfirmOverAllocation={setConfirmOverAllocation}
                onBackToStep3={() => setActiveStepId(3)}
                onProceedToStep5={handleProceedToStep5}
              />
            </div>

            <div className="lg:sticky lg:top-6">
              <PredictionSummaryCard
                predictionContext={predictionContext}
                formSourceCity={sourceCity}
                formDestinationCity={destinationCity}
                formDepartureDate={departureDate}
                onPredictionAttached={(nextContext) => {
                  setPredictionContext({
                    ...nextContext,
                    source_module: 'planner_manual_predict',
                  });
                  setUseManualFareOverride(false);
                  if (nextContext.airline) setAirline(nextContext.airline);
                  if (nextContext.class) setTravelClass(nextContext.class);
                  if (nextContext.duration !== null && nextContext.duration !== undefined) {
                    setFlightDuration(String(nextContext.duration));
                  }
                  if (nextContext.stops) setStops(nextContext.stops);
                }}
                onOpenFullEstimator={() => navigate('/fare-estimator')}
              />
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT & RECEIPT */}
      {activeStepId === 5 && (
        <PlannerReviewAndSaveStep
          eventDetails={plannerState.eventDetails}
          selectedPassengers={selectedPassengers}
          selectedSeats={selectedSeats}
          predictionContext={predictionContext}
          fareIntelligence={fareIntelligence}
          budgetIntelligence={budgetIntelligence}
          paymentMethod={paymentMethod}
          onChangePaymentMethod={setPaymentMethod}
          demoPaymentStatus={demoPaymentStatus}
          onChangeDemoPaymentStatus={setDemoPaymentStatus}
          savedEvent={savedEvent}
          savedEventBooking={savedEventBooking}
          submitting={submitting}
          onBackToStep4={() => setActiveStepId(4)}
          onConfirmFinalSave={handleSaveEvent}
          onOpenEventsDirectory={() => navigate('/events')}
          onOpenMyBookings={() => navigate('/my-bookings')}
          onPlanAnotherEvent={handleResetPlanner}
          onCancelPlanning={handleCancelRequest}
        />
      )}

      {/* Create / Edit Passenger Modal (Connected directly to FastAPI & TiDB) */}
      <PassengerFormModal
        isOpen={isPassengerFormOpen}
        onClose={() => {
          setIsPassengerFormOpen(false);
          setEditingPassenger(null);
        }}
        initialPassenger={editingPassenger}
        onSaved={handlePassengerSavedInTiDB}
      />

      {/* Passenger Details Profile Modal */}
      <PlannerPassengerDetailsModal
        isOpen={Boolean(viewingPassenger)}
        onClose={() => setViewingPassenger(null)}
        passenger={viewingPassenger}
        isSelectedForEvent={
          viewingPassenger
            ? selectedPassengers.some((p) => Number(p.id) === Number(viewingPassenger.id))
            : false
        }
        travelType={travelType}
        onToggleSelectPassenger={handleToggleSelectFromProfile}
        onEditPassenger={(p) => {
          setViewingPassenger(null);
          setEditingPassenger(p);
          setIsPassengerFormOpen(true);
        }}
      />

      {/* Professional Quotation Generator & History Modal (Phase 20) */}
      {savedEvent && (
        <EventQuotationModal
          isOpen={isQuotationModalOpen}
          onClose={() => setIsQuotationModalOpen(false)}
          event={savedEvent}
          plannerMetadataOverride={buildPlannerMetadataPayload()}
          onQuotationGenerated={(newQtn) => {
            setSavedEvent((prev) =>
              prev
                ? {
                    ...prev,
                    quotations: [newQtn, ...(Array.isArray(prev.quotations) ? prev.quotations : [])],
                  }
                : prev
            );
          }}
        />
      )}

      {/* Unsaved Changes Discard Warning Modal (Section 15) */}
      <Modal
        isOpen={isCancelConfirmOpen}
        onClose={() => setIsCancelConfirmOpen(false)}
        title="Discard Unsaved Event Planning Changes?"
        subtitle="You have unsaved event, passenger, airfare, or budget allocations in the Event Planner."
        size="md"
        footer={
          <div className="w-full flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCancelConfirmOpen(false)}
            >
              Keep Editing
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={executeCancelNavigation}
            >
              Discard &amp; Exit Planner
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-3 text-xs text-[#475569]">
          <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
          <p>
            Exiting the Event Planner now will discard your unsaved configuration. No records have
            been modified in TiDB Cloud. Click <strong>Keep Editing</strong> to stay on this page,
            or <strong>Discard &amp; Exit Planner</strong> to leave.
          </p>
        </div>
      </Modal>
    </div>
  );
}
