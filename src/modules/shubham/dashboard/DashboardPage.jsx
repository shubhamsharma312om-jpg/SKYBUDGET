/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { SkeletonCard, SkeletonTable, ErrorState } from '../../../design-system';
import {
  fetchDashboardData,
  getCachedDashboardData,
  buildDashboardViewModel,
} from '../../../services/dashboardService';
import { getCachedSettings } from '../../../services/settingsService';
import { getUiState, setUiState } from '../../../services/dataCacheService';
import DashboardHeroSection from './components/DashboardHeroSection';
import DashboardHeader from './components/DashboardHeader';
import MetricCardsSection from './components/MetricCardsSection';
import FinancialOverviewSection from './components/FinancialOverviewSection';
import FareIntelligenceSection from './components/FareIntelligenceSection';
import UpcomingEventsSection from './components/UpcomingEventsSection';
import TravelTimelineSection from './components/TravelTimelineSection';
import RecentActivitiesSection from './components/RecentActivitiesSection';
import QuickActionsSection from './components/QuickActionsSection';
import DashboardAlertsSection from './components/DashboardAlertsSection';

export default function DashboardPage() {
  const [dateRange, setDateRange] = useState(() => {
    const saved = getUiState('dashboard', {});
    return saved.dateRange || getCachedSettings().general.defaultDashboardDateRange || 'all';
  });
  const [rawData, setRawData] = useState(() => getCachedDashboardData());
  const [loading, setLoading] = useState(() => !getCachedDashboardData());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const handleDateRangeChange = useCallback((nextRange) => {
    setDateRange(nextRange);
    setUiState('dashboard', { dateRange: nextRange });
  }, []);

  const loadDashboard = useCallback(async ({ isRefresh = false } = {}) => {
    const hasCached = Boolean(getCachedDashboardData());
    if (isRefresh) {
      setRefreshing(true);
    } else if (!hasCached) {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await fetchDashboardData({
        forceHealthCheck: isRefresh,
        forceRefresh: isRefresh,
        onBackgroundUpdate: (freshData) => {
          setRawData(freshData);
          setRefreshing(false);
        },
      });
      setRawData(data);
      if (data.refreshing) {
        setRefreshing(true);
      }
    } catch (err) {
      if (!hasCached || isRefresh) {
        setError(
          err?.message ||
            'Unable to load dashboard summary from the SKYBUDGET backend.'
        );
      }
    } finally {
      setLoading(false);
      if (isRefresh) {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadDashboard({ isRefresh: false });
  }, [loadDashboard]);

  const viewModel = useMemo(() => {
    if (!rawData) return null;
    return buildDashboardViewModel(rawData, dateRange);
  }, [rawData, dateRange]);

  return (
    <div className="space-y-6">
      <DashboardHeroSection metrics={viewModel?.metrics || null} />

      <DashboardHeader
        dateRange={dateRange}
        onDateRangeChange={handleDateRangeChange}
        onRefresh={() => loadDashboard({ isRefresh: true })}
        refreshing={refreshing}
        lastUpdated={rawData?.lastFetchedAt || rawData?.generatedAt}
      />

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard data">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 7 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <SkeletonCard className="lg:col-span-2 h-64" />
            <SkeletonCard className="h-64" />
          </div>
          <SkeletonTable rows={4} columns={5} />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load executive dashboard"
          message={error}
          retryLabel="Retry Dashboard"
          onRetry={() => loadDashboard({ isRefresh: true })}
        />
      ) : viewModel ? (
        <>
          <MetricCardsSection metrics={viewModel.metrics} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <FinancialOverviewSection
                metrics={viewModel.metrics}
                chartData={viewModel.financialChartData}
              />
            </div>
            <div>
              <FareIntelligenceSection
                totalPredictions={viewModel.metrics.totalPredictions}
                averagePredictedFare={viewModel.metrics.averagePredictedFare}
                latestPrediction={viewModel.latestPrediction}
                modelHealth={viewModel.modelHealth}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2">
              <UpcomingEventsSection events={viewModel.upcomingEvents} />
            </div>
            <div>
              <TravelTimelineSection upcomingEvents={viewModel.upcomingEvents} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div>
              <RecentActivitiesSection activities={viewModel.activities} />
            </div>
            <div className="lg:col-span-2 space-y-6">
              <QuickActionsSection />
              <DashboardAlertsSection alerts={viewModel.alerts} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
