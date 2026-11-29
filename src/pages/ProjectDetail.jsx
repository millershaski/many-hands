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
  reopenBlocker,
} from '../lib/hierarchy.js';
import { projectPath } from '../lib/paths.js';
import { isPinned, togglePin } from '../lib/side-pane.js';
import { deleteProject, saveSidePane, updateProject } from '../lib/api.js';
import { TopBar } from '../components/Layout.jsx';
import { HeldTaskCard, OpenTaskCard, ProjectCard } from '../components/cards.jsx';
import { Avatar, ConfirmRow, ErrorNote, HealthBadge, Icons, StatusBadge } from '../components/ui.jsx';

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
      </svg>
      <div className="ring-text">
        <span className="ring-number">{assigned}</span>
        <span>of {total} {total === 1 ? 'task has' : 'tasks have'} someone</span>
      </div>
    </div>
  );
}

function Group({ id, title, chip, tasks, empty, open }) {
  return (
    <div id={id} className="group">
      <div className="group-head">
        <h3>{title} <span className="group-count">{tasks.length}</span></h3>
        <HealthBadge label={chip} />
      </div>
      {tasks.length ? (
        tasks.map((task) => (open ? <OpenTaskCard key={task.id} task={task} /> : <HeldTaskCard key={task.id} task={task} />))
      ) : (
        <p className="group-empty">{empty}</p>
      )}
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

  return (
    <div className="project-detail">
      <TopBar>
        <Link to={back} className="topbar-back">‹ {parent ? parent.name : 'Projects'}</Link>
        <span className="topbar-title">{project.name}</span>
      </TopBar>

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
        <div className="hero-actions hero-actions-row">
          <Link to={`${projectPath(project.id)}/tasks/new`} className="pill">Add a task</Link>
          {canAddSubproject(project) && (
            <Link to={`${projectPath(project.id)}/subprojects/new`} className="pill pill-plain">Add a subproject</Link>
          )}
          {groups.unclaimed.length > 0 && (
            <button type="button" className="textlink" onClick={() => scrollTo('group-unclaimed')}>See what still needs someone<Icons.chevron /></button>
          )}
        </div>
        {!confirming && (
          <div className="owner-actions">
            <button type="button" className="textlink pin-toggle" onClick={togglePane} disabled={busy} aria-pressed={pinned}>
              {pinned ? 'Remove from side pane' : 'Add to side pane'}
            </button>
            {canManage && (
              <>
                <button type="button" className="textlink" onClick={() => setStatus(completed ? 'active' : 'completed')} disabled={busy}>
                  {completed ? 'Reopen' : 'Mark complete'}
                </button>
                <Link to={`${projectPath(project.id)}/edit`} className="textlink">Edit</Link>
                <button type="button" className="textlink danger" onClick={() => setConfirming(true)}>Delete</button>
              </>
            )}
          </div>
        )}
        {confirming && (
          <ConfirmRow question={deleteQuestion()} busy={busy} onConfirm={doDelete} onCancel={() => setConfirming(false)} />
        )}
        <ErrorNote>{error}</ErrorNote>
      </section>

      <section aria-label="How this project is doing" className="dark-band">
        <HealthRing assigned={health.assigned} total={health.total} />
        <div className="dark-copy">
          <HealthBadge label={health.label} />
          <p className="dark-sentence words">
            {healthSentence(health).split(' ').map((word, i) => (
              <span key={i} className="word" style={{ '--i': i }}>{word} </span>
            ))}
          </p>
          <div className="tiles">
            <button type="button" className="tile" onClick={() => scrollTo('group-doing')}><span className="tile-n">{started}</span><span>Covered</span></button>
            <button type="button" className="tile" onClick={() => scrollTo('group-todo')}><span className="tile-n">{groups.todo.length}</span><span>Thin</span></button>
            <button type="button" className="tile" onClick={() => scrollTo('group-unclaimed')}><span className="tile-n">{groups.unclaimed.length}</span><span>Unclaimed</span></button>
          </div>
        </div>
      </section>

      {subprojects.length > 0 && (
        <section aria-labelledby="h-subprojects" className="band">
          <div className="band-inner stack-md">
            <div className="section-head">
              <h2 id="h-subprojects" className="headline">Subprojects.</h2>
              <p className="sub">
                {doneSubprojects} of {plural(subprojects.length, 'subproject', 'subprojects')} completed.
                {!completed && doneSubprojects < subprojects.length && ' They all need to be completed before this project can be.'}
              </p>
            </div>
            <div className="grid grid-cards">
              {subprojects.map((p) => <ProjectCard key={p.id} project={p} />)}
            </div>
          </div>
        </section>
      )}

      <section aria-label="Tasks by status" className="board">
        <div className="section-head">
          <h2 className="headline">Who's on what.</h2>
          <p className="sub">Take a task and it's yours. Open a task to see its subtasks.</p>
        </div>
        <div className="board-grid">
          <Group id="group-unclaimed" title="Unclaimed" chip="Unclaimed" tasks={groups.unclaimed} open empty="Nothing here. Every task has someone." />
          <Group id="group-todo" title="To do" chip="Thin" tasks={groups.todo} empty="Nobody is waiting to start." />
          <Group id="group-doing" title="Doing" chip="Covered" tasks={groups.doing} empty="Nothing underway yet." />
          <Group id="group-done" title="Done" chip="Covered" tasks={groups.done} empty="Nothing finished yet." />
        </div>
      </section>

      <details className="legend">
        <summary className="textlink">How these labels work</summary>
        <div className="legend-grid">
          <div><HealthBadge label="Covered" /><span>Every task has someone. On the board, it marks tasks that are underway or done.</span></div>
          <div><HealthBadge label="Thin" /><span>Some tasks still need someone. On the board, it marks tasks someone holds but hasn't started.</span></div>
          <div><HealthBadge label="At risk" /><span>Most tasks still need someone.</span></div>
          <div><HealthBadge label="Orphaned" /><span>The project has no tasks yet.</span></div>
        </div>
      </details>

      <Outlet />
    </div>
  );
}
