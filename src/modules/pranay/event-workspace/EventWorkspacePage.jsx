/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Card } from '../../../design-system';

export default function EventWorkspacePage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <h1 className="text-xl font-bold text-[#172B45]">Event Workspace (Pranay's Module)</h1>
        <p className="text-sm text-[#718096]">Workspace for active event coordination and live travel updates.</p>
      </div>
      <Card title="Active Event Workspace">
        <p className="text-sm text-[#718096]">Assigned to Pranay. Workspace tools will load here.</p>
      </Card>
    </div>
  );
}
