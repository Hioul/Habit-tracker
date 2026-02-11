/**
 * Storage Layer — How your data is saved and retrieved.
 *
 * We use localStorage, which is a simple key-value store built into every browser.
 * Data persists even when you close the browser. The trade-off: it only works on
 * one device/browser. For a first project, this is the right choice — no server needed.
 *
 * DATA MODEL:
 *
 * Quarter: {
 *   id: string (unique identifier),
 *   startDate: "YYYY-MM-DD",
 *   endDate: "YYYY-MM-DD",
 *   habits: [
 *     {
 *       id: string,
 *       name: string,
 *       category: string,
 *       miniCriteria: string,
 *       plusCriteria: string,
 *       eliteCriteria: string,
 *     }
 *   ]
 * }
 *
 * TrackingEntry: {
 *   date: "YYYY-MM-DD",
 *   quarterId: string,
 *   habitId: string,
 *   level: "none" | "mini" | "plus" | "elite"
 * }
 *
 * Quote: {
 *   id: string,
 *   text: string
 * }
 */

// --- Helpers ---

// Generate a simple unique ID. In production you'd use a library like `uuid`,
// but for localStorage this is plenty unique.
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// --- Save Status Notification ---
// This lets the UI know when a save succeeds or fails.
// We store a callback function that gets called after every write.
// The App component registers this callback to update the save indicator.
let _onSaveStatus = null;

/**
 * Register a callback that fires after every save attempt.
 * Callback receives: { success: true } or { success: false, error: 'message' }
 *
 * Why a callback instead of changing every function's return type?
 * Because writeStore is called from many places (createQuarter, setEntry,
 * addQuote, etc.). A callback "broadcasts" the result without changing
 * any existing function signatures.
 */
export function onSaveStatus(callback) {
  _onSaveStatus = callback;
}

// Read a JSON array from localStorage. Returns [] if nothing is stored yet.
function readStore(key) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

/**
 * Write a JSON array to localStorage.
 *
 * Returns true if the write succeeded, false if it failed.
 * The most common failure is "QuotaExceededError" — localStorage is full
 * (~5MB limit per domain). If this happens, the save indicator will show
 * a warning so you know to export a backup and clear old data.
 */
function writeStore(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    if (_onSaveStatus) _onSaveStatus({ success: true });
    return true;
  } catch (err) {
    console.error(`Failed to save "${key}" to localStorage:`, err);
    const errorMsg = err.name === 'QuotaExceededError'
      ? 'Storage is full. Please export a backup and clear old data.'
      : `Failed to save data: ${err.message}`;
    if (_onSaveStatus) _onSaveStatus({ success: false, error: errorMsg });
    return false;
  }
}

// Format a Date object as "YYYY-MM-DD" string.
export function formatDate(date) {
  const d = new Date(date);
  // Use UTC methods to avoid timezone shifting the date
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Get today's date as "YYYY-MM-DD".
export function getToday() {
  return formatDate(new Date());
}

// --- Storage Health Check ---

/**
 * Validates that saved data is intact. Called once when the app first loads.
 *
 * Checks each localStorage key to ensure:
 *  1. The raw string can be parsed as JSON (not corrupted)
 *  2. The parsed result is an array (our expected shape)
 *  3. Key items have the required fields
 *
 * Returns { valid: true } or { valid: false, errors: ['description...'] }
 */
export function validateStorage() {
  const errors = [];
  const keys = ['quarters', 'entries', 'quotes'];

  for (const key of keys) {
    const raw = localStorage.getItem(key);

    // Key doesn't exist yet — that's fine (new user, no data yet)
    if (raw === null) continue;

    // Test 1: Can it be parsed as JSON?
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      errors.push(`Your "${key}" data is corrupted and cannot be read.`);
      continue;
    }

    // Test 2: Is it an array?
    if (!Array.isArray(parsed)) {
      errors.push(`Your "${key}" data has an unexpected format.`);
      continue;
    }

    // Test 3: Spot-check the first item's structure
    if (parsed.length > 0) {
      if (key === 'quarters') {
        const q = parsed[0];
        if (!q.id || !q.startDate || !q.endDate || !Array.isArray(q.habits)) {
          errors.push(`Your "${key}" data appears to have a damaged structure.`);
        }
      } else if (key === 'entries') {
        const e = parsed[0];
        if (!e.date || !e.quarterId || !e.habitId || !e.level) {
          errors.push(`Your "${key}" data appears to have a damaged structure.`);
        }
      }
    }
  }

  return errors.length === 0 ? { valid: true } : { valid: false, errors };
}

// --- Quarter Operations ---

export function getQuarters() {
  return readStore('quarters');
}

export function getQuarter(id) {
  return getQuarters().find((q) => q.id === id) || null;
}

// Find the quarter that contains today's date (the "current" quarter).
export function getCurrentQuarter() {
  const today = getToday();
  const quarters = getQuarters();
  return quarters.find((q) => q.startDate <= today && q.endDate >= today) || null;
}

