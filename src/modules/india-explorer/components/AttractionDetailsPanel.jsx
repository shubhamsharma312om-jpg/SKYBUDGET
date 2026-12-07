/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Star,
  Clock,
  Globe,
  ExternalLink,
  Navigation,
  Plane,
  Compass,
  ImageOff,
  Camera,
  Scale,
  Loader2,
} from 'lucide-react';
import { Badge, Button } from '../../../design-system';
import { ATTRACTION_CATEGORY_MAP } from '../data/attractionCategories';

export default function AttractionDetailsPanel({
  place,
  cityHub,
  wikimediaPhoto = null,
  photoLoading = false,
  onFocusOnMap,
  onResetCityView,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const activePhotoUrl =
    place?.hasGooglePhoto && place?.photoUrl
      ? place.photoUrl
      : wikimediaPhoto?.photoUrl || null;

  useEffect(() => {
    setImgFailed(false);
  }, [place?.id, activePhotoUrl]);

  if (!place) {
    return (
      <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] p-5 space-y-3 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#142B4A]">
              Select a Destination
            </h3>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              Click any attraction pin on the {cityHub?.city || 'city'} map or select a destination card below to view full address, timings, ratings, verified Wikimedia Commons photography, and official links.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const catMeta = ATTRACTION_CATEGORY_MAP[place.categoryId] || {
    label: place.categoryLabel || 'Attraction',
    accentHex: '#2563EB',
    bgSoftHex: '#EFF6FF',
    borderHex: '#BFDBFE',
  };
  const showPhoto = Boolean(activePhotoUrl && !imgFailed);
  const isGoogleSource = Boolean(place.hasGooglePhoto && place.photoUrl && !imgFailed);
  const isWikimediaSource = Boolean(showPhoto && !isGoogleSource && wikimediaPhoto);

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] overflow-hidden shadow-xs">
      {/* Header Banner */}
      <div
        className="p-4 text-[#FFFFFF] space-y-2"
        style={{
          background: `linear-gradient(135deg, #142B4A 0%, ${catMeta.accentHex} 100%)`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="neutral" size="sm">
            {catMeta.label}
          </Badge>
          {place.rating !== null && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0F172A]/40 text-xs font-extrabold tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#FBBF24] text-[#FBBF24]" aria-hidden="true" />
              {place.rating.toFixed(1)}
              {place.userRatingCount !== null && (
                <span className="text-[10px] font-normal opacity-90">
                  ({place.userRatingCount.toLocaleString('en-IN')})
                </span>
              )}
            </span>
          )}
        </div>
        <h3 className="text-lg font-extrabold leading-snug">{place.name}</h3>
        {place.primaryTypeLabel && (
          <p className="text-xs text-[#FFFFFF]/85">{place.primaryTypeLabel}</p>
        )}
      </div>

      {/* Real Photograph + Complete Source / Photographer / Licence Attribution */}
      {showPhoto ? (
        <div className="border-b border-[#E2E8F0]">
          <div className="relative aspect-[16/10] w-full bg-[#0F172A] overflow-hidden">
            <img
              src={activePhotoUrl}
              alt={`${place.name} photograph`}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>

          {isGoogleSource && place.photoAttributions?.length > 0 && (
            <div className="px-4 py-2 bg-[#F8FAFC] text-[11px] text-[#475569]">
              Photo by{' '}
              {place.photoAttributions[0].uri ? (
                <a
                  href={place.photoAttributions[0].uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#2563EB] hover:underline"
                >
                  {place.photoAttributions[0].displayName}
                </a>
              ) : (
                <strong>{place.photoAttributions[0].displayName}</strong>
              )}{' '}
              via Google Places
            </div>
          )}

          {isWikimediaSource && (
            <div className="px-4 py-2.5 bg-[#F8FAFC] space-y-1 text-[11px] text-[#475569]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#142B4A] truncate">
                  <Camera className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                  <span>{wikimediaPhoto.photographer}</span>
                </span>
                <span className="text-[10px] font-semibold text-[#64748B] shrink-0">
                  Wikimedia Commons
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <Scale className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
                  <span>Licence: </span>
                  {wikimediaPhoto.licenseUrl ? (
                    <a
                      href={wikimediaPhoto.licenseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[#2563EB] hover:underline"
                    >
                      {wikimediaPhoto.licenseName}
                    </a>
                  ) : (
                    <strong>{wikimediaPhoto.licenseName}</strong>
                  )}
                </span>

                <div className="flex items-center gap-2.5">
                  <a
                    href={wikimediaPhoto.descriptionPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                  >
                    <span>Commons File</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                  {wikimediaPhoto.originalUrl && (
                    <a
                      href={wikimediaPhoto.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#0D9488] hover:underline"
                    >
                      <span>Original</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-2 text-[11px] text-[#64748B]">
          {photoLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB] shrink-0" aria-hidden="true" />
              <span>Searching Wikimedia Commons for verified photography...</span>
            </>
          ) : (
            <>
              <ImageOff className="w-3.5 h-3.5 shrink-0 text-[#94A3B8]" aria-hidden="true" />
              <span>No high-confidence public photograph matched on Wikimedia Commons; displaying fallback card.</span>
            </>
          )}
        </div>
      )}

      {/* Detailed Fields */}
      <div className="p-4 space-y-3.5 text-xs">
        {(place.description || wikimediaPhoto?.description) && (
          <div
            className="rounded-xl border p-3 leading-relaxed text-[#334155]"
            style={{
              backgroundColor: catMeta.bgSoftHex,
              borderColor: catMeta.borderHex,
            }}
          >
            {place.description || wikimediaPhoto?.description}
          </div>
        )}

        <div className="space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
            Address
          </span>
          <p className="text-[#172033] font-medium flex items-start gap-1.5 leading-snug">
            <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{place.formattedAddress}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Navigation className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
              From City Centre
            </span>
            <strong className="text-sm text-[#142B4A] font-extrabold tabular-nums mt-0.5 block">
              {place.distanceFromCenterKm !== null ? `${place.distanceFromCenterKm} km` : '—'}
            </strong>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
              <Plane className="w-3 h-3 text-[#0D9488]" aria-hidden="true" />
              From {cityHub?.code || 'Airport'}
            </span>
            <strong className="text-sm text-[#142B4A] font-extrabold tabular-nums mt-0.5 block">
              {place.distanceFromAirportKm !== null ? `${place.distanceFromAirportKm} km` : '—'}
            </strong>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
            Coordinates (WGS-84)
          </span>
          <p className="font-mono font-bold text-[#142B4A] tabular-nums">
            {place.position.lat.toFixed(5)}° N, {place.position.lng.toFixed(5)}° E
          </p>
        </div>

        {place.openingHours?.available && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                Opening Hours
              </span>
              {place.openingHours.openNow !== null && (
                <Badge
                  variant={place.openingHours.openNow ? 'success' : 'warning'}
                  size="sm"
                >
                  {place.openingHours.openNow ? 'Open Now' : 'Closed'}
                </Badge>
              )}
            </div>
            {place.openingHours.weekdayDescriptions?.length > 0 && (
              <ul className="space-y-0.5 text-[11px] text-[#475569] max-h-28 overflow-y-auto">
                {place.openingHours.weekdayDescriptions.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Map Navigation & Official External Links */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Navigation}
            onClick={() => onFocusOnMap?.(place)}
          >
            Focus Marker
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetCityView}
          >
            Reset City View
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E2E8F0]">
          {place.googleMapsUri && (
            <a
              href={place.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
          {place.websiteUri && (
            <a
              href={place.websiteUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#0D9488] hover:underline"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Official Website</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
