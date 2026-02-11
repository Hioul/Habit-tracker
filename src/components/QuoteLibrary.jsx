import { useState } from 'react';
import { getQuotes, addQuote, deleteQuote } from '../utils/storage';

/**
 * QuoteLibrary — Manage your motivational quotes.
 *
 * Quotes appear randomly on the daily tracking screen. This component
 * lets you add and remove them. It demonstrates a common React pattern:
 * the component manages its own list by re-reading from storage after
 * each change, keeping the UI always in sync with the data.
 */

export default function QuoteLibrary({ onBack }) {
  const [quotes, setQuotes] = useState(getQuotes());
  const [newQuote, setNewQuote] = useState('');

  function handleAdd(e) {
    e.preventDefault();
    const text = newQuote.trim();
    if (!text) return;
    addQuote(text);
    setQuotes(getQuotes()); // Re-read from storage to refresh the list
    setNewQuote('');
  }

  function handleDelete(id) {
    deleteQuote(id);
    setQuotes(getQuotes());
  }

  return (
    <div className="quote-library">
      <div className="section-header">
        <button onClick={onBack} className="btn-back">&larr; Back</button>
        <h2>Quote Library</h2>
      </div>

      <form onSubmit={handleAdd} className="quote-form">
        <input
          type="text"
          value={newQuote}
          onChange={(e) => setNewQuote(e.target.value)}
          placeholder="Add a quote that inspires you..."
          className="text-input quote-input"
        />
        <button type="submit" className="btn-primary btn-small">Add</button>
      </form>

      {quotes.length === 0 ? (
        <div className="empty-state">
          <p>No quotes yet. Add your first one above.</p>
        </div>
      ) : (
        <ul className="quote-list">
          {quotes.map((q) => (
            <li key={q.id} className="quote-item">
              <span className="quote-text">&ldquo;{q.text}&rdquo;</span>
              <button
                onClick={() => handleDelete(q.id)}
                className="btn-remove btn-small"
                title="Remove quote"
              >
                &times;
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
