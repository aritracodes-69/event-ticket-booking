# Test report

Generated: 2026-12-13 10:21 UTC

## Backend: pytest with coverage
```
........................................................................ [ 52%]
................................................................         [100%]
================================ tests coverage ================================
_______________ coverage: platform linux, python 3.12.3-final-0 ________________

Name                                     Stmts   Miss  Cover   Missing
----------------------------------------------------------------------
app/__init__.py                              0      0   100%
app/cli.py                                  18     18     0%   2-29
app/config.py                               13      0   100%
app/db.py                                   20      7    65%   12-14, 19, 24-26
app/dependencies.py                         38      1    97%   53
app/errors.py                               40      0   100%
app/main.py                                 25      3    88%   16-18
app/repositories/__init__.py                 0      0   100%
app/repositories/booking_repository.py      28      2    93%   34, 43
app/repositories/event_repository.py        63      2    97%   71, 80
app/repositories/user_repository.py         14      1    93%   15
app/routers/__init__.py                      0      0   100%
app/routers/auth.py                         16      0   100%
app/routers/bookings.py                     16      0   100%
app/routers/events.py                       27      0   100%
app/schemas/__init__.py                      0      0   100%
app/schemas/auth.py                         32      1    97%   22
app/schemas/booking.py                      29      0   100%
app/schemas/event.py                        96      0   100%
app/security.py                             14      0   100%
app/services/__init__.py                     0      0   100%
app/services/auth_service.py                28      2    93%   33-34
app/services/booking_service.py             55      4    93%   48-51, 88
app/services/event_service.py               53      6    89%   23-24, 50-51, 53, 67
----------------------------------------------------------------------
TOTAL                                      625     47    92%
136 passed in 92.18s (0:01:32)
```

## Frontend: Vitest
```

 RUN  v5.1.2 /home/rooster/Desktop/event-ticket-booking-phase1./event-ticket-booking/frontend

 ✓ src/pages/MyBookingsPage.test.jsx (6 tests) 1926ms
   ✓ MyBookingsPage (6)
     ✓ lists each booking with its status and total 824ms
     ✓ asks for confirmation, cancels, and refreshes 360ms
 ✓ src/pages/RegisterPage.test.jsx (3 tests) 3076ms
   ✓ RegisterPage (3)
     ✓ registers with the entered details and lands on the events page 1746ms
     ✓ blocks mismatched passwords without calling the server 727ms
     ✓ shows the server's error, e.g. an email that is already taken 592ms
 ✓ src/pages/EventsPage.test.jsx (15 tests) 6668ms
   ✓ EventsPage (browsing and booking) (7)
     ✓ lists the upcoming events 945ms
     ✓ searches when a filter is typed 656ms
     ✓ books tickets through the modal and refreshes the list 399ms
   ✓ EventsPage (admin) (7)
     ✓ creates an event from the form and refreshes the list 1081ms
     ✓ shows the server's error inside the form, e.g. a duplicate event code 752ms
     ✓ edits an event with its current values prefilled and without a seats field 878ms
     ✓ adds seats to an event 327ms
 ✓ src/pages/LoginPage.test.jsx (4 tests) 2121ms
   ✓ LoginPage (4)
     ✓ submits the entered credentials 1121ms
     ✓ goes to the events page after a successful login 462ms
     ✓ shows the server's error message 513ms
 ✓ src/components/BookModal.test.jsx (7 tests) 1476ms
   ✓ BookModal (7)
     ✓ starts at one ticket with the matching total 474ms
 ✓ src/components/EventCard.test.jsx (7 tests) 944ms
   ✓ EventCard (7)
     ✓ shows the event details 580ms
 ✓ src/lib/format.test.js (6 tests) 76ms
 ✓ src/api/client.test.js (11 tests) 23ms
 ✓ src/lib/events.test.js (11 tests) 10ms

 Test Files  9 passed (9)
      Tests  70 passed (70)
   Start at  15:53:00
   Duration  16.39s (environment 47%, tests 38%, setup 8%, import 5%, transform 1%, worker 1%)

Environment  jsdom was created 9 times · 20.52s total, 47% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

```
