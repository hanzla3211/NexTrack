import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { ThemeProvider } from './ThemeContext';
import Sidebar  from './components/Sidebar';
import TopBar   from './components/TopBar';
import Login    from './pages/Login';
import Register from './pages/Register';
import Overview from './pages/Overview';
import Sessions from './pages/Sessions';
import SessionDetail from './pages/SessionDetail';
import Events   from './pages/Events';
import Orders   from './pages/Orders';
import Visitors from './pages/Visitors';
import VisitorDetail from './pages/VisitorDetail';
import Settings from './pages/Settings';
import Account  from './pages/Account';

function ProtectedLayout() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <TopBar />
        <Outlet />
      </main>
    </div>
  );
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login"    element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
            <Route element={<ProtectedLayout />}>
              <Route path="/"              element={<Overview />} />
              <Route path="/visitors"       element={<Visitors />} />
              <Route path="/visitors/:id"   element={<VisitorDetail />} />
              <Route path="/sessions"      element={<Sessions />} />
              <Route path="/sessions/:id"  element={<SessionDetail />} />
              <Route path="/events"        element={<Events />} />
              <Route path="/orders"        element={<Orders />} />
              <Route path="/settings"      element={<Settings />} />
              <Route path="/account"       element={<Account />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
