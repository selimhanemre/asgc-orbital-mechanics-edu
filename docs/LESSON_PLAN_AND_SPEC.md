# OrbitLab Edu — Interactive Orbital Mechanics Course & Specification

**Product Name:** **OrbitLab Edu** (*Interactive Orbital Mechanics Course*)  
**Repository / Folder:** `asgc-orbital-mechanics-edu`  
**Target Audience:** Senior High-School (Grades 11–12) & 1st/2nd-Year College Students  
**Pedagogical Level:** Conceptual + Algebraic with an integrated **Physics & Math** panel directly in the bottom console  
**Course Length:** 17 Lessons across 5 Progressive Modules  
**Deployment Model:** Pure client-side static site (Cloudflare Pages / GitHub Pages) using 2D HTML5 Canvas + native HTML/CSS/ES Modules (`localStorage` persistence, zero backend, zero cookies)

---

## 1. Curriculum Overview (17 Lessons, 5 Modules)

1. **Module 1 — Circular Orbits (Top-Down 2D, 3 Lessons):** Circular gravity balance, orbit size vs. speed & period, and LEO/MEO/GEO regimes with `±45°` GEO Ground Station alignment.
2. **Module 2 — Ellipses & Transfers (Top-Down 2D, 3 Lessons):** Apogee/perigee & eccentricity (`345 km` clean `7.70 km/s` circular base), impulsive shaping burns with ghost previews, and Hohmann transfers.
3. **Module 3 — Orbital Planes & Specialized Orbits (Tilted Side-View, 3 Lessons, 2 Sliders Each):** Inclination & altitude, Sun-Synchronous Orbits (SSO), and Molniya orbits (rotated around the screen Z-axis like L7 + one-sided apogee eccentricity).
4. **Module 4 — Launch Mechanics & $\Delta v$ Planning (3 Lessons, Progressive Controls):** Equatorial launch & Earth's rotational momentum (`1 selector [2] + 2 sliders`), global launch sites & apogee $\Delta v$ planning (`1 selector [5] + 2 sliders`), and launch windows & plane alignment (`1 selector [5] + 3 sliders`).
5. **Module 5 — Launch Missions (3D Globe + Ground Track, 5 Standalone Sub-Lessons):** Progressive difficulty: SSO (direct insertion) → MEO (Hohmann) → LEO (launch window timing) → GEO over Gulf of Mexico → Molniya alternating US & Russia.

---

## 2. Interface Layout & UX Upgrades

### 2.1 Three-Zone Workspace + Intro Carousel

```text
+-----------------------+---------------------------------------------------------------+
|  OrbitLab Edu         |  [Telemetry Pills ...]          [Scale/View] [Lesson Slides]  |
|  17-Lesson Course     |                                                               |
|                       |                     MAIN SIMULATION VIEW                      |
|  M1: Circular Orbits  |                  (Centered Intro Carousel Dialog              |
|   ✓ 1. Falling...     |                   auto-opens on first lesson visit)           |
|   ► 2. Size & Period  |                                                               |
|     3. LEO/MEO/GEO    |  [Dynamic Per-Lesson Legend]                                  |
|  ...                  +---------------------------------------------------------------+
|  M5: Launch Missions  |  L2: Orbit Size, Speed & Period           [Goal Status Pill]  |
|    13. Disaster SSO   |  +---------------------------+ +---------------------------+  |
|    14. Nav MEO        |  | Lesson Explanation        | | Physics & Math            |  |
|    15. ISS Rendezvous |  | Concise concept + prompt  | | v_c = √(μ/r), T = 2π√...  |  |
|    16. Hurricane GEO  |  | referencing controls      | | μ = 398,600.44 km³/s²     |  |
|    17. Arctic Molniya |  +---------------------------+ +---------------------------+  |
|                       |  [▶ Play] [↺ Reset] [Warp ▾]  [Tailored Controls] [Complete >]|
| [Welcome] [Reset]     |                                                               |
+-----------------------+---------------------------------------------------------------+
```

