# TaskTrack

TaskTrack is an ITUE301 practical project for assigning work and tracking progress within a college project team.

## Frontend demo

From the repository root, run:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open the local URL printed by Vite and select **Start demo session**. Demo task changes stay in memory for the session. Refreshing clears the session and its changes. Registration and JWT login will be connected to the Express API.

Run `npm --prefix frontend run build` for the production build and `npm --prefix frontend test` for the browser tests. The Windows test configuration uses Microsoft Edge.

## Backend settings

Copy the settings in `.env.example` to a local `.env` before running the API. Supply a unique JWT secret for your environment.

Run `npm --prefix backend ci` to install the backend dependencies. Start MongoDB, then run `npm --prefix backend start` to serve the MongoDB-backed API at `http://127.0.0.1:5000/api/v1`. The fast integration tests can use an isolated in-memory store.

Run `npm --prefix backend test` for the integration tests and `npm --prefix backend run test:collection` for Newman. The Newman command starts its own test server. To test interactively, import [the Postman collection](backend/postman/TaskTrack.postman_collection.json), start the backend, and run the collection in order.

## Performance demonstrations

Run `npm run measure:performance` from the repository root with MongoDB running. The command builds both frontend variants, measures them in Edge on Windows, and runs the cache and EventEmitter comparisons against a dedicated MongoDB database. It waits for the full cache TTL and saves the raw results in `practical-evidence/`.

The two frontend variants use the same pages and demo session. The eager build imports both pages at startup. The lazy build downloads them on navigation. The production API caches the authenticated team task list for 60 seconds, adds `X-Cache: HIT` or `X-Cache: MISS`, and invalidates the list after writes.

The API defaults to `NOTIFICATION_MODE=async`. Set `NOTIFICATION_MODE=blocking` and restart to wait for the same simulated delay inside the request. Both modes use `NOTIFICATION_DELAY_MS` and log HTTP response completion and notification completion as JSON. EventEmitter calls each listener synchronously, so the listener explicitly schedules the async work after the response finishes.

### DevTools and Postman evidence

1. Run `npm run build:performance`. In two terminals, run `npm --prefix frontend run preview -- --mode eager --outDir dist/eager --port 4173 --strictPort` and `npm --prefix frontend run preview -- --mode lazy --outDir dist/lazy --port 4174 --strictPort`.
2. In Edge, open `http://localhost:4173/login` and `http://localhost:4174/login`. In **DevTools → Network**, select **Disable cache** and **No throttling** in both tabs. Clear the log and reload each page. Select **JS** and record the transferred total and **Load** time. Save `task-04-eager-devtools.png` and `task-04-lazy-devtools.png` in `practical-evidence/`.
3. In the lazy tab, click **Start demo session**, then **Dashboard** and **Activity**. Capture the Network panel showing both chunk names and HTTP 200 responses as `task-04-lazy-navigation.png`.
4. With the MongoDB-backed API running, import [the cache demonstration collection](backend/postman/TaskTrack-cache.postman_collection.json) into Postman and select **Run collection**. Record the response time beside each **MISS 1–3** and **HIT 1–3** row. Save the runner summary showing all six timings and the fresh-title assertion as `task-04-cache-invalidation.png`. Keep login response bodies and collection variables out of view.
