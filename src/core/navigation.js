/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  LayoutDashboard,
  Calendar,
  Users,
  Calculator,
  CalendarDays,
  Wallet,
  FileText,
  Bell,
  Settings,
  Compass,
  Ticket,
  Globe,
  Route as RouteIcon,
} from 'lucide-react';

export const NAVIGATION_SECTIONS = [
  {
    title: 'OVERVIEW',
    items: [
      {
        name: 'Dashboard',
        path: '/',
        icon: LayoutDashboard,
        description: 'Executive overview of corporate event travel and domestic airfare estimates.',
        owner: 'Shubham',
      },
    ],
  },
  {
    title: 'TRAVEL OPERATIONS',
    items: [
      {
        name: 'Events',
        path: '/events',
        icon: Calendar,
        description: 'Manage corporate events, domestic hubs, and scheduled travel dates.',
        owner: 'Pranay',
      },
      {
        name: 'Event Planner',
        path: '/events/planning',
        icon: Compass,
        description: 'Plan travel events with optional AI fare prediction context.',
        owner: 'Pranay',
      },
      {
        name: 'Travellers',
        path: '/travellers',
        icon: Users,
        description: 'Coordinate traveller directories, manifests, and flight assignments.',
        owner: 'Sai',
      },
      {
        name: 'My Bookings',
        path: '/my-bookings',
        icon: Ticket,
        description: 'View persisted flight bookings, seat preferences, QR codes, and receipts.',
        owner: 'Shubham',
      },
      {
        name: 'Smart India Explorer',
        path: '/india-explorer',
        icon: Globe,
        description: 'Interactive India aviation map showcasing domestic airport hubs and coordinates.',
        owner: 'Shubham',
      },
      {
        name: 'Multi-City Journey',
        path: '/india-explorer/journey-planner',
        icon: RouteIcon,
        description: 'Plan continuous multi-city flights and local sightseeing itineraries across India.',
        owner: 'Shubham',
      },
    ],
  },
  {
    title: 'FARE INTELLIGENCE',
    items: [
      {
        name: 'AI Fare Estimator',
        path: '/fare-estimator',
        icon: Calculator,
        description: 'Predict domestic Indian airfare using the deployed CatBoost Regressor model.',
        owner: 'Shubham',
      },
      {
        name: 'Fare Calendar',
        path: '/price-calendar',
        icon: CalendarDays,
        description: 'Compare day-by-day domestic flight fare trends across Indian hubs.',
        owner: 'Shubham',
      },
    ],
  },
  {
    title: 'FINANCIAL MANAGEMENT',
    items: [
      {
        name: 'Financial Management',
        path: '/financial-management',
        icon: Wallet,
        description: 'Unified budgets, spending insights, alerts, and financial performance in INR.',
        owner: 'Vishwa',
      },
    ],
  },
  {
    title: 'REPORTING',
    items: [
      {
        name: 'Reports',
        path: '/reports',
        icon: FileText,
        description: 'Generate and export structured expenditure reports.',
        owner: 'Vishwa',
      },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      {
        name: 'Notifications',
        path: '/notifications',
        icon: Bell,
        description: 'Operational event reminders, budget threshold alerts, and expense updates.',
        owner: 'Shubham',
      },
      {
        name: 'Settings',
        path: '/settings',
        icon: Settings,
        description: 'General defaults, travel preferences, notification rules, and system diagnostics.',
        owner: 'Shubham',
      },
    ],
  },
];

