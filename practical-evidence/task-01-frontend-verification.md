# Task 1 frontend verification

Verified on 8 December 2026 using Windows, Node.js 24.14.1, npm 11.11.0, and Microsoft Edge.

| Check | Result |
| --- | --- |
| npm run build | Passed with Vite 7.3.8. Generated index.html, CSS, and the JavaScript bundle. Rollup reported two ignored upstream React Router directives. |
| npm test | 5 passed in 6.6 seconds. |
| Signed-out access to /tasks, /dashboard, and /activity | Redirected to /login in three tests. |
| Demo session navigation | Verified registration page, login link, demo user, Dashboard and Activity links, and logout redirect. |
| Task controls | Verified form visibility, live title preview, task creation, assignee and priority display, completion badge, status filtering, and retention when returning from Dashboard. The navigation regression check failed before lifting task state and passed afterward. |

The session and task records used demo data. Actual registration, API authentication, and database persistence will be verified during backend integration. Bundle output from this build is separate from the browser transfer measurements required in Task 4.
