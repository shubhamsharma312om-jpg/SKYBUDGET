/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BellRing } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Notification, Button, EmptyState } from '../../../../design-system';

export default function DashboardAlertsSection({ alerts = [] }) {
  const navigate = useNavigate();

  const resolveAction = (alertId) => {
    if (alertId === 'catboost-unavailable') {
      return (
        <Button variant="outline" size="sm" onClick={() => navigate('/fare-estimator')}>
          Check Estimator
        </Button>
      );
    }
    if (alertId === 'budget-overspend' || alertId === 'budget-threshold') {
      return (
        <Button variant="outline" size="sm" onClick={() => navigate('/budget')}>
          Review Budgets
        </Button>
      );
    }
    if (alertId === 'upcoming-events-soon') {
      return (
        <Button variant="outline" size="sm" onClick={() => navigate('/events')}>
          View Events
        </Button>
      );
    }
    return null;
  };

  return (
    <Card
      title="Notifications & Alerts"
      subtitle="System health and rule-based operational notices"
    >
      {alerts.length > 0 ? (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <Notification
              key={alert.id}
              variant={alert.variant || 'info'}
              title={alert.title}
              message={alert.message}
              action={resolveAction(alert.id)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={BellRing}
          title="No active alerts"
          description="Operational warnings, budget thresholds, and system connectivity alerts will appear here when triggered."
        />
      )}
    </Card>
  );
}