export const ROUTE_METADATA = {
  '/': {
    title: 'Dashboard',
    section: 'Overview',
    description: 'Executive overview of corporate event travel and domestic airfare estimates.',
    breadcrumbs: [{ label: 'Overview' }, { label: 'Dashboard', path: '/' }],
  },
  '/events': {
    title: 'Events',
    section: 'Travel Operations',
    description: 'Manage corporate events, domestic hubs, and scheduled travel dates.',
    breadcrumbs: [{ label: 'Travel Operations' }, { label: 'Events', path: '/events' }],
  },
  '/events/workspace': {
    title: 'Event Workspace',
    section: 'Travel Operations',
    description: 'Active event coordination and live travel workspace.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Events', path: '/events' },
      { label: 'Workspace', path: '/events/workspace' },
    ],
  },
  '/events/planning': {
    title: 'Event Planner',
    section: 'Travel Operations',
    description: 'Plan travel events with optional AI fare prediction context.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Events', path: '/events' },
      { label: 'Event Planner', path: '/events/planning' },
    ],
  },
  '/travellers': {
    title: 'Travellers',
    section: 'Travel Operations',
    description: 'Coordinate traveller directories, manifests, and flight assignments.',
    breadcrumbs: [{ label: 'Travel Operations' }, { label: 'Travellers', path: '/travellers' }],
  },
  '/travellers/manifest': {
    title: 'Traveller Manifest',
    section: 'Travel Operations',
    description: 'Consolidated event-wise passenger manifests.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Travellers', path: '/travellers' },
      { label: 'Manifest', path: '/travellers/manifest' },
    ],
  },
  '/travellers/assignments': {
    title: 'Travel Assignments',
    section: 'Travel Operations',
    description: 'Assign flights and itineraries to event attendees.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Travellers', path: '/travellers' },
      { label: 'Assignments', path: '/travellers/assignments' },
    ],
  },
  '/fare-estimator': {
    title: 'AI Fare Estimator',
    section: 'Fare Intelligence',
    description: 'Predict domestic Indian airfare using the deployed CatBoost Regressor model.',
    breadcrumbs: [
      { label: 'Fare Intelligence' },
      { label: 'AI Fare Estimator', path: '/fare-estimator' },
    ],
  },
  '/price-calendar': {
    title: 'Fare Calendar',
    section: 'Fare Intelligence',
    description: 'Compare day-by-day domestic flight fare trends across Indian hubs.',
    breadcrumbs: [
      { label: 'Fare Intelligence' },
      { label: 'Fare Calendar', path: '/price-calendar' },
    ],
  },
  '/financial-management': {
    title: 'Financial Management',
    section: 'Financial Management',
    description: 'Manage budgets, monitor spending insights, and analyze financial performance in INR.',
    breadcrumbs: [{ label: 'Financial Management', path: '/financial-management' }],
  },
  '/budget': {
    title: 'Financial Management',
    section: 'Financial Management',
    description: 'Manage budgets, monitor spending insights, and analyze financial performance in INR.',
    breadcrumbs: [{ label: 'Financial Management', path: '/financial-management' }],
  },
  '/analytics': {
    title: 'Financial Management',
    section: 'Financial Management',
    description: 'Manage budgets, monitor spending insights, and analyze financial performance in INR.',
    breadcrumbs: [{ label: 'Financial Management', path: '/financial-management' }],
  },
  '/analytics/expenditure': {
    title: 'Expenditure Analysis',
    section: 'Financial Management',
    description: 'Detailed audit of travel expenditure by route, airline, and department.',
    breadcrumbs: [
      { label: 'Financial Management', path: '/financial-management' },
      { label: 'Expenditure', path: '/analytics/expenditure' },
    ],
  },
  '/reports': {
    title: 'Reports',
    section: 'Reporting',
    description: 'Generate and export structured expenditure reports.',
    breadcrumbs: [{ label: 'Reporting' }, { label: 'Reports', path: '/reports' }],
  },
  '/notifications': {
    title: 'Notifications Centre',
    section: 'System',
    description: 'Operational event reminders, budget threshold alerts, and expense updates.',
    breadcrumbs: [{ label: 'System' }, { label: 'Notifications', path: '/notifications' }],
  },
  '/booking': {
    title: 'Flight Booking Workflow',
    section: 'Travel Operations',
    description: 'Configure tickets, seat preferences, organizer details, and booking receipts.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Flight Booking', path: '/booking' },
    ],
  },
  '/my-bookings': {
    title: 'My Bookings',
    section: 'Travel Operations',
    description: 'Manage persisted flight bookings, payment verification, and PDF receipts.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'My Bookings', path: '/my-bookings' },
    ],
  },
  '/india-explorer': {
    title: 'Smart India Explorer',
    section: 'Travel Operations',
    description: 'Interactive India map showing SKYBUDGET domestic airport hubs and coordinates.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
    ],
  },
  '/india-explorer/delhi': {
    title: 'Explore Delhi',
    section: 'Travel Operations',
    description: 'Discover heritage monuments, temples, museums, parks, and attractions in Delhi via Google Places.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Delhi', path: '/india-explorer/delhi' },
    ],
  },
  '/india-explorer/mumbai': {
    title: 'Explore Mumbai',
    section: 'Travel Operations',
    description: 'Discover heritage landmarks, temples, museums, coastal parks, and attractions in Mumbai via Google Places.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Mumbai', path: '/india-explorer/mumbai' },
    ],
  },
  '/india-explorer/bangalore': {
    title: 'Explore Bangalore',
    section: 'Travel Operations',
    description: 'Discover palaces, temples, science museums, lakes, gardens, and attractions in Bangalore via Google Places.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Bangalore', path: '/india-explorer/bangalore' },
    ],
  },
  '/india-explorer/kolkata': {
    title: 'Explore Kolkata',
    section: 'Travel Operations',
    description: 'Discover heritage landmarks, temples, museums, parks, and attractions in Kolkata via Google Places.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Kolkata', path: '/india-explorer/kolkata' },
    ],
  },
  '/india-explorer/hyderabad': {
    title: 'Explore Hyderabad',
    section: 'Travel Operations',
    description: 'Discover heritage sites, temples, museums, nature spots, and attractions in Hyderabad via Google Places.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Hyderabad', path: '/india-explorer/hyderabad' },
    ],
  },
  '/india-explorer/chennai': {
    title: 'Explore Chennai',
    section: 'Travel Operations',
    description: 'Discover heritage landmarks, temples, museums, parks, and attractions in Chennai via Google Places.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Chennai', path: '/india-explorer/chennai' },
    ],
  },
  '/india-explorer/journey-planner': {
    title: 'Multi-City Smart Journey Planner',
    section: 'Travel Operations',
    description: 'Plan multi-city family journeys combining CatBoost airfare estimates with local road sightseeing.',
    breadcrumbs: [
      { label: 'Travel Operations' },
      { label: 'Smart India Explorer', path: '/india-explorer' },
      { label: 'Multi-City Journey Planner', path: '/india-explorer/journey-planner' },
    ],
  },
  '/settings': {
    title: 'Settings',
    section: 'System',
    description: 'General defaults, travel preferences, notification rules, and system diagnostics.',
    breadcrumbs: [{ label: 'System' }, { label: 'Settings', path: '/settings' }],
  },
  '/analysis': {
    title: 'Settings',
    section: 'System',
    description: 'General defaults, travel preferences, notification rules, and system diagnostics.',
    breadcrumbs: [{ label: 'System' }, { label: 'Settings', path: '/settings' }],
  },
};

export function getRouteMetadata(pathname) {
  if (ROUTE_METADATA[pathname]) {
    return ROUTE_METADATA[pathname];
  }
  const matchedPrefix = Object.keys(ROUTE_METADATA)
    .filter((key) => key !== '/' && pathname.startsWith(key))
    .sort((a, b) => b.length - a.length)[0];
  return matchedPrefix ? ROUTE_METADATA[matchedPrefix] : ROUTE_METADATA['/'];
}
