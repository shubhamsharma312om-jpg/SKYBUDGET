/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Settings as SettingsIcon,
  Sliders,
  Plane,
  Bell,
  Database,
  Activity,
  Save,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import {
  Card,
  MetricCard,
  Button,
  Badge,
  Input,
  Select,
  SkeletonCard,
  ErrorState,
  Notification as AlertBanner,
} from '../../../design-system';
import {
  DEFAULT_SETTINGS,
  DATE_FORMAT_OPTIONS,
  TIME_ZONE_OPTIONS,
  CALENDAR_VIEW_OPTIONS,
  fetchSettings,
  saveSettings,
  resetSettings,
  checkFastApiHealth,
  fetchSavedPredictionsSummary,
} from '../../../services/settingsService';
import { DATE_RANGE_OPTIONS } from '../../../services/dashboardService';
import { checkDatabaseHealth } from '../../../services/travelApiService';
import { checkCatBoostHealth, fetchModelInfo } from '../../../services/predictionService';
import { CATBOOST_PROJECT_LINKS } from '../fare-estimator/catboostReportExport';
import {
  CATBOOST_AIRLINES,
  CATBOOST_CLASSES,
  CATBOOST_STOPS,
  CATBOOST_TIMES,
} from '../fare-estimator/fareEstimatorDefaults';

