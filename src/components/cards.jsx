import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { formatDue, isOverdue } from '../lib/dates.js';
import { takeTask, updateProject, updateTask } from '../lib/api.js';
import { projectPath, taskPath } from '../lib/paths.js';
import { projectLook } from '../lib/project-look.js';
import { canEditTask, canManageProject, collapsibleRows, projectCheckBlocker, projectStatusWhenChecked } from '../lib/hierarchy.js';
import { projectSchedule } from '../lib/schedule.js';
import { assignChoices, assignRows, canCheckOff, canOpenAssign, searchAssignChoices, statusChoices, statusWhenChecked } from '../lib/task-list.js';
import { Avatar, DueBadge, ErrorNote, Icons, Modal, PROJECT_ICON, StatusBadge, StatusButton, TASK_STATUS, clickPoint, firstName } from './ui.jsx';

// A project in a list: a colored tile matching its badge, its name, and a chevron.
// A project in a list: its tile, its name with "Completed" and its due date beneath, and a chevron.
export function ProjectCard({ project, selected }) {
  const { itemsOf } = useData();
  const look = projectLook(project);
  const Icon = PROJECT_ICON[look.icon];
  // Overdue by its items, as on the project's own page (see schedule.js).
  const overdue = project.dueDate && projectSchedule(project, itemsOf(project.id)).status === 'overdue';
  return (
    <Link
      to={projectPath(project.id)}
      aria-current={selected ? 'true' : undefined}
      className={`card project-card${selected ? ' is-selected' : ''}`}
    >
      <span className={`project-tile tone-${look.tone}`} aria-hidden="true"><Icon /></span>
      <span className="project-card-text">
        <h3>{project.name}</h3>
        {(project.status === 'completed' || project.dueDate) && (
          <span className="project-card-meta">
            {project.status === 'completed' && <StatusBadge status="done" />}
            {project.dueDate && (
              overdue
                ? <span className="badge badge-due tone-risk">Overdue · {formatDue(project.dueDate)}</span>
                : <span className="muted-sm" title="Due date">{formatDue(project.dueDate)}</span>
            )}
          </span>
        )}
      </span>
      <Icons.chevron className="project-card-chevron" />
    </Link>
  );
}

// The assign window: Unassign and "Assign to me" first, then everyone, you included, when you may
// hand the task to them (see assignChoices and assignRows), with a search box to find them. Picking someone assigns it and closes.
// It opens at the point at.
export function AssignPicker({ task, at, onClose }) {
  const { user, member, isAdmin } = useAuth();
  const { members, taskById, projectById } = useData();
  const { busy, error, run } = useAction();
  const [search, setSearch] = useState('');
  const choices = assignChoices(task, { uid: user.uid, isAdmin, taskById, projectById }, members);
  const shown = searchAssignChoices(choices, search);
  const assign = (id) => run(async () => {
    // Taking a task nobody holds is a claim; anything else is an edit (firestore.rules allows each).
    if (id === user.uid && !task.assigneeId) await takeTask(task.id, id);
    // A task nobody holds can't be underway, so unassigning puts it back to To do.
    else if (id === null) await updateTask(task.id, { assigneeId: null, status: 'todo' });
    else await updateTask(task.id, { assigneeId: id });
    onClose();
  });
  const row = (person, label) => (
    <button key={person.id} type="button" className="assign-row assign-pick" disabled={busy} onClick={() => assign(person.id)}>
      <Avatar id={person.id} name={person.name} size={34} />
      <span className="assign-name">{label}</span>
    </button>
  );
  return (
    <Modal title={`Assign “${task.title}”`} at={at} onClose={onClose}>
      <div className="form assign-picker">
        {choices.people.length > 0 && (
          <label className="search-field assign-search">
            <Icons.search />
            <span className="sr-only">Search people</span>
            <input
              type="search"
              className="field"
              placeholder="Search people..."
              data-autofocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        )}
        <div className="assign-list">
          {assignRows(shown).map((r) => {
            if (r.kind === 'me') return row(member, 'Assign to me');
            if (r.kind === 'person') return row(r.person, r.person.id === user.uid ? `${r.person.name} (you)` : r.person.name);
            return (
              <button key="unassign" type="button" className="assign-row assign-pick" disabled={busy} onClick={() => assign(null)}>
                <span className="avatar avatar-none" aria-hidden="true">?</span>
                <span className="assign-name">Unassign</span>
              </button>
            );
          })}
          {choices.people.length > 0 && !shown.people.length && <p className="assign-none">No one matches "{search.trim()}".</p>}
        </div>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Modal>
  );
}

