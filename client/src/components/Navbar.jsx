import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useReadingList();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Main">
        <Link to="/" className="brand">
          Library Catalog
        </Link>

        <div className="nav-links">
          <NavLink to="/" end>
            Catalog
          </NavLink>
          <NavLink to="/reading-list">
            Reading list <span className="count-badge">{count}</span>
          </NavLink>
          <NavLink to="/book-space">Book a space</NavLink>

          {user ? (
            <>
              <span className="nav-user">{user.email}</span>
              <button type="button" className="link-button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}