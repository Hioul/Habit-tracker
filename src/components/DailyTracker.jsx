import { useState, useEffect } from 'react';
import {
  getToday,
  getEntry,
  setEntry,
  getDailyTotal,
  getRunningTotal,
  getEliteStreak,
  getSuperStreak,
  getQuarter,
  formatDate,
  exportToCSV,
  downloadCSV,
  downloadBackup,
  importBackup,
  addHabitToQuarter,
} from '../utils/storage';

/**
 * DailyTracker — The main screen users interact with daily.
 *
 * Key React concepts:
 * - useEffect: Runs code after the component renders. We use it to load
 *   tracking data whenever the selected date changes.
 * - The "level cycle": empty → mini → plus → elite → empty.
 *   Each click advances to the next level. This is your tap-to-cycle mechanic.
 */

const LEVELS = ['none', 'mini', 'plus', 'elite'];
const LEVEL_SYMBOLS = { none: '○', mini: '🌑', plus: '🌓', elite: '🌕' };
const LEVEL_LABELS = { none: 'Not tracked', mini: 'Mini', plus: 'Plus', elite: 'Elite' };

// A blank habit template for the add-habit form
function emptyHabit() {
  return { name: '', category: '', miniCriteria: '', plusCriteria: '', eliteCriteria: '' };
}

