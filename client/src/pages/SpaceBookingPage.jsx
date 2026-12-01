import { useState } from 'react';

const SPACES = [
  'Study Room A',
  'Study Room B',
  'Computer Lab',
  'Quiet Reading Area',
  'Meeting Room',
];
const OPENS = '08:00';
const CLOSES = '20:00';

// Today's date as YYYY-MM-DD in the user's own time zone
function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function SpaceBookingPage() {
  const [space, setSpace] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    setConfirmation('');

    if (!space) return setError('Please choose a space.');
    if (!date) return setError('Please choose a date.');
    if (date < todayString()) return setError('The date cannot be in the past.');
    if (!startTime || !endTime) return setError('Please choose a start and an end time.');
    if (startTime < OPENS || endTime > CLOSES) {
      return setError(`The library is open from ${OPENS} to ${CLOSES}.`);
    }
    if (endTime <= startTime) return setError('The end time must be after the start time.');

    setError('');
    // There is no bookings endpoint on the API yet, so the request is only
    // recorded on this page. When the backend adds one, send the same four
    // values here with apiRequest('/bookings', { method: 'POST', token, body }).
    setConfirmation(`Request recorded: ${space} on ${date}, ${startTime} to ${endTime}.`);
    setSpace('');
    setDate('');
    setStartTime('');
    setEndTime('');
  }

  return (
    <form className="form-card" onSubmit={handleSubmit} noValidate>
      <h1>Book a space</h1>

      <div className="form-field">
        <label htmlFor="booking-space">Space</label>
        <select id="booking-space" value={space} onChange={(e) => setSpace(e.target.value)}>
          <option value="">Choose a space</option>
          {SPACES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="form-field">
        <label htmlFor="booking-date">Date</label>
        <input
          id="booking-date"
          type="date"
          min={todayString()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="booking-start">Start time</label>
          <input
            id="booking-start"
            type="time"
            min={OPENS}
            max={CLOSES}
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="booking-end">End time</label>
          <input
            id="booking-end"
            type="time"
            min={OPENS}
            max={CLOSES}
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {confirmation && (
        <p className="form-success" role="status">
          {confirmation}
        </p>
      )}

      <button type="submit">Request booking</button>
    </form>
  );
}