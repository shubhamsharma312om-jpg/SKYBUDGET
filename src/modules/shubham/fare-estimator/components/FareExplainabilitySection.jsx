/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { HelpCircle, Cpu, Info } from 'lucide-react';
import CollapsibleIntelligenceSection from './CollapsibleIntelligenceSection';
import { formatINRCurrency } from '../fareIntelligenceEngine';

export default function FareExplainabilitySection({
  isOpen,
  onToggle,
  explainabilityData,
}) {
  if (!explainabilityData) return null;

  const {
    predictedFare,
    modelName,
    modelVersion,
    hasGenuineFeatureImportance,
    genuineFeatureImportances,
    featureParameterTable = [],
    empiricalObservations = [],
    explainabilityDisclaimer,
  } = explainabilityData;

  return (
    <CollapsibleIntelligenceSection
      id="section-why-this-fare"
      sectionNumber="06"
      title="Why This Fare?"
      subtitle={`10-feature input specification and empirical sensitivity for ${modelName} v${modelVersion} prediction (${formatINRCurrency(
        predictedFare
      )})`}
      icon={HelpCircle}
      isOpen={isOpen}
      onToggle={onToggle}
      statusText="10 Model Parameters Verified"
      statusTone="info"
    >
      {/* Top Summary Banner */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#172033]">
            <Cpu className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>
              {modelName} (v{modelVersion}) — 10-Feature Input Vector
            </span>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Every prediction sends an exact 10-feature JSON payload (8 categorical features and 2 numerical features) through FastAPI to the trained CatBoost Regressor on Render.
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <span className="text-[11px] text-[#64748B] block">Primary Predicted Airfare</span>
          <span className="text-lg font-extrabold text-[#2563EB] tabular-nums">
            {formatINRCurrency(predictedFare)}
          </span>
        </div>
      </div>

      {/* Genuine Feature Importance (if returned by upstream /model-info) */}
      {hasGenuineFeatureImportance && genuineFeatureImportances && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-[#172033]">
            CatBoost Model Feature Importance (Reported by Upstream Model API)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {Object.entries(genuineFeatureImportances).map(([featKey, weight]) => (
              <div
                key={featKey}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
              >
                <span className="font-mono text-[#64748B] block">{featKey}</span>
                <span className="font-bold text-[#172033] tabular-nums mt-0.5 block">
                  {String(weight)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 10-Feature Input Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
              <th className="py-2.5 px-3.5 font-semibold">Parameter</th>
              <th className="py-2.5 px-3.5 font-semibold">Model Feature Key</th>
              <th className="py-2.5 px-3.5 font-semibold">Supplied Value</th>
              <th className="py-2.5 px-3.5 font-semibold">Encoding Type</th>
              <th className="py-2.5 px-3.5 font-semibold">Role in CatBoost Inference Pipeline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
            {featureParameterTable.map((row) => (
              <tr key={row.featureKey} className="hover:bg-[#F8FAFC]">
                <td className="py-2.5 px-3.5 font-semibold text-[#172033]">{row.label}</td>
                <td className="py-2.5 px-3.5 font-mono text-[#2563EB]">{row.featureKey}</td>
                <td className="py-2.5 px-3.5 font-semibold text-[#172033] tabular-nums">
                  {row.displayValue}
                </td>
                <td className="py-2.5 px-3.5 text-[#64748B]">{row.featureType}</td>
                <td className="py-2.5 px-3.5 text-[#64748B] leading-relaxed">
                  {row.pipelineRole}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Empirical Parameter Sensitivity Observed From Live Comparison Queries */}
      {empiricalObservations.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-[#172033]">
            Observed Parameter Sensitivity (Measured from Live CatBoost Comparisons Above)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {empiricalObservations.map((item) => (
              <div
                key={item.dimension}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1 text-xs"
              >
                <span className="font-semibold text-[#142B4A] block">{item.dimension}</span>
                <p className="text-[#64748B] leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transparency Note */}
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex items-start gap-2.5 text-xs text-[#64748B]">
        <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">{explainabilityDisclaimer}</p>
      </div>
    </CollapsibleIntelligenceSection>
  );
}
