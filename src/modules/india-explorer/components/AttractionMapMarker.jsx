/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AdvancedMarker } from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';
import { ATTRACTION_CATEGORY_MAP } from '../data/attractionCategories';

export default function AttractionMapMarker({
  place,
  isSelected = false,
  isInRouteSelection = false,
  routeSequenceNumber = null,
  onSelect,
}) {
  const catMeta = ATTRACTION_CATEGORY_MAP[place.categoryId] || {
    accentHex: '#2563EB',
    shortLabel: 'Attraction',
    icon: MapPin,
  };
  const Icon = catMeta.icon || MapPin;
  const isRouteOrdered = Number.isInteger(routeSequenceNumber) && routeSequenceNumber > 0;
  const activeBorderColor = isRouteOrdered
    ? '#1D4ED8'
    : isInRouteSelection
      ? '#0F766E'
      : catMeta.accentHex;
  const markerBg = isSelected
    ? activeBorderColor
    : isRouteOrdered
      ? '#EFF6FF'
      : '#FFFFFF';

  return (
    <AdvancedMarker
      position={place.position}
      title={`${isRouteOrdered ? `#${routeSequenceNumber} ` : ''}${place.name} (${place.categoryLabel})`}
      zIndex={isSelected ? 95 : isRouteOrdered ? 85 : isInRouteSelection ? 55 : 20}
      onClick={() => onSelect?.(place)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(place);
        }}
        aria-label={`${isRouteOrdered ? `Stop ${routeSequenceNumber}: ` : ''}${place.name} — ${place.categoryLabel}`}
        className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
      >
        <div
          className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold shadow-md transition-all duration-150 border-2 ${
            isSelected
              ? 'scale-115 ring-4 ring-[#FFFFFF]/90 text-[#FFFFFF]'
              : isRouteOrdered
                ? 'scale-105 ring-2 ring-[#2563EB]/30 text-[#142B4A] hover:scale-110'
                : 'bg-[#FFFFFF] text-[#142B4A] hover:scale-105'
          }`}
          style={{
            backgroundColor: markerBg,
            borderColor: activeBorderColor,
          }}
        >
          {isRouteOrdered ? (
            <span
              className={`w-4 h-4 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                isSelected ? 'bg-[#FFFFFF] text-[#1D4ED8]' : 'bg-[#2563EB] text-[#FFFFFF]'
              }`}
            >
              {routeSequenceNumber}
            </span>
          ) : (
            <Icon
              className="w-3 h-3 shrink-0"
              style={{ color: isSelected ? '#FFFFFF' : activeBorderColor }}
              aria-hidden="true"
            />
          )}
          {isSelected && (
            <span className="max-w-[130px] truncate">{place.name}</span>
          )}
          {!isSelected && !isRouteOrdered && place.rating !== null && (
            <span className="text-[10px] font-extrabold tabular-nums">
              {place.rating.toFixed(1)}
            </span>
          )}
        </div>
        <span
          className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] -mt-[1px]"
          style={{ borderTopColor: activeBorderColor }}
        />
      </button>
    </AdvancedMarker>
  );
}
