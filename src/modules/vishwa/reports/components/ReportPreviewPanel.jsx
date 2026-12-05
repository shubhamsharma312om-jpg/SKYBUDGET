/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  FileText,
  FileSpreadsheet,
  Table2,
  ChevronLeft,
  ChevronRight,
  Search,
  AlertTriangle,
} from 'lucide-react';
import {
  Card,
  Button,
  Input,
  Notification,
  EmptyState,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '../../../../design-system';
import { formatINRCurrency } from '../reportUtils';

const PREVIEW_PAGE_SIZE = 15;

export default function ReportPreviewPanel({
  reportDoc,
  exportFormat,
  onExportPrimary,
  onExportPdf,
  onExportXlsx,
  onExportCsv,
}) {
  const [previewSearch, setPreviewSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
    setPreviewSearch('');
  }, [reportDoc?.reportId, reportDoc?.appliedFilterSummary]);

  const filteredPreviewRows = useMemo(() => {
    if (!reportDoc?.rows) return [];
    const q = previewSearch.trim().toLowerCase();
    if (!q) return reportDoc.rows;
    return reportDoc.rows.filter((row) =>
      reportDoc.columns.some((col) =>
        String(row[col.key] ?? '')
          .toLowerCase()
          .includes(q)
      )
    );
  }, [reportDoc, previewSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredPreviewRows.length / PREVIEW_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * PREVIEW_PAGE_SIZE;
    return filteredPreviewRows.slice(start, start + PREVIEW_PAGE_SIZE);
  }, [filteredPreviewRows, safePage]);

  if (!reportDoc) return null;

  const primaryExportIcon =
    exportFormat === 'XLSX' ? FileSpreadsheet : exportFormat === 'CSV' ? Table2 : FileText;

  const formatCellDisplay = (val, col) => {
    if (val === null || val === undefined || val === '') return '—';
    if (col.format === 'currency') return formatINRCurrency(val);
    return String(val);
  };

  return (
    <Card
      title={`Report Preview — ${reportDoc.title}`}
      subtitle={reportDoc.subtitle}
      action={
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            icon={FileText}
            disabled={reportDoc.isEmpty}
            onClick={onExportPdf}
          >
            PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={FileSpreadsheet}
            disabled={reportDoc.isEmpty}
            onClick={onExportXlsx}
          >
            Excel (.xlsx)
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Table2}
            disabled={reportDoc.isEmpty}
            onClick={onExportCsv}
          >
            CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={primaryExportIcon}
            disabled={reportDoc.isEmpty}
            onClick={onExportPrimary}
          >
            Download {exportFormat}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Report Metadata Strip (unboxed, clean typographic separators) */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#64748B]">
            <span>
              Records:{' '}
              <strong className="text-[#172033] tabular-nums">{reportDoc.recordCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Export Format: <strong className="text-[#172033]">{exportFormat}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Filters: <strong className="text-[#172033]">{reportDoc.appliedFilterSummary}</strong>
            </span>
          </div>
          <span className="text-[#64748B] tabular-nums">
            Prepared: {reportDoc.generatedAtDisplay}
          </span>
        </div>

        {/* AI Predicted Fare Disclaimer (when applicable) */}
        {reportDoc.disclaimer && (
          <Notification
            variant="warning"
            title={reportDoc.disclaimer}
            message="Values below come strictly from previously saved CatBoost predictions and are planning estimates rather than live airline ticket prices."
          />
        )}

        {/* Summary Metrics Strip */}
        {reportDoc.summaryMetrics.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {reportDoc.summaryMetrics.slice(0, 8).map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3.5 py-3"
              >
                <p className="text-xs text-[#64748B] truncate">{m.label}</p>
                <p className="text-base font-bold text-[#172033] mt-1 tabular-nums">{m.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Preview Data Table OR Clean Empty State */}
        {reportDoc.isEmpty ? (
          <EmptyState
            icon={AlertTriangle}
            title="No matching records to preview or export"
            description="No verified database or saved prediction records match this report and active filters. Empty reports cannot be exported."
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-[#64748B]">
                Inspecting <strong className="text-[#172033] tabular-nums">{filteredPreviewRows.length}</strong>{' '}
                {filteredPreviewRows.length === 1 ? 'record' : 'records'} ready for export
              </p>
              <div className="w-full sm:w-64">
                <Input
                  size="sm"
                  aria-label="Search rows in report preview"
                  placeholder="Search preview table..."
                  icon={Search}
                  value={previewSearch}
                  onChange={(e) => {
                    setPreviewSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {visibleRows.length === 0 ? (
              <EmptyState
                icon={Download}
                title="No rows match your preview search"
                description="Clear the preview search box to see all records included in this export."
              />
            ) : (
              <Table>
                <TableHead>
                  <tr>
                    {reportDoc.columns.map((col) => (
                      <TableHeaderCell key={col.key} align={col.align || 'left'}>
                        {col.label}
                      </TableHeaderCell>
                    ))}
                  </tr>
                </TableHead>
                <TableBody>
                  {visibleRows.map((row, rIdx) => (
                    <TableRow key={`${safePage}-${rIdx}`}>
                      {reportDoc.columns.map((col) => {
                        const rawVal = row[col.key];
                        const isCurrencyNeg = col.format === 'currency' && Number(rawVal) < 0;
                        return (
                          <TableCell
                            key={col.key}
                            align={col.align || 'left'}
                            className={`text-xs ${
                              col.align === 'right' || col.format === 'currency'
                                ? 'tabular-nums font-semibold'
                                : ''
                            } ${isCurrencyNeg ? 'text-[#DC2626]' : 'text-[#172033]'}`}
                          >
                            {formatCellDisplay(rawVal, col)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}

            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                <span>
                  Showing{' '}
                  <strong className="text-[#172033] tabular-nums">
                    {(safePage - 1) * PREVIEW_PAGE_SIZE + 1}–
                    {Math.min(safePage * PREVIEW_PAGE_SIZE, filteredPreviewRows.length)}
                  </strong>{' '}
                  of{' '}
                  <strong className="text-[#172033] tabular-nums">
                    {filteredPreviewRows.length}
                  </strong>{' '}
                  records
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={ChevronLeft}
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className="px-2 font-medium text-[#172033] tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={ChevronRight}
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