// The status window: To do, In Progress or Done. Picking one sets it and closes. It opens at the point at.
function StatusPicker({ task, at, onClose }) {
  const { busy, error, run } = useAction();
  const pick = (status) => run(async () => {
    if (status !== task.status) await updateTask(task.id, { status });
    onClose();
  });
  return (
    <Modal title={`Status of “${task.title}”`} at={at} onClose={onClose}>
      <div className="form assign-picker">
        <div className="assign-list">
          {statusChoices(task, TASK_STATUS).map(({ status, label, current }) => (
            <button key={status} type="button" className="assign-row assign-pick" aria-pressed={current} disabled={busy} onClick={() => pick(status)}>
              <span className="assign-name">{label}</span>
              {current && <Icons.check className="status-current" aria-hidden="true" />}
            </button>
          ))}
        </div>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Modal>
  );
}

// A task's status. For whoever may change it (see canCheckOff), pressing it opens the status window.
export function TaskStatus({ task, editable, busy }) {
  const [pickAt, setPickAt] = useState(null);
  if (!editable) return <StatusBadge status={task.status} />;
  return (
    <>
      <StatusButton status={task.status} label={`Status: ${TASK_STATUS[task.status]}. Change status`} disabled={busy} onClick={(e) => setPickAt(clickPoint(e))} />
      {pickAt && <StatusPicker task={task} at={pickAt} onClose={() => setPickAt(null)} />}
    </>
  );
}

// Mark Complete on a project's or task's page, from projectStatusButton or taskStatusButton
// (action). Once it's completed, it turns into a green Completed button, which reopens it. Without permission, a completed one shows a plain Completed badge.
export function CompleteButton({ completed, action, editable, busy, blocker, what, onPress }) {
  if (!editable) {
    return completed ? <span className="badge badge-icon tone-covered"><Icons.check width="16" height="16" />Completed</span> : null;
  }
  if (completed) {
    return (
      <button
        type="button"
        className="pill pill-sm done-btn"
        aria-label={`${action.label}. Reopen this ${what}`}
        title={blocker || `Reopen this ${what}`}
        disabled={busy}
        onClick={() => onPress(action.status)}
      >
        <Icons.check />
        {action.label}
      </button>
    );
  }
  return (
    <button type="button" className="pill pill-sm pill-outline" title={blocker || undefined} disabled={busy} onClick={() => onPress(action.status)}>
      {action.label}
    </button>
  );
}

// A task's or project's due date, with a calendar icon. Whoever may change it can
// click it to pick a new date (the picker's Clear button removes it); everyone else just sees the
// date, if there is one.
//
// The browser's own date field sits on top of the badge, invisible, so a tap lands right on it.
// Phones (and the app) only open their date picker for a tap on a date field: they ignore, or
// don't support, a request from code to open it. Browsers that don't open it on a click (Chrome
// on a computer) are asked to as well.
export function DueButton({ item, overdue, editable, busy, iconSize = 14, onChange }) {
  const text = item.dueDate ? `${overdue ? 'Overdue · ' : ''}${formatDue(item.dueDate)}` : '';
  const tone = overdue ? 'tone-risk' : 'tone-todo';
  const badge = (
    <span className={`badge badge-icon ${tone}${editable ? ' task-due-btn' : ''}`} title={editable ? undefined : 'Due date'}>
      <Icons.calendar width={iconSize} height={iconSize} />
      {text}
    </span>
  );
  if (!editable) return text ? badge : null;
  const open = (e) => {
    try {
      e.currentTarget.showPicker();
    } catch {
      // Already open, or the browser opens it by itself.
    }
  };
  return (
    <span className="task-due" title={text ? 'Change due date' : 'Set due date'}>
      {badge}
      <input
        type="date"
        className="task-due-input"
        aria-label={text ? `Due ${formatDue(item.dueDate)}. Change due date` : 'Set due date'}
        disabled={busy}
        value={item.dueDate || ''}
        onClick={open}
        onChange={(e) => onChange(e.target.value || null)}
      />
    </span>
  );
}

