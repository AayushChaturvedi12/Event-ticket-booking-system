const BASE = import.meta.env.VITE_API_URL ?? '';
let token = sessionStorage.getItem('token');

export const setToken = (t) => {
  token = t;
  t ? sessionStorage.setItem('token', t) : sessionStorage.removeItem('token');
};

/** Thin fetch wrapper: JSON in/out, bearer token, errors carry the server message. */
async function request(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  register: (b) => request('POST', '/api/auth/register', b),
  login: (b) => request('POST', '/api/auth/login', b),
  events: () => request('GET', '/api/events'),
  search: (params) => request('GET', `/api/events/search?${new URLSearchParams(params)}`),
  createEvent: (b) => request('POST', '/api/events', b),
  updateEvent: (id, b) => request('PUT', `/api/events/${id}`, b),
  deleteEvent: (id) => request('DELETE', `/api/events/${id}`),
  addSeats: (id, seats) => request('POST', `/api/events/${id}/add-seats`, { seats }),
  book: (id, tickets) => request('POST', `/api/events/${id}/book`, { tickets }),
  myBookings: () => request('GET', '/api/bookings/me'),
  cancel: (id) => request('POST', `/api/bookings/${id}/cancel`),
};
