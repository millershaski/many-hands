import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { deleteProject, kickMember, unbanMember } from '../lib/api.js';
import { descendantIds, tree } from '../lib/hierarchy.js';
import { projectPath } from '../lib/paths.js';
import { TopBar } from '../components/Layout.jsx';
import { Avatar, ConfirmRow, ErrorNote, StatusBadge, formatWhen } from '../components/ui.jsx';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Only admins can read these two collections' full lists, so they load here rather than in DataProvider.
function useCollectionIds(name) {
  const [rows, setRows] = useState(null);
  useEffect(() => onSnapshot(
    collection(db, name),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (error) => {
      console.error(error);
      setRows([]);
    },
  ), [name]);
  return rows;
}

function MemberRow({ member, isSelf, isOtherAdmin, heldTaskIds }) {
  const { user } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useAction();
  const held = heldTaskIds.length;

  return (
    <li className="admin-row">
      <Link to={isSelf ? '/me' : `/members/${member.id}`} className="admin-row-main">
        <Avatar id={member.id} name={member.name} size={40} />
        <span className="admin-row-text">
          <strong>{member.name}</strong>
          <span className="wrap">{member.email}</span>
        </span>
      </Link>
      <div className="admin-row-actions">
        {isSelf && <span className="badge tone-accent">You</span>}
        {isOtherAdmin && <span className="badge tone-orphan">Admin</span>}
        {!isSelf && !isOtherAdmin && !confirming && (
          <button type="button" className="textlink danger" onClick={() => setConfirming(true)}>Kick</button>
        )}
      </div>
      {confirming && (
        <ConfirmRow
          question={`Remove ${member.name}? They won't be able to use the app.${held ? ` Their ${held} ${held === 1 ? 'task goes' : 'tasks go'} back to Unclaimed.` : ''}`}
          confirmLabel="Kick"
          cancelLabel="Cancel"
          busy={busy}
          onConfirm={() => run(() => kickMember(user.uid, member, heldTaskIds))}
          onCancel={() => setConfirming(false)}
        />
      )}
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

function BanRow({ ban }) {
  const { busy, error, run } = useAction();
  return (
    <li className="admin-row">
      <div className="admin-row-main">
        <Avatar id={ban.id} name={ban.name} size={40} />
        <span className="admin-row-text">
          <strong>{ban.name || 'Unknown member'}</strong>
          <span className="wrap">{ban.email}</span>
          <span>Removed {formatWhen(ban.createdAt).toLowerCase()}</span>
        </span>
      </div>
      <div className="admin-row-actions">
        <button type="button" className="textlink" disabled={busy} onClick={() => run(() => unbanMember(ban))}>
          {busy ? 'Letting back in…' : 'Let back in'}
        </button>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

function ProjectRow({ project, creatorName, subprojects, taskCount }) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useAction();
  const parts = [subprojects && plural(subprojects, 'subproject', 'subprojects'), taskCount && plural(taskCount, 'task', 'tasks')].filter(Boolean);

  return (
    <li className="admin-row">
      <Link to={projectPath(project.id)} className="admin-row-main">
        <span className="admin-row-text">
          <strong>{project.name}</strong>
          <span>By {creatorName} · {parts.length ? parts.join(' · ') : 'Empty'}</span>
        </span>
      </Link>
      <div className="admin-row-actions">
        <StatusBadge status={project.status} />
        {!confirming && (
          <>
            <Link to={`${projectPath(project.id)}/edit`} className="textlink">Edit</Link>
            <button type="button" className="textlink danger" onClick={() => setConfirming(true)}>Delete</button>
          </>
        )}
      </div>
      {confirming && (
        <ConfirmRow
          question={parts.length ? `Delete this project and its ${parts.join(' and ')} for everyone?` : 'Delete this project for everyone?'}
          busy={busy}
          onConfirm={() => run(() => deleteProject(project.id))}
          onCancel={() => setConfirming(false)}
        />
      )}
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const { members, projects, tasks, nameOf } = useData();
  const admins = useCollectionIds('admins');
  const bans = useCollectionIds('bans');
  const adminIds = new Set((admins || []).map((a) => a.id));

  return (
    <>
      <TopBar>Admin</TopBar>
      <section className="hero enter">
        <p className="eyebrow">Admin</p>
        <h1 className="display">Keep things tidy.</h1>
        <p className="lede">Remove members who shouldn't be here, and edit, complete or delete any project. Other admins can't be removed from here.</p>
      </section>

      <section className="band band-alt" aria-labelledby="h-admin-members">
        <div className="band-inner narrow stack-md">
          <h2 id="h-admin-members" className="headline-sm">Members.</h2>
          <ul className="admin-list">
            {members.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                isSelf={m.id === user.uid}
                isOtherAdmin={m.id !== user.uid && adminIds.has(m.id)}
                heldTaskIds={tasks.filter((t) => t.assigneeId === m.id).map((t) => t.id)}
              />
            ))}
          </ul>
        </div>
      </section>

      <section className="band" aria-labelledby="h-admin-removed">
        <div className="band-inner narrow stack-md">
          <h2 id="h-admin-removed" className="headline-sm">Removed.</h2>
          {bans === null ? (
            <p className="empty">Loading…</p>
          ) : bans.length ? (
            <ul className="admin-list">{bans.map((b) => <BanRow key={b.id} ban={b} />)}</ul>
          ) : (
            <p className="empty">Nobody has been removed.</p>
          )}
        </div>
      </section>

      <section className="band band-alt" aria-labelledby="h-admin-projects">
        <div className="band-inner narrow stack-md">
          <h2 id="h-admin-projects" className="headline-sm">All projects.</h2>
          {projects.length ? (
            <ul className="admin-list">
              {tree(projects).map(({ item: p }) => {
                // Everything under it, at any depth, goes with it.
                const below = descendantIds(projects, p.id);
                const goneIds = new Set([p.id, ...below]);
                return (
                  <ProjectRow
                    key={p.id}
                    project={p}
                    creatorName={p.createdBy === user.uid ? 'you' : nameOf(p.createdBy)}
                    subprojects={below.size}
                    taskCount={tasks.filter((t) => goneIds.has(t.projectId)).length}
                  />
                );
              })}
            </ul>
          ) : (
            <p className="empty">No projects yet.</p>
          )}
        </div>
      </section>
    </>
  );
}
