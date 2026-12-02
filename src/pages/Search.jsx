import { useEffect, useRef, useState } from 'react';
import { auth } from '../firebase.js';
import { CHAT_ENDPOINT } from '../assistant/config.js';
import { streamChat } from '../assistant/client.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { todayISO } from '../lib/dates.js';
import { applySearch, describeQuery, isEmptyQuery, keywordQuery, parseSearchReply, searchMessages } from '../lib/ai-search.js';
import { MyTaskCard, ProjectCard } from '../components/cards.jsx';
import { TopBar } from '../components/Layout.jsx';
import { Icons } from '../components/ui.jsx';

// The filters for a request: from the AI (see ai-search.js), through the assistant's Worker. Null
// when the AI isn't there or can't help (not set up, offline, too many requests, an odd reply).
async function askAI(question, { members, projects, uid, signal }) {
  if (!CHAT_ENDPOINT || !auth?.currentUser) return null;
  try {
    const token = await auth.currentUser.getIdToken();
    const messages = searchMessages({ question, members, projects, today: todayISO() });
    const { content } = await streamChat({ endpoint: CHAT_ENDPOINT, token, messages, signal, onText: () => {} });
    const query = parseSearchReply(content, { members, projects, uid });
    return query && !isEmptyQuery(query) ? query : null;
  } catch {
    return null;
  }
}

// AI search: ask in plain words ("Maya's overdue audio tasks", "anything about sound effects").
// The filters it understood show above the results. Without the AI, it's a search for the words.
export default function SearchPage() {
  const { user } = useAuth();
  const { members, projects, tasks, nameOf, projectById } = useData();
  const [text, setText] = useState('');
  const [query, setQuery] = useState(null);
  const [plain, setPlain] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);

  const search = async (e) => {
    e.preventDefault();
    const question = text.trim();
    if (!question) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    const found = await askAI(question, { members, projects, uid: user.uid, signal: controller.signal });
    // A newer search, or leaving the page, wins.
    if (pending.current !== controller || controller.signal.aborted) return;
    setPlain(!found);
    setQuery(found || keywordQuery(question));
    setBusy(false);
  };

  // Worked out from the data each time, so the results stay current as things change.
  const { results, total } = query ? applySearch(query, { projects, tasks, today: todayISO() }) : { results: [], total: 0 };
  const foundProjects = results.filter((r) => r.kind === 'project');
  const foundTasks = results.filter((r) => r.kind !== 'project');

  return (
    <>
      <TopBar>Search</TopBar>
      <section className="hero enter">
        <h1 className="display">Search.</h1>
        <form className="search-form" role="search" onSubmit={search}>
          <label className="search-field">
            <Icons.search />
            <span className="sr-only">Search</span>
            <input
              type="search"
              className="field"
              placeholder="e.g. Maya's overdue audio tasks"
              maxLength={500}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <button type="submit" className="pill" disabled={busy || !text.trim()}>{busy ? 'Searching…' : 'Search'}</button>
        </form>
      </section>
      {query && !busy && (
        <section className="band band-tight" aria-labelledby="h-results">
          <div className="band-inner stack-md">
            <ul
              className="search-filters"
              aria-label="Searched for"
              title={plain ? 'A search for these words. AI search is not available right now.' : 'How the AI understood your search'}
            >
              {plain && <li className="badge badge-icon tone-todo"><Icons.search width="14" height="14" />Words</li>}
              {!plain && <li className="badge badge-icon tone-accent"><Icons.search width="14" height="14" />AI</li>}
              {describeQuery(query, { nameOf, projectById, uid: user.uid }).map((label) => <li key={label} className="badge tone-todo">{label}</li>)}
            </ul>
            <h2 id="h-results" className="list-heading">
              {total === 0 ? 'Nothing matches' : total > results.length ? `First ${results.length} of ${total} results` : `${total} ${total === 1 ? 'result' : 'results'}`}
            </h2>
            {foundProjects.length > 0 && (
              <div className="project-list">{foundProjects.map(({ item }) => <ProjectCard key={item.id} project={item} />)}</div>
            )}
            {foundTasks.length > 0 && (
              <div className="grid grid-cards">{foundTasks.map(({ item }) => <MyTaskCard key={item.id} task={item} />)}</div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
