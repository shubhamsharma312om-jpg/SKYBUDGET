/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MainLayout from './MainLayout';

// Shubham's Module Exports
import {
  DashboardPage,
  FareEstimatorPage,
  PriceCalendarPage,
  NotificationsPage,
  SettingsPage,
  BookingFlowPage,
  MyBookingsPage,
} from '../modules/shubham';

// Pranay's Module Exports
import { 
  EventsPage, 
  EventWorkspacePage, 
  EventPlanningPage 
} from '../modules/pranay';

// Sai's Module Exports
import { 
  TravellersPage, 
  TravellerManifestPage, 
  TravelAssignmentsPage 
} from '../modules/sai';

// Vishwa's Module Exports
import {
  FinancialManagementPage,
  ExpenditureAnalysisPage,
  ReportsPage,
} from '../modules/vishwa';

// Smart India Explorer Module
import SmartIndiaExplorerPage from '../modules/india-explorer/SmartIndiaExplorerPage';
import CityExplorationPage from '../modules/india-explorer/pages/CityExplorationPage';
import MultiCityJourneyPlannerPage from '../modules/journey-planner/pages/MultiCityJourneyPlannerPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          {/* Overview */}
          <Route path="/" element={<DashboardPage />} />

          {/* Event Operations */}
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/workspace" element={<EventWorkspacePage />} />
          <Route path="/events/planning" element={<EventPlanningPage />} />
          <Route path="/travellers" element={<TravellersPage />} />
          <Route path="/travellers/manifest" element={<TravellerManifestPage />} />
          <Route path="/travellers/assignments" element={<TravelAssignmentsPage />} />
          <Route path="/booking" element={<BookingFlowPage />} />
          <Route path="/my-bookings" element={<MyBookingsPage />} />
          <Route path="/india-explorer" element={<SmartIndiaExplorerPage />} />
          <Route path="/india-explorer/journey-planner" element={<MultiCityJourneyPlannerPage />} />
          <Route path="/india-explorer/:citySlug" element={<CityExplorationPage />} />

          {/* Airfare Intelligence */}
          <Route path="/fare-estimator" element={<FareEstimatorPage />} />
          <Route path="/price-calendar" element={<PriceCalendarPage />} />

          {/* Financial Management */}
          <Route path="/financial-management" element={<FinancialManagementPage />} />
          <Route path="/budget" element={<FinancialManagementPage />} />
          <Route path="/analytics" element={<FinancialManagementPage />} />
          <Route path="/analytics/expenditure" element={<ExpenditureAnalysisPage />} />
          <Route path="/reports" element={<ReportsPage />} />

          {/* System & Notifications */}
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/analysis" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
