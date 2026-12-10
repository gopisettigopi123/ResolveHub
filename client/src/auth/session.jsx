import { createContext, useContext, useEffect, useState } from 'react';
import { api, errorMessage } from '../api/client';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.data?.error?.code === 'UNAUTHENTICATED') setUser(null);
      return Promise.reject(error);
    });
    async function restoreSession() {
      try {
        const { data } = await api.get('/auth/me', { signal: controller.signal });
        if (!controller.signal.aborted) setUser(data.user);
      } catch (error) {
        if (!controller.signal.aborted && error.response?.status !== 401) {
          setError(errorMessage(error));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      controller.abort();
      api.interceptors.response.eject(interceptor);
    };
  }, []);

  async function signIn(credentials) {
    const { data } = await api.post('/auth/login', credentials);
    setUser(data.user);
    setError('');
  }

  async function signOut() {
    await api.post('/auth/logout');
    setUser(null);
  }

  return (
    <SessionContext.Provider value={{ user, loading, error, signIn, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
