# OrbitLab Edu — Interactive Orbital Mechanics Course

An interactive, zero-dependency static web application teaching orbital mechanics to senior high-school and 1st/2nd-year college students.

## Features
- **17 Progressive Lessons across 5 Modules:**
  - **M1 — Circular Orbits:** Newton's cannonball, orbit size/speed/period, and LEO/MEO/GEO regimes.
  - **M2 — Ellipses & Transfers:** Apogee/perigee & eccentricity, impulsive burns with dashed ghost-orbit previews, and two-burn Hohmann transfers.
  - **M3 — Orbital Planes & Specialized Orbits:** Tilted inclination & altitude, Sun-Synchronous Orbits (SSO $J_2$ drift), and tilted eccentric Molniya (HEO) orbits.
  - **M4 — Launch Mechanics & $\Delta v$ Planning:** Equatorial gravity-turn ascent on spinning Earth, global launch latitude/azimuth & apogee $\Delta v$ budgeting, and launch windows.
  - **M5 — Launch Missions (5 Standalone Sub-Lessons):** Hurricane Watch (GEO), Rapid Disaster Mapping (SSO), Arctic Polar Broadband (Molniya), Global Navigation Mesh (MEO), and Space Station Crew Rendezvous (LEO with ISS tracking).
- **Interactive Learning UX:** 3–5 slide intro carousel popup per lesson, side-by-side Lesson Explanation & Physics/Math panel at the bottom, dynamic per-lesson legends, and `localStorage` progress tracking.

## Running Locally & Testing
Run unit tests with Node 22:
```sh
node --test tests/*.test.js
```

Serve locally for development:
```sh
python3 -m http.server 8080
```

## Deployment (Cloudflare Pages / GitHub Pages)
Point your static host at the repository root (`/`) with no build command (`index.html`).

See [docs/LESSON_PLAN_AND_SPEC.md](docs/LESSON_PLAN_AND_SPEC.md) for the complete 17-lesson specification.
