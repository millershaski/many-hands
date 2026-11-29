import { useState } from 'react';
import { Link, Outlet, useMatch } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useData } from '../lib/data.jsx';
import { PROJECT_VIEWS, filterProjects, indentsSubprojects } from '../lib/filter.js';
import { tree } from '../lib/hierarchy.js';
import { TopBar } from '../components/Layout.jsx';
import { ProjectCard } from '../components/cards.jsx';
import { Segmented } from '../components/ui.jsx';

// Every project, with subprojects indented under their parents.
// Master-detail from 900px up. Under 900px, the list and the detail are separate full pages.
export default function ProjectsPage() {
  const { projects } = useData();
  const match = useMatch('/projects/:projectId/*');
  const selectedId = match?.params.projectId;
  const hasDetail = selectedId && selectedId !== 'new';

  // Completed projects are hidden by default so the list shows what still needs work.
  const [view, setView] = useState('active');
  const [search, setSearch] = useState('');
  const shown = filterProjects(tree(projects), { view, search });
  const filtering = view !== 'all' || search.trim();
  const indent = indentsSubprojects({ view, search });

  const emptyText = () => {
    if (!projects.length) return 'No projects yet. Start the first one.';
    if (search.trim()) return `No ${view === 'all' ? '' : `${PROJECT_VIEWS[view].toLowerCase()} `}projects match "${search.trim()}".`;
    if (view === 'completed') return 'Nothing has been completed yet.';
    return 'No active projects. Everything is completed.';
  };

  return (
    <div className={`md${hasDetail ? ' md-has-detail' : ''}`}>
      <div className="md-list">
        <TopBar>Projects</TopBar>
        <section className="hero hero-list enter">
          <p className="eyebrow">{COMMUNITY_NAME}</p>
          <h1 className="display">Projects.</h1>
          <p className="lede">Everything the group is working on.</p>
          <div className="hero-actions">
            <Link to="/projects/new" className="pill">New project</Link>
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
            <Segmented label="Show" name="project-view" options={PROJECT_VIEWS} value={view} onChange={setView} />
            <p className="muted-sm" aria-live="polite">
              {filtering ? `Showing ${shown.length} of ${projects.length}` : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}`}
            </p>
          </div>
        )}
        <div className="md-cards">
          {shown.length ? (
            shown.map(({ item, depth }) => (
              <ProjectCard key={item.id} project={item} depth={indent ? depth : 0} selected={item.id === selectedId} />
            ))
          ) : (
            <p className="empty">
              {emptyText()}
              {filtering && projects.length > 0 && (
                <> <button type="button" className="textlink" onClick={() => { setSearch(''); setView('all'); }}>Show all projects</button></>
              )}
            </p>
          )}
        </div>
      </div>
      <div className="md-detail">
        {!hasDetail && <p className="md-empty">Select a project to see who's on what.</p>}
        <Outlet />
      </div>
    </div>
  );
}