### 2.2 Key UX & Rendering Specifications
1. **Workspace-Scoped Welcome Menu & Lesson Slides Carousel:**
   - Both the first-launch **Welcome Guide** (`Welcome Guide` button in sidebar footer) and **Lesson Slides** carousel render centered inside the right `.workspace` column ONLY—keeping the left lesson navigation sidebar 100% uncovered and clickable.
   - Slides contain **3–5 concise cards** per lesson with **`×`** close (top-right), **`Skip`** (bottom-left), slide dots, and **`Next` / `Start Lesson`** (bottom-right), auto-opening on first visit and reopenable via **`Lesson Slides`**.
2. **Bottom-Panel Physics & Math Integration:**
   - Top-right `Show Math` floating overlay is removed; math now lives in a dedicated **Physics & Math** card on the right half of the bottom reading band beside **Lesson Explanation**—always visible and defining physical constants (such as $\mu = GM_\oplus = 398{,}600.44\text{ km}^3/\text{s}^2$ and surface gravity $g_0 = 9.81\text{ m/s}^2$) alongside live values.
3. **Dynamic Per-Lesson Bottom-Left Legend:**
   - Generated per lesson to match *only* the visual elements drawn on that lesson's canvas (e.g., L1: `Yellow Arrow: Velocity`, `Red Arrow: Gravity (Accel)`, `Cyan: Active Path`, `Grey: Previous Shots`; L5/L6: `Cyan: Current Orbit`, `Dashed Amber: Planned Orbit`, `Dashed Green: Target Orbit`, `Orange Arrow: Thrust`; L17: `Green Marker: ISS Target`).
4. **Top-Down Earth Rotation & Continents:**
   - Earth rotates **counter-clockwise** (`-sin` in Canvas coordinates) when viewed from above the North Pole, matching prograde orbits and ground pins.
   - Replaces green circles with a clean **low-poly Northern Hemisphere coastline outline** (Greenland, N. America, Europe, N. Asia).
5. **Exact GEO Period & Earth Sync (M1, M2, M5):**
   - Standardizes equatorial Earth reference $R_{\text{eq}} = 6{,}378.14\text{ km}$ so `35,786 km` corresponds to $r_{\text{GEO}} = 42{,}164.17\text{ km}$ ($T = T_{\text{sidereal}} = 86{,}164.1\text{ s}$).
   - Adds a `Station-Keeping Snap` when circularized within `±150 km` of GEO (`e <= 0.015`), freezes orbital RAAN in inertial ECI space after launch in M4/M5, and shifts ground-track longitude using the actual orbital period ($T / T_{\text{sidereal}} \times 360^\circ$).
6. **Higher-Resolution 3D Globe & Map Coastlines + 3D Eccentricity:**
   - Upgrades `LAND_POLYGONS` with higher-detail coastlines (including Greenland, UK, Japan, Madagascar, Indonesia, Florida, Italy, Baja) and **horizon limb clipping** (`z = 0` interpolation) on the orthographic globe.
   - M5 renders true 3D ECI Keplerian elliptical coordinates $r(\nu) = \frac{a(1-e^2)}{1+e\cos\nu}$ with dynamic adaptive camera zoom and 3D dashed amber Ghost Burn previews.

---

## 3. Physics Constants & Reference Equations

