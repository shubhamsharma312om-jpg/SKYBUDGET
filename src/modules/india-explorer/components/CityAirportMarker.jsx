/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AdvancedMarker } from '@vis.gl/react-google-maps';
import { Plane } from 'lucide-react';

export default function CityAirportMarker({ hub, isSelected, onSelect }) {
  return (
    <AdvancedMarker
      position={hub.position}
      title={`${hub.city} (${hub.code}) — ${hub.name}`}
      zIndex={isSelected ? 50 : 10}
      onClick={() => onSelect?.(hub)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(hub);
        }}
        aria-label={`${hub.city} Airport ${hub.code}`}
        className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
      >
        {/* Main Pin Pill */}
        <div
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold tracking-wide shadow-md transition-all duration-150 border-2 ${
            isSelected
              ? 'scale-110 ring-4 ring-[#FFFFFF]/80 text-[#FFFFFF]'
              : 'bg-[#FFFFFF] text-[#142B4A] hover:scale-105'
          }`}
          style={{
            backgroundColor: isSelected ? hub.accentHex : '#FFFFFF',
            borderColor: hub.accentHex,
          }}
        >
          <span
            className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isSelected ? '#FFFFFF28' : hub.bgSoftHex,
              color: isSelected ? '#FFFFFF' : hub.accentHex,
            }}
          >
            <Plane className="w-2.5 h-2.5" aria-hidden="true" />
          </span>
          <span className="font-mono leading-none">{hub.code}</span>
          <span
            className={`text-[10px] font-semibold leading-none ${
              isSelected ? 'text-[#FFFFFF]/95' : 'text-[#475569]'
            }`}
          >
            {hub.city}
          </span>
        </div>

        {/* Bottom Pointer Triangle */}
        <span
          className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] -mt-[1px] drop-shadow-xs"
          style={{ borderTopColor: hub.accentHex }}
        />
      </button>
    </AdvancedMarker>
  );
}
