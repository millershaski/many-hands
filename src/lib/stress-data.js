import { toISODate } from './dates.js';

// Test data for stress testing the app: a studio making a knockoff Zelda game, in one project
// ("Stress Test Project") with subprojects. Pure, so the counts and rules can be unit tested;
// stress-seed.js writes it to the database.
// - 20 people, each assigned 10 subtasks spread across 5 tasks (2 subtasks in each).
// - 60 tasks: 6 in the project itself and 9 in each of its 6 subprojects.
// - 240 subtasks: 4 under every task. 200 are assigned, 40 nobody holds yet.

export const STRESS_PROJECT_NAME = 'Stress Test Project';
const GAME = 'The Legend of Kelda: Shards of the Sky Temple';

export const STRESS_PEOPLE = [
  'Maya Okafor', 'Liam Chen', 'Sofia Ramirez', 'Noah Patel', 'Aisha Mensah',
  'Ethan Kowalski', 'Hana Suzuki', 'Diego Alvarez', 'Priya Nair', 'Lucas Moreau',
  'Zoe Bennett', 'Omar Haddad', 'Ingrid Larsen', 'Mateo Rossi', 'Grace Kim',
  'Tomás Silva', 'Chloe Dubois', 'Kwame Asante', 'Elena Petrova', 'Sam Whitfield',
];

// Each person gets a fresh address on every run, so running it again never clashes with
// the accounts from an earlier run.
export function stressEmail(name, runId) {
  const slug = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, '.');
  return `${slug}.${runId}@example.com`;
}

const MAIN = {
  key: 'main',
  tasks: [
    'Write the game design document',
    'Lock the vertical slice scope',
    'Set up the build pipeline',
    'Plan the alpha milestone',
    'Run the first external playtest',
    'Prepare the demo for the indie showcase',
  ],
  steps: ['gather input from each team', 'write the first draft', 'review with the leads', 'revise and share with the studio', 'schedule follow-ups', 'sign off'],
};

const SUBPROJECTS = [
  {
    key: 'levels',
    name: 'Overworld & Dungeons',
    description: `The overworld of Kelda Field and every dungeon in ${GAME}.`,
    tasks: ['Overworld map of Kelda Field', 'Whispering Woods dungeon', 'Ember Peak fire dungeon', 'Tidewater Temple', 'Sky Temple finale dungeon', 'Starter village of Pinehollow', 'Secret grottos and heart pieces', 'Fast-travel warp statues', 'Desert ruins side area'],
    steps: ['block out the layout', 'place enemies and treasure chests', 'design the key-and-door puzzle flow', 'add lighting and set dressing', 'playtest and tune difficulty', 'fix collision and soft-lock spots'],
  },
  {
    key: 'gameplay',
    name: 'Combat & Gameplay',
    description: 'Everything Lunk can do: sword, shield, items, and the enemies that fight back.',
    tasks: ['Sword combo system', 'Shield parry and block', 'Lock-on targeting', 'Bow and arrow aiming', 'Boomerang item', 'Hookshot traversal', 'Enemy AI for Moblin-style grunts', 'Heart and stamina system', 'Bombs and destructible walls'],
    steps: ['write the technical design', 'build a first playable prototype', 'hook up animations and effects', 'tune timing and feel', 'add controller rumble and feedback', 'write automated tests'],
  },
  {
    key: 'art',
    name: 'Art & Animation',
    description: 'Characters, environments, effects and key art.',
    tasks: ['Lunk hero model and rig', 'Princess Zelia character model', 'Lunk run, roll and climb animations', 'Forest tileset and foliage', 'Dungeon prop kit', 'Boss: Gorrok the Stone Golem', 'Item and rupee icons', 'Water and lava shaders', 'Title screen key art'],
    steps: ['gather reference and sketch concepts', 'model the blockout', 'texture and materials', 'rig and skin', 'export and import into the engine', 'polish pass after review'],
  },
  {
    key: 'audio',
    name: 'Audio & Music',
    description: 'The soundtrack, ambience and sound effects.',
    tasks: ['Overworld theme', 'Dungeon ambience loops', 'Boss battle music', 'Sword and shield sound effects', 'Puzzle solved jingle', 'Item get fanfare', 'Enemy vocalizations', 'Village music for Pinehollow', 'Final audio mixing pass'],
    steps: ['collect reference tracks', 'compose the first draft', 'record live instruments', 'mix and master', 'implement in the engine', 'tune volume and loop points'],
  },
  {
    key: 'story',
    name: 'Story & Writing',
    description: 'The main quest, cutscenes, dialogue and lore.',
    tasks: ['Main quest outline', 'Opening cutscene script', 'Backstory for the villain Malgrath', 'NPC dialogue for Pinehollow', 'Item descriptions', 'Side quest: the lost cucco', 'Owl guide hint lines', 'Ending cutscene script', 'Lore tablets in the desert ruins'],
    steps: ['draft the outline', 'write the first draft', 'review with the design team', 'revise after feedback', 'proofread and trim', 'hand off for implementation'],
  },
  {
    key: 'qa',
    name: 'QA & Release',
    description: 'Testing, polish and getting the game out the door.',
    tasks: ['Test plan for the vertical slice', 'Controller remapping', 'Save and load system', 'Performance pass on the overworld', 'Accessibility options', 'Localization prep', 'Bug triage process', 'Store page and trailer', 'Release candidate checklist'],
    steps: ['write the checklist', 'run the first pass', 'log bugs with repro steps', 'verify the fixes', 'test on low-end hardware', 'sign off'],
  },
];