export default function DailyTracker({ quarterId, onViewPast, onNewQuarter, onViewQuotes }) {
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [levels, setLevels] = useState({});        // { habitId: level }
  const [dailyTotal, setDailyTotal] = useState(0);
  const [runningTotal, setRunningTotal] = useState(0);
  const [streaks, setStreaks] = useState({});        // { habitId: eliteStreak }
  const [superStreak, setSuperStreak] = useState(0);

  // Import backup state
  const [importMessage, setImportMessage] = useState(null);

  // Add habit inline form state
  const [addingHabit, setAddingHabit] = useState(false);
  const [newHabit, setNewHabit] = useState(emptyHabit());

  // We read the quarter fresh each render so it picks up newly added habits.
  // This is a simple pattern: instead of caching the quarter in state,
  // we re-read it. For localStorage this is fast (microseconds).
  const quarter = getQuarter(quarterId);
  const today = getToday();

  // Determine if the quarter has ended
  const quarterEnded = quarter && quarter.endDate < today;

  // Load data whenever date or quarter changes.
  useEffect(() => {
    if (!quarter) return;
    loadData();
  }, [selectedDate, quarterId]);

  function loadData() {
    // Load current levels for each habit on this date
    const newLevels = {};
    for (const habit of quarter.habits) {
      const entry = getEntry(quarterId, habit.id, selectedDate);
      newLevels[habit.id] = entry ? entry.level : 'none';
    }
    setLevels(newLevels);

    // Load scores
    setDailyTotal(getDailyTotal(quarterId, selectedDate));
    setRunningTotal(getRunningTotal(quarterId, selectedDate));

    // Load streaks
    const newStreaks = {};
    for (const habit of quarter.habits) {
      newStreaks[habit.id] = getEliteStreak(quarterId, habit.id);
    }
    setStreaks(newStreaks);
    setSuperStreak(getSuperStreak(quarterId));
  }

  // Cycle through levels when a habit is clicked.
  function cycleLevel(habitId) {
    if (selectedDate !== today) return;

    const currentLevel = levels[habitId] || 'none';
    const currentIndex = LEVELS.indexOf(currentLevel);
    const nextLevel = LEVELS[(currentIndex + 1) % LEVELS.length];

    setEntry(quarterId, habitId, selectedDate, nextLevel);
    loadData();
  }

  // Navigate between days within the quarter
  function changeDate(offset) {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + offset);
    const newDate = formatDate(d);

    if (newDate < quarter.startDate || newDate > quarter.endDate) return;
    setSelectedDate(newDate);
  }

  // Calculate day number within the quarter (1-90)
  function getDayNumber() {
    const start = new Date(quarter.startDate + 'T00:00:00');
    const current = new Date(selectedDate + 'T00:00:00');
    return Math.floor((current - start) / (1000 * 60 * 60 * 24)) + 1;
  }

  // --- CSV Export ---
  function handleExportCSV() {
    const csv = exportToCSV(quarterId);
    const date = new Date().toISOString().slice(0, 10);
    downloadCSV(csv, `selene-quarter-${date}.csv`);
  }

  // --- Backup Export ---
  function handleExportBackup() {
    downloadBackup();
  }

  // --- Backup Import ---
  // Opens a file picker, reads the selected JSON, validates and restores data.
  function handleImportBackup() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const confirmed = window.confirm(
          'Importing a backup will replace ALL your current data. This cannot be undone.\n\nAre you sure?'
        );
        if (!confirmed) return;

        const result = importBackup(event.target.result);
        if (result.success) {
          setImportMessage({ type: 'success', text: 'Backup restored successfully! Reloading...' });
          setTimeout(() => window.location.reload(), 1500);
        } else {
          setImportMessage({ type: 'error', text: result.error });
        }
      };
      reader.onerror = () => {
        setImportMessage({ type: 'error', text: 'Could not read the file. Please try again.' });
      };
      reader.readAsText(file);
    };

    input.click();
  }

  // --- Add Habit ---
  function updateNewHabit(field, value) {
    setNewHabit({ ...newHabit, [field]: value });
  }

  function handleSaveNewHabit(e) {
    e.preventDefault();
    if (!newHabit.name.trim()) {
      alert('The new habit needs a name.');
      return;
    }

    addHabitToQuarter(quarterId, newHabit);
    setNewHabit(emptyHabit());
    setAddingHabit(false);
    loadData(); // Refresh to show the new habit
  }

  function handleCancelAddHabit() {
    setNewHabit(emptyHabit());
    setAddingHabit(false);
  }

  if (!quarter) return <div className="loading">Loading quarter...</div>;

  const isToday = selectedDate === today;
  const dayNum = getDayNumber();
  const canAddHabit = quarter.habits.length < 3 && !quarterEnded;

  return (
    <div className="daily-tracker">
      {/* Header with date navigation */}
      <div className="tracker-header">
        <div className="date-nav">
          <button onClick={() => changeDate(-1)} className="nav-btn" disabled={selectedDate === quarter.startDate}>
            &larr;
          </button>
          <div className="date-display">
            <span className="day-number">Day {dayNum} of 90</span>
            <span className="date-text">
              {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
            {isToday && <span className="today-badge">Today</span>}
          </div>
          <button onClick={() => changeDate(1)} className="nav-btn" disabled={selectedDate === quarter.endDate}>
            &rarr;
          </button>
        </div>
      </div>

      {/* Quarter ended banner */}
      {quarterEnded && (
        <div className="quarter-ended-banner">
          <p>This quarter has concluded.</p>
          <div className="banner-actions">
            <button onClick={() => onNewQuarter('continue')} className="btn-secondary">
              Continue These Habits
            </button>
            <button onClick={() => onNewQuarter('new')} className="btn-primary">
              Define New Habits
            </button>
          </div>
        </div>
      )}

      {/* Habit tracking cards */}
      <div className="habit-list">
        {quarter.habits.map((habit) => {
          const level = levels[habit.id] || 'none';
          const streak = streaks[habit.id] || 0;
          return (
            <div
              key={habit.id}
              className={`habit-track-card ${level} ${isToday ? 'clickable' : ''}`}
              onClick={() => cycleLevel(habit.id)}
              title={isToday ? 'Click to cycle: empty → Mini → Plus → Elite' : 'Navigate to today to track'}
            >
              <div className="habit-info">
                <span className="habit-category">{habit.category}</span>
                <h3 className="habit-name">{habit.name}</h3>
                <p className="habit-criteria">
                  {level === 'none' && <span className="criteria-hint">Tap to begin tracking</span>}
                  {level === 'mini' && habit.miniCriteria}
                  {level === 'plus' && habit.plusCriteria}
                  {level === 'elite' && habit.eliteCriteria}
                </p>
              </div>
              <div className="habit-status">
                <span className={`moon-symbol ${level}`}>{LEVEL_SYMBOLS[level]}</span>
                <span className="level-label">{LEVEL_LABELS[level]}</span>
                {streak > 0 && (
                  <span className="streak-badge" title={`${streak}-day Elite streak`}>
                    {streak} day{streak > 1 ? 's' : ''} Elite
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* Add Habit — trigger button or inline form */}
        {canAddHabit && !addingHabit && (
          <button
            className="add-habit-trigger"
            onClick={() => setAddingHabit(true)}
          >
            + Add a Habit
          </button>
        )}

        {addingHabit && (
          <form className="add-habit-form" onSubmit={handleSaveNewHabit}>
            <div className="habit-card-header">
              <h3>New Habit</h3>
            </div>
            <div className="habit-fields">
              <div className="field-row">
                <label className="field-label">
                  Name
                  <input
                    type="text"
                    value={newHabit.name}
                    onChange={(e) => updateNewHabit('name', e.target.value)}
                    placeholder="e.g., Meditation"
                    className="text-input"
                    autoFocus
                  />
                </label>
                <label className="field-label">
                  Category
                  <input
                    type="text"
                    value={newHabit.category}
                    onChange={(e) => updateNewHabit('category', e.target.value)}
                    placeholder="e.g., Wellness"
                    className="text-input"
                  />
                </label>
              </div>
              <div className="tier-fields">
                <label className="field-label tier-label">
                  <span className="tier-icon mini">🌑</span> Mini
                  <input
                    type="text"
                    value={newHabit.miniCriteria}
                    onChange={(e) => updateNewHabit('miniCriteria', e.target.value)}
                    placeholder="e.g., 1 minute"
                    className="text-input"
                  />
                </label>
                <label className="field-label tier-label">
                  <span className="tier-icon plus">🌓</span> Plus
                  <input
                    type="text"
                    value={newHabit.plusCriteria}
                    onChange={(e) => updateNewHabit('plusCriteria', e.target.value)}
                    placeholder="e.g., 10 minutes"
                    className="text-input"
                  />
                </label>
                <label className="field-label tier-label">
                  <span className="tier-icon elite">🌕</span> Elite
                  <input
                    type="text"
                    value={newHabit.eliteCriteria}
                    onChange={(e) => updateNewHabit('eliteCriteria', e.target.value)}
                    placeholder="e.g., 30 minutes"
                    className="text-input"
                  />
                </label>
              </div>
            </div>
            <div className="add-habit-form-actions">
              <button type="button" onClick={handleCancelAddHabit} className="btn-secondary btn-small">
                Cancel
              </button>
              <button type="submit" className="btn-primary btn-small">
                Save Habit
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Score display */}
      <div className="score-panel">
        <div className="score-item">
          <span className="score-label">Today&apos;s Score</span>
          <span className="score-value">{dailyTotal}</span>
        </div>
        <div className="score-item">
          <span className="score-label">Quarter Total</span>
          <span className="score-value">{runningTotal}</span>
        </div>
        {superStreak > 0 && (
          <div className="score-item super-streak">
            <span className="score-label">Super Streak</span>
            <span className="score-value">{superStreak} days</span>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="tracker-actions">
        <button onClick={handleExportCSV} className="btn-secondary">
          Export CSV
        </button>
        <button onClick={handleExportBackup} className="btn-secondary">
          Export Backup
        </button>
        <button onClick={handleImportBackup} className="btn-secondary">
          Import Backup
        </button>
        <button onClick={onViewPast} className="btn-secondary">
          View Past Quarters
        </button>
        <button onClick={onViewQuotes} className="btn-secondary">
          Quote Library
        </button>
      </div>

      {/* Import status message */}
      {importMessage && (
        <div className={`import-message ${importMessage.type}`}>
          <span>{importMessage.text}</span>
          {importMessage.type === 'error' && (
            <button className="btn-remove btn-small" onClick={() => setImportMessage(null)}>
              &times;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
