# 2027 Focus & Progress Tracker (offline PWA)

Vanilla HTML/CSS/JS. No build step, no CDNs. Data lives in IndexedDB on each device.

## Run locally
Service workers need `http://localhost` (or HTTPS), not `file://`.
```
cd focus-tracker
python -m http.server 8080      # or: npx serve .
```
Open http://localhost:8080 once while online/local so the files cache; after that it works with no internet.

## Install
- **Windows (Chrome/Edge):** open the app, click the Install icon in the address bar (or menu > Install app).
- **Android (Chrome):** host the folder over HTTPS (GitHub Pages, Netlify drop, etc.) and open it once, then menu > Add to Home screen / Install app. After that it runs offline. (A plain `http://laptop-ip` address won't install on Android.)

## Using it
- **Timetable:** add weekly blocks (days, category, goal, priority) or one-off tasks for a date (+ Task on Today).
- **Today:** Done / Partial (10-90% + note) / Missed (with reason). Past unlogged blocks appear in the red Overdue banner with Mark Done Late, Reschedule, Log Reason Missed. Checked on load, on returning to the app, and every 30 s.
- **Phone alarm:** the ".ics" button downloads a calendar event (weekly repeat to end of 2027, 5-minute reminder). Open it with Calendar so alerts work with the browser closed.
- **Alerts while open:** enable notifications in Settings; a chime plays when a block starts or is overdue.
- **Progress:** hours per category (week/month/all), daily rate, streak (day counts when >=70% done), Q1-Q4 goals that advance from linked sessions, searchable journal.
- **Backup:** Settings > Export .json, then Import / Merge on the other device (newer items win).
- "Track missed tasks from" in Settings defaults to 2027-01-01; set it earlier to test now.
