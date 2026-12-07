/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateDistanceKm } from './placesService';

const COMMONS_API_ENDPOINT = 'https://commons.wikimedia.org/w/api.php';

// In-memory session cache so repeated category switches or city visits never refetch Wikimedia Commons
const SESSION_WIKIMEDIA_CACHE = new Map();

const KNOWN_PLACE_ALIASES = [
  [/birla\s+temple/i, ['Birla Mandir']],
  [/makkah\s+masjid/i, ['Mecca Masjid']],
  [/k\.?\s*b\.?\s*r\.?\s*national\s+park/i, ['Kasu Brahmananda Reddy National Park', 'KBR National Park']],
  [/kotla\s+vijayabhaskara\s+reddy\s+botanical/i, ['Hyderabad Botanical Garden', 'Kotla Vijayabhaskara Reddy Botanical Garden']],
  [/b\.?\s*m\.?\s*birla\s+science/i, ['BM Birla Science Museum', 'Birla Planetarium Hyderabad']],
  [/golconda/i, ['Golconda Fort', 'Golkonda Fort']],
  [/qutb\s+shahi|qutub\s+shahi/i, ['Qutb Shahi Tombs']],
  [/hussain\s+sagar/i, ['Hussain Sagar', 'Buddha Statue Hussain Sagar']],
  [/chill?kur/i, ['Chilkur Balaji Temple']],
  [/hare\s+krishna\s+golden\s+temple/i, ['Hare Krishna Golden Temple']],
  [/nehru\s+zoological/i, ['Nehru Zoological Park']],
  [/durgam\s+cheruvu/i, ['Durgam Cheruvu']],
  [/ramoji/i, ['Ramoji Film City']],
  [/salar\s+jung/i, ['Salar Jung Museum']],
  [/chowmahalla/i, ['Chowmahalla Palace']],
  [/taramati/i, ['Taramati Baradari']],
  [/falaknuma/i, ['Falaknuma Palace']],
  [/paigah/i, ['Paigah Tombs']],
  [/love\s+hyderabad/i, ['Love Hyderabad Sculpture', 'Hussain Sagar']],
  [/buddha\s+statue/i, ['Buddha Statue Hussain Sagar']],
  [/lumbini/i, ['Lumbini Park Hyderabad']],
  [/tank\s+bund/i, ['Tank Bund Hyderabad']],
  [/birla\s+planetarium/i, ['Birla Planetarium Hyderabad']],
  [/sudha\s+car/i, ['Sudha Cars Museum', 'Sudha Car Museum']],
  [/ashtalakshmi/i, ['Ashtalakshmi Temple Hyderabad']],
  [/peddamma/i, ['Peddamma Temple Hyderabad']],
  [/jagannath\s+temple/i, ['Jagannath Temple Hyderabad']],
  [/sanghi\s+temple/i, ['Sanghi Temple']],
  [/statue\s+of\s+equality/i, ['Statue of Equality Hyderabad']],
  [/wonderla/i, ['Wonderla Hyderabad']],
  [/botanical\s+garden\s+lake/i, ['Kotla Vijayabhaskara Reddy Botanical Garden']],
  [/shilparamam/i, ['Shilparamam Hyderabad']],
  // Delhi aliases
  [/qut[bu]\s*minar/i, ['Qutub Minar Delhi', 'Qutb Minar']],
  [/humayun/i, ["Humayun's Tomb Delhi"]],
  [/red\s+fort|lal\s+qila/i, ['Red Fort Delhi']],
  [/akshardham/i, ['Swaminarayan Akshardham Delhi']],
  [/lotus\s+temple/i, ['Lotus Temple Delhi']],
  [/india\s+gate/i, ['India Gate New Delhi']],
  [/jantar\s+mantar/i, ['Jantar Mantar New Delhi']],
  [/purana\s+qila/i, ['Purana Qila Delhi']],
  [/bangla\s+sahib/i, ['Gurudwara Bangla Sahib Delhi']],
  [/lodhi\s+garden/i, ['Lodhi Gardens Delhi']],
  [/chhatarpur/i, ['Chhatarpur Temple Delhi']],
  // Mumbai aliases
  [/chhatrapati\s+shivaji\s+maharaj\s+vastu|vastu\s+sangrahalaya/i, ['Chhatrapati Shivaji Maharaj Vastu Sangrahalaya', 'Prince of Wales Museum Mumbai']],
  [/gateway\s+of\s+india/i, ['Gateway of India Mumbai']],
  [/elephanta/i, ['Elephanta Caves']],
  [/siddhivinayak/i, ['Siddhivinayak Temple Mumbai']],
  [/haji\s+ali/i, ['Haji Ali Dargah Mumbai']],
  [/marine\s+drive/i, ['Marine Drive Mumbai']],
  [/sanjay\s+gandhi\s+national/i, ['Sanjay Gandhi National Park Mumbai']],
  [/kanheri/i, ['Kanheri Caves Mumbai']],
  [/global\s+vipassana/i, ['Global Vipassana Pagoda Mumbai']],
  [/juhu\s+beach/i, ['Juhu Beach Mumbai']],
  [/mahalaxmi\s+temple/i, ['Mahalaxmi Temple Mumbai']],
  // Bangalore aliases
  [/lalbagh|lal\s+bagh/i, ['Lalbagh Botanical Garden Bangalore']],
  [/cubbon\s+park/i, ['Cubbon Park Bangalore']],
  [/vidhana\s+soudha/i, ['Vidhana Soudha Bangalore']],
  [/bangalore\s+palace/i, ['Bangalore Palace']],
  [/tipu\s+sultan/i, ["Tipu Sultan's Summer Palace Bangalore"]],
  [/visvesvaraya/i, ['Visvesvaraya Industrial and Technological Museum Bangalore']],
  [/bull\s+temple/i, ['Bull Temple Bangalore']],
  [/bannerghatta/i, ['Bannerghatta Biological Park Bangalore']],
  [/ulsoor|halasuru/i, ['Ulsoor Lake Bangalore']],
  // Kolkata aliases
  [/victoria\s+memorial/i, ['Victoria Memorial Kolkata']],
  [/howrah\s+bridge|rabindra\s+setu/i, ['Howrah Bridge Kolkata']],
  [/dakshineswar/i, ['Dakshineswar Kali Temple']],
  [/kalighat/i, ['Kalighat Temple Kolkata']],
  [/belur\s+math/i, ['Belur Math Kolkata']],
  [/indian\s+museum/i, ['Indian Museum Kolkata']],
  [/science\s+city/i, ['Science City Kolkata']],
  [/eco\s+park/i, ['Eco Park New Town Kolkata']],
  [/princep\s+ghat|prinsep/i, ['Prinsep Ghat Kolkata']],
  [/fort\s+william/i, ['Fort William Kolkata']],
  [/marble\s+palace/i, ['Marble Palace Kolkata']],
  // Chennai aliases
  [/kapaleeshwarar/i, ['Kapaleeshwarar Temple Chennai']],
  [/marina\s+beach/i, ['Marina Beach Chennai']],
  [/fort\s+st\.?\s*george/i, ['Fort St George Chennai']],
  [/santhome|san\s+thome/i, ['San Thome Basilica Chennai']],
  [/guindy\s+national/i, ['Guindy National Park Chennai']],
  [/dakshinachitra/i, ['DakshinaChitra Chennai']],
  [/ashtalakshmi\s+temple/i, ['Ashtalakshmi Temple Chennai']],
  [/parthasarathy/i, ['Parthasarathy Temple Triplicane Chennai']],
  [/government\s+museum/i, ['Government Museum Chennai']],
  [/birla\s+planetarium/i, ['Birla Planetarium Chennai']],
  [/vandalur|arignar\s+anna/i, ['Arignar Anna Zoological Park Vandalur']],
];

