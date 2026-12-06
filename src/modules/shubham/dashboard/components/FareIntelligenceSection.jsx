/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Sparkles, Plane, ArrowRight, Activity } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, Badge, Button, EmptyState } from '../../../../design-system';
import { formatINR } from '../../../../shared/utilities/formatters';

export default function FareIntelligenceSection({
  totalPredictions = 0,
  averagePredictedFare = null,
  latestPrediction = null,
  modelHealth = null,
}) {
  const navigate = useNavigate();

  const isHealthy = Boolean(modelHealth?.connected && modelHealth?.model_loaded);
  const statusVariant = isHealthy ? 'success' : 'warning';
  const statusLabel = isHealthy
    ? `Connected${modelHealth?.model_version ? ` · v${modelHealth.model_version}` : ''}`
    : 'Model Unavailable';

  return (
    <Card
      title="Fare Intelligence"
      subtitle="CatBoost airfare prediction summary and engine health"
      action={<Badge variant={statusVariant} dot>{statusLabel}</Badge>}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3.5 sb-card-elevate">
            <span className="text-[11px] font-medium text-[#5B6B82] block">
              Saved Predictions
            </span>
            <span className="text-xl font-bold text-[#142B4A] mt-1 block tabular-nums">
              {totalPredictions}
            </span>
          </div>

          <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3.5 sb-card-elevate">
            <span className="text-[11px] font-medium text-[#5B6B82] block">
              Average Predicted Fare
            </span>
            <span className="text-xl font-bold text-[#142B4A] mt-1 block tabular-nums">
              {averagePredictedFare !== null ? formatINR(averagePredictedFare) : '—'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#DFD8CA] bg-[#FFFFFF] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#5B6B82]">Model Engine</span>
          <span className="text-xs font-semibold text-[#142B4A] inline-flex items-center gap-1.5">
            <Activity
              className={`w-3.5 h-3.5 ${isHealthy ? 'text-[#16A34A]' : 'text-[#D97706]'}`}
              aria-hidden="true"
            />
            <span>{modelHealth?.model_name || 'CatBoost Regressor'}</span>
          </span>
        </div>

        {latestPrediction ? (
          <div className="rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF]/60 p-4 space-y-2.5 sb-card-elevate">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                Latest Predicted Fare Estimate
              </span>
              <Badge variant="info">{latestPrediction.class || 'Economy'}</Badge>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#172033] flex items-center gap-1.5">
                  <Plane className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>
                    {latestPrediction.source_city} → {latestPrediction.destination_city}
                  </span>
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {latestPrediction.airline} · {latestPrediction.flight}
                  {latestPrediction.stops ? ` · ${latestPrediction.stops}` : ''}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xl font-bold text-[#142B4A]">
                  {formatINR(latestPrediction.predicted_price)}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  ML Predicted Estimate (Not Actual Ticket Price)
                </p>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={Sparkles}
            title="No predictions saved yet"
            description="Run an estimate in the AI Fare Estimator to see live CatBoost fare estimates and averages here."
          />
        )}

        <div className="pt-1">
          <Button
            variant="primary"
            size="sm"
            iconRight={ArrowRight}
            fullWidth
            onClick={() => navigate('/fare-estimator')}
          >
            Open AI Fare Estimator
          </Button>
        </div>
      </div>
    </Card>
  );
}
