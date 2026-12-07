/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AIRPORTS } from '../../shared/constants/airports';

export const INDIA_MAP_DEFAULT_CENTER = {
  lat: 21.1458,
  lng: 79.0882,
};

export const INDIA_MAP_DEFAULT_ZOOM = 5;

export const MAP_TYPE_OPTIONS = [
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'terrain', label: 'Terrain' },
];

/**
 * Authoritative WGS-84 airport coordinates, verified city-centre references,
 * geographical search radii, and visual theme metadata for all 6 domestic SKYBUDGET cities.
 */
const AIRPORT_GEO_METADATA = {
  DEL: {
    lat: 28.5562,
    lng: 77.1000,
    cityCenter: { lat: 28.6139, lng: 77.2090 },
    cityCenterLabel: 'Connaught Place / New Delhi Centre',
    geoAliases: ['delhi', 'new delhi', 'delhi ncr', 'old delhi', 'noida', 'gurugram'],
    searchRadiusMeters: 34000,
    maxDistanceFromCenterKm: 60,
    discoveryEnabled: true,
    fallbackImage: '/assets/cities/delhi.webp',
    region: 'Northern Hub',
    accentHex: '#2563EB',
    bgSoftHex: '#EFF6FF',
    borderHex: '#93C5FD',
  },
  BOM: {
    lat: 19.0896,
    lng: 72.8656,
    cityCenter: { lat: 19.0760, lng: 72.8777 },
    cityCenterLabel: 'Mumbai Metropolitan Centre',
    geoAliases: ['mumbai', 'bombay', 'maharashtra', 'colaba', 'bandra', 'elephanta'],
    searchRadiusMeters: 35000,
    maxDistanceFromCenterKm: 60,
    discoveryEnabled: true,
    fallbackImage: '/assets/cities/mumbai.webp',
    region: 'Western Hub',
    accentHex: '#D97706',
    bgSoftHex: '#FFFBEB',
    borderHex: '#FCD34D',
  },
  BLR: {
    lat: 13.1986,
    lng: 77.7066,
    cityCenter: { lat: 12.9716, lng: 77.5946 },
    cityCenterLabel: 'MG Road / Bengaluru Centre',
    geoAliases: ['bangalore', 'bengaluru', 'karnataka', 'devanahalli'],
    searchRadiusMeters: 35000,
    maxDistanceFromCenterKm: 60,
    discoveryEnabled: true,
    fallbackImage: '/assets/cities/bangalore.webp',
    region: 'Southern Tech Hub',
    accentHex: '#0D9488',
    bgSoftHex: '#F0FDFA',
    borderHex: '#5EEAD4',
  },
  CCU: {
    lat: 22.6547,
    lng: 88.4467,
    cityCenter: { lat: 22.5726, lng: 88.3639 },
    cityCenterLabel: 'Esplanade / Kolkata Centre',
    geoAliases: ['kolkata', 'calcutta', 'west bengal', 'howrah', 'dakshineswar', 'belur'],
    searchRadiusMeters: 32000,
    maxDistanceFromCenterKm: 55,
    discoveryEnabled: true,
    fallbackImage: '/assets/cities/kolkata.webp',
    region: 'Eastern Hub',
    accentHex: '#E11D48',
    bgSoftHex: '#FFF1F2',
    borderHex: '#FDA4AF',
  },
  HYD: {
    lat: 17.2403,
    lng: 78.4294,
    cityCenter: { lat: 17.3850, lng: 78.4867 },
    cityCenterLabel: 'Hyderabad City Centre',
    geoAliases: ['hyderabad', 'secunderabad', 'golconda', 'telangana'],
    searchRadiusMeters: 35000,
    maxDistanceFromCenterKm: 60,
    discoveryEnabled: true,
    fallbackImage: '/assets/cities/hyderabad.webp',
    region: 'Deccan Hub',
    accentHex: '#4F46E5',
    bgSoftHex: '#EEF2FF',
    borderHex: '#A5B4FC',
  },
  MAA: {
    lat: 12.9941,
    lng: 80.1709,
    cityCenter: { lat: 13.0827, lng: 80.2707 },
    cityCenterLabel: 'Chennai City Centre',
    geoAliases: ['chennai', 'madras', 'tamil nadu', 'mylapore', 'marina'],
    searchRadiusMeters: 35000,
    maxDistanceFromCenterKm: 65,
    discoveryEnabled: true,
    fallbackImage: '/assets/cities/chennai.webp',
    region: 'Coromandel Hub',
    accentHex: '#0284C7',
    bgSoftHex: '#F0F9FF',
    borderHex: '#7DD3FC',
  },
};

export function formatCoordinates(lat, lng) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(Number(lat)).toFixed(4)}° ${latDir}, ${Math.abs(Number(lng)).toFixed(4)}° ${lngDir}`;
}

export const INDIA_AIRPORT_HUBS = AIRPORTS.map((airport) => {
  const geo = AIRPORT_GEO_METADATA[airport.code];
  if (!geo) {
    return null;
  }
  return {
    ...airport,
    ...geo,
    position: { lat: geo.lat, lng: geo.lng },
    formattedCoords: formatCoordinates(geo.lat, geo.lng),
  };
}).filter(Boolean);
