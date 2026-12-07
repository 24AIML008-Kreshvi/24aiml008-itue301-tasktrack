# Task 2 API verification

Verified on 8 December 2026 IST against an Express server running on loopback with temporary in-memory data.

| Command from backend/ | Result |
| --- | --- |
| npm test | 6 passed, 0 failed in 845 ms |
| npm run test:collection | 11 requests, 18 assertions, 0 failures in 1,308 ms |

| Newman request | Observed HTTP status |
| --- | ---: |
| Register | 201 |
| Reject incorrect password | 401 |
| Log in | 200 |
| Reject missing token | 401 |
| Reject invalid token | 401 |
| Reject blank title | 400 |
| Create task | 201 |
| List tasks | 200 |
| Mark task complete | 200 |
| Delete task | 204 |
| Reject deleted task update | 404 |

The integration suite also verified duplicate registration returns 409, JWT expiry is present, all four task endpoints reject missing and invalid tokens, malformed JSON returns 400, and unsupported JSON encoding returns 415. An injected hashing failure verified the generic structured 500 response.

The Postman graphical screenshot is pending. MongoDB persistence and performance measurements are scheduled for later tasks.
