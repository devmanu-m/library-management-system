import { useEffect, useState } from 'react';
import BookGrid from '../components/BookGrid.jsx';
import SearchBar from '../components/SearchBar.jsx';
import { API_URL } from '../api.js';

export default function HomePage() {
  // Shared filter state, passed down to the components
  const [search, setSearch] = useState('');
  const [genreId, setGenreId] = useState('');
  const [sort, setSort] = useState('');
  const [genres, setGenres] = useState([]);

  // Load the genres for the filter dropdown
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/genres`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then(setGenres)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <section>
      <h1>Browse the catalog</h1>

      <div className="filters">
        <SearchBar onSearch={setSearch} />

        <label>
          Genre
          <select value={genreId} onChange={(e) => setGenreId(e.target.value)}>
            <option value="">All genres</option>
            {genres.map((genre) => (
              <option key={genre.id} value={genre.id}>
                {genre.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Default</option>
            <option value="title">Title (A to Z)</option>
            <option value="author">Author (A to Z)</option>
          </select>
        </label>
      </div>

      <BookGrid search={search} genreId={genreId} sort={sort} />
    </section>
  );
}