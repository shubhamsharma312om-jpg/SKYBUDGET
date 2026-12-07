/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Maintainable city-specific indicative local ground transport pricing
 * assumptions (in INR) across SKYBUDGET's six supported Indian airport hubs.
 *
 * IMPORTANT: These are indicative planning estimates ONLY—never live
 * taxi quotations, official metro fare tables, or transport bookings.
 */

export const TRANSPORT_MODES = [
  {
    id: 'budget',
    label: 'Budget',
    title: 'Public Transit (Metro, Bus & Shared)',
    description:
      'Economical metro trains, city buses & shared transit. Priced per traveller.',
    pricingUnit: 'PER_TRAVELLER',
    vehicleCapacity: 1,
    accentHex: '#0F766E',
  },
  {
    id: 'standard',
    label: 'Standard',
    title: 'App Cab / Regular Taxi (Up to 4 Pax)',
    description:
      'App-based sedans & metered city cabs for up to 4 passengers per cab.',
    pricingUnit: 'PER_VEHICLE',
    vehicleCapacity: 4,
    accentHex: '#2563EB',
  },
  {
    id: 'premium',
    label: 'Premium',
    title: 'Premium Cab / Private SUV (Up to 6 Pax)',
    description:
      'Private comfort SUVs / executive chauffeurs for up to 6 passengers per vehicle.',
    pricingUnit: 'PER_VEHICLE',
    vehicleCapacity: 6,
    accentHex: '#7C3AED',
  },
];

export const TRANSPORT_MODE_MAP = Object.fromEntries(
  TRANSPORT_MODES.map((m) => [m.id, m])
);

export const CITY_TRANSPORT_ASSUMPTIONS = {
  DEL: {
    city: 'Delhi',
    code: 'DEL',
    modes: {
      budget: {
        baseFare: 20,
        perKmRate: 4,
        minFare: 20,
        airportTripSurcharge: 50,
        assumptionNote: 'Metro/bus baseline + Airport Express corridor surcharge',
      },
      standard: {
        baseFare: 60,
        perKmRate: 18,
        minFare: 120,
        airportTripSurcharge: 140,
        assumptionNote: 'App sedan base + per-km fare + IGI airport pickup toll',
      },
      premium: {
        baseFare: 180,
        perKmRate: 30,
        minFare: 400,
        airportTripSurcharge: 250,
        assumptionNote: 'Private SUV/Innova rate + IGI terminal parking/toll',
      },
    },
  },
  BOM: {
    city: 'Mumbai',
    code: 'BOM',
    modes: {
      budget: {
        baseFare: 20,
        perKmRate: 4.5,
        minFare: 20,
        airportTripSurcharge: 40,
        assumptionNote: 'Mumbai Metro / AC bus / suburban rail planning estimate',
      },
      standard: {
        baseFare: 65,
        perKmRate: 21,
        minFare: 140,
        airportTripSurcharge: 160,
        assumptionNote: 'App cab / Kaali-Peeli AC taxi + Sea Link/airport fee',
      },
      premium: {
        baseFare: 220,
        perKmRate: 35,
        minFare: 450,
        airportTripSurcharge: 280,
        assumptionNote: 'Private executive SUV + CSMIA parking & express tolls',
      },
    },
  },
  BLR: {
    city: 'Bangalore',
    code: 'BLR',
    modes: {
      budget: {
        baseFare: 25,
        perKmRate: 5,
        minFare: 25,
        airportTripSurcharge: 80,
        assumptionNote: 'Namma Metro + BMTC Vayu Vajra airport shuttle surcharge',
      },
      standard: {
        baseFare: 65,
        perKmRate: 22,
        minFare: 150,
        airportTripSurcharge: 180,
        assumptionNote: 'App cab + Devanahalli KIA airport expressway toll',
      },
      premium: {
        baseFare: 200,
        perKmRate: 34,
        minFare: 450,
        airportTripSurcharge: 300,
        assumptionNote: 'Private SUV + BLR airport expressway tolls',
      },
    },
  },
  CCU: {
    city: 'Kolkata',
    code: 'CCU',
    modes: {
      budget: {
        baseFare: 15,
        perKmRate: 3.5,
        minFare: 15,
        airportTripSurcharge: 40,
        assumptionNote: 'Kolkata Metro & AC Volvo airport shuttle estimate',
      },
      standard: {
        baseFare: 50,
        perKmRate: 16,
        minFare: 100,
        airportTripSurcharge: 120,
        assumptionNote: 'App cab / yellow AC taxi + CCU airport pickup surcharge',
      },
      premium: {
        baseFare: 150,
        perKmRate: 26,
        minFare: 350,
        airportTripSurcharge: 220,
        assumptionNote: 'Private SUV chauffeur + airport parking allowance',
      },
    },
  },
  HYD: {
    city: 'Hyderabad',
    code: 'HYD',
    modes: {
      budget: {
        baseFare: 20,
        perKmRate: 4,
        minFare: 20,
        airportTripSurcharge: 70,
        assumptionNote: 'Hyderabad Metro + Pushpak Shamshabad airport liner',
      },
      standard: {
        baseFare: 55,
        perKmRate: 18,
        minFare: 120,
        airportTripSurcharge: 150,
        assumptionNote: 'App cab / ORR expressway airport taxi estimate',
      },
      premium: {
        baseFare: 180,
        perKmRate: 29,
        minFare: 380,
        airportTripSurcharge: 260,
        assumptionNote: 'Private SUV + Outer Ring Road airport tolls',
      },
    },
  },
  MAA: {
    city: 'Chennai',
    code: 'MAA',
    modes: {
      budget: {
        baseFare: 20,
        perKmRate: 4,
        minFare: 20,
        airportTripSurcharge: 40,
        assumptionNote: 'Chennai Metro directly to MAA + MTC city transit',
      },
      standard: {
        baseFare: 55,
        perKmRate: 19,
        minFare: 120,
        airportTripSurcharge: 140,
        assumptionNote: 'App cab / call taxi + MAA airport parking fee',
      },
      premium: {
        baseFare: 170,
        perKmRate: 30,
        minFare: 380,
        airportTripSurcharge: 240,
        assumptionNote: 'Private SUV + Chennai airport parking surcharge',
      },
    },
  },
};

export function getCityTransportDefaultSpec(cityCode, modeId = 'standard') {
  const citySpec =
    CITY_TRANSPORT_ASSUMPTIONS[cityCode] || CITY_TRANSPORT_ASSUMPTIONS.HYD;
  return citySpec.modes[modeId] || citySpec.modes.standard;
}
