/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Sparkles,
  Download,
  Printer,
  Calendar,
  Plane,
  Clock,
  Layers,
  MapPin,
  Info,
} from 'lucide-react';
import { Card, Button, Badge } from '../../../design-system';
import { formatDate } from '../../../shared/utilities/formatters';
import { formatCatBoostLabel } from './fareEstimatorDefaults';
import { downloadFareReportHtml } from './catboostReportExport';

function formatINRPrecise(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function FareResultCard({
  predictionResult,
  submittedSnapshot,
  predictionMeta,
  modelInfo,
  activeModelName,
  onPlanTrip,
}) {
  return (
    <Card title="Prediction Result" subtitle="CatBoost Regressor airfare estimation">
      {predictionResult && submittedSnapshot ? (
        <div className="space-y-4 mt-2">
          {/* Primary Fare Banner */}
          <div className="p-5 bg-[#142B4A] text-[#FFFFFF] rounded-xl text-center space-y-2 shadow-sm">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFFFF]/12 text-[#EFF6FF]">
              <Info className="w-3 h-3" aria-hidden="true" />
              AI Predicted Fare – Not a Live Ticket Price
            </span>

            <div className="pt-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                Estimated Airfare ({predictionResult.currency || 'INR'})
              </span>
              <div className="text-4xl font-extrabold text-[#FFFFFF] mt-1 tabular-nums">
                {formatINRPrecise(predictionResult.predicted_price)}
              </div>
            </div>

            <div className="pt-1 flex items-center justify-center gap-1.5 flex-wrap">
              <Badge variant="info" size="sm">
                {predictionResult.model || activeModelName}
                {predictionResult.model_version ? ` v${predictionResult.model_version}` : ''}
              </Badge>
              {predictionResult.success && (
                <Badge variant="success" size="sm">
                  Verified Inference
                </Badge>
              )}
            </div>
          </div>

          {/* Detailed Prediction Breakdown */}
          <div className="space-y-2 text-xs text-[#172033] bg-[#F6F8FC] p-4 rounded-xl border border-[#E2E8F0]">
            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Selected Route
              </span>
              <span className="font-semibold text-[#172033]">
                {submittedSnapshot.source_city} → {submittedSnapshot.destination_city}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Departure Date
              </span>
              <span className="font-semibold text-[#172033]">
                {predictionMeta?.departureDate
                  ? `${formatDate(predictionMeta.departureDate)} (${submittedSnapshot.days_left}d ahead)`
                  : `${submittedSnapshot.days_left} days ahead`}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Plane className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Selected Airline
              </span>
              <span className="font-semibold text-[#172033]">
                {formatCatBoostLabel(submittedSnapshot.airline)}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B]">Travel Class</span>
              <span className="font-semibold text-[#172033]">{submittedSnapshot.class}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Duration
              </span>
              <span className="font-semibold text-[#172033]">{submittedSnapshot.duration} hrs</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
              <span className="text-[#64748B] inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Stops
              </span>
              <span className="font-semibold text-[#172033]">
                {formatCatBoostLabel(submittedSnapshot.stops)}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1.5">
              <span className="text-[#64748B]">Prediction Timestamp</span>
              <span className="font-medium text-[#64748B]">
                {predictionMeta?.predictedAt || 'Just now'}
              </span>
            </div>
          </div>

          {typeof predictionResult.predicted_price === 'number' &&
            Number.isFinite(predictionResult.predicted_price) &&
            typeof onPlanTrip === 'function' && (
              <div className="pt-1 space-y-1.5 no-print">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={onPlanTrip}
                >
                  ✈️ Plan This Trip
                </Button>
                <p className="text-[11px] text-center text-[#64748B]">
                  Transfers this exact route, flight context, and predicted fare into Event Planner.
                </p>
              </div>
            )}

          <div className="grid grid-cols-2 gap-2 no-print">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Download}
              onClick={() =>
                downloadFareReportHtml({
                  predictionResult,
                  submittedSnapshot,
                  modelInfo,
                })
              }
            >
              Export HTML
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={() => window.print()}
            >
              Save / Print PDF
            </Button>
          </div>
        </div>
      ) : (
        <div className="py-12 flex flex-col items-center justify-center text-center px-4 text-[#64748B]">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-3">
            <Sparkles className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#172033]">Ready for Fare Estimation</p>
          <p className="text-xs text-[#64748B] mt-1 max-w-xs leading-relaxed">
            Select Source City, Destination City, and Departure Date, then click{' '}
            <strong className="text-[#172033]">Predict Fare</strong>.
          </p>
        </div>
      )}
    </Card>
  );
}
