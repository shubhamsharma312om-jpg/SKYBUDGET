/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { FileText, FileSpreadsheet, Table2 } from 'lucide-react';
import { Card } from '../../../../design-system';
import { EXPORT_FORMAT_OPTIONS, REPORT_CATALOG, REPORT_CATEGORIES } from '../reportUtils';

const FORMAT_ICONS = {
  PDF: FileText,
  XLSX: FileSpreadsheet,
  CSV: Table2,
};

export default function ReportSelectorPanel({
  selectedCategoryId,
  selectedReportId,
  onSelectReport,
  exportFormat,
  onChangeExportFormat,
}) {
  const categoryMeta = REPORT_CATEGORIES.find((c) => c.id === selectedCategoryId);
  const categoryReports = REPORT_CATALOG.filter((r) => r.categoryId === selectedCategoryId);
  const activeReport = REPORT_CATALOG.find((r) => r.id === selectedReportId) || categoryReports[0];

  return (
    <Card
      title={`Select Report — ${categoryMeta?.label || 'Reports'}`}
      subtitle={categoryMeta?.description || 'Choose a specific report template and export format'}
      action={
        <div
          role="group"
          aria-label="Preferred export format"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F0]"
        >
          {EXPORT_FORMAT_OPTIONS.map((fmt) => {
            const FmtIcon = FORMAT_ICONS[fmt.value] || FileText;
            const active = exportFormat === fmt.value;
            return (
              <button
                key={fmt.value}
                type="button"
                onClick={() => onChangeExportFormat(fmt.value)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#FFFFFF] text-[#142B4A] border border-[#E2E8F0]'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                <FmtIcon className="w-3.5 h-3.5" aria-hidden="true" />
                {fmt.value}
              </button>
            );
          })}
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {categoryReports.map((report) => {
            const selected = report.id === selectedReportId;
            return (
              <button
                key={report.id}
                type="button"
                onClick={() => onSelectReport(report.id)}
                aria-pressed={selected}
                className={`text-left rounded-lg border px-3.5 py-2.5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                  selected
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#142B4A]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#172033] hover:bg-[#F6F8FC]'
                }`}
              >
                <p className="text-xs font-semibold leading-snug">{report.title}</p>
                <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed line-clamp-2">
                  {report.description}
                </p>
              </button>
            );
          })}
        </div>

        {activeReport && (
          <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>
              Selected Report:{' '}
              <strong className="text-[#172033]">{activeReport.title}</strong>
            </span>
            <span>
              Output Format:{' '}
              <strong className="text-[#172033]">
                {EXPORT_FORMAT_OPTIONS.find((f) => f.value === exportFormat)?.label || exportFormat}
              </strong>
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}
