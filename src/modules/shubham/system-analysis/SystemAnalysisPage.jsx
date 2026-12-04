/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldCheck, Cpu, Server, Activity, Database } from 'lucide-react';
import { Card, Badge } from '../../../design-system';

export default function SystemAnalysisPage() {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-[#2675F5]/10 text-[#2675F5] flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172B45]">System & Model Analysis</h1>
            <p className="text-sm text-[#718096]">Monitor predictive machine learning accuracy, backend FastAPI services, and data integrity.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card title="FastAPI Backend Status" subtitle="Python core engine">
          <div className="space-y-3 mt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Service Health</span>
              <Badge variant="success">Operational</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">API Latency</span>
              <span className="font-semibold text-[#172B45]">34ms</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Active Endpoints</span>
              <span className="font-semibold text-[#172B45]">12</span>
            </div>
          </div>
        </Card>

        <Card title="CatBoost & H2O Models" subtitle="Airfare estimation engine">
          <div className="space-y-3 mt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Model Version</span>
              <span className="font-semibold text-[#172B45]">v2.1-domestic</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Prediction Accuracy</span>
              <Badge variant="info">94.8%</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Training Dataset</span>
              <span className="font-semibold text-[#172B45]">DGCA 2024-2026</span>
            </div>
          </div>
        </Card>

        <Card title="Domestic Restrictions" subtitle="Aviation scope governance">
          <div className="space-y-3 mt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Airports Hubs</span>
              <span className="font-semibold text-[#172B45]">6 Major Cities</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Currency Standard</span>
              <Badge variant="success">INR (₹)</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">International Flights</span>
              <span className="font-semibold text-[#E05252]">Restricted</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
