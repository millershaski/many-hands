import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { taskHealth } from '../lib/health.js';
import { takeTask } from '../lib/api.js';
import { projectPath, taskPath } from '../lib/paths.js';
import { DueBadge, ErrorNote, HealthBadge, LockNote, StatusBadge, firstName } from './ui.jsx';

const BAR_COLOR = { Covered: 'var(--covered-fg)', Thin: 'var(--bar-thin)', 'At risk': 'var(--risk-fg)', Orphaned: 'var(--orphan-fg)' };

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

// Unclaimed task or subtask, as on a project's board and in a task's subtask list.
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

export function ProjectCard({ project, selected, depth = 0 }) {
  const { user } = useAuth();
  const { topTasksOf, subprojectsOf, nameOf } = useData();
  // Like the project's own page: its main tasks. Whoever holds one is on its subtasks too.
  const health = taskHealth(topTasksOf(project.id));
  const creator = project.createdBy === user.uid ? 'you' : nameOf(project.createdBy);
  const percent = health.total ? (health.assigned / health.total) * 100 : 0;
  const subprojects = subprojectsOf(project.id).length;
  return (
    <Link
      to={projectPath(project.id)}
      aria-current={selected ? 'true' : undefined}
      className={`card project-card${selected ? ' is-selected' : ''}${depth ? ' is-sub' : ''}`}
      style={depth ? { '--depth': depth } : undefined}
    >
      <div className="row-between">
        <div className="stack-xs">
          <h3>{project.name}</h3>
          <span className="muted">
            By {creator}
            {subprojects > 0 && ` · ${subprojects} ${subprojects === 1 ? 'subproject' : 'subprojects'}`}
          </span>
        </div>
        {project.status === 'completed' ? <StatusBadge status="completed" /> : <HealthBadge label={health.label} />}
      </div>
      <div className="bar" aria-hidden="true">
        <div style={{ width: `${percent}%`, background: BAR_COLOR[health.label] }} />
      </div>
      <span className="muted">
        {health.total ? `${health.assigned} of ${health.total} ${health.total === 1 ? 'task has' : 'tasks have'} someone` : 'No tasks yet'}
      </span>
    </Link>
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
