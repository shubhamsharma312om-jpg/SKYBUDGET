/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Compass,
  Ticket,
  UserPlus,
  Calculator,
  Wallet,
  FileBarChart2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '../../../../design-system';

const QUICK_ACTIONS = [
  { label: 'Estimate Airfare', path: '/fare-estimator', icon: Calculator, variant: 'primary' },
  { label: 'Plan Event', path: '/events/planning', icon: Compass, variant: 'secondary' },
  { label: 'Book Flight', path: '/booking', icon: Ticket, variant: 'outline' },
  { label: 'Add Passenger', path: '/travellers', icon: UserPlus, variant: 'outline' },
  { label: 'Financial Management', path: '/financial-management', icon: Wallet, variant: 'outline' },
  { label: 'View Reports', path: '/reports', icon: FileBarChart2, variant: 'outline' },
];

export default function QuickActionsSection() {
  const navigate = useNavigate();

  return (
    <Card title="Quick Actions" subtitle="Direct shortcuts across SKYBUDGET modules">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {QUICK_ACTIONS.map((action) => (
          <Button
            key={action.path}
            variant={action.variant}
            size="md"
            icon={action.icon}
            fullWidth
            className="justify-start"
            onClick={() => navigate(action.path)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
