const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

// Small fetch wrapper keeps all network calls and error messages consistent.
export async function api(path, options = {}) {
  const token = localStorage.getItem('kalasetu-token');
  const isFormData = options.body instanceof FormData;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      // Let the browser set the multipart boundary for uploaded files.
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}

export const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
