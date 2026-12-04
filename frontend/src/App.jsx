import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './components/ErrorBoundary';
import AppLayout from './components/layout/AppLayout';
import QuickCapture from './components/tasks/QuickCapture';
import { Spinner } from './components/ui';
import { queryClient } from './lib/queryClient';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Register from './pages/Register';
import Today from './pages/Today';
import Tasks from './pages/Tasks';
import Habits from './pages/Habits';
import Focus from './pages/Focus';
import Settings from './pages/Settings';
import useAuthStore from './stores/authStore';

// Recharts is large; load Analytics only when it is opened.
const Analytics = lazy(() => import('./pages/Analytics'));


function RequireAuth({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? <Navigate to="/today" replace /> : children;
}

function PageFallback() {
  return (
    <div className="flex justify-center py-24 text-muted">
      <Spinner />
    </div>
  );
}

export default function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <HelmetProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<GuestOnly><LandingPage /></GuestOnly>} />
              <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
              <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

              <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
                <Route path="/today" element={<Today />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/habits" element={<Habits />} />
                <Route path="/focus" element={<Focus />} />
                <Route
                  path="/analytics"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <Analytics />
                    </Suspense>
                  }
                />
                <Route path="/settings" element={<Settings />} />
              </Route>

              {/* Old URLs */}
              <Route path="/dashboard" element={<Navigate to="/today" replace />} />
              <Route path="/welcome" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to={isAuthenticated ? '/today' : '/'} replace />} />
            </Routes>
            {isAuthenticated && <QuickCapture />}
            <Toaster
              position="bottom-center"
              toastOptions={{
                className: '!bg-surface !text-fg !border !border-line !text-sm !shadow-lg',
                success: { iconTheme: { primary: 'var(--brand)', secondary: 'var(--on-brand)' } },
              }}
            />
          </BrowserRouter>
        </HelmetProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
