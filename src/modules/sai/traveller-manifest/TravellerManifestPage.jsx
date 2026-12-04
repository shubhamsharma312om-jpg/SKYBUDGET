/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Card } from '../../../design-system';

export default function TravellerManifestPage() {
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3]">
        <h1 className="text-xl font-bold text-[#172B45]">Traveller Manifest (Sai's Module)</h1>
        <p className="text-sm text-[#718096]">Consolidated event-wise passenger manifests.</p>
      </div>
      <Card title="Event Manifest Overview">
        <p className="text-sm text-[#718096]">Assigned to Sai. Manifest tools will load here.</p>
      </Card>
    </div>
  );
}
