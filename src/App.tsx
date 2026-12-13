import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './modules/auth/AuthContext';

const LandingPage = lazy(() =>
  import('./modules/landing/LandingPage').then(m => ({ default: m.LandingPage }))
);
const AuthPage = lazy(() =>
  import('./modules/auth/AuthPage').then(m => ({ default: m.AuthPage }))
);
const DashboardPage = lazy(() =>
  import('./modules/dashboard/DashboardPage').then(m => ({
    default: m.DashboardPage
  }))
);
const RentPage = lazy(() =>
  import('./modules/rent/RentPage').then(m => ({ default: m.RentPage }))
);
const AdminDashboard = lazy(() =>
  import('./modules/admin/AdminDashboard').then(m => ({
    default: m.AdminDashboard
  }))
);
const PaymentPage = lazy(() =>
  import('./modules/payments/PaymentPage').then(m => ({ default: m.PaymentPage }))
);
const MaintenancePage = lazy(() =>
  import('./modules/maintenance/MaintenancePage').then(m => ({
    default: m.MaintenancePage
  }))
);

export function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="full-center">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <>
      <Suspense
        fallback={
          <div className="full-center">
            <div className="spinner" />
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/auth"
            element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />}
          />
          <Route
            path="/dashboard"
            element={
              user ? (
                user.role === 'admin' ? (
                  <Navigate to="/admin" replace />
                ) : (
                  <DashboardPage />
                )
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />
          <Route
            path="/rent/:propertyId"
            element={user ? <RentPage /> : <Navigate to="/auth" replace />}
          />
          <Route
            path="/admin"
            element={
              user?.role === 'admin' ? (
                <AdminDashboard />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/pay-rent"
            element={
              user?.role === 'tenant' ? (
                <PaymentPage />
              ) : (
                <Navigate to="/dashboard" replace />
              )
            }
          />
          <Route
            path="/maintenance"
            element={user ? <MaintenancePage /> : <Navigate to="/dashboard" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

