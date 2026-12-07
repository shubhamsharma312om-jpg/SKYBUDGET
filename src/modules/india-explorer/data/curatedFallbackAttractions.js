/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Curated fallback landmarks across SKYBUDGET's six supported Indian airport hubs.
 *
 * STRICT DATA HONESTY:
 * - Used ONLY when Google Places API (New) is quota-exhausted (RESOURCE_EXHAUSTED)
 *   or unreachable due to network errors and no session cache exists.
 * - Preserves verified geographic landmark coordinates and city localities.
 * - NEVER invents Google ratings, review counts, opening hours, or entry fees
 *   (all rating/userRatingCount fields remain null and openingHours.available=false).
 */

const CURATED_RAW_BY_CITY = {
  DEL: [
    { id: 'curated-del-redfort', name: 'Red Fort (Lal Quila)', categoryId: 'heritage', primaryTypeLabel: 'Historical Monument', description: '17th-century Mughal fortress complex in Old Delhi.', formattedAddress: 'Netaji Subhash Marg, Lal Qila, Chandni Chowk, New Delhi, Delhi 110006', position: { lat: 28.6562, lng: 77.2410 } },
    { id: 'curated-del-qutub', name: 'Qutub Minar', categoryId: 'heritage', primaryTypeLabel: 'Historical Monument', description: 'UNESCO World Heritage brick minaret and Indo-Islamic complex.', formattedAddress: 'Seth Sarai, Mehrauli, New Delhi, Delhi 110030', position: { lat: 28.5245, lng: 77.1855 } },
    { id: 'curated-del-akshardham', name: 'Swaminarayan Akshardham', categoryId: 'temples', primaryTypeLabel: 'Temple Complex', description: 'Expansive sandstone temple and cultural complex near the Yamuna.', formattedAddress: 'Noida Mor, Pandav Nagar, New Delhi, Delhi 110092', position: { lat: 28.6127, lng: 77.2773 } },
    { id: 'curated-del-natmuseum', name: 'National Museum, New Delhi', categoryId: 'museums', primaryTypeLabel: 'National Museum', description: 'Major repository of Indian archaeology, art, and manuscripts.', formattedAddress: 'Janpath Rd, Rajpath Area, Central Secretariat, New Delhi, Delhi 110011', position: { lat: 28.6118, lng: 77.2193 } },
    { id: 'curated-del-lodhi', name: 'Lodhi Garden', categoryId: 'nature', primaryTypeLabel: 'Botanical & Heritage Park', description: 'Public landscaped city park surrounding Sayyid and Lodi tombs.', formattedAddress: 'Lodhi Rd, Lodhi Gardens, Lodhi Estate, New Delhi, Delhi 110003', position: { lat: 28.5931, lng: 77.2197 } },
    { id: 'curated-del-indiagate', name: 'India Gate', categoryId: 'popular', primaryTypeLabel: 'National Memorial', description: 'Prominent Kartavya Path war memorial arch in central New Delhi.', formattedAddress: 'Kartavya Path, India Gate, New Delhi, Delhi 110001', position: { lat: 28.6129, lng: 77.2295 } },
    { id: 'curated-del-railmuseum', name: 'National Rail Museum', categoryId: 'family', primaryTypeLabel: 'Family Museum', description: 'Outdoor & indoor showcase of historic Indian railway locomotives.', formattedAddress: 'Shanti Path, Chanakyapuri, New Delhi, Delhi 110021', position: { lat: 28.5855, lng: 77.1801 } },
  ],
  BOM: [
    { id: 'curated-bom-gateway', name: 'Gateway Of India Mumbai', categoryId: 'heritage', primaryTypeLabel: 'Waterfront Monument', description: '20th-century basalt waterfront arch overlooking the Arabian Sea.', formattedAddress: 'Apollo Bandar, Colaba, Mumbai, Maharashtra 400001', position: { lat: 18.9220, lng: 72.8347 } },
    { id: 'curated-bom-siddhivinayak', name: 'Shree Siddhivinayak Temple', categoryId: 'temples', primaryTypeLabel: 'Temple', description: 'Prominent Ganesha temple located in Prabhadevi, Mumbai.', formattedAddress: 'SK Bole Marg, Prabhadevi, Mumbai, Maharashtra 400028', position: { lat: 19.0169, lng: 72.8304 } },
    { id: 'curated-bom-csmvs', name: 'Chhatrapati Shivaji Maharaj Vastu Sangrahalaya', categoryId: 'museums', primaryTypeLabel: 'Art & History Museum', description: 'Heritage museum featuring ancient sculptures, decorative arts, and coins.', formattedAddress: 'Mahatma Gandhi Road, Fort, Mumbai, Maharashtra 400001', position: { lat: 18.9269, lng: 72.8326 } },
    { id: 'curated-bom-hanging', name: 'Hanging Gardens', categoryId: 'nature', primaryTypeLabel: 'Hilltop Park', description: 'Terraced hillside garden perched atop Malabar Hill.', formattedAddress: 'Ridge Rd, Simla Nagar, Malabar Hill, Mumbai, Maharashtra 400006', position: { lat: 18.9569, lng: 72.8049 } },
    { id: 'curated-bom-marinedrive', name: 'Marine Drive', categoryId: 'popular', primaryTypeLabel: 'Coastal Promenade', description: 'Crescent coastal boulevard stretching along Back Bay.', formattedAddress: 'Netaji Subhash Chandra Bose Road, Chowpatty, Mumbai, Maharashtra 400020', position: { lat: 18.9432, lng: 72.8235 } },
    { id: 'curated-bom-nehruplanetarium', name: 'Nehru Science Centre', categoryId: 'family', primaryTypeLabel: 'Interactive Science Museum', description: 'Hands-on science exhibits and family educational galleries in Worli.', formattedAddress: 'Dr. E. Moses Road, Worli, Mumbai, Maharashtra 400018', position: { lat: 18.9906, lng: 72.8186 } },
  ],
  BLR: [
    { id: 'curated-blr-palace', name: 'Bengaluru Palace', categoryId: 'heritage', primaryTypeLabel: 'Historic Palace', description: 'Tudor-inspired royal palace surrounded by landscaped grounds.', formattedAddress: 'Vasanth Nagar, Bengaluru, Karnataka 560052', position: { lat: 12.9988, lng: 77.5921 } },
    { id: 'curated-blr-iskcon', name: 'ISKCON Temple Bangalore', categoryId: 'temples', primaryTypeLabel: 'Temple Complex', description: 'Hilltop cultural temple complex in Rajajinagar.', formattedAddress: 'Hare Krishna Hill, Chord Rd, Rajajinagar, Bengaluru, Karnataka 560010', position: { lat: 13.0098, lng: 77.5511 } },
    { id: 'curated-blr-visvesvaraya', name: 'Visvesvaraya Industrial & Technological Museum', categoryId: 'museums', primaryTypeLabel: 'Science Museum', description: 'Engineering, space, and interactive technology museum near Cubbon Park.', formattedAddress: 'Kasturba Rd, Ambedkar Veedhi, Bengaluru, Karnataka 560001', position: { lat: 12.9752, lng: 77.5963 } },
    { id: 'curated-blr-lalbagh', name: 'Lalbagh Botanical Garden', categoryId: 'nature', primaryTypeLabel: 'Botanical Garden', description: 'Historic botanical garden famous for its Glass House and lake.', formattedAddress: 'Mavalli, Bengaluru, Karnataka 560004', position: { lat: 12.9507, lng: 77.5848 } },
    { id: 'curated-blr-cubbon', name: 'Cubbon Park', categoryId: 'popular', primaryTypeLabel: 'Urban Park', description: 'Green woodland park framing heritage public buildings in central Bengaluru.', formattedAddress: 'Kasturba Road, Sampangi Rama Nagar, Bengaluru, Karnataka 560001', position: { lat: 12.9764, lng: 77.5929 } },
    { id: 'curated-blr-bannerghatta', name: 'Bannerghatta Biological Park', categoryId: 'family', primaryTypeLabel: 'Wildlife & Nature Reserve', description: 'Biological reserve and zoo south of Bengaluru.', formattedAddress: 'Bannerghatta Rd, Bengaluru, Karnataka 560083', position: { lat: 12.8009, lng: 77.5777 } },
  ],
  CCU: [
    { id: 'curated-ccu-victoria', name: 'Victoria Memorial', categoryId: 'heritage', primaryTypeLabel: 'Heritage Monument & Museum', description: 'Makrana marble memorial hall and historical galleries in Kolkata Maidan.', formattedAddress: 'Victoria Memorial Hall, 1, Queens Way, Maidan, Kolkata, West Bengal 700071', position: { lat: 22.5448, lng: 88.3426 } },
    { id: 'curated-ccu-dakshineswar', name: 'Dakshineswar Kali Temple', categoryId: 'temples', primaryTypeLabel: 'Navaratna Riverfront Temple', description: '19th-century temple complex situated on the eastern bank of the Hooghly River.', formattedAddress: 'Dakshineswar, Kolkata, West Bengal 700076', position: { lat: 22.6548, lng: 88.3575 } },
    { id: 'curated-ccu-indianmuseum', name: 'Indian Museum', categoryId: 'museums', primaryTypeLabel: 'Multidisciplinary Museum', description: 'Historic museum housing archaeological, botanical, and art collections.', formattedAddress: '27, Jawaharlal Nehru Rd, Colootola, New Market Area, Kolkata, West Bengal 700016', position: { lat: 22.5579, lng: 88.3511 } },
    { id: 'curated-ccu-ecopark', name: 'Eco Park, New Town', categoryId: 'nature', primaryTypeLabel: 'Urban Ecological Park', description: 'Expansive waterfront recreational park surrounding a central lake.', formattedAddress: 'Major Arterial Road, Action Area II, New Town, Kolkata, West Bengal 700156', position: { lat: 22.6010, lng: 88.4671 } },
    { id: 'curated-ccu-sciencecity', name: 'Science City, Kolkata', categoryId: 'family', primaryTypeLabel: 'Science & Family Park', description: 'Science centre featuring Earth exploration, space theatre, and cable car.', formattedAddress: 'J.B.S. Haldane Avenue, East Topsia, Kolkata, West Bengal 700046', position: { lat: 22.5403, lng: 88.3960 } },
    { id: 'curated-ccu-prinsep', name: 'Princep Ghat', categoryId: 'popular', primaryTypeLabel: 'Riverfront Ghat', description: 'Palladian riverside monument along the Hooghly Promenade.', formattedAddress: 'Strand Rd, Maidan, Fort William, Hastings, Kolkata, West Bengal 700021', position: { lat: 22.5594, lng: 88.3316 } },
  ],
  HYD: [
    { id: 'curated-hyd-charminar', name: 'Charminar', categoryId: 'heritage', primaryTypeLabel: 'Historical Monument', description: '16th-century four-minaret monument in the Old City of Hyderabad.', formattedAddress: 'Charminar Rd, Char Kaman, Ghansi Bazaar, Hyderabad, Telangana 500002', position: { lat: 17.3616, lng: 78.4747 } },
    { id: 'curated-hyd-birla', name: 'Birla Mandir', categoryId: 'temples', primaryTypeLabel: 'Marble Temple', description: 'Hilltop white marble temple overlooking Hussain Sagar Lake.', formattedAddress: 'Hill Fort Rd, Ambedkar Colony, Khairtabad, Hyderabad, Telangana 500004', position: { lat: 17.4062, lng: 78.4691 } },
    { id: 'curated-hyd-salarjung', name: 'Salar Jung Museum', categoryId: 'museums', primaryTypeLabel: 'Art & Antiquities Museum', description: 'Renowned museum on the Musi River south bank holding global collections.', formattedAddress: 'Salar Jung Rd, Darulshifa, Hyderabad, Telangana 500002', position: { lat: 17.3714, lng: 78.4804 } },
    { id: 'curated-hyd-kbrpark', name: 'KBR National Park', categoryId: 'nature', primaryTypeLabel: 'Urban Forest Park', description: 'Protected green forest sanctuary and walking trail in Jubilee Hills.', formattedAddress: 'Road No. 2, Jubilee Hills, Hyderabad, Telangana 500033', position: { lat: 17.4202, lng: 78.4193 } },
    { id: 'curated-hyd-golconda', name: 'Golconda Fort', categoryId: 'popular', primaryTypeLabel: 'Historic Citadel', description: 'Medieval hill fortress and royal citadel complex in western Hyderabad.', formattedAddress: 'Khair Complex, Ibrahim Bagh, Hyderabad, Telangana 500008', position: { lat: 17.3833, lng: 78.4011 } },
    { id: 'curated-hyd-zoo', name: 'Nehru Zoological Park', categoryId: 'family', primaryTypeLabel: 'Zoological Park', description: 'Expansive family wildlife park adjacent to Mir Alam Tank.', formattedAddress: 'Bahadurpura, Hyderabad, Telangana 500064', position: { lat: 17.3507, lng: 78.4513 } },
  ],
  MAA: [
    { id: 'curated-maa-fortgeorge', name: 'Fort St. George Museum', categoryId: 'heritage', primaryTypeLabel: 'Historic Fortress & Museum', description: 'Historic coastal fort museum featuring colonial and regional artefacts.', formattedAddress: 'Rajaji Salai, Fort St George, Chennai, Tamil Nadu 600009', position: { lat: 13.0797, lng: 80.2875 } },
    { id: 'curated-maa-kapaleeshwarar', name: 'Arulmigu Kapaleeshwarar Temple', categoryId: 'temples', primaryTypeLabel: 'Dravidian Temple', description: 'Classical gopuram-crowned Shiva temple in historic Mylapore.', formattedAddress: '234, Ramakrishna Mutt Rd, Vinayaka Nagar Colony, Mylapore, Chennai, Tamil Nadu 600004', position: { lat: 13.0339, lng: 80.2699 } },
    { id: 'curated-maa-govtmuseum', name: 'Government Museum Chennai', categoryId: 'museums', primaryTypeLabel: 'Archaeology & Bronze Museum', description: 'Egmore museum famed for Chola bronze galleries and archaeology.', formattedAddress: 'Pantheon Rd, Egmore, Chennai, Tamil Nadu 600008', position: { lat: 13.0695, lng: 80.2564 } },
    { id: 'curated-maa-guindy', name: 'Guindy National Park', categoryId: 'nature', primaryTypeLabel: 'National Reserve & Park', description: 'Protected urban national forest park inside Chennai city limits.', formattedAddress: 'Rangeguindy, Chennai, Tamil Nadu 600025', position: { lat: 13.0056, lng: 80.2337 } },
    { id: 'curated-maa-marinabeach', name: 'Marina Beach', categoryId: 'popular', primaryTypeLabel: 'Coastal Promenade', description: 'Historic urban beachfront along the Bay of Bengal coast.', formattedAddress: 'Marina Beach Rd, Triplicane, Chennai, Tamil Nadu 600005', position: { lat: 13.0499, lng: 80.2824 } },
    { id: 'curated-maa-vgp', name: 'Semmozhi Poonga Botanical Park', categoryId: 'family', primaryTypeLabel: 'Botanical Garden', description: 'Landscaped botanical garden with themed plant zones in central Chennai.', formattedAddress: 'Cathedral Rd, Ellaiamman Colony, Teynampet, Chennai, Tamil Nadu 600086', position: { lat: 13.0528, lng: 80.2528 } },
  ],
};

