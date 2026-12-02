# Action!

A volunteer coordination Progressive Web App. A community shares member profiles, projects, tasks, and comments, and can see at a glance which tasks still need someone.

Built with Vite, React, React Router (HashRouter), Firebase Authentication, and Cloud Firestore. There is no custom server: `firestore.rules` is what enforces ownership. It is hosted on GitHub Pages.

## Set it up

Follow these steps in order. You need a Google account and a GitHub account.

### 1. Create the Firebase project and copy the config

1. Go to <https://console.firebase.google.com> and click **Create a project**. Google Analytics is not needed.
2. On the project overview page, click the **Web** icon (`</>`) to add a Web app. Name it `Action!`. Leave Firebase Hosting unchecked.
3. Firebase shows a `firebaseConfig` object. Copy its values into [`src/firebase.config.js`](src/firebase.config.js), replacing every `YOUR_...` placeholder.
4. While you're in that file, change `COMMUNITY_NAME` to your group's name.

These web config values are public by design, so it's fine to commit them. Never commit a service-account key or any other secret.

### 2. Enable email and password sign-in

In the Firebase console, go to **Build > Authentication > Get started > Sign-in method**. Click **Email/Password**, turn on the first toggle, and click **Save**.

### 3. Create the Firestore database and publish the rules

1. Go to **Build > Firestore Database > Create database**. Pick a location near your members and start in **production mode**.
2. Publish `firestore.rules` using **one** of these options.

**Option A: Firebase CLI**

```bash
npm install
```

```bash
npx firebase login
```

```bash
npx firebase deploy --only firestore:rules --project YOUR_PROJECT_ID
```

**Option B: copy and paste in the console**

Open **Firestore Database > Rules**, replace everything in the editor with the contents of [`firestore.rules`](firestore.rules), and click **Publish**.

**After setup: let GitHub deploy rule changes**

Once the repo is on GitHub (step 5), [`.github/workflows/deploy-firestore-rules.yml`](.github/workflows/deploy-firestore-rules.yml) runs the rules tests and deploys `firestore.rules` whenever a change to it lands on `main`. It uses the `projectId` from `src/firebase.config.js`. From then on, change rules only by editing `firestore.rules` and committing. Edits made in the console get overwritten by the next deploy.

To give the workflow access:

1. In Google Cloud Console, open **IAM & Admin > Service Accounts** for your Firebase project.
2. Create a service account with the **Firebase Rules Admin** and **Service Usage Consumer** roles. If the deploy fails with a permissions error, try **Firebase Admin** instead.
3. Create a JSON key for it and download it.
4. In GitHub, open **Settings > Secrets and variables > Actions** and add a secret named `FIREBASE_SERVICE_ACCOUNT`. Paste the whole JSON file as its value, then delete the key file from your computer.

You can also run the deploy by hand from **Actions > Deploy Firestore rules > Run workflow**.

### 4. Authorize your GitHub Pages domain

Go to **Authentication > Settings > Authorized domains > Add domain** and add `<username>.github.io`, using your GitHub username.

### 5. Push to GitHub and turn on Pages

1. Create a repository on GitHub. Naming it `many-hands` is simplest, but any name works because the deploy workflow reads the name automatically.
2. Commit your edited `src/firebase.config.js`, then push:

   ```bash
   git remote add origin https://github.com/<username>/many-hands.git
   ```

   ```bash
   git push -u origin main
   ```

3. In the repository, go to **Settings > Pages > Build and deployment > Source** and choose **GitHub Actions**.
4. Open the **Actions** tab. If the first run failed because Pages wasn't on yet, click **Re-run all jobs**.

Your site will be at `https://<username>.github.io/<repo-name>/`. Every later push to `main` deploys automatically.

### 6. Verify it works

Open the site in two separate browser profiles, or one normal window and one private window. Sign up as account A in one and account B in the other.

