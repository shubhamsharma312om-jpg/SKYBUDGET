/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getStoredData, setStoredData, STORAGE_KEYS } from '../shared/utilities/storage';

const INITIAL_EVENTS = [
  {
    id: 'EVT-101',
    name: 'TechSummit India 2026',
    location: 'Bengaluru (BLR)',
    origin: 'DEL',
    destination: 'BLR',
    date: '2026-06-15',
    travellersCount: 42,
    estimatedBudget: 450000,
    status: 'Upcoming'
  },
  {
    id: 'EVT-102',
    name: 'National FinTech Conclave',
    location: 'Mumbai (BOM)',
    origin: 'DEL',
    destination: 'BOM',
    date: '2026-06-22',
    travellersCount: 28,
    estimatedBudget: 320000,
    status: 'Upcoming'
  },
  {
    id: 'EVT-103',
    name: 'Retail Leadership Summit',
    location: 'Hyderabad (HYD)',
    origin: 'BOM',
    destination: 'HYD',
    date: '2026-07-05',
    travellersCount: 18,
    estimatedBudget: 195000,
    status: 'Planning'
  },
  {
    id: 'EVT-104',
    name: 'AI Innovators Meetup',
    location: 'Kolkata (CCU)',
    origin: 'BLR',
    destination: 'CCU',
    date: '2026-07-18',
    travellersCount: 15,
    estimatedBudget: 180000,
    status: 'Planning'
  },
  {
    id: 'EVT-105',
    name: 'Annual Partners Gala',
    location: 'Chennai (MAA)',
    origin: 'DEL',
    destination: 'MAA',
    date: '2026-05-10',
    travellersCount: 35,
    estimatedBudget: 410000,
    status: 'Completed'
  }
];

export function getEvents() {
  const events = getStoredData(STORAGE_KEYS.EVENTS, null);
  if (!events) {
    setStoredData(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
    return INITIAL_EVENTS;
  }
  return events;
}

export function saveEvent(eventData) {
  const events = getEvents();
  const newEvent = {
    id: `EVT-${Math.floor(100 + Math.random() * 900)}`,
    ...eventData
  };
  const updated = [newEvent, ...events];
  setStoredData(STORAGE_KEYS.EVENTS, updated);
  return newEvent;
}