function haversineKm(lat1, lng1, lat2, lng2) {
  if (![lat1, lng1, lat2, lng2].every((n) => Number.isFinite(n))) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

const CATEGORY_LABELS = {
  heritage: { label: 'Historical & Heritage', short: 'Heritage' },
  temples: { label: 'Temples & Devotional', short: 'Temples' },
  museums: { label: 'Museums & Cultural', short: 'Museums' },
  nature: { label: 'Lakes, Parks & Nature', short: 'Nature' },
  family: { label: 'Family Entertainment', short: 'Family' },
  popular: { label: 'Popular Tourist Destinations', short: 'Popular' },
};

/**
 * Returns normalized curated fallback attractions for a supported city.
 * Strictly avoids fabricating Google ratings or opening hours.
 */
export function getCuratedFallbackAttractionsForCity(cityHub) {
  if (!cityHub?.code) return [];
  const rawList = CURATED_RAW_BY_CITY[cityHub.code] || [];
  const center = cityHub.cityCenter || cityHub.position;

  return rawList.map((item) => {
    const cat = CATEGORY_LABELS[item.categoryId] || CATEGORY_LABELS.popular;
    return {
      id: item.id,
      name: item.name,
      categoryId: item.categoryId,
      categoryLabel: cat.label,
      categoryShortLabel: cat.short,
      primaryTypeLabel: item.primaryTypeLabel,
      types: ['tourist_attraction'],
      description: item.description,
      formattedAddress: item.formattedAddress,
      position: item.position,
      rating: null, // Never fabricate live Google ratings
      userRatingCount: null, // Never fabricate review counts
      openingHours: {
        available: false, // Never fabricate live opening hours
        openNow: null,
        weekdayDescriptions: [],
        summaryText: null,
      },
      websiteUri: null,
      googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name}, ${cityHub.city}`)}`,
      photoUrl: null,
      photoAttributions: [],
      hasGooglePhoto: false,
      businessStatus: null,
      distanceFromAirportKm: haversineKm(
        cityHub.lat,
        cityHub.lng,
        item.position.lat,
        item.position.lng
      ),
      distanceFromCenterKm: haversineKm(
        center.lat,
        center.lng,
        item.position.lat,
        item.position.lng
      ),
      isCuratedFallback: true,
      dataSource: 'CURATED_FALLBACK',
      unavailableInfoNote:
        'Live Google Places rating and opening hours are unavailable in fallback mode.',
    };
  });
}