| As A, create | As B, check that |
| --- | --- |
| Nothing extra | **Members > A** shows no Edit button and says "Only A can edit this profile." |
| A project | The project shows no Mark complete, Edit or Delete. B can still add tasks and subprojects to it. |
| A task assigned to A | B sees no status control, Edit or Delete, and a note that only A and whoever set the task up can change it. |
| A comment on that task | The comment has no Edit or Delete. B can still add their own comment and edit it. |
| An unassigned task | **Assign to... > Assign to me** works and assigns it to B. |

To confirm the server enforces this, and not only the UI, run the rules tests in the next section. They try these same writes directly against the rules.

Also confirm that the browser offers to install the app, and that it still opens with the network turned off once you've visited it.

### 7. Make yourself an admin

Admins get an **Admin** tab where they can kick members and edit, complete or delete any project. For safety, admins can only be added in the Firebase console, never from the app.

1. In the Firebase console, open **Authentication > Users** and copy the person's **User UID**.
2. Open **Firestore Database > Data**, click **Start collection**, and name it `admins`.
3. Use the UID as the **Document ID**. The document needs no fields, so add one throwaway field if the console insists (for example `note` = `admin`).

To remove an admin, delete their document from `admins`.

**What kicking does:** it adds the person to `bans`, deletes their profile, and puts their tasks back to Unclaimed. Their login still exists, but the rules refuse everything they try and the app tells them they've been removed. An admin can undo this from **Admin > Removed > Let back in**, which puts their profile back as it was. Their old tasks stay Unclaimed. To delete the login itself, use **Authentication > Users** in the console.

## Android and iOS apps

`mobile/` is a Flutter app that shows the website full screen, with the Action! name and icon. Its own links stay inside the app; email, phone and other websites open in the phone's apps.

The **Mobile apps** workflow ([`.github/workflows/mobile.yml`](.github/workflows/mobile.yml)) builds `Action.apk` and `Action.ipa` and publishes them to a new GitHub Release. It runs whenever `mobile/` changes on `main`, and by hand from **Actions > Mobile apps > Run workflow**. Run it once after setting up the repo: until a release exists, the website's **Android** and **iOS** buttons (on the log-in page and the account page) lead nowhere.

- The app shows `https://<owner>.github.io/<repo-name>/`. To change that, add a repository variable `SITE_URL`.
- **Android:** download `Action.apk` on the phone and open it, allowing installs from the browser if asked.
- **iOS:** the `.ipa` isn't signed (that needs a paid Apple Developer account), so it can only be installed with a sideloading tool such as AltStore or Sideloadly.
- Since the app shows the live website, website changes reach the apps without rebuilding them.

