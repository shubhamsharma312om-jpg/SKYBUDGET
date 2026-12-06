/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopNav from './TopNav';
import { getRouteMetadata } from './navigation';
import { checkCatBoostHealth } from '../services/predictionService';
import { fetchSettings } from '../services/settingsService';
import { Badge } from '../design-system';

export default function MainLayout() {
  const location = useLocation();
  const routeMeta = getRouteMetadata(location.pathname);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modelStatus, setModelStatus] = useState({
    status: 'connecting',
    label: 'Connecting to CatBoost...',
  });

  const refreshModelStatus = useCallback(async (force = false) => {
    setModelStatus({
      status: 'connecting',
      label: 'Checking CatBoost connection...',
    });

    const health = await checkCatBoostHealth({ force });
    if (health.connected && health.model_loaded) {
      const versionSuffix = health.model_version ? ` v${health.model_version}` : '';
      setModelStatus({
        status: 'connected',
        label: `${health.model_name || 'CatBoost Regressor'}${versionSuffix}`,
      });
    } else {
      setModelStatus({
        status: 'unavailable',
        label: 'CatBoost Model Unavailable',
      });
    }
  }, []);

  useEffect(() => {
    refreshModelStatus(false);
    fetchSettings().catch(() => undefined);
  }, [refreshModelStatus]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen sb-app-backdrop text-[#142B4A] flex overflow-x-hidden">
      {/* Collapsible Desktop Sidebar (supports hover-to-expand overlay without shifting content) + Mobile Drawer */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-200 print-full-width ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[250px]'
        }`}
      >
        <TopNav
          routeMeta={routeMeta}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          modelStatus={modelStatus}
          onRecheckModel={() => refreshModelStatus(true)}
        />

        {/* Page Content Area */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Standard Shell Page Context Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#DFD8CA] no-print">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#142B4A] tracking-tight">
                {routeMeta.title}
              </h2>
              {routeMeta.description && (
                <p className="text-xs text-[#5B6B82] mt-0.5">{routeMeta.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="info" size="sm">
                Domestic India · INR
              </Badge>
              <Badge
                size="sm"
                dot
                variant={
                  modelStatus.status === 'connected'
                    ? 'success'
                    : modelStatus.status === 'connecting'
                    ? 'warning'
                    : 'error'
                }
              >
                {modelStatus.label}
              </Badge>
            </div>
          </div>

          <Outlet />
        </main>

        {/* Minimal Application Footer */}
        <footer className="border-t border-[#DFD8CA] bg-[#FCFBF8]/90 px-4 sm:px-6 lg:px-8 py-4 no-print">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#5B6B82]">
            <span className="font-semibold text-[#142B4A] tracking-wide">SKYBUDGET</span>
            <span>Intelligent Airfare &amp; Travel Management</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
