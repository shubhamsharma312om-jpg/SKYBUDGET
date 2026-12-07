/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Star,
  Clock,
  ExternalLink,
  Navigation,
  Plane,
  ImageOff,
  Camera,
  Loader2,
  Scale,
  Route,
  Check,
  Plus,
} from 'lucide-react';
import { Badge } from '../../../design-system';
import { ATTRACTION_CATEGORY_MAP } from '../data/attractionCategories';

function formatReviewCount(count) {
  const n = Number(count);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 100000) return `${(n / 100000).toFixed(1)}L reviews`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k reviews`;
  return `${n} reviews`;
}

export default function CityAttractionCard({
  place,
  cityName = 'India',
  airportCode = 'AIRPORT',
  wikimediaPhoto = null,
  photoLoading = false,
  cityFallbackImage = '/assets/cities/hyderabad.webp',
  isSelected = false,
  isInRoute = false,
  routeSequenceNumber = null,
  onSelect,
  onToggleRoute,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const activePhotoUrl =
    place.hasGooglePhoto && place.photoUrl
      ? place.photoUrl
      : wikimediaPhoto?.photoUrl || null;

  useEffect(() => {
    setImgFailed(false);
  }, [place.id, activePhotoUrl]);

  const catMeta = ATTRACTION_CATEGORY_MAP[place.categoryId] || {
    label: place.categoryLabel || 'Attraction',
    accentHex: '#2563EB',
    bgSoftHex: '#EFF6FF',
    borderHex: '#BFDBFE',
  };
  const CatIcon = catMeta.icon || MapPin;
  const showPhoto = Boolean(activePhotoUrl && !imgFailed);
  const isGoogleSource = Boolean(place.hasGooglePhoto && place.photoUrl && !imgFailed);
  const isWikimediaSource = Boolean(showPhoto && !isGoogleSource && wikimediaPhoto);

  return (
    <article
      onClick={() => onSelect?.(place)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(place);
        }
      }}
      className={`group rounded-2xl border bg-[#FFFFFF] overflow-hidden flex flex-col justify-between transition-all duration-150 cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
        isSelected
          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/25 shadow-md'
          : 'border-[#CBD5E1] hover:border-[#94A3B8] hover:shadow-sm'
      }`}
    >
      <div>
        {/* Photograph Header (Google Photo -> Wikimedia Commons Photo -> Honest Fallback) */}
        <div className="relative h-48 w-full bg-[#0F2342] overflow-hidden">
          {showPhoto ? (
            <img
              src={activePhotoUrl}
              alt={`${place.name} in ${cityName}`}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <>
              <img
                src={cityFallbackImage}
                alt={`${cityName} city overview fallback visual`}
                loading="lazy"
                className="w-full h-full object-cover opacity-40"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(135deg, rgba(15,35,66,0.84) 0%, ${catMeta.accentHex}CC 100%)`,
                }}
              />
              <div className="absolute inset-0 p-4 flex flex-col items-center justify-center text-center text-[#FFFFFF]/95 gap-2">
                <div className="w-10 h-10 rounded-full bg-[#FFFFFF]/15 border border-[#FFFFFF]/30 flex items-center justify-center">
                  {photoLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <CatIcon className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0F172A]/50 border border-[#FFFFFF]/20 text-[#E2E8F0]">
                  {photoLoading ? (
                    <span>Searching Wikimedia Commons...</span>
                  ) : (
                    <>
                      <ImageOff className="w-3 h-3" aria-hidden="true" />
                      <span>City Fallback · No Verified Photo</span>
                    </>
                  )}
                </span>
              </div>
            </>
          )}

          {/* Top Left Category Pill */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-[#FFFFFF] shadow-xs"
              style={{ backgroundColor: catMeta.accentHex }}
            >
              <CatIcon className="w-3 h-3" aria-hidden="true" />
              <span>{catMeta.shortLabel}</span>
            </span>
          </div>

          {/* Top Right Rating Pill */}
          {place.rating !== null && (
            <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#0F172A]/80 backdrop-blur-xs text-[#FFFFFF] text-xs font-bold tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#FBBF24]" aria-hidden="true" />
              <span>{place.rating.toFixed(1)}</span>
            </div>
          )}

          {/* Bottom Source Attribution Pill when photo exists */}
          {isGoogleSource && place.photoAttributions?.length > 0 && (
            <div className="absolute bottom-2 left-2 right-2 px-2 py-0.5 rounded bg-[#0F172A]/75 text-[10px] text-[#E2E8F0] truncate">
              Photo: {place.photoAttributions[0].displayName} (Google)
            </div>
          )}
          {isWikimediaSource && (
            <div className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded-md bg-[#0F172A]/80 backdrop-blur-xs text-[10px] text-[#F8FAFC] flex items-center justify-between gap-2">
              <span className="truncate inline-flex items-center gap-1">
                <Camera className="w-3 h-3 text-[#93C5FD] shrink-0" aria-hidden="true" />
                <span>{wikimediaPhoto.photographer}</span>
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#FFFFFF]/15 font-mono text-[9px] font-bold shrink-0">
                {wikimediaPhoto.licenseName}
              </span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4 space-y-2.5">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-[#142B4A] leading-snug line-clamp-2">
              {place.name}
            </h3>
            {place.primaryTypeLabel && (
              <p className="text-[11px] font-semibold text-[#2563EB]">
                {place.primaryTypeLabel}
              </p>
            )}
          </div>

          {(place.description || wikimediaPhoto?.description) && (
            <p className="text-xs text-[#475569] leading-relaxed line-clamp-2">
              {place.description || wikimediaPhoto?.description}
            </p>
          )}

          <p className="text-xs text-[#64748B] flex items-start gap-1.5 leading-snug">
            <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="line-clamp-2">{place.formattedAddress}</span>
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {place.openingHours?.available && (
              <Badge
                variant={place.openingHours.openNow === false ? 'warning' : 'success'}
                size="sm"
              >
                <Clock className="w-3 h-3 mr-1 inline" aria-hidden="true" />
                {place.openingHours.openNow === true
                  ? 'Open Now'
                  : place.openingHours.openNow === false
                  ? 'Closed Now'
                  : 'Hours Listed'}
              </Badge>
            )}
            {place.userRatingCount !== null && (
              <span className="text-[11px] text-[#64748B] font-medium tabular-nums">
                {formatReviewCount(place.userRatingCount)}
              </span>
            )}
          </div>

          {/* Explicit Wikimedia Commons Attribution & Licence Bar */}
          {isWikimediaSource && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="pt-2 mt-1 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#64748B]"
            >
              <a
                href={wikimediaPhoto.descriptionPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
              >
                <span>Wikimedia Commons</span>
                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
              </a>

              {wikimediaPhoto.licenseUrl ? (
                <a
                  href={wikimediaPhoto.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#142B4A] hover:underline"
                >
                  <Scale className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>{wikimediaPhoto.licenseName}</span>
                </a>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Scale className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>{wikimediaPhoto.licenseName}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Distance & Google Maps URI */}
      <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2.5 text-[#475569] font-semibold tabular-nums">
          {place.distanceFromCenterKm !== null && (
            <span className="inline-flex items-center gap-1" title={`Distance from ${cityName} Centre`}>
              <Navigation className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
              {place.distanceFromCenterKm} km ctr
            </span>
          )}
          {place.distanceFromAirportKm !== null && (
            <span className="inline-flex items-center gap-1" title={`Distance from ${airportCode} Airport`}>
              <Plane className="w-3 h-3 text-[#0D9488]" aria-hidden="true" />
              {place.distanceFromAirportKm} km {airportCode}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleRoute && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleRoute(place);
              }}
              aria-pressed={isInRoute}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                routeSequenceNumber
                  ? 'bg-[#2563EB] text-[#FFFFFF] hover:bg-[#1D4ED8]'
                  : isInRoute
                    ? 'bg-[#0F766E] text-[#FFFFFF] hover:bg-[#115E59]'
                    : 'bg-[#FFFFFF] text-[#142B4A] border border-[#CBD5E1] hover:border-[#2563EB] hover:text-[#2563EB]'
              }`}
            >
              {routeSequenceNumber ? (
                <>
                  <Route className="w-3 h-3" aria-hidden="true" />
                  <span>Stop #{routeSequenceNumber}</span>
                </>
              ) : isInRoute ? (
                <>
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>In Route</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Add to Route</span>
                </>
              )}
            </button>
          )}

          {place.googleMapsUri && (
            <a
              href={place.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
            >
              <span>Maps</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
