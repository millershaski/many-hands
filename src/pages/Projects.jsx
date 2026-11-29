import { useState } from 'react';
import { Link, Outlet, useMatch } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { filterProjects, indentsSubprojects } from '../lib/filter.js';
import { tree } from '../lib/hierarchy.js';
import { projectCountLabel } from '../lib/project-look.js';
import { ProjectCard } from '../components/cards.jsx';
import { Avatar, Icons, Logo } from '../components/ui.jsx';

// Every project, active and completed, with subprojects indented under their parents.
// Master-detail from 900px up. Under 900px, the list and the detail are separate full pages.
export default function ProjectsPage() {
  const { member } = useAuth();
  const { projects } = useData();
  const match = useMatch('/projects/:projectId/*');
  const selectedId = match?.params.projectId;
  const hasDetail = selectedId && selectedId !== 'new';

  const [search, setSearch] = useState('');
  const shown = filterProjects(tree(projects), search);
  const indent = indentsSubprojects(search);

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
              {projects.length > 0 && <span className="muted-sm">{projectCountLabel(projects.length)}</span>}
            </div>
            {shown.length ? (
              shown.map(({ item, depth }) => (
                <ProjectCard key={item.id} project={item} depth={indent ? depth : 0} selected={item.id === selectedId} />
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
