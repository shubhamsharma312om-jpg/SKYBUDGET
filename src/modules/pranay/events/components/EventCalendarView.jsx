/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  MapPin,
  Users,
} from 'lucide-react';
import { Card, Button, Badge, EmptyState } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { getEventStatusVariant, normalizeDisplayStatus } from './eventStatusUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function EventCalendarView({ events = [], onSelectEvent }) {
  const [calendarMode, setCalendarMode] = useState('month'); // 'month' | 'week'
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedIsoDate, setSelectedIsoDate] = useState(() => toIsoDate(new Date()));

  const todayIso = toIsoDate(new Date());

  const eventsByDate = useMemo(() => {
    const map = new Map();
    events.forEach((evt) => {
      const dep = String(evt.departure_date || '').slice(0, 10);
      if (!dep) return;
      if (!map.has(dep)) map.set(dep, []);
      map.get(dep).push(evt);
    });
    return map;
  }, [events]);

  const monthGridDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const startOffset = firstDayOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    return Array.from({ length: 42 }).map((_, idx) => {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + idx);
      return {
        date: d,
        iso: toIsoDate(d),
        inCurrentMonth: d.getMonth() === month,
      };
    });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const dayOfWeek = cursorDate.getDay();
    const weekStart = new Date(
      cursorDate.getFullYear(),
      cursorDate.getMonth(),
      cursorDate.getDate() - dayOfWeek
    );
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(
        weekStart.getFullYear(),
        weekStart.getMonth(),
        weekStart.getDate() + idx
      );
      return {
        date: d,
        iso: toIsoDate(d),
        inCurrentMonth: true,
      };
    });
  }, [cursorDate]);

  const handleNavigate = (direction) => {
    setCursorDate((prev) => {
      if (calendarMode === 'month') {
        return new Date(prev.getFullYear(), prev.getMonth() + direction, 1);
      }
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + direction * 7);
    });
  };

  const handleJumpToday = () => {
    const now = new Date();
    setCursorDate(now);
    setSelectedIsoDate(toIsoDate(now));
  };

  const periodLabel = useMemo(() => {
    if (calendarMode === 'month') {
      return cursorDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
    const start = weekDays[0].date;
    const end = weekDays[6].date;
    return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [calendarMode, cursorDate, weekDays]);

  const selectedDateEvents = useMemo(
    () => eventsByDate.get(selectedIsoDate) || [],
    [eventsByDate, selectedIsoDate]
  );

  const visibleDays = calendarMode === 'month' ? monthGridDays : weekDays;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <Card
        className="lg:col-span-2"
        title="Event Calendar"
        subtitle="Departure dates across scheduled individual and group events"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-0.5">
              <button
                type="button"
                onClick={() => setCalendarMode('month')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  calendarMode === 'month'
                    ? 'bg-[#FFFFFF] text-[#142B4A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode('week')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  calendarMode === 'week'
                    ? 'bg-[#FFFFFF] text-[#142B4A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                Weekly
              </button>
            </div>
          </div>
        }
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-bold text-[#172033]">{periodLabel}</h3>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              icon={ChevronLeft}
              aria-label="Previous period"
              onClick={() => handleNavigate(-1)}
            />
            <Button variant="outline" size="sm" onClick={handleJumpToday}>
              Today
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={ChevronRight}
              aria-label="Next period"
              onClick={() => handleNavigate(1)}
            />
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wider text-[#64748B] pb-2">
          {WEEKDAYS.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {visibleDays.map((cell) => {
            const dayEvents = eventsByDate.get(cell.iso) || [];
            const isSelected = cell.iso === selectedIsoDate;
            const isToday = cell.iso === todayIso;
            const hasUpcoming = dayEvents.some((e) => {
              const st = normalizeDisplayStatus(e.status).toLowerCase();
              return st !== 'completed' && st !== 'cancelled';
            });

            return (
              <div
                key={cell.iso}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedIsoDate(cell.iso)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedIsoDate(cell.iso);
                  }
                }}
                className={`rounded-lg border p-1.5 text-left transition-all cursor-pointer flex flex-col ${
                  calendarMode === 'week' ? 'min-h-[140px]' : 'min-h-[84px]'
                } ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]/30'
                    : cell.inCurrentMonth
                    ? 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F6F8FC]'
                    : 'border-[#E2E8F0]/60 bg-[#F6F8FC]/60 text-[#64748B]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`text-xs font-semibold inline-flex items-center justify-center w-6 h-6 rounded-full ${
                      isToday
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : cell.inCurrentMonth
                        ? 'text-[#172033]'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {hasUpcoming && (
                    <span
                      title="Scheduled travel event"
                      className="w-2 h-2 rounded-full bg-[#2563EB] shrink-0"
                    />
                  )}
                </div>

                <div className="space-y-1 overflow-hidden">
                  {dayEvents.slice(0, calendarMode === 'week' ? 5 : 2).map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIsoDate(cell.iso);
                        onSelectEvent?.(evt);
                      }}
                      className="w-full text-left px-1.5 py-0.5 rounded bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#2563EB]/20 text-[10px] font-medium text-[#142B4A] truncate block cursor-pointer"
                      title={`${evt.event_code}: ${evt.event_name}`}
                    >
                      {evt.event_name}
                    </button>
                  ))}
                  {dayEvents.length > (calendarMode === 'week' ? 5 : 2) && (
                    <span className="text-[10px] font-semibold text-[#2563EB] px-1 block">
                      +{dayEvents.length - (calendarMode === 'week' ? 5 : 2)} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="Schedule on Date"
        subtitle={formatDate(selectedIsoDate)}
      >
        {selectedDateEvents.length > 0 ? (
          <div className="space-y-3">
            {selectedDateEvents.map((evt) => {
              const displayStatus = normalizeDisplayStatus(evt.status);
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => onSelectEvent?.(evt)}
                  className="w-full text-left rounded-xl border border-[#E2E8F0] p-3.5 hover:border-[#2563EB]/40 hover:bg-[#F6F8FC] transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-[#2563EB]">
                      {evt.event_code}
                    </span>
                    <Badge variant={getEventStatusVariant(displayStatus)}>
                      {displayStatus}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-[#172033]">{evt.event_name}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      {evt.source_city} → {evt.destination_city}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      {evt.assigned_passengers_count ?? 0} pax
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={CalendarIcon}
            title="No events on selected date"
            description="Select any highlighted calendar day or click an event pill to view its full itinerary and financial summary."
          />
        )}
      </Card>
    </div>
  );
}
