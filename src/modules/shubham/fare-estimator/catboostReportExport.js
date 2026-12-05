/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const CATBOOST_PROJECT_LINKS = [
  {
    label: 'Main Render API',
    url: 'https://air-fare-predictor-catboost-7000.onrender.com',
  },
  {
    label: 'Swagger Documentation',
    url: 'https://air-fare-predictor-catboost-7000.onrender.com/docs',
  },
  {
    label: 'API Health',
    url: 'https://air-fare-predictor-catboost-7000.onrender.com/health',
  },
  {
    label: 'Model Information',
    url: 'https://air-fare-predictor-catboost-7000.onrender.com/model-info',
  },
  {
    label: 'GitHub Source Code',
    url: 'https://github.com/shubhamsharma312om-jpg/AIR-FARE-PREDICTOR-CATBOOST-7000',
  },
  {
    label: 'Saved Model Directory',
    url: 'https://github.com/shubhamsharma312om-jpg/AIR-FARE-PREDICTOR-CATBOOST-7000/tree/main/models',
  },
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatINR(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'N/A';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function buildFareReportHtml({ predictionResult, submittedSnapshot, modelInfo }) {
  const generatedAt = new Date().toLocaleString('en-IN');
  const linksHtml = CATBOOST_PROJECT_LINKS.map(
    (link) =>
      `<li><strong>${escapeHtml(link.label)}:</strong> <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.url)}</a></li>`
  ).join('\n      ');

  const predictionSection =
    predictionResult && submittedSnapshot
      ? `
    <div class="card highlight">
      <div class="label">Predicted Airfare (${escapeHtml(predictionResult.currency || 'INR')})</div>
      <div class="price">${escapeHtml(formatINR(predictionResult.predicted_price))}</div>
      <div class="meta">${escapeHtml(predictionResult.model || modelInfo?.model_name || 'CatBoost Regressor')}${predictionResult.model_version ? ` v${escapeHtml(predictionResult.model_version)}` : ''}</div>
    </div>
    <div class="card">
      <h2>Flight Prediction Summary</h2>
      <table>
        <tr><th>Route</th><td>${escapeHtml(submittedSnapshot.source_city)} &rarr; ${escapeHtml(submittedSnapshot.destination_city)}</td></tr>
        <tr><th>Airline &amp; Flight</th><td>${escapeHtml(submittedSnapshot.airline)} (${escapeHtml(submittedSnapshot.flight)})</td></tr>
        <tr><th>Departure / Arrival</th><td>${escapeHtml(submittedSnapshot.departure_time)} &rarr; ${escapeHtml(submittedSnapshot.arrival_time)}</td></tr>
        <tr><th>Class &amp; Stops</th><td>${escapeHtml(submittedSnapshot.class)} / ${escapeHtml(submittedSnapshot.stops)}</td></tr>
        <tr><th>Duration</th><td>${escapeHtml(submittedSnapshot.duration)} hours</td></tr>
        <tr><th>Days Remaining</th><td>${escapeHtml(submittedSnapshot.days_left)} days</td></tr>
        <tr><th>Currency</th><td>${escapeHtml(predictionResult.currency || 'INR')}</td></tr>
      </table>
    </div>`
      : '';

  const modelSection = modelInfo
    ? `
    <div class="card">
      <h2>Live CatBoost Model Metadata</h2>
      <table>
        <tr><th>Model Name</th><td>${escapeHtml(modelInfo.model_name)}</td></tr>
        <tr><th>Model Version</th><td>v${escapeHtml(modelInfo.model_version)}</td></tr>
        <tr><th>Algorithm</th><td>${escapeHtml(modelInfo.algorithm)}</td></tr>
        <tr><th>Iterations / Depth / Learning Rate</th><td>${escapeHtml(modelInfo.iterations)} / ${escapeHtml(modelInfo.depth)} / ${escapeHtml(modelInfo.learning_rate)}</td></tr>
        <tr><th>Currency</th><td>${escapeHtml(modelInfo.currency)}</td></tr>
        ${
          modelInfo.evaluation_metrics
            ? `<tr><th>Test-Set Metrics</th><td>R&sup2;: ${escapeHtml(modelInfo.evaluation_metrics.R2)} | MAE: &#8377;${escapeHtml(modelInfo.evaluation_metrics.MAE)} | RMSE: &#8377;${escapeHtml(modelInfo.evaluation_metrics.RMSE)} | MAPE: ${escapeHtml(modelInfo.evaluation_metrics.MAPE)}%</td></tr>`
            : ''
        }
      </table>
    </div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SKYBUDGET — CatBoost Airfare Prediction Report</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #172B45; background: #F4F7FB; margin: 0; padding: 32px; }
    .container { max-width: 820px; margin: 0 auto; }
    h1 { margin: 0 0 4px; font-size: 24px; color: #0B1F3A; }
    h2 { margin: 0 0 12px; font-size: 16px; color: #0B1F3A; }
    .subtitle { color: #718096; font-size: 13px; margin-bottom: 24px; }
    .card { background: #FFFFFF; border: 1px solid #E6ECF3; border-radius: 12px; padding: 20px; margin-bottom: 18px; }
    .highlight { background: #0B1F3A; color: #FFFFFF; text-align: center; }
    .label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #62B5F9; font-weight: 600; }
    .price { font-size: 36px; font-weight: 800; margin: 8px 0; }
    .meta { font-size: 12px; color: #E6ECF3; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #E6ECF3; }
    th { color: #718096; width: 38%; font-weight: 600; }
    ul { padding-left: 18px; margin: 0; font-size: 13px; line-height: 1.8; }
    a { color: #2675F5; text-decoration: underline; word-break: break-all; }
    @media print { body { background: #FFFFFF; padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <h1>SKYBUDGET — CatBoost AI Airfare Report</h1>
    <div class="subtitle">Generated on ${escapeHtml(generatedAt)} &middot; Domestic Indian Aviation (INR)</div>
    ${predictionSection}
    ${modelSection}
    <div class="card">
      <h2>Official CatBoost Deployment &amp; Repository Links</h2>
      <ul>
      ${linksHtml}
      </ul>
    </div>
  </div>
</body>
</html>`;
}

export function downloadFareReportHtml(reportData) {
  const html = buildFareReportHtml(reportData);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `skybudget-catboost-fare-report-${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
