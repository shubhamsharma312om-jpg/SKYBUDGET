/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Cpu, RefreshCw } from 'lucide-react';
import { Card, Badge, Button } from '../../../design-system';
import { checkCatBoostHealth, fetchModelInfo } from '../../../services/predictionService';

export default function SystemAnalysisPage() {
  const [status, setStatus] = useState('connecting');
  const [health, setHealth] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [error, setError] = useState(null);

  const loadDiagnostics = async (force = false) => {
    setStatus('connecting');
    setError(null);
    const res = await checkCatBoostHealth({ force });
    setHealth(res);
    if (res.connected && res.model_loaded) {
      setStatus('connected');
      try {
        const info = await fetchModelInfo();
        setModelInfo(info);
      } catch (err) {
        setError(err.message);
      }
    } else {
      setStatus('unavailable');
      setModelInfo(null);
      setError(res.error || 'Unable to connect to CatBoost model service.');
    }
  };

  useEffect(() => {
    loadDiagnostics(false);
  }, []);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-[#2675F5]/10 text-[#2675F5] flex items-center justify-center">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172B45]">System & Model Analysis</h1>
            <p className="text-sm text-[#718096]">
              Live connectivity and model metadata from the deployed CatBoost 7000 service.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => loadDiagnostics(true)}
          disabled={status === 'connecting'}
          icon={RefreshCw}
        >
          Refresh Status
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#E05252]/10 border border-[#E05252]/30 text-sm text-[#E05252]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card title="CatBoost API Status" subtitle="Live upstream health check">
          <div className="space-y-3 mt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Connection</span>
              {status === 'connected' && <Badge variant="success">Connected</Badge>}
              {status === 'connecting' && <Badge variant="warning">Connecting</Badge>}
              {status === 'unavailable' && <Badge variant="danger">Unavailable</Badge>}
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Model Loaded</span>
              <span className="font-semibold text-[#172B45]">
                {health ? (health.model_loaded ? 'Yes' : 'No') : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Upstream Status</span>
              <span className="font-semibold text-[#172B45]">
                {health?.upstream?.status || '—'}
              </span>
            </div>
          </div>
        </Card>

        <Card title="CatBoost 7000 Model" subtitle="Deployed airfare estimation engine">
          <div className="space-y-3 mt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Model Version</span>
              <span className="font-semibold text-[#172B45]">
                {modelInfo?.model_version ? `v${modelInfo.model_version}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Iterations / Depth</span>
              <span className="font-semibold text-[#172B45]">
                {modelInfo ? `${modelInfo.iterations} / ${modelInfo.depth}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Test Set R²</span>
              {modelInfo?.evaluation_metrics?.R2 !== undefined ? (
                <Badge variant="info">{modelInfo.evaluation_metrics.R2}</Badge>
              ) : (
                <span className="font-semibold text-[#172B45]">—</span>
              )}
            </div>
          </div>
        </Card>

        <Card title="Domestic Restrictions" subtitle="Aviation scope governance">
          <div className="space-y-3 mt-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Airport Hubs</span>
              <span className="font-semibold text-[#172B45]">6 Domestic Cities</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">Currency Standard</span>
              <Badge variant="success">{modelInfo?.currency || 'INR'} (₹)</Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#718096]">International Flights</span>
              <span className="font-semibold text-[#E05252]">Restricted</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
