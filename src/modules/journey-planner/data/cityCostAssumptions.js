/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Maintainable city-specific indicative planning assumptions (in INR) for
 * SKYBUDGET's six supported Indian airport hubs.
 *
 * IMPORTANT: These are indicative planning ranges & defaults ONLY—never live
 * hotel room inventory, live restaurant menu prices, or confirmed quotations.
 */

export const ACCOMMODATION_CATEGORIES = [
  {
    id: 'budget',
    label: 'Budget',
    subtitle: 'Economical hotels, hostels & verified family guesthouses',
    description: 'Clean basic rooms suited for cost-conscious travellers.',
    badgeColor: '#0F766E',
  },
  {
    id: 'standard',
    label: 'Standard',
    subtitle: 'Comfortable 3-star hotels & family-friendly stays',
    description: 'Balanced comfort, convenient transit access & family rooms.',
    badgeColor: '#2563EB',
  },
  {
    id: 'premium',
    label: 'Premium',
    subtitle: 'Higher-comfort 4–5 star hotels & premium family suites',
    description: 'Upscale hospitality, prime districts & full amenities.',
    badgeColor: '#7C3AED',
  },
];

export const FOOD_CATEGORIES = [
  {
    id: 'budget',
    label: 'Budget',
    subtitle: 'Economical meals, local eateries & casual cafes',
    description: 'Everyday local Indian dining & quick family meals.',
    badgeColor: '#0F766E',
  },
  {
    id: 'standard',
    label: 'Standard',
    subtitle: 'Regular family restaurants & comfortable dining',
    description: 'Sit-down family restaurants, cafes & airport transit meals.',
    badgeColor: '#2563EB',
  },
  {
    id: 'premium',
    label: 'Premium',
    subtitle: 'Higher-end restaurants, hotel dining & signature venues',
    description: 'Fine dining, multi-course buffets & curated culinary stops.',
    badgeColor: '#7C3AED',
  },
];

export const MEALS_PER_DAY_OPTIONS = [
  { value: 1, label: '1 Meal / Day (Light / Arrival Day)' },
  { value: 2, label: '2 Meals / Day (Half Board / Hotel Breakfast Included)' },
  { value: 3, label: '3 Meals / Day (Full Day — Breakfast, Lunch & Dinner)' },
  { value: 4, label: '4 Meals / Day (Includes Snacks & Cafes)' },
];

export const DEFAULT_OCCUPANCY_PER_ROOM = 2;
export const BASELINE_MEALS_PER_DAY = 3;

export const CITY_COST_ASSUMPTIONS = {
  DEL: {
    city: 'Delhi',
    code: 'DEL',
    accommodationPerRoomPerNight: {
      budget: { defaultRate: 2100, minRate: 1500, maxRate: 2700 },
      standard: { defaultRate: 4600, minRate: 3500, maxRate: 6000 },
      premium: { defaultRate: 10200, minRate: 7800, maxRate: 14500 },
    },
    foodPerPersonPerDayAtThreeMeals: {
      budget: { defaultRate: 700, minRate: 500, maxRate: 900 },
      standard: { defaultRate: 1500, minRate: 1100, maxRate: 2000 },
      premium: { defaultRate: 3400, minRate: 2500, maxRate: 4800 },
    },
  },
  BOM: {
    city: 'Mumbai',
    code: 'BOM',
    accommodationPerRoomPerNight: {
      budget: { defaultRate: 2400, minRate: 1800, maxRate: 3000 },
      standard: { defaultRate: 5200, minRate: 4000, maxRate: 6800 },
      premium: { defaultRate: 11500, minRate: 8500, maxRate: 16000 },
    },
    foodPerPersonPerDayAtThreeMeals: {
      budget: { defaultRate: 750, minRate: 550, maxRate: 950 },
      standard: { defaultRate: 1600, minRate: 1200, maxRate: 2100 },
      premium: { defaultRate: 3600, minRate: 2600, maxRate: 5000 },
    },
  },
  BLR: {
    city: 'Bangalore',
    code: 'BLR',
    accommodationPerRoomPerNight: {
      budget: { defaultRate: 2000, minRate: 1500, maxRate: 2600 },
      standard: { defaultRate: 4500, minRate: 3400, maxRate: 5800 },
      premium: { defaultRate: 9800, minRate: 7500, maxRate: 13800 },
    },
    foodPerPersonPerDayAtThreeMeals: {
      budget: { defaultRate: 700, minRate: 500, maxRate: 900 },
      standard: { defaultRate: 1500, minRate: 1150, maxRate: 1950 },
      premium: { defaultRate: 3300, minRate: 2400, maxRate: 4600 },
    },
  },
  CCU: {
    city: 'Kolkata',
    code: 'CCU',
    accommodationPerRoomPerNight: {
      budget: { defaultRate: 1700, minRate: 1200, maxRate: 2200 },
      standard: { defaultRate: 3600, minRate: 2700, maxRate: 4800 },
      premium: { defaultRate: 7800, minRate: 5800, maxRate: 11000 },
    },
    foodPerPersonPerDayAtThreeMeals: {
      budget: { defaultRate: 550, minRate: 400, maxRate: 750 },
      standard: { defaultRate: 1200, minRate: 900, maxRate: 1600 },
      premium: { defaultRate: 2700, minRate: 2000, maxRate: 3800 },
    },
  },
  HYD: {
    city: 'Hyderabad',
    code: 'HYD',
    accommodationPerRoomPerNight: {
      budget: { defaultRate: 1800, minRate: 1300, maxRate: 2300 },
      standard: { defaultRate: 3900, minRate: 2900, maxRate: 5100 },
      premium: { defaultRate: 8500, minRate: 6500, maxRate: 11800 },
    },
    foodPerPersonPerDayAtThreeMeals: {
      budget: { defaultRate: 600, minRate: 450, maxRate: 800 },
      standard: { defaultRate: 1350, minRate: 1000, maxRate: 1750 },
      premium: { defaultRate: 3000, minRate: 2200, maxRate: 4200 },
    },
  },
  MAA: {
    city: 'Chennai',
    code: 'MAA',
    accommodationPerRoomPerNight: {
      budget: { defaultRate: 1850, minRate: 1400, maxRate: 2400 },
      standard: { defaultRate: 4000, minRate: 3000, maxRate: 5200 },
      premium: { defaultRate: 8600, minRate: 6500, maxRate: 12000 },
    },
    foodPerPersonPerDayAtThreeMeals: {
      budget: { defaultRate: 600, minRate: 450, maxRate: 800 },
      standard: { defaultRate: 1300, minRate: 950, maxRate: 1700 },
      premium: { defaultRate: 2900, minRate: 2100, maxRate: 4000 },
    },
  },
};

export function getCityAccommodationEstimateSpec(cityCode, category = 'standard') {
  const citySpec = CITY_COST_ASSUMPTIONS[cityCode] || CITY_COST_ASSUMPTIONS.HYD;
  return (
    citySpec.accommodationPerRoomPerNight[category] ||
    citySpec.accommodationPerRoomPerNight.standard
  );
}

export function getCityFoodEstimateSpec(cityCode, category = 'standard') {
  const citySpec = CITY_COST_ASSUMPTIONS[cityCode] || CITY_COST_ASSUMPTIONS.HYD;
  return (
    citySpec.foodPerPersonPerDayAtThreeMeals[category] ||
    citySpec.foodPerPersonPerDayAtThreeMeals.standard
  );
}
