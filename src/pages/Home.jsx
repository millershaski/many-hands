import { Link } from 'react-router-dom';
import { COMMUNITY_NAME } from '../firebase.config.js';
import { useAuth } from '../lib/auth.jsx';
import { useData } from '../lib/data.jsx';
import { assignedSummary, tasksAssignedTo } from '../lib/my-tasks.js';
import { TopBar } from '../components/Layout.jsx';
import { MyTaskCard } from '../components/cards.jsx';
import { Icons } from '../components/ui.jsx';

export default function Home() {
  const { user } = useAuth();
  const { issues, tasks } = useData();
  const mine = tasksAssignedTo(user.uid, tasks, issues);

  return (
    <>
      <TopBar>{COMMUNITY_NAME}</TopBar>
      <section aria-labelledby="h-mine" className="band enter">
        <div className="band-inner">
          <div className="section-head">
            <h1 id="h-mine" className="headline">Tasks Assigned to you</h1>
            <p className="sub">{assignedSummary(mine)}</p>
          </div>
          {mine.length > 0 && (
            <div className="grid grid-issues">
              {mine.map((task) => <MyTaskCard key={task.id} task={task} />)}
            </div>
          )}
          <p className="center-text more-link"><Link to="/me" className="textlink">Everything you're on, including finished tasks<Icons.chevron /></Link></p>
        </div>
      </section>
    </>
  );
}
