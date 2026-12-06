/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Curated local visual media assets for SKYBUDGET.
 * Strictly sourced from verified files copied into /public/assets/.
 */

export const CITY_MEDIA = {
  Delhi: {
    city: 'Delhi',
    code: 'DEL',
    landmark: 'India Gate · New Delhi',
    state: 'Delhi NCR',
    image: '/assets/cities/delhi.webp',
    alt: 'India Gate monument in New Delhi at golden hour',
  },
  Mumbai: {
    city: 'Mumbai',
    code: 'BOM',
    landmark: 'Gateway of India · Marine Harbour',
    state: 'Maharashtra',
    image: '/assets/cities/mumbai.webp',
    alt: 'Gateway of India overlooking Mumbai harbour at sunrise',
  },
  Bangalore: {
    city: 'Bangalore',
    code: 'BLR',
    landmark: 'Vidhana Soudha · Bengaluru',
    state: 'Karnataka',
    image: '/assets/cities/bangalore.webp',
    alt: 'Vidhana Soudha architectural landmark in Bangalore framed by gardens',
  },
  Kolkata: {
    city: 'Kolkata',
    code: 'CCU',
    landmark: 'Howrah Bridge · Hooghly River',
    state: 'West Bengal',
    image: '/assets/cities/kolkata.webp',
    alt: 'Howrah Bridge illuminated above the Hooghly River in Kolkata',
  },
  Hyderabad: {
    city: 'Hyderabad',
    code: 'HYD',
    landmark: 'Charminar · Old City Heritage',
    state: 'Telangana',
    image: '/assets/cities/hyderabad.webp',
    alt: 'Historic Charminar monument glowing at sunset in Hyderabad',
  },
  Chennai: {
    city: 'Chennai',
    code: 'MAA',
    landmark: 'Marina Beach · Coromandel Coast',
    state: 'Tamil Nadu',
    image: '/assets/cities/chennai.webp',
    alt: 'Marina Beach shoreline in Chennai with calm morning waves',
  },
};

const CITY_ALIASES = {
  del: 'Delhi',
  delhi: 'Delhi',
  'new delhi': 'Delhi',
  bom: 'Mumbai',
  mumbai: 'Mumbai',
  blr: 'Bangalore',
  bangalore: 'Bangalore',
  bengaluru: 'Bangalore',
  ccu: 'Kolkata',
  kolkata: 'Kolkata',
  hyd: 'Hyderabad',
  hyderabad: 'Hyderabad',
  maa: 'Chennai',
  chennai: 'Chennai',
};

export function getCityMedia(cityOrCode) {
  if (!cityOrCode) return null;
  const normalized = String(cityOrCode).trim().toLowerCase();
  const canonicalCity = CITY_ALIASES[normalized];
  return canonicalCity ? CITY_MEDIA[canonicalCity] || null : null;
}

export const SKYBUDGET_MEDIA = {
  videos: {
    sunriseToSky: {
      src: '/assets/videos/sunrise-to-sky.mp4',
      poster: '/assets/aviation/hero-poster.png',
      alt: 'Commercial jetliner at sunlit glass terminal ascending from sunrise into the sky',
    },
    travelPlaces: {
      src: '/assets/videos/travel-places.mp4',
      poster: '/assets/aviation/india-flight-network.webp',
      alt: 'Scenic tour across India showcase cities: Hyderabad, Bangalore, Delhi, Mumbai, Chennai, and Kolkata',
    },
  },
  aviation: {
    heroPoster: {
      src: '/assets/aviation/hero-poster.png',
      alt: 'Modern commercial airliner parked beside a glass airport terminal at sunset',
    },
    indiaFlightNetwork: {
      src: '/assets/aviation/india-flight-network.webp',
      alt: '3D topographic map of India illustrating domestic aviation corridors across key hubs',
    },
    jetAboveClouds: {
      src: '/assets/aviation/jet-above-clouds.webp',
      alt: 'Creamy-white airliner soaring above sunlit clouds and snow-capped mountain peaks',
    },
    departuresLounge: {
      src: '/assets/aviation/departures-lounge.png',
      alt: 'Airport terminal departures lounge looking out at aircraft during golden hour',
    },
    globalFlightNetwork: {
      src: '/assets/aviation/global-flight-network.png',
      alt: 'Connected aviation flight network visual over warm horizon',
    },
    airlinerGoldenLandscapes: {
      src: '/assets/aviation/airliner-golden-landscapes.png',
      alt: 'Commercial aircraft cruising smoothly above sunlit terrain',
    },
  },
  gifs: {
    flightClouds: {
      src: '/assets/gifs/flight-clouds.gif',
      fallback: '/assets/aviation/jet-above-clouds.webp',
      alt: 'Animated aircraft gliding above serene clouds and alpine peaks',
    },
    airportConcourse: {
      src: '/assets/gifs/airport-concourse.gif',
      fallback: '/assets/aviation/departures-lounge.png',
      alt: 'Animated sunlit glass airport concourse with passengers heading to boarding gate',
    },
  },
};
