/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Card } from '../../../design-system';

export default function ExpenditureAnalysisPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <h1 className="text-xl font-bold text-[#172B45]">Expenditure Analysis (Vishwa's Module)</h1>
        <p className="text-sm text-[#718096]">Detailed audit of travel expenditure by route, airline, and department.</p>
      </div>
      <Card title="Expenditure Breakdown">
        <p className="text-sm text-[#718096]">Assigned to Vishwa. Expenditure analysis tools will load here.</p>
      </Card>
    </div>
  );
}
