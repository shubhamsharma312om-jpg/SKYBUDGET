/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Calculator, Sparkles, AlertCircle, CheckCircle2, 
  Clock, ShieldCheck, Plane, RefreshCw, Info 
} from 'lucide-react';
import { Card, Button, Badge } from '../../../design-system';
import { checkCatBoostHealth, fetchModelInfo, predictAirfare } from '../../../services/predictionService';
import { formatINR } from '../../../shared/utilities/formatters';

const AIRLINES = ['Vistara', 'Air_India', 'Indigo', 'SpiceJet', 'AirAsia', 'GO_FIRST'];
const CITIES = ['Delhi', 'Mumbai', 'Bangalore', 'Kolkata', 'Hyderabad', 'Chennai'];
const TIMES = ['Early_Morning', 'Morning', 'Afternoon', 'Evening', 'Night', 'Late_Night'];
const STOPS_OPTIONS = [
  { label: 'Non-stop (Zero)', value: 'zero' },
  { label: 'One Stop', value: 'one' },
  { label: 'Two or More Stops', value: 'two_or_more' }
];

export default function FareEstimatorPage() {
  const [modelStatus, setModelStatus] = useState('checking'); // 'connected' | 'checking' | 'unavailable'
  const [modelInfo, setModelInfo] = useState(null);
  const [healthError, setHealthError] = useState(null);

  // Form state matching CatBoost model features
  const [airline, setAirline] = useState('Vistara');
  const [flight, setFlight] = useState('UK-955');
  const [sourceCity, setSourceCity] = useState('Delhi');
  const [destinationCity, setDestinationCity] = useState('Mumbai');
  const [departureTime, setDepartureTime] = useState('Morning');
  const [arrivalTime, setArrivalTime] = useState('Night');
  const [stops, setStops] = useState('zero');
  const [classType, setClassType] = useState('Economy');
  const [duration, setDuration] = useState(2.1);
  const [daysLeft, setDaysLeft] = useState(15);

  const [loading, setLoading] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [predictionError, setPredictionError] = useState(null);

  const checkStatus = async () => {
    setModelStatus('checking');
    setHealthError(null);
    try {
      const health = await checkCatBoostHealth();
      if (health.status === 'connected') {
        setModelStatus('connected');
        try {
          const info = await fetchModelInfo();
          setModelInfo(info);
        } catch (e) {
          console.warn('Could not fetch model details:', e);
        }
      } else {
        setModelStatus('unavailable');
        setHealthError('CatBoost upstream service is unreachable or starting up.');
      }
    } catch (e) {
      setModelStatus('unavailable');
      setHealthError('Failed to connect to backend model service.');
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handlePredict = async (e) => {
    e.preventDefault();
    if (sourceCity === destinationCity) {
      setPredictionError('Source city and destination city cannot be identical.');
      return;
    }
    setPredictionError(null);
    setLoading(true);
    setPredictionResult(null);

    try {
      const payload = {
        airline,
        flight,
        source_city: sourceCity,
        departure_time: departureTime,
        stops,
        arrival_time: arrivalTime,
        destination_city: destinationCity,
        class: classType,
        duration: Number(duration),
        days_left: Number(daysLeft)
      };

      const result = await predictAirfare(payload);
      setPredictionResult(result);
    } catch (err) {
      setPredictionError(err.message || 'Failed to generate airfare prediction from CatBoost model.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="bg-white p-6 rounded-xl border border-[#E6ECF3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-[#2675F5]/10 text-[#2675F5] flex items-center justify-center flex-shrink-0">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-xl font-bold text-[#172B45]">AI Fare Estimator (CatBoost)</h1>
              {modelStatus === 'connected' && (
                <Badge variant="success" className="flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> CatBoost Connected
                </Badge>
              )}
              {modelStatus === 'checking' && (
                <Badge variant="warning" className="flex items-center gap-1">
                  <Clock className="w-3 h-3 animate-spin" /> Checking Model
                </Badge>
              )}
              {modelStatus === 'unavailable' && (
                <Badge variant="danger" className="flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Model Unavailable
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#718096] mt-0.5">
              Predict domestic flight fares using our deployed CatBoost machine learning model.
            </p>
          </div>
        </div>

        <Button 
          variant="outline" 
          size="sm" 
          onClick={checkStatus}
          Icon={RefreshCw}
        >
          Recheck Status
        </Button>
      </div>

      {healthError && modelStatus === 'unavailable' && (
        <div className="p-4 bg-[#E05252]/10 border border-[#E05252]/30 text-[#E05252] rounded-xl text-sm flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <div>
              <span className="font-semibold">Model Service Notice:</span> {healthError} Render cold starts may take up to 30 seconds.
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={checkStatus}>Retry Connection</Button>
        </div>
      )}

      {/* Main Grid: Form & Result */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Prediction Input Form */}
        <div className="lg:col-span-2">
          <Card title="Flight Parameters" subtitle="Enter exact flight features for CatBoost regression model">
            <form onSubmit={handlePredict} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Source City</label>
                  <select 
                    value={sourceCity} 
                    onChange={(e) => setSourceCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Destination City</label>
                  <select 
                    value={destinationCity} 
                    onChange={(e) => setDestinationCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Airline</label>
                  <select 
                    value={airline} 
                    onChange={(e) => setAirline(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    {AIRLINES.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Flight Number</label>
                  <input 
                    type="text" 
                    value={flight} 
                    onChange={(e) => setFlight(e.target.value)}
                    required
                    placeholder="e.g. UK-955"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Departure Time</label>
                  <select 
                    value={departureTime} 
                    onChange={(e) => setDepartureTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    {TIMES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Arrival Time</label>
                  <select 
                    value={arrivalTime} 
                    onChange={(e) => setArrivalTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    {TIMES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Stops</label>
                  <select 
                    value={stops} 
                    onChange={(e) => setStops(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    {STOPS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Travel Class</label>
                  <select 
                    value={classType} 
                    onChange={(e) => setClassType(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  >
                    <option value="Economy">Economy</option>
                    <option value="Business">Business</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172B45] mb-1">Duration (Hours)</label>
                  <input 
                    type="number" 
                    step="0.1" 
                    min="0.5" 
                    max="48"
                    value={duration} 
                    onChange={(e) => setDuration(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172B45] mb-1">Days Left Before Departure (1 - 49)</label>
                <input 
                  type="number" 
                  min="1" 
                  max="49"
                  value={daysLeft} 
                  onChange={(e) => setDaysLeft(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E6ECF3] bg-[#F4F7FB] focus:outline-none focus:ring-2 focus:ring-[#2675F5]"
                />
              </div>

              {predictionError && (
                <div className="p-3 bg-[#E05252]/10 border border-[#E05252]/30 text-[#E05252] text-xs rounded-lg flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{predictionError}</span>
                </div>
              )}

              <Button type="submit" variant="primary" disabled={loading} className="w-full py-2.5">
                {loading ? (
                  <span className="flex items-center gap-2">
                    <Clock className="w-4 h-4 animate-spin" /> Querying CatBoost Model...
                  </span>
                ) : (
                  'Predict Flight Fare'
                )}
              </Button>
            </form>
          </Card>
        </div>

        {/* Prediction Results & Model Information Panel */}
        <div className="space-y-6">
          <Card title="Prediction Result" subtitle="Real-time inference from deployed model">
            {predictionResult ? (
              <div className="space-y-4 mt-2">
                <div className="p-5 bg-[#0B1F3A] text-white rounded-xl text-center space-y-1 shadow-md">
                  <span className="text-xs font-semibold uppercase text-[#62B5F9] tracking-wider">Predicted Airfare</span>
                  <div className="text-4xl font-extrabold text-white">
                    {typeof predictionResult.predicted_price === 'number'
                      ? formatINR(predictionResult.predicted_price)
                      : typeof predictionResult.prediction === 'number' 
                      ? formatINR(predictionResult.prediction) 
                      : typeof predictionResult.fare === 'number'
                      ? formatINR(predictionResult.fare)
                      : typeof predictionResult === 'number'
                      ? formatINR(predictionResult)
                      : JSON.stringify(predictionResult)}
                  </div>
                  <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#2675F5] text-white">
                    Model: CatBoost Regressor
                  </span>
                </div>

                <div className="space-y-2 text-xs text-[#172B45] bg-[#F4F7FB] p-4 rounded-xl border border-[#E6ECF3]">
                  <div className="flex justify-between py-1 border-b border-[#E6ECF3]">
                    <span className="text-[#718096]">Sector:</span>
                    <span className="font-semibold">{sourceCity} → {destinationCity}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#E6ECF3]">
                    <span className="text-[#718096]">Airline & Flight:</span>
                    <span className="font-semibold">{airline} ({flight})</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#E6ECF3]">
                    <span className="text-[#718096]">Class & Stops:</span>
                    <span className="font-semibold">{classType} | {stops}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#718096]">Advance Booking:</span>
                    <span className="font-semibold">{daysLeft} days left</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-[#718096]">
                <Sparkles className="w-10 h-10 text-[#62B5F9] mb-3 opacity-60" />
                <p className="text-sm font-medium">No prediction generated yet.</p>
                <p className="text-xs text-[#718096] mt-1">Configure flight parameters and click Predict Flight Fare.</p>
              </div>
            )}
          </Card>

          <Card title="Model Information" subtitle="Upstream CatBoost metadata">
            {modelInfo ? (
              <div className="space-y-2 text-xs text-[#172B45] mt-2">
                <div className="flex justify-between py-1 border-b border-[#E6ECF3]">
                  <span className="text-[#718096]">Model Name:</span>
                  <span className="font-semibold">{modelInfo.model_name || modelInfo.name || 'CatBoost Regressor'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#E6ECF3]">
                  <span className="text-[#718096]">Framework:</span>
                  <span className="font-semibold">CatBoost & FastAPI</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#718096]">Status:</span>
                  <Badge variant="success">Operational</Badge>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#718096] mt-2">
                {modelStatus === 'connected' ? 'Loading model details...' : 'Model info unavailable until upstream connects.'}
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
