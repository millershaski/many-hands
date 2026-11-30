import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useAction } from '../lib/errors.js';
import { projectPath } from '../lib/paths.js';
import { generateStressData } from '../lib/stress-seed.js';
import { ErrorNote } from './ui.jsx';

// Fills the app with stress test data (see stress-data.js), then opens the new project.
// Not shown anywhere right now. To use it again, put <GenerateTestData /> in the side pane in
// Layout.jsx, just above the link to your profile (its styles, .side-tools, are still in styles.css).
export default function GenerateTestData() {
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