To build locally, install Flutter, then from `mobile/` run `bash tool/prepare.sh android` (it makes the Android project folder, which isn't kept in git), `flutter test`, and `flutter build apk`.

## Run the tests

The rules tests need Java 21 or newer for the Firebase emulator. The first run downloads the emulator.

```bash
npm install
```

```bash
npm run test:rules
```

The health label unit tests need nothing extra:

```bash
npm test
```

## Run it locally

No Firebase project is needed for this. Start the emulators in one terminal:

```bash
npm run emulators
```

Start the app in a second terminal, then open <http://localhost:5173/many-hands/>:

```bash
npm run dev:emulator
```

To check a production build:

```bash
npm run build
```

```bash
npm run preview
```

## Data model

| Collection | Fields |
| --- | --- |
| `members/{uid}` | `name`, `email`, `phone` (optional: `''` if not given), `createdAt` |
| `projects/{id}` | `name` (1–80 characters), `description` (0–2000), `parentId` (the project it's a subproject of, or `null`), `status` (`active`, `completed`), `icon` (optional: one of the icons offered by **Change project icon**; without it the icon follows the project's state), `dueDate` (optional: a `YYYY-MM-DD` day or `null`), `createdBy`, `createdAt` |
| `tasks/{id}` | `projectId`, `parentId` (the task it's a subtask of, in the same project, or `null`), `title`, `description`, `status` (`todo`, `doing`, `done`), `assigneeId` (a uid or `null`), `dueDate` (optional: a `YYYY-MM-DD` day or `null`), `createdBy`, `createdAt` |
| `comments/{id}` | `taskId`, `authorId`, `text`, `createdAt` |
| `sidePanes/{uid}` | `pinned` (up to 20 project ids shown in that member's side pane, under Quick Access), `seen` (every project id the list has already considered). Only the member can read or write it. |
| `chatRooms/{id}` | `name` (1–60 characters), `description` (0–280), `createdBy`, `createdAt`. Public chat rooms. |
| `chatRooms/{id}/messages/{id}` | `senderId`, `text` (1–2000 characters), `createdAt` |
| `admins/{uid}` | No fields needed. Added in the console only. |
| `bans/{uid}` | `name`, `email`, `phone`, `memberCreatedAt` (a saved copy of the profile), `bannedBy`, `createdAt` |

On a member's profile, **Call** opens the phone app using the saved number, **Email** opens the default mail app, and **Message** opens a private in-app conversation. The in-app conversation feature requires the database contract below and participant-only rules to be deployed by the database owner.

### Chat database contract (required for the in-app chat UI)

The UI expects the database owner to add:

| Path | Fields |
| --- | --- |
| `conversations/{conversationId}` | `participantIds` (two sorted member UIDs), `createdAt`, `updatedAt`, `lastMessage`, `lastMessageId`, `lastSenderId` |
| `conversations/{conversationId}/messages/{messageId}` | `senderId`, `text` (1–2000 characters), `createdAt` |

`conversationId` is the two participant UIDs sorted lexically, URI-encoded (with `~` encoded as `%7E`), then joined with `~`. The database rules must restrict reads to active participants, validate participants and sender identity, make message documents immutable, and require each message creation and conversation-summary update to happen atomically. Until those collections and rules exist, the in-app chat UI will not be able to read or send messages.

### Projects, subprojects, tasks and subtasks

A **project** is a collection of tasks. A project can have **subprojects**, which are projects of their own that must all be completed before the parent project can be. A completed project can't get new subprojects, and a subproject can't be reopened while its parent is completed. Any member can start a project or subproject; its creator or an admin can rename, complete, reopen or delete it.

Every **task** belongs to a project. A task can have **subtasks**, which are tasks too and can have their own subtasks. A task can be moved under another task in the same project, or back to the top. Anyone can add tasks and subtasks and take one nobody holds. A task can be edited (and reassigned) only by whoever created it, the task above it, or its project. Whoever holds it can change its status or give it up, but not edit it. Deleting it is limited to those creators and admins, because everything under it goes too.

A project can have a due date. Its dashboard counts its **items**: its main tasks and its subprojects, with a completed subproject counting as finished. Its page shows whether it's **on schedule** (every item is due on or before the project's due date, or the project has no due date), **behind schedule** (some items have no due date or are due after the project), or **overdue** (its due date has passed with items unfinished). Subtasks, and what's inside the subprojects, don't count toward a project's schedule or item numbers.

On wide screens, the side pane lists up to 20 of your projects under **Quick Access**. New projects are added to it automatically while it has room, and each project's page has a button to add it or remove it. The list is per member and follows you across devices.

### Community chat

**Chat** in the main navigation holds public rooms every member can read and post in. The **General** room is built in (its id is `general` and it has no document, so it always exists and can't be closed). Members can start new rooms; a room's creator or an admin can close it. Senders can delete their own messages and admins can delete any message. Messages can't be edited.

## Known limitation

Firestore rules can't delete child documents. Deleting a project or task only deletes that one document: its subprojects, tasks, subtasks and comments stay in the database, but the app hides anything whose project or parent no longer exists, so they never show up.