const GENERIC_PLACE_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'of', 'in', 'at', 'to', 'by', 'on',
  'sri', 'shri', 'swamy', 'swami', 'mandir', 'temple', 'masjid', 'mosque', 'church',
  'fort', 'palace', 'museum', 'park', 'garden', 'gardens', 'lake', 'pond', 'eco',
  'art', 'gallery', 'galleries', 'centre', 'center', 'science', 'planetarium',
  'national', 'state', 'international', 'water', 'amusement', 'theme', 'adventure',
  'family', 'entertainment', 'tourist', 'attraction', 'city', 'world', 'india',
  'telangana', 'maharashtra', 'karnataka', 'tamil', 'nadu', 'bengal', 'delhi',
  'hyderabad', 'mumbai', 'bangalore', 'kolkata', 'chennai', 'road', 'rd',
  'famous', 'old', 'new', 'royal', 'golden', 'statue', 'tomb', 'tombs', 'mahal',
  'landscape', 'botanical', 'zoological', 'zoo', 'resort', 'club', 'plaza', 'arena',
  'district', 'mount', 'dino', 'ttd', 'devotional', 'shrine', 'hill', 'hills',
]);

const OTHER_INDIAN_CITIES = [
  'delhi', 'new delhi', 'mumbai', 'bombay', 'bangalore', 'bengaluru', 'kolkata',
  'calcutta', 'chennai', 'madras', 'jaipur', 'agra', 'udaipur', 'jodhpur',
  'varanasi', 'lucknow', 'pune', 'ahmedabad', 'mysore', 'mysuru', 'kochi',
  'cochin', 'thiruvananthapuram', 'bhopal', 'indore', 'patna', 'amritsar',
  'mathura', 'tirupati', 'puri', 'konark', 'hampi', 'vishakhapatnam', 'visakhapatnam',
  'kashmir', 'shimla', 'manali', 'goa', 'bikaner', 'gwalior',
];

