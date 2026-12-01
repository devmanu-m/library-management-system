// The backend address comes from client/.env
export const API_URL = import.meta.env.VITE_API_URL;

// One helper for every JSON request. It adds the JWT when one is given,
// and turns error responses into Error objects with a readable message.
export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Some responses have no body
  }

  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join('. ')
      : data?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}