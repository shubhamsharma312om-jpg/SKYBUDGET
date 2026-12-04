/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Card, Button } from '../../../design-system';
import { Download } from 'lucide-react';

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#172B45]">Reports & Exports (Vishwa's Module)</h1>
          <p className="text-sm text-[#718096]">Generate PDF and CSV financial expenditure reports.</p>
        </div>
        <Button variant="primary" Icon={Download}>Download PDF Report</Button>
      </div>
      <Card title="Available Financial Reports">
        <p className="text-sm text-[#718096]">Assigned to Vishwa. Reporting tools will load here.</p>
      </Card>
    </div>
  );
}
