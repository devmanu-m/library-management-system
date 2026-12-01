import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    const credentials = { email: email.trim(), password };

    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: { name: name.trim(), ...credentials },
      });
    } catch (err) {
      if (err.status === 409) setError('That email is already registered. Try logging in.');
      else if (err.status) setError(err.message);
      else setError('Could not reach the server. Is the API running?');
      setSubmitting(false);
      return;
    }

    // The register endpoint returns the new user, not a token,
    // so log in straight away to get the JWT.
    try {
      const data = await apiRequest('/auth/login', { method: 'POST', body: credentials });
      login(data.access_token);
      navigate('/', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    }
  }

  return (
    <form className="form-card" onSubmit={handleSubmit} noValidate>
      <h1>Create an account</h1>

      <div className="form-field">
        <label htmlFor="register-name">Name</label>
        <input
          id="register-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="register-email">Email</label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="form-field">
        <label htmlFor="register-password">Password (at least 8 characters)</label>
        <input
          id="register-password"
          type="password"
          autoComplete="new-password"
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Creating account...' : 'Register'}
      </button>

      <p className="form-note">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}