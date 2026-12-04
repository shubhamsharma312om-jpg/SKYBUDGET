/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Card } from '../../../design-system';

export default function TravelAssignmentsPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <h1 className="text-xl font-bold text-[#172B45]">Travel Assignments (Sai's Module)</h1>
        <p className="text-sm text-[#718096]">Assign flights and accommodation to event attendees.</p>
      </div>
      <Card title="Flight & Travel Assignments">
        <p className="text-sm text-[#718096]">Assigned to Sai. Assignment tools will load here.</p>
      </Card>
    </div>
  );
}
