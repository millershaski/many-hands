import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData, useOnline } from '../lib/data.jsx';
import { useAction } from '../lib/errors.js';
import { generateStressData } from '../lib/stress-seed.js';
import { navLinks } from '../lib/nav.js';
import { pageOf, projectPath } from '../lib/paths.js';
import AssistantMount from '../assistant/index.jsx';
import { Avatar, ErrorNote, Icons, Loading, Logo } from './ui.jsx';

const ICONS = {
  '/': Icons.home,
  '/projects': Icons.projects,
  '/calendar': Icons.calendar,
  '/admin': Icons.admin,
};

// Fills the app with stress test data (see stress-data.js), then opens the new project.
function GenerateTestData() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { busy, error, run } = useAction();
  const [progress, setProgress] = useState(null);
  const generate = () => run(async () => {
    const projectId = await generateStressData(user.uid, setProgress);
    navigate(projectPath(projectId));
  });
  const percent = progress ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <div className="side-tools">
      <button type="button" className="side-tool" disabled={busy} onClick={generate} title="Adds 20 test people and Stress Test Project, with 60 tasks and 240 subtasks">
        {busy ? `Generating… ${percent}%` : 'Generate Test Data'}
      </button>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

// One <nav>: a bottom bar under 900px, a left sidebar from 900px up.
export default function Layout() {
  const { member, isAdmin } = useAuth();
  const links = navLinks(isAdmin);
  const { loading, sidePaneProjects } = useData();
  const online = useOnline();
  const { pathname } = useLocation();

  // Scroll to the top on a new page, but not when a dialog opens over the current one.
  const page = pageOf(pathname);
  useEffect(() => {
    // 'instant', so the CSS smooth scrolling for in-page links doesn't animate a page change.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <Logo size={30} />
          Many Hands
        </NavLink>
        <nav aria-label="Main" className="nav-links" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
          {links.map(({ to, label, end }) => {
            const Icon = ICONS[to];
            return (
              <NavLink key={to} to={to} end={end} className="nav-link">
                <Icon />
                {label}
              </NavLink>
            );
          })}
        </nav>
        <nav aria-labelledby="side-projects-head" className="side-projects">
          <span id="side-projects-head" className="side-projects-head">Quick Access</span>
          {sidePaneProjects.map((p) => (
            <NavLink key={p.id} to={projectPath(p.id)} className="side-project">{p.name}</NavLink>
          ))}
          {!loading && !sidePaneProjects.length && (
            <span className="side-projects-empty">Projects are automatically added here</span>
          )}
        </nav>
        <GenerateTestData />
        {member && (
          <NavLink to="/me" className="sidebar-me">
            <Avatar id={member.id} name={member.name} size={32} />
            <span>{member.name}</span>
          </NavLink>
        )}
      </aside>
      <main className="content">
        {!online && (
          <div role="status" className="offline-pill">
            <Icons.offline />
            You're offline. What you've already seen is saved on this device.
          </div>
        )}
        {loading ? <Loading /> : <Outlet />}
      </main>
      {!loading && <AssistantMount />}
    </div>
  );
}

// The small centered title bar at the top of each mobile screen.
export function TopBar({ children }) {
  return <header className="topbar">{children}</header>;
}