export const SUBTASKS_PER_TASK = 4;
export const TASKS_PER_PERSON = 5;

// A small seeded random number generator (mulberry32), so a seed always gives the same data.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const addDays = (now, days) => toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));

// A task's status follows its subtasks: Done when they all are, In Progress once any has started.
export function statusFromSubtasks(statuses) {
  if (statuses.length && statuses.every((s) => s === 'done')) return 'done';
  return statuses.some((s) => s !== 'todo') ? 'doing' : 'todo';
}

// Who works on which task: person p takes 5 tasks in a row, starting at task 5p (wrapping
// around after the last). Every task gets one or two people.
export function peopleOnTask(taskIndex, taskCount, peopleCount) {
  const people = [];
  for (let p = 0; p < peopleCount; p += 1) {
    for (let k = 0; k < TASKS_PER_PERSON; k += 1) {
      if ((p * TASKS_PER_PERSON + k) % taskCount === taskIndex) people.push(p);
    }
  }
  return people;
}

// Builds everything, with people as indexes into STRESS_PEOPLE (assignee: null for nobody) and
// parents as keys. Dates are 'YYYY-MM-DD' days counted from now.
export function buildStressData({ now = new Date(), seed = 1 } = {}) {
  const random = seededRandom(seed);
  const between = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));

  const project = {
    key: 'main',
    name: STRESS_PROJECT_NAME,
    description: `Making ${GAME}, a top-down action adventure. Generated test data.`,
    dueDate: addDays(now, 150),
  };
  const subprojects = SUBPROJECTS.map((s) => ({ key: s.key, name: s.name, description: s.description, dueDate: addDays(now, between(100, 140)) }));
  const dueOf = new Map([[project.key, project.dueDate], ...subprojects.map((s) => [s.key, s.dueDate])]);

  const groups = [MAIN, ...SUBPROJECTS];
  const plan = groups.flatMap((g) => g.tasks.map((title) => ({ group: g, title })));
  const tasks = [];
  const subtasks = [];

  plan.forEach(({ group, title }, i) => {
    const key = `t${i}`;
    const people = peopleOnTask(i, plan.length, STRESS_PEOPLE.length);
    // Due a while before its project; a few are already overdue.
    const due = Math.min(between(-10, 110), daysUntil(now, dueOf.get(group.key)) - 5);
    // Four steps in order, starting at the first, second or third.
    const start = i % 3;
    const subs = Array.from({ length: SUBTASKS_PER_TASK }, (_, j) => {
      // With two people, they alternate. With one, they take the first and third, and the
      // other two wait for someone.
      const assignee = people.length > 1 ? people[j % 2] : j % 2 === 0 ? people[0] : null;
      const roll = random();
      const status = assignee === null ? 'todo' : roll < 0.3 ? 'done' : roll < 0.55 ? 'doing' : 'todo';
      return {
        key: `${key}s${j}`,
        taskKey: key,
        title: `${title}: ${group.steps[start + j]}`,
        description: '',
        status,
        assignee,
        dueDate: addDays(now, due - (SUBTASKS_PER_TASK - 1 - j) * between(2, 6)),
      };
    });
    tasks.push({
      key,
      projectKey: group.key,
      title,
      description: `Everything needed for ${title.charAt(0).toLowerCase()}${title.slice(1)} in ${GAME}.`,
      status: statusFromSubtasks(subs.map((s) => s.status)),
      // Led by the first person on it.
      assignee: people[0],
      dueDate: addDays(now, due),
    });
    subtasks.push(...subs);
  });

  return { project, subprojects, tasks, subtasks };
}

function daysUntil(now, iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(y, m - 1, d) - today) / 86400000);
}
