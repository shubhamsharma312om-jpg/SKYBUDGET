/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Calendar, Plus, MapPin, Users, DollarSign } from 'lucide-react';
import { Card, Button, Badge } from '../../../design-system';
import { getEvents, saveEvent } from '../../../services/eventService';
import { formatINR, formatDate } from '../../../shared/utilities/formatters';
import { AIRPORTS } from '../../../shared/constants/airports';

export default function EventsPage() {
  const [events, setEvents] = useState(getEvents());
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('DEL');
  const [destination, setDestination] = useState('BOM');
  const [date, setDate] = useState('2026-07-10');
  const [travellersCount, setTravellersCount] = useState(25);
  const [estimatedBudget, setEstimatedBudget] = useState(300000);

  const handleCreateEvent = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newEvent = saveEvent({
      name,
      location: `${destination} Hub`,
      origin,
      destination,
      date,
      travellersCount: Number(travellersCount),
      estimatedBudget: Number(estimatedBudget),
      status: 'Upcoming'
    });
    setEvents(getEvents());
    setShowModal(false);
    setName('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#172B45]">Events Directory (Pranay's Module)</h1>
          <p className="text-sm text-[#718096]">Manage corporate event itineraries and domestic travel hubs.</p>
        </div>
        <Button variant="primary" onClick={() => setShowModal(true)} Icon={Plus}>Create Event</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {events.map((event) => (
          <Card key={event.id} title={event.name} subtitle={event.location} action={
            <Badge variant={event.status === 'Upcoming' ? 'info' : 'success'}>{event.status}</Badge>
          }>
            <div className="space-y-3 mt-4 text-sm">
              <div className="flex items-center justify-between text-[#718096]">
                <span>Travel Date:</span>
                <span className="font-medium text-[#172B45]">{formatDate(event.date)}</span>
              </div>
              <div className="flex items-center justify-between text-[#718096]">
                <span>Sector:</span>
                <span className="font-medium text-[#172B45]">{event.origin} → {event.destination}</span>
              </div>
              <div className="flex items-center justify-between text-[#718096]">
                <span>Travellers:</span>
                <span className="font-medium text-[#172B45]">{event.travellersCount} pax</span>
              </div>
              <div className="flex items-center justify-between text-[#718096] pt-2 border-t border-[#E6ECF3]">
                <span>Estimated Budget:</span>
                <span className="font-bold text-[#172B45]">{formatINR(event.estimatedBudget)}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-[#172B45]">Create New Corporate Event</h3>
            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#172B45] mb-1">Event Name</label>
                <input 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Annual Tech Summit"
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#172B45] mb-1">Origin</label>
                  <select value={origin} onChange={(e) => setOrigin(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]">
                    {AIRPORTS.map(a => <option key={a.code} value={a.code}>{a.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B45] mb-1">Destination</label>
                  <select value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]">
                    {AIRPORTS.map(a => <option key={a.code} value={a.code}>{a.code}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B45] mb-1">Event Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#172B45] mb-1">Travellers Count</label>
                  <input type="number" value={travellersCount} onChange={(e) => setTravellersCount(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#172B45] mb-1">Est. Budget (INR)</label>
                  <input type="number" value={estimatedBudget} onChange={(e) => setEstimatedBudget(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
                </div>
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button type="submit" variant="primary">Save Event</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
