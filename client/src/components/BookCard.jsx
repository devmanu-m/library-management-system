import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function BookCard({ book }) {
  const { addBook, removeBook, hasBook } = useReadingList();
  const available = book.copiesAvailable > 0;
  const saved = hasBook(book.id);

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
      <button
        type="button"
        className={saved ? 'secondary' : ''}
        aria-pressed={saved}
        onClick={() => (saved ? removeBook(book.id) : addBook(book))}
      >
        {saved ? 'Remove from reading list' : 'Add to reading list'}
      </button>
    </article>
  );
}