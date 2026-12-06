/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CalendarClock,
  Wallet,
  Plane,
  Receipt,
  RefreshCw,
  CheckCheck,
  Check,
  Trash2,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Info,
  ArrowUpRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Card,
  MetricCard,
  Button,
  Badge,
  Select,
  SkeletonCard,
  EmptyState,
  ErrorState,
  Notification as AlertBanner,
} from '../../../design-system';
import {
  NOTIFICATION_CATEGORY_OPTIONS,
  NOTIFICATION_STATUS_OPTIONS,
  NOTIFICATION_SORT_OPTIONS,
  NOTIFICATIONS_UPDATED_EVENT,
  fetchNotifications,
  getCachedNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from '../../../services/notificationsService';

const CATEGORY_META = {
  event_reminder: {
    label: 'Event Reminder',
    badgeVariant: 'info',
    icon: CalendarClock,
  },
  budget_alert: {
    label: 'Budget Alert',
    badgeVariant: 'warning',
    icon: Wallet,
  },
  expense_alert: {
    label: 'Expense Alert',
    badgeVariant: 'navy',
    icon: Receipt,
  },
  travel_update: {
    label: 'Travel Update',
    badgeVariant: 'success',
    icon: Plane,
  },
};

function getSeverityVisual(severity) {
  switch (severity) {
    case 'error':
      return {
        icon: AlertCircle,
        iconBg: 'bg-[#FEF2F2] text-[#DC2626]',
        badgeVariant: 'error',
        label: 'Critical',
      };
    case 'warning':
      return {
        icon: AlertTriangle,
        iconBg: 'bg-[#FFFBEB] text-[#D97706]',
        badgeVariant: 'warning',
        label: 'Warning',
      };
    case 'success':
      return {
        icon: CheckCircle2,
        iconBg: 'bg-[#F0FDF4] text-[#16A34A]',
        badgeVariant: 'success',
        label: 'Confirmed',
      };
    default:
      return {
        icon: Info,
        iconBg: 'bg-[#EFF6FF] text-[#2563EB]',
        badgeVariant: 'info',
        label: 'Notice',
      };
  }
}

function formatTimestamp(ts) {
  if (!ts) return '—';
  const normalized = typeof ts === 'string' && !ts.includes('T') ? ts.replace(' ', 'T') + 'Z' : ts;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return String(ts);
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getEntityDestination(entityType) {
  switch (entityType) {
    case 'event':
      return { path: '/events', label: 'Open Events' };
    case 'budget':
      return { path: '/budget', label: 'Open Budgets' };
    case 'expense':
      return { path: '/budget', label: 'View Expenses' };
    default:
      return null;
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate();

  const initialCached = getCachedNotifications({
    category: 'all',
    status: 'all',
    sort: 'newest',
  });
  const [notifications, setNotifications] = useState(() =>
    initialCached.hasData ? initialCached.data.notifications : []
  );
  const [summary, setSummary] = useState(() =>
    initialCached.hasData && initialCached.data.summary
      ? initialCached.data.summary
      : {
          total: 0,
          unread: 0,
          event_reminders: 0,
          budget_alerts: 0,
          expense_alerts: 0,
          status_updates: 0,
          travel_updates: 0,
        }
  );
  const [preferences, setPreferences] = useState(() =>
    initialCached.hasData ? initialCached.data.preferences || null : null
  );

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');

  const [loading, setLoading] = useState(() => !initialCached.hasData);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadData = useCallback(
    async ({ silent = false, forceRefresh = false } = {}) => {
      const params = {
        category: categoryFilter,
        status: statusFilter,
        sort: sortOrder,
      };
      const hasCached = getCachedNotifications(params).hasData;
      if (silent || hasCached) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await fetchNotifications(params, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => {
            if (!fresh) return;
            setNotifications(Array.isArray(fresh.notifications) ? fresh.notifications : []);
            if (fresh.summary) setSummary(fresh.summary);
            if (fresh.preferences) setPreferences(fresh.preferences);
            setRefreshing(false);
          },
        });
        setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
        if (res?.summary) setSummary(res.summary);
        if (res?.preferences) setPreferences(res.preferences);
      } catch (err) {
        if (!hasCached || forceRefresh) {
          setError(err?.message || 'Unable to load notifications from TiDB Cloud.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [categoryFilter, statusFilter, sortOrder]
  );

  useEffect(() => {
    loadData({ silent: false, forceRefresh: false });
  }, [loadData]);

  useEffect(() => {
    const handleSync = () => {
      loadData({ silent: true, forceRefresh: true });
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
  }, [loadData]);

  const handleMarkRead = async (item) => {
    if (!item || item.is_read) return;
    setActionBusyId(item.id);
    setFeedback(null);
    try {
      await markNotificationRead(item.id);
      await loadData({ silent: true });
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Failed to mark notification as read',
        message: err?.message || 'Please retry.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (summary.unread === 0) return;
    setMarkingAll(true);
    setFeedback(null);
    try {
      const res = await markAllNotificationsRead();
      await loadData({ silent: true });
      setFeedback({
        variant: 'success',
        title: 'All notifications marked as read',
        message: `${Number(res?.marked_read || 0)} notification(s) updated in TiDB.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Unable to mark all as read',
        message: err?.message || 'Please retry.',
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (item) => {
    if (!item) return;
    setActionBusyId(item.id);
    setFeedback(null);
    try {
      await deleteNotification(item.id);
      await loadData({ silent: true });
      setFeedback({
        variant: 'info',
        title: 'Notification removed',
        message: `"${item.title}" has been deleted.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Unable to delete notification',
        message: err?.message || 'Please retry.',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const disabledCategories = preferences
    ? [
        !preferences.eventReminders && 'Event Reminders',
        !preferences.departureReminders && 'Departure Reminders',
        !preferences.budgetAlerts && 'Budget Alerts',
        !preferences.expenseAlerts && 'Expense Alerts',
      ].filter(Boolean)
    : [];

  const hasActiveFilters = categoryFilter !== 'all' || statusFilter !== 'all' || sortOrder !== 'newest';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[0_1px_2px_rgba(20,43,74,0.04)]">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#2563EB]/15">
            <Bell className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-[#172033] tracking-tight">
              Notifications Centre
            </h1>
            <p className="text-sm text-[#64748B] mt-0.5">
              Genuine operational alerts for scheduled departures, budget thresholds, and expense updates stored in TiDB.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            icon={SlidersHorizontal}
            onClick={() => navigate('/settings')}
          >
            Preferences
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={() => loadData({ silent: true })}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={CheckCheck}
            loading={markingAll}
            disabled={summary.unread === 0}
            onClick={handleMarkAllRead}
          >
            Mark All Read
          </Button>
        </div>
      </div>

      {/* KPI Dashboard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          label="Total Notifications"
          value={summary.total}
          meta="All active alerts"
          icon={Bell}
          iconTone="blue"
          onClick={() => {
            setCategoryFilter('all');
            setStatusFilter('all');
          }}
        />
        <MetricCard
          label="Unread Notifications"
          value={summary.unread}
          meta={summary.unread > 0 ? 'Requires review' : 'All caught up'}
          trendVariant={summary.unread > 0 ? 'warning' : 'success'}
          icon={BellRing}
          iconTone={summary.unread > 0 ? 'warning' : 'success'}
          onClick={() => {
            setCategoryFilter('all');
            setStatusFilter('unread');
          }}
        />
        <MetricCard
          label="Event Reminders"
          value={summary.event_reminders}
          meta="Departures & upcoming"
          icon={CalendarClock}
          iconTone="navy"
          onClick={() => {
            setCategoryFilter('event_reminder');
            setStatusFilter('all');
          }}
        />
        <MetricCard
          label="Budget Alerts"
          value={summary.budget_alerts}
          meta="75%, 90% & overspent"
          trendVariant={summary.budget_alerts > 0 ? 'warning' : 'neutral'}
          icon={Wallet}
          iconTone={summary.budget_alerts > 0 ? 'error' : 'blue'}
          onClick={() => {
            setCategoryFilter('budget_alert');
            setStatusFilter('all');
          }}
        />
        <MetricCard
          label="Travel Updates"
          value={summary.travel_updates}
          meta="Status & expense activity"
          icon={Plane}
          iconTone="success"
          onClick={() => {
            setCategoryFilter('travel_update');
            setStatusFilter('all');
          }}
        />
      </div>

      {disabledCategories.length > 0 && (
        <AlertBanner
          variant="info"
          title="Some notification categories are paused"
          message={`Disabled in Settings: ${disabledCategories.join(', ')}. Disabled categories do not generate user-facing alerts.`}
          action={
            <Button variant="outline" size="sm" onClick={() => navigate('/settings')}>
              Manage Preferences
            </Button>
          }
        />
      )}

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          title={feedback.title}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Filter & Chronological Control Bar */}
      <Card>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Select
            label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={NOTIFICATION_CATEGORY_OPTIONS}
            size="sm"
          />
          <Select
            label="Read Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={NOTIFICATION_STATUS_OPTIONS}
            size="sm"
          />
          <Select
            label="Sort Order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            options={NOTIFICATION_SORT_OPTIONS}
            size="sm"
          />
          <div className="flex items-center justify-between sm:justify-end gap-2 pt-1">
            <span className="text-xs text-[#64748B]">
              Showing <strong className="text-[#172033]">{notifications.length}</strong> record(s)
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCategoryFilter('all');
                  setStatusFilter('all');
                  setSortOrder('newest');
                }}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Notification List */}
      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading notifications">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load notifications"
          message={error}
          retryLabel="Retry"
          onRetry={() => loadData({ silent: false })}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={hasActiveFilters ? 'No matching notifications' : 'No notifications right now'}
          description={
            hasActiveFilters
              ? 'Try clearing or adjusting your category and read-status filters.'
              : 'Notifications appear automatically when events approach departure, budgets hit 75%/90%/overspent thresholds, or expenses are recorded.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filters' : 'Refresh Feed'}
          onAction={() => {
            if (hasActiveFilters) {
              setCategoryFilter('all');
              setStatusFilter('all');
              setSortOrder('newest');
            } else {
              loadData({ silent: true });
            }
          }}
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => {
            const catMeta = CATEGORY_META[item.category] || {
              label: item.category,
              badgeVariant: 'neutral',
              icon: Bell,
            };
            const CatIcon = catMeta.icon;
            const severity = getSeverityVisual(item.severity);
            const SevIcon = severity.icon;
            const dest = getEntityDestination(item.entity_type);
            const isBusy = actionBusyId === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 sm:p-5 sb-card-elevate flex flex-col md:flex-row md:items-start md:justify-between gap-4 ${
                  item.is_read
                    ? 'bg-[#FFFFFF] border-[#E2E8F0]'
                    : 'bg-[#EFF6FF]/45 border-[#2563EB]/30 shadow-[0_1px_3px_rgba(37,99,235,0.08)]'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${severity.iconBg}`}
                  >
                    <SevIcon className="w-5 h-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.is_read && (
                        <Badge variant="info" size="sm" dot>
                          Unread
                        </Badge>
                      )}
                      <Badge variant={catMeta.badgeVariant} size="sm" icon={CatIcon}>
                        {catMeta.label}
                      </Badge>
                      <Badge variant={severity.badgeVariant} size="sm">
                        {severity.label}
                      </Badge>
                      <span className="text-[11px] font-mono text-[#64748B]">
                        {item.notification_code}
                      </span>
                    </div>

                    <h3
                      className={`text-sm sm:text-base leading-snug ${
                        item.is_read ? 'font-medium text-[#172033]' : 'font-semibold text-[#172033]'
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                      {item.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#64748B]">
                      <span>Created: {formatTimestamp(item.created_at)}</span>
                      {item.is_read && item.read_at && (
                        <span>· Read: {formatTimestamp(item.read_at)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 md:justify-end">
                  {dest && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={ArrowUpRight}
                      onClick={() => navigate(dest.path)}
                    >
                      {dest.label}
                    </Button>
                  )}
                  {!item.is_read && (
                    <Button
                      variant="outline"
                      size="sm"
                      icon={Check}
                      loading={isBusy}
                      disabled={isBusy}
                      onClick={() => handleMarkRead(item)}
                    >
                      Mark Read
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    disabled={isBusy}
                    onClick={() => handleDelete(item)}
                    aria-label={`Delete notification ${item.notification_code}`}
                    className="text-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