function ToggleRow({ id, label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 border-b border-[#E2E8F0] last:border-b-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-semibold text-[#172033] cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
          checked ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function StatusPill({ status }) {
  if (status === 'connected' || status === 'ok') {
    return (
      <Badge variant="success" dot>
        Connected
      </Badge>
    );
  }
  if (status === 'connecting') {
    return (
      <Badge variant="warning" dot>
        Checking
      </Badge>
    );
  }
  if (status === 'unconfigured') {
    return (
      <Badge variant="warning" dot>
        Not Configured
      </Badge>
    );
  }
  return (
    <Badge variant="error" dot>
      Unavailable
    </Badge>
  );
}

export default function SettingsPage() {
  const [form, setForm] = useState(DEFAULT_SETTINGS);
  const [savedSnapshot, setSavedSnapshot] = useState(DEFAULT_SETTINGS);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [dataManagement, setDataManagement] = useState(null);
  const [predictionsSummary, setPredictionsSummary] = useState({ savedCount: 0, sessionCount: 0 });

  const [dbHealth, setDbHealth] = useState({ status: 'connecting', connected: false });
  const [nodeHealth, setNodeHealth] = useState({ status: 'connecting', connected: false });
  const [catHealth, setCatHealth] = useState({ status: 'connecting', connected: false });
  const [modelInfo, setModelInfo] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const refreshSystemStatus = useCallback(async ({ forceModel = false } = {}) => {
    setRefreshingStatus(true);
    setDbHealth((prev) => ({ ...prev, status: 'connecting' }));
    setNodeHealth((prev) => ({ ...prev, status: 'connecting' }));
    setCatHealth((prev) => ({ ...prev, status: 'connecting' }));

    const [dbRes, apiRes, mlRes, predRes] = await Promise.all([
      checkDatabaseHealth(),
      checkFastApiHealth(),
      checkCatBoostHealth({ force: forceModel }),
      fetchSavedPredictionsSummary(),
    ]);

    setDbHealth({
      status: dbRes?.connected ? 'connected' : dbRes?.status || 'unavailable',
      connected: Boolean(dbRes?.connected),
      database: dbRes?.database || 'skybudget',
      tlsVerified: Boolean(dbRes?.tls_verified),
      error: dbRes?.error || null,
    });

    setNodeHealth({
      status: apiRes?.connected ? 'connected' : 'unavailable',
      connected: Boolean(apiRes?.connected),
      service: apiRes?.service || 'SKYBUDGET FastAPI Backend',
      port: apiRes?.port || 8001,
      error: apiRes?.error || null,
    });

    setPredictionsSummary(predRes);

    if (mlRes?.connected && mlRes?.model_loaded) {
      setCatHealth({
        status: 'connected',
        connected: true,
        modelName: mlRes.model_name || 'CatBoost Regressor',
        modelVersion: mlRes.model_version || null,
        error: null,
      });
      try {
        const info = await fetchModelInfo();
        setModelInfo(info);
      } catch {
        setModelInfo(null);
      }
    } else {
      setCatHealth({
        status: 'unavailable',
        connected: false,
        modelName: mlRes?.model_name || null,
        modelVersion: mlRes?.model_version || null,
        error: mlRes?.error || 'Unable to connect to CatBoost model service.',
      });
      setModelInfo(null);
    }

    try {
      const settingsRes = await fetchSettings();
      if (settingsRes?.dataManagement) {
        setDataManagement(settingsRes.dataManagement);
      }
    } catch {
      // Keep existing dataManagement state if settings call fails during status check
    }

    setRefreshingStatus(false);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [settingsRes] = await Promise.all([
        fetchSettings(),
        refreshSystemStatus({ forceModel: false }),
      ]);
      setForm(settingsRes.settings);
      setSavedSnapshot(settingsRes.settings);
      setUpdatedAt(settingsRes.updatedAt);
      if (settingsRes.dataManagement) {
        setDataManagement(settingsRes.dataManagement);
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load Settings from SKYBUDGET backend.');
    } finally {
      setLoading(false);
    }
  }, [refreshSystemStatus]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const updateSectionField = (section, field, value) => {
    setForm((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const validateBeforeSave = () => {
    const appName = String(form.general.applicationName || '').trim();
    if (appName.length < 2) {
      return 'Application Name must be at least 2 characters.';
    }
    const dur = Number(form.travelPreferences.defaultDuration);
    if (!Number.isFinite(dur) || dur <= 0 || dur > 48) {
      return 'Default Flight Duration must be greater than 0 and at most 48 hours.';
    }
    return null;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const validationError = validateBeforeSave();
    if (validationError) {
      setFeedback({
        variant: 'error',
        title: 'Invalid settings input',
        message: validationError,
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const res = await saveSettings(form);
      setForm(res.settings);
      setSavedSnapshot(res.settings);
      setUpdatedAt(res.updatedAt);
      if (res.dataManagement) setDataManagement(res.dataManagement);
      setFeedback({
        variant: 'success',
        title: 'Settings saved to TiDB',
        message:
          'General settings, travel preferences, and notification rules are now active across SKYBUDGET.',
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Failed to save settings',
        message: err?.message || 'Please check your input and retry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setResetting(true);
    setFeedback(null);
    try {
      const res = await resetSettings();
      setForm(res.settings);
      setSavedSnapshot(res.settings);
      setUpdatedAt(res.updatedAt);
      if (res.dataManagement) setDataManagement(res.dataManagement);
      setFeedback({
        variant: 'info',
        title: 'Settings restored to factory defaults',
        message: 'Default SKYBUDGET INR settings, Air India (3.75h) preferences, and all alerts are active.',
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Unable to reset settings',
        message: err?.message || 'Please retry.',
      });
    } finally {
      setResetting(false);
    }
  };

  const isDirty = JSON.stringify(form) !== JSON.stringify(savedSnapshot);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading settings">
        <SkeletonCard />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard className="h-72" />
          <SkeletonCard className="h-72" />
        </div>
        <SkeletonCard className="h-64" />
      </div>
    );
  }

  if (loadError) {
    return (
      <ErrorState
        title="Unable to load SKYBUDGET Settings"
        message={loadError}
        retryLabel="Retry Loading Settings"
        onRetry={loadAll}
      />
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header Bar */}
      <div className="bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[0_1px_2px_rgba(20,43,74,0.04)]">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
            <SettingsIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-[#172033] tracking-tight">
                Platform Settings &amp; System Status
              </h1>
              {isDirty && <Badge variant="warning">Unsaved Changes</Badge>}
            </div>
            <p className="text-sm text-[#64748B] mt-0.5">
              Configure application defaults, travel preferences, notification rules, and monitor live TiDB &amp; CatBoost health.
            </p>
            {updatedAt && (
              <p className="text-[11px] text-[#64748B] mt-1">
                Last persisted in TiDB: {updatedAt}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={RotateCcw}
            loading={resetting}
            disabled={saving}
            onClick={handleResetDefaults}
          >
            Reset Defaults
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            icon={Save}
            loading={saving}
            disabled={resetting}
          >
            Save Settings
          </Button>
        </div>
      </div>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          title={feedback.title}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Sections 1 & 2: General Settings + Travel Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card
          title="General Settings"
          subtitle="Platform identity, date/timezone standards, and default views"
          action={<Sliders className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Application Name"
              value={form.general.applicationName}
              onChange={(e) => updateSectionField('general', 'applicationName', e.target.value)}
              maxLength={80}
              required
            />
            <Input
              label="Currency Standard"
              value="INR (₹)"
              readOnly
              disabled
              helperText="Locked to Indian Rupee (INR ₹) across SKYBUDGET."
            />
            <Select
              label="Date Format"
              value={form.general.dateFormat}
              onChange={(e) => updateSectionField('general', 'dateFormat', e.target.value)}
              options={DATE_FORMAT_OPTIONS}
            />
            <Select
              label="Time Zone"
              value={form.general.timeZone}
              onChange={(e) => updateSectionField('general', 'timeZone', e.target.value)}
              options={TIME_ZONE_OPTIONS}
            />
            <Select
              label="Default Dashboard Date Range"
              value={form.general.defaultDashboardDateRange}
              onChange={(e) =>
                updateSectionField('general', 'defaultDashboardDateRange', e.target.value)
              }
              options={DATE_RANGE_OPTIONS}
            />
            <Select
              label="Default Fare Calendar View"
              value={form.general.defaultCalendarView}
              onChange={(e) => updateSectionField('general', 'defaultCalendarView', e.target.value)}
              options={CALENDAR_VIEW_OPTIONS}
            />
          </div>
        </Card>

        <Card
          title="Travel Preferences"
          subtitle="Default flight parameters used by AI Fare Estimator & Fare Calendar"
          action={<Plane className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Default Airline"
              value={form.travelPreferences.defaultAirline}
              onChange={(e) =>
                updateSectionField('travelPreferences', 'defaultAirline', e.target.value)
              }
              options={CATBOOST_AIRLINES}
            />
            <Select
              label="Default Travel Class"
              value={form.travelPreferences.defaultTravelClass}
              onChange={(e) =>
                updateSectionField('travelPreferences', 'defaultTravelClass', e.target.value)
              }
              options={CATBOOST_CLASSES}
            />
            <Select
              label="Default Departure Time"
              value={form.travelPreferences.defaultDepartureTime}
              onChange={(e) =>
                updateSectionField('travelPreferences', 'defaultDepartureTime', e.target.value)
              }
              options={CATBOOST_TIMES}
            />
            <Select
              label="Default Arrival Time"
              value={form.travelPreferences.defaultArrivalTime}
              onChange={(e) =>
                updateSectionField('travelPreferences', 'defaultArrivalTime', e.target.value)
              }
              options={CATBOOST_TIMES}
            />
            <Input
              label="Default Duration (hours)"
              type="number"
              step="0.25"
              min="0.25"
              max="48"
              value={form.travelPreferences.defaultDuration}
              onChange={(e) =>
                updateSectionField('travelPreferences', 'defaultDuration', e.target.value)
              }
              helperText="Standard domestic default: 3.75 hours."
            />
            <Select
              label="Default Stops"
              value={form.travelPreferences.defaultStops}
              onChange={(e) =>
                updateSectionField('travelPreferences', 'defaultStops', e.target.value)
              }
              options={CATBOOST_STOPS}
            />
          </div>
          <p className="text-[11px] text-[#64748B] mt-3 pt-3 border-t border-[#E2E8F0]">
            Updates initial form defaults cleanly while preserving the existing CatBoost model and prediction payload schema.
          </p>
        </Card>
      </div>

      {/* Section 3: Notification Preferences */}
      <Card
        title="Notification Preferences"
        subtitle="Control which operational events and thresholds generate alerts in SKYBUDGET"
        action={<Bell className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />}
      >
        <div className="divide-y divide-[#E2E8F0]">
          <ToggleRow
            id="pref-event-reminders"
            label="Event Reminders & Status Updates"
            description="Notify on scheduled upcoming events (> 7 days away) and event status changes (Confirmed, Ongoing, Completed, Cancelled)."
            checked={Boolean(form.notifications.eventReminders)}
            onChange={(val) => updateSectionField('notifications', 'eventReminders', val)}
          />
          <ToggleRow
            id="pref-departure-reminders"
            label="Departure Reminders"
            description="Urgent reminders for events departing today or approaching departure within 7 days."
            checked={Boolean(form.notifications.departureReminders)}
            onChange={(val) => updateSectionField('notifications', 'departureReminders', val)}
          />
          <ToggleRow
            id="pref-budget-alerts"
            label="Budget Threshold Alerts"
            description="Automatically trigger alerts when budget utilization reaches 75%, 90%, or exceeds allocated budget."
            checked={Boolean(form.notifications.budgetAlerts)}
            onChange={(val) => updateSectionField('notifications', 'budgetAlerts', val)}
          />
          <ToggleRow
            id="pref-expense-alerts"
            label="Expense Activity Alerts"
            description="Emit alerts when expenses are created, updated, deleted, or cause a budget to become overspent."
            checked={Boolean(form.notifications.expenseAlerts)}
            onChange={(val) => updateSectionField('notifications', 'expenseAlerts', val)}
          />
        </div>
      </Card>

      {/* Section 4: Data Management */}
      <Card
        title="Data Management"
        subtitle="Live database table metrics and saved fare prediction records"
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshingStatus}
            onClick={() => refreshSystemStatus({ forceModel: true })}
          >
            Refresh Database Status
          </Button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <MetricCard
            label="Database Status"
            value={dbHealth.connected ? 'Connected' : 'Unavailable'}
            meta={`Schema: ${dataManagement?.database || dbHealth.database || 'skybudget'}`}
            trendVariant={dbHealth.connected ? 'success' : 'error'}
            icon={Database}
            iconTone={dbHealth.connected ? 'success' : 'error'}
          />
          <MetricCard
            label="Total Passengers"
            value={dataManagement?.counts?.passengers ?? '—'}
            meta="Registered in TiDB"
            iconTone="blue"
          />
          <MetricCard
            label="Total Events"
            value={dataManagement?.counts?.events ?? '—'}
            meta="Operational schedules"
            iconTone="navy"
          />
          <MetricCard
            label="Saved Predictions"
            value={predictionsSummary.savedCount}
            meta={`${predictionsSummary.sessionCount} session predictions`}
            iconTone="blue"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E2E8F0]">
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Database Name</span>
            <span className="text-sm font-semibold text-[#172033]">
              {dataManagement?.database || dbHealth.database || 'skybudget'}
            </span>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Total Budgets</span>
            <span className="text-sm font-semibold text-[#172033]">
              {dataManagement?.counts?.budgets ?? '—'}
            </span>
          </div>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">Total Expenses</span>
            <span className="text-sm font-semibold text-[#172033]">
              {dataManagement?.counts?.expenses ?? '—'}
            </span>
          </div>
        </div>
      </Card>

      {/* Section 5: System Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card
          title="TiDB Cloud"
          subtitle="Operational relational storage"
          action={<StatusPill status={dbHealth.status} />}
        >
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Database</span>
              <span className="font-semibold text-[#172033]">
                {dbHealth.database || 'skybudget'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">TLS Encryption</span>
              <span className="font-semibold text-[#172033]">
                {dbHealth.tlsVerified ? 'Verified (TLSv1.2+)' : 'Not Verified'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Health Check</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#172033]">
                {dbHealth.connected ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                    SELECT 1 OK
                  </>
                ) : dbHealth.status === 'connecting' ? (
                  <>
                    <Clock className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                    Checking
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
                    Unavailable
                  </>
                )}
              </span>
            </div>
            {dbHealth.error && (
              <p className="text-[11px] text-[#DC2626] pt-1">{dbHealth.error}</p>
            )}
          </div>
        </Card>

        <Card
          title="FastAPI Backend"
          subtitle="Python FastAPI orchestration server"
          action={<StatusPill status={nodeHealth.status} />}
        >
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Service</span>
              <span className="font-semibold text-[#172033]">
                {nodeHealth.service || 'SKYBUDGET FastAPI Backend'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Runtime Port</span>
              <span className="font-semibold text-[#172033]">{nodeHealth.port || 8001}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">API Probe</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#172033]">
                {nodeHealth.connected ? (
                  <>
                    <Activity className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                    Healthy
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
                    Unavailable
                  </>
                )}
              </span>
            </div>
          </div>
        </Card>

        <Card
          title="CatBoost API"
          subtitle="Domestic airfare inference engine"
          action={<StatusPill status={catHealth.status} />}
        >
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Model</span>
              <span className="font-semibold text-[#172033]">
                {catHealth.modelName || 'CatBoost Regressor'}
                {catHealth.modelVersion ? ` v${catHealth.modelVersion}` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Test R² / Iterations</span>
              <span className="font-semibold text-[#172033]">
                {modelInfo?.evaluation_metrics?.R2 !== undefined
                  ? `${modelInfo.evaluation_metrics.R2} (${modelInfo.iterations} iter)`
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Scope Governance</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#172033]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                6 Domestic Hubs · INR
              </span>
            </div>
            {catHealth.error && (
              <p className="text-[11px] text-[#DC2626] pt-1">{catHealth.error}</p>
            )}
          </div>
        </Card>
      </div>

      {/* Section 6: AI MODEL & DEVELOPER RESOURCES (Moved from AI Fare Estimator in Phase 21) */}
      <Card
        title="AI MODEL & DEVELOPER RESOURCES"
        subtitle="Live CatBoost Regressor metadata, test-set evaluation metrics, and official deployment endpoints"
        action={<Cpu className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* A. Model Information */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#142B4A] tracking-tight">
              A. Model Information
            </h3>
            {modelInfo ? (
              <div className="space-y-2 text-xs text-[#172033]">
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Model Name</span>
                  <span className="font-semibold">{modelInfo.model_name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Version</span>
                  <span className="font-semibold tabular-nums">v{modelInfo.model_version}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Algorithm</span>
                  <span className="font-semibold">{modelInfo.algorithm}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Iterations / Depth</span>
                  <span className="font-semibold tabular-nums">
                    {modelInfo.iterations} / {modelInfo.depth}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Learning Rate</span>
                  <span className="font-semibold tabular-nums">{modelInfo.learning_rate}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Currency</span>
                  <span className="font-semibold">{modelInfo.currency}</span>
                </div>

                {Array.isArray(modelInfo.features) && modelInfo.features.length > 0 && (
                  <div className="pt-1.5">
                    <span className="block text-[11px] font-semibold text-[#64748B] mb-1.5">
                      Supported Features ({modelInfo.features.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {modelInfo.features.map((feat) => (
                        <span
                          key={feat}
                          className="px-2 py-0.5 bg-[#FFFFFF] border border-[#E2E8F0] rounded text-[11px] font-mono text-[#172033]"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#64748B]">
                {catHealth.status === 'connecting'
                  ? 'Loading model metadata from /api/fare/model-info...'
                  : 'Model metadata unavailable until CatBoost upstream connects.'}
              </p>
            )}
          </div>

          {/* B. Model Evaluation */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-[#142B4A] tracking-tight">
                B. Model Evaluation (Test Set)
              </h3>
              {modelInfo?.evaluation_metrics ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#FFFFFF] rounded-lg p-3 border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">R² Score</span>
                    <span className="text-base font-bold text-[#172033] mt-0.5 block tabular-nums">
                      {modelInfo.evaluation_metrics.R2}
                    </span>
                  </div>
                  <div className="bg-[#FFFFFF] rounded-lg p-3 border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">MAE</span>
                    <span className="text-base font-bold text-[#172033] mt-0.5 block tabular-nums">
                      ₹{modelInfo.evaluation_metrics.MAE}
                    </span>
                  </div>
                  <div className="bg-[#FFFFFF] rounded-lg p-3 border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">RMSE</span>
                    <span className="text-base font-bold text-[#172033] mt-0.5 block tabular-nums">
                      ₹{modelInfo.evaluation_metrics.RMSE}
                    </span>
                  </div>
                  <div className="bg-[#FFFFFF] rounded-lg p-3 border border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B] block">MAPE</span>
                    <span className="text-base font-bold text-[#172033] mt-0.5 block tabular-nums">
                      {modelInfo.evaluation_metrics.MAPE}%
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  Evaluation metrics unavailable until model metadata loads.
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] text-[11px] text-[#64748B] leading-relaxed">
              <strong className="text-[#172033]">Test-Set Evaluation Disclaimer:</strong>{' '}
              {modelInfo?.evaluation_note ||
                'Historical random test-set metrics; not a guarantee of live fare accuracy. All predicted values represent CatBoost model estimates and not live airline ticket prices.'}
            </div>
          </div>

          {/* C. Developer Resources */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <h3 className="text-xs font-bold text-[#142B4A] tracking-tight">
              C. Developer Resources
            </h3>
            <p className="text-xs text-[#64748B]">
              Official Render API deployment, interactive Swagger docs, health endpoint, and CatBoost model repository.
            </p>
            <ul className="divide-y divide-[#E2E8F0] text-xs bg-[#FFFFFF] rounded-lg border border-[#E2E8F0] px-3">
              {CATBOOST_PROJECT_LINKS.map((link) => (
                <li
                  key={link.url}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <span className="font-medium text-[#172033]">{link.label}</span>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-semibold shrink-0"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </form>
  );
}
