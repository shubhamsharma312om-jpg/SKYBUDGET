/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, Download } from 'lucide-react';
import {
  Button,
  Notification,
  ErrorState,
  SkeletonCard,
  SkeletonTable,
} from '../../../design-system';
import {
  checkDatabaseHealth,
  fetchBudgets,
  fetchEvents,
  fetchExpenses,
  fetchPassengers,
  getCachedBudgets,
  getCachedDatabaseHealth,
  getCachedEvents,
  getCachedExpenses,
  getCachedPassengers,
} from '../../../services/travelApiService';
import { getUiState, setUiState } from '../../../services/dataCacheService';
import { fetchPredictionHistory } from '../../../services/predictionService';
import { getStoredData, STORAGE_KEYS } from '../../../services/storageService';
import {
  REPORT_CATALOG,
  buildReportDocument,
  computeCategoryAvailability,
  extractAvailableYears,
  normalizeSavedPredictions,
} from './reportUtils';
import {
  downloadReportCsv,
  downloadReportPdf,
  downloadReportXlsx,
} from './reportExports';
import ReportCategoryGrid from './components/ReportCategoryGrid';
import ReportSelectorPanel from './components/ReportSelectorPanel';
import ReportFiltersBar from './components/ReportFiltersBar';
import ReportPreviewPanel from './components/ReportPreviewPanel';

const INITIAL_FILTERS = {
  dateFrom: '',
  dateTo: '',
  month: '',
  year: '',
  eventId: '',
  passengerId: '',
  budgetType: '',
  category: '',
  airline: '',
  travelClass: '',
};

