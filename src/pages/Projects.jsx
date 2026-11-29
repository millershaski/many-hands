import { useState } from 'react';
import { Link, Outlet, useMatch } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useData } from '../lib/data.jsx';
import { filterProjects, indentsSubprojects } from '../lib/filter.js';
import { tree } from '../lib/hierarchy.js';
import { TopBar } from '../components/Layout.jsx';
import { ProjectCard } from '../components/cards.jsx';
import { Icons } from '../components/ui.jsx';

// Every project, active and completed, with subprojects indented under their parents.
// Master-detail from 900px up. Under 900px, the list and the detail are separate full pages.
export default function ProjectsPage() {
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
        <TopBar>Projects</TopBar>
        <section className="hero hero-list enter">
          <p className="eyebrow">{COMMUNITY_NAME}</p>
          <h1 className="display">Projects</h1>
          <div className="hero-actions">
            <Link to="/projects/new" className="pill pill-icon" aria-label="New project" title="New project"><Icons.plus /></Link>
          </div>
        </section>
        {projects.length > 0 && (
          <div className="list-tools" role="search">
            <label className="sr-only" htmlFor="project-search">Search projects</label>
            <input
              id="project-search"
              type="search"
              className="field"
              placeholder="Search projects"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}
        <section className="md-cards" aria-labelledby="h-all-projects">
          <h2 id="h-all-projects" className="list-heading">All projects</h2>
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
      <div className="md-detail">
        {!hasDetail && <p className="md-empty">Select a project to view more details</p>}
        <Outlet />
      </div>
    </div>
  );
}
