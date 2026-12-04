/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  LayoutDashboard, Calendar, Users, Calculator, 
  CalendarDays, DollarSign, BarChart3, FileText, Cpu 
} from 'lucide-react';

export const NAVIGATION_SECTIONS = [
  {
    title: 'OVERVIEW',
    items: [
      { name: 'Dashboard', path: '/', icon: LayoutDashboard, owner: 'Shubham' }
    ]
  },
  {
    title: 'EVENT OPERATIONS',
    items: [
      { name: 'Events', path: '/events', icon: Calendar, owner: 'Pranay' },
      { name: 'Travellers', path: '/travellers', icon: Users, owner: 'Sai' }
    ]
  },
  {
    title: 'AIRFARE INTELLIGENCE',
    items: [
      { name: 'AI Fare Estimator', path: '/fare-estimator', icon: Calculator, owner: 'Shubham' },
      { name: 'Price Calendar', path: '/price-calendar', icon: CalendarDays, owner: 'Shubham' }
    ]
  },
  {
    title: 'FINANCIAL MANAGEMENT',
    items: [
      { name: 'Budget Management', path: '/budget', icon: DollarSign, owner: 'Vishwa' },
      { name: 'Analytics', path: '/analytics', icon: BarChart3, owner: 'Vishwa' },
      { name: 'Reports', path: '/reports', icon: FileText, owner: 'Vishwa' }
    ]
  },
  {
    title: 'SYSTEM',
    items: [
      { name: 'System Analysis', path: '/analysis', icon: Cpu, owner: 'Shubham' }
    ]
  }
];
