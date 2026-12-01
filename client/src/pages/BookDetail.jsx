import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { API_URL } from '../api.js';

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | error | notfound | success
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setStatus('loading');
      try {
        const res = await fetch(`${API_URL}/books/${id}`, { signal: controller.signal });
        if (res.status === 404 || res.status === 400) {
          setStatus('notfound');
          return;
        }
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        setBook(await res.json());
        setStatus('success');
      } catch (err) {
        if (err.name !== 'AbortError') setStatus('error');
      }
    }

    load();
    return () => controller.abort();
  }, [id, reloadKey]);

  if (status === 'loading') {
    return (
      <div role="status">
        <div className="skeleton-card" />
        <p className="sr-only">Loading book...</p>
      </div>
    );
  }

  if (status === 'notfound') {
    return (
      <p className="state-message">
        Book not found. <Link to="/">Back to the catalog</Link>
      </p>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-message error" role="alert">
        <p>Could not load this book.</p>
        <button type="button" onClick={() => setReloadKey((k) => k + 1)}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <article className="detail">
      <Link to="/">&larr; Back to the catalog</Link>
      <h1>{book.title}</h1>
      <p className="author">by {book.author}</p>
      <dl>
        <dt>Genre</dt>
        <dd>{book.genre?.name}</dd>
        <dt>ISBN</dt>
        <dd>{book.isbn}</dd>
        <dt>Published</dt>
        <dd>{book.publishedYear}</dd>
        <dt>Copies available</dt>
        <dd>
          {book.copiesAvailable} of {book.totalCopies}
        </dd>
        <dt>Added to catalog</dt>
        <dd>{new Date(book.createdAt).toLocaleDateString()}</dd>
      </dl>
    </article>
  );
}