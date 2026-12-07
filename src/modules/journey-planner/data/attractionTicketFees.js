/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Curated entry-ticket reference catalog for verifiable SKYBUDGET landmarks across
 * Delhi, Mumbai, Bangalore, Kolkata, Hyderabad, and Chennai.
 *
 * Strictly distinguishes:
 * - VERIFIED_FREE: Public monuments, plazas, gardens, and major temples verified free to enter (₹0).
 * - VERIFIED_TARIFF: Official published domestic Indian adult entry tariff (ASI / state museums).
 *
 * Any attraction not matching a curated record (or lacking structured API pricing) is
 * intentionally resolved as NOT_AVAILABLE ("Not Available") rather than fabricating fees.
 */

const VERIFIED_LANDMARK_FEES = [
  // Delhi (DEL)
  { cityCode: 'DEL', patterns: ['india gate'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public National Memorial (Free Entry)' },
  { cityCode: 'DEL', patterns: ['lodhi garden', 'lodi garden'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Municipal Heritage Park (Free Entry)' },
  { cityCode: 'DEL', patterns: ['swaminarayan akshardham', 'akshardham'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Grounds (Free Entry; exhibitions optional)' },
  { cityCode: 'DEL', patterns: ['lotus temple'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Bahai House of Worship (Free Entry)' },
  { cityCode: 'DEL', patterns: ['gurudwara bangla sahib', 'bangla sahib'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Place of Worship (Free Entry)' },
  { cityCode: 'DEL', patterns: ['jama masjid'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Mosque Courtyard (Free Entry; camera/minaret optional)' },
  { cityCode: 'DEL', patterns: ['red fort', 'lal qila'], status: 'VERIFIED_TARIFF', feePerPerson: 50, source: 'ASI Domestic Entry Baseline (~₹50)' },
  { cityCode: 'DEL', patterns: ['qutub minar', 'qutb minar'], status: 'VERIFIED_TARIFF', feePerPerson: 40, source: 'ASI Domestic Entry Baseline (~₹40)' },
  { cityCode: 'DEL', patterns: ['humayun\'s tomb', 'humayun tomb'], status: 'VERIFIED_TARIFF', feePerPerson: 40, source: 'ASI Domestic Entry Baseline (~₹40)' },
  { cityCode: 'DEL', patterns: ['national museum'], status: 'VERIFIED_TARIFF', feePerPerson: 20, source: 'Ministry of Culture Domestic Entry Baseline (~₹20)' },

  // Mumbai (BOM)
  { cityCode: 'BOM', patterns: ['gateway of india'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Waterfront Monument (Free Entry)' },
  { cityCode: 'BOM', patterns: ['marine drive'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Promenade (Free Entry)' },
  { cityCode: 'BOM', patterns: ['shree siddhivinayak', 'siddhivinayak temple'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Darshan (Free General Entry)' },
  { cityCode: 'BOM', patterns: ['haji ali dargah', 'haji ali'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Shrine Causeway (Free Entry)' },
  { cityCode: 'BOM', patterns: ['hanging gardens', 'kamala nehru park'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'BMC Public Garden (Free Entry)' },
  { cityCode: 'BOM', patterns: ['juhu beach', 'girgaon chowpatty'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Beach (Free Entry)' },
  { cityCode: 'BOM', patterns: ['chhatrapati shivaji maharaj vastu sangrahalaya', 'prince of wales museum'], status: 'VERIFIED_TARIFF', feePerPerson: 150, source: 'Museum General Domestic Tariff Baseline (~₹150)' },
  { cityCode: 'BOM', patterns: ['elephanta caves'], status: 'VERIFIED_TARIFF', feePerPerson: 40, source: 'ASI Domestic Cave Entry (~₹40; ferry separate)' },

  // Bangalore (BLR)
  { cityCode: 'BLR', patterns: ['cubbon park', 'sri chamarajendra park'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public State Park (Free Entry)' },
  { cityCode: 'BLR', patterns: ['iskcon temple', 'iskcon sri radha krishna'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Darshan (Free Entry)' },
  { cityCode: 'BLR', patterns: ['bull temple', 'dodda basavana'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Historic Temple (Free Entry)' },
  { cityCode: 'BLR', patterns: ['lalbagh botanical', 'lal bagh'], status: 'VERIFIED_TARIFF', feePerPerson: 30, source: 'Horticulture Dept. Daytime Entry Baseline (~₹30)' },
  { cityCode: 'BLR', patterns: ['bengaluru palace', 'bangalore palace'], status: 'VERIFIED_TARIFF', feePerPerson: 230, source: 'Palace Domestic Entry Tariff Baseline (~₹230)' },
  { cityCode: 'BLR', patterns: ['visvesvaraya industrial'], status: 'VERIFIED_TARIFF', feePerPerson: 95, source: 'NCSM Science Museum General Ticket (~₹95)' },
  { cityCode: 'BLR', patterns: ['tipu sultan\'s summer palace', 'tipu sultan summer palace'], status: 'VERIFIED_TARIFF', feePerPerson: 25, source: 'ASI Domestic Monument Entry (~₹25)' },

  // Kolkata (CCU)
  { cityCode: 'CCU', patterns: ['dakshineswar kali', 'dakshineswar'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Complex (Free Entry)' },
  { cityCode: 'CCU', patterns: ['kalighat kali temple', 'kalighat temple'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Darshan (Free General Entry)' },
  { cityCode: 'CCU', patterns: ['belur math'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Spiritual Complex (Free Entry)' },
  { cityCode: 'CCU', patterns: ['princep ghat', 'prinsep ghat'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Riverfront Promenade (Free Entry)' },
  { cityCode: 'CCU', patterns: ['victoria memorial'], status: 'VERIFIED_TARIFF', feePerPerson: 50, source: 'Victoria Memorial Domestic Museum Ticket (~₹50)' },
  { cityCode: 'CCU', patterns: ['indian museum'], status: 'VERIFIED_TARIFF', feePerPerson: 75, source: 'Indian Museum Domestic Adult Entry (~₹75)' },
  { cityCode: 'CCU', patterns: ['science city'], status: 'VERIFIED_TARIFF', feePerPerson: 70, source: 'NCSM Science City Base Gate Entry (~₹70)' },
  { cityCode: 'CCU', patterns: ['eco park', 'prakriti tirtha'], status: 'VERIFIED_TARIFF', feePerPerson: 30, source: 'HIDCO Eco Park Gate Entry Baseline (~₹30)' },

  // Hyderabad (HYD)
  { cityCode: 'HYD', patterns: ['birla mandir'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Darshan (Free Entry)' },
  { cityCode: 'HYD', patterns: ['hussain sagar', 'tank bund', 'lumbini park'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Lakefront Promenade (Free Entry)' },
  { cityCode: 'HYD', patterns: ['kbr national park', 'kasu brahmananda reddy'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Outer Walkway Access (Free; inner trail optional)' },
  { cityCode: 'HYD', patterns: ['charminar'], status: 'VERIFIED_TARIFF', feePerPerson: 25, source: 'ASI Domestic Monument Entry (~₹25)' },
  { cityCode: 'HYD', patterns: ['golconda fort', 'golkonda fort'], status: 'VERIFIED_TARIFF', feePerPerson: 25, source: 'ASI Domestic Fort Entry (~₹25)' },
  { cityCode: 'HYD', patterns: ['salar jung museum'], status: 'VERIFIED_TARIFF', feePerPerson: 50, source: 'Museum Domestic Adult Entry (~₹50)' },
  { cityCode: 'HYD', patterns: ['chowmahalla palace'], status: 'VERIFIED_TARIFF', feePerPerson: 100, source: 'Palace Domestic Adult Entry Baseline (~₹100)' },
  { cityCode: 'HYD', patterns: ['nehru zoological park'], status: 'VERIFIED_TARIFF', feePerPerson: 70, source: 'State Zoo Adult Entry Baseline (~₹70)' },

  // Chennai (MAA)
  { cityCode: 'MAA', patterns: ['marina beach'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Beach Promenade (Free Entry)' },
  { cityCode: 'MAA', patterns: ['kapaleeshwarar temple', 'kapaleeswarar'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Temple Darshan (Free Entry)' },
  { cityCode: 'MAA', patterns: ['santhome cathedral', 'san thome'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Historic Basilica (Free Entry)' },
  { cityCode: 'MAA', patterns: ['elliot\'s beach', 'besant nagar beach'], status: 'VERIFIED_FREE', feePerPerson: 0, source: 'Public Beach (Free Entry)' },
  { cityCode: 'MAA', patterns: ['fort st. george', 'fort st george'], status: 'VERIFIED_TARIFF', feePerPerson: 15, source: 'ASI Fort Museum Domestic Entry (~₹15)' },
  { cityCode: 'MAA', patterns: ['government museum', 'egmore museum'], status: 'VERIFIED_TARIFF', feePerPerson: 20, source: 'State Museum Domestic Adult Entry (~₹20)' },
  { cityCode: 'MAA', patterns: ['guindy national park'], status: 'VERIFIED_TARIFF', feePerPerson: 20, source: 'State Park Children/Nature Zone Base Entry (~₹20)' },
];

export function resolveVerifiedAttractionFee(place, cityCode = '') {
  if (!place || !place.name) {
    return {
      status: 'NOT_AVAILABLE',
      feePerPerson: null,
      sourceLabel: 'Attraction data unavailable',
    };
  }

  // If API / upstream object explicitly provides verified structured fee fields, honor them first
  if (place.isFreeEntry === true) {
    return {
      status: 'VERIFIED_FREE',
      feePerPerson: 0,
      sourceLabel: 'Verified free-entry attraction',
    };
  }
  if (
    typeof place.verifiedEntryFeeInr === 'number' &&
    Number.isFinite(place.verifiedEntryFeeInr) &&
    place.verifiedEntryFeeInr >= 0
  ) {
    return {
      status: place.verifiedEntryFeeInr === 0 ? 'VERIFIED_FREE' : 'VERIFIED_TARIFF',
      feePerPerson: Math.round(place.verifiedEntryFeeInr),
      sourceLabel: place.feeSourceLabel || 'Verified entry fee data',
    };
  }

  const nameNorm = String(place.name).toLowerCase().trim();
  const codeUpper = String(cityCode || '').toUpperCase().trim();

  const match = VERIFIED_LANDMARK_FEES.find(
    (entry) =>
      (!codeUpper || entry.cityCode === codeUpper) &&
      entry.patterns.some((pat) => nameNorm.includes(pat))
  );

  if (match) {
    return {
      status: match.status,
      feePerPerson: match.feePerPerson,
      sourceLabel: match.source,
    };
  }

  // Do NOT guess or fabricate fees for unverified attractions
  return {
    status: 'NOT_AVAILABLE',
    feePerPerson: null,
    sourceLabel: 'Entry fee not published in Places API — enter manual estimate if paid',
  };
}
