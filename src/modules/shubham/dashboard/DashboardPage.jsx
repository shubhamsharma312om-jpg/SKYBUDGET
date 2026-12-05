/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { SkeletonCard, SkeletonTable, ErrorState } from '../../../design-system';
import {
  fetchDashboardData,
  buildDashboardViewModel,
} from '../../../services/dashboardService';
import { getCachedSettings } from '../../../services/settingsService';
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
  const [dateRange, setDateRange] = useState(
    () => getCachedSettings().general.defaultDashboardDateRange || 'all'
  );
  const [rawData, setRawData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await fetchDashboardData({ forceHealthCheck: isRefresh });
      setRawData(data);
    } catch (err) {
      setError(
        err?.message ||
          'Unable to load dashboard summary from the SKYBUDGET backend.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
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
      <DashboardHeader
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onRefresh={() => loadDashboard({ isRefresh: true })}
        refreshing={refreshing}
        lastUpdated={rawData?.generatedAt}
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
