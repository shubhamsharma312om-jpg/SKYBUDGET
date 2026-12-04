/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Calendar, Users, Plane, TrendingUp, DollarSign, Plus, 
  ArrowUpRight, Clock, ShieldCheck, MapPin, CheckCircle2, AlertCircle 
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, PieChart, Pie, Cell 
} from 'recharts';
import { Card, Button, Badge } from '../../../design-system';
import { getEvents } from '../../../services/eventService';
import { getTravellers } from '../../../services/travellerService';
import { formatINR, formatDate } from '../../../shared/utilities/formatters';
import { useNavigate } from 'react-router-dom';

const monthlySpendData = [
  { month: 'Jan', expenditure: 420000 },
  { month: 'Feb', expenditure: 380000 },
  { month: 'Mar', expenditure: 510000 },
  { month: 'Apr', expenditure: 690000 },
  { month: 'May', expenditure: 850000 },
  { month: 'Jun', expenditure: 1250000 },
  { month: 'Jul', expenditure: 980000 },
];

const routeData = [
  { route: 'DEL → BOM', amount: 450000 },
  { route: 'DEL → BLR', amount: 390000 },
  { route: 'BOM → HYD', amount: 280000 },
  { route: 'BLR → CCU', amount: 210000 },
];

const travellerStatusData = [
  { name: 'Assigned', value: 64, color: '#2675F5' },
  { name: 'Confirmed', value: 45, color: '#16A36A' },
  { name: 'Pending', value: 21, color: '#E9A23B' },
];

