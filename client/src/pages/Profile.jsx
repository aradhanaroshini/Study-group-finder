import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const STYLES = ['Quiet Co-working', 'Whiteboard Problem-Solving', 'Flashcard Quizzing', 'Exam Prep'];

export default function Profile() {
  const { user, token, setUser } = useAuth();
  const [form, setForm] = useState({
    nickname: user.nickname || '',
    legalName: user.legalName || '',
    hideLegalName: user.hideLegalName ?? true,
    bio: user.bio || '',
    major: user.major || '',
    gradYear: user.gradYear || '',
    courses: (user.courses || []).join(', '),
    studyStyles: user.studyStyles || [],
    emailNotifications: user.emailNotifications !== false,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const toggleStyle = (style) =>
    setForm((f) => ({
      ...f,
      studyStyles: f.studyStyles.includes(style)
        ? f.studyStyles.filter((s) => s !== style)
        : [...f.studyStyles, style],
    }));

  const save = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const data = await api('/auth/profile', {
        method: 'PUT',
        token,
        body: {
          ...form,
          gradYear: Number(form.gradYear) || undefined,
          courses: form.courses.split(',').map((c) => c.trim()).filter(Boolean),
        },
      });
      setUser(data.user);
      setMessage('Profile saved');
    } catch (err) {
      setError(err.message);
    }
  };

  const reliable = user.sessionsAttended >= 5;

  if (user.role === 'admin') {
    return (
      <section className="card narrow-wide">
        <h1>Moderator profile</h1>
        <p><b>Username:</b> @{user.username}</p>
        <p><b>Account:</b> Administrator</p>
        <p><b>Email:</b> {user.email}</p>
        <p>This account moderates study groups and live study beacons.</p>
        <Link className="btn primary" to="/admin">Open moderation dashboard</Link>
      </section>
    );
  }

  return (
    <section className="card narrow-wide">
      <h1>@{user.username}</h1>
      <p>
        <span className="badge">Sessions attended: {user.sessionsAttended}</span>
        <span className="badge">{reliable ? 'Reliable partner' : 'Newcomer'}</span>
      </p>

      <form onSubmit={save} className="stack">
        <input placeholder="Nickname" value={form.nickname}
          onChange={(e) => setForm({ ...form, nickname: e.target.value })} />
        <input placeholder="Full legal name" value={form.legalName}
          onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
        <label className="row">
          <input type="checkbox" checked={form.hideLegalName}
            onChange={(e) => setForm({ ...form, hideLegalName: e.target.checked })} />
          Hide my legal name everywhere (members still see it only if I turn this off)
        </label>
        <textarea rows={3} placeholder="Bio" value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        <div className="row">
          <input placeholder="Major" value={form.major}
            onChange={(e) => setForm({ ...form, major: e.target.value })} />
          <input placeholder="Graduation year" type="number" value={form.gradYear}
            onChange={(e) => setForm({ ...form, gradYear: e.target.value })} />
        </div>
        <input placeholder="Enrolled courses (CS 101, MA 204)" value={form.courses}
          onChange={(e) => setForm({ ...form, courses: e.target.value })} />
        <label className="row">
          <input type="checkbox" checked={form.emailNotifications}
            onChange={(e) => setForm({ ...form, emailNotifications: e.target.checked })} />
          Email me about group changes and host reminders
        </label>
        <fieldset className="stack">
          <legend>Study style</legend>
          {STYLES.map((s) => (
            <label key={s} className="row">
              <input type="checkbox" checked={form.studyStyles.includes(s)} onChange={() => toggleStyle(s)} />
              {s}
            </label>
          ))}
        </fieldset>
        {message && <p className="ok">{message}</p>}
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit">Save profile</button>
      </form>
    </section>
  );
}
