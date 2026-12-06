/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MapPin, Plane, ArrowRight } from 'lucide-react';
import { getCityMedia, SKYBUDGET_MEDIA } from '../constants/mediaAssets';

/**
 * Displays dynamic visual previews for SKYBUDGET's 6 supported Indian aviation hubs:
 * Delhi, Mumbai, Bangalore, Kolkata, Hyderabad, and Chennai.
 */
export default function CityRoutePreview({
  sourceCity,
  destinationCity,
  compact = false,
  className = '',
}) {
  const originMedia = getCityMedia(sourceCity);
  const destMedia = getCityMedia(destinationCity);

  if (!originMedia && !destMedia) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border border-[#DFD7C8] bg-gradient-to-br from-[#FFFFFF] via-[#FAF8F3] to-[#F3F7FD] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,74,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#142B4A]">
          <span className="w-6 h-6 rounded-lg bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] inline-flex items-center justify-center">
            <Plane className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span>
            {originMedia && destMedia
              ? `${originMedia.city} (${originMedia.code}) → ${destMedia.city} (${destMedia.code}) Corridor`
              : `${(destMedia || originMedia).city} Destination Showcase`}
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#64748B]">
          Domestic Indian Aviation Hub Preview
        </span>
      </div>

      <div
        className={`grid gap-3 ${
          originMedia && destMedia ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {[
          originMedia ? { ...originMedia, role: 'Origin Hub' } : null,
          destMedia ? { ...destMedia, role: 'Destination Hub' } : null,
        ]
          .filter(Boolean)
          .map((item, idx) => (
            <div
              key={`${item.code}-${idx}`}
              className="group relative overflow-hidden rounded-xl border border-[#E2D9C8] bg-[#142B4A] sb-card-elevate"
            >
              <div className={compact ? 'aspect-[16/7]' : 'aspect-[16/8]'}>
                <img
                  src={item.image}
                  alt={item.alt}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = SKYBUDGET_MEDIA.aviation.indiaFlightNetwork.src;
                  }}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0D1E36]/90 via-[#142B4A]/35 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#FAF8F3]/95 text-[#142B4A] border border-[#E2D9C8] shadow-xs">
                    <MapPin className="w-2.5 h-2.5 text-[#2563EB]" aria-hidden="true" />
                    {item.role} · {item.code}
                  </span>
                  <h4 className="text-sm sm:text-base font-bold text-[#FFFFFF] mt-1 leading-tight drop-shadow-sm">
                    {item.city}
                  </h4>
                  <p className="text-[11px] text-[#E2E8F0] truncate">
                    {item.landmark}
                  </p>
                </div>
                {originMedia && destMedia && idx === 0 && (
                  <span className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#2563EB]/90 text-white border border-white/25 shadow-sm shrink-0">
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                )}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