// Get all quarters that have already ended, sorted most recent first.
export function getPastQuarters() {
  const today = getToday();
  return getQuarters()
    .filter((q) => q.endDate < today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

// Create a new quarter. startDate is a "YYYY-MM-DD" string.
// habits is an array of { name, category, miniCriteria, plusCriteria, eliteCriteria }.
export function createQuarter(startDate, habits) {
  const quarters = getQuarters();

  // Calculate end date: 89 days after start = 90 day quarter
  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(start);
  end.setDate(end.getDate() + 89);

  const quarter = {
    id: generateId(),
    startDate: startDate,
    endDate: formatDate(end),
    habits: habits.map((h) => ({
      id: generateId(),
      name: h.name,
      category: h.category,
      miniCriteria: h.miniCriteria,
      plusCriteria: h.plusCriteria,
      eliteCriteria: h.eliteCriteria,
    })),
  };

  quarters.push(quarter);
  writeStore('quarters', quarters);
  return quarter;
}

// Continue with the same habits into a new quarter starting tomorrow after the old one ends.
export function continueQuarter(oldQuarterId) {
  const old = getQuarter(oldQuarterId);
  if (!old) return null;

  const newStart = new Date(old.endDate + 'T00:00:00');
  newStart.setDate(newStart.getDate() + 1);

  return createQuarter(formatDate(newStart), old.habits);
}

// Add a new habit to an existing quarter (mid-quarter).
// Only works if the quarter currently has fewer than 3 habits.
// Returns the updated quarter, or null if the quarter wasn't found or is already full.
export function addHabitToQuarter(quarterId, habit) {
  const quarters = getQuarters();
  const index = quarters.findIndex((q) => q.id === quarterId);
  if (index === -1) return null;

  const quarter = quarters[index];
  if (quarter.habits.length >= 3) return null; // Already at max

  quarter.habits.push({
    id: generateId(),
    name: habit.name,
    category: habit.category,
    miniCriteria: habit.miniCriteria,
    plusCriteria: habit.plusCriteria,
    eliteCriteria: habit.eliteCriteria,
  });

  quarters[index] = quarter;
  writeStore('quarters', quarters);
  return quarter;
}

// --- Tracking Operations ---

export function getEntries() {
  return readStore('entries');
}

// Get all entries for a specific quarter.
export function getEntriesForQuarter(quarterId) {
  return getEntries().filter((e) => e.quarterId === quarterId);
}

// Get the tracking entry for a specific habit on a specific date.
export function getEntry(quarterId, habitId, date) {
  return getEntries().find(
    (e) => e.quarterId === quarterId && e.habitId === habitId && e.date === date
  ) || null;
}

// Set tracking level for a habit on a date. Creates the entry if it doesn't exist,
// or updates it if it does. If level is "none", removes the entry.
export function setEntry(quarterId, habitId, date, level) {
  let entries = getEntries();

  // Remove existing entry for this habit+date
  entries = entries.filter(
    (e) => !(e.quarterId === quarterId && e.habitId === habitId && e.date === date)
  );

  // Add new entry (unless clearing to "none")
  if (level !== 'none') {
    entries.push({
      date,
      quarterId,
      habitId,
      level,
    });
  }

  writeStore('entries', entries);
}

// --- Scoring ---

const POINTS = { mini: 1, plus: 2, elite: 3 };

export function getPoints(level) {
  return POINTS[level] || 0;
}

// Calculate daily total score across all habits for a given date in a quarter.
export function getDailyTotal(quarterId, date) {
  return getEntriesForQuarter(quarterId)
    .filter((e) => e.date === date)
    .reduce((sum, e) => sum + getPoints(e.level), 0);
}

// Calculate running total for entire quarter up to (and including) a given date.
export function getRunningTotal(quarterId, upToDate) {
  return getEntriesForQuarter(quarterId)
    .filter((e) => e.date <= upToDate)
    .reduce((sum, e) => sum + getPoints(e.level), 0);
}

// --- Streaks ---

// Get all dates in a quarter as sorted "YYYY-MM-DD" strings.
function getQuarterDates(quarter) {
  const dates = [];
  const current = new Date(quarter.startDate + 'T00:00:00');
  const end = new Date(quarter.endDate + 'T00:00:00');
  while (current <= end) {
    dates.push(formatDate(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

// Calculate Elite streak for a specific habit (consecutive days at Elite level,
// counting backwards from today or the quarter end, whichever is earlier).
export function getEliteStreak(quarterId, habitId) {
  const quarter = getQuarter(quarterId);
  if (!quarter) return 0;

  const today = getToday();
  const entries = getEntriesForQuarter(quarterId);
  const dates = getQuarterDates(quarter).filter((d) => d <= today);

  let streak = 0;
  // Count backwards from most recent date
  for (let i = dates.length - 1; i >= 0; i--) {
    const entry = entries.find((e) => e.habitId === habitId && e.date === dates[i]);
    if (entry && entry.level === 'elite') {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

// Calculate Super Streak: consecutive days where ALL habits in the quarter hit Elite.
export function getSuperStreak(quarterId) {
  const quarter = getQuarter(quarterId);
  if (!quarter) return 0;

  const today = getToday();
  const entries = getEntriesForQuarter(quarterId);
  const dates = getQuarterDates(quarter).filter((d) => d <= today);
  const habitIds = quarter.habits.map((h) => h.id);

  let streak = 0;
  for (let i = dates.length - 1; i >= 0; i--) {
    const allElite = habitIds.every((hid) => {
      const entry = entries.find((e) => e.habitId === hid && e.date === dates[i]);
      return entry && entry.level === 'elite';
    });
    if (allElite) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

// --- Quote Operations ---

export function getQuotes() {
  return readStore('quotes');
}

export function addQuote(text) {
  const quotes = getQuotes();
  const quote = { id: generateId(), text };
  quotes.push(quote);
  writeStore('quotes', quotes);
  return quote;
}

export function deleteQuote(id) {
  const quotes = getQuotes().filter((q) => q.id !== id);
  writeStore('quotes', quotes);
}

export function getRandomQuote() {
  const quotes = getQuotes();
  if (quotes.length === 0) return null;
  return quotes[Math.floor(Math.random() * quotes.length)];
}

// --- CSV Export ---

export function exportToCSV(quarterId) {
  const quarters = quarterId ? [getQuarter(quarterId)] : getQuarters();
  const allEntries = quarterId ? getEntriesForQuarter(quarterId) : getEntries();

  const headers = [
    'date',
    'quarter_id',
    'quarter_start_date',
    'habit_name',
    'category',
    'level_achieved',
    'points_earned',
    'daily_total',
    'running_total',
  ];

  const rows = [];

  for (const quarter of quarters) {
    if (!quarter) continue;
    const dates = getQuarterDates(quarter);
    const qEntries = allEntries.filter((e) => e.quarterId === quarter.id);

    for (const date of dates) {
      for (const habit of quarter.habits) {
        const entry = qEntries.find((e) => e.habitId === habit.id && e.date === date);
        const level = entry ? entry.level : 'none';
        const points = getPoints(level);
        const dailyTotal = qEntries
          .filter((e) => e.date === date)
          .reduce((sum, e) => sum + getPoints(e.level), 0);
        const runningTotal = qEntries
          .filter((e) => e.date <= date)
          .reduce((sum, e) => sum + getPoints(e.level), 0);

        rows.push([
          date,
          quarter.id,
          quarter.startDate,
          habit.name,
          habit.category,
          level,
          points,
          dailyTotal,
          runningTotal,
        ]);
      }
    }
  }

  const csvContent = [
    headers.join(','),
    ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  return csvContent;
}

// Trigger a file download in the browser.
export function downloadCSV(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

// --- JSON Backup Export/Import ---
// These functions let you save ALL your data to a file on your computer
// and restore it later. This is your safety net — if anything goes wrong
// with localStorage, you can always recover from a backup file.

/**
 * Export all app data as a single JSON string.
 * Includes metadata (version, date) so we can handle format changes later.
 */
export function exportAllData() {
  return JSON.stringify({
    _seleneBackup: true,           // Marker to identify this as a Selene backup
    _version: 1,                   // Schema version for future-proofing
    _exportedAt: new Date().toISOString(),
    quarters: readStore('quarters'),
    entries: readStore('entries'),
    quotes: readStore('quotes'),
  }, null, 2);  // Pretty-print with 2-space indent
}

/**
 * Trigger a JSON backup file download in the browser.
 */
export function downloadBackup() {
  const data = exportAllData();
  const blob = new Blob([data], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  const date = new Date().toISOString().slice(0, 10);
  link.download = `selene-backup-${date}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

/**
 * Import app data from a JSON backup file.
 *
 * REPLACES all current data. Validates the file first to prevent importing
 * the wrong file or corrupted data.
 *
 * Returns { success: true } or { success: false, error: 'description' }
 */
export function importBackup(jsonString) {
  // Step 1: Parse the JSON
  let data;
  try {
    data = JSON.parse(jsonString);
  } catch {
    return { success: false, error: 'This file does not contain valid JSON.' };
  }

  // Step 2: Verify it's a Selene backup
  if (!data._seleneBackup) {
    return {
      success: false,
      error: 'This does not appear to be a Selene backup file.',
    };
  }

  // Step 3: Verify data structure
  if (!Array.isArray(data.quarters) || !Array.isArray(data.entries) || !Array.isArray(data.quotes)) {
    return {
      success: false,
      error: 'The backup file is damaged — expected arrays for quarters, entries, and quotes.',
    };
  }

  // Step 4: Write all three keys
  const q = writeStore('quarters', data.quarters);
  const e = writeStore('entries', data.entries);
  const r = writeStore('quotes', data.quotes);

  if (!q || !e || !r) {
    return {
      success: false,
      error: 'The backup was valid but could not be saved. Your storage may be full.',
    };
  }

  return { success: true };
}