const NON_PHOTO_PATTERNS = [
  /\.svg$/i,
  /\.pdf$/i,
  /\.ogg$/i,
  /\.ogv$/i,
  /\.webm$/i,
  /\blocation\s+map\b/i,
  /\bdistrict\s+map\b/i,
  /\bcoat\s+of\s+arms\b/i,
  /\bemblem\s+of\b/i,
  /\bflag\s+of\b/i,
  /\bfloor\s*plan\b/i,
  /\bschematic\b/i,
  /\bdiagram\b/i,
  /\bstationery\b/i,
  /\bscreenshot\b/i,
  /\bbarcode\b/i,
  /\bqr\s*code\b/i,
  /\bentry\s*ticket\b/i,
  /\bnewspaper\b/i,
  /\bcertificate\b/i,
  /\bmanuscript\b/i,
  /\bportrait\s+of\b/i,
  /\bposter\b/i,
  /\blogo\b/i,
];

function stripHtmlTags(raw) {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAsciiText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDistinctiveTokens(name) {
  const words = normalizeAsciiText(name).split(' ').filter(Boolean);
  return Array.from(
    new Set(words.filter((w) => w.length >= 3 && !GENERIC_PLACE_STOPWORDS.has(w)))
  );
}

function buildSearchVariants(placeName, cityName = 'Hyderabad') {
  const raw = String(placeName || '').trim();
  if (!raw) return [];

  const cleanedPrimary = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+-\s+.*$/, '')
    .replace(/,\s*T\.T\.D\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const variants = [];
  const addVariant = (v) => {
    const t = String(v || '').trim();
    if (t && !variants.some((x) => x.toLowerCase() === t.toLowerCase())) {
      variants.push(t);
    }
  };

  for (const [pattern, aliases] of KNOWN_PLACE_ALIASES) {
    if (pattern.test(raw)) {
      aliases.forEach((a) => addVariant(a));
    }
  }

  // Extract parenthetical alternate name if present (e.g. Hare Krishna Golden Temple)
  const parenMatch = raw.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    addVariant(parenMatch[1]);
  }

  if (cleanedPrimary.length >= 4) {
    addVariant(cleanedPrimary);
  }
  addVariant(raw);

  // Build search query strings anchored cleanly to the city
  const cityLower = cityName.toLowerCase();
  return variants.slice(0, 3).map((v) =>
    v.toLowerCase().includes(cityLower) ? v : `${v} ${cityName}`
  );
}

