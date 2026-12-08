import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { GuestRoute } from '@/components/guest-route';
import { LoadingScreen } from '@/components/loading-screen';
import { ProtectedRoute } from '@/components/protected-route';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { ThemeProvider } from '@/context/theme-context';
import { apiClient } from '@/lib/api';
import { ApplicationPage } from '@/pages/application-page';
import { SignInPage } from '@/pages/sign-in-page';
import { SignUpPage } from '@/pages/sign-up-page';

function RouteVisitTracker() {
  const location = useLocation();

  useEffect(() => {
    void apiClient.recordVisit({
      type: 'PAGE_VISIT',
      path: location.pathname,
    });
  }, [location.pathname]);

  return null;
}

function RootRedirect() {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return <LoadingScreen />;
  }

  return <Navigate to={isAuthenticated ? '/app' : '/signin'} replace />;
}

export function AppRoutes() {
  return (
    <>
      <RouteVisitTracker />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route
          path="/signin"
          element={
            <GuestRoute>
              <SignInPage />
            </GuestRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <GuestRoute>
              <SignUpPage />
            </GuestRoute>
          }
        />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <ApplicationPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