const recentActivities = [
  { id: 1, type: 'event', title: 'New event created: TechSummit India 2026', time: '10 mins ago', user: 'Shubham' },
  { id: 2, type: 'fare', title: 'AI Fare prediction generated for DEL → BLR (₹7,850)', time: '45 mins ago', user: 'System' },
  { id: 3, type: 'traveller', title: '12 travellers assigned to National FinTech Conclave', time: '2 hours ago', user: 'Sai' },
  { id: 4, type: 'budget', title: 'Q2 Travel Budget updated to ₹14.5L', time: '5 hours ago', user: 'Vishwa' },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const events = getEvents();
  const travellers = getTravellers();

  const totalEvents = events.length;
  const upcomingEvents = events.filter(e => e.status === 'Upcoming' || e.status === 'Planning').length;
  const totalTravellers = travellers.length * 18; // aggregated metric scale
  const totalExpenditure = events.reduce((acc, curr) => acc + (curr.estimatedBudget || 0), 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <div>
          <h1 className="text-2xl font-bold text-[#172B45]">Dashboard Overview</h1>
          <p className="text-sm text-[#718096] mt-1">
            Welcome back, Shubham. Today is {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={() => navigate('/fare-estimator')}
            Icon={Plane}
          >
            Estimate Fare
          </Button>
          <Button 
            variant="primary" 
            onClick={() => navigate('/events')}
            Icon={Plus}
          >
            Create Event
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#718096] uppercase tracking-wider">Total Events</p>
            <h3 className="text-2xl font-bold text-[#172B45] mt-1">{totalEvents}</h3>
            <span className="inline-flex items-center text-xs text-[#16A36A] font-medium mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> +12% this quarter
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#2675F5]/10 text-[#2675F5] flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
        </Card>

        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#718096] uppercase tracking-wider">Active & Upcoming</p>
            <h3 className="text-2xl font-bold text-[#172B45] mt-1">{upcomingEvents}</h3>
            <span className="inline-flex items-center text-xs text-[#2675F5] font-medium mt-1">
              <Clock className="w-3.5 h-3.5 mr-0.5" /> Scheduled for travel
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#62B5F9]/15 text-[#2675F5] flex items-center justify-center">
            <Plane className="w-6 h-6" />
          </div>
        </Card>

        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#718096] uppercase tracking-wider">Total Travellers</p>
            <h3 className="text-2xl font-bold text-[#172B45] mt-1">{totalTravellers}</h3>
            <span className="inline-flex items-center text-xs text-[#16A36A] font-medium mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> 100% domestic manifest
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#16A36A]/10 text-[#16A36A] flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </Card>

        <Card className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#718096] uppercase tracking-wider">Estimated Expenditure</p>
            <h3 className="text-2xl font-bold text-[#172B45] mt-1">{formatINR(totalExpenditure)}</h3>
            <span className="inline-flex items-center text-xs text-[#16A36A] font-medium mt-1">
              <ShieldCheck className="w-3.5 h-3.5 mr-0.5" /> Within Q2 budget limit
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#E9A23B]/15 text-[#C27803] flex items-center justify-center">
            <DollarSign className="w-6 h-6" />
          </div>
        </Card>
      </div>

      {/* Financial & Travel Overview Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Monthly Estimated Expenditure" subtitle="Forecasted domestic airfare & event costs (INR)" className="lg:col-span-2">
          <div className="h-72 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySpendData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2675F5" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#2675F5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECF3" />
                <XAxis dataKey="month" stroke="#718096" fontSize={12} />
                <YAxis stroke="#718096" fontSize={12} tickFormatter={(v) => `₹${v/1000}k`} />
                <Tooltip formatter={(value) => [formatINR(value), 'Estimated Spend']} />
                <Area type="monotone" dataKey="expenditure" stroke="#2675F5" strokeWidth={2} fillOpacity={1} fill="url(#colorSpend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Traveller Status Distribution" subtitle="Manifest breakdown">
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={travellerStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {travellerStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Route Expenditure & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Top Domestic Routes by Cost" subtitle="High volume corporate sectors" className="lg:col-span-2">
          <div className="h-64 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeData} layout="vertical" margin={{ top: 10, right: 30, left: 40, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6ECF3" />
                <XAxis type="number" stroke="#718096" fontSize={12} tickFormatter={(v) => `₹${v/1000}k`} />
                <YAxis type="category" dataKey="route" stroke="#718096" fontSize={12} />
                <Tooltip formatter={(value) => [formatINR(value), 'Total Budget']} />
                <Bar dataKey="amount" fill="#2675F5" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Recent Activity" subtitle="Platform audit trail">
          <div className="space-y-4 mt-2">
            {recentActivities.map(activity => (
              <div key={activity.id} className="flex items-start space-x-3 pb-3 border-b border-[#E6ECF3] last:border-0 last:pb-0">
                <div className="w-8 h-8 rounded-full bg-[#F4F7FB] border border-[#E6ECF3] flex items-center justify-center text-[#2675F5] flex-shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#172B45] leading-snug">{activity.title}</p>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[10px] text-[#718096]">{activity.user}</span>
                    <span className="text-[10px] text-[#718096]">{activity.time}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Events Table */}
      <Card title="Recent Corporate Events" subtitle="Managed event operations and airfare allocations" action={
        <Button variant="outline" size="sm" onClick={() => navigate('/events')}>View All Events</Button>
      }>
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6ECF3] text-xs font-semibold text-[#718096] uppercase tracking-wider">
                <th className="py-3 px-4">Event Name</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Travellers</th>
                <th className="py-3 px-4">Estimated Budget</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECF3] text-sm text-[#172B45]">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                  <td className="py-3.5 px-4 font-medium">
                    <div className="flex items-center space-x-2">
                      <span className="w-2 h-2 rounded-full bg-[#2675F5]"></span>
                      <span>{event.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#718096]">
                    <div className="flex items-center space-x-1">
                      <MapPin className="w-3.5 h-3.5 text-[#718096]" />
                      <span>{event.location}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#718096]">{formatDate(event.date)}</td>
                  <td className="py-3.5 px-4 font-medium">{event.travellersCount}</td>
                  <td className="py-3.5 px-4 font-semibold text-[#172B45]">{formatINR(event.estimatedBudget)}</td>
                  <td className="py-3.5 px-4">
                    <Badge variant={event.status === 'Upcoming' ? 'info' : event.status === 'Planning' ? 'warning' : 'success'}>
                      {event.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
