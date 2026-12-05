/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { Card, Button, Badge, DataTable, EmptyState } from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../fare-estimator/fareEstimatorDefaults';

function formatINRPrecise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function SavedPredictionsSection({
  savedPredictions = [],
  onRemoveSaved,
  onClearAllSaved,
}) {
  const columns = [
    {
      key: 'route',
      header: 'Route',
      render: (row) => (
        <span className="font-semibold text-[#172033] whitespace-nowrap">
          {row.source_city} → {row.destination_city}
        </span>
      ),
    },
    {
      key: 'departureDate',
      header: 'Departure Date',
      render: (row) => (
        <span className="text-xs font-medium text-[#172033] whitespace-nowrap">
          {formatDate(row.departureDate)} ({row.days_left}d ahead)
        </span>
      ),
    },
    {
      key: 'airline',
      header: 'Airline / Class',
      render: (row) => (
        <span className="text-xs text-[#64748B] whitespace-nowrap">
          {formatCatBoostLabel(row.airline)} · {row.class}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'Duration & Stops',
      render: (row) => (
        <span className="text-xs text-[#64748B] whitespace-nowrap">
          {row.duration} hrs · {formatCatBoostLabel(row.stops)}
        </span>
      ),
    },
    {
      key: 'predictedPrice',
      header: 'AI Predicted Fare',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Badge variant="info" size="sm">
            {formatINRPrecise(row.predictedPrice)}
          </Badge>
        </div>
      ),
    },
    {
      key: 'savedAt',
      header: 'Saved On',
      render: (row) => (
        <span className="text-xs text-[#64748B] whitespace-nowrap">
          {row.savedAt ? formatDate(row.savedAt) : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={Trash2}
          aria-label={`Remove saved estimate for ${row.source_city} to ${row.destination_city}`}
          onClick={() => onRemoveSaved(row.id)}
        />
      ),
    },
  ];

  return (
    <Card
      title="Saved Predictions"
      subtitle="Stored locally in browser storage · AI Predicted Fare – Not a Live Ticket Price"
      action={
        savedPredictions.length > 0 ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClearAllSaved}>
            Clear Saved
          </Button>
        ) : null
      }
    >
      <DataTable
        columns={columns}
        data={savedPredictions}
        keyField="id"
        emptyState={
          <EmptyState
            icon={Bookmark}
            title="No saved predictions yet"
            description="Predict any eligible date on the calendar and click Save Prediction to keep estimates for planning."
          />
        }
      />
    </Card>
  );
}