function extractLicenseInfo(extmetadata) {
  const licName = stripHtmlTags(extmetadata?.LicenseShortName?.value);
  const licUrl = stripHtmlTags(extmetadata?.LicenseUrl?.value);
  const artistRaw = stripHtmlTags(extmetadata?.Artist?.value);
  const usageTerms = stripHtmlTags(extmetadata?.UsageTerms?.value);
  const copyrighted = String(extmetadata?.Copyrighted?.value || '').trim().toLowerCase();

  if (!licName) {
    return { valid: false, reason: 'missing_license' };
  }

  const licLower = licName.toLowerCase();
  const isBlockedLicense =
    licLower.includes('fair use') ||
    licLower.includes('non-free') ||
    licLower.includes('copyrighted') ||
    licLower.includes('all rights reserved') ||
    licLower.includes('no permission') ||
    (copyrighted === 'true' &&
      !licLower.includes('cc') &&
      !licLower.includes('attribution') &&
      !licLower.includes('gfdl') &&
      !licLower.includes('public domain') &&
      !licLower.includes('pd') &&
      !licLower.includes('fal'));

  if (isBlockedLicense) {
    return { valid: false, reason: 'non_free_license' };
  }

  return {
    valid: true,
    licenseName: licName,
    licenseUrl: licUrl && /^https?:\/\//i.test(licUrl) ? licUrl : null,
    usageTerms: usageTerms || licName,
    photographer:
      artistRaw && artistRaw.toLowerCase() !== 'unknown'
        ? artistRaw.slice(0, 120)
        : 'Wikimedia Commons Contributor',
  };
}

function parseExtGps(extmetadata) {
  const lat = Number.parseFloat(extmetadata?.GPSLatitude?.value);
  const lng = Number.parseFloat(extmetadata?.GPSLongitude?.value);
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    return { lat, lng };
  }
  return null;
}

