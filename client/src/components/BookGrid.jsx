import { useEffect, useMemo, useState } from 'react';
import BookCard from './BookCard.jsx';
import { API_URL } from '../api.js';

export default function BookGrid({ search, genreId, sort }) {
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('loading'); // loading | error | success
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    const params = new URLSearchParams({ limit: '100' });
    if (genreId) params.set('genreId', genreId);
    if (search) params.set('search', search);

    fetch(`${API_URL}/books?${params}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((json) => {
        setBooks(json.data);
        setTotal(json.meta.total);
        setStatus('success');
      })
      .catch((err) => {
        // An aborted request just means a newer one replaced it
        if (err.name !== 'AbortError') setStatus('error');
      });

    return () => controller.abort();
  }, [search, genreId, reloadKey]);

  // Stretch: sort the loaded books by title or author
  const visible = useMemo(() => {
    if (!sort) return books;
    return [...books].sort((a, b) => a[sort].localeCompare(b[sort]));
  }, [books, sort]);

  if (status === 'loading') {
    return (
      <div>
        <p className="sr-only" role="status">
          Loading books...
        </p>
        <div className="book-grid" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton-card" />
          ))}
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-message error" role="alert">
        <p>Could not load books. Please check that the API is running.</p>
        <button type="button" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (visible.length === 0) {
    return <p className="state-message">No books match your search.</p>;
  }

  return (
    <div>
      <p className="result-count">
        Showing {visible.length} of {total} books
      </p>
      <div className="book-grid">
        {visible.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>
    </div>
  );
}