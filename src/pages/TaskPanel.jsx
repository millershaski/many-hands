import { useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useComments, useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { addComment, deleteComment, deleteTask, updateComment, updateTask } from '../lib/api.js';
import { canDeleteTask, canEditTask, descendantIds, subtreeRows } from '../lib/hierarchy.js';
import { projectPath, taskPath } from '../lib/paths.js';
import { AssignPicker, CompleteButton, DueButton, TaskStatus, TaskTree } from '../components/cards.jsx';
import { assignChoices, canCheckOff, canOpenAssign, taskStatusButton } from '../lib/task-list.js';
import { isOverdue } from '../lib/dates.js';
import { Avatar, ConfirmRow, ErrorNote, Icons, InlineField, Modal, clickPoint, formatWhen } from '../components/ui.jsx';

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

// Keyed by task, so moving between a task and its subtasks starts fresh: an open delete
// confirmation or an error message never carries over to a different task.
export default function TaskPanel() {
  const { projectId, taskId } = useParams();
  return <Panel key={taskId} projectId={projectId} taskId={taskId} />;
}

function Panel({ projectId, taskId }) {
  const { user, isAdmin } = useAuth();
  const { taskById, projectById, subtasksOf, tasks, members, nameOf } = useData();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  // Edit mode: the lock is opened, and the title and description can be changed in place.
  const [editing, setEditing] = useState(false);
  const [assignAt, setAssignAt] = useState(null);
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
  const done = task.status === 'done';
  const checkable = canCheckOff(task, ctx);
  const assigneeName = task.assigneeId ? nameOf(task.assigneeId) : null;
  const subtasks = subtasksOf(task.id);
  // Everything under it, at any depth, disappears along with it.
  const below = descendantIds(tasks, task.id).size;

  const setStatus = (status) => run(() => updateTask(task.id, { status }));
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
          {canEdit && (
            <button
              type="button"
              className={`icon-btn lock-btn${editing ? ' is-open' : ''}`}
              aria-pressed={editing}
              aria-label={editing ? 'Done editing' : 'Edit title and description'}
              title={editing ? 'Done editing (changes save as you leave each box)' : 'Edit title and description'}
              onClick={() => setEditing(!editing)}
            >
              {editing ? <Icons.unlock /> : <Icons.lock width="20" height="20" />}
            </button>
          )}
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
          <nav aria-label={parent ? 'Subtask of' : 'Task of'} className="crumbs crumbs-left">
            <span>{parent ? 'Subtask of' : 'Task of'}</span>
            {parent
              ? <Link to={taskPath(parent)}>{parent.title}</Link>
              : project && <Link to={projectPath(project.id)}>{project.name}</Link>}
          </nav>
          {editing && canEdit
            ? <InlineField label="Title" className="field title-field" value={task.title} required maxLength={120} autoFocus onSave={(title) => run(() => updateTask(task.id, { title }))} />
            : <h1>{task.title}</h1>}
          <div className="row-badges">
            {/* Like the checkbox in task lists: for the holder and the task's owners. */}
            <CompleteButton completed={done} action={taskStatusButton(task)} editable={checkable} busy={busy} what="task" onPress={setStatus} />
            <DueButton
              item={task}
              overdue={isOverdue(task)}
              editable={canEdit}
              busy={busy}
              iconSize={16}
              onChange={(dueDate) => run(() => updateTask(task.id, { dueDate }))}
            />
            <TaskStatus task={task} editable={checkable} busy={busy} />
          </div>
          {task.assigneeId ? (
            <div className="assigned-row">
              {/* Opens the assign window when there's anything to choose there (see assignChoices). */}
              {canOpenAssign(assignChoices(task, ctx, members)) ? (
                <button type="button" className="assignee-chip" title="Change who this is assigned to" onClick={(e) => setAssignAt(clickPoint(e))}>
                  <Avatar id={task.assigneeId} name={assigneeName} size={36} />
                  Assigned to {mine ? 'you' : assigneeName}
                </button>
              ) : (
                <span className="assignee-chip">
                  <Avatar id={task.assigneeId} name={assigneeName} size={36} />
                  Assigned to {mine ? 'you' : assigneeName}
                </span>
              )}
            </div>
          ) : (
            <div className="take-box">
              <button type="button" className="pill pill-sm take" onClick={(e) => setAssignAt(clickPoint(e))}>Assign to...</button>
            </div>
          )}
          <div className="desc-card">
            <span className="field-label">Description</span>
            {editing && canEdit
              ? <InlineField label="Description" multiline value={task.description} maxLength={2000} placeholder="What does this involve? Where?" onSave={(description) => run(() => updateTask(task.id, { description }))} />
              : <p className="preline">{task.description || 'No description yet.'}</p>}
          </div>
          <ErrorNote>{error}</ErrorNote>
        </section>
        <section aria-labelledby="h-subtasks" className="subtask-list">
          <div className="subtask-list-head">
            <h2 id="h-subtasks">Subtasks</h2>
            <Link to="subtasks/new" className="pill pill-icon" aria-label="Add a subtask" title="Add a subtask"><Icons.plus /></Link>
          </div>
          {subtasks.length ? (
            <TaskTree rows={subtreeRows(tasks, task.id)} />
          ) : (
            <p className="group-empty">Press the + button to add subtasks</p>
          )}
        </section>
        <Comments taskId={task.id} />
      </div>
      {assignAt && <AssignPicker task={task} at={assignAt} onClose={() => setAssignAt(null)} />}
      <Outlet />
    </Modal>
  );
}