| Constant | Symbol | Value | Pedagogical Note |
| :--- | :--- | :--- | :--- |
| Gravitational Parameter | $\mu = GM_\oplus$ | $398{,}600.44\text{ km}^3/\text{s}^2$ | Earth's mass × Newton's $G$; drives all orbital speeds & periods |
| Earth Mean Radius | $R_\oplus$ | $6{,}371.0\text{ km}$ | Mean spherical radius |
| Earth Equatorial Radius | $R_{\text{eq}}$ | $6{,}378.14\text{ km}$ | Equatorial radius where $g_0 = \mu / R_{\text{eq}}^2 \approx 9.80\text{–}9.81\text{ m/s}^2$ and GEO sits at $35{,}786\text{ km}$ |
| Sidereal Day | $T_{\text{sid}}$ | $86{,}164.1\text{ s}$ ($23\text{ h }56\text{ m }4\text{ s}$) | Exact Earth spin period relative to distant stars |
| Equatorial Spin Speed | $v_{\text{eq}}$ | $0.4651\text{ km/s}$ | Eastward rotational momentum bonus at $0^\circ$ latitude |
| Kármán Boundary | $h_{\text{atm}}$ | $100\text{ km}$ | Atmosphere/re-entry boundary |

---

## 4. Lesson-by-Lesson Specification (L1–L17)

