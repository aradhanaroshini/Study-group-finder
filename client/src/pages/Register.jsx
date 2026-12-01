import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const blankForm = { username: '', email: '', password: '', nickname: '', legalName: '' };

export default function Register() {
  const { saveSession } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState('form'); // 'form' -> 'verify'
  const [form, setForm] = useState(blankForm);
  const [availability, setAvailability] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  // Real-time @username availability (debounced)
  useEffect(() => {
    if (!form.username) return setAvailability(null);
    const timer = setTimeout(() => {
      api(`/auth/check-username?username=${encodeURIComponent(form.username)}`)
        .then(setAvailability)
        .catch(() => setAvailability(null));
    }, 400);
    return () => clearTimeout(timer);
  }, [form.username]);

  const register = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/auth/register', { method: 'POST', body: form });
      setStep('verify');
    } catch (err) {
      setError(err.message);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await api('/auth/verify', { method: 'POST', body: { email: form.email, code } });
      saveSession(data.token, data.user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  };

  if (step === 'verify') {
    return (
      <section className="card narrow">
        <h1>Check your campus email</h1>
        <p>We sent a 6-digit code to <b>{form.email}</b>. (In development it prints in the server console.)</p>
        <form onSubmit={verify} className="stack">
          <input
            placeholder="6-digit code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          {error && <p className="error">{error}</p>}
          <button className="btn primary" type="submit">Verify</button>
        </form>
      </section>
    );
  }

  return (
    <section className="card narrow">
      <h1>Create account</h1>
      <form onSubmit={register} className="stack">
        <input
          placeholder="@username (e.g. arjun_cs27)"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })}
          required
        />
        {availability && (
          <small className={availability.available ? 'ok' : 'error'}>
            {availability.available ? `@${form.username} is free` : availability.reason || 'Already taken'}
          </small>
        )}
        <input
          type="email"
          placeholder="Campus email (.edu / .ac.in)"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
        <input
          type="password"
          placeholder="Password (8+ characters)"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <input
          placeholder="Nickname shown to others (e.g. Ace)"
          value={form.nickname}
          onChange={(e) => setForm({ ...form, nickname: e.target.value })}
        />
        <input
          placeholder="Full legal name (kept private by default)"
          value={form.legalName}
          onChange={(e) => setForm({ ...form, legalName: e.target.value })}
        />
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit" disabled={availability?.available === false}>
          Send verification code
        </button>
      </form>
    </section>
  );
}
