# Orbital Mechanics Interactive Learning Tool — Lesson Plan & UI/UX Specification

**Target Audience:** Senior High-School (Grades 11–12) & 1st/2nd-Year College Students  
**Pedagogical Level:** Conceptual + Algebraic by default, with an optional `Show Math` formula overlay  
**Course Length:** 15 Lessons across 5 Progressive Modules (~1.5–2.5 hours total self-paced)  
**Deployment Model:** Pure client-side static site (GitHub Pages / Cloudflare Pages) using 2D HTML5 Canvas + SVG (no WebGL dependency, no backend, no cookies)

---

## 1. Curriculum Overview & Inspiration

This curriculum blends intuitive visual experimentation (inspired by *Newton's Cannonball* and interactive orbit builders) with the structured progression of introductory university astrodynamics courses (such as MIT 16.07 / Bate-Mueller-White *Fundamentals of Astrodynamics*):

1. **Module 1 — Circular Orbits & Gravity (Lessons 1–3):** Top-down 2D mechanics connecting gravity, tangential speed, orbit diameter, and orbital period.
2. **Module 2 — Elliptical Orbits & Transfers (Lessons 4–6):** Top-down 2D apogee/perigee dynamics, impulsive burns with ghost-orbit previews, and two-burn Hohmann transfers.
3. **Module 3 — Orbital Planes & Orbit Families (Lessons 7–9):** 2D equatorial side-view inclination, true-to-scale LEO/MEO/GEO comparisons, and specialized Polar/SSO/Molniya orbits.
4. **Module 4 — Launching into Orbit (Lessons 10–12):** Equatorial rocket ascent with Earth rotation assist, launching from arbitrary latitudes/azimuths ($\cos i = \cos\phi\sin\beta$), launch windows, and plane-change penalties.
5. **Module 5 — Mission Planning Capstone (Lessons 13–15):** Payload-to-orbit trade-offs, full surface-to-target $\Delta v$ budgeting, and an end-to-end Capstone Mission Designer.

### Design Guardrails
- **One New Concept Per Lesson:** Students master circular speed before ellipses, ellipses before burns, 2D planes before 3D inclination, and orbit geometry before launch mechanics.
- **No Unnecessary Popups:** Every lesson's completion check is **purely simulation-based**—students prove understanding by achieving physical target states in the live view.
- **Natural Top-to-Bottom Flow:** Students look at the **Main View** (top-right), read the **Concise Lesson Guide** (top of bottom panel), act on the **Tailored Sliders & Buttons** (bottom of bottom panel), and click **`Complete >`** (bottom-right) once the simulation goal turns green.

---

## 2. Interface Layout & Architecture

### 2.1 Three-Zone Workspace Wireframe

```text
+-----------------------+---------------------------------------------------------------+
|  ASGC ORBITAL TOOL    |  [Speed: 7.67 km/s] [Alt: 400 km]           [Scale] [Show Math]|
|  Orbital Mechanics    |  [Period: 92.6 m]   [Ecc: 0.00]                               |
|                       |                                                               |
|  M1: Circular Orbits  |                                                               |
|   ✓ 1. Falling...     |                                                               |
|   ► 2. Speed vs Size  |                     MAIN SIMULATION VIEW                      |
|     3. Period & Law   |                  (Top-Right, ~65–70% height)                  |
|                       |                                                               |
|  M2: Ellipses & Burns |             2D Canvas / SVG (Top-down, Side-view,             |
|     4. Apogee/Perigee |              or Orthographic Globe + Ground Track)            |
|     5. Shaping Burns  |                                                               |
|     6. Hohmann Tx     |                                                               |
|                       |                                                               |
|  M3: Planes & Families|                                                               |
|     7. Inclination    +---------------------------------------------------------------+
|     8. LEO / MEO / GEO|  L2: Speed vs. Orbit Size     [Goal: Match v = 4.50 km/s  ○]  |
|     9. SSO & Molniya  |  Concise reading (3–5 lines): explains circular balance and   |
|                       |  specifically references the Altitude slider below...         |
|  M4: Launch Mechanics |  -----------------------------------------------------------  |
|    10. Equator Launch |  [▶ Play] [↺ Reset]  Warp: [60x (1s=1m) ▾]                    |
|    11. Global Launch  |  Altitude: [====●-------] 13,300 km  [Toggle Ghost Ref: ON]   |
|    12. Launch Windows |                                                [ Complete > ] |
|                       |                                                               |
|  M5: Mission Planning |                       BOTTOM CONSOLE                          |
|    13. Mission Trade  |                    (~30–35% height)                           |
|    14. Δv Budgeting   |                                                               |
|    15. Capstone       |                                                               |
|                       |                                                               |
|  [ Reset Progress ]   |                                                               |
+-----------------------+---------------------------------------------------------------+
```

### 2.2 Zone Behavior Specifications

#### A. Left Sidebar (Full Height, `240–280 px` width)
- Lists all 15 lessons grouped under the 5 module headers.
- **Free Navigation:** Students and instructors can click **any lesson at any time** (no hard lockouts on the sidebar).
- **Completion Checkmarks:** Lessons completed via `Complete >` display a green `✓` badge next to their title.
- **Reset Progress:** Anchored at the bottom of the sidebar with a lightweight confirmation prompt (`Reset all checkmarks?`).

#### B. Main Simulation View (Top-Right, `~65–70%` viewport height)
- **Corner Telemetry HUD (Top-Left):** Translucent pill badges showing only the 3–5 telemetry variables relevant to the active lesson (preventing instrument clutter in early lessons).
- **Top-Right Canvas Controls:**
  - **Scale / Zoom Indicator:** Shows physical scale bar (e.g., `2,000 km`) and lesson-appropriate zoom toggle (`Zoom: Earth Limb` vs. `Full Orbit` where applicable).
  - **`Show Math` Toggle Button:** Opens/closes a compact floating card inside the top-right corner of the canvas containing the algebraic formulas, variable definitions, and live plugged-in numbers for the active lesson.
- **Visual Consistency Rules:**
  - Earth is always drawn physically proportional to the orbit at the current zoom level (never warped logarithmically).
  - Velocity vectors (`→`), active burn arrows, and dashed **Ghost Orbits** use a consistent color legend across all 15 lessons:
    - Solid Cyan: Current spacecraft trajectory
    - Dashed Amber: Planned / Ghost post-burn orbit
    - Dashed Green: Target reference orbit / zone
    - Orange Flame Vector: Impulsive $\Delta v$ or launch thrust direction

#### C. Bottom Console (Bottom-Right, `~30–35%` viewport height)
- **Upper Strip — Lesson Reading & Goal Banner:**
  - Concise explanation (60–90 words max) broken into short paragraphs: *Concept → What to try with the controls below → Key takeaway*.
  - Inline **Goal Status Pill** (`Pending` in neutral amber → `Challenge Complete ✓` in green as soon as simulation pass criteria are satisfied).
- **Lower Strip — Controls & CTA:**
  - **Shared Playback Group (Left):** `Play / Pause`, `Reset`, and a **Time Warp** selector whose labels always include human-readable equivalents:
    - `1× (Real-time)`
    - `60× (1 sec = 1 min)`
    - `600× (1 sec = 10 mins)`
    - `3600× (1 sec = 1 hr)`
    - `14400× (1 sec = 4 hrs)` *(enabled in GEO/Molniya/Launch-Window lessons)*
  - **Tailored Lesson Controls (Center):** Strictly 2–4 sliders/buttons relevant to the current lesson.
  - **Primary CTA (Bottom-Right): `Complete >`**
    - Remains **disabled** (muted with tooltip *"Finish the lesson challenge above to complete"*) until the simulation satisfies the lesson's pass condition.
    - When satisfied, `Complete >` illuminates. Clicking it marks the lesson `✓` in the sidebar, saves to `localStorage`, and advances to Lesson $N+1$ (or displays a course-complete summary on Lesson 15).

### 2.3 Client-Side Persistence (`localStorage`)
- **Zero Backend / Zero Cookies:** Static hosting requires no server. Progress is stored under a single browser `localStorage` key (`asgc_orbital_progress_v1`) to avoid cookie headers and consent banners.
- **Schema:**
  ```json
  {
    "version": 1,
    "completedLessons": [1, 2, 3],
    "activeLesson": 4,
    "showMath": false,
    "capstoneCompletedBriefs": ["weather-geo"]
  }
  ```

---

## 3. Shared Physics Model & Reference Constants

To ensure consistent telemetry across all 15 lessons, the simulation engine uses a unified two-body Earth model (plus conceptual launch losses and $J_2$ precession notation in Modules 3–5):

| Constant | Symbol | Value | Notes |
| :--- | :--- | :--- | :--- |
| Earth Mean Radius | $R_\oplus$ | $6{,}371\text{ km}$ | Used for 2D circular/spherical geometry |
| Earth Equatorial Radius | $R_{\text{eq}}$ | $6{,}378.14\text{ km}$ | Reference for GEO altitude ($35{,}786\text{ km}$) |
| Earth Gravitational Parameter | $\mu = GM_\oplus$ | $398{,}600.44\text{ km}^3/\text{s}^2$ | Standard two-body gravitational constant |
| Sidereal Rotation Period | $T_{\text{sid}}$ | $86{,}164.1\text{ s}$ ($23\text{ h }56\text{ m }4\text{ s}$) | Used in GEO & Ground Track lessons |
| Earth Equatorial Rotation Speed | $v_{\text{eq}}$ | $0.4651\text{ km/s}$ | Eastward surface speed at latitude $0^\circ$ |
| Kármán / Atmosphere Boundary | $h_{\text{atm}}$ | $100\text{ km}$ | Crash/re-entry threshold (`< 150 km` flagged unsafe) |
| Conceptual Launch Losses | $\Delta v_{\text{loss}}$ | $1.50\text{ km/s}$ | Gravity + atmospheric drag allowance in Module 4–5 |

### Core Equations (Exposed in `Show Math` Overlay)
- **Circular Orbital Speed:** $v_c = \sqrt{\frac{\mu}{r}}$, where $r = R_\oplus + h$ and orbit diameter $D = 2r$.
- **Orbital Period (Kepler's 3rd Law):** $T = 2\pi\sqrt{\frac{a^3}{\mu}}$ (for circular orbits, $a = r$).
- **Vis-Viva Equation:** $v = \sqrt{\mu\left(\frac{2}{r} - \frac{1}{a}\right)}$, where semi-major axis $a = \frac{r_p + r_a}{2}$.
- **Eccentricity:** $e = \frac{r_a - r_p}{r_a + r_p}$.
- **Hohmann Transfer Burns:**
  $$\Delta v_1 = \sqrt{\frac{\mu}{r_1}}\left(\sqrt{\frac{2r_2}{r_1 + r_2}} - 1\right), \quad \Delta v_2 = \sqrt{\frac{\mu}{r_2}}\left(1 - \sqrt{\frac{2r_1}{r_1 + r_2}}\right)$$
- **Pure Inclination Change:** $\Delta v_{\text{inc}} = 2 v \sin\left(\frac{\Delta i}{2}\right)$ (combined apogee burn uses law of cosines: $\Delta v = \sqrt{v_a^2 + v_2^2 - 2 v_a v_2 \cos\Delta i}$).
- **Launch Latitude & Azimuth to Inclination:**
  $$\cos(i) = \cos(\phi)\sin(\beta), \quad v_{\text{assist}} = v_{\text{eq}}\cos(\phi)\sin(\beta)$$
  where $\phi$ is launch latitude and $\beta$ is launch azimuth clockwise from North (directly reachable inclinations satisfy $|\phi| \le i \le 180^\circ - |\phi|$).

---

## 4. Detailed Lesson Plan (Lessons 1–15)

---

### Module 1: Circular Orbits & Gravity (Top-Down 2D)

#### Lesson 1 — Falling Around the Earth (Newton's Cannonball)
- **Learning Objectives:**
  - Explain why orbiting astronauts experience freefall rather than "zero gravity."
  - Distinguish between suborbital impact, bound elliptical/circular orbit, and hyperbolic escape.
- **Main View (Top-Down 2D):**
  - Earth centered with a visible launch tower extending to $h = 2{,}000\text{ km}$ ($r = 8{,}371\text{ km}$) so the gap above Earth's surface is unmistakable.
  - Draws a glowing gravity vector pulling toward Earth's center and a tangential velocity arrow at launch.
  - Leaves persistent faded trails of previous launches so students can compare arcs side-by-side.
- **HUD Telemetry Pills:** `Launch Speed (km/s)` · `Altitude (km)` · `Outcome (Suborbital / Orbit / Escape)`
- **Concise Student Reading:**
  - Gravity doesn't disappear in space—at orbital altitudes it is still ~55–90% as strong as on the ground. Satellites stay up because they move sideways so fast that as gravity curves their path downward, Earth's curved surface drops away at the same rate.
  - Set the **Launch Speed** slider and click **Fire Probe** to test slow, medium, and fast launches from the $2{,}000\text{ km}$ tower. Watch how too little sideways speed hits Earth (`< 6.41 km/s`), while too much escapes forever (`≥ 9.76 km/s`).
- **`Show Math` Content:**
  - Gravitational acceleration at $r = 8{,}371\text{ km}$: $g(r) = \mu / r^2 \approx 5.69\text{ m/s}^2$ (58% of surface gravity!).
  - Circular balance speed: $v_c = \sqrt{\mu / r} = 6.90\text{ km/s}$.
  - Escape threshold: $v_{\text{esc}} = \sqrt{2}\,v_c = 9.76\text{ km/s}$.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`
  - `Launch Speed` slider: `2.0 – 11.0 km/s` (default `4.5 km/s`)
  - `Fire Probe` button
  - `Clear Trails` button
- **Challenge Pass Criteria:** Fire a probe that completes at least **one full bound orbit** around Earth without impacting the atmosphere (`min altitude > 150 km`) or escaping (`e < 1.0`), staying close to circular or bound (`6.45 ≤ v_launch ≤ 9.60 km/s` and `1 full revolution completed`).

---

#### Lesson 2 — Speed vs. Orbit Size
- **Learning Objectives:**
  - Describe the inverse relationship between orbital radius/diameter and circular orbital speed.
  - Explain why higher orbits actually require *slower* horizontal speed than low orbits.
- **Main View (Top-Down 2D):**
  - Zoom automatically adapts to fit the orbit comfortably up to $40{,}000\text{ km}$ altitude, with a live **Diameter ($D$) measurement bar** drawn across the circle.
  - Optional dashed **Reference Satellite** orbiting at standard LEO ($400\text{ km}$, $7.67\text{ km/s}$) for instant visual speed comparison.
- **HUD Telemetry Pills:** `Altitude (km)` · `Orbit Diameter D (km)` · `Circular Speed (km/s)` · `Gravity Strength (% of surface)`
- **Concise Student Reading:**
  - Closer to Earth, gravity pulls much harder—so a satellite must fly faster sideways to avoid falling inward. Move farther out, and weaker gravity needs less sideways speed to keep a circular path.
  - Drag the **Orbit Altitude** slider outward and watch both the **Orbit Diameter** and the **Circular Speed** readout. Toggle **Reference LEO** to see how much slower high satellites move compared to a $400\text{ km}$ satellite.
- **`Show Math` Content:**
  - $v_c = \sqrt{\frac{\mu}{r}} = \sqrt{\frac{2\mu}{D}}$
  - Doubling orbit radius (and diameter $D$) reduces required circular speed by a factor of $1/\sqrt{2} \approx 0.707$.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`, `3600× (1s=1h)`
  - `Orbit Altitude` slider: `300 – 36,000 km` (default `400 km`)
  - `Show LEO Reference (400 km)` toggle button (default `ON`)
- **Challenge Pass Criteria:** Adjust the **Orbit Altitude** slider until the circular orbital speed matches **$4.50 \pm 0.10\text{ km/s}$** (target altitude $\approx 13{,}313\text{ km}$, diameter $\approx 39{,}368\text{ km}$) and let the simulation run for 2 seconds.

---

#### Lesson 3 — Orbital Period & Kepler's Third Law
- **Learning Objectives:**
  - Connect increased orbit diameter and slower speed to the rapid growth of orbital period.
  - Predict qualitatively how changing orbit size changes the time for one complete lap.
- **Main View (Top-Down 2D):**
  - Shows a lap timer arc trailing behind the satellite plus an optional **2-Satellite Race** view comparing your adjustable satellite against a fixed LEO ($400\text{ km}$, `92.6 min` period).
  - Displays live lap counter and period progress ring.
- **HUD Telemetry Pills:** `Altitude (km)` · `Semi-Major Axis / Radius (km)` · `Orbital Period` · `LEO Laps per 1 Orbit`
- **Concise Student Reading:**
  - Moving to a larger orbit hits orbital time twice: the circumference ($2\pi r$) gets much longer *and* the satellite flies slower! Because both effects compound, orbital period grows much faster than orbit diameter.
  - Use the **Orbit Altitude** slider and switch Time Warp to `600× (1s=10m)` or `3600× (1s=1h)` to watch how many times a $400\text{ km}$ satellite laps your higher satellite.
- **`Show Math` Content:**
  - Circumference $C = 2\pi r$, Period $T = \frac{2\pi r}{v_c} = 2\pi \sqrt{\frac{r^3}{\mu}}$ (**Kepler's Third Law**: $T^2 \propto r^3$).
  - At $4\times$ the orbital radius, speed halves and circumference quadruples, making the period $8\times$ longer!
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`, `3600× (1s=1h)`
  - `Orbit Altitude` slider: `300 – 36,000 km` (default `4,000 km`)
  - `Show 400 km Pace Satellite` toggle button
- **Challenge Pass Criteria:** Find the circular altitude that gives an **Orbital Period of $12.0 \pm 0.25\text{ hours}$** (target altitude $\approx 20{,}240\text{ km}$, previewing GPS MEO) and observe at least half an orbit.

---

### Module 2: Elliptical Orbits & Transfers (Top-Down 2D)

#### Lesson 4 — Apogee, Perigee & Eccentricity
- **Learning Objectives:**
  - Identify **perigee** (closest approach, fastest speed) and **apogee** (farthest point, slowest speed).
  - Understand eccentricity ($e$) as a measure of orbital stretch ($e=0$ circular, $0 < e < 1$ elliptical).
- **Main View (Top-Down 2D):**
  - Draws Earth at one **focus** (not the geometric center!), marking **Perigee (P)** and **Apogee (A)** pins directly on the ellipse.
  - Optional toggle shows **Equal-Area Wedges** swept every 10 minutes (Kepler's 2nd Law), visually illustrating speed changes.
  - Velocity arrow dynamically grows near Perigee and shrinks near Apogee.
- **HUD Telemetry Pills:** `Current Speed (km/s)` · `Perigee Alt (km)` · `Apogee Alt (km)` · `Eccentricity (e)`
- **Concise Student Reading:**
  - Most orbits aren't perfect circles—they are ellipses with Earth sitting off-center at one focus. As a satellite falls toward **perigee** (lowest point), gravity speeds it up; as it climbs toward **apogee** (highest point), gravity slows it down.
  - Adjust **Perigee Speed** while keeping perigee fixed at $400\text{ km}$. Watch Earth remain at the focus as the opposite side stretches outward and eccentricity ($e$) rises.
- **`Show Math` Content:**
  - Semi-major axis: $a = \frac{r_p + r_a}{2}$, Eccentricity: $e = \frac{r_a - r_p}{r_a + r_p}$.
  - Conservation of angular momentum: $r_p v_p = r_a v_a$ (twice as far at apogee means half the speed!).
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`, `3600× (1s=1h)`
  - `Perigee Speed` slider: `7.56 – 10.60 km/s` (fixed perigee $h_p = 400\text{ km}$; default `7.67 km/s` circular)
  - `Show Equal-Area Sweeps` toggle button
- **Challenge Pass Criteria:** Build a safe elliptical orbit with **Apogee Altitude = $10{,}000 \pm 400\text{ km}$**, **Perigee Altitude $\ge 200\text{ km}$**, and **Eccentricity $e \ge 0.40$** (achieved around $v_p \approx 9.12\text{ km/s}$).

---

#### Lesson 5 — Shaping Orbits with Burns
- **Learning Objectives:**
  - Understand that a burn changes the *opposite* side of the orbit while keeping the burn point fixed on the new trajectory.
  - Use **prograde** (forward) and **retrograde** (backward) burns at apogee or perigee to circularize an ellipse.
- **Main View (Top-Down 2D):**
  - Satellite begins in an elliptical orbit ($400\text{ km} \times 8{,}000\text{ km}$, $e \approx 0.36$).
  - Adjusting the **Planned Burn ($\Delta v$)** slider renders a real-time dashed amber **Ghost Orbit** from the satellite's current position (or snapped to the next Apogee/Perigee marker).
- **HUD Telemetry Pills:** `Position / Next Apsis` · `Perigee × Apogee (km)` · `Eccentricity (e)` · `Planned Δv (km/s)`
- **Concise Student Reading:**
  - In space, speeding up where you are right now doesn't lift you straight up—it flings the *opposite* side of your orbit higher! Burning **prograde** (forward) at apogee raises perigee; burning **retrograde** (backward) at perigee lowers apogee.
  - Wait until the satellite reaches **Apogee** (or click **Warp to Apogee**), dial in a positive **Planned $\Delta v$** until the dashed ghost orbit looks circular, and click **Fire Burn**.
- **`Show Math` Content:**
  - Vis-viva at apogee: $v_a = \sqrt{\mu\left(\frac{2}{r_a} - \frac{1}{a}\right)} = 4.22\text{ km/s}$ for $400\times 8{,}000\text{ km}$.
  - Target circular speed at $8{,}000\text{ km}$ ($r_a = 14{,}371\text{ km}$): $v_c = 5.27\text{ km/s} \implies \Delta v = +1.05\text{ km/s}$.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`
  - `Planned Δv` slider: `-1.80 to +1.80 km/s` (Negative = Retrograde, Positive = Prograde; default `0.00 km/s`)
  - `Warp to Next Apsis (A/P)` button (snaps cleanly to the upcoming Apogee or Perigee)
  - `Fire Burn` button
- **Challenge Pass Criteria:** Circularize the orbit at the high target altitude: achieve **Eccentricity $e \le 0.025$** and **Perigee Altitude $= 8{,}000 \pm 300\text{ km}$** (with `Apogee = 8,000 ± 300 km`).

---

#### Lesson 6 — Moving Between Orbits (Hohmann Transfer)
- **Learning Objectives:**
  - Execute a two-burn **Hohmann transfer** to move efficiently from a lower circular orbit to a higher circular orbit.
  - Manage a finite $\Delta v$ fuel budget and recognize why a single burn cannot jump directly into a new circular orbit.
- **Main View (Top-Down 2D):**
  - Shows Satellite in circular $400\text{ km}$ LEO (cyan) and a dashed green **Target GEO Ring** at $35{,}786\text{ km}$.
  - Shows a dashed amber **Ghost Transfer Orbit** from the Planned $\Delta v$ slider, plus live **Remaining $\Delta v$ Budget** bar in the HUD.
- **HUD Telemetry Pills:** `Perigee × Apogee (km)` · `Eccentricity (e)` · `Remaining Δv Budget (km/s)` · `Burn Count`
- **Concise Student Reading:**
  - Because burns always pass back through the point where you fired, jumping from low orbit to high circular orbit takes **two burns**: (1) a **prograde burn** in LEO to stretch apogee up to the target ring, then (2) half an orbit later at apogee, a **second prograde burn** to circularize!
  - Use **Planned $\Delta v$** and **Fire Burn** to build the transfer ellipse to $35{,}786\text{ km}$, warp to Apogee, and circularize without exceeding your **$4.15\text{ km/s}$** fuel budget.
- **`Show Math` Content:**
  - Hohmann LEO ($400\text{ km}$) $\to$ GEO ($35{,}786\text{ km}$):
    - $\Delta v_1 = +2.40\text{ km/s}$ (raises apogee from $400\text{ km}$ to $35{,}786\text{ km}$).
    - $\Delta v_2 = +1.46\text{ km/s}$ (raises perigee from $400\text{ km}$ to $35{,}786\text{ km}$).
    - Minimum total $\Delta v = 3.86\text{ km/s}$.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`, `14400× (1s=4h)`
  - `Planned Δv` slider: `-3.00 to +3.00 km/s` (default `0.00 km/s`)
  - `Warp to Next Apsis` button
  - `Fire Burn` button
- **Challenge Pass Criteria:** Reach the target circular GEO ring (**Perigee & Apogee within $35{,}786 \pm 600\text{ km}$**, **Eccentricity $e \le 0.03$**) with **Remaining $\Delta v$ Budget $\ge 0\text{ km/s}$** (total $\Delta v$ used $\le 4.15\text{ km/s}$).

---

### Module 3: Orbital Planes & Orbit Families (Side-View & Earth Regimes)

#### Lesson 7 — Orbital Inclination (Side View)
- **Learning Objectives:**
  - Visualize **inclination ($i$)** as the tilt angle between the orbital plane and Earth's equatorial rotational plane.
  - Classify **equatorial** ($0^\circ$), **prograde inclined** ($0^\circ < i < 90^\circ$), **polar** ($90^\circ$), and **retrograde** ($90^\circ < i \le 180^\circ$) orbits.
- **Main View (2D Equatorial Side-View + Mini Latitude Bar):**
  - Edge-on side view of Earth with a vertical North–South spin axis and horizontal dashed **Equatorial Plane** line.
  - The satellite's orbital plane appears as a tilted ring/line intersecting Earth's center at angle $i$, with a live arc showing the angle $i$ and arrows showing Earth's eastward spin vs. satellite direction.
  - Shading highlights the **latitude band** ($\pm i$ for prograde, $\pm (180^\circ - i)$ for retrograde) swept over Earth.
- **HUD Telemetry Pills:** `Inclination i (°)` · `Orbit Class` · `Max Latitude Reached (° N/S)` · `Direction (Prograde/Retrograde)`
- **Concise Student Reading:**
  - So far we looked straight down from above the North Pole. Viewing Earth from the **side** reveals a new dimension: **inclination ($i$)**—the tilt between your orbit and Earth's equator. An orbit tilted by $45^\circ$ swings between $45^\circ\text{ N}$ and $45^\circ\text{ S}$ as Earth spins underneath.
  - Drag the **Inclination** slider from $0^\circ$ (equatorial) to $90^\circ$ (polar) and past $90^\circ$ (retrograde). Notice how only a $90^\circ$ polar orbit passes directly over the North and South Poles.
- **`Show Math` Content:**
  - Maximum ground latitude covered: $\phi_{\max} = \min(i, 180^\circ - i)$.
  - Prograde orbits ($0^\circ \le i < 90^\circ$) travel generally eastward with Earth's rotation; retrograde orbits ($90^\circ < i \le 180^\circ$) travel against Earth's spin.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`
  - `Inclination` slider: `0° – 180°` (default `0°`)
  - `Show Swept Latitude Band` toggle button (default `ON`)
  - `View: Side Cross-Section / 2D Globe Preview` toggle
- **Challenge Pass Criteria:** Configure a **Polar Orbit** (**Inclination $i = 90^\circ \pm 2^\circ$**) and watch the satellite complete at least one pass over both poles (`Max Latitude ≥ 88°`).

---

#### Lesson 8 — Orbit Families: LEO, MEO & GEO
- **Learning Objectives:**
  - Compare **Low Earth Orbit (LEO)**, **Medium Earth Orbit (MEO)**, and **Geostationary Orbit (GEO)** on a true-to-scale canvas.
  - Explain the trade-offs in orbital speed, period, coverage footprint, and radio signal latency across altitudes.
- **Main View (Top-Down 2D True-to-Scale + Footprint Cone View):**
  - Displays Earth rotating accurately at `1 revolution / 23h 56m` (marked with a bright red **Ground Station Pin** on the equator).
  - Draws a translucent **Communications Footprint Cone** from the satellite down to Earth's surface, showing how much of the globe it can see at once.
- **HUD Telemetry Pills:** `Regime (LEO / MEO / GEO)` · `Altitude (km)` · `Period` · `Round-Trip Latency (ms)` · `Earth Coverage (%)`
- **Concise Student Reading:**
  - Altitude defines an orbit's job. **LEO** ($160$–$2{,}000\text{ km}$) is close for sharp cameras and tiny lag, but sees only a small patch and zips past quickly. **MEO** (like GPS at $20{,}200\text{ km}$) sees wide regions over 12-hour laps. **GEO** ($35{,}786\text{ km}$) takes exactly one sidereal day, hovering motionless over a single spot!
  - Click the **LEO / MEO / GEO** quick-inspect buttons or slide **Altitude** while running at `3600× (1s=1h)` to lock onto the red Ground Station Pin.
- **`Show Math` Content:**
  - Geostationary condition: $T = T_{\text{sid}} = 86{,}164\text{ s} \implies r = \left(\mu \left(\frac{T_{\text{sid}}}{2\pi}\right)^2\right)^{1/3} = 42{,}164\text{ km}$ ($h = 35{,}786\text{ km}$ equatorial).
  - Minimum round-trip signal delay: $\tau = \frac{2h}{c}$ ($2.7\text{ ms}$ in LEO vs. $239\text{ ms}$ in GEO).
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`, `14400× (1s=4h)`
  - `Orbit Altitude` slider: `400 – 40,000 km` (default `400 km`)
  - Quick Preset buttons: `LEO (400 km)` · `MEO (20,200 km)` · `GEO (35,786 km)`
  - `Show Ground Coverage Cone` toggle
- **Challenge Pass Criteria:** Dial in a **Geostationary Orbit** manually or via tuning (**Altitude $= 35{,}786 \pm 400\text{ km}$**, **Period $= 23\text{ h } 56\text{ m} \pm 15\text{ m}$**) and observe for 3 seconds at `3600×` so the satellite stays locked above the red Ground Station Pin.

---

#### Lesson 9 — Specialized Orbits: Polar, Sun-Synchronous & Molniya
- **Learning Objectives:**
  - Explain how **Sun-Synchronous Orbits (SSO)** use slight retrograde inclination ($\sim 98^\circ$) and Earth's equatorial bulge to maintain constant sunlight angles.
  - Explain how **Molniya (HEO)** orbits ($63.4^\circ$, $e \approx 0.72$, 12-hour period) linger over high northern latitudes where GEO satellites sit too low on the horizon.
- **Main View (Dual Mode: 2D Orthographic Globe + Side Profile with Sun Vector):**
  - **SSO Mode:** Top-down/oblique view showing fixed Sun arrows and how Earth's annual orbit around the Sun would normally drift lighting—versus an SSO plane precessing $0.986^\circ/\text{day}$ to keep crossing the equator at the exact same local solar time (e.g., 10:30 AM).
  - **Molniya Mode:** Side/oblique view highlighting the $63.4^\circ$ high-apogee dwell zone over the Northern Hemisphere (`> 45° N`) with a live **Northern Dwell %** timer.
- **HUD Telemetry Pills:** `Perigee × Apogee (km)` · `Inclination (°)` · `Plane Drift (°/day)` or `Northern Dwell (%)`
- **Concise Student Reading:**
  - Sometimes circles over the equator aren't enough. Earth imaging satellites need consistent shadows every day, so they use a slightly retrograde **Sun-Synchronous Orbit** ($\sim 98^\circ$) where Earth's slightly flattened equator twists the orbit $1^\circ$ per day to track the Sun. Meanwhile, **Molniya orbits** stretch high over the Arctic ($63.4^\circ$, $e \approx 0.72$) so satellites slow down and linger overhead for 8+ hours!
  - Switch to **Molniya Builder** mode and tune Apogee, Perigee, and Inclination so the satellite spends most of its time above $45^\circ\text{ N}$.
- **`Show Math` Content:**
  - $J_2$ nodal precession rate: $\dot{\Omega} \propto -\frac{\cos(i)}{a^{7/2}(1 - e^2)^2}$. Matching Earth's orbital rate around the Sun ($+0.9856^\circ/\text{day}$) requires $\cos(i) < 0 \implies i \approx 97.4^\circ\text{–}98.6^\circ$ in LEO.
  - Critical inclination (zero apsidal drift): $5\sin^2(i) - 4 = 0 \implies i = 63.4^\circ$ (or $116.6^\circ$).
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`, `14400× (1s=4h)`
  - `Orbit Explorer` segmented toggle: `SSO Demo (600 km, 97.8°)` | `Molniya Builder`
  - `Apogee Altitude` slider (Molniya mode): `5,000 – 42,000 km` (with Perigee fixed at `600 km`)
  - `Inclination` slider: `0° – 110°`
- **Challenge Pass Criteria:** In **Molniya Builder** mode, create a high-latitude dwell orbit with **Inclination $= 63.4^\circ \pm 3^\circ$** and **Apogee $\ge 35{,}000\text{ km}$** (achieving **Northern Dwell $\ge 65\%$** of the orbital period above $45^\circ\text{ N}$).

---

### Module 4: Launching into Orbit (2D Limb & Orthographic Globe)

#### Lesson 10 — Launching from the Equator
- **Learning Objectives:**
  - Understand why rockets pitch sideways after clearing the lower atmosphere rather than flying straight up.
  - Account for **gravity + drag losses** ($\sim 1.5\text{ km/s}$) and **Earth's rotation assist** ($+0.465\text{ km/s}$ eastward at the equator).
- **Main View (2D Equatorial Top-Down / Limb Zoom):**
  - Zoomed-in equatorial arc showing the launchpad rotating eastward at $0.465\text{ km/s}$, atmospheric blue gradient fading around $100\text{ km}$, and the rocket's curved ascent trajectory into a $400\text{ km}$ circular target ring.
  - Displays animated trajectory arc showing *Vertical-only* (falls right back down!) vs. *Gravity-turn Eastward* vs. *Westward* (fights Earth's spin!).
- **HUD Telemetry Pills:** `Altitude (km)` · `Horizontal Speed (km/s)` · `Earth Spin Boost (km/s)` · `Rocket Δv Spent / Cap (km/s)`
- **Concise Student Reading:**
  - Reaching space ($100\text{ km}$) is the easy part—staying there requires reaching $7.67\text{ km/s}$ *sideways*! Rockets climb briefly to escape thick air, then pitch sideways. Launching **eastward** from the equator gives you a free **$+0.465\text{ km/s}$ head start** from Earth's spin, while fighting gravity and air drag costs about $1.5\text{ km/s}$ extra.
  - Select your **Launch Direction** and **Ascent Pitch Profile** (Steep vs. Efficient Gravity Turn), then click **Launch Rocket** to reach a stable $400\text{ km}$ orbit within the $9.00\text{ km/s}$ rocket $\Delta v$ limit.
- **`Show Math` Content:**
  - Surface-to-LEO budget: $\Delta v_{\text{req}} = v_{\text{LEO}} + \Delta v_{\text{loss}} - v_{\text{spin}}$.
  - Eastward from Equator: $7.67 + 1.50 - 0.465 = 8.71\text{ km/s}$.
  - Westward from Equator: $7.67 + 1.50 + 0.465 = 9.64\text{ km/s}$ (exceeds rocket capacity!).
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `1× (Real-time)`, `60× (1s=1m)`
  - `Launch Direction` toggle: `East (90°)` | `Vertical (0° Up)` | `West (270°)`
  - `Pitch-Over Profile` slider: `0° (Straight Up)` to `100% (Smooth Gravity Turn into 400 km)`
  - `Launch Rocket` button
- **Challenge Pass Criteria:** Launch **Eastward** with a gravity turn (`Pitch-Over ≥ 75%`) to enter a stable circular LEO (**Perigee $\ge 350\text{ km}$**, **Apogee $\le 460\text{ km}$**, **Eccentricity $\le 0.03$**) while spending **$\le 9.00\text{ km/s}$ total $\Delta v$**.

---

#### Lesson 11 — Launching from Anywhere (Latitude & Azimuth)
- **Learning Objectives:**
  - Compute and visualize how **Launch Site Latitude ($\phi$)** and **Launch Azimuth ($\beta$)** determine orbital inclination ($i$).
  - Explain why a launch site can never launch *directly* into an orbit with inclination smaller than its latitude ($i_{\min} = |\phi|$).
- **Main View (2D Orthographic Globe + Synchronized Mercator Ground Track):**
  - Left 60% of canvas: Interactive 2D orthographic Earth globe with lat/lon grid, selectable launchpad pin, live compass rose showing the azimuth vector $\beta$, and projected 3D orbital ring.
  - Right 40% of canvas: Compact 2D Mercator world map plotting the resulting sinusoidal ground track and safe coastal launch corridors.
- **HUD Telemetry Pills:** `Site Latitude φ (°)` · `Azimuth β (°)` · `Resulting Inclination i (°)` · `Earth Spin Boost (km/s)`
- **Concise Student Reading:**
  - Most launchpads aren't on the equator. Because every orbit passes through Earth's center, a launch from latitude $\phi$ always reaches *at least* latitude $\phi$—you can never launch directly into an inclination smaller than your launchpad's latitude! Aiming due East ($\beta=90^\circ$) gives the lowest possible inclination ($i = \phi$) and the most spin boost; aiming Northeast or Southeast tilts the orbit steeper toward the poles.
  - Select **Kennedy Space Center ($28.5^\circ\text{ N}$)** and sweep the **Launch Azimuth** slider to see how $\beta$ steers inclination and shrinks Earth's rotation assist.
- **`Show Math` Content:**
  - Spherical launch law: $\cos(i) = \cos(\phi)\sin(\beta)$.
  - Due East ($\beta = 90^\circ$): $\cos(i) = \cos(\phi) \implies i = |\phi|$.
  - Earth spin assist at latitude $\phi$: $v_{\text{assist}} = 0.4651\cos(\phi)\sin(\beta)\text{ km/s}$.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `60× (1s=1m)`, `600× (1s=10m)`
  - `Launch Site` selector: `Kourou (5.2° N)` · `Kennedy (28.5° N)` · `Vandenberg (34.7° N)` · `Baikonur (45.6° N)` · `Kodiak (57.4° N)`
  - `Launch Azimuth (β)` slider: `0° (North) – 180° (South)` (default `90° East`)
  - `Launch into Orbit` button
- **Challenge Pass Criteria:** From **Kennedy Space Center ($28.5^\circ\text{ N}$)**, launch directly into an **ISS-like inclination of $51.6^\circ \pm 1.5^\circ$** with positive eastward spin assist ($\beta \approx 45^\circ\text{ NE}$ or $135^\circ\text{ SE}$, `v_assist ≥ 0.25 km/s`).

---

#### Lesson 12 — Launch Windows & Plane Changes
- **Learning Objectives:**
  - Explain why launching into an existing orbital plane (like a space station) requires waiting for a **launch window**.
  - Compare the negligible cost of waiting for Earth's rotation vs. the extreme $\Delta v$ cost of an in-orbit plane change.
- **Main View (2D Orthographic Globe — Inertial View):**
  - Earth rotates visibly beneath a **fixed translucent green Target Plane** ($i = 51.6^\circ$, representing the ISS orbital plane fixed in space).
  - Shows the angle mismatch (**Plane Error $\Delta\theta$**) between the launchpad's instantaneous trajectory and the green target plane, plus a glowing highlight when the launchpad crosses underneath the target plane (Window Open!).
- **HUD Telemetry Pills:** `Time Elapsed` · `Plane Alignment Error (°)` · `Plane-Change Δv Cost (km/s)` · `Window Status (Wait / OPEN)`
- **Concise Student Reading:**
  - Matching the *angle* of a target orbit isn't enough—your orbit must also line up in **3D orientation**! As Earth spins, your launchpad sweeps past the fixed target plane twice a day (ascending and descending **launch windows**). Launching early forces an expensive sideways rocket burn in orbit; waiting on the pad makes alignment free!
  - Use **Time Warp** (or **Scrub Earth Rotation**) to wait until Kennedy Space Center passes right under the green target plane, pick the matching Northeast or Southeast azimuth, and launch!
- **`Show Math` Content:**
  - In-orbit pure plane change cost in LEO ($v = 7.67\text{ km/s}$): $\Delta v_{\text{plane}} = 2v\sin(\Delta\theta / 2)$.
  - Even a $15^\circ$ plane error in LEO costs $2(7.67)\sin(7.5^\circ) = 2.00\text{ km/s}$—nearly enough to miss orbit entirely!
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`, `14400× (1s=4h)`
  - `Scrub Clock / Wait (hrs)` slider: `0.0 – 24.0 hrs` (lets students smoothly rotate Earth to inspect both daily windows)
  - `Launch Azimuth (β)` slider: `30° – 150°` (default `90°`)
  - `Launch Now` button (and optional `Execute Plane-Change Burn` button if launched off-window, illustrating the huge penalty!)
- **Challenge Pass Criteria:** Launch from Kennedy Space Center ($28.5^\circ\text{ N}$) into the $51.6^\circ$ target plane with **Final Plane Alignment Error $\le 2.0^\circ$** and **Plane-Change $\Delta v$ Spent $\le 0.25\text{ km/s}$**.

---

### Module 5: Mission Planning Capstone (Multi-View & Global)

#### Lesson 13 — Choosing an Orbit for a Mission
- **Learning Objectives:**
  - Evaluate how **altitude**, **eccentricity**, and **inclination** drive real-world mission metrics: camera resolution, communication latency, global coverage, revisit rate, and Van Allen radiation exposure.
  - Select an appropriate orbit family for a stated engineering goal.
- **Main View (Split 2D Side + Ground Track + Live Scorecard Bars):**
  - Left: 2D Earth cross-section showing orbit, **Van Allen radiation belt hazard rings** ($\sim 1{,}500$–$5{,}000\text{ km}$ and $13{,}000$–$25{,}000\text{ km}$ shaded red/orange), and live imaging/radio cone.
  - Right: Compact Mercator footprint map + 4 live Mission Scorecard gauges (*Resolution*, *Latency*, *Latitude Coverage*, *Daily Lighting Consistency*).
- **HUD Telemetry Pills:** `Orbit Summary` · `Resolution Score` · `Latency (ms)` · `Radiation Dose (Low / Mod / High)`
- **Concise Student Reading:**
  - Every satellite mission starts with trade-offs. Need crisp meter-scale street photos? Fly low in **LEO**—high resolution, tiny lag, and below the Van Allen radiation belts. Need constant daylight angles for comparing crop growth week-to-week? Tilt into a **Sun-Synchronous Orbit ($\sim 98^\circ$)**!
  - Tune **Altitude**, **Eccentricity**, and **Inclination** to satisfy the **Global Optical Earth-Mapping Mission** specs without frying your electronics in the Van Allen belts.
- **`Show Math` Content:**
  - Angular resolution ground pixel size scales linearly with altitude: $\text{GSD} \propto h$.
  - SSO condition at $h \in [500, 800]\text{ km}$: $i \approx 97.4^\circ\text{–}98.6^\circ$ for constant local solar time.
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`
  - `Orbit Altitude` slider: `300 – 36,000 km` (default `1,200 km`)
  - `Eccentricity` slider: `0.00 – 0.70` (default `0.00`)
  - `Inclination` slider: `0° – 110°` (default `28°`)
- **Challenge Pass Criteria:** Meet all specs for the **Global Optical Earth-Mapping Mission**:
  - **Altitude:** `500 – 800 km` (high resolution, low radiation)
  - **Eccentricity:** `≤ 0.02` (uniform image scale)
  - **Inclination:** `97.0° – 99.0°` (Sun-Synchronous global coverage & steady shadows)

---

#### Lesson 14 — Launch-to-Orbit $\Delta v$ Budgeting
- **Learning Objectives:**
  - Combine surface launch costs, Hohmann transfer burns, and inclination plane changes into one complete mission $\Delta v$ budget.
  - Discover why launching close to the equator—and performing plane changes at **apogee** rather than LEO—dramatically saves fuel.
- **Main View (Top-Down + Side-View Split with Live $\Delta v$ Stacked Bar):**
  - Visualizes the full multi-step sequence: Launchpad → Parking LEO ($200\text{ km}$) → Geostationary Transfer Orbit (GTO) → Circularized GEO ($35{,}786\text{ km}$, $0^\circ$ inclination).
  - Live stacked fuel meter showing: *Launch to LEO* + *GTO Burn ($\Delta v_1$)* + *Apogee Circularize + Plane Change ($\Delta v_2$)* vs. the **$13.25\text{ km/s}$ Total Rocket Cap**.
- **HUD Telemetry Pills:** `Launch Cost (km/s)` · `Transfer + Plane-Change Cost (km/s)` · `Total Δv / 13.25 Cap` · `Target Orbit Error`
- **Concise Student Reading:**
  - Getting a satellite to **Geostationary Orbit ($35{,}786\text{ km}, 0^\circ$)** takes three budget decisions: (1) picking a launch site near the equator to maximize Earth's spin boost and minimize inclination mismatch, (2) boosting into a transfer ellipse, and (3) removing any remaining tilt **at apogee**, where the satellite moves slowly ($1.6\text{ km/s}$) instead of in fast LEO ($7.8\text{ km/s}$)!
  - Choose your **Launch Site** and **Where to Fix Inclination**, then click **Run Mission Profile** to reach GEO under the $13.25\text{ km/s}$ rocket cap.
- **`Show Math` Content:**
  - From Kourou ($5.2^\circ\text{ N}$): Launch $\approx 8.83\text{ km/s}$ + GTO $\Delta v_1 = 2.46\text{ km/s}$ + Combined GEO apogee burn ($5.2^\circ$ plane change) $= 1.49\text{ km/s} \implies \mathbf{12.78\text{ km/s}}$.
  - From Kodiak ($57.4^\circ\text{ N}$): Even with apogee plane change, total $\approx \mathbf{14.09\text{ km/s}}$ (exceeds rocket cap!).
  - Fixing $28.5^\circ$ in LEO costs $+3.83\text{ km/s}$ vs. only $+0.37\text{ km/s}$ extra when combined at GEO apogee!
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`, `14400× (1s=4h)`
  - `Launch Site` selector: `Kourou (5.2° N)` · `Kennedy (28.5° N)` · `Kodiak (57.4° N)`
  - `Plane Change Strategy` toggle: `In Parking LEO (200 km)` | `Combined at GEO Apogee (35,786 km)`
  - `Run Mission Profile` button
- **Challenge Pass Criteria:** Reach final circular equatorial GEO (**Altitude $= 35{,}786 \pm 500\text{ km}$**, **Eccentricity $\le 0.02$**, **Inclination $\le 2.0^\circ$**) with **Total Mission $\Delta v \le 13.25\text{ km/s}$** (achievable via *Kourou + Apogee* at $12.78\text{ km/s}$, or tightly via *Kennedy + Combined Apogee* at $13.18\text{ km/s}$).

---

#### Lesson 15 — Capstone Mission Designer
- **Learning Objectives:**
  - Synthesize the full course—choosing an orbit for a real-world mission, selecting an appropriate launch site and launch window/azimuth, and executing transfer burns within fuel limits.
  - Validate mission performance (coverage, revisit/dwell, latency, and orbital stability).
- **Main View (Full Multi-View Dashboard: 2D Orthographic Globe + Mercator Ground Track + Mission Scorecard):**
  - Displays selected mission brief badge, live satellite on globe + ground track, coverage footprint, and real-time pass/fail checklist indicators (*Orbit Type*, *Coverage/Dwell*, *Inclination*, *$\Delta v$ Budget*).
- **HUD Telemetry Pills:** `Active Brief` · `Perigee × Apogee (km)` · `Inclination (°)` · `Total Δv Used / Cap` · `Mission Score`
- **Concise Student Reading:**
  - You're now the lead mission designer! Pick one of the four real-world mission briefs below, choose a launch site and azimuth that can reach the required inclination, align your launch window, launch to parking orbit, and execute your transfer burn(s) without running out of fuel.
  - Complete any **one mission brief** to finish the course (and earn extra badges by solving all four!).
- **`Show Math` Content:**
  - Full quick-reference sheet consolidating all course formulas ($v_c$, vis-viva, Kepler's 3rd Law, Hohmann $\Delta v_1/\Delta v_2$, $\cos i = \cos\phi\sin\beta$, and $\Delta v_{\text{inc}}$).
- **Bottom Controls:**
  - Playback: `Play/Pause`, `Reset`, Warp: `600× (1s=10m)`, `3600× (1s=1h)`, `14400× (1s=4h)`
  - `Mission Brief` selector (4 scenarios):
    1. **Hurricane & Weather Watch (GEO)** — Continuous stare over the Atlantic equator
    2. **Rapid Disaster Mapping (SSO)** — High-res global optical imaging at constant sun angle
    3. **Arctic Polar Broadband (Molniya HEO)** — Long-duration northern communications
    4. **Global Navigation Mesh (MEO)** — 12-hour global positioning satellite
  - `Launch Site & Azimuth (β: 0°–360°)` controls + `Launch Window Scrub`
  - `Planned Transfer Δv` slider + `Warp to Apsis` / `Launch & Execute` buttons

#### Lesson 15 Capstone Mission Verification Matrix

| Mission Brief | Target Altitude / Apses | Target Eccentricity | Target Inclination | Max Total $\Delta v$ Cap | Optimal Launch Site Hint |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Hurricane Watch (GEO)** | $35{,}786 \pm 600\text{ km}$ circular | $e \le 0.03$ | $i \le 2.0^\circ$ | $13.25\text{ km/s}$ | Kourou ($5.2^\circ\text{ N}$), East ($90^\circ$), Apogee plane change |
| **2. Disaster Mapping (SSO)** | $550 \pm 100\text{ km}$ circular | $e \le 0.02$ | $97.6^\circ \pm 1.2^\circ$ | $9.50\text{ km/s}$ | Vandenberg ($34.7^\circ\text{ N}$), South-Southwest ($\beta \approx 189.3^\circ$) |
| **3. Arctic Broadband (Molniya)** | $h_p \ge 500\text{ km}$, $h_a \ge 35{,}000\text{ km}$ | $e \ge 0.70$ | $63.4^\circ \pm 2.5^\circ$ | $12.20\text{ km/s}$ | Baikonur ($45.6^\circ\text{ N}$) or Kodiak ($57.4^\circ\text{ N}$), NE/SE azimuth |
| **4. Navigation Mesh (MEO)** | $20{,}200 \pm 500\text{ km}$ circular | $e \le 0.03$ | $55.0^\circ \pm 2.5^\circ$ | $12.80\text{ km/s}$ | Kennedy ($28.5^\circ\text{ N}$), $\beta \approx 40.7^\circ$ (or $139.3^\circ$) |

- **Challenge Pass Criteria:** Satisfy all 4 columns (Altitude/Apses, Eccentricity, Inclination, Total $\Delta v \le$ Cap) for at least **1 Mission Brief** and hold stable orbit for 3 simulation seconds. Completing a brief records its badge in `capstoneCompletedBriefs` and unlocks `Complete >` for Lesson 15.

---

## 5. Pure 2D Rendering Implementation Notes (MVP Guide)

To keep the app zero-dependency and rock-solid on GitHub Pages / Cloudflare Pages without Three.js:

1. **Modules 1–2 (2D Keplerian Solver):**
   - Integrate via closed-form Keplerian orbital elements $(a, e, \omega, M_0)$ or clean Velocity-Verlet / Symplectic Euler for Newton's cannonball (L1) so bound orbits never artificially drift over long time warps.
   - Ghost Orbit preview computes instantaneous $(r, v + \Delta v)$ analytically at the planned burn point to draw the exact predicted conic section before the user fires.
2. **Module 3 (Side View & Scale Comparisons):**
   - Side view renders Earth's sphere as a circle of radius $R_\oplus$ with curved latitude parallels; an inclined orbit of angle $i$ projects onto the side cross-section as a clean straight line (edge-on) or shallow ellipse depending on a fixed $15^\circ$ viewing tilt for depth legibility.
3. **Modules 4–5 (2D Orthographic Globe + Mercator Ground Track):**
   - Represent any point on Earth or orbit in 3D Cartesian coordinates $(x, y, z)$, apply a fixed camera pitch/yaw rotation matrix, and project orthogonally to Canvas $(u, v) = (x', y')$.
   - Occlusion rule: points behind the globe ($z' < 0$ and $\sqrt{x'^2 + y'^2} < R_\oplus$) are hidden or drawn with faint dashed styling; points in front ($z' \ge 0$ or outside Earth's disk) render solid.
   - Ground track converts ECI satellite position $(x_{\text{eci}}, y_{\text{eci}}, z_{\text{eci}})$ to Earth-fixed latitude/longitude at time $t$ via $\lambda(t) = \text{atan2}(y_{\text{eci}}, x_{\text{eci}}) - \omega_\oplus t$, wrapping cleanly across the $\pm 180^\circ$ antimeridian.
