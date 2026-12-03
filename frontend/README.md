# Campus Print, 3D Printing & CNC Lab — Frontend

React + TypeScript + Vite client for the campus print, 3D printing, and CNC lab queue.

## Routes

- `/` — **Student Self-Service Station**: browse lab presets, build a job batch, submit tickets, and track the live queue.
- `/operator` — **Lab Technician Dashboard**: manage the pure SJF queue, start/complete/cancel jobs, and view queue metrics.

## Scheduling Contract

The backend ranks `PENDING` jobs by pure non-preemptive SJF:

- shortest upfront `estimatedPrepTime` (burst time) first;
- equal bursts break by earliest `createdAt`, then ascending `id`;
- waiting time never changes rank (no aging);
- started jobs are never preempted.

The UI never shows aging or priority-drift badges. Tickets display the upfront burst time and elapsed wait time as `mm:ss` with tabular numerals. Cancelling a `PENDING` job from `/operator` asks for confirmation and removes the card from the cached lanes immediately.

## Scripts

```bash
npm install       # install dependencies
npm run dev       # start the Vite dev server
npm test          # run Vitest
npm run build     # type-check and build production assets
npm run lint      # run Oxlint
```

The API base URL defaults to `http://localhost:8080/api`. Override it with the `VITE_API_BASE_URL` environment variable.
