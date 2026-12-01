import { useEffect, useState } from 'react';

export default function SearchBar({ onSearch }) {
  const [text, setText] = useState('');

  // Wait until the user stops typing for 400 ms, then call onSearch.
  // The cleanup cancels the timer if they type again before it fires.
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(text.trim());
    }, 400);
    return () => clearTimeout(timer);
  }, [text, onSearch]);

  return (
    <label>
      Search title or author
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type to search..."
      />
    </label>
  );
}