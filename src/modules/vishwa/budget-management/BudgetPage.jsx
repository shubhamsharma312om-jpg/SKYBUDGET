/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DollarSign, ShieldCheck, TrendingUp, Download } from 'lucide-react';
import { Card, Button, Badge } from '../../../design-system';
import { formatINR } from '../../../shared/utilities/formatters';

export default function BudgetPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#172B45]">Budget Management (Vishwa's Module)</h1>
          <p className="text-sm text-[#718096]">Monitor corporate event travel budgets, allocations, and expenditures in INR.</p>
        </div>
        <Button variant="primary" Icon={Download}>Export CSV Report</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card title="Allocated Q2 Budget">
          <p className="text-3xl font-extrabold text-[#172B45] mt-2">₹14,500,000</p>
          <span className="text-xs text-[#16A36A] font-medium mt-1 inline-flex items-center">Approved by Finance</span>
        </Card>
        <Card title="Utilized Expenditure">
          <p className="text-3xl font-extrabold text-[#2675F5] mt-2">₹9,820,000</p>
          <span className="text-xs text-[#718096] mt-1 inline-block">67.7% of total allocation</span>
        </Card>
        <Card title="Remaining Balance">
          <p className="text-3xl font-extrabold text-[#16A36A] mt-2">₹4,680,000</p>
          <span className="text-xs text-[#16A36A] mt-1 inline-block">Healthy reserve</span>
        </Card>
      </div>
    </div>
  );
}
