/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Calculator, Compass, Ticket, Wallet, Sparkles, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AmbientVideo from '../../../../shared/components/AmbientVideo';
import { SKYBUDGET_MEDIA } from '../../../../shared/constants/mediaAssets';
import { Button } from '../../../../design-system';

export default function DashboardHeroSection({ metrics = null }) {
  const navigate = useNavigate();

  return (
    <section
      aria-label="SKYBUDGET Aviation Command Hero"
      className="relative overflow-hidden rounded-2xl border border-[#C9C0AE] bg-[#10233E] shadow-[0_14px_34px_-10px_rgba(14,31,54,0.34)] min-h-[250px] sm:min-h-[280px] flex items-center"
    >
      {/* Background Ambient Video with Reduced-Motion & Offscreen Guards */}
      <AmbientVideo
        src={SKYBUDGET_MEDIA.videos.sunriseToSky.src}
        poster={SKYBUDGET_MEDIA.videos.sunriseToSky.poster}
        alt={SKYBUDGET_MEDIA.videos.sunriseToSky.alt}
        className="absolute inset-0 w-full h-full pointer-events-none"
        imgClassName="scale-[1.01]"
        preload="metadata"
      />

      {/* Multi-stop gradient overlay for crisp foreground readability */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#091526]/92 via-[#142B4A]/74 to-[#142B4A]/32"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#091526]/80 via-transparent to-[#F59E0B]/10"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15 pointer-events-none"
        aria-hidden="true"
      />

      {/* Foreground Content */}
      <div className="relative z-10 w-full px-6 py-7 sm:px-8 sm:py-8 lg:px-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
        <div className="max-w-2xl space-y-3.5">
          <div className="inline-flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF8F3]/15 backdrop-blur-md border border-[#FCD34D]/35 text-[11px] font-semibold tracking-wider uppercase text-[#FDE68A]">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              From Sunrise to the Sky · Domestic India
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2563EB]/30 backdrop-blur-md border border-[#60A5FA]/35 text-[11px] font-medium text-[#EFF6FF]">
              <MapPin className="w-3 h-3" aria-hidden="true" />
              DEL · BOM · BLR · CCU · HYD · MAA
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#FFFFFF] tracking-tight leading-tight drop-shadow-sm">
            Intelligent Indian Airfare &amp; Travel Operations
          </h1>

          <p className="text-sm sm:text-[15px] text-[#E2E8F0] leading-relaxed max-w-xl">
            Coordinate corporate travel events, predict fares with live CatBoost intelligence, reserve seats, and monitor INR travel budgets in one serene command centre.
          </p>

          {/* Working Hero Quick Actions */}
          <div className="pt-1.5 flex flex-wrap items-center gap-2.5">
            <Button
              variant="primary"
              size="md"
              icon={Calculator}
              onClick={() => navigate('/fare-estimator')}
            >
              Estimate Airfare
            </Button>
            <Button
              variant="outline"
              size="md"
              icon={Compass}
              className="!bg-[#FAF8F3] hover:!bg-[#FFFFFF] !text-[#142B4A] !border-[#E5DFD2]"
              onClick={() => navigate('/events/planning')}
            >
              Plan an Event
            </Button>
            <Button
              variant="outline"
              size="md"
              icon={Ticket}
              className="!bg-[#142B4A]/70 hover:!bg-[#142B4A] !text-[#FFFFFF] !border-white/25 backdrop-blur-md"
              onClick={() => navigate('/booking')}
            >
              Book Flight
            </Button>
            <Button
              variant="outline"
              size="md"
              icon={Wallet}
              className="!bg-[#142B4A]/70 hover:!bg-[#142B4A] !text-[#FFFFFF] !border-white/25 backdrop-blur-md"
              onClick={() => navigate('/financial-management')}
            >
              Financial Management
            </Button>
          </div>
        </div>

        {/* Subtle Live Telemetry Glass Chip (uses genuine loaded metrics when present) */}
        {metrics && (
          <div className="hidden xl:flex flex-col gap-2 rounded-2xl bg-[#0D1E36]/65 backdrop-blur-md border border-white/15 px-4 py-3.5 text-white shrink-0 shadow-lg min-w-[215px]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]">
              Live Workspace Snapshot
            </span>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#CBD5E1] block text-[11px]">Upcoming</span>
                <span className="text-lg font-bold tabular-nums">{metrics.upcomingEventsCount}</span>
              </div>
              <div>
                <span className="text-[#CBD5E1] block text-[11px]">Passengers</span>
                <span className="text-lg font-bold tabular-nums">{metrics.totalTravellers}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