export default function ReportsPage() {
  const savedUi = useMemo(() => getUiState('reports', {}), []);
  const initEvents = useMemo(() => getCachedEvents(), []);
  const initPassengers = useMemo(() => getCachedPassengers(), []);
  const initBudgets = useMemo(() => getCachedBudgets(), []);
  const initExpenses = useMemo(() => getCachedExpenses(), []);
  const hasWarmCache = initEvents.hasData && initBudgets.hasData;

  const [dbHealth, setDbHealth] = useState(() => getCachedDatabaseHealth());
  const [events, setEvents] = useState(() => (initEvents.hasData ? initEvents.data : []));
  const [passengers, setPassengers] = useState(() =>
    initPassengers.hasData ? initPassengers.data : []
  );
  const [budgets, setBudgets] = useState(() => (initBudgets.hasData ? initBudgets.data : []));
  const [expenses, setExpenses] = useState(() => (initExpenses.hasData ? initExpenses.data : []));
  const [predictions, setPredictions] = useState([]);

  const [initialLoading, setInitialLoading] = useState(() => !hasWarmCache);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [exportFeedback, setExportFeedback] = useState(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    savedUi.selectedCategoryId || 'executive'
  );
  const [selectedReportId, setSelectedReportId] = useState(
    savedUi.selectedReportId || 'exec_summary'
  );
  const [exportFormat, setExportFormat] = useState(savedUi.exportFormat || 'PDF');
  const [filters, setFilters] = useState(() => savedUi.filters || INITIAL_FILTERS);

  useEffect(() => {
    setUiState('reports', {
      selectedCategoryId,
      selectedReportId,
      exportFormat,
      filters,
    });
  }, [selectedCategoryId, selectedReportId, exportFormat, filters]);

  const loadData = useCallback(async ({ forceRefresh = false } = {}) => {
    setError('');
    try {
      const [health, historyResult, evtRows, paxRows, bdgRows, expRows] = await Promise.all([
        checkDatabaseHealth({ forceRefresh }),
        fetchPredictionHistory({ forceRefresh }).catch(() => ({ predictions: [] })),
        fetchEvents({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setEvents(fresh),
        }),
        fetchPassengers({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setPassengers(fresh),
        }),
        fetchBudgets({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setBudgets(fresh),
        }),
        fetchExpenses({}, {
          forceRefresh,
          onBackgroundUpdate: (fresh) => Array.isArray(fresh) && setExpenses(fresh),
        }),
      ]);
      setDbHealth(health);

      const localSaved = getStoredData(STORAGE_KEYS.ESTIMATES, []);
      const serverHist = Array.isArray(historyResult?.predictions)
        ? historyResult.predictions
        : [];
      setPredictions(normalizeSavedPredictions(serverHist, localSaved));

      if (!health.connected) {
        setEvents([]);
        setPassengers([]);
        setBudgets([]);
        setExpenses([]);
        return;
      }

      setEvents(Array.isArray(evtRows) ? evtRows : []);
      setPassengers(Array.isArray(paxRows) ? paxRows : []);
      setBudgets(Array.isArray(bdgRows) ? bdgRows : []);
      setExpenses(Array.isArray(expRows) ? expRows : []);
    } catch (err) {
      setError(err?.message || 'Unable to load operational records for Reports & Export Centre.');
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData({ forceRefresh: false });
  }, [loadData]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    setExportFeedback(null);
    await loadData({ forceRefresh: true });
    setRefreshing(false);
  };

  const handleSelectCategory = (categoryId) => {
    setSelectedCategoryId(categoryId);
    const firstReport = REPORT_CATALOG.find((r) => r.categoryId === categoryId);
    if (firstReport) {
      setSelectedReportId(firstReport.id);
    }
    setExportFeedback(null);
  };

  const handleSelectReport = (reportId) => {
    setSelectedReportId(reportId);
    setExportFeedback(null);
  };

  const handleChangeFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const hasActiveFilters = useMemo(
    () => Object.values(filters).some((v) => String(v || '').trim() !== ''),
    [filters]
  );

  const availableYears = useMemo(
    () => extractAvailableYears(budgets, expenses, events),
    [budgets, expenses, events]
  );

  const availability = useMemo(
    () =>
      computeCategoryAvailability({
        events,
        passengers,
        budgets,
        expenses,
        predictions,
      }),
    [events, passengers, budgets, expenses, predictions]
  );

  const reportDoc = useMemo(
    () =>
      buildReportDocument(
        selectedReportId,
        { events, passengers, budgets, expenses, predictions },
        filters
      ),
    [selectedReportId, events, passengers, budgets, expenses, predictions, filters]
  );

  const runExport = (formatOverride) => {
    const targetFormat = formatOverride || exportFormat;
    try {
      if (targetFormat === 'PDF') {
        downloadReportPdf(reportDoc);
      } else if (targetFormat === 'XLSX') {
        downloadReportXlsx(reportDoc);
      } else {
        downloadReportCsv(reportDoc);
      }
      setExportFeedback({
        variant: 'success',
        title: `${targetFormat} export ready`,
        message: `Downloaded ${reportDoc.title} (${reportDoc.recordCount} record${
          reportDoc.recordCount === 1 ? '' : 's'
        }).`,
      });
    } catch (err) {
      setExportFeedback({
        variant: 'error',
        title: 'Export unavailable',
        message: err?.message || 'Unable to generate the requested report file.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] p-5 sm:p-6 rounded-xl border border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#172033]">Reports & Export Centre</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Inspect verified TiDB operational data, financial analytics, and saved AI fare estimates before exporting to PDF, Excel, or CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={handleManualRefresh}
          >
            Refresh Data
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Download}
            disabled={initialLoading || reportDoc.isEmpty}
            onClick={() => runExport(exportFormat)}
          >
            Export {exportFormat}
          </Button>
        </div>
      </div>

      {dbHealth && !dbHealth.connected && (
        <Notification
          variant="warning"
          title="TiDB database connection required for operational reports"
          message={
            dbHealth.error ||
            'Configure private TiDB credentials on the backend server to include live events, passengers, budgets, and expenses.'
          }
        />
      )}

      {exportFeedback && (
        <Notification
          variant={exportFeedback.variant}
          title={exportFeedback.title}
          message={exportFeedback.message}
          onDismiss={() => setExportFeedback(null)}
        />
      )}

      {error ? (
        <ErrorState
          title="Unable to load Reports & Export Centre"
          message={error}
          retryLabel="Retry"
          onRetry={handleManualRefresh}
        />
      ) : initialLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
          <SkeletonCard />
          <SkeletonTable rows={6} columns={5} />
        </div>
      ) : (
        <>
          {/* 1. Reports Dashboard Categories */}
          <ReportCategoryGrid
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={handleSelectCategory}
            availability={availability}
          />

          {/* 2. Report Type & Format Selection */}
          <ReportSelectorPanel
            selectedCategoryId={selectedCategoryId}
            selectedReportId={selectedReportId}
            onSelectReport={handleSelectReport}
            exportFormat={exportFormat}
            onChangeExportFormat={setExportFormat}
          />

          {/* 3. Reusable Global Filters */}
          <ReportFiltersBar
            filters={filters}
            onChangeFilter={handleChangeFilter}
            onResetFilters={handleResetFilters}
            years={availableYears}
            events={events}
            passengers={passengers}
            expenses={expenses}
            hasActiveFilters={hasActiveFilters}
          />

          {/* 4. Report Preview & Multi-Format Export Controls */}
          <ReportPreviewPanel
            reportDoc={reportDoc}
            exportFormat={exportFormat}
            onExportPrimary={() => runExport(exportFormat)}
            onExportPdf={() => runExport('PDF')}
            onExportXlsx={() => runExport('XLSX')}
            onExportCsv={() => runExport('CSV')}
          />
        </>
      )}
    </div>
  );
}
