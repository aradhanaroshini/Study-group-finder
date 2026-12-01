import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const dateText = (value) => value ? new Date(value).toLocaleString() : 'Not scheduled';
const locationText = (value) => [value?.building, value?.roomNote].filter(Boolean).join(' · ') || 'Not set';

export default function AdminDashboard() {
  const { token } = useAuth();
  const [data, setData] = useState({ groups: [], beacons: [], logs: [] });
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const refresh = useCallback(async () => {
    const next = await api('/admin/dashboard', { token });
    setData(next);
  }, [token]);

  useEffect(() => { refresh().catch((err) => setError(err.message)); }, [refresh]);

  const moderate = async (path, method = 'POST', reason = '') => {
    setError('');
    setBusyId(path);
    try {
      await api(path, { method, token, body: reason ? { reason } : undefined });
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const flag = (path, itemName) => {
    const reason = window.prompt(`Why are you flagging ${itemName}?`);
    if (reason?.trim()) moderate(path, 'POST', reason.trim());
  };
  const remove = (path, itemName) => {
    if (window.confirm(`Remove ${itemName} from the app? This action will be recorded in the moderation log.`)) {
      moderate(path, 'DELETE');
    }
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div><h1>Admin moderation</h1><p>Review all study groups and currently live beacons.</p></div>
          <button className="btn" onClick={() => refresh().catch((err) => setError(err.message))}>Refresh</button>
        </div>
        {error && <p className="error">{error}</p>}
        <p className="row">
          <span className="badge">{data.groups.length} groups</span>
          <span className="badge">{data.beacons.length} live beacons</span>
          <span className="badge">{data.logs.length} recent actions</span>
        </p>
      </section>

      <section className="card">
        <h2>Study groups</h2>
        {data.groups.length === 0 ? <p>No groups have been created.</p> : (
          <div className="stack">
            {data.groups.map((group) => {
              const status = group.moderationStatus || 'active';
              const name = `${group.courseCode} · ${group.title}`;
              return (
                <article className="banner" key={group._id}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <h3>{name}</h3><span className={`badge ${status}`}>{status}</span>
                  </div>
                  <p><b>Topic:</b> {group.goal} · <b>Host:</b> {group.host?.nickname || 'Unknown'} (@{group.host?.username || 'unknown'})</p>
                  <p><b>Session:</b> {dateText(group.startsAt)} · <b>Location:</b> {locationText(group.location)}</p>
                  <p><b>Created:</b> {dateText(group.createdAt)} · <b>Members:</b> {group.members?.filter((m) => m.status === 'member').length || 0}</p>
                  {group.moderationReason && <p><b>Flag reason:</b> {group.moderationReason}</p>}
                  <div className="row">
                    {status === 'active' && <button className="btn small" disabled={busyId !== ''} onClick={() => flag(`/admin/groups/${group._id}/flag`, name)}>Flag for review</button>}
                    {status === 'flagged' && <button className="btn small primary" disabled={busyId !== ''} onClick={() => moderate(`/admin/groups/${group._id}/restore`)}>Restore group</button>}
                    {status !== 'removed' && <button className="btn small danger" disabled={busyId !== ''} onClick={() => remove(`/admin/groups/${group._id}`, name)}>Remove group</button>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Live beacons</h2>
        {data.beacons.length === 0 ? <p>No live beacons right now.</p> : (
          <div className="stack">
            {data.beacons.map((beacon) => {
              const status = beacon.moderationStatus || 'active';
              const name = beacon.course || beacon.note || 'Study beacon';
              return (
                <article className="banner" key={beacon._id}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <h3>{name}</h3><span className="badge">{status}</span>
                  </div>
                  <p><b>Topic:</b> {beacon.course || beacon.note || 'Unspecified'} · <b>Posted by:</b> {beacon.author?.nickname || 'Unknown'} (@{beacon.author?.username || 'unknown'})</p>
                  <p><b>Location:</b> {beacon.location} · <b>Seats open:</b> {beacon.seatsOpen}</p>
                  <p><b>Posted:</b> {dateText(beacon.createdAt)} · <b>Expires:</b> {dateText(beacon.expiresAt)}</p>
                  {beacon.moderationReason && <p><b>Flag reason:</b> {beacon.moderationReason}</p>}
                  <div className="row">
                    {status === 'active' && <button className="btn small" disabled={busyId !== ''} onClick={() => flag(`/admin/beacons/${beacon._id}/flag`, name)}>Flag for review</button>}
                    {status === 'flagged' && <button className="btn small primary" disabled={busyId !== ''} onClick={() => moderate(`/admin/beacons/${beacon._id}/restore`)}>Restore beacon</button>}
                    {status !== 'removed' && <button className="btn small danger" disabled={busyId !== ''} onClick={() => remove(`/admin/beacons/${beacon._id}`, name)}>Remove beacon</button>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Moderation audit log</h2>
        {data.logs.length === 0 ? <p>No moderation actions recorded.</p> : (
          <div className="stack">
            {data.logs.map((log) => (
              <article className="banner admin-log" key={log._id}>
                <b>{log.action.replaceAll('_', ' ')}</b> · {log.targetType} · {dateText(log.createdAt)}
                <p><b>Admin:</b> @{log.admin?.username || 'unknown'} · <b>Reason:</b> {log.reason || '—'}</p>
                <p><b>Topic:</b> {log.snapshot?.topic || `${log.snapshot?.courseCode || ''} ${log.snapshot?.title || ''}`.trim() || 'Unspecified'}</p>
                <p><b>Session:</b> {dateText(log.snapshot?.startsAt)} · <b>Location:</b> {locationText(log.snapshot?.location)}</p>
                <details><summary>Recorded data</summary><pre>{JSON.stringify(log.snapshot, null, 2)}</pre></details>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
