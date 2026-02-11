import { useState, useEffect } from 'react';
import { getRandomQuote } from '../utils/storage';

/**
 * RandomQuote — Displays a random quote from your library.
 *
 * Shown at the top of the daily tracker. Uses useEffect to pick
 * a random quote once when the component first appears (the empty
 * dependency array [] means "run once on mount").
 */

export default function RandomQuote() {
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    setQuote(getRandomQuote());
  }, []);

  if (!quote) return null;

  return (
    <div className="random-quote">
      <p>&ldquo;{quote.text}&rdquo;</p>
    </div>
  );
}
