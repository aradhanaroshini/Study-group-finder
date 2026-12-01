import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, connectSocket } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const GOALS = ['Problem Set', 'Midterm Review', 'Lab Prep', 'General Study'];
const BUILDINGS = ['Library Floor 1', 'Library Floor 2', 'Library Floor 3', 'Student Union', 'Engineering Atrium', 'Campus Cafe', 'Off campus'];
const blankBeacon = { course: '', location: '', seatsOpen: 1, note: '', ttlMinutes: 60 };
const blankGroup = {
  title: '', courseCode: '', professor: '', goal: 'General Study', joinMode: 'instant',
  maxSpots: 6, startsAt: '', building: 'Library Floor 1', roomNote: '', onlineLink: '',
};

export default function Groups() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ course: '', goal: '', building: '', spotsOnly: false });
  const [groups, setGroups] = useState([]);
  const [beacons, setBeacons] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [showCreate, setShowCreate] = useState(false);
  const [groupForm, setGroupForm] = useState(blankGroup);
  const [beaconForm, setBeaconForm] = useState(blankBeacon);
  const [error, setError] = useState('');

  const loadGroups = useCallback(async () => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) qs.set(k, v === true ? '1' : v);
    });
    const data = await api(`/groups?${qs}`, { token });
    setGroups(data.groups);
  }, [filters, token]);
  const loadGroupsRef = useRef(loadGroups);
  useEffect(() => { loadGroupsRef.current = loadGroups; }, [loadGroups]);

  useEffect(() => {
    loadGroups().catch((err) => setError(err.message));
  }, [loadGroups]);

  // Beacons: initial list + live updates over Socket.io
  useEffect(() => {
    api('/beacons', { token }).then((d) => setBeacons(d.beacons)).catch(() => {});
    const socket = connectSocket(token);
    socket.on('beacon:new', (b) => setBeacons((prev) => [b, ...prev]));
    socket.on('beacon:removed', ({ id }) => setBeacons((prev) => prev.filter((b) => b._id !== id)));
    socket.on('group:moderation', () => loadGroupsRef.current().catch((err) => setError(err.message)));
    return () => socket.disconnect();
  }, [token]);

  // Tick every 30s so expiry countdowns and expired beacons update
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const liveBeacons = beacons.filter((b) => new Date(b.expiresAt) > now);

  const postBeacon = async (e) => {
    e.preventDefault();
    try {
      await api('/beacons', { method: 'POST', body: beaconForm, token });
      setBeaconForm(blankBeacon);
    } catch (err) {
      setError(err.message);
    }
  };

  const createGroup = async (e) => {
    e.preventDefault();
    setError('');
    const { building, roomNote, ...rest } = groupForm;
    try {
      const data = await api('/groups', {
        method: 'POST',
        token,
        body: {
          ...rest,
          startsAt: rest.startsAt ? new Date(rest.startsAt).toISOString() : undefined,
          location: { building, roomNote },
        },
      });
      navigate(`/groups/${data.group._id}`, { state: data.joinCode ? { joinCode: data.joinCode } : undefined });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Studying Now</h2>
          <small>Live beacons from students on campus</small>
        </div>
        {liveBeacons.length === 0 && <p>No live beacons right now.</p>}
        {liveBeacons.map((b) => (
          <div key={b._id} className="banner">
            <b>{b.author?.nickname}</b> ({'@'}{b.author?.username}): {b.note || 'Studying'}{' '}
            {b.course && <span className="badge">{b.course}</span>}
            <span className="badge">{b.location}</span>
            <span className="badge">{b.seatsOpen} seats open</span>
            <small>expires in {Math.max(0, Math.round((new Date(b.expiresAt) - now) / 60000))} min</small>
          </div>
        ))}
        <form onSubmit={postBeacon} className="row">
          <input placeholder="Course (CS 101)" value={beaconForm.course}
            onChange={(e) => setBeaconForm({ ...beaconForm, course: e.target.value })} />
          <input placeholder="Where (Library 2nd Floor)" value={beaconForm.location} required
            onChange={(e) => setBeaconForm({ ...beaconForm, location: e.target.value })} />
          <input type="number" min="0" style={{ width: 90 }} value={beaconForm.seatsOpen}
            onChange={(e) => setBeaconForm({ ...beaconForm, seatsOpen: Number(e.target.value) })} />
          <input placeholder="What are you studying?" value={beaconForm.note}
            onChange={(e) => setBeaconForm({ ...beaconForm, note: e.target.value })} />
          <button className="btn" type="submit">Post beacon</button>
        </form>
      </section>

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Study groups</h2>
          <button className="btn primary" onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? 'Close' : 'New group'}
          </button>
        </div>

        <div className="row">
          <input placeholder="Course code" value={filters.course}
            onChange={(e) => setFilters({ ...filters, course: e.target.value })} />
          <select value={filters.goal} onChange={(e) => setFilters({ ...filters, goal: e.target.value })}>
            <option value="">Any goal</option>
            {GOALS.map((g) => <option key={g}>{g}</option>)}
          </select>
          <select value={filters.building} onChange={(e) => setFilters({ ...filters, building: e.target.value })}>
            <option value="">Any location</option>
            {BUILDINGS.map((b) => <option key={b}>{b}</option>)}
          </select>
          <label className="row">
            <input type="checkbox" checked={filters.spotsOnly}
              onChange={(e) => setFilters({ ...filters, spotsOnly: e.target.checked })} />
            Spots available
          </label>
        </div>

        {showCreate && (
          <form onSubmit={createGroup} className="stack card" style={{ marginTop: 16 }}>
            <input placeholder="Group title" required value={groupForm.title}
              onChange={(e) => setGroupForm({ ...groupForm, title: e.target.value })} />
            <div className="row">
              <input placeholder="Course code (CS 101)" required value={groupForm.courseCode}
                onChange={(e) => setGroupForm({ ...groupForm, courseCode: e.target.value })} />
              <input placeholder="Professor" value={groupForm.professor}
                onChange={(e) => setGroupForm({ ...groupForm, professor: e.target.value })} />
              <select value={groupForm.goal} onChange={(e) => setGroupForm({ ...groupForm, goal: e.target.value })}>
                {GOALS.map((g) => <option key={g}>{g}</option>)}
              </select>
              <select value={groupForm.joinMode} onChange={(e) => setGroupForm({ ...groupForm, joinMode: e.target.value })}>
                <option value="instant">Instant join</option>
                <option value="request">Request to join</option>
              </select>
            </div>
            <div className="row">
              <input type="datetime-local" value={groupForm.startsAt}
                onChange={(e) => setGroupForm({ ...groupForm, startsAt: e.target.value })} />
              <input type="number" min="2" max="50" value={groupForm.maxSpots} style={{ width: 90 }}
                onChange={(e) => setGroupForm({ ...groupForm, maxSpots: Number(e.target.value) })} />
              <select value={groupForm.building} onChange={(e) => setGroupForm({ ...groupForm, building: e.target.value })}>
                {BUILDINGS.map((b) => <option key={b}>{b}</option>)}
              </select>
              <input placeholder="Room / table note" value={groupForm.roomNote}
                onChange={(e) => setGroupForm({ ...groupForm, roomNote: e.target.value })} />
            </div>
            {groupForm.building === 'Off campus' && (
              <p className="banner">Safety: when possible, pick a public campus space. Meet in a public place and tell a friend where you are.</p>
            )}
            <input placeholder="Online fallback link (Zoom / Meet / whiteboard), optional" value={groupForm.onlineLink}
              onChange={(e) => setGroupForm({ ...groupForm, onlineLink: e.target.value })} />
            <button className="btn primary" type="submit">Create group</button>
          </form>
        )}

        {error && <p className="error">{error}</p>}

        <div className="cards" style={{ marginTop: 16 }}>
          {groups.map((g) => (
            <Link key={g._id} to={`/groups/${g._id}`} className="card group-card">
              <h3>{g.title}</h3>
              <p><span className="badge">{g.courseCode}</span><span className="badge">{g.goal}</span></p>
              <p>{g.location?.building}{g.location?.roomNote ? ` · ${g.location.roomNote}` : ''}</p>
              <p>{g.startsAt ? new Date(g.startsAt).toLocaleString() : 'Time TBD'}</p>
              <p>
                Hosted by <b>{g.host?.nickname}</b> <small>@{g.host?.username}</small>
              </p>
              <p><b>{g.spotsLeft}</b> of {g.maxSpots} spots left · {g.joinMode === 'instant' ? 'Instant join' : 'Request to join'}</p>
            </Link>
          ))}
          {groups.length === 0 && <p>No groups match these filters yet.</p>}
        </div>
      </section>
    </>
  );
}
