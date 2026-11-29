import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { taskHealth } from '../lib/health.js';
import { takeTask, updateTask } from '../lib/api.js';
import { projectPath, taskPath } from '../lib/paths.js';
import { projectLook } from '../lib/project-look.js';
import { canCheckOff, statusWhenChecked } from '../lib/task-list.js';
import { Avatar, DueBadge, ErrorNote, HealthBadge, Icons, LockNote, StatusBadge, firstName } from './ui.jsx';

export function TakeButton({ taskId }) {
  const { user } = useAuth();
  const { busy, error, run } = useAction();
  return (
    <>
      <button type="button" className="pill pill-sm take" disabled={busy} onClick={() => run(() => takeTask(taskId, user.uid))}>
        {busy ? 'Taking…' : 'Take this task'}
      </button>
      <ErrorNote>{error}</ErrorNote>
    </>
  );
}

// "3 subtasks, 1 done", or nothing when a task has none.
function SubtaskCount({ taskId }) {
  const { subtasksOf } = useData();
  const subtasks = subtasksOf(taskId);
  if (!subtasks.length) return null;
  const done = subtasks.filter((t) => t.status === 'done').length;
  return <span className="muted-sm">{subtasks.length} {subtasks.length === 1 ? 'subtask' : 'subtasks'}{done ? `, ${done} done` : ''}</span>;
}

// Unclaimed subtask, as in a task's subtask list.
export function OpenTaskCard({ task }) {
  return (
    <article className="card task-card">
      <h3><Link to={taskPath(task)} className="stretched">{task.title}</Link></h3>
      {task.description && <p className="clamp muted">{task.description}</p>}
      <SubtaskCount taskId={task.id} />
      <div className="task-card-foot">
        <StatusBadge status={task.status} />
        <DueBadge item={task} />
        <span className="muted-sm">No one yet</span>
        <TakeButton taskId={task.id} />
      </div>
    </article>
  );
}

// Task somebody holds: who holds it, and what they've done with it.
export function HeldTaskCard({ task }) {
  const { user } = useAuth();
  const { nameOf } = useData();
  const mine = task.assigneeId === user.uid;
  const name = nameOf(task.assigneeId);
  return (
    <article className={`card task-card${mine ? ' is-mine' : ''}`}>
      <div className="row-between">
        <h3><Link to={taskPath(task)} className="stretched">{task.title}</Link></h3>
        {mine ? <span className="badge tone-accent">Yours</span> : <StatusBadge status={task.status} />}
      </div>
      <DueBadge item={task} />
      <SubtaskCount taskId={task.id} />
      {mine ? (
        <>
          <span className="muted">{TASK_LABEL[task.status]}</span>
          <span className="accent-text">Open, edit or comment ›</span>
        </>
      ) : (
        <>
          <span className="muted">{name}</span>
          <LockNote>{firstName(name)} holds this one.</LockNote>
        </>
      )}
    </article>
  );
}

const TASK_LABEL = { todo: 'To do', doing: 'Doing', done: 'Done' };

const PROJECT_ICONS = { clipboard: Icons.clipboard, layers: Icons.layers, box: Icons.box, archive: Icons.archive, check: Icons.checkCircle };

// A project in a list: a colored tile matching its badge, its name, and a chevron.
export function ProjectCard({ project, selected, depth = 0 }) {
  const { topTasksOf } = useData();
  // Like the project's own page: its main tasks. Whoever holds one is on its subtasks too.
  const health = taskHealth(topTasksOf(project.id));
  const look = projectLook(project, health.label);
  const Icon = PROJECT_ICONS[look.icon];
  return (
    <Link
      to={projectPath(project.id)}
      aria-current={selected ? 'true' : undefined}
      className={`card project-card${selected ? ' is-selected' : ''}${depth ? ' is-sub' : ''}`}
      style={depth ? { '--depth': depth } : undefined}
    >
      <span className={`project-tile tone-${look.tone}`} aria-hidden="true"><Icon /></span>
      <span className="project-card-text">
        {project.status === 'completed' ? <StatusBadge status="completed" /> : <HealthBadge label={health.label} />}
        <h3>{project.name}</h3>
      </span>
      <Icons.chevron className="project-card-chevron" />
    </Link>
  );
}

// One line in a project's task list: a checkbox to tick it off, its title and status, and who holds
// it, or a button to take it. Subtasks are indented under the task they belong to.
export function TaskRow({ task, depth = 0 }) {
  const { user, isAdmin } = useAuth();
  const { nameOf, taskById, projectById } = useData();
  const { busy, error, run } = useAction();
  const done = task.status === 'done';
  const checkable = canCheckOff(task, { uid: user.uid, isAdmin, taskById, projectById });
  const holder = task.assigneeId ? (task.assigneeId === user.uid ? 'you' : nameOf(task.assigneeId)) : null;
  const whyLocked = task.assigneeId
    ? `Only ${holder === 'you' ? 'you' : firstName(holder)} and whoever set this task up can tick it off.`
    : 'Take this task before ticking it off.';
  return (
    <li className={`card task-row${depth ? ' is-sub' : ''}${done ? ' is-done' : ''}`} style={depth ? { '--depth': depth } : undefined}>
      <input
        type="checkbox"
        className="task-check"
        aria-label={`Done: ${task.title}`}
        title={checkable ? undefined : whyLocked}
        checked={done}
        disabled={!checkable || busy}
        onChange={(e) => run(() => updateTask(task.id, { status: statusWhenChecked(e.target.checked) }))}
      />
      <Link to={taskPath(task)} className="stretched task-row-title">{task.title}</Link>
      <span className="task-row-meta">
        <StatusBadge status={task.status} />
        <DueBadge item={task} />
        {task.assigneeId ? (
          <span className="task-holder" title={`Held by ${holder}`}>
            <Avatar id={task.assigneeId} name={nameOf(task.assigneeId)} size={30} />
            <span className="sr-only">Held by {holder}</span>
          </span>
        ) : (
          <button
            type="button"
            className="icon-btn task-take"
            aria-label={`Take “${task.title}”`}
            title="Take this task"
            disabled={busy}
            onClick={() => run(() => takeTask(task.id, user.uid))}
          >
            <Icons.userPlus />
          </button>
        )}
      </span>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

// One of your tasks, with the project (and task) it's part of.
export function MyTaskCard({ task }) {
  const { projectById, taskById } = useData();
  const project = projectById.get(task.projectId);
  const parent = task.parentId ? taskById.get(task.parentId) : null;
  return (
    <Link to={taskPath(task)} className="card my-task">
      <div className="row-between">
        <h3>{task.title}</h3>
        <StatusBadge status={task.status} />
      </div>
      <span className="muted">{project?.name}{parent && ` › ${parent.title}`}</span>
      <DueBadge item={task} />
    </Link>
  );
}
