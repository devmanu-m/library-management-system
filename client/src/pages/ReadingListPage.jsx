import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function ReadingListPage() {
  const { list, removeBook, clearList } = useReadingList();

  if (list.length === 0) {
    return (
      <p className="state-message">
        Your reading list is empty. <Link to="/">Browse the catalog</Link>
      </p>
    );
  }

  return (
    <section>
      <h1>My reading list</h1>
      <ul className="reading-list">
        {list.map((book) => (
          <li key={book.id}>
            <span>
              <Link to={`/books/${book.id}`}>{book.title}</Link> by {book.author}
            </span>
            <button type="button" className="secondary" onClick={() => removeBook(book.id)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={clearList}>
        Clear list
      </button>
    </section>
  );
}