### Module 1: Circular Orbits (Top-Down 2D)
- **L1 — Falling Around the Earth (Newton's Cannonball):**
  - *Intro Slides (4):* Gravity doesn't stop in space ($g_0 = 9.81\text{ m/s}^2$ vs. $g(r) = \mu / r^2$); sideways speed balances fall rate; suborbital vs. circular vs. escape; how to use the cannonball simulator.
  - *Controls (1 slider + 2 buttons):* `Launch Speed (2.0–11.0 km/s)`, `Fire Probe`, `Clear Trails`.
  - *Pass Criteria:* Complete 1 bound orbit (`minAlt > 150 km`, `e < 1.0`, `6.45 ≤ v ≤ 9.60 km/s`).
- **L2 — Orbit Size, Speed & Period:**
  - *Intro Slides (4):* Why higher orbits move slower ($v_c = \sqrt{\mu/r}$); why circumference + slower speed compound period ($T = 2\pi\sqrt{r^3/\mu}$, Kepler's 3rd Law); diameter $D = 2r$; challenge goal.
  - *Controls (1 slider + 1 toggle):* `Orbit Altitude (300–36,000 km)`, `Show 400 km Pace Satellite`.
  - *Pass Criteria:* Match $T = 12.0 \pm 0.25\text{ hours}$ and observe at least half an orbit (`angleSwept ≥ π`), with the green sweep anchored at the satellite's current angle upon entering the target band.
- **L3 — Orbit Regimes: LEO, MEO & GEO:**
  - *Intro Slides (4):* LEO (`160–2,000 km`, high detail, low latency, narrow footprint); MEO (`~20,200 km`, GPS 12-hr mesh); GEO (`35,786 km`, `23h 56m` lock); orbital phasing into the `±45°` Ground Station corridor.
  - *Controls (1 slider + presets):* `Orbit Altitude (400–40,000 km)`, `LEO (400)` / `MEO (20,200)` / `GEO (35,786)` buttons.
  - *Pass Criteria:* Achieve GEO lock (`35,786 ± 400 km`, period `23h 56m ± 15m`) while parked inside `±45°` longitude of the red Ground Pin for 3 seconds.

### Module 2: Ellipses & Transfers (Top-Down 2D)
- **L4 — Apogee, Perigee & Eccentricity:**
  - *Intro Slides (4):* Earth at one focus; perigee vs. apogee; eccentricity $e$; Kepler's 2nd Law & angular momentum ($r_p v_p = r_a v_a$).
  - *Controls (1 slider + 1 toggle):* `Perigee Speed (7.70–10.40 km/s, default circular 7.70 km/s at 345 km)`, `Show Equal-Area Sweeps`.
  - *Pass Criteria:* Safe ellipse (`hp ≥ 200 km`), `Apogee = 10,000 ± 400 km`, `e ≥ 0.40`.
- **L5 — Shaping Orbits with Burns:**
  - *Intro Slides (3):* Burns alter the *opposite* side of the orbit; prograde vs. retrograde; reading the dashed amber ghost preview.
  - *Controls (1 slider + 2 buttons):* `Planned Δv (-1.80 to +1.80 km/s)`, `Warp to Next Apsis (A/P)`, `Fire Burn`.
  - *Pass Criteria:* Circularize `400 × 8,000 km` orbit at `8,000 ± 300 km` (`e ≤ 0.025`).
- **L6 — Moving Between Orbits (Hohmann Transfer):**
  - *Intro Slides (4):* Why jumping orbits takes 2 burns; transfer ellipse mechanics; $\Delta v$ fuel budgets; GEO synchronization at arrival.
  - *Controls (1 slider + 2 buttons):* `Planned Δv (-3.00 to +3.00 km/s)`, `Warp to Next Apsis`, `Fire Burn`.
  - *Pass Criteria:* Reach circular GEO (`35,786 ± 600 km`, `e ≤ 0.03`) within `4.15 km/s` $\Delta v$ budget.

### Module 3: Orbital Planes & Specialized Orbits (Tilted Side-View, 2 Sliders Each)
- **L7 — Orbital Inclination & Altitude:**
  - *Intro Slides (4):* Leaving the equatorial plane; inclination $i$ (prograde, polar, retrograde); swept latitude band ($\pm i$); readable Earth scaling across altitudes.
  - *Controls (2 sliders + 1 toggle):* `Inclination (0°–180°, default 0°)`, `Altitude (400–25,000 km, default 1,000 km)`, `Show Swept Latitude Band`.
  - *Pass Criteria:* Reach `Inclination = 55° ± 2°` and `Altitude = 20,200 ± 500 km` and observe `maxLat ≥ 53°`.
- **L8 — Sun-Synchronous Orbits (SSO):**
  - *Intro Slides (4):* Why Earth-imaging missions need constant shadow angles; why Earth's orbit around the Sun ($360^\circ / 365.25\text{ days} \approx \mathbf{0.986^\circ/\text{day}}$) drifts fixed orbits; how Earth's equatorial bulge ($J_2$) twists tilted orbits like a spinning top; why slightly retrograde **$\sim 97^\circ\text{–}98^\circ$** rotates *eastward* at $+0.99^\circ/\text{day}$.
  - *Controls (2 sliders):* `Altitude (400–1,200 km, default 500 km)`, `Inclination (90°–105°, default 90°)`.
  - *Pass Criteria:* Match $J_2$ drift `+0.986 ± 0.05°/day` within `600–800 km` altitude.
- **L9 — Molniya Orbits (HEO):**
  - *Intro Slides (4):* Why GEO sits near the horizon in Arctic regions; stretching apogee over the Northern Hemisphere; why critical inclination **`63.4°`** stops apogee drift; viewing tilted eccentric orbits in 3D-side perspective.
  - *Controls (2 sliders):* `Inclination (0°–90°, default 28°)`, `Eccentricity (0.00–0.75, default 0.10, fixed 600 km perigee)`.
  - *Pass Criteria:* `Inclination = 63.4° ± 2.5°` and `Eccentricity ≥ 0.70` (achieving `≥ 65%` northern dwell $> 45^\circ\text{ N}$).

### Module 4: Launch Mechanics & $\Delta v$ Planning (Smooth Control Progression)
- **L10 — Equatorial Launch & Earth's Spin:**
  - *Intro Slides (4):* Orbital speed vs. altitude; riding Earth's CCW rotational momentum (`+0.465 km/s` East vs. `-0.465 km/s` West); gravity-turn sideways tilt vs. launch direction; clearing thick air (`Turn Start Altitude`) before tilting sideways.
  - *Controls (1 selector [2 options] + 2 sliders + 1 button):* `Launch Direction` (`West — Against Spin` **default** | `East — With Spin`), `Sideways Tilt (Gravity Turn) (0%–100%, default 50%)`, `Turn Start Altitude (10–200 km, default 20 km)`, `Launch Rocket`.
  - *Visuals:* Earth spins CCW with moving launchpad and a live heading/tilt arrow pointing at the chosen sideways tilt angle from local vertical.
  - *Pass Criteria:* Reach given target `400 ± 50 km` circular LEO (`e ≤ 0.03`) within `9.00 km/s` $\Delta v$ (`East`, `Sideways Tilt ≥ 75%`, `Turn Start Altitude` in optimal `45–130 km` band).
- **L11 — Global Launch Sites, Azimuth & $\Delta v$ Planning:**
  - *Intro Slides (4):* Every orbit is a **great circle** centered at Earth's core; geometric proof of why minimum direct inclination equals launch latitude ($i_{\min} = |\phi|$); azimuth $\beta$ steering ($\cos i = \cos\phi\sin\beta$); why plane changes at slow GEO apogee save massive $\Delta v$ compared to fast LEO.
  - *Controls (1 selector [5 options] + 2 sliders + 1 button):* `Launch Site` (5 sites, **default `Kodiak 57.4° N`**), `Launch Azimuth β (0°–180°, default 35°)`, `Apogee Plane-Change Share (0%–100%, default 0%)`, `Run Mission Profile`.
  - *Pass Criteria:* Launch to equatorial GEO (`35,786 km, 0°`) with `Total Δv ≤ 13.25 km/s`.
- **L12 — Launch Windows & Plane Alignment:**
  - *Intro Slides (4):* Fixed orbital hoop vs. spinning basketball analogy; twice-daily ascending & descending launch windows; why sites with $|\phi| > i_{\text{target}}$ cannot pass under the hoop; matching azimuth and altitude on cue.
  - *Controls (1 selector [5 options] + 3 sliders + 1 button):* `Launch Site` (5 sites, **default `Kodiak 57.4° N`**), `Wait / Scrub Clock (0.0–24.0 hrs)`, `Launch Azimuth β (0°–180°)`, `Insertion Altitude (250–800 km, default 600 km)`, `Launch Now`.
  - *Pass Criteria:* Launch into the fixed green `51.6°` Space Station plane (`Plane Error ≤ 2.0°`, `Plane Δv ≤ 0.25 km/s`) at `400 ± 50 km` altitude.

### Module 5: Launch Missions (5 Standalone Sub-Lessons on 3D Globe + Ground Track, Ordered by Difficulty)
All M5 lessons share the dynamically scaling 3D ECI Globe (Earth shrinks as orbits expand to MEO/GEO/Molniya; zero clipping; real eccentricity + 3D ghost burn preview), trailing-behind Ground Track map with live predicted apogee crosshairs (`A*`, `A₁/A₂`), and live Mission Checklist:
- **L13 — Mission 1: Rapid Disaster Mapping (SSO):** `550 ± 100 km` circular (`e ≤ 0.02`), `i = 97.6° ± 1.2°`, Cap `9.50 km/s` (zero post-launch burns).
- **L14 — Mission 2: Global Navigation Mesh (MEO):** `20,200 ± 500 km` circular (`e ≤ 0.03`), `i = 55.0° ± 2.5°`, Cap `12.80 km/s` (2-burn Hohmann).
- **L15 — Mission 3: Space Station Crew Rendezvous (LEO):** `400 ± 50 km` circular (`e ≤ 0.02`), `i = 51.6° ± 1.5°`, Launch Window Plane Error `≤ 2.5°` against the green **ISS Space Station indicator**, Cap `9.50 km/s`.
- **L16 — Mission 4: Hurricane Watch Over Gulf of Mexico (GEO):** `35,786 ± 600 km` circular (`e ≤ 0.03`), `i ≤ 2.0°`, timed Hohmann burn + apogee plane change so GEO locks over **Gulf of Mexico (`75°–105° W`)**, Cap `13.25 km/s`.
- **L17 — Mission 5: Arctic Broadband Relay (Molniya HEO):** `hp ≥ 500 km`, `ha ≥ 35,000 km`, `e ≥ 0.70`, `i = 63.4° ± 2.5°`, fired over Southern Hemisphere so Northern apogees alternate over **Russia (`35°–150° E`) & US/North America (`55°–145° W`)**, Cap `12.20 km/s`.
