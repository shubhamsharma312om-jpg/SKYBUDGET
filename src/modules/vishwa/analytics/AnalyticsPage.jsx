/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Card } from '../../../design-system';

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <h1 className="text-xl font-bold text-[#172B45]">Financial Analytics (Vishwa's Module)</h1>
        <p className="text-sm text-[#718096]">Deep dive into airfare cost drivers and spending efficiency.</p>
      </div>
      <Card title="Financial Analytics & Cost Drivers">
        <p className="text-sm text-[#718096]">Assigned to Vishwa. Analytics tools will load here.</p>
      </Card>
    </div>
  );
}
