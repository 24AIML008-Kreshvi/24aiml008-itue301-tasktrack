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
