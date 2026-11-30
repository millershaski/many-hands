import { useEffect, useState } from 'react';
import { Link, Outlet, useMatch } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { filterProjects, indentsSubprojects } from '../lib/filter.js';
import { ancestorsOf, collapsibleRows, tree } from '../lib/hierarchy.js';
import { ProjectCard } from '../components/cards.jsx';
import { Avatar, Icons, Logo } from '../components/ui.jsx';

// Every project, active and completed, with subprojects indented under their parents. Projects
// with subprojects can be opened and closed; they start closed.
// Master-detail from 900px up. Under 900px, the list and the detail are separate full pages.
export default function ProjectsPage() {
  const { member } = useAuth();
  const { projects } = useData();
  const match = useMatch('/projects/:projectId/*');
  const selectedId = match?.params.projectId;
  const hasDetail = selectedId && selectedId !== 'new';

  const [search, setSearch] = useState('');
  const [openIds, setOpenIds] = useState(() => new Set());
  const indent = indentsSubprojects(search);
  // While searching, every match shows, without indents. Otherwise only what's opened.
  const shown = indent ? collapsibleRows(tree(projects), openIds) : filterProjects(tree(projects), search);
  const toggles = shown.some((row) => row.hasChildren);
  const toggle = (id) => setOpenIds((ids) => {
    const next = new Set(ids);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  // A subproject opened from elsewhere (Quick Access, say) shows in the list: open everything above it.
  const selectedAncestors = selectedId ? ancestorsOf(projects, selectedId).map((p) => p.id).join() : '';
  useEffect(() => {
    if (!selectedAncestors) return;
    setOpenIds((ids) => new Set([...ids, ...selectedAncestors.split(',')]));
  }, [selectedAncestors]);

  return (
    <div className={`md${hasDetail ? ' md-has-detail' : ''}`}>
      <div className="md-list">
        <header className="app-header enter">
          {/* Phones only: the side pane shows the app name and your name on wide screens. */}
          <div className="app-header-bar">
            <span className="app-brand"><Logo size={36} />Many Hands</span>
            <Link to="/me" className="app-me" aria-label="Me" title="Me">
              <Avatar id={member.id} name={member.name} size={38} />
            </Link>
          </div>
          <p className="eyebrow">{COMMUNITY_NAME}</p>
          <h1 className="display">Projects</h1>
        </header>
        <div className="sheet">
          <div className="list-tools list-tools-row" role="search">
            <label className="search-field">
              <Icons.search />
              <span className="sr-only">Search projects</span>
              <input
                type="search"
                className="field"
                placeholder="Search projects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <Link to="/projects/new" className="pill pill-icon add-btn" aria-label="New project" title="New project"><Icons.plus /></Link>
          </div>
          <section className="md-cards" aria-labelledby="h-all-projects">
            <div className="list-head">
              <h2 id="h-all-projects" className="list-heading">All projects</h2>
            </div>
            {shown.length ? (
              shown.map(({ item, depth, hasChildren, open }) => (
                <div key={item.id} className={`project-row${indent && depth ? ' is-sub' : ''}`} style={indent && depth ? { '--depth': depth } : undefined}>
                  {hasChildren ? (
                    <button
                      type="button"
                      className={`tree-toggle${open ? ' is-open' : ''}`}
                      aria-expanded={open}
                      aria-label={`${open ? 'Hide' : 'Show'} subprojects of ${item.name}`}
                      title={open ? 'Hide subprojects' : 'Show subprojects'}
                      onClick={() => toggle(item.id)}
                    >
                      <Icons.chevron />
                    </button>
                  ) : toggles && <span className="tree-toggle-spacer" aria-hidden="true" />}
                  <ProjectCard project={item} selected={item.id === selectedId} />
                </div>
              ))
            ) : projects.length ? (
              <p className="empty">
                No projects match "{search.trim()}".{' '}
                <button type="button" className="textlink" onClick={() => setSearch('')}>Clear search</button>
              </p>
            ) : (
              <p className="empty">No projects yet. Start the first one.</p>
            )}
          </section>
        </div>
      </div>
      <div className="md-detail">
        {!hasDetail && <p className="md-empty">Select a project to view more details</p>}
        <Outlet />
      </div>
    </div>
  );
}
