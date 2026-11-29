import { useState } from 'react';
import { Link, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { groupTasks, healthSentence, taskHealth } from '../lib/health.js';
import {
  ancestorsOf,
  canAddSubproject,
  canManageProject,
  completeBlocker,
  descendantIds,
  projectTaskRows,
  reopenBlocker,
} from '../lib/hierarchy.js';
import { projectPath } from '../lib/paths.js';
import { isPinned, togglePin } from '../lib/side-pane.js';
import { TASK_FILTERS, emptyTaskText, filterTaskRows } from '../lib/task-list.js';
import { deleteProject, saveSidePane, updateProject } from '../lib/api.js';
import { ProjectCard, TaskRow } from '../components/cards.jsx';
import { ActionsMenu, Avatar, ConfirmRow, ErrorNote, HealthBadge, Icons, StatusBadge } from '../components/ui.jsx';

const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function HealthRing({ assigned, total }) {
  const circumference = 2 * Math.PI * 88;
  const dash = total ? (assigned / total) * circumference : 0;
  const text = `${assigned} of ${total} ${total === 1 ? 'task has' : 'tasks have'} someone`;
  return (
    <div className="ring" role="img" aria-label={text}>
      <svg width="100%" height="100%" viewBox="0 0 200 200" aria-hidden="true">
        <circle className="ring-track" cx="100" cy="100" r="88" fill="none" strokeWidth="10" />
        <circle className="ring-fill" cx="100" cy="100" r="88" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${dash} ${circumference}`} transform="rotate(-90 100 100)" />
        <circle className="ring-dot" cx="100" cy="12" r="7" />
      </svg>
      <div className="ring-text">
        <span className="ring-number">{assigned}</span>
        <span>of {total} {total === 1 ? 'task has' : 'tasks have'} someone</span>
      </div>
    </div>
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
  const { projects, projectById, tasks: allTasks, topTasksOf, subprojectsOf, nameOf, sidePane } = useData();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [filter, setFilter] = useState('all');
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

  const tasks = topTasksOf(project.id);
  const taskRows = filterTaskRows(projectTaskRows(allTasks, project.id), filter);
  const health = taskHealth(tasks);
  const groups = groupTasks(tasks);
  const subprojects = subprojectsOf(project.id);
  const doneSubprojects = subprojects.filter((p) => p.status === 'completed').length;
  const ancestors = ancestorsOf(projects, project.id);
  const parent = ancestors[ancestors.length - 1];
  const back = parent ? projectPath(parent.id) : '/projects';
  const isCreator = project.createdBy === user.uid;
  const canManage = canManageProject(project, { uid: user.uid, isAdmin });
  const completed = project.status === 'completed';
  const pinned = isPinned(sidePane, project.id);
  const creatorName = nameOf(project.createdBy);
  const started = groups.doing.length + groups.done.length;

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

  const togglePane = () => {
    const result = togglePin(sidePane, project.id);
    if (result.error) setError(result.error);
    else run(() => saveSidePane(user.uid, result.next));
  };

  const manageItems = canManage && (
    <>
      <button type="button" className="menu-item" onClick={() => setStatus(completed ? 'active' : 'completed')} disabled={busy}>
        {completed ? 'Reopen' : 'Mark complete'}
      </button>
      <Link to={`${projectPath(project.id)}/edit`} className="menu-item">Edit</Link>
      <button type="button" className="menu-item danger" onClick={() => setConfirming(true)}>Delete</button>
    </>
  );

  return (
    <div className="project-detail">
      <div className="detail-bar">
        <Link to={back} className="icon-btn" aria-label={`Back to ${parent ? parent.name : 'projects'}`}><Icons.arrowLeft /></Link>
        <span className="detail-bar-title">{parent ? parent.name : 'Projects'}</span>
        {/* The side pane button only applies on wide screens, so phones only get the menu when there's more in it. */}
        <ActionsMenu label="Project actions" className={canManage ? '' : 'pin-only'}>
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
        <h1 className="display-sm">{project.name.replace(/[.!?]$/, '')}.</h1>
        {project.description && <p className="lede preline">{project.description}</p>}
        <div className="meta-row">
          <StatusBadge status={project.status} />
          <Link to={isCreator ? '/me' : `/members/${project.createdBy}`} className="owner-link">
            <Avatar id={project.createdBy} name={creatorName} size={28} />
            Started by {isCreator ? 'you' : creatorName}
          </Link>
          {isAdmin && !isCreator && <span className="admin-note"><Icons.admin width="16" height="16" />You can manage this as an admin.</span>}
        </div>
        <div className="project-actions">
          <Link to={`${projectPath(project.id)}/tasks/new`} className="pill pill-square"><Icons.plus />Add a task</Link>
          {canAddSubproject(project) && (
            <Link to={`${projectPath(project.id)}/subprojects/new`} className="pill pill-square pill-outline"><Icons.layers />Add a subproject</Link>
          )}
        </div>
        {groups.unclaimed.length > 0 && (
          <button type="button" className="jump-row" onClick={() => scrollTo('project-tasks')}>
            See what still needs someone<Icons.chevronDown />
          </button>
        )}
        {confirming && (
          <ConfirmRow question={deleteQuestion()} busy={busy} onConfirm={doDelete} onCancel={() => setConfirming(false)} />
        )}
        <ErrorNote>{error}</ErrorNote>
      </section>

      <section aria-label="How this project is doing" className="dark-band">
        <div className="health-top">
          <HealthRing assigned={health.assigned} total={health.total} />
          <div className="dark-copy">
            <HealthBadge label={health.label} />
            <p className="dark-sentence words">
              {healthSentence(health).split(' ').map((word, i) => (
                <span key={i} className="word" style={{ '--i': i }}>{word} </span>
              ))}
            </p>
          </div>
        </div>
        <div className="tiles">
          <div className="tile"><Icons.shield /><span className="tile-n">{started}</span><span>Covered</span></div>
          <div className="tile"><Icons.layers /><span className="tile-n">{groups.todo.length}</span><span>Thin</span></div>
          <div className="tile"><Icons.user /><span className="tile-n">{groups.unclaimed.length}</span><span>Unclaimed</span></div>
        </div>
      </section>

      {subprojects.length > 0 && (
        <section aria-labelledby="h-subprojects" className="detail-section">
          <div className="list-head">
            <h2 id="h-subprojects" className="list-heading">Subprojects</h2>
            <span className="muted-sm">{doneSubprojects} of {subprojects.length} completed</span>
          </div>
          {!completed && doneSubprojects < subprojects.length && (
            <p className="muted-sm">They all need to be completed before this project can be.</p>
          )}
          <div className="project-list">
            {subprojects.map((p) => <ProjectCard key={p.id} project={p} />)}
          </div>
        </section>
      )}

      <section id="project-tasks" aria-labelledby="h-project-tasks" className="detail-section project-tasks">
        <div className="list-head">
          <h2 id="h-project-tasks" className="list-heading">Tasks</h2>
          <div className="tabs" role="group" aria-label="Show">
            {Object.entries(TASK_FILTERS).map(([key, text]) => (
              <button key={key} type="button" className={`tab${filter === key ? ' is-on' : ''}`} aria-pressed={filter === key} onClick={() => setFilter(key)}>{text}</button>
            ))}
          </div>
        </div>
        {taskRows.length ? (
          <ul className="task-list">
            {taskRows.map(({ item, depth }) => <TaskRow key={item.id} task={item} depth={depth} />)}
          </ul>
        ) : (
          <p className="empty">
            {emptyTaskText(filter)}
            {filter === 'all' && <> <Link to={`${projectPath(project.id)}/tasks/new`}>Add the first one</Link>.</>}
          </p>
        )}
      </section>

      <Outlet />
    </div>
  );
}
