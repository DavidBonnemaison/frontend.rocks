import React from 'react';
import type { CrowdAggregate, CrowdCell } from '@/lib/crowd/aggregate-schema';
import { formatBrowserKey, formatCrowdCellStatus } from '@/lib/crowd/format';

export const READER_REPORTS_NOTICE =
  "Reports sent by readers' browsers. They are not part of the official proof and never change a claim's status.";

export interface ReaderReportsTableProps {
  experimentIds: readonly string[];
  crowd: CrowdAggregate;
}

export function ReaderReportsTable({ experimentIds, crowd }: ReaderReportsTableProps) {
  const expSet = new Set(experimentIds);
  const matchingRows: Array<{
    caseKey: string;
    experimentId: string;
    expectKey: string;
    cells: Record<string, CrowdCell>;
  }> = [];

  for (const [caseKey, byBrowser] of Object.entries(crowd.cells)) {
    const hashIdx = caseKey.indexOf('#');
    if (hashIdx <= 0) continue;
    const experimentId = caseKey.slice(0, hashIdx);
    const expectKey = caseKey.slice(hashIdx + 1);
    if (!expSet.has(experimentId)) continue;
    matchingRows.push({ caseKey, experimentId, expectKey, cells: byBrowser });
  }
  matchingRows.sort((a, b) => a.caseKey.localeCompare(b.caseKey));

  const displayableBrowsersSet = new Set<string>();
  let hiddenReports = 0;

  for (const row of matchingRows) {
    for (const [browserKey, cell] of Object.entries(row.cells)) {
      if (cell.displayable) {
        displayableBrowsersSet.add(browserKey);
      } else {
        hiddenReports += cell.reports;
      }
    }
  }

  const displayableBrowsers = [...displayableBrowsersSet].sort();

  return (
    <div className="reader-reports-content">
      <p className="reader-reports-notice" data-testid="reader-reports-notice">
        {READER_REPORTS_NOTICE}
      </p>

      {displayableBrowsers.length === 0 ? (
        <p className="proof-panel-intro">
          No browser has enough reader reports yet for the experiments on this page.
        </p>
      ) : (
        <div className="proof-table-scroll" tabIndex={0} role="region" aria-label="Reader reports table">
          <table className="proof-table" data-testid="reader-reports-table">
            <caption className="proof-sr-only">
              Reader-submitted browser results per experiment expectation
            </caption>
            <thead>
              <tr>
                <th scope="col">Experiment</th>
                <th scope="col">Expectation</th>
                {displayableBrowsers.map((browserKey) => (
                  <th scope="col" key={browserKey} data-browser={browserKey}>
                    {formatBrowserKey(browserKey)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matchingRows.map((row) => (
                <tr key={row.caseKey} data-testid="reader-report-row">
                  <td>
                    <code>{row.experimentId}</code>
                  </td>
                  <td>
                    <code>{row.expectKey}</code>
                  </td>
                  {displayableBrowsers.map((browserKey) => {
                    const cell = row.cells[browserKey];
                    if (!cell || !cell.displayable) {
                      return (
                        <td
                          key={browserKey}
                          className="proof-engine-cell"
                          data-result="missing"
                        >
                          —
                        </td>
                      );
                    }
                    const formatted = formatCrowdCellStatus(cell);
                    return (
                      <td
                        key={browserKey}
                        className="proof-engine-cell"
                        data-result={formatted.tone === 'mixed' ? 'error' : formatted.tone}
                        title={formatted.title}
                      >
                        {formatted.text}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hiddenReports > 0 && (
        <p className="reader-reports-hidden-count" data-testid="reader-reports-hidden-count">
          {hiddenReports} more reports on browsers with too few reports to show
        </p>
      )}
    </div>
  );
}
