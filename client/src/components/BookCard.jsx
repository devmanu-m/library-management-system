import { Link } from 'react-router-dom';

export default function BookCard({ book }) {
  const available = book.copiesAvailable > 0;

  return (
    <article className="book-card">
      <span className="genre-tag">{book.genre?.name}</span>
      <h3>
        <Link to={`/books/${book.id}`}>{book.title}</Link>
      </h3>
      <p className="author">by {book.author}</p>
      <p className={available ? 'badge available' : 'badge unavailable'}>
        {available ? `${book.copiesAvailable} available` : 'All copies checked out'}
      </p>
    </article>
  );
}