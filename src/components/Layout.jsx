import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useData, useOnline } from '../lib/data.jsx';
import { START_PATH, navLinks, phoneLinks } from '../lib/nav.js';
import { onNotice } from '../lib/notices.js';
import { pageOf, projectPath } from '../lib/paths.js';
import AssistantMount from '../assistant/index.jsx';
import { Avatar, Icons, Loading, Logo } from './ui.jsx';

const ICONS = {
  '/me': Icons.home,
  '/projects': Icons.projects,
  '/calendar': Icons.calendar,
  '/search': (p) => <Icons.search width="24" height="24" {...p} />,
  '/admin': Icons.admin,
};

// The latest app-wide notice (see notices.js), at the bottom of the screen until it's dismissed
// or a few seconds pass.
function Notice() {
  const [message, setMessage] = useState('');
  useEffect(() => onNotice(setMessage), []);
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(''), 8000);
    return () => clearTimeout(timer);
  }, [message]);
  if (!message) return null;
  return (
    <div role="alert" className="notice">
      <span>{message}</span>
      <button type="button" className="notice-close" aria-label="Dismiss" title="Dismiss" onClick={() => setMessage('')}>×</button>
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
        <NavLink to={START_PATH} className="brand">
          <Logo size={30} />
          Action!
        </NavLink>
        <nav aria-label="Main" className="nav-links" style={{ gridTemplateColumns: `repeat(${phoneLinks(links).length}, minmax(0, 1fr))` }}>
          {links.map(({ to, label, end, wideOnly }) => {
            const Icon = ICONS[to];
            return (
              <NavLink key={to} to={to} end={end} className={`nav-link${wideOnly ? ' wide-only' : ''}`}>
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
      <Notice />
    </div>
  );
}

// The small centered title bar at the top of each mobile screen.
export function TopBar({ children }) {
  return <header className="topbar">{children}</header>;
}
