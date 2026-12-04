import client from './client';

// The Go API wraps every payload as { success, data, error }.
const unwrap = (res) => res.data?.data ?? res.data;

/** Human-readable message from an axios error, for toasts and form errors. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.error || err?.message || fallback;
}

export const authAPI = {
  register: (data) => client.post('/auth/register', data).then(unwrap),
  login: (data) => client.post('/auth/login', data).then(unwrap),
  google: (idToken) => client.post('/auth/google', { id_token: idToken }).then(unwrap),
  getMe: () => client.get('/auth/me').then(unwrap),
  updateMe: (data) => client.patch('/auth/me', data).then(unwrap),
  changePassword: (data) => client.post('/auth/change-password', data).then(unwrap),
};

export const tasksAPI = {
  list: (params) => client.get('/tasks', { params }).then(unwrap),
  create: (data) => client.post('/tasks', data).then(unwrap),
  update: (id, data) => client.patch(`/tasks/${id}`, data).then(unwrap),
  remove: (id) => client.delete(`/tasks/${id}`).then(unwrap),
  complete: (id) => client.post(`/tasks/${id}/complete`).then(unwrap),
  quickCapture: (data) => client.post('/tasks/quick-capture', data).then(unwrap),
};

export const habitsAPI = {
  list: () => client.get('/habits').then(unwrap),
  create: (data) => client.post('/habits', data).then(unwrap),
  remove: (id) => client.delete(`/habits/${id}`).then(unwrap),
  toggleToday: (id) => client.post(`/habits/${id}/checkin`, {}).then(unwrap),
};

export const focusAPI = {
  start: (data) => client.post('/focus/sessions', data).then(unwrap),
  finish: (id, data) => client.patch(`/focus/sessions/${id}`, data).then(unwrap),
  stats: () => client.get('/focus/stats').then(unwrap),
};

export const analyticsAPI = {
  overview: () => client.get('/analytics/overview').then(unwrap),
  trends: (days) => client.get('/analytics/trends', { params: { days } }).then(unwrap),
};
