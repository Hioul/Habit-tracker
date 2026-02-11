import { useState } from 'react';
import { createQuarter, getToday } from '../utils/storage';

/**
 * QuarterSetup — The form for creating a new quarter.
 *
 * React concepts used here:
 * - useState: Stores form data that changes as the user types.
 *   When state changes, React automatically re-renders the component.
 * - Props: `onQuarterCreated` is a function passed from the parent component.
 *   When the user finishes setup, we call it to tell the parent "we're done."
 *   This is how child components communicate back to parents in React.
 */

// A blank habit template. We use a function so each call creates a fresh object.
function emptyHabit() {
  return { name: '', category: '', miniCriteria: '', plusCriteria: '', eliteCriteria: '' };
}

export default function QuarterSetup({ onQuarterCreated }) {
  const [startDate, setStartDate] = useState(getToday());
  const [habits, setHabits] = useState([emptyHabit()]);

  // Update a specific field of a specific habit.
  // We create a new array (React requires immutability — never mutate state directly).
  function updateHabit(index, field, value) {
    const updated = habits.map((h, i) => (i === index ? { ...h, [field]: value } : h));
    setHabits(updated);
  }

  function addHabit() {
    if (habits.length < 3) {
      setHabits([...habits, emptyHabit()]);
    }
  }

  function removeHabit(index) {
    if (habits.length > 1) {
      setHabits(habits.filter((_, i) => i !== index));
    }
  }

  function handleSubmit(e) {
    e.preventDefault(); // Prevent the browser from reloading the page on form submit

    // Basic validation: every habit needs at least a name
    const valid = habits.every((h) => h.name.trim() !== '');
    if (!valid) {
      alert('Every habit needs a name.');
      return;
    }

    const quarter = createQuarter(startDate, habits);
    onQuarterCreated(quarter);
  }

  return (
    <div className="quarter-setup">
      <div className="setup-header">
        <h1>Begin a New Quarter</h1>
        <p className="subtitle">Define up to three habits to cultivate over the next 90 days.</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <label className="field-label">
            Quarter Start Date
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="date-input"
            />
          </label>
        </div>

        {habits.map((habit, index) => (
          <div key={index} className="habit-card">
            <div className="habit-card-header">
              <h3>Habit {index + 1}</h3>
              {habits.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeHabit(index)}
                  className="btn-remove"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="habit-fields">
              <div className="field-row">
                <label className="field-label">
                  Name
                  <input
                    type="text"
                    value={habit.name}
                    onChange={(e) => updateHabit(index, 'name', e.target.value)}
                    placeholder="e.g., Reading"
                    className="text-input"
                  />
                </label>
                <label className="field-label">
                  Category
                  <input
                    type="text"
                    value={habit.category}
                    onChange={(e) => updateHabit(index, 'category', e.target.value)}
                    placeholder="e.g., Learning"
                    className="text-input"
                  />
                </label>
              </div>

              <div className="tier-fields">
                <label className="field-label tier-label">
                  <span className="tier-icon mini">🌑</span> Mini
                  <input
                    type="text"
                    value={habit.miniCriteria}
                    onChange={(e) => updateHabit(index, 'miniCriteria', e.target.value)}
                    placeholder="e.g., Read for 1 minute"
                    className="text-input"
                  />
                </label>
                <label className="field-label tier-label">
                  <span className="tier-icon plus">🌓</span> Plus
                  <input
                    type="text"
                    value={habit.plusCriteria}
                    onChange={(e) => updateHabit(index, 'plusCriteria', e.target.value)}
                    placeholder="e.g., Read for 30 minutes"
                    className="text-input"
                  />
                </label>
                <label className="field-label tier-label">
                  <span className="tier-icon elite">🌕</span> Elite
                  <input
                    type="text"
                    value={habit.eliteCriteria}
                    onChange={(e) => updateHabit(index, 'eliteCriteria', e.target.value)}
                    placeholder="e.g., Read for 60 minutes"
                    className="text-input"
                  />
                </label>
              </div>
            </div>
          </div>
        ))}

        <div className="setup-actions">
          {habits.length < 3 && (
            <button type="button" onClick={addHabit} className="btn-secondary">
              + Add Another Habit
            </button>
          )}
          <button type="submit" className="btn-primary">
            Begin Quarter
          </button>
        </div>
      </form>
    </div>
  );
}
