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

Run `npm --prefix backend ci` to install the backend dependencies, then `npm --prefix backend start` to serve the API at `http://127.0.0.1:5000/api/v1`. The API stores users and tasks in memory during the in-memory phase. Restarting the server clears that data.

Run `npm --prefix backend test` for the integration tests and `npm --prefix backend run test:collection` for Newman. The Newman command starts its own test server. To test interactively, import [the Postman collection](backend/postman/TaskTrack.postman_collection.json), start the backend, and run the collection in order.