function evaluateCandidateRelevance(page, place, cityHub, searchVariants) {
  const ii = page?.imageinfo?.[0];
  if (!ii) return null;

  const mime = String(ii.mime || '').toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
    return null;
  }

  const width = Number(ii.width || 0);
  const height = Number(ii.height || 0);
  if (width < 320 || height < 240) {
    return null;
  }

  const thumbUrl = ii.thumburl || ii.url;
  const originalUrl = ii.url || ii.thumburl;
  const descriptionPageUrl = ii.descriptionurl;
  if (!thumbUrl || !descriptionPageUrl) {
    return null;
  }

  const fileTitle = String(page.title || '').replace(/^File:/i, '');
  if (NON_PHOTO_PATTERNS.some((re) => re.test(fileTitle))) {
    return null;
  }

  const ext = ii.extmetadata || {};
  const licenseInfo = extractLicenseInfo(ext);
  if (!licenseInfo.valid) {
    return null;
  }

  const descText = stripHtmlTags(ext.ImageDescription?.value);
  const objectNameText = stripHtmlTags(ext.ObjectName?.value);
  const categoriesList = Array.isArray(page.categories)
    ? page.categories.map((c) => String(c.title || '').replace(/^Category:/i, ''))
    : [];
  const categoriesText = categoriesList.join(' ');

  if (
    NON_PHOTO_PATTERNS.some((re) => re.test(objectNameText)) ||
    /\b(map|flag|logo|emblem|diagram)s?\b/i.test(categoriesText)
  ) {
    return null;
  }

  const normTitle = normalizeAsciiText(fileTitle);
  const normDesc = normalizeAsciiText(descText);
  const normObject = normalizeAsciiText(objectNameText);
  const normCats = normalizeAsciiText(categoriesText);
  const combinedText = `${normTitle} ${normObject} ${normCats} ${normDesc}`;

  const cityNameNorm = normalizeAsciiText(cityHub?.city || 'Hyderabad');
  const stateNameNorm = normalizeAsciiText(cityHub?.state || 'Telangana').split(' ')[0];
  const geoAliasList = Array.isArray(cityHub?.geoAliases)
    ? cityHub.geoAliases.map((a) => normalizeAsciiText(a)).filter(Boolean)
    : [];

  const selfCityTokens = Array.from(
    new Set([cityNameNorm, stateNameNorm, ...geoAliasList].filter(Boolean))
  );

  const hasCitySignal = selfCityTokens.some((tok) => combinedText.includes(tok));

  // Reject images explicitly depicting a DIFFERENT Indian city without mentioning target city
  const conflictingOtherCity = OTHER_INDIAN_CITIES.some(
    (otherCity) =>
      !selfCityTokens.includes(otherCity) &&
      new RegExp(`\\b${otherCity}\\b`, 'i').test(combinedText) &&
      !hasCitySignal
  );
  if (conflictingOtherCity) {
    return null;
  }

  // GPS proximity verification when Commons EXIF/SDC coordinates exist
  const imgGps = parseExtGps(ext);
  let gpsDistanceKm = null;
  if (imgGps && place?.position) {
    gpsDistanceKm = calculateDistanceKm(
      place.position.lat,
      place.position.lng,
      imgGps.lat,
      imgGps.lng
    );
    if (gpsDistanceKm !== null && gpsDistanceKm > 25) {
      // Clearly a different geographic location
      return null;
    }
  }

  // Gather distinctive tokens from place name + all known aliases
  const tokenSourceNames = [place.name, ...searchVariants];
  const distinctiveTokens = Array.from(
    new Set(tokenSourceNames.flatMap((n) => extractDistinctiveTokens(n)))
  );

  // Core phrase check without city suffix
  const cleanPhrases = searchVariants
    .map((v) =>
      normalizeAsciiText(v.replace(new RegExp(`\\b${cityNameNorm}\\b`, 'ig'), ''))
    )
    .filter((p) => p.length >= 5);

  const exactPhraseInTitleOrCat = cleanPhrases.some(
    (phrase) => normTitle.includes(phrase) || normCats.includes(phrase) || normObject.includes(phrase)
  );

  const matchedTitleTokens = distinctiveTokens.filter((tok) =>
    new RegExp(`\\b${tok}\\b`, 'i').test(`${normTitle} ${normObject}`)
  );
  const matchedCatOrDescTokens = distinctiveTokens.filter((tok) =>
    new RegExp(`\\b${tok}\\b`, 'i').test(`${normCats} ${normDesc}`)
  );
  const allMatchedTokens = Array.from(
    new Set([...matchedTitleTokens, ...matchedCatOrDescTokens])
  );

  // Require at least one distinctive attraction name token match (or all tokens for 2+ token names where needed)
  if (!exactPhraseInTitleOrCat && allMatchedTokens.length === 0) {
    return null;
  }

  // If the place has >= 2 distinctive tokens (e.g. "Salar Jung", "Birla Planetarium", "District Gravity", "Nehru Zoological")
  // ensure either phrase matches or a rare/multiple distinctive words match to prevent weak partial collisions
  const primaryDistinctive = extractDistinctiveTokens(
    place.name.replace(/\([^)]*\)/g, ' ')
  );
  if (
    !exactPhraseInTitleOrCat &&
    primaryDistinctive.length >= 2 &&
    allMatchedTokens.length < 2
  ) {
    // Allow single match ONLY if distinctive alias matched exact phrase
    return null;
  }

  // Must confirm either city/state or tight GPS proximity (<15 km) so images from other towns are excluded
  if (!hasCitySignal && !(gpsDistanceKm !== null && gpsDistanceKm <= 15)) {
    return null;
  }

  let score = 0;
  if (exactPhraseInTitleOrCat) score += 48;
  score += matchedTitleTokens.length * 26;
  score += matchedCatOrDescTokens.length * 10;
  if (hasCitySignal) score += 22;
  if (gpsDistanceKm !== null) {
    score += gpsDistanceKm <= 5 ? 30 : 15;
  }
  if (width >= height) score += 8; // Prefer landscape hero framing for cards
  // Prioritize high-res editorial shots when multiple high-confidence results tie cleanly
  if (width >= 3000) score += 4;
  if (/featured pictures|quality images/i.test(categoriesText)) score += 6;

  // Penalize interior artifact shots or cluttered tourist crowds if exterior architecture exists
  if (/\b(miniature|coin|painting|manuscript|inside\s+view|ceiling|selfie|crowd|plaque|notice\s+board|signage)\b/i.test(combinedText)) {
    score -= 18;
  }

  if (score < 62) {
    return null;
  }

  return {
    score,
    photoUrl: thumbUrl,
    originalUrl,
    descriptionPageUrl,
    title: fileTitle,
    description: descText ? descText.slice(0, 220) : null,
    photographer: licenseInfo.photographer,
    licenseName: licenseInfo.licenseName,
    licenseUrl: licenseInfo.licenseUrl,
    sourceLabel: 'Wikimedia Commons',
    width,
    height,
    gpsDistanceKm,
  };
}

async function fetchCommonsCandidates(searchQuery) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrlimit: '8',
    gsrsearch: searchQuery,
    prop: 'imageinfo|categories',
    iiprop: 'url|extmetadata|mime|size',
    iiurlwidth: '900',
    cllimit: '15',
  });

  const url = `${COMMONS_API_ENDPOINT}?${params.toString()}`;
  const maxAttempts = 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });

      if (response.status === 429 || response.status === 503) {
        const retryWaitMs = attempt * 1100;
        await new Promise((res) => setTimeout(res, retryWaitMs));
        continue;
      }

      if (!response.ok) {
        throw new Error(`Wikimedia Commons API returned HTTP ${response.status}.`);
      }

      const data = await response.json();
      const pages = Object.values(data?.query?.pages || {});
      return pages.sort((a, b) => (a.index || 999) - (b.index || 999));
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((res) => setTimeout(res, attempt * 600));
      }
    }
  }
  throw lastError || new Error('Wikimedia Commons API unavailable.');
}

const delay = (ms) => new Promise((res) => setTimeout(res, ms));

/**
 * Discover and verify one genuine Wikimedia Commons photograph for an attraction,
 * returning null cleanly when no high-confidence match exists.
 */
export async function findWikimediaPhotoForAttraction(
  place,
  cityHub,
  { forceRefresh = false } = {}
) {
  if (!place?.id || !place?.name) return null;

  const cacheKey = `${cityHub?.code || 'IN'}:${place.id}`;
  if (!forceRefresh && SESSION_WIKIMEDIA_CACHE.has(cacheKey)) {
    return SESSION_WIKIMEDIA_CACHE.get(cacheKey);
  }

  const searchVariants = buildSearchVariants(place.name, cityHub?.city || 'Hyderabad');
  const hasKnownAlias = KNOWN_PLACE_ALIASES.some(([re]) => re.test(place.name));
  const candidatePool = [];
  const seenPageIds = new Set();

  const maxQueriesForPlace = hasKnownAlias ? Math.min(2, searchVariants.length) : 1;
  for (let i = 0; i < maxQueriesForPlace; i++) {
    const q = searchVariants[i];
    const pages = await fetchCommonsCandidates(q);
    for (const page of pages) {
      if (!page?.pageid || seenPageIds.has(page.pageid)) continue;
      seenPageIds.add(page.pageid);
      const evaluated = evaluateCandidateRelevance(page, place, cityHub, searchVariants);
      if (evaluated) {
        candidatePool.push(evaluated);
      }
    }
    if (candidatePool.some((c) => c.score >= 85)) {
      break;
    }
    if (i === 0 && maxQueriesForPlace > 1) {
      await delay(180);
    }
  }

  candidatePool.sort((a, b) => b.score - a.score);
  const bestMatch = candidatePool[0] || null;
  SESSION_WIKIMEDIA_CACHE.set(cacheKey, bestMatch);
  return bestMatch;
}

/**
 * Concurrency-controlled batch photo resolver obeying Wikimedia API politeness rules.
 */
export async function enrichAttractionsWithWikimediaPhotos(
  places,
  cityHub,
  {
    concurrency = 1,
    requestGapMs = 200,
    forceRefresh = false,
    signal = null,
    onItemResolved = null,
  } = {}
) {
  const list = Array.isArray(places) ? places : [];
  if (list.length === 0) return {};

  const resultsById = {};
  let cursor = 0;

  async function worker() {
    while (cursor < list.length) {
      if (signal?.aborted) break;
      const idx = cursor++;
      const place = list[idx];
      if (!place?.id) continue;
      const cacheKey = `${cityHub?.code || 'IN'}:${place.id}`;
      const wasCached = !forceRefresh && SESSION_WIKIMEDIA_CACHE.has(cacheKey);
      try {
        const photoMeta = await findWikimediaPhotoForAttraction(place, cityHub, {
          forceRefresh,
        });
        resultsById[place.id] = photoMeta;
        if (typeof onItemResolved === 'function' && !signal?.aborted) {
          onItemResolved(place.id, photoMeta);
        }
      } catch {
        resultsById[place.id] = null;
        if (typeof onItemResolved === 'function' && !signal?.aborted) {
          onItemResolved(place.id, null);
        }
      }
      if (!wasCached && cursor < list.length && requestGapMs > 0 && !signal?.aborted) {
        await delay(requestGapMs);
      }
    }
  }

  const poolSize = Math.min(Math.max(1, concurrency), list.length);
  await Promise.all(Array.from({ length: poolSize }, () => worker()));
  return resultsById;
}
