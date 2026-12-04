/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Calendar as CalendarIcon, TrendingUp, Plane, Filter } from 'lucide-react';
import { Card, Button, Badge } from '../../../design-system';
import { AIRPORTS } from '../../../shared/constants/airports';
import { formatINR } from '../../../shared/utilities/formatters';

export default function PriceCalendarPage() {
  const [origin, setOrigin] = useState('DEL');
  const [destination, setDestination] = useState('BOM');

  // Generate a mock 30-day price matrix for the selected route
  const daysInMonth = Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    const base = 6200 + (Math.sin(i) * 1500) + (i % 3 === 0 ? 800 : -400);
    return {
      date: `2026-06-${day < 10 ? '0' + day : day}`,
      dayNum: day,
      price: Math.round(base),
      status: base < 6000 ? 'Optimal' : base > 7500 ? 'Peak' : 'Moderate'
    };
  });

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172B45]">Airfare Price Calendar</h1>
          <p className="text-sm text-[#718096]">Monitor day-by-day domestic flight price fluctuations to optimize event travel dates.</p>
        </div>
        <div className="flex items-center space-x-3">
          <select 
            value={origin} 
            onChange={(e) => setOrigin(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]"
          >
            {AIRPORTS.map(a => <option key={a.code} value={a.code}>{a.code}</option>)}
          </select>
          <span className="text-xs text-[#718096]">to</span>
          <select 
            value={destination} 
            onChange={(e) => setDestination(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]"
          >
            {AIRPORTS.map(a => <option key={a.code} value={a.code}>{a.code}</option>)}
          </select>
        </div>
      </div>

      <Card title={`June 2026 Price Matrix: ${origin} → ${destination}`} subtitle="Green = Optimal Booking Days, Yellow = Moderate, Red = Peak Pricing">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 lg:grid-cols-10 gap-3 mt-4">
          {daysInMonth.map((item) => {
            let bgClass = item.status === 'Optimal' ? 'bg-[#16A36A]/10 border-[#16A36A]/30 text-[#16A36A]' : 
                          item.status === 'Peak' ? 'bg-[#E05252]/10 border-[#E05252]/30 text-[#E05252]' : 
                          'bg-[#E9A23B]/10 border-[#E9A23B]/30 text-[#C27803]';
            return (
              <div key={item.date} className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center ${bgClass}`}>
                <span className="text-[10px] font-semibold uppercase">{item.date.slice(5)}</span>
                <span className="text-base font-bold mt-1">{formatINR(item.price)}</span>
                <span className="text-[9px] mt-1 font-medium px-1.5 py-0.5 rounded bg-white/60">{item.status}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
