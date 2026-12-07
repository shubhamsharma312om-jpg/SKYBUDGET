/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  MapPin,
  Plane,
  Compass,
  Navigation,
  RotateCcw,
  Building2,
  ArrowRight,
} from 'lucide-react';
import { Badge, Button } from '../../../design-system';

export default function CityInfoCard({
  hub,
  allHubs = [],
  onSelectHub,
  onFocusCity,
  onResetView,
  onExploreCity,
}) {
  if (!hub) {
    return (
      <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] p-5 space-y-4 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#BFDBFE]">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#142B4A]">
              Select an Indian Airport Hub
            </h3>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              Click any of the six airport markers on the interactive India map or pick a city below
              to inspect its airport details and geographical coordinates.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#E2E8F0]">
          {allHubs.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => onSelectHub?.(item)}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#FFFFFF] hover:border-[#2563EB]/40 p-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.accentHex }}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#142B4A] truncate">{item.city}</p>
                  <p className="text-[11px] text-[#64748B] truncate">{item.name}</p>
                </div>
              </div>
              <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md bg-[#FFFFFF] border border-[#E2E8F0] text-[#142B4A] shrink-0">
                {item.code}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] overflow-hidden shadow-xs space-y-0">
      {/* Color-Coded Hub Header */}
      <div
        className="p-5 text-[#FFFFFF] space-y-2"
        style={{
          background: `linear-gradient(135deg, #142B4A 0%, ${hub.accentHex} 100%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <Badge variant="neutral" size="sm">
            {hub.region}
          </Badge>
          <span className="px-2.5 py-0.5 rounded-md bg-[#FFFFFF]/20 border border-[#FFFFFF]/30 font-mono text-xs font-black tracking-wider">
            IATA: {hub.code}
          </span>
        </div>

        <div>
          <h3 className="text-xl font-extrabold tracking-tight">{hub.city}</h3>
          <p className="text-xs text-[#FFFFFF]/85 flex items-center gap-1.5 mt-0.5">
            <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{hub.state}, India</span>
          </p>
        </div>
      </div>

      {/* Airport & Coordinate Details */}
      <div className="p-5 space-y-4">
        <div
          className="rounded-xl border p-3.5 space-y-1"
          style={{
            backgroundColor: hub.bgSoftHex,
            borderColor: hub.borderHex,
          }}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <Plane className="w-3 h-3" style={{ color: hub.accentHex }} aria-hidden="true" />
            Airport Name
          </span>
          <p className="text-sm font-bold text-[#142B4A] leading-snug">{hub.name}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] block">
              City Name
            </span>
            <strong className="text-sm font-bold text-[#172033] mt-0.5 block">
              {hub.city}
            </strong>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] block">
              Airport Code
            </span>
            <strong
              className="text-sm font-mono font-extrabold mt-0.5 block"
              style={{ color: hub.accentHex }}
            >
              {hub.code}
            </strong>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
            <MapPin className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
            City / Airport Coordinates (WGS-84)
          </span>
          <p className="text-sm font-mono font-bold text-[#142B4A] tabular-nums">
            {hub.formattedCoords}
          </p>
          <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
            Lat: {hub.lat.toFixed(4)} · Lng: {hub.lng.toFixed(4)}
          </p>
        </div>

        <div className="space-y-2 pt-1">
          {hub.discoveryEnabled && typeof onExploreCity === 'function' && (
            <Button
              type="button"
              variant="primary"
              size="md"
              fullWidth
              icon={Compass}
              iconRight={ArrowRight}
              onClick={() => onExploreCity(hub)}
            >
              Explore {hub.city} Attractions
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={hub.discoveryEnabled ? 'secondary' : 'primary'}
              size="sm"
              icon={Navigation}
              onClick={() => onFocusCity?.(hub)}
            >
              Zoom to Airport
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={onResetView}
            >
              Full India View
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
