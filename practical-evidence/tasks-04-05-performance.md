# Tasks 4 and 5 performance results

Measured locally on 8 December 2026 IST. The raw browser and API files record UTC timestamps.

## Lazy loading

Edge used five fresh browser contexts for each production build, alternating which build went first in each pair. Both used the same loopback host, browser, network settings, and `/login` entry point. The browser reported script transfer size through Resource Timing and page load through Navigation Timing's `loadEventEnd`.

| Build | Initial JS transfer | Mean page load |
| --- | ---: | ---: |
| Eager | 84,921 bytes | 122.98 ms |
| Lazy | 85,408 bytes | 113.52 ms |

The lazy build transferred 487 more bytes (+0.57%) and averaged 9.46 ms less page-load time (−7.69%) in this run. The route split adds runtime overhead, and these two small pages provided no initial-transfer saving. The load-time result is a local observation across five samples per build.

Neither route chunk appeared on the initial lazy page load. Clicking Dashboard fetched `Dashboard-CtMZBdUI.js` with HTTP 200, and clicking Activity fetched `Activity-DWO0P4zX.js` with HTTP 200. The test delayed each chunk briefly and verified its Suspense fallback. Neither navigation requested extra JavaScript in the eager build. The browser runs use the frontend demo session. Repeat the measurements if the frontend changes during API integration. [Raw browser measurements](task-04-lazy-results.json)

## Cache

The direct API benchmark and the Newman cache collection both used a MongoDB-backed API scoped to a dedicated benchmark database.

| Client | HIT samples (ms) | MISS samples (ms) | Mean HIT | Mean MISS | HIT improvement |
| --- | --- | --- | ---: | ---: | ---: |
| Direct HTTP benchmark | 3.65, 2.78, 2.28, 1.97 | 10.67, 16.11, 9.83, 3.95 | 2.67 ms | 10.14 ms | 73.67% |
| Newman cache collection | 5, 5, 4 | 36, 12, 11 | 4.67 ms | 19.67 ms | 76.27% |

Newman passed 15 assertions across 12 requests. Each create, update, and delete made the next GET a MISS. The update was visible immediately. The first request after the verified 60-second TTL was a MISS. A request without a JWT returned 401 and no cache header while the cache was warm.

## Notifications

Both runs used a 250 ms simulated notification delay. Timestamps below are IST on 8 December 2026.

| Mode | HTTP result | Client response time | Server response finished | Notification finished |
| --- | --- | ---: | --- | --- |
| Blocking | 201 | 273.42 ms | 01:25:57.823 | 01:25:57.822 |
| Async | 201 | 12.46 ms | 01:24:56.860 | 01:24:57.122 |

The async run logged response completion first. The client had received and parsed the response by 01:24:56.861, before notification completion. The blocking run logged the notification first. [Raw API measurements](tasks-04-05-api-performance.json)

**Viva:** `EventEmitter.emit()` calls listeners synchronously. The async listener registers work to run after the response finishes, then returns. The blocking demonstration awaits the simulated work inside the request flow, which delays HTTP 201.

The browser and Postman graphical captures remain pending. [Capture steps](../README.md#devtools-and-postman-evidence)
