import {
  getPastQuarters,
  getEntriesForQuarter,
  getRunningTotal,
  getPoints,
  exportToCSV,
  downloadCSV,
} from '../utils/storage';

/**
 * PastQuarters — Archive view showing completed quarters.
 *
 * This component has no state of its own (no useState). It reads data directly
 * from storage each time it renders. This is fine for a read-only view.
 * In React, not every component needs state — some are purely presentational.
 */

export default function PastQuarters({ onBack, onSelectQuarter }) {
  const pastQuarters = getPastQuarters();

  function handleExport(quarterId) {
    const csv = exportToCSV(quarterId);
    downloadCSV(csv, `quarter-${quarterId}.csv`);
  }

  function handleExportAll() {
    const csv = exportToCSV(null);
    downloadCSV(csv, 'all-quarters.csv');
  }

  // Summarize a quarter: total points, number of elite days, etc.
  function getQuarterSummary(quarter) {
    const entries = getEntriesForQuarter(quarter.id);
    const totalPoints = entries.reduce((sum, e) => sum + getPoints(e.level), 0);
    const eliteDays = new Set(
      entries.filter((e) => e.level === 'elite').map((e) => e.date)
    ).size;
    const trackedDays = new Set(entries.map((e) => e.date)).size;
    return { totalPoints, eliteDays, trackedDays };
  }

  return (
    <div className="past-quarters">
      <div className="section-header">
        <button onClick={onBack} className="btn-back">&larr; Back</button>
        <h2>Past Quarters</h2>
      </div>

      {pastQuarters.length === 0 ? (
        <div className="empty-state">
          <p>No completed quarters yet. Keep going!</p>
        </div>
      ) : (
        <>
          <div className="quarter-list">
            {pastQuarters.map((q) => {
              const summary = getQuarterSummary(q);
              return (
                <div key={q.id} className="quarter-archive-card">
                  <div className="quarter-dates">
                    {new Date(q.startDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    {' — '}
                    {new Date(q.endDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </div>
                  <div className="quarter-habits">
                    {q.habits.map((h) => (
                      <span key={h.id} className="habit-tag">{h.name}</span>
                    ))}
                  </div>
                  <div className="quarter-stats">
                    <span>{summary.totalPoints} pts</span>
                    <span>{summary.trackedDays} days tracked</span>
                    <span>{summary.eliteDays} Elite days</span>
                  </div>
                  <div className="quarter-archive-actions">
                    <button
                      onClick={() => onSelectQuarter(q.id)}
                      className="btn-secondary btn-small"
                    >
                      View Details
                    </button>
                    <button
                      onClick={() => handleExport(q.id)}
                      className="btn-secondary btn-small"
                    >
                      Export CSV
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="export-all">
            <button onClick={handleExportAll} className="btn-secondary">
              Export All Quarters (CSV)
            </button>
          </div>
        </>
      )}
    </div>
  );
}
