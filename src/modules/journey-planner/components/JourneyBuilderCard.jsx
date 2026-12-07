/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calculator,
  Calendar,
  Compass,
  Loader2,
  MapPin,
  Plane,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import { INDIA_AIRPORT_HUBS } from '../../india-explorer/indiaAirportsData';
import {
  HUB_BY_CODE,
  SUPPORTED_JOURNEY_AIRLINES,
  SUPPORTED_JOURNEY_CLASSES,
  SUPPORTED_JOURNEY_STOPS,
  SUPPORTED_JOURNEY_TIMES,
  FLIGHT_PLANNING_WINDOWS,
} from '../services/journeyValidation';

export default function JourneyBuilderCard({
  journey,
  validationResult,
  estimatingFares = false,
  onChangeOriginCity,
  onUpdateDestinationStop,
  onAddDestination,
  onRemoveDestination,
  onMoveDestination,
  onUpdateJourneyField,
  onUpdateReturnFlightConfig,
  onLoadPreset,
  onEstimateFares,
}) {
  const stops = journey?.stops || [];
  const lastCityCode = stops[stops.length - 1]?.cityCode || 'HYD';
  const defaultNextHub =
    INDIA_AIRPORT_HUBS.find((h) => h.code !== lastCityCode) ||
    INDIA_AIRPORT_HUBS[0];
  const [nextCityCode, setNextCityCode] = useState(defaultNextHub.code);

  const sequenceLabels = [
    ...stops.map((s) => ({
      code: s.cityCode,
      city: HUB_BY_CODE[s.cityCode]?.city || s.cityCode,
      accentHex: HUB_BY_CODE[s.cityCode]?.accentHex || '#2563EB',
    })),
    ...(journey?.includeReturn && stops.length >= 2
      ? [
          {
            code: stops[0].cityCode,
            city: `${HUB_BY_CODE[stops[0].cityCode]?.city || stops[0].cityCode} (Return)`,
            accentHex: '#0F766E',
          },
        ]
      : []),
  ];

  return (
    <section
      aria-label="Multi-City Smart Journey Builder"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header & Preset Helpers */}
      <div className="px-5 py-4 bg-gradient-to-r from-[#142B4A] via-[#1B3A63] to-[#0F4C5C] text-[#FFFFFF] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E0F2FE]">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              Step 1 · Smart Journey Builder
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/20 border border-[#34D399]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#D1FAE5]">
              6 Supported Indian Hubs
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            Build Your Continuous Multi-City Family Journey
          </h2>
          <p className="text-xs text-[#CBD5E1] max-w-3xl">
            Enter your city sequence once — each destination automatically connects from the previous airport leg without duplicate route entry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onLoadPreset('two-city')}
            className="rounded-xl bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/22 border border-[#FFFFFF]/20 px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer"
          >
            2-City Preset
          </button>
          <button
            type="button"
            onClick={() => onLoadPreset('three-city')}
            className="rounded-xl bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/22 border border-[#FFFFFF]/20 px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] transition-colors cursor-pointer"
          >
            3-City Preset
          </button>
          <button
            type="button"
            onClick={() => onLoadPreset('six-city')}
            className="inline-flex items-center gap-1 rounded-xl bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/22 border border-[#FFFFFF]/20 px-3 py-1.5 text-xs font-semibold text-[#FDE047] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            All 6 Cities Tour
          </button>
        </div>
      </div>

      {/* Sequence Pill Visualization */}
      <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mr-1">
          Active Sequence:
        </span>
        {sequenceLabels.map((item, idx) => (
          <React.Fragment key={`${item.code}-${idx}`}>
            {idx > 0 && (
              <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
            )}
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] border border-[#CBD5E1] px-2.5 py-1 text-xs font-bold text-[#142B4A] shadow-2xs"
            >
              <span
                className="w-4 h-4 rounded-full text-[#FFFFFF] text-[9px] font-extrabold inline-flex items-center justify-center"
                style={{ backgroundColor: item.accentHex }}
              >
                {idx + 1}
              </span>
              <span>{item.city}</span>
              <span className="font-mono text-[10px] text-[#64748B]">({item.code})</span>
            </span>
          </React.Fragment>
        ))}
      </div>

      {/* Journey Global Parameters */}
      <div className="p-5 border-b border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="block">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
            <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            Booking Date (for Lead Days)
          </span>
          <input
            type="date"
            value={journey.bookingDate || ''}
            onChange={(e) => onUpdateJourneyField('bookingDate', e.target.value)}
            className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        </label>

        <label className="block">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
            <Users className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            Family Travellers
          </span>
          <select
            value={journey.travellers}
            onChange={(e) => onUpdateJourneyField('travellers', Number(e.target.value))}
            className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Traveller' : 'Travellers'}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-col justify-between gap-1.5">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#142B4A] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(journey.includeOriginSightseeing)}
              onChange={(e) =>
                onUpdateJourneyField('includeOriginSightseeing', e.target.checked)
              }
              className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <span>Include Origin City Sightseeing</span>
          </label>
          {journey.includeOriginSightseeing && (
            <label className="block">
              <span className="text-[10px] font-semibold text-[#64748B]">
                Origin Sightseeing Date
              </span>
              <input
                type="date"
                value={journey.originStartDate || ''}
                onChange={(e) =>
                  onUpdateJourneyField('originStartDate', e.target.value)
                }
                className="mt-0.5 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
              />
            </label>
          )}
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex flex-col justify-between gap-1.5">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#142B4A] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(journey.includeReturn)}
              onChange={(e) =>
                onUpdateJourneyField('includeReturn', e.target.checked)
              }
              className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
            />
            <span>Include Return Flight to Origin</span>
          </label>
          {journey.includeReturn ? (
            <label className="block">
              <span className="text-[10px] font-semibold text-[#0F766E]">
                Return Departure Date
              </span>
              <input
                type="date"
                value={journey.returnDate || ''}
                onChange={(e) => onUpdateJourneyField('returnDate', e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
              />
            </label>
          ) : (
            <label className="block">
              <span className="text-[10px] font-semibold text-[#64748B]">
                Final Stay End Date (One-Way)
              </span>
              <input
                type="date"
                value={journey.finalCityStayEndDate || ''}
                onChange={(e) =>
                  onUpdateJourneyField('finalCityStayEndDate', e.target.value)
                }
                className="mt-0.5 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
              />
            </label>
          )}
        </div>
      </div>

      {/* Origin + Sequential Destination Cards */}
      <div className="p-5 space-y-3">
        {stops.map((stop, idx) => {
          const hub = HUB_BY_CODE[stop.cityCode] || INDIA_AIRPORT_HUBS[0];
          const isOrigin = idx === 0;
          const prevHub = idx > 0 ? HUB_BY_CODE[stops[idx - 1].cityCode] : null;
          const matchingLeg =
            idx > 0 ? validationResult.legs?.[idx - 1] || null : null;
          const legErrs =
            matchingLeg && validationResult.legErrors?.[matchingLeg.legId]
              ? validationResult.legErrors[matchingLeg.legId]
              : [];
          const legWarns =
            matchingLeg && validationResult.legWarnings?.[matchingLeg.legId]
              ? validationResult.legWarnings[matchingLeg.legId]
              : [];

          if (isOrigin) {
            return (
              <div
                key={stop.stopId}
                className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-8 h-8 rounded-full text-[#FFFFFF] text-xs font-extrabold inline-flex items-center justify-center shrink-0"
                    style={{ backgroundColor: hub.accentHex }}
                  >
                    1
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                      Journey Origin Airport Hub
                    </p>
                    <p className="text-sm font-extrabold text-[#142B4A]">
                      {hub.city} ({hub.code}) · {hub.name}
                    </p>
                  </div>
                </div>

                <label className="block sm:min-w-[240px]">
                  <span className="sr-only">Origin City</span>
                  <select
                    value={stop.cityCode}
                    onChange={(e) => onChangeOriginCity(e.target.value)}
                    className="w-full rounded-xl border border-[#93C5FD] bg-[#FFFFFF] px-3 py-2 text-xs font-bold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    {INDIA_AIRPORT_HUBS.map((h) => (
                      <option key={h.code} value={h.code}>
                        Origin: {h.city} ({h.code})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            );
          }

          const fc = stop.flightConfig || {};
          return (
            <div
              key={stop.stopId}
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                legErrs.length > 0
                  ? 'border-[#FECDD3] bg-[#FFF1F2]/60'
                  : legWarns.length > 0
                    ? 'border-[#FDE68A] bg-[#FFFBEB]/60'
                    : 'border-[#E2E8F0] bg-[#FFFFFF]'
              }`}
            >
              {/* Stop & Inbound Flight Header */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className="w-8 h-8 rounded-full text-[#FFFFFF] text-xs font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: hub.accentHex }}
                  >
                    {idx + 1}
                  </span>
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                      <Plane className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Flight {idx}: {prevHub?.city || stops[idx - 1].cityCode} (
                        {stops[idx - 1].cityCode}) &rarr; {hub.city} ({hub.code})
                      </span>
                      {matchingLeg?.daysLeft !== undefined && matchingLeg.daysLeft !== null && (
                        <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
                          {matchingLeg.daysLeft}d lead
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-[#142B4A]">
                      Destination #{idx}: {hub.city} · {hub.name}
                    </p>
                  </div>
                </div>

                {/* Reorder + Remove Actions */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 1}
                    onClick={() => onMoveDestination(stop.stopId, -1)}
                    aria-label={`Move ${hub.city} earlier`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Earlier
                  </button>
                  <button
                    type="button"
                    disabled={idx === stops.length - 1}
                    onClick={() => onMoveDestination(stop.stopId, 1)}
                    aria-label={`Move ${hub.city} later`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    Later
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveDestination(stop.stopId)}
                    aria-label={`Remove ${hub.city} destination`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 py-1.5 text-xs font-semibold text-[#BE123C] hover:bg-[#FFE4E6] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>

              {/* Flight Inputs Grid (No duplicate origin selection!) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-1">
                <label className="block">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Destination City
                  </span>
                  <select
                    value={stop.cityCode}
                    onChange={(e) =>
                      onUpdateDestinationStop(stop.stopId, {
                        cityCode: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A]"
                  >
                    {INDIA_AIRPORT_HUBS.map((h) => (
                      <option key={h.code} value={h.code}>
                        {h.city} ({h.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Flight Departure Date
                  </span>
                  <input
                    type="date"
                    value={stop.departureDate || ''}
                    onChange={(e) =>
                      onUpdateDestinationStop(stop.stopId, {
                        departureDate: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Airline
                  </span>
                  <select
                    value={fc.airline || 'Indigo'}
                    onChange={(e) =>
                      onUpdateDestinationStop(stop.stopId, {
                        flightConfig: { ...fc, airline: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A]"
                  >
                    {SUPPORTED_JOURNEY_AIRLINES.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Cabin Class
                  </span>
                  <select
                    value={fc.classType || 'Economy'}
                    onChange={(e) =>
                      onUpdateDestinationStop(stop.stopId, {
                        flightConfig: { ...fc, classType: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A]"
                  >
                    {SUPPORTED_JOURNEY_CLASSES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Planned Departure Slot
                  </span>
                  <select
                    value={fc.departureTime || 'Morning'}
                    onChange={(e) =>
                      onUpdateDestinationStop(stop.stopId, {
                        flightConfig: { ...fc, departureTime: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#142B4A]"
                  >
                    {SUPPORTED_JOURNEY_TIMES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label} ({FLIGHT_PLANNING_WINDOWS[t.value]?.shortLabel || ''})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                    Stops / Duration
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={fc.stops || 'zero'}
                      onChange={(e) =>
                        onUpdateDestinationStop(stop.stopId, {
                          flightConfig: { ...fc, stops: e.target.value },
                        })
                      }
                      className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1.5 text-xs font-semibold text-[#142B4A]"
                    >
                      {SUPPORTED_JOURNEY_STOPS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0.5"
                      max="24"
                      step="0.25"
                      title="Planned Flight Duration (hours)"
                      value={fc.duration || '2.25'}
                      onChange={(e) =>
                        onUpdateDestinationStop(stop.stopId, {
                          flightConfig: { ...fc, duration: e.target.value },
                        })
                      }
                      className="w-16 shrink-0 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1.5 text-xs font-semibold text-[#142B4A] tabular-nums"
                    />
                  </div>
                </label>
              </div>

              {legErrs.map((msg) => (
                <p
                  key={msg}
                  className="text-xs font-semibold text-[#BE123C] flex items-start gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{msg}</span>
                </p>
              ))}
              {legWarns.map((msg) => (
                <p
                  key={msg}
                  className="text-xs font-semibold text-[#B45309] flex items-start gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{msg}</span>
                </p>
              ))}
            </div>
          );
        })}

        {/* Optional Return Flight Customization Row */}
        {journey.includeReturn && stops.length >= 2 && (() => {
          const returnLeg = validationResult.legs?.find((l) => l.isReturnLeg) || null;
          const rfc = journey.returnFlightConfig || {};
          const rErrs =
            returnLeg && validationResult.legErrors?.[returnLeg.legId]
              ? validationResult.legErrors[returnLeg.legId]
              : [];
          const rWarns =
            returnLeg && validationResult.legWarnings?.[returnLeg.legId]
              ? validationResult.legWarnings[returnLeg.legId]
              : [];
          return (
            <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#0F766E] flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5" aria-hidden="true" />
                  Return Flight Leg: {HUB_BY_CODE[stops[stops.length - 1].cityCode]?.city} (
                  {stops[stops.length - 1].cityCode}) &rarr;{' '}
                  {HUB_BY_CODE[stops[0].cityCode]?.city} ({stops[0].cityCode}) ·{' '}
                  {journey.returnDate || 'Select Date'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={rfc.airline || 'Indigo'}
                    onChange={(e) =>
                      onUpdateReturnFlightConfig({ airline: e.target.value })
                    }
                    className="rounded-lg border border-[#99F6E4] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
                  >
                    {SUPPORTED_JOURNEY_AIRLINES.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rfc.classType || 'Economy'}
                    onChange={(e) =>
                      onUpdateReturnFlightConfig({ classType: e.target.value })
                    }
                    className="rounded-lg border border-[#99F6E4] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
                  >
                    {SUPPORTED_JOURNEY_CLASSES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rfc.departureTime || 'Evening'}
                    onChange={(e) =>
                      onUpdateReturnFlightConfig({ departureTime: e.target.value })
                    }
                    className="rounded-lg border border-[#99F6E4] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
                  >
                    {SUPPORTED_JOURNEY_TIMES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {rErrs.map((m) => (
                <p key={m} className="text-xs font-semibold text-[#BE123C]">
                  {m}
                </p>
              ))}
              {rWarns.map((m) => (
                <p key={m} className="text-xs font-semibold text-[#B45309]">
                  {m}
                </p>
              ))}
            </div>
          );
        })()}

        {/* Add Next Destination + Estimate Action Bar */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-[#E2E8F0]">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <select
              value={nextCityCode}
              onChange={(e) => setNextCityCode(e.target.value)}
              aria-label="Next destination city"
              className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#142B4A]"
            >
              {INDIA_AIRPORT_HUBS.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.city} ({h.code})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onAddDestination(nextCityCode)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] px-3.5 py-2 text-xs font-bold text-[#1D4ED8] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Destination
            </button>
          </div>

          <button
            type="button"
            disabled={!validationResult.isValid || estimatingFares}
            onClick={onEstimateFares}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#94A3B8] px-5 py-2.5 text-xs font-bold text-[#FFFFFF] shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {estimatingFares ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Estimating {validationResult.legs.length} Flight Legs via CatBoost...
              </>
            ) : (
              <>
                <Calculator className="w-4 h-4" aria-hidden="true" />
                Estimate All {validationResult.legs.length} Flight Fares (CatBoost)
              </>
            )}
          </button>
        </div>

        {/* Summary of Blocking Validation Errors if any */}
        {!validationResult.isValid && validationResult.errors.length > 0 && (
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3.5 text-xs text-[#BE123C] space-y-1">
            <p className="font-extrabold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              Resolve Journey Validation Errors Before Estimating Airfare
            </p>
            <ul className="list-disc pl-5 space-y-0.5">
              {validationResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
