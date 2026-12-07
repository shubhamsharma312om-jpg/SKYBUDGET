/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Landmark,
  Sparkles,
  Building2,
  Trees,
  FerrisWheel,
  Compass,
} from 'lucide-react';

export const ATTRACTION_CATEGORIES = [
  {
    id: 'heritage',
    label: 'Historical & Heritage',
    shortLabel: 'Heritage',
    description: 'Forts, palaces, historic tombs, and architectural landmarks.',
    icon: Landmark,
    accentHex: '#B45309',
    bgSoftHex: '#FFFBEB',
    borderHex: '#FDE68A',
    queryType: 'nearby',
    includedTypes: ['historical_landmark', 'monument'],
    maxResults: 15,
  },
  {
    id: 'temples',
    label: 'Temples & Devotional',
    shortLabel: 'Temples',
    description: 'Temples, shrines, and sacred spiritual destinations.',
    icon: Sparkles,
    accentHex: '#C2410C',
    bgSoftHex: '#FFF7ED',
    borderHex: '#FDBA74',
    queryType: 'nearby',
    includedTypes: ['hindu_temple'],
    maxResults: 15,
  },
  {
    id: 'museums',
    label: 'Museums & Cultural',
    shortLabel: 'Museums',
    description: 'Museums, art galleries, science centers, and cultural halls.',
    icon: Building2,
    accentHex: '#4F46E5',
    bgSoftHex: '#EEF2FF',
    borderHex: '#C7D2FE',
    queryType: 'nearby',
    includedTypes: ['museum', 'art_gallery'],
    maxResults: 15,
  },
  {
    id: 'nature',
    label: 'Lakes, Parks & Nature',
    shortLabel: 'Nature',
    description: 'Lakesides, national parks, botanical gardens, and scenic greens.',
    icon: Trees,
    accentHex: '#0D9488',
    bgSoftHex: '#F0FDFA',
    borderHex: '#99F6E4',
    queryType: 'nearby',
    includedTypes: ['park', 'national_park', 'botanical_garden'],
    maxResults: 15,
  },
  {
    id: 'family',
    label: 'Family Entertainment',
    shortLabel: 'Family Fun',
    description: 'Theme parks, zoological parks, water parks, and adventure zones.',
    icon: FerrisWheel,
    accentHex: '#E11D48',
    bgSoftHex: '#FFF1F2',
    borderHex: '#FECDD3',
    queryType: 'nearby',
    includedTypes: ['amusement_park', 'zoo', 'aquarium', 'water_park'],
    maxResults: 15,
  },
  {
    id: 'popular',
    label: 'Popular Tourist Destinations',
    shortLabel: 'Popular',
    description: 'Iconic sightseeing spots and signature city experiences.',
    icon: Compass,
    accentHex: '#2563EB',
    bgSoftHex: '#EFF6FF',
    borderHex: '#BFDBFE',
    queryType: 'nearby',
    includedTypes: ['tourist_attraction'],
    maxResults: 20,
  },
];

export const ATTRACTION_CATEGORY_MAP = Object.fromEntries(
  ATTRACTION_CATEGORIES.map((c) => [c.id, c])
);
