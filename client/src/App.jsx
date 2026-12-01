import { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Groups from './pages/Groups.jsx';
import GroupDetail from './pages/GroupDetail.jsx';
import Profile from './pages/Profile.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Notifications from './pages/Notifications.jsx';
import { api, connectSocket } from './api.js';


function NotificationNav() {
  const { user, token } = useAuth();
  const signedIn = Boolean(user);
  const [unreadCount, setUnreadCount] = useState(0);
  const refresh = useCallback(async () => {
    if (!token || !signedIn) return;
    try {
      const data = await api('/notifications', { token });
      setUnreadCount(data.unreadCount);
    } catch { /* the page will show the API error if the inbox is opened */ }
  }, [token, signedIn]);

  useEffect(() => {
    if (!signedIn) { setUnreadCount(0); return; }
    refresh();
    const socket = connectSocket(token);
    socket.on('notification:new', () => {
      setUnreadCount((count) => count + 1);
      window.dispatchEvent(new Event('study-notification:new'));
    });
    const refreshListener = () => refresh();
    window.addEventListener('notifications:refresh', refreshListener);
    return () => {
      socket.disconnect();
      window.removeEventListener('notifications:refresh', refreshListener);
    };
  }, [token, signedIn, refresh]);

  if (!signedIn) return null;
  return <Link to="/notifications">Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}</Link>;
}

function RequireAdmin({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="card">Loading...</p>;
  if (!user) return <Navigate to="/admin/login" replace />;
  return user.role === 'admin' ? children : <Navigate to="/" replace />;
}

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="card">Loading...</p>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">Study Group Finder</Link>
        <nav className="row">
          {user ? (
            <>
              <Link to="/">Groups</Link>
              <NotificationNav />
              <Link to="/profile">{user.role === 'admin' ? 'Moderator profile' : `@${user.username}`}</Link>
              {user.role === 'admin' ? <Link to="/admin">Admin</Link> : <Link to="/admin/login">Admin login</Link>}
              <button
                className="btn small"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/register">Sign up</Link>
              <Link to="/admin/login">Admin</Link>
            </>
          )}
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<RequireAuth><Groups /></RequireAuth>} />
          <Route path="/groups/:id" element={<RequireAuth><GroupDetail /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
          <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
