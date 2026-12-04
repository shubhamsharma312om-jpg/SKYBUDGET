/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Users, Plus } from 'lucide-react';
import { Card, Button, Badge } from '../../../design-system';
import { getTravellers, saveTraveller } from '../../../services/travellerService';

export default function TravellersPage() {
  const [travellers, setTravellers] = useState(getTravellers());
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [route, setRoute] = useState('DEL → BOM');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveTraveller({ name, email, department, status: 'Assigned', route });
    setTravellers(getTravellers());
    setShowModal(false);
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#172B45]">Traveller Directory (Sai's Module)</h1>
          <p className="text-sm text-[#718096]">Manage corporate travellers, department manifests, and flight assignments.</p>
        </div>
        <Button variant="primary" onClick={() => setShowModal(true)} Icon={Plus}>Add Traveller</Button>
      </div>

      <Card title="Corporate Travellers Directory" subtitle="All registered participants for domestic events">
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6ECF3] text-xs font-semibold text-[#718096] uppercase tracking-wider">
                <th className="py-3 px-4">Traveller Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Assigned Route</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6ECF3] text-sm text-[#172B45]">
              {travellers.map((t) => (
                <tr key={t.id} className="hover:bg-[#F4F7FB]/60 transition-colors">
                  <td className="py-3.5 px-4 font-medium">{t.name}</td>
                  <td className="py-3.5 px-4 text-[#718096]">{t.email}</td>
                  <td className="py-3.5 px-4">{t.department}</td>
                  <td className="py-3.5 px-4 font-mono text-xs">{t.route}</td>
                  <td className="py-3.5 px-4">
                    <Badge variant={t.status === 'Assigned' ? 'info' : t.status === 'Confirmed' ? 'success' : 'warning'}>
                      {t.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-[#172B45]">Add New Traveller</h3>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#172B45] mb-1">Full Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Rahul Sharma" className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B45] mb-1">Corporate Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="rahul@corp.in" className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B45] mb-1">Department</label>
                <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#172B45] mb-1">Route</label>
                <input type="text" value={route} onChange={(e) => setRoute(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB]" />
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button type="submit" variant="primary">Save Traveller</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
