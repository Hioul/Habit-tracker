import { useState, useEffect } from 'react';
import { getCurrentQuarter, continueQuarter, validateStorage, onSaveStatus } from './utils/storage';
import QuarterSetup from './components/QuarterSetup';
import DailyTracker from './components/DailyTracker';
import PastQuarters from './components/PastQuarters';
import QuoteLibrary from './components/QuoteLibrary';
import RandomQuote from './components/RandomQuote';
import './App.css';

/**
 * App — The root component that controls which "page" is shown.
 *
 * React doesn't have built-in page routing (like clicking links to go to
 * different pages). Instead, we use state to track which view is active
 * and render the matching component. This is called "conditional rendering."
 *
 * Views:
 *  - "setup"   → Create a new quarter
 *  - "tracker" → Daily tracking (main view)
 *  - "past"    → View past quarters archive
 *  - "quotes"  → Manage quote library
 */

export default function App() {
  // view controls which screen is shown
  const [view, setView] = useState('loading');
  // activeQuarterId tracks which quarter we're looking at
  const [activeQuarterId, setActiveQuarterId] = useState(null);
  // Storage health warning (shown if data is corrupted on load)
  const [storageWarning, setStorageWarning] = useState(null);
  // Save indicator state (shown briefly after each save)
  const [saveStatus, setSaveStatus] = useState(null);

  // On first load: validate storage, register save listener, check for current quarter
  useEffect(() => {
    // --- Storage health check ---
    // Before loading anything, verify localStorage isn't corrupted.
    // If it is, we show a warning so you know something is wrong
    // (instead of silently showing a blank app).
    const health = validateStorage();
    if (!health.valid) {
      setStorageWarning(health.errors);
    }

    // --- Save status listener ---
    // Every time writeStore() is called anywhere in the app, this callback
    // fires. On success, we show a brief "saved" indicator. On failure,
    // we show a persistent warning.
    onSaveStatus((status) => {
      setSaveStatus(status);
      if (status.success) {
        setTimeout(() => setSaveStatus(null), 2000);
      }
    });

    // --- Load current quarter ---
    const current = getCurrentQuarter();
    if (current) {
      setActiveQuarterId(current.id);
      setView('tracker');
    } else {
      setView('setup');
    }
  }, []);

  // Called when a new quarter is created via the setup form
  function handleQuarterCreated(quarter) {
    setActiveQuarterId(quarter.id);
    setView('tracker');
  }

  // Called when a quarter ends and user chooses what to do next
  function handleNewQuarter(mode) {
    if (mode === 'continue') {
      const newQuarter = continueQuarter(activeQuarterId);
      if (newQuarter) {
        setActiveQuarterId(newQuarter.id);
        setView('tracker');
      }
    } else {
      setView('setup');
    }
  }

  // View a specific past quarter's daily data
  function handleSelectPastQuarter(quarterId) {
    setActiveQuarterId(quarterId);
    setView('tracker');
  }

  if (view === 'loading') {
    return <div className="app"><div className="loading">Loading...</div></div>;
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title" onClick={() => {
          const current = getCurrentQuarter();
          if (current) {
            setActiveQuarterId(current.id);
            setView('tracker');
          }
        }}>
          Selene
        </h1>
        <span className="app-subtitle">Habit Tracker</span>
      </header>

      {/* Storage health warning — only shown if data validation failed on load */}
      {storageWarning && (
        <div className="storage-warning">
          <strong>Data Issue Detected</strong>
          <p>Some of your saved data may be corrupted:</p>
          <ul>
            {storageWarning.map((err, i) => <li key={i}>{err}</li>)}
          </ul>
          <p>Please export a backup of any data you can still see, then consider clearing your browser storage.</p>
          <button
            className="btn-secondary btn-small"
            onClick={() => setStorageWarning(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Show random quote on tracker view */}
      {view === 'tracker' && <RandomQuote />}

      {view === 'setup' && (
        <QuarterSetup onQuarterCreated={handleQuarterCreated} />
      )}

      {view === 'tracker' && (
        <DailyTracker
          quarterId={activeQuarterId}
          onViewPast={() => setView('past')}
          onNewQuarter={handleNewQuarter}
          onViewQuotes={() => setView('quotes')}
        />
      )}

      {view === 'past' && (
        <PastQuarters
          onBack={() => {
            const current = getCurrentQuarter();
            if (current) {
              setActiveQuarterId(current.id);
              setView('tracker');
            } else {
              setView('setup');
            }
          }}
          onSelectQuarter={handleSelectPastQuarter}
        />
      )}

      {view === 'quotes' && (
        <QuoteLibrary
          onBack={() => setView('tracker')}
        />
      )}

      {/* Auto-save indicator — fixed at bottom of screen */}
      {saveStatus && (
        <div className={`save-indicator ${saveStatus.success ? 'success' : 'error'}`}>
          {saveStatus.success ? (
            <span>All changes saved</span>
          ) : (
            <>
              <span>{saveStatus.error}</span>
              <button
                className="btn-remove btn-small"
                onClick={() => setSaveStatus(null)}
              >
                &times;
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
