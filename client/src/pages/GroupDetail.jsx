import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { api, connectSocket } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 8:00 to 21:00
const BUILDINGS = ['Library Floor 1', 'Library Floor 2', 'Library Floor 3', 'Student Union', 'Engineering Atrium', 'Campus Cafe', 'Off campus'];
const localDateTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};
const STYLES_LINE = (list = []) => list.join(', ') || 'No style set';

export default function GroupDetail() {
  const { id } = useParams();
  const location = useLocation();
  const { token, user } = useAuth();
  const socketRef = useRef(null);

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [chatStatus, setChatStatus] = useState('connecting');
  const [online, setOnline] = useState([]);
  const [draft, setDraft] = useState('');
  const [mySlots, setMySlots] = useState(new Set());
  const [announcement, setAnnouncement] = useState('');
  const [joinCode, setJoinCode] = useState(location.state?.joinCode || '');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [reminderMessage, setReminderMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', startsAt: '', building: 'Library Floor 1', roomNote: '', onlineLink: '' });
  const [resource, setResource] = useState({ title: '', url: '', kind: 'Other' });
  const [attendance, setAttendance] = useState(new Set());

  const load = useCallback(async () => {
    const d = await api(`/groups/${id}`, { token });
    setData(d);
    setAnnouncement(d.group.pinnedAnnouncement || '');
    setEditForm({
      title: d.group.title || '',
      startsAt: localDateTime(d.group.startsAt),
      building: d.group.location?.building || 'Library Floor 1',
      roomNote: d.group.location?.roomNote || '',
      onlineLink: d.group.onlineLink || '',
    });
    setMySlots(new Set(
      d.group.availability.filter((a) => String(a.user) === String(user._id)).map((a) => `${a.day}-${a.hour}`)
    ));
    setAttendance(new Set(d.group.members.filter((m) => m.attended).map((m) => String(m._id))));
  }, [id, token, user]);

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [load]);

  const isMember = !!data?.viewer?.isMember;
  const isHost = !!data?.viewer?.isHost;

  // Real-time chat: join the room once a member, keep presence and announcements in sync
  useEffect(() => {
    if (!isMember) return;
    const socket = connectSocket(token);
    socketRef.current = socket;

    setChatStatus('connecting');
    socket.on('connect', () => {
      socket.emit('group:join', { groupId: id }, (res) => {
        if (res?.error) {
          setChatStatus('unavailable');
          return setError(res.error);
        }
        setMessages(res.history || []);
        setOnline(res.online || []);
        setChatStatus('connected');
      });
    });
    socket.on('connect_error', (err) => {
      setChatStatus('unavailable');
      setError(`Chat connection failed: ${err.message}`);
    });
    socket.on('group:message', (m) => {
      if (String(m.group) === id) setMessages((prev) => [...prev, m]);
    });
    socket.on('group:presence', ({ groupId, list }) => {
      if (groupId === id) setOnline(list);
    });
    socket.on('group:announcement', ({ groupId, text }) => {
      if (groupId === id) setAnnouncement(text);
    });
    socket.on('group:moderation', ({ groupId, status }) => {
      if (groupId !== id || status === 'active') return;
      setChatStatus('unavailable');
      setError('This group is unavailable while it is under moderation.');
      socket.disconnect();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setChatStatus('connecting');
    };
  }, [id, isMember, token]);

  useEffect(() => {
    if (data?.group?.whatsappStatus !== 'creating') return;
    const timer = setInterval(() => {
      api(`/groups/${id}`, { token }).then(setData).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [data?.group?.whatsappStatus, id, token]);

  const act = async (fn) => {
    setError('');
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const join = () => act(() => api(`/groups/${id}/join`, {
    method: 'POST', token, body: data?.group?.joinMode === 'request' ? { joinCode: joinCodeInput } : {},
  }));
  const leave = () => act(() => api(`/groups/${id}/leave`, { method: 'POST', token }));
  const decide = (uid, approve) =>
    act(() => api(`/groups/${id}/requests/${uid}`, { method: 'POST', body: { approve }, token }));
  const saveAnnouncement = () =>
    act(() => api(`/groups/${id}`, { method: 'PUT', body: { pinnedAnnouncement: announcement }, token }));
  const saveGroupDetails = async (e) => {
    e.preventDefault();
    const { building, roomNote, startsAt, ...rest } = editForm;
    await act(() => api(`/groups/${id}`, {
      method: 'PUT', token,
      body: { ...rest, startsAt: startsAt ? new Date(startsAt).toISOString() : null, location: { building, roomNote } },
    }));
    setShowEdit(false);
  };
  const createWhatsApp = () => act(() => api(`/groups/${id}/whatsapp`, { method: 'POST', token }));
  const generateJoinCode = async () => {
    setError('');
    try {
      const result = await api(`/groups/${id}/join-code`, { method: 'POST', token });
      setJoinCode(result.joinCode);
    } catch (err) { setError(err.message); }
  };
  const sendReminder = async () => {
    setError('');
    setNotice('');
    try {
      const result = await api(`/groups/${id}/reminders`, {
        method: 'POST', token, body: { message: reminderMessage },
      });
      setNotice(result.message);
      setReminderMessage('');
    } catch (err) { setError(err.message); }
  };
  const addResource = (e) => {
    e.preventDefault();
    act(async () => {
      await api(`/groups/${id}/resources`, { method: 'POST', body: resource, token });
      setResource({ title: '', url: '', kind: 'Other' });
    });
  };
  const removeResource = (rid) =>
    act(() => api(`/groups/${id}/resources/${rid}`, { method: 'DELETE', token }));
  const saveAvailability = () => {
    const slots = [...mySlots].map((k) => {
      const [day, hour] = k.split('-').map(Number);
      return { day, hour };
    });
    act(() => api(`/groups/${id}/availability`, { method: 'PUT', body: { slots }, token }));
  };
  const saveAttendance = () =>
    act(() => api(`/groups/${id}/attendance`, { method: 'POST', body: { userIds: [...attendance] }, token }));

  const toggleSlot = (key) =>
    setMySlots((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  const toggleAttendance = (uid) =>
    setAttendance((prev) => {
      const next = new Set(prev);
      next.has(uid) ? next.delete(uid) : next.add(uid);
      return next;
    });

  const sendMessage = (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !socketRef.current) return;
    socketRef.current.emit('group:message', { groupId: id, body }, (res) => {
      if (res?.error) setError(res.error);
    });
    setDraft('');
  };

  const downloadIcs = async () => {
    const res = await fetch(`/api/groups/${id}/ics`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return setError('Could not create the calendar file');
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = `study-${id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reportUser = async (username) => {
    const details = window.prompt(`Why are you reporting @${username}?`);
    if (!details) return;
    await act(() => api('/reports', { method: 'POST', body: { targetUsername: username, reason: 'Other', details }, token }));
    window.alert('Report sent. Thanks for keeping the group safe.');
  };
  const blockUser = (username) =>
    act(() => api(`/reports/block/${username}`, { method: 'POST', token }));

  // How many members are free at each hour (drives the grid shading)
  const counts = useMemo(() => {
    const c = {};
    (data?.group.availability || []).forEach((a) => {
      const k = `${a.day}-${a.hour}`;
      c[k] = (c[k] || 0) + 1;
    });
    return c;
  }, [data]);

  if (!data) return <p className="card">{error || 'Loading...'}</p>;

  const { group, viewer } = data;
  const accepted = group.members.filter((m) => m.status === 'member');
  const pending = group.members.filter((m) => m.status === 'pending');
  const onlineIds = new Set(online.map((o) => String(o.id)));
  const spotsLeft = group.maxSpots - accepted.length;

  // @mentions are highlighted in chat
  const renderBody = (text) =>
    text.split(/(@[a-z0-9_]{3,20})/i).map((part, i) =>
      /^@/.test(part) ? <span key={i} className="mention">{part}</span> : part
    );

  return (
    <>
      {error && <p className="error card">{error}</p>}

      <section className="card">
        <h1>{group.title}</h1>
        <p>
          <span className="badge">{group.courseCode}</span>
          <span className="badge">{group.goal}</span>
          {group.professor && <span className="badge">Prof. {group.professor}</span>}
          <span className="badge">{group.joinMode === 'instant' ? 'Instant join' : 'Request to join'}</span>
        </p>
        {group.location?.isOffCampus && (
          <p className="banner">Safety: this is an off-campus spot. Prefer public places and let someone know where you are.</p>
        )}
        <p>
          <b>Where:</b> {group.location?.building}{group.location?.roomNote ? ` · ${group.location.roomNote}` : ''}
        </p>
        <p><b>When:</b> {group.startsAt ? new Date(group.startsAt).toLocaleString() : 'Not scheduled yet'}</p>
        <p><b>Spots:</b> {spotsLeft} of {group.maxSpots} left</p>
        {group.onlineLink && isMember && (
          <p><b>Online:</b> <a href={group.onlineLink} target="_blank" rel="noreferrer">{group.onlineLink}</a></p>
        )}

        <div className="row">
          {!isMember && !viewer.isPending && group.joinMode === 'instant' && <button className="btn primary" onClick={join}>Join group</button>}
          {!isMember && !viewer.isPending && group.joinMode === 'request' && (
            <span className="row">
              <input placeholder="Group request code" autoComplete="off" value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())} />
              <button className="btn primary" onClick={join}>Request to join</button>
            </span>
          )}
          {viewer.isPending && <span className="badge">Request sent, waiting for the host</span>}
          {isMember && !isHost && <button className="btn danger small" onClick={leave}>Leave group</button>}
          {isMember && group.startsAt && (
            <button className="btn small" onClick={downloadIcs}>Download .ics invite</button>
          )}
          {isHost && <button className="btn small" onClick={() => setShowEdit((v) => !v)}>{showEdit ? 'Close edit' : 'Edit details'}</button>}
        </div>
        {isHost && group.joinMode === 'request' && (
          <div className="banner">
            <b>Request-to-join code</b>
            {joinCode ? (
              <p>Share this code with students you want to allow to request access: <code>{joinCode}</code>{' '}
                <button type="button" className="btn small" onClick={() => navigator.clipboard?.writeText(joinCode)}>Copy</button>
              </p>
            ) : <p>The code is shown only when generated. Generate a new code if you need to share one.</p>}
            <button type="button" className="btn small" onClick={generateJoinCode}>
              {joinCode ? 'Replace request code' : 'Generate request code'}
            </button>
          </div>
        )}
        {showEdit && isHost && (
          <form className="stack card" onSubmit={saveGroupDetails}>
            <h3>Edit group details</h3>
            <input required maxLength={100} placeholder="Group title" value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
            <div className="row">
              <input type="datetime-local" value={editForm.startsAt}
                onChange={(e) => setEditForm({ ...editForm, startsAt: e.target.value })} />
              <select value={editForm.building} onChange={(e) => setEditForm({ ...editForm, building: e.target.value })}>
                {BUILDINGS.map((building) => <option key={building}>{building}</option>)}
              </select>
              <input placeholder="Room / table note" value={editForm.roomNote}
                onChange={(e) => setEditForm({ ...editForm, roomNote: e.target.value })} />
            </div>
            <input placeholder="Online fallback link (optional)" value={editForm.onlineLink}
              onChange={(e) => setEditForm({ ...editForm, onlineLink: e.target.value })} />
            <button className="btn primary" type="submit">Save changes and notify members</button>
          </form>
        )}
        <section className="banner">
          <b>WhatsApp group</b>{' '}
          {group.whatsappInviteLink ? (
            <a className="btn small" href={group.whatsappInviteLink} target="_blank" rel="noreferrer">Join WhatsApp group</a>
          ) : group.whatsappStatus === 'creating' ? (
            <span>Creating group and waiting for its invite link…</span>
          ) : isHost ? (
            <button className="btn small" onClick={createWhatsApp} disabled={accepted.length > 8 || group.whatsappStatus === 'ready'}>
              Create WhatsApp group
            </button>
          ) : (
            <span>Host has not created the WhatsApp group yet.</span>
          )}
          <p><small>Requires Meta WhatsApp Groups API access for an Official Business Account; maximum 8 participants.</small></p>
        </section>
      </section>

      {isHost && (
        <section className="card">
          <h2>Send a reminder</h2>
          <p>Send an in-app notification to all accepted members. Members who enabled email notifications also receive an email when SMTP is configured.</p>
          <div className="stack">
            <textarea rows={2} maxLength={500} placeholder="Optional message from the host" value={reminderMessage}
              onChange={(e) => setReminderMessage(e.target.value)} />
            <button className="btn primary" disabled={accepted.length < 2} onClick={sendReminder}>Send reminder to members</button>
            {accepted.length < 2 && <small>At least one other accepted member is needed.</small>}
            {notice && <p className="ok">{notice}</p>}
          </div>
        </section>
      )}

      <div className="two-col">
        <section className="card">
          <h2>Announcement</h2>
          {isHost ? (
            <>
              <textarea rows={3} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} />
              <button className="btn small" onClick={saveAnnouncement}>Pin announcement</button>
            </>
          ) : (
            <p>{group.pinnedAnnouncement || 'No announcement yet.'}</p>
          )}
        </section>

        <section className="card">
          <h2>Members ({accepted.length})</h2>
          <ul className="plain">
            {accepted.map((m) => (
              <li key={m._id} className="member-row">
                <span className={onlineIds.has(String(m._id)) ? 'online' : 'offline'}>●</span>{' '}
                <b>{m.nickname}</b> <small>@{m.username}</small>
                {m.legalName && <small> ({m.legalName})</small>}{' '}
                <span className="badge">{m.sessionsAttended} attended</span>
                <small>{STYLES_LINE(m.studyStyles)}</small>
                {m._id !== user._id && isMember && (
                  <span className="row">
                    <button className="btn small" onClick={() => reportUser(m.username)}>Report</button>
                    <button className="btn small danger" onClick={() => blockUser(m.username)}>Block</button>
                  </span>
                )}
              </li>
            ))}
          </ul>

          {isHost && pending.length > 0 && (
            <>
              <h3>Join requests</h3>
              <ul className="plain">
                {pending.map((m) => (
                  <li key={m._id} className="member-row">
                    <b>{m.nickname}</b> <small>@{m.username}</small> <small>{STYLES_LINE(m.studyStyles)}</small>
                    <span className="row">
                      <button className="btn small primary" onClick={() => decide(m._id, true)}>Approve</button>
                      <button className="btn small danger" onClick={() => decide(m._id, false)}>Reject</button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {isMember && (
        <>
          <section className="card">
            <h2>Availability matcher</h2>
            <p><small>Tap your free hours, then save. Darker cells = more members free.</small></p>
            <div className="scroll">
              <table className="avail">
                <thead>
                  <tr><th />{DAYS.map((d) => <th key={d}>{d}</th>)}</tr>
                </thead>
                <tbody>
                  {HOURS.map((h) => (
                    <tr key={h}>
                      <td>{h}:00</td>
                      {DAYS.map((_, day) => {
                        const key = `${day}-${h}`;
                        const c = counts[key] || 0;
                        return (
                          <td key={key}>
                            <button
                              type="button"
                              title={`${c} free`}
                              className={`slot lvl-${Math.min(c, 3)} ${mySlots.has(key) ? 'mine' : ''}`}
                              onClick={() => toggleSlot(key)}
                            >
                              {c || ''}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="btn small primary" onClick={saveAvailability}>Save my availability</button>
          </section>

          <div className="two-col">
            <section className="card">
              <h2>Resources and notes</h2>
              <ul className="plain">
                {group.resources.map((r) => (
                  <li key={r._id} className="row">
                    <span className="badge">{r.kind}</span>
                    <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                    <button className="btn small danger" onClick={() => removeResource(r._id)}>Remove</button>
                  </li>
                ))}
                {group.resources.length === 0 && <li>No links yet.</li>}
              </ul>
              <form onSubmit={addResource} className="stack">
                <input placeholder="Title" required value={resource.title}
                  onChange={(e) => setResource({ ...resource, title: e.target.value })} />
                <input placeholder="https://..." required value={resource.url}
                  onChange={(e) => setResource({ ...resource, url: e.target.value })} />
                <select value={resource.kind} onChange={(e) => setResource({ ...resource, kind: e.target.value })}>
                  {['Google Docs', 'Notion', 'GitHub', 'Quizlet', 'Other'].map((k) => <option key={k}>{k}</option>)}
                </select>
                <button className="btn small" type="submit">Add link</button>
              </form>
            </section>

            <section className="card">
              <h2>Group chat</h2>
              <p className={chatStatus === 'connected' ? 'ok' : 'error'}>
                {chatStatus === 'connected' ? 'Chat connected' : chatStatus === 'connecting' ? 'Connecting to chat…' : 'Chat unavailable'}
              </p>
              <div className="chat">
                {messages.map((m) => (
                  <p key={m._id}>
                    <b>{m.author?.nickname}</b> <small>@{m.author?.username}</small>: {renderBody(m.body)}
                  </p>
                ))}
              </div>
              <form onSubmit={sendMessage} className="row" style={{ marginTop: 8 }}>
                <input style={{ flex: 1 }} placeholder="Message. Use @username to mention" value={draft}
                  onChange={(e) => setDraft(e.target.value)} disabled={chatStatus !== 'connected'} />
                <button className="btn primary" type="submit" disabled={chatStatus !== 'connected'}>Send</button>
              </form>
              <p><small><span className="online">●</span> online now: {online.map((o) => o.nickname).join(', ') || 'nobody yet'}</small></p>
            </section>
          </div>

          {isHost && accepted.length > 0 && (
            <section className="card">
              <h2>Mark attendance</h2>
              <ul className="plain">
                {accepted.map((m) => (
                  <li key={m._id}>
                    <label className="row">
                      <input type="checkbox" checked={attendance.has(String(m._id))}
                        onChange={() => toggleAttendance(String(m._id))} />
                      {m.nickname} <small>@{m.username}</small>
                    </label>
                  </li>
                ))}
              </ul>
              <button className="btn small primary" onClick={saveAttendance}>Save attendance</button>
            </section>
          )}
        </>
      )}
    </>
  );
}
