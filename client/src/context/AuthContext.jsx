import { createContext, useContext, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('kalasetu-user')) || null; } catch { return null; }
  });

  async function signIn(credentials) {
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(credentials) });
    localStorage.setItem('kalasetu-token', result.token);
    localStorage.setItem('kalasetu-user', JSON.stringify(result.user));
    setUser(result.user);
    return result.user;
  }

  async function signUp(details) {
    const result = await api('/auth/register', { method: 'POST', body: JSON.stringify(details) });
    localStorage.setItem('kalasetu-token', result.token);
    localStorage.setItem('kalasetu-user', JSON.stringify(result.user));
    setUser(result.user);
    return result.user;
  }

  function signOut() {
    localStorage.removeItem('kalasetu-token');
    localStorage.removeItem('kalasetu-user');
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, signIn, signUp, signOut }}>{children}</AuthContext.Provider>;
}
