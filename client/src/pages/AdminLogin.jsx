import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminLogin() {
  const { user, saveSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const session = await api('/auth/login', { method: 'POST', body: form });
      if (session.user.role !== 'admin') throw new Error('This account does not have administrator access.');
      saveSession(session.token, session.user);
      navigate('/admin');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="card narrow">
      <h1>Admin login</h1>
      <p>Use the administrator account created by the server setup command.</p>
      <form onSubmit={submit} className="stack">
        <input type="email" placeholder="Admin campus email" autoComplete="username" required
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input type="password" placeholder="Password" autoComplete="current-password" required
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit">Log in as admin</button>
      </form>
    </section>
  );
}
