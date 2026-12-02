import { useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { formatDue } from '../lib/dates.js';
import { readSectionOpen, saveSectionOpen } from '../lib/section-choice.js';
import { completionStats } from '../lib/health.js';
import { projectSchedule, scheduleSentence } from '../lib/schedule.js';
import {
  ancestorsOf,
  canAddSubproject,
  canManageProject,
  completeBlocker,
  descendantIds,
  projectCheckBlocker,
  projectStatusButton,
  projectTaskRows,
  reopenBlocker,
} from '../lib/hierarchy.js';
import { projectPath } from '../lib/paths.js';
import { isPinned, togglePin } from '../lib/side-pane.js';
import { TASK_FILTERS, emptyTaskText, filterTaskRows } from '../lib/task-list.js';
import { deleteProject, saveSidePane, setProjectIcon, updateProject } from '../lib/api.js';
import { PROJECT_ICONS, projectLook } from '../lib/project-look.js';
import { CompleteButton, DueButton, SubprojectCard, TaskTree } from '../components/cards.jsx';
import { ActionsMenu, ConfirmRow, ErrorNote, Icons, InlineField, Modal, PROJECT_ICON, ScheduleBadge, clickPoint } from '../components/ui.jsx';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// How many of the project's items (main tasks and subprojects) are due on or before its due date (see schedule.js).
function ScheduleRing({ inTime, total }) {
  const circumference = 2 * Math.PI * 88;
  const dash = total ? (inTime / total) * circumference : 0;
  const text = `${inTime} of ${total} ${total === 1 ? 'item' : 'items'} due on time`;
  return (
    <div className="ring" role="img" aria-label={text}>
      <svg width="100%" height="100%" viewBox="0 0 200 200" aria-hidden="true">
        <circle className="ring-track" cx="100" cy="100" r="88" fill="none" strokeWidth="10" />
        <circle className="ring-fill" cx="100" cy="100" r="88" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${dash} ${circumference}`} transform="rotate(-90 100 100)" />
        <circle className="ring-dot" cx="100" cy="12" r="7" />
      </svg>
      <div className="ring-text">
        <span className="ring-number">{inTime}</span>
        <span>of {total} {total === 1 ? 'item' : 'items'} due on time</span>
      </div>
    </div>
  );
}

// A section's heading, which collapses or expands the section under it.
function SectionHeading({ id, title, open, onToggle }) {
  return (
    <h2 id={id} className="list-heading">
      <button type="button" className="section-toggle" aria-expanded={open} title={`${open ? 'Collapse' : 'Expand'} ${title}`} onClick={onToggle}>
        <Icons.chevron />
        {title}
      </button>
    </h2>
  );
}

// "Change project icon": picking one saves it and closes. Automatic goes back to the icon that
// follows the project's state.
function IconPicker({ project, at, onClose }) {
  const { busy, error, run } = useAction();
  const look = projectLook({ ...project, icon: null });
  const Auto = PROJECT_ICON[look.icon];
  const pick = (icon) => run(async () => {
    await setProjectIcon(project.id, icon);
    onClose();
  });
  return (
    <Modal title="Change project icon" at={at} onClose={onClose}>
      <div className="form icon-picker">
        <div className="icon-grid" role="group" aria-label="Project icon">
          <button
            type="button"
            className={`icon-choice${project.icon ? '' : ' is-on'}`}
            aria-pressed={!project.icon}
            aria-label="Automatic"
            title="Automatic: follows how the project is doing"
            disabled={busy}
            onClick={() => pick(null)}
          >
            <Auto />
          </button>
          {PROJECT_ICONS.map(({ key, label }) => {
            const Icon = PROJECT_ICON[key];
            return (
              <button
                key={key}
                type="button"
                className={`icon-choice${project.icon === key ? ' is-on' : ''}`}
                aria-pressed={project.icon === key}
                aria-label={label}
                title={label}
                disabled={busy}
                onClick={() => pick(key)}
              >
                <Icon />
              </button>
            );
          })}
        </div>
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Modal>
  );
}

// Keyed by project, so moving to another project (a subproject, say) starts fresh: an open delete
// confirmation or an error message never carries over to a different project.
export default function ProjectDetail() {
  const { projectId } = useParams();
  return <ProjectPage key={projectId} projectId={projectId} />;
}

function ProjectPage({ projectId }) {
  const { user, isAdmin } = useAuth();
  const { projects, projectById, tasks: allTasks, itemsOf, subprojectsOf, nameOf, sidePane } = useData();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  // Edit mode: the lock is opened, and the name and description can be changed in place.
  const [editing, setEditing] = useState(false);
  const [iconAt, setIconAt] = useState(null);
  const [filter, setFilter] = useState('all');
  // The dashboard, Subprojects and Tasks can each be collapsed; the choice is remembered (see section-choice.js).
  const [open, setOpen] = useState(() => ({
    dashboard: readSectionOpen('dashboard'),
    subprojects: readSectionOpen('subprojects'),
    tasks: readSectionOpen('tasks'),
  }));
  const toggle = (section) => {
    saveSectionOpen(section, !open[section]);
    setOpen({ ...open, [section]: !open[section] });
  };
  const { busy, error, setError, run } = useAction();

  const project = projectById.get(projectId);
  if (!project) {
    return (
      <section className="hero">
        <h1 className="display-sm">This project is gone.</h1>
        <p className="lede">It, or a project it was part of, may have been deleted.</p>
        <Link to="/projects" className="textlink">Back to projects<Icons.chevron /></Link>
      </section>
    );
  }

  // The dashboard counts the project's items: its main tasks and subprojects, not what's under them.
  const items = itemsOf(project.id);
  const stats = completionStats(items);
  const taskRows = filterTaskRows(projectTaskRows(allTasks, project.id), filter);
  const schedule = projectSchedule(project, items);
  const subprojects = subprojectsOf(project.id);
  const ancestors = ancestorsOf(projects, project.id);
  const parent = ancestors[ancestors.length - 1];
  const back = parent ? projectPath(parent.id) : '/projects';
  const isCreator = project.createdBy === user.uid;
  const canManage = canManageProject(project, { uid: user.uid, isAdmin });
  const completed = project.status === 'completed';
  const pinned = isPinned(sidePane, project.id);

  // Everything that disappears along with the project.
  const below = descendantIds(projects, project.id);
  const goneProjectIds = new Set([project.id, ...below]);
  const goneTasks = allTasks.filter((t) => goneProjectIds.has(t.projectId)).length;
  const deleteQuestion = () => {
    const parts = [below.size && plural(below.size, 'subproject', 'subprojects'), goneTasks && plural(goneTasks, 'task', 'tasks')].filter(Boolean);
    return parts.length ? `Delete this project and its ${parts.join(' and ')} for everyone?` : 'Delete this project for everyone?';
  };
  const doDelete = () => run(async () => {
    await deleteProject(project.id);
    navigate(back);
  });

  const setStatus = (status) => {
    const blocker = status === 'completed' ? completeBlocker(project, projects) : reopenBlocker(project, projects);
    if (blocker) setError(blocker);
    else run(() => updateProject(project.id, { status }));
  };

  const statusButton = projectStatusButton(project);
  const statusBlocker = projectCheckBlocker(project, projects, { uid: user.uid, isAdmin });

  const togglePane = () => {
    const result = togglePin(sidePane, project.id);
    if (result.error) setError(result.error);
    else run(() => saveSidePane(user.uid, result.next));
  };

  const manageItems = canManage && (
    <>
      <button type="button" className="menu-item" onClick={() => setStatus(statusButton.status)} disabled={busy}>
        {completed ? 'Reopen' : 'Mark complete'}
      </button>
      <Link to={`${projectPath(project.id)}/edit`} className="menu-item">Edit</Link>
      <button type="button" className="menu-item" onClick={(e) => setIconAt(clickPoint(e))}>Change project icon</button>
      <button type="button" className="menu-item danger" onClick={() => setConfirming(true)}>Delete</button>
    </>
  );

  return (
    <div className="project-detail">
      <div className="detail-bar">
        <Link to={back} className="icon-btn" aria-label={`Back to ${parent ? parent.name : 'projects'}`}><Icons.arrowLeft /></Link>
        <span className="detail-bar-title">{parent ? parent.name : 'Projects'}</span>
        {canManage && (
          <button
            type="button"
            className={`icon-btn lock-btn${editing ? ' is-open' : ''}`}
            aria-pressed={editing}
            aria-label={editing ? 'Done editing' : 'Edit name and description'}
            title={editing ? 'Done editing (changes save as you leave each box)' : 'Edit name and description'}
            onClick={() => setEditing(!editing)}
          >
            {editing ? <Icons.unlock /> : <Icons.lock width="20" height="20" />}
          </button>
        )}
        <ActionsMenu label="Project actions">
          <Link to={isCreator ? '/me' : `/members/${project.createdBy}`} className="menu-item menu-info">
            Created by {isCreator ? 'you' : nameOf(project.createdBy)}
          </Link>
          <button type="button" className="menu-item pin-toggle" onClick={togglePane} disabled={busy} aria-pressed={pinned}>
            {pinned ? 'Remove from side pane' : 'Add to side pane'}
          </button>
          {manageItems}
        </ActionsMenu>
      </div>

      <section className="hero hero-project enter">
        {ancestors.length > 0 && (
          <nav aria-label="Part of" className="crumbs">
            <span>Part of</span>
            {ancestors.map((a, i) => (
              <span key={a.id}>{i > 0 && '› '}<Link to={projectPath(a.id)}>{a.name}</Link></span>
            ))}
          </nav>
        )}
        {editing && canManage ? (
          <div className="edit-fields">
            <h1 className="sr-only">{project.name}</h1>
            <InlineField label="Project name" className="field title-field" value={project.name} required maxLength={80} autoFocus onSave={(name) => run(() => updateProject(project.id, { name }))} />
            <InlineField label="Project description" multiline value={project.description || ''} maxLength={2000} placeholder="What's this about? Where?" onSave={(description) => run(() => updateProject(project.id, { description }))} />
            <label className="lbl">Due date
              <input className="field" type="date" value={project.dueDate || ''} onChange={(e) => run(() => updateProject(project.id, { dueDate: e.target.value || null }))} />
            </label>
          </div>
        ) : (
          <>
            <h1 className="display-sm">{project.name.replace(/[.!?]$/, '')}.</h1>
            {project.description && <p className="lede preline">{project.description}</p>}
          </>
        )}
        {(completed || project.dueDate || canManage || (isAdmin && !isCreator)) && (
          <div className="meta-row">
            <CompleteButton
              completed={completed}
              action={statusButton}
              editable={canManage}
              busy={busy}
              blocker={statusBlocker}
              what="project"
              onPress={setStatus}
            />
            <DueButton
              item={project}
              overdue={schedule.status === 'overdue'}
              editable={canManage}
              busy={busy}
              iconSize={16}
              onChange={(dueDate) => run(() => updateProject(project.id, { dueDate }))}
            />
            {isAdmin && !isCreator && <span className="admin-note"><Icons.admin width="16" height="16" />You can manage this as an admin.</span>}
          </div>
        )}
        {confirming && (
          <ConfirmRow question={deleteQuestion()} busy={busy} onConfirm={doDelete} onCancel={() => setConfirming(false)} />
        )}
        <ErrorNote>{error}</ErrorNote>
      </section>

      {/* Collapsed, it's one bar with the schedule and the percentage; pressing it opens it again. */}
      {open.dashboard ? (
        <section aria-label="Project schedule" className="dark-band">
          <button type="button" className="dash-toggle" aria-expanded="true" aria-label="Collapse dashboard" title="Collapse dashboard" onClick={() => toggle('dashboard')}>
            <Icons.chevron />
          </button>
          <div className="health-top">
            <ScheduleRing inTime={schedule.inTime} total={schedule.total} />
            <div className="dark-copy">
              <ScheduleBadge status={schedule.status} label={schedule.label} />
              <p className="dark-sentence words">
                {scheduleSentence(schedule, formatDue).split(' ').map((word, i) => (
                  <span key={i} className="word" style={{ '--i': i }}>{word} </span>
                ))}
              </p>
            </div>
          </div>
          <div className="tiles">
            <div className="tile tile-unfinished"><Icons.clipboard /><span className="tile-n">{stats.unfinished}</span><span>Items Unfinished</span></div>
            <div className="tile tile-finished"><Icons.checkCircle /><span className="tile-n">{stats.finished}</span><span>Items Finished</span></div>
            <div className="tile tile-total"><Icons.layers /><span className="tile-n">{stats.total}</span><span>Total Items</span></div>
          </div>
          <div className="percent-row">
            <span>Percentage complete</span>
            <span className="percent-n">{stats.percent}%</span>
          </div>
        </section>
      ) : (
        <section aria-label="Project schedule" className="dark-band is-collapsed">
          <button type="button" className="dash-summary" aria-expanded="false" title="Expand dashboard" onClick={() => toggle('dashboard')}>
            <ScheduleBadge status={schedule.status} label={schedule.label} />
            <span className="dash-percent">{stats.percent}% complete</span>
            <Icons.chevron className="dash-chevron" />
          </button>
        </section>
      )}

      {/* A completed project can't get new subprojects, so with none it has no section. */}
      {(subprojects.length > 0 || canAddSubproject(project)) && (
        <section aria-labelledby="h-subprojects" className="detail-section">
          <div className="list-head">
            <div className="list-title">
              <SectionHeading id="h-subprojects" title="Subprojects" open={open.subprojects} onToggle={() => toggle('subprojects')} />
              {canAddSubproject(project) && (
                <Link to={`${projectPath(project.id)}/subprojects/new`} className="pill pill-icon pill-icon-sm" aria-label="Add a subproject" title="Add a subproject"><Icons.plus /></Link>
              )}
            </div>
          </div>
          {open.subprojects && subprojects.length > 0 && (
            <div className="project-list">
              {subprojects.map((p) => <SubprojectCard key={p.id} project={p} />)}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="h-project-tasks" className="detail-section">
        <div className="list-head">
          <div className="list-title">
            <SectionHeading id="h-project-tasks" title="Tasks" open={open.tasks} onToggle={() => toggle('tasks')} />
            <Link to={`${projectPath(project.id)}/tasks/new`} className="pill pill-icon pill-icon-sm" aria-label="Add a task" title="Add a task"><Icons.plus /></Link>
          </div>
          {open.tasks && (
            <div className="tabs" role="group" aria-label="Show">
              {Object.entries(TASK_FILTERS).map(([key, text]) => (
                <button key={key} type="button" className={`tab${filter === key ? ' is-on' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{text}</button>
              ))}
            </div>
          )}
        </div>
        {open.tasks && (taskRows.length ? (
          // In the All tab, subtasks fold under their task; the To do and Done tabs are flat.
          <TaskTree key={filter} rows={taskRows} collapsible={filter === 'all'} />
        ) : (
          <p className="empty">
            {emptyTaskText(filter)}
            {filter === 'all' && <> <Link to={`${projectPath(project.id)}/tasks/new`}>Add the first one</Link>.</>}
          </p>
        ))}
      </section>

      {iconAt && canManage && <IconPicker project={project} at={iconAt} onClose={() => setIconAt(null)} />}
      <Outlet />
    </div>
  );
}
