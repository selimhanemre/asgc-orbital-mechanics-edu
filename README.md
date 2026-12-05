# ASGC Orbital Mechanics Interactive Tool

An interactive, static-site orbital mechanics course designed for senior high-school and 1st/2nd-year college students.

## Features
- **15 Progressive Lessons across 5 Modules:**
  - **M1 — Circular Orbits & Gravity:** Newton's cannonball, circular speed vs. orbit diameter, Kepler's 3rd Law & orbital period.
  - **M2 — Ellipses & Transfers:** Apogee/perigee & eccentricity, impulsive burns with dashed ghost-orbit previews, Hohmann transfers & $\Delta v$ budgets.
  - **M3 — Orbital Planes & Orbit Families:** Side-view inclination, LEO/MEO/GEO scale & footprint comparisons, Sun-Synchronous & Molniya orbits.
  - **M4 — Launching into Orbit:** Equatorial gravity-turn ascent & Earth rotation assist, launch latitude & azimuth ($\cos i = \cos\phi\sin\beta$), launch windows & plane-change costs.
  - **M5 — Mission Planning Capstone:** Mission trade-offs & Van Allen belts, full launch-to-GEO $\Delta v$ budgeting, and a 4-brief Capstone Mission Designer.
- **Zero-Dependency Static Architecture:** Pure HTML5, CSS Grid/Flexbox, native `<dialog>`, and ES Modules with 2D HTML5 Canvas renderers (Top-Down 2D, Equatorial Side-View, 2D Orthographic Globe + Mercator Ground Track).
- **Client-Side Progress Persistence:** Completed lesson checkmarks save locally via `localStorage` (no backend, no cookies).

## Running Locally & Testing
Run unit tests with Node 22:
```sh
node --test tests/*.test.js
```

Serve locally for development:
```sh
python3 -m http.server 8080
```
Then open `http://localhost:8080`.

## Deployment (GitHub Pages / Cloudflare Pages)
No build step is required. Point your static host at the repository root (`/`) serving `index.html`.

See [docs/LESSON_PLAN_AND_SPEC.md](docs/LESSON_PLAN_AND_SPEC.md) for the complete curriculum and UI/UX specification.
