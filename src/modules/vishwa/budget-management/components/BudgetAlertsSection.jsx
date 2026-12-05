/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BellRing, CheckCircle2, Eye } from 'lucide-react';
import { Card, Notification, Button, EmptyState, Badge } from '../../../../design-system';

export default function BudgetAlertsSection({ alerts = [], totalBudgets = 0, onInspectBudget }) {
  return (
    <Card
      title="Budget Threshold Alerts"
      subtitle="Real-time warnings triggered at 75%, 90%, and overspent levels from TiDB expense totals"
      action={
        alerts.length > 0 ? (
          <Badge variant={alerts.some((a) => a.variant === 'error') ? 'error' : 'warning'} dot>
            {alerts.length} active alert{alerts.length === 1 ? '' : 's'}
          </Badge>
        ) : totalBudgets > 0 ? (
          <Badge variant="success" dot>
            All Within Thresholds
          </Badge>
        ) : null
      }
    >
      {alerts.length > 0 ? (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <Notification
              key={alert.id}
              variant={alert.variant}
              title={alert.title}
              message={alert.message}
              action={
                onInspectBudget ? (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Eye}
                    onClick={() => onInspectBudget(alert.budget)}
                  >
                    Inspect Budget
                  </Button>
                ) : null
              }
            />
          ))}
        </div>
      ) : totalBudgets > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#16A34A]/20 bg-[#F0FDF4] p-4 text-sm text-[#172033]">
          <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#172033]">All active budgets are below 75% utilization</p>
            <p className="text-xs text-[#64748B] mt-0.5">
              Genuine alerts appear here automatically when a budget reaches 75%, 90%, or exceeds its allocated INR amount.
            </p>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={BellRing}
          title="No budget threshold alerts"
          description="Alerts trigger automatically from actual TiDB expense records when any budget reaches 75%, 90%, or overspends."
        />
      )}
    </Card>
  );
}
