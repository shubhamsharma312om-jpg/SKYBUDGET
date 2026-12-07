/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Globe,
  Layers,
  MapPin,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Plane,
  Route as RouteIcon,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Notification,
} from '../../design-system';
import {
  INDIA_AIRPORT_HUBS,
  INDIA_MAP_DEFAULT_CENTER,
  INDIA_MAP_DEFAULT_ZOOM,
  MAP_TYPE_OPTIONS,
} from './indiaAirportsData';
import {
  getActiveGoogleMapsApiKey,
  getMapsKeyConfigurationSummary,
} from './services/mapsKeyConfig';
import CityAirportMarker from './components/CityAirportMarker';
import CityInfoCard from './components/CityInfoCard';

function MapCanvasController({
  mapTypeId,
  selectedHub,
  focusRequest,
  zoomCommand,
  onSelectHub,
  onExploreCity,
  onApiStatusChange,
  authFailureMsg,
}) {
  const map = useMap('smart-india-map');
  const loadingStatus = useApiLoadingStatus();

  useEffect(() => {
    onApiStatusChange?.(loadingStatus);
  }, [loadingStatus, onApiStatusChange]);

  // Smooth pan & zoom when user focuses a city or resets India view
  useEffect(() => {
    if (!map || !focusRequest) return;
    map.panTo(focusRequest.center);
    map.setZoom(focusRequest.zoom);
  }, [map, focusRequest]);

  // Explicit toolbar zoom buttons synced cleanly with native map controls
  useEffect(() => {
    if (!map || !zoomCommand) return;
    const currentZoom = map.getZoom() ?? INDIA_MAP_DEFAULT_ZOOM;
    const nextZoom = Math.min(18, Math.max(3, currentZoom + zoomCommand.delta));
    map.setZoom(nextZoom);
  }, [map, zoomCommand]);

  if (loadingStatus === APILoadingStatus.FAILED || authFailureMsg) {
    return (
      <div className="h-[520px] lg:h-[620px] w-full rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 flex flex-col items-center justify-center text-center gap-3">
        <div className="w-12 h-12 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h3 className="text-base font-bold text-[#991B1B]">
          Google Maps API Failed to Load
        </h3>
        <p className="text-xs text-[#7F1D1D] max-w-lg leading-relaxed">
          {authFailureMsg ||
            'Google Maps JavaScript API returned an initialization error. Your Demo API Key may require billing enablement, Maps JavaScript API activation, or localhost referrer authorization.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[520px] lg:h-[620px] w-full rounded-xl overflow-hidden border border-[#CBD5E1] bg-[#F1F5F9]">
      {loadingStatus !== APILoadingStatus.LOADED && (
        <div className="absolute inset-0 z-10 bg-[#F8FAFC]/90 backdrop-blur-xs flex flex-col items-center justify-center gap-2.5 text-[#142B4A]">
          <Loader2 className="w-7 h-7 animate-spin text-[#2563EB]" aria-hidden="true" />
          <p className="text-sm font-semibold">Loading Interactive India Map...</p>
          <p className="text-xs text-[#64748B]">Connecting to Google Maps Platform</p>
        </div>
      )}

      <Map
        id="smart-india-map"
        mapId="DEMO_MAP_ID"
        defaultCenter={INDIA_MAP_DEFAULT_CENTER}
        defaultZoom={INDIA_MAP_DEFAULT_ZOOM}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI={false}
        zoomControl
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl
        style={{ width: '100%', height: '100%' }}
        onClick={() => onSelectHub?.(null)}
      >
        {INDIA_AIRPORT_HUBS.map((hub) => (
          <CityAirportMarker
            key={hub.code}
            hub={hub}
            isSelected={selectedHub?.code === hub.code}
            onSelect={onSelectHub}
          />
        ))}

        {selectedHub && (
          <InfoWindow
            position={selectedHub.position}
            pixelOffset={[0, -34]}
            onCloseClick={() => onSelectHub?.(null)}
          >
            <div className="min-w-[220px] max-w-[260px] p-1 space-y-1.5 text-[#142B4A]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold">{selectedHub.city}</span>
                <span
                  className="font-mono text-[11px] font-black px-1.5 py-0.5 rounded text-[#FFFFFF]"
                  style={{ backgroundColor: selectedHub.accentHex }}
                >
                  {selectedHub.code}
                </span>
              </div>
              <p className="text-xs font-semibold text-[#334155] leading-snug">
                {selectedHub.name}
              </p>
              <p className="text-[11px] font-mono text-[#64748B] pt-0.5 border-t border-[#E2E8F0]">
                {selectedHub.formattedCoords}
              </p>
              {selectedHub.discoveryEnabled && typeof onExploreCity === 'function' && (
                <button
                  type="button"
                  onClick={() => onExploreCity(selectedHub)}
                  className="mt-1 w-full py-1.5 px-2.5 rounded-lg bg-[#4F46E5] text-[#FFFFFF] text-[11px] font-bold hover:bg-[#4338CA] cursor-pointer"
                >
                  Explore {selectedHub.city} Attractions →
                </button>
              )}
            </div>
          </InfoWindow>
        )}
      </Map>
    </div>
  );
}

export default function SmartIndiaExplorerPage() {
  const navigate = useNavigate();
  const apiKey = getActiveGoogleMapsApiKey();
  const keySummary = getMapsKeyConfigurationSummary();

  const [selectedHub, setSelectedHub] = useState(INDIA_AIRPORT_HUBS[0] || null);
  const [mapTypeId, setMapTypeId] = useState('roadmap');
  const [focusRequest, setFocusRequest] = useState(null);
  const [zoomCommand, setZoomCommand] = useState(null);
  const [apiStatus, setApiStatus] = useState(
    apiKey ? APILoadingStatus.LOADING : APILoadingStatus.NOT_LOADED
  );
  const [loadError, setLoadError] = useState('');
  const [authFailureMsg, setAuthFailureMsg] = useState('');

  // Catch official Google Maps runtime key/billing auth failures cleanly
  useEffect(() => {
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      setAuthFailureMsg(
        'Google Maps Platform rejected the configured Demo API Key (gm_authFailure). Check key billing, domain restrictions, or Maps JavaScript API quota in Google Cloud Console.'
      );
      if (typeof prevAuthFailure === 'function') {
        prevAuthFailure();
      }
    };
    return () => {
      window.gm_authFailure = prevAuthFailure;
    };
  }, []);

  const handleSelectHub = useCallback((hub) => {
    setSelectedHub(hub);
  }, []);

  const handleFocusCity = useCallback((hub) => {
    if (!hub) return;
    setSelectedHub(hub);
    setFocusRequest({
      center: hub.position,
      zoom: 11,
      ts: Date.now(),
    });
  }, []);

  const handleExploreCity = useCallback(
    (hub) => {
      if (!hub) return;
      navigate(`/india-explorer/${hub.city.toLowerCase()}`);
    },
    [navigate]
  );

  const handleResetView = useCallback(() => {
    setFocusRequest({
      center: INDIA_MAP_DEFAULT_CENTER,
      zoom: INDIA_MAP_DEFAULT_ZOOM,
      ts: Date.now(),
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#BFDBFE]">
            <Globe className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#142B4A]">
                Smart India Explorer
              </h1>
              {!apiKey ? (
                <Badge variant="error" size="sm" dot>
                  API Key Missing
                </Badge>
              ) : authFailureMsg || loadError || apiStatus === APILoadingStatus.FAILED ? (
                <Badge variant="error" size="sm" dot>
                  Maps API Error
                </Badge>
              ) : apiStatus === APILoadingStatus.LOADED ? (
                <Badge variant="success" size="sm" dot>
                  Google Maps Connected
                </Badge>
              ) : (
                <Badge variant="info" size="sm" dot>
                  Connecting Maps...
                </Badge>
              )}
              {apiStatus === APILoadingStatus.LOADED && keySummary.backupConfigured && (
                <Badge variant="info" size="sm">
                  Dual-Slot Key Config ({keySummary.activeSlot})
                </Badge>
              )}
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Interactive India aviation map highlighting SKYBUDGET&apos;s six primary domestic airport hubs.
            </p>
          </div>
        </div>

        {/* Map Type Switcher & Navigation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={RouteIcon}
            onClick={() => navigate('/india-explorer/journey-planner')}
          >
            Multi-City Journey Planner
          </Button>
          <div
            className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 gap-1"
            role="group"
            aria-label="Map view mode"
          >
            <Layers className="w-3.5 h-3.5 text-[#64748B] ml-1.5 mr-0.5" aria-hidden="true" />
            {MAP_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMapTypeId(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mapTypeId === opt.id
                    ? 'bg-[#142B4A] text-[#FFFFFF] shadow-xs'
                    : 'text-[#64748B] hover:text-[#142B4A] hover:bg-[#FFFFFF]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={ZoomIn}
              aria-label="Zoom in map"
              onClick={() => setZoomCommand({ delta: 1, ts: Date.now() })}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={ZoomOut}
              aria-label="Zoom out map"
              onClick={() => setZoomCommand({ delta: -1, ts: Date.now() })}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={handleResetView}
            >
              Reset India
            </Button>
          </div>
        </div>
      </div>

      {/* City Quick-Select Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1 mr-1">
          <MapPin className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
          Indian Airport Hubs (6):
        </span>
        {INDIA_AIRPORT_HUBS.map((hub) => {
          const active = selectedHub?.code === hub.code;
          return (
            <button
              key={hub.code}
              type="button"
              onClick={() => handleFocusCity(hub)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'text-[#FFFFFF] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#172033] border-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
              style={
                active
                  ? { backgroundColor: hub.accentHex, borderColor: hub.accentHex }
                  : undefined
              }
            >
              <Plane className="w-3 h-3" aria-hidden="true" />
              <span>{hub.city}</span>
              <span className="font-mono text-[11px] opacity-85">({hub.code})</span>
            </button>
          );
        })}
      </div>

      {(loadError || authFailureMsg) && (
        <Notification
          variant="error"
          title="Google Maps Platform Limitation / Connection Issue"
          message={authFailureMsg || loadError}
        />
      )}

      {/* Main Responsive Map + Selected Hub Info Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <Card
            title="Interactive India Map"
            subtitle="Zoom, pan, switch Satellite/Roadmap layers, and click any airport marker to inspect details"
            action={
              apiStatus === APILoadingStatus.LOADED && !authFailureMsg ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Live Map Active
                </span>
              ) : null
            }
          >
            {!apiKey ? (
              <div className="h-[520px] lg:h-[620px] rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-6 flex flex-col items-center justify-center text-center gap-3">
                <AlertTriangle className="w-8 h-8 text-[#D97706]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#92400E]">
                  Google Maps API Key Not Configured
                </h3>
                <p className="text-xs text-[#92400E] max-w-md">
                  Define <code>VITE_GOOGLE_MAPS_API_KEY</code> inside <code>.env.local</code> and
                  restart Vite to enable the interactive India map.
                </p>
              </div>
            ) : (
              <APIProvider
                apiKey={apiKey}
                region="IN"
                language="en"
                onError={(err) =>
                  setLoadError(
                    err?.message ||
                      'Failed to load Google Maps JavaScript SDK with the configured API key.'
                  )
                }
              >
                <MapCanvasController
                  mapTypeId={mapTypeId}
                  selectedHub={selectedHub}
                  focusRequest={focusRequest}
                  zoomCommand={zoomCommand}
                  onSelectHub={handleSelectHub}
                  onExploreCity={handleExploreCity}
                  onApiStatusChange={setApiStatus}
                  authFailureMsg={authFailureMsg}
                />
              </APIProvider>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <CityInfoCard
            hub={selectedHub}
            allHubs={INDIA_AIRPORT_HUBS}
            onSelectHub={handleFocusCity}
            onFocusCity={handleFocusCity}
            onResetView={handleResetView}
            onExploreCity={handleExploreCity}
          />
        </div>
      </div>
    </div>
  );
}