// One task in a list: a checkbox to tick it off, its title and status, and who holds it, or a
// button to assign it. Who holds it opens the assign window too, when there's anything to choose
// there (see assignChoices). TaskTree places it, indented under the task it belongs to.
export function TaskRow({ task }) {
  const { user, isAdmin } = useAuth();
  const { nameOf, members, taskById, projectById } = useData();
  const { busy, error, run } = useAction();
  const [assignAt, setAssignAt] = useState(null);
  const done = task.status === 'done';
  const ctx = { uid: user.uid, isAdmin, taskById, projectById };
  const checkable = canCheckOff(task, ctx);
  const holder = task.assigneeId ? (task.assigneeId === user.uid ? 'you' : nameOf(task.assigneeId)) : null;
  const whyLocked = task.assigneeId
    ? `Only ${holder === 'you' ? 'you' : firstName(holder)} and whoever set this task up can tick it off.`
    : 'Assign this task before ticking it off.';
  return (
    <div className={`card task-row${done ? ' is-done' : ''}`}>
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
        <TaskStatus task={task} editable={checkable} busy={busy} />
        <DueButton item={task} overdue={isOverdue(task)} editable={canEditTask(task, ctx)} busy={busy} onChange={(dueDate) => run(() => updateTask(task.id, { dueDate }))} />
        {task.assigneeId ? (
          canOpenAssign(assignChoices(task, ctx, members)) ? (
            <button
              type="button"
              className="task-holder task-holder-btn"
              aria-label={`Assigned to ${holder}. Change who this is assigned to`}
              title={`Assigned to ${holder}`}
              disabled={busy}
              onClick={(e) => setAssignAt(clickPoint(e))}
            >
              <Avatar id={task.assigneeId} name={nameOf(task.assigneeId)} size={30} />
            </button>
          ) : (
            <span className="task-holder" title={`Assigned to ${holder}`}>
              <Avatar id={task.assigneeId} name={nameOf(task.assigneeId)} size={30} />
              <span className="sr-only">Assigned to {holder}</span>
            </span>
          )
        ) : (
          <button
            type="button"
            className="icon-btn task-take"
            aria-label={`Assign “${task.title}”`}
            title="Assign"
            disabled={busy}
            onClick={(e) => setAssignAt(clickPoint(e))}
          >
            <Icons.userPlus />
          </button>
        )}
      </span>
      <ErrorNote>{error}</ErrorNote>
      {assignAt && <AssignPicker task={task} at={assignAt} onClose={() => setAssignAt(null)} />}
    </div>
  );
}

// A subproject in its parent's page, laid out like a task row: a checkbox to complete or reopen
// it, its tile and name, and its due date, which its creator can change from here. Once it's
// completed, it's marked Done; the ticked checkbox stands in for the tile's check.
export function SubprojectCard({ project }) {
  const { user, isAdmin } = useAuth();
  const { projects, itemsOf } = useData();
  const { busy, error, run } = useAction();
  const look = projectLook(project, { check: false });
  const Icon = PROJECT_ICON[look.icon];
  const done = project.status === 'completed';
  const ctx = { uid: user.uid, isAdmin };
  const blocker = projectCheckBlocker(project, projects, ctx);
  // Overdue by its items, as on the project's own page (see schedule.js).
  const overdue = Boolean(project.dueDate) && projectSchedule(project, itemsOf(project.id)).status === 'overdue';
  return (
    <div className={`card task-row subproject-row${done ? ' is-done' : ''}`}>
      <input
        type="checkbox"
        className="task-check"
        aria-label={`Completed: ${project.name}`}
        title={blocker || undefined}
        checked={done}
        disabled={Boolean(blocker) || busy}
        onChange={(e) => run(() => updateProject(project.id, { status: projectStatusWhenChecked(e.target.checked) }))}
      />
      <span className={`project-tile project-tile-sm tone-${look.tone}`} aria-hidden="true"><Icon /></span>
      <Link to={projectPath(project.id)} className="stretched task-row-title">{project.name}</Link>
      <span className="task-row-meta">
        {done && <StatusBadge status="done" />}
        <DueButton item={project} overdue={overdue} editable={canManageProject(project, ctx)} busy={busy} onChange={(dueDate) => run(() => updateProject(project.id, { dueDate }))} />
      </span>
      <ErrorNote>{error}</ErrorNote>
    </div>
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

// An arrow that shows or hides what's under a project or task, as in All Projects and task lists.
export function TreeToggle({ open, name, what, onToggle }) {
  return (
    <button
      type="button"
      className={`tree-toggle${open ? ' is-open' : ''}`}
      aria-expanded={open}
      aria-label={`${open ? 'Hide' : 'Show'} ${what} of ${name}`}
      title={open ? `Hide ${what}` : `Show ${what}`}
      onClick={onToggle}
    >
      <Icons.chevron />
    </button>
  );
}

// Tasks with their subtasks under them, which open and close like projects in All Projects.
// Everything starts closed. Takes rows from tree() or subtreeRows() in hierarchy.js; with
// collapsible off (a filtered list), the rows show as given, with no arrows.
export function TaskTree({ rows, collapsible = true }) {
  const [openIds, setOpenIds] = useState(() => new Set());
  const shown = collapsible ? collapsibleRows(rows, openIds) : rows;
  const toggles = shown.some((row) => row.hasChildren);
  const toggle = (id) => setOpenIds((ids) => {
    const next = new Set(ids);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  return (
    <ul className="task-list">
      {shown.map(({ item, depth, hasChildren, open }) => (
        <li key={item.id} className={`tree-row${depth ? ' is-sub' : ''}`} style={depth ? { '--depth': depth } : undefined}>
          {hasChildren
            ? <TreeToggle open={open} name={item.title} what="subtasks" onToggle={() => toggle(item.id)} />
            : toggles && <span className="tree-toggle-spacer" aria-hidden="true" />}
          <TaskRow task={item} />
        </li>
      ))}
    </ul>
  );
}
