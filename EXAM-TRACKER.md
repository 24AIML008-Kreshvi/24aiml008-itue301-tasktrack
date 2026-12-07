# TaskTrack exam tracker

ITUE301 Advanced Web Development Frameworks | Practicals 1–10 | 20 marks

| Task | Marks | Implemented | Tested | Evidenced |
| --- | ---: | --- | --- | --- |
| 1. React components, routing, and state | 4 | Implemented with demo session | 5 browser tests passed | [Frontend verification](practical-evidence/task-01-frontend-verification.md) |
| 2. Express REST API and authentication | 4 | Implemented in memory | 6 integration tests and 18 Newman assertions passed | [API verification](practical-evidence/task-02-api-verification.md), Postman screenshot pending |
| 3. MongoDB, Mongoose, and full-stack CRUD | 4 | MongoDB-backed API and models implemented. React integration pending. | MongoDB CRUD and populated assignee verified in the performance run. | [API measurements](practical-evidence/tasks-04-05-api-performance.json). React CRUD and schema-error evidence pending. |
| 4. Lazy loading and server-side caching | 4 | Implemented | Both production builds, route chunks, Suspense, JWT-before-cache, TTL, and all write invalidations verified | [Performance results](practical-evidence/tasks-04-05-performance.md). DevTools and Postman screenshots pending. |
| 5. Background notifications | 4 | Implemented | HTTP 201 and event order verified in both modes against MongoDB | [Performance results](practical-evidence/tasks-04-05-performance.md) |

Update each status as work is completed. Record the command or manual test and link the actual evidence before marking verification complete.

## Task 1 — React components, routing, and state (4 marks)

- [x] Set up React with Vite and React Router. Build reusable NavBar, TaskCard, TaskForm, and StatusFilter components. Pass props to at least two components.
- [x] Show title, assignee, priority, and status on each card. Show Completed for completed tasks and Mark Complete for other tasks.
- [x] Provide router links for /login, /register, /tasks, /dashboard, and /activity. Verify unauthenticated users are redirected from the last three routes to /login.
- [x] Use useState for the controlled form and its visibility. Verify the title preview updates as the user types. Share the demo user and token through AuthContext.
- [ ] Connect AuthContext to API registration and JWT login during backend integration.

## Task 2 — Express REST API and authentication (4 marks)

- [x] Implement and test the endpoints below using an in-memory task array. Preserve this phase in its own commit before switching to Mongoose.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/v1/auth/register | Register a user |
| POST | /api/v1/auth/login | Verify credentials and issue a JWT |
| GET | /api/v1/tasks | List tasks |
| POST | /api/v1/tasks | Create a task |
| PUT | /api/v1/tasks/:id | Update a task |
| DELETE | /api/v1/tasks/:id | Delete a task |

- [x] Log method, path, and timestamp globally. Place the structured JSON error handler last in the middleware pipeline.
- [x] Hash passwords with bcrypt, verify them at login, and issue an expiring JWT. Require a valid Bearer JWT for every task endpoint.
- [x] Validate task input before writes. Verify success, bad input, missing and invalid tokens, unknown task IDs, and structured unexpected-error responses.
- [x] Supply an importable Postman collection that captures JWT and IDs automatically. Run it with Newman and save sanitized results.
- [ ] Run the collection in the Postman desktop app or Thunder Client and capture the graphical evidence.

## Task 3 — MongoDB, Mongoose, and full-stack CRUD (4 marks)

- [x] Check MongoDB availability and connect through MONGO_URI from .env.
- [x] Define User with required name, required unique email, and required passwordHash.
- [x] Define Task with required title, optional description, required assignedTo referencing User, priority enum low/medium/high (default medium), status enum pending/in_progress/completed (default pending), and createdAt defaulting to the current time.
- [x] Use Mongoose CRUD in the running API. Populate assignedTo with the user's name and email in task responses.
- [ ] Demonstrate a schema validation failure returned as structured JSON.
- [ ] Fetch tasks on mount with useEffect and fetch or Axios. Verify loading, error, success, and local status filtering without a second fetch.
- [ ] Verify create, edit, mark complete, and delete in React. Configure CORS as needed, attach the JWT, handle write loading and errors, refresh the list after writes, and confirm persistence across a page refresh.

## Task 4 — Lazy loading and server-side caching (4 marks)

- [x] Lazy-load /dashboard and /activity with React.lazy and Suspense fallbacks. Build eager and lazy modes and verify that the deferred chunks download on navigation.
- [x] Automate initial JS transfer and page-load measurements in Edge for both builds under matched conditions.
- [ ] Capture the initial-load and on-demand requests in the DevTools Network panel.
- [x] Cache GET /api/v1/tasks with node-cache and a 60-second TTL. Authenticate before cache lookup, populate from MongoDB on misses, and identify HIT and MISS responses with a header.
- [x] Invalidate after successful create, update, and delete. Verify that the first list request after an update is a miss and contains the new data.
- [x] Record at least three hits and three misses with Newman using the importable Postman collection. Report averages and percentage improvement from actual measurements.
- [ ] Repeat the timing collection in the Postman desktop runner for graphical evidence.

## Task 5 — Background notifications (4 marks)

- [x] Emit task-created after a successful database save with the title, assigned user, and creation timestamp.
- [x] Schedule notification work asynchronously in the listener and log the title, assigned user, and notification timestamp. Verify HTTP 201 finishes before the asynchronous notification.
- [x] Compare equivalent runs with the same simulated delay in the request flow and in the listener. Record actual response duration, response completion timestamp, and notification timestamp for both.
- [x] Explain in the performance results why asynchronous scheduling matters when EventEmitter.emit() invokes listeners synchronously.

## Evidence and submission

The paper specifies demonstrations and measurements. Use the following planned screenshot names for the evidence package.

| Task | Planned file in practical-evidence/ | What to show |
| --- | --- | --- |
| 2 | task-02-api-auth-validation.png | Postman or Thunder Client showing status and sanitized authentication or validation results |
| 3 | task-03-crud-after-refresh.png | React task list after a write and page refresh |
| 3 | task-03-schema-validation.png | Structured response to a Mongoose schema validation failure |
| 4 | task-04-eager-devtools.png | Eager build Network panel with transfer size and load time |
| 4 | task-04-lazy-devtools.png | Lazy build Network panel under matching conditions |
| 4 | task-04-lazy-navigation.png | Deferred chunks fetched after navigating to protected routes |
| 4 | task-04-cache-invalidation.png | Postman or Thunder Client showing the updated task on the first list request after an update |
| 5 | task-05-notification-comparison.png | Response completion and notification timestamps for both runs |

- [x] Initialize and push one repository containing frontend/, backend/, README.md, and .env.example. [TaskTrack repository](https://github.com/24AIML008-Kreshvi/24aiml008-itue301-tasktrack)
- [ ] Add practical-evidence/ and EVIDENCE-CHECKLIST.md. Save actual timing records and sanitized test results. Keep JWTs and credentials out of screenshots and evidence.
- [ ] Add the short submission report with student details or placeholders, objective, stack, task coverage, API endpoints, test results, persistence, measurements, screenshot references, repository URL, and conclusion.
- [ ] Verify the production builds, app and API behavior, Git history, repository access, required files, and absence of committed secrets and node_modules.
- [ ] Prepare the final submission checklist and concise viva questions and answers. Commit and push the final submission when instructed.
