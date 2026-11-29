import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useComments, useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { addComment, deleteComment, deleteTask, updateComment, updateTask } from '../lib/api.js';
import { canDeleteTask, canEditTask, descendantIds } from '../lib/hierarchy.js';
import { projectPath, taskPath } from '../lib/paths.js';
import { HeldTaskCard, OpenTaskCard, TakeButton } from '../components/cards.jsx';
import { Avatar, ConfirmRow, DueBadge, ErrorNote, LockNote, Modal, StatusBadge, StatusSelect, firstName, formatWhen } from '../components/ui.jsx';

function Comment({ comment }) {
  const { user } = useAuth();
  const { nameOf } = useData();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [text, setText] = useState(comment.text);
  const { busy, error, run } = useAction();
  const mine = comment.authorId === user.uid;
  const name = nameOf(comment.authorId);

  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await updateComment(comment.id, text.trim());
      setEditing(false);
    });
  };

  return (
    <li className="comment">
      <div className="comment-head">
        <Avatar id={comment.authorId} name={name} size={32} />
        <span className="comment-who">
          <strong>{name}{mine && ' (you)'}</strong>
          <span>{formatWhen(comment.createdAt)}</span>
        </span>
        {mine && !editing && !confirming && (
          <span className="comment-actions">
            <button type="button" className="textlink small" onClick={() => { setText(comment.text); setEditing(true); }}>Edit</button>
            <button type="button" className="textlink small danger" onClick={() => setConfirming(true)}>Delete</button>
          </span>
        )}
      </div>
      {editing ? (
        <form className="comment-edit" aria-label="Edit comment" onSubmit={save}>
          <label className="sr-only" htmlFor={`edit-${comment.id}`}>Comment</label>
          <textarea id={`edit-${comment.id}`} className="field" rows={3} required maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="row-gap">
            <button type="submit" className="pill pill-sm" disabled={busy}>Save</button>
            <button type="button" className="textlink small" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <p className="comment-text">{comment.text}</p>
      )}
      {confirming && (
        <ConfirmRow
          question="Delete this comment?"
          busy={busy}
          onConfirm={() => run(() => deleteComment(comment.id))}
          onCancel={() => setConfirming(false)}
        />
      )}
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

function Comments({ taskId }) {
  const { user } = useAuth();
  const comments = useComments(taskId);
  const [draft, setDraft] = useState('');
  const { busy, error, run } = useAction();

  const post = (e) => {
    e.preventDefault();
    run(async () => {
      await addComment(user.uid, taskId, draft.trim());
      setDraft('');
    });
  };

  return (
    <section aria-labelledby="h-comments" className="comments">
      <h2 id="h-comments">Comments</h2>
      {comments && comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c) => <Comment key={c.id} comment={c} />)}
        </ul>
      )}
      <form className="comment-form" aria-label="Add a comment" onSubmit={post}>
        <label className="sr-only" htmlFor="new-comment">Add a comment</label>
        <input id="new-comment" className="field" type="text" required maxLength={2000} placeholder="Add a comment" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="pill" disabled={busy || !draft.trim()}>Post</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}

// Saves on blur. An empty value is reverted when the field is required.
function InlineField({ value, label, onSave, multiline = false, required = false, className = 'field', ...props }) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setDraft(value);
  }, [value, focused]);

  const commit = () => {
    setFocused(false);
    const next = draft.trim();
    if (required && !next) setDraft(value);
    else if (next !== value) onSave(next);
  };

  const shared = {
    'aria-label': label,
    className,
    value: draft,
    onChange: (e) => setDraft(e.target.value),
    onFocus: () => setFocused(true),
    onBlur: commit,
    ...props,
  };
  return multiline
    ? <textarea rows={4} {...shared} />
    : <input type="text" {...shared} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />;
}

// Keyed by task, so moving between a task and its subtasks starts fresh: an open delete
// confirmation or an error message never carries over to a different task.
export default function TaskPanel() {
  const { projectId, taskId } = useParams();
  return <Panel key={taskId} projectId={projectId} taskId={taskId} />;
}

