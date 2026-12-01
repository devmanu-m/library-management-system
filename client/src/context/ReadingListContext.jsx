import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { useAuth } from './AuthContext.jsx';

const ReadingListContext = createContext(null);
const GUEST_KEY = 'readingList:guest';

function readList(key) {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Keep everything in the first list, then add books from the second that are not already there
function mergeLists(first, second) {
  const ids = new Set(first.map((book) => book.id));
  return [...first, ...second.filter((book) => !ids.has(book.id))];
}

export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK':
      if (state.some((book) => book.id === action.book.id)) return state;
      return [...state, action.book];
    case 'REMOVE_BOOK':
      return state.filter((book) => book.id !== action.id);
    case 'CLEAR_LIST':
      return [];
    case 'SET_LIST': // used when the signed-in user changes
      return action.list;
    default:
      return state;
  }
}

export function ReadingListProvider({ children }) {
  const { user } = useAuth();
  const userId = user ? user.id : null;
  const storageKey = userId ? `readingList:${userId}` : GUEST_KEY;

  // Start from whatever is saved for the current key
  const [list, dispatch] = useReducer(readingListReducer, storageKey, readList);
  const activeKey = useRef(storageKey);

  // When someone logs in or out, switch lists. On login, merge the guest list into the account.
  useEffect(() => {
    if (activeKey.current === storageKey) return;
    activeKey.current = storageKey;

    if (userId) {
      const merged = mergeLists(readList(storageKey), readList(GUEST_KEY));
      localStorage.removeItem(GUEST_KEY);
      dispatch({ type: 'SET_LIST', list: merged });
    } else {
      dispatch({ type: 'SET_LIST', list: readList(GUEST_KEY) });
    }
  }, [storageKey, userId]);

  // Save to localStorage every time the list changes
  useEffect(() => {
    try {
      localStorage.setItem(activeKey.current, JSON.stringify(list));
    } catch {
      // Storage can be full or blocked; the list still works in memory
    }
  }, [list]);

  const value = useMemo(
    () => ({
      list,
      count: list.length,
      dispatch,
      addBook: (book) =>
        dispatch({
          type: 'ADD_BOOK',
          book: { id: book.id, title: book.title, author: book.author },
        }),
      removeBook: (id) => dispatch({ type: 'REMOVE_BOOK', id }),
      clearList: () => dispatch({ type: 'CLEAR_LIST' }),
      hasBook: (id) => list.some((book) => book.id === id),
    }),
    [list],
  );

  return <ReadingListContext.Provider value={value}>{children}</ReadingListContext.Provider>;
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) throw new Error('useReadingList must be used inside ReadingListProvider');
  return context;
}