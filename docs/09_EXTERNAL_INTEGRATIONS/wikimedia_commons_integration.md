# Wikimedia Commons MediaWiki Integration & Attribution

Source: `src/modules/india-explorer/services/wikimediaService.js`.

---

## 1. Purpose & API Query Flow

Because Google Maps Demo keys omit or restrict Places photo bytes, SKYBUDGET pairs discovered attractions asynchronously with genuine, verified photography and open license metadata from **Wikimedia Commons**:

- **Endpoint:** `https://commons.wikimedia.org/w/api.php` (anonymous CORS-enabled MediaWiki `action=query`, `origin=*`).
- **Query Parameters:**
  - `generator=search`, `gsrnamespace=6` (`File:` namespace), `gsrlimit=8`
  - `prop=imageinfo|categories`, `iiprop=url|extmetadata|mime|size`, `iiurlwidth=900`, `cllimit=15`
- **Politeness & Rate Limiting (`enrichAttractionsWithWikimediaPhotos`):**
  - Resolves images sequentially (`concurrency = 1`, `requestGapMs = 200ms` between non-cached places).
  - Retries `HTTP 429` / `503` up to `3` attempts with linear backoff (`attempt * 1100 ms`).
  - Caches results in `SESSION_WIKIMEDIA_CACHE` (`cityCode:place.id`).

---

## 2. Curated Aliasing & Confidence Scoring (`evaluateCandidateRelevance`)

To avoid mismatches (maps, coats of arms, PDFs, banners, or landmarks from other cities):
1. **Alias Dictionary (`KNOWN_PLACE_ALIASES`):** Maps 55+ landmark variants across all 6 hubs (e.g., `Golconda -> Golkonda Fort`, `B.M. Birla Science -> Birla Planetarium Hyderabad`, `Chhatrapati Shivaji Maharaj Vastu -> Prince of Wales Museum Mumbai`, `Prinsep Ghat`, `Kapaleeshwarar Temple Chennai`).
2. **Hard Rejections:**
   - Non-image MIME types or `< 280px` tiny thumbnails, portrait-aspect icons/diagrams (`NON_PHOTO_PATTERNS`: `.svg`, `.pdf`, `location map`, `floor plan`, `logo`, `poster`, `screenshot`).
   - GPS exif distance `> 35 km` from place coordinates, or descriptions mentioning competing Indian cities (`OTHER_INDIAN_CITIES`) without matching the attraction's city.
3. **Composite Relevance Score (Threshold `>= 62` required to accept):**
   - Exact normalized phrase in title/category (`+48`)
   - Matched distinctive place tokens in title (`+26` each) & category/description (`+10` each)
   - City signal match (`+22`)
   - Wikimedia GPS exif within `<= 5 km` (`+30`) or `<= 35 km` (`+15`)
   - Landscape hero ratio (`+8`), high resolution `>= 3000px` (`+4`), Featured/Quality Images (`+6`)
   - Clutter penalty (`-18` for plaque/ticket/signage/crowd)
   - Candidates scoring `< 62` return `null`, letting `CityAttractionCard.jsx` gracefully show the city's curated webp visual (`/assets/cities/{city}.webp`) instead of a wrong photo.

---

## 3. Mandatory Attribution Compliance

Every Wikimedia match extracts structured HTML-stripped `extmetadata` fields (`Artist`, `LicenseShortName`, `LicenseUrl`, `ImageDescription`) and renders them cleanly inside `CityAttractionCard.jsx` and `AttractionDetailsPanel.jsx` (`photoUrl`, `originalUrl`, `descriptionPageUrl`, `photographer`, `licenseName`, `licenseUrl`), preserving direct outbound credit & Creative Commons links.
