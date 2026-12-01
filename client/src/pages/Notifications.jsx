import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const dateText = (value) => new Date(value).toLocaleString();

export default function Notifications() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const data = await api('/notifications', { token });
    setNotifications(data.notifications);
  }, [token]);

  useEffect(() => {
    load().catch((err) => setError(err.message));
    const refresh = () => load().catch((err) => setError(err.message));
    window.addEventListener('study-notification:new', refresh);
    return () => window.removeEventListener('study-notification:new', refresh);
  }, [load]);

  const markRead = async (id) => {
    try {
      await api(`/notifications/${id}/read`, { method: 'PATCH', token });
      setNotifications((items) => items.map((item) => item._id === id ? { ...item, readAt: new Date().toISOString() } : item));
      window.dispatchEvent(new Event('notifications:refresh'));
    } catch (err) { setError(err.message); }
  };

  const markAllRead = async () => {
    try {
      await api('/notifications/read-all', { method: 'PATCH', token });
      setNotifications((items) => items.map((item) => ({ ...item, readAt: new Date().toISOString() })));
      window.dispatchEvent(new Event('notifications:refresh'));
    } catch (err) { setError(err.message); }
  };

  const unread = notifications.some((item) => !item.readAt);
  return (
    <section className="card narrow-wide">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Notifications</h1>
        {unread && <button className="btn small" onClick={markAllRead}>Mark all read</button>}
      </div>
      {error && <p className="error">{error}</p>}
      {!error && notifications.length === 0 && <p>No notifications yet.</p>}
      <ul className="plain">
        {notifications.map((item) => (
          <li key={item._id} className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>{item.title}</b>
              {!item.readAt && <span className="badge">New</span>}
            </div>
            <p style={{ whiteSpace: 'pre-line' }}>{item.body}</p>
            <small>{dateText(item.createdAt)}</small>
            <div className="row" style={{ marginTop: 8 }}>
              {item.group && <Link className="btn small" to={`/groups/${item.group}`}>Open {item.groupTitle}</Link>}
              {!item.readAt && <button className="btn small" onClick={() => markRead(item._id)}>Mark read</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
