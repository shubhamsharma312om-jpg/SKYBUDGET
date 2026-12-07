import { useEffect, useRef } from 'react';
import { useMap } from '@vis.gl/react-google-maps';

/**
 * Renders live decoded road polylines for an optimized sightseeing route
 * onto the active @vis.gl/react-google-maps <Map> instance.
 *
 * Strictly skips any segment without genuine road geometry (never draws
 * fake straight-line Haversine connectors as road routes).
 */
export default function RoutePolylinesOverlay({
  mapId,
  routeResult = null,
  selectedSegmentIndex = null,
  onSelectSegment,
}) {
  const map = useMap(mapId);
  const polylinesRef = useRef([]);
  const lastFittedKeyRef = useRef(null);

  useEffect(() => {
    const cleanupPolylines = () => {
      polylinesRef.current.forEach((poly) => {
        if (window.google?.maps?.event) {
          window.google.maps.event.clearInstanceListeners(poly);
        }
        poly.setMap(null);
      });
      polylinesRef.current = [];
    };

    if (!map || !window.google?.maps || !routeResult?.segments?.length) {
      cleanupPolylines();
      return cleanupPolylines;
    }

    cleanupPolylines();

    const bounds = new window.google.maps.LatLngBounds();
    let hasBoundsPoints = false;

    routeResult.segments.forEach((segment) => {
      const hasValidLiveGeometry =
        segment.hasGeometry &&
        segment.dataStatus === 'LIVE_ROAD_ROUTE' &&
        Array.isArray(segment.path) &&
        segment.path.length >= 2;

      if (!hasValidLiveGeometry) {
        return;
      }

      segment.path.forEach((pt) => {
        if (
          pt &&
          Number.isFinite(pt.lat) &&
          Number.isFinite(pt.lng)
        ) {
          bounds.extend(pt);
          hasBoundsPoints = true;
        }
      });

      const isSelected = segment.segmentIndex === selectedSegmentIndex;
      const isAirportLeg =
        segment.kind === 'AIRPORT_TRANSFER' || segment.kind === 'AIRPORT_RETURN';

      const baseColor = isSelected
        ? '#D97706'
        : isAirportLeg
          ? '#0F766E'
          : '#2563EB';

      const icons = [];

      if (isAirportLeg && !isSelected) {
        icons.push({
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 0.92,
            strokeColor: baseColor,
            scale: 3.2,
          },
          offset: '0',
          repeat: '16px',
        });
      } else {
        icons.push({
          icon: {
            path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: isSelected ? 3.2 : 2.6,
            strokeColor: '#FFFFFF',
            strokeWeight: 1.2,
            fillColor: baseColor,
            fillOpacity: 1,
          },
          offset: '50%',
          repeat: '130px',
        });
      }

      const polyline = new window.google.maps.Polyline({
        path: segment.path,
        geodesic: false,
        clickable: true,
        strokeColor: baseColor,
        strokeOpacity: isAirportLeg && !isSelected ? 0 : isSelected ? 0.98 : 0.86,
        strokeWeight: isSelected ? 6.5 : isAirportLeg ? 4 : 5,
        zIndex: isSelected ? 60 : isAirportLeg ? 30 : 45,
        icons,
        map,
      });

      polyline.addListener('click', () => {
        if (onSelectSegment) {
          onSelectSegment(segment);
        }
      });

      polylinesRef.current.push(polyline);
    });

    const routeFitKey = `${routeResult.cityCode}:${routeResult.generatedAt}`;
    if (hasBoundsPoints && lastFittedKeyRef.current !== routeFitKey) {
      lastFittedKeyRef.current = routeFitKey;
      map.fitBounds(bounds, { top: 56, right: 56, bottom: 56, left: 56 });
    }

    return cleanupPolylines;
  }, [map, routeResult, selectedSegmentIndex, onSelectSegment]);

  return null;
}