function Panel({ projectId, taskId }) {
  const { user, isAdmin } = useAuth();
  const { taskById, projectById, subtasksOf, tasks, nameOf } = useData();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useAction();

  const task = taskById.get(taskId);
  const project = projectById.get(projectId);
  const parent = task?.parentId ? taskById.get(task.parentId) : null;
  // Back goes up one level: to the task above, or to the project.
  const close = () => navigate(parent ? taskPath(parent) : projectPath(projectId));

  if (!task) {
    return (
      <Modal title="Task" variant="panel" closeLabel="‹ Back" onClose={close}>
        <div className="panel-body gone">
          <h1>This task is gone.</h1>
          <p className="muted">It, or a task it was part of, may have been deleted.</p>
        </div>
      </Modal>
    );
  }

  const ctx = { uid: user.uid, isAdmin, taskById, projectById };
  const mine = task.assigneeId === user.uid;
  const canEdit = canEditTask(task, ctx);
  const canDelete = canDeleteTask(task, ctx);
  const assigneeName = task.assigneeId ? nameOf(task.assigneeId) : null;
  const subtasks = subtasksOf(task.id);
  // Everything under it, at any depth, disappears along with it.
  const below = descendantIds(tasks, task.id).size;

  const setStatus = (status) => run(() => updateTask(task.id, { status }));
  const giveBack = () => run(() => updateTask(task.id, { assigneeId: null, status: 'todo' }));
  const remove = () => run(async () => {
    await deleteTask(task.id);
    close();
  });

  return (
    <Modal
      title={task.title}
      hideTitle
      variant="panel"
      closeLabel="‹ Back"
      onClose={close}
      action={!confirming && (canEdit || canDelete) && (
        <>
          {canEdit && <Link to="edit" className="textlink">Edit</Link>}
          {canDelete && <button type="button" className="textlink danger" onClick={() => setConfirming(true)}>Delete</button>}
        </>
      )}
    >
      <div className="panel-body">
        <section aria-label="Task" className="stack">
          {confirming && (
            <ConfirmRow
              question={below ? `Delete this task and its ${below} ${below === 1 ? 'subtask' : 'subtasks'} for everyone?` : 'Delete this task for everyone?'}
              busy={busy}
              onConfirm={remove}
              onCancel={() => setConfirming(false)}
            />
          )}
          <nav aria-label="Part of" className="crumbs crumbs-left">
            <span>{parent ? 'Subtask of' : 'Part of'}</span>
            {parent
              ? <Link to={taskPath(parent)}>{parent.title}</Link>
              : project && <Link to={projectPath(project.id)}>{project.name}</Link>}
          </nav>
          {canEdit
            ? <InlineField label="Title" className="field title-field" value={task.title} required maxLength={120} onSave={(title) => run(() => updateTask(task.id, { title }))} />
            : <h1>{task.title}</h1>}
          <div className="row-badges">
            {canEdit && task.assigneeId
              ? <StatusSelect value={task.status} onChange={setStatus} disabled={busy} />
              : <StatusBadge status={task.status} />}
            <DueBadge item={task} />
          </div>
          {task.assigneeId ? (
            <div className="assigned-row">
              <Link to={mine ? '/me' : `/members/${task.assigneeId}`} className="assignee-chip">
                <Avatar id={task.assigneeId} name={assigneeName} size={36} />
                Assigned to {mine ? 'you' : assigneeName}
              </Link>
              {canEdit && <button type="button" className="textlink" onClick={giveBack} disabled={busy}>Give it back</button>}
            </div>
          ) : (
            <div className="take-box">
              <TakeButton taskId={task.id} />
            </div>
          )}
          <div className="desc-card">
            <span className="field-label">Description</span>
            {canEdit
              ? <InlineField label="Description" multiline value={task.description} maxLength={2000} placeholder="What does this involve? Where?" onSave={(description) => run(() => updateTask(task.id, { description }))} />
              : <p className="preline">{task.description || 'No description yet.'}</p>}
          </div>
          <ErrorNote>{error}</ErrorNote>
          {!canEdit && task.assigneeId && (
            <div className="lock-box"><LockNote>{firstName(assigneeName)} holds this task, so only they and whoever set it up can change it.</LockNote></div>
          )}
          {!canEdit && !task.assigneeId && (
            <div className="lock-box"><LockNote>Whoever takes this task can edit it.</LockNote></div>
          )}
        </section>
        <section aria-labelledby="h-subtasks" className="subtask-list">
          <div className="subtask-list-head">
            <h2 id="h-subtasks">Subtasks{subtasks.length > 0 && <span className="group-count"> {subtasks.length}</span>}</h2>
            <Link to="subtasks/new" className="pill pill-sm">Add a subtask</Link>
          </div>
          {subtasks.length ? (
            subtasks.map((t) => (t.assigneeId ? <HeldTaskCard key={t.id} task={t} /> : <OpenTaskCard key={t.id} task={t} />))
          ) : (
            <p className="group-empty">No subtasks. Break this task into smaller steps by adding one.</p>
          )}
        </section>
        <Comments taskId={task.id} />
      </div>
      <Outlet />
    </Modal>
  );
}

