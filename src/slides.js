// Intro carousel slide decks (3-5 slides per lesson) for OrbitLab Edu

export const LESSON_SLIDES = {
  1: [
    {
      title: 'Gravity Doesn’t Turn Off in Space',
      body: 'Astronauts float on the Space Station not because gravity is zero, but because they are in continuous freefall! At Earth’s surface, gravity pulls at g₀ = 9.81 m/s². At 2,000 km up, gravity is still 5.68 m/s² (58% as strong).',
      callout: 'μ = G · M_Earth = 398,600.44 km³/s² → g(r) = μ / r²',
    },
    {
      title: 'Newton’s Cannonball Thought Experiment',
      body: 'Imagine firing a probe horizontally from a 2,000 km tower. Slowly? It crashes into Earth. Fast enough (6.90 km/s)? As gravity bends its path downward, Earth’s round surface curves away beneath it at the exact same rate!',
      callout: 'Circular Balance Speed: v_c = √(μ / r) = 6.90 km/s',
    },
    {
      title: 'Too Fast Means Escape',
      body: 'Every bound orbit sits between crashing (< 6.41 km/s from the tower) and escaping forever. Above 9.75 km/s, Earth’s gravity weakens faster than it can bend the probe back, sending it onto a hyperbolic escape path.',
      callout: 'Escape Speed: v_esc = √2 · v_c = 9.75 km/s',
    },
    {
      title: 'Your Challenge',
      body: 'Adjust the Launch Speed slider and click Fire Probe to compare suborbital impacts, elliptical/circular orbits, and escape. Complete one full bound orbit around Earth to unlock Complete >.',
      callout: 'Yellow arrow = velocity · Red arrow = inward gravity pull',
    },
  ],
  2: [
    {
      title: 'Bigger Orbits Fly Slower',
      body: 'Because gravity weakens with distance (1/r²), a satellite close to Earth needs huge sideways speed (~7.67 km/s at 400 km) to avoid falling inward. Move farther out and weaker gravity needs much less speed.',
      callout: 'v_c = √(μ / r) = √(2μ / D)',
    },
    {
      title: 'Why Lap Time Skyrockets',
      body: 'Raising your altitude stretches the orbital period twice: the circular circumference (2πr) gets longer AND the satellite flies slower along that longer path!',
      callout: 'Kepler’s Third Law: T = 2π √(r³ / μ) → T² ∝ r³',
    },
    {
      title: 'The 4× Radius Rule',
      body: 'If you move 4× farther from Earth’s center, speed drops to ½ and circumference grows 4×—making the orbital period 8× longer!',
      callout: 'Watch the dashed 400 km LEO Pace Satellite lap higher orbits.',
    },
    {
      title: 'Your Challenge',
      body: 'Slide Orbit Altitude outward until the Orbital Period equals 12.0 ± 0.25 hours (around 20,200 km—the GPS orbit!) and watch at least half an orbit.',
      callout: 'Tip: Use 3600× (1 sec = 1 hr) Time Warp to watch the lap sweep.',
    },
  ],
  3: [
    {
      title: 'Low Earth Orbit (LEO: 160–2,000 km)',
      body: 'LEO sits close to Earth—giving telescopes crisp resolution and tiny radio delay (~3 ms), ideal for Earth observation and crewed stations. Its footprint cone is narrow, so satellites zip overhead in ~90 minutes.',
      callout: 'LEO: Fast (~7.7 km/s), close detail, small viewing cone',
    },
    {
      title: 'Medium Earth Orbit (MEO: ~20,200 km)',
      body: 'Higher altitude widens the communications cone so a handful of satellites cover the globe. GPS satellites orbit at 20,200 km with a 12-hour period, passing over every continent twice a day.',
      callout: 'MEO: Wide regional footprint, 12-hour navigation rhythm',
    },
    {
      title: 'Geostationary Orbit (GEO: 35,786 km)',
      body: 'At 35,786 km above Earth’s equator (r = 42,164 km), orbital period equals exactly one sidereal day (23h 56m 4s). Moving east at the same angular rate as Earth’s spin, the satellite hovers motionless above one spot!',
      callout: 'GEO: 35,786 km, 23h 56m period, constant regional coverage',
    },
    {
      title: 'Your Challenge: Park Over the Station',
      body: 'Starting offset from the red Ground Station Pin, test LEO and MEO presets or slide Altitude. Because lower orbits run faster than Earth’s spin and higher orbits lag behind, time your jump into 35,786 km GEO so you lock inside the green ±45° corridor right above the red Pin!',
      callout: 'Too far behind? Drop below 35,786 km to catch up, then jump to GEO!',
    },
  ],
  4: [
    {
      title: 'Earth Sits at One Focus',
      body: 'Orbits are rarely perfect circles—most are ellipses with Earth sitting off-center at one focus. The closest point is Perigee (P), and the farthest point is Apogee (A). Starting at circular 345 km LEO (7.70 km/s), every boost at P stretches only Apogee!',
      callout: 'Semi-major axis: a = (r_p + r_a) / 2',
    },
    {
      title: 'Measuring Stretch: Eccentricity (e)',
      body: 'Eccentricity measures how stretched an ellipse is: e = 0 is a perfect circle, while 0 < e < 1 is a bound ellipse. Raising speed at perigee flings the opposite apogee higher without moving perigee.',
      callout: 'e = (r_a − r_p) / (r_a + r_p)',
    },
    {
      title: 'Speed Changes Around the Loop',
      body: 'Gravity accelerates the satellite as it dives toward perigee and slows it down as it climbs toward apogee. Angular momentum is conserved: twice as far at apogee means half the speed!',
      callout: 'r_p · v_p = r_a · v_a (Kepler’s 2nd Law: equal areas in equal time)',
    },
    {
      title: 'Your Challenge',
      body: 'Increase Perigee Speed from circular 7.70 km/s (at 345 km perigee) up toward ~9.17 km/s to stretch Apogee out to 10,000 ± 400 km with eccentricity e ≥ 0.40.',
      callout: 'Toggle Equal-Area Sweeps to see Kepler’s 2nd Law in action!',
    },
  ],
  5: [
    {
      title: 'Burns Change the Opposite Side',
      body: 'In space, firing your thruster forward (prograde) doesn’t lift you straight up right away—it adds energy that flings the OPPOSITE side of your orbit higher, while keeping your current burn point anchored on the new orbit.',
      callout: 'Prograde (+Δv) raises opposite apsis · Retrograde (−Δv) lowers it',
    },
    {
      title: 'Using the Ghost Orbit Preview',
      body: 'Before spending fuel, orbital engineers preview burns. Moving the Planned Δv slider draws a dashed amber Ghost Orbit showing the exact ellipse you will enter if you click Fire Burn right now.',
      callout: 'Cyan = current orbit · Dashed amber = post-burn ghost preview',
    },
    {
      title: 'Your Challenge: Circularize High',
      body: 'You start in a 400 × 8,000 km ellipse. Click Warp to Next Apsis to jump to Apogee (8,000 km), dial Planned Δv forward (+prograde) until the dashed amber ring matches the green 8,000 km circle, and click Fire Burn!',
      callout: 'Burn at Apogee to raise Perigee up to match Apogee.',
    },
  ],
  6: [
    {
      title: 'Why Orbit Transfers Take Two Burns',
      body: 'Because every single burn returns through the exact point where you fired, jumping from circular 400 km LEO to circular 35,786 km GEO requires TWO burns—known as a Hohmann Transfer.',
      callout: 'Step 1 (at LEO): Burn prograde to stretch apogee up to 35,786 km.',
    },
    {
      title: 'The Second Burn at Apogee',
      body: 'After coasting half an orbit up to GEO apogee (35,786 km), your satellite is moving too slowly to stay up there—it would fall back to 400 km! Firing a second prograde burn at apogee lifts perigee to 35,786 km.',
      callout: 'Step 2 (at Apogee): Circularize onto the dashed green GEO ring.',
    },
    {
      title: 'Managing a Δv Fuel Budget',
      body: 'In astrodynamics, fuel is measured in Δv (total speed change your rocket can provide). An efficient Hohmann transfer from 400 km LEO to GEO takes 3.86 km/s—leaving only a small margin in your 4.15 km/s budget.',
      callout: 'Overshooting and correcting wastes precious Δv!',
    },
    {
      title: 'Your Challenge',
      body: 'Use Planned Δv, Warp to Next Apsis, and Fire Burn to reach circular GEO (35,786 ± 600 km, e ≤ 0.03) within 4.15 km/s. Once circularized in GEO, watch it lock stationary above spinning Earth!',
      callout: 'Minimum Hohmann cost: Δv₁ ≈ +2.40 km/s, Δv₂ ≈ +1.46 km/s',
    },
  ],
  7: [
    {
      title: 'Stepping Out of the Equatorial Plane',
      body: 'Until now, we looked straight down from above the North Pole. Viewing Earth from the side reveals Inclination (i)—the tilt angle between an orbital plane and Earth’s equator.',
      callout: 'i = 0° (Equatorial) · 0°–90° (Prograde) · 90° (Polar) · >90° (Retrograde)',
    },
    {
      title: 'How Inclination Sets Ground Coverage',
      body: 'An orbit tilted at angle i passes over latitudes between +i North and −i South as Earth spins underneath. An equatorial satellite (i = 0°) never flies over New York, London, or Tokyo!',
      callout: 'Max latitude covered: φ_max = min(i, 180° − i)',
    },
    {
      title: 'Combining Tilt and Altitude',
      body: 'Navigation constellations like GPS and Galileo fly around 20,200 km altitude with ~55° inclination so signals blanket populated mid-latitudes and polar approaches alike.',
      callout: 'Module 3 uses 2 coupled sliders per lesson!',
    },
    {
      title: 'Your Challenge',
      body: 'Starting from i = 0°, adjust both Inclination (to 55° ± 2°) and Altitude (to 20,200 ± 500 km), and observe the satellite sweep up to ±55° latitude.',
      callout: 'Note: Earth stays comfortably sized even at MEO altitude.',
    },
  ],
  8: [
    {
      title: 'Why Mapping Satellites Need Consistent Sunlight',
      body: 'Imagine photographing forests or cities week-to-week to measure change. If shadows point north one month and vanish at noon the next, comparisons break. Sun-Synchronous Orbits (SSO) cross the equator at the exact same local sun time every day!',
      callout: 'Goal: Keep the orbital plane’s angle to the Sun constant all year.',
    },
    {
      title: 'Why 0.99° Per Day? (360° / 365 Days)',
      body: 'Earth circles the Sun by 360° every 365.25 days—about 0.986° (≈ 0.99°) per day. A fixed orbit in space doesn’t rotate with Earth around the Sun, so after 3 months its lighting shifts by 90°, and after 6 months day passes become midnight!',
      callout: 'Required orbital twist rate: 360° / 365.25 days = +0.986°/day',
    },
    {
      title: 'How Earth’s Bulge Twists a Tilted Orbit',
      body: 'Earth isn’t a perfect sphere—spinning makes its equator bulge outward (known as the J₂ effect). Gravity from that equatorial bulge pulls gently on a tilted orbit, making the orbital plane precess (twist) sideways like a wobbling spinning top.',
      callout: 'At i = 90° (Polar), the pull is symmetric → 0.00°/day drift!',
    },
    {
      title: 'Why ~97°–98° Retrograde Solves It',
      body: 'Prograde orbits (< 90°) twist westward—the WRONG direction! Going slightly past polar into a retrograde orbit (~97°–98° in LEO) reverses the torque so Earth’s bulge twists the plane eastward at +0.986°/day, keeping pace with the Sun.',
      callout: 'Challenge: Tune Altitude (600–800 km) & Inclination (~98°) to hit +0.99°/day!',
    },
  ],
  9: [
    {
      title: 'Why GEO Fails Near the Poles',
      body: 'Geostationary satellites sit directly over the equator (0°). From high northern regions like Alaska, Canada, or Scandinavia, GEO sits barely above the southern horizon—blocked by mountains and buildings.',
      callout: 'Northern coverage needs high inclination AND long overhead linger time.',
    },
    {
      title: 'The Molniya Solution (Kepler’s 2nd Law)',
      body: 'Instead of a circle, a Molniya orbit stretches into a steep ellipse (e ≈ 0.72) with a low 600 km southern perigee and a massive ~39,800 km apogee over the North. Because satellites move slowly near apogee, it lingers overhead for 8+ hours!',
      callout: 'Dwell > 65% of the entire orbit high over northern latitudes (> 45° N)',
    },
    {
      title: 'Why 63.4° Is Magic',
      body: 'Normally, Earth’s equatorial bulge makes an ellipse’s apogee slowly rotate from North to South. At the exact critical inclination of 63.4°, that apogee rotation drops to zero—keeping apogee parked over the North permanently!',
      callout: 'Critical inclination: 5·sin²(i) − 4 = 0 → i = 63.4°',
    },
    {
      title: 'Your Challenge',
      body: 'Compare this tilted orbital plane to Lesson 7—now stretched by Eccentricity! Tune Inclination to 63.4° ± 2.5° and Eccentricity ≥ 0.70 to achieve ≥ 65% northern dwell.',
      callout: 'Fixed 600 km perigee · Watch apogee stretch above the North Pole!',
    },
  ],
  10: [
    {
      title: 'Altitude Is Easy—Speed Is Hard',
      body: 'Reaching 100 km space straight up takes very little energy, but you’ll fall right back down! Staying in a 400 km circular orbit requires 7.67 km/s sideways speed—more than 22× the speed of sound.',
      callout: 'Total rocket capability (Δv cap): 9.00 km/s',
    },
    {
      title: 'Ride Earth’s Spin Momentum',
      body: 'Earth rotates counter-clockwise (Eastward) at 0.465 km/s at the equator. Launching East adds +0.465 km/s for free; launching West wastes fuel just canceling Earth’s spin (−0.465 km/s), pushing required Δv past your 9.00 km/s limit!',
      callout: 'Notice the spinning Earth carrying your launchpad counter-clockwise!',
    },
    {
      title: 'Launch Direction vs. Sideways Tilt (Gravity Turn)',
      body: 'Launch Direction picks East (with spin) or West (against spin). Sideways Tilt (Gravity Turn) controls how far the rocket leans sideways from vertical—shown live by the pad arrow! Wait until Turn Start Altitude clears thick lower air (45–130 km) before tilting.',
      callout: 'Too low (< 45 km) = heavy air drag · Too high (> 130 km) = gravity waste',
    },
    {
      title: 'Your Challenge',
      body: 'Switch Launch Direction from West to East, adjust Sideways Tilt (≥ 75%) and Turn Start Altitude (45–130 km), and click Launch Rocket to enter the 400 ± 50 km target orbit!',
      callout: 'Watch the arrow angle on the spinning pad update with Sideways Tilt.',
    },
  ],
  11: [
    {
      title: 'Why Launch Latitude Sets Minimum Inclination',
      body: 'Every orbit is a GREAT CIRCLE slicing straight through Earth’s center. If a great circle passes over your launchpad at latitude φ (say, 28.5° N), geometry forces it to swing at least as far north as 28.5° N—so you can NEVER launch directly into i < |φ|!',
      callout: 'Great-circle launch law: cos(i) = cos(φ) · sin(β) → i_min = |φ|',
    },
    {
      title: 'Steering with Launch Azimuth (β)',
      body: 'Aiming due East (β = 90°) gives the lowest possible inclination (i = φ) and maximum Earth spin boost (0.465·cos φ). Aiming Northeast (β < 90°) or Southeast (β > 90°) tilts your orbit steeper toward the poles and shrinks spin assist.',
      callout: 'Check how aiming away from 90° tilts the 3D orbital ring on the globe!',
    },
    {
      title: 'Planning Δv: Turn Slow at Apogee, Not Fast in LEO',
      body: 'Changing orbital inclination costs Δv = 2·v·sin(Δi/2)—proportional to your current speed v! Turning 28.5° in fast 200 km LEO (7.78 km/s) burns ~3.83 km/s. Waiting until slow GEO apogee (1.60 km/s) cuts that penalty down under ~0.4 km/s!',
      callout: 'Stacked Δv bar shows Launch + LEO Plane + GTO + Apogee burns.',
    },
    {
      title: 'Your Challenge',
      body: 'Starting from Kodiak (57.4° N, Azimuth 35°, 0% Apogee), choose a lower-latitude Launch Site, steer Azimuth toward Due East (90°), and shift Plane-Change Share to Apogee to reach equatorial GEO under 13.25 km/s!',
      callout: 'Notice why high-latitude Kodiak can’t reach equatorial GEO under budget.',
    },
  ],
  12: [
    {
      title: 'The Spinning Basketball & Fixed Hoop',
      body: 'Imagine the Space Station’s 51.6° orbital plane as a fixed green hoop floating around a spinning basketball. Because the hoop stays fixed relative to distant stars, Earth’s spin carries your launchpad directly under the hoop only twice every 24 hours!',
      callout: 'Those two crossings are your daily Ascending & Descending Launch Windows.',
    },
    {
      title: 'Why Sites North of 51.6° Miss Completely',
      body: 'Remember Lesson 11’s great-circle rule: a launchpad at latitude φ traces a ring that never dips closer to the equator than φ. Kodiak (57.4° N) stays north of the 51.6° green hoop all day—so it can NEVER catch a direct launch window!',
      callout: 'First pick a launch site with latitude ≤ 51.6° (like Kennedy 28.5° N).',
    },
    {
      title: 'Matching Azimuth & Altitude on Cue',
      body: 'Wait/Scrub the clock until your launchpad sits right under the green plane (Window OPEN), match Launch Azimuth β (Northeast if crossing heading north, Southeast if crossing heading south), and set Insertion Altitude to 400 ± 50 km.',
      callout: 'Launching off-window forces a massive in-orbit plane-change penalty!',
    },
    {
      title: 'Your Challenge',
      body: 'Switch off Kodiak, scrub the clock until Plane Error ≤ 2.0°, set Azimuth & Insertion Altitude (400 ± 50 km), and click Launch Now!',
      callout: 'Watch Earth spin beneath the fixed green 51.6° plane.',
    },
  ],
  13: [
    {
      title: 'Mission 1: Rapid Disaster Mapping (SSO)',
      body: 'Welcome to Module 5! First up is a single-launch mission needing zero post-launch burns. Emergency responders need crisp optical maps at the same local sun angle every day—requiring a circular 550 km Sun-Synchronous Orbit (i ≈ 97.6°).',
      callout: 'Target: 550 ± 100 km circular (e ≤ 0.02), i = 97.6° ± 1.2°, Δv ≤ 9.50 km/s',
    },
    {
      title: 'Aim Slightly West of South (Retrograde)',
      body: 'Because i = 97.6° > 90°, cos(i) = cos(φ)·sin(β) requires sin(β) < 0. From Vandenberg (34.7° N), launching South-Southwest (β ≈ 189.3°) flies south over the Pacific right into the 97.6° plane!',
      callout: 'Set Parking Alt directly to 550 km for zero-burn direct insertion.',
    },
    {
      title: 'Verify Your Ground Track',
      body: 'Click Launch Rocket and confirm your satellite sweeps near-polar behind its trailing blue ground track while keeping all 4 checklist items green.',
      callout: 'Notice the ground track trails behind the satellite as Earth spins!',
    },
  ],
  14: [
    {
      title: 'Mission 2: Global Navigation Mesh (MEO)',
      body: 'Next difficulty step: launching to LEO and climbing via a two-burn Hohmann transfer! GPS-class satellites fly in 12-hour circular Medium Earth Orbits (20,200 km) tilted at 55°.',
      callout: 'Target: 20,200 ± 500 km circular (e ≤ 0.03), i = 55.0° ± 2.5°, Δv ≤ 12.80 km/s',
    },
    {
      title: 'Hit 55° Straight From Kennedy',
      body: 'Pick Kennedy (28.5° N) and aim Azimuth β ≈ 40.7° NE (or 139.3° SE) to nail i = 55.0° directly into a 200 km parking orbit—saving expensive in-orbit plane changes.',
      callout: 'cos(55°) = cos(28.5°) · sin(40.7°)',
    },
    {
      title: 'Climb in Two Prograde Burns',
      body: 'Fire Burn 1 (~+1.92 km/s) to push apogee out to 20,200 km, click Warp to Apsis, and fire Burn 2 (~+1.47 km/s) to circularize cleanly under 12.80 km/s.',
      callout: 'Watch the 3D Earth shrink dynamically to frame the wide MEO orbit!',
    },
  ],
  15: [
    {
      title: 'Mission 3: Space Station Crew Rendezvous (LEO)',
      body: 'Now timing enters the picture! A crew capsule must launch directly into the green Space Station’s circular 400 km, 51.6° plane—requiring exact azimuth AND catching the daily launch window.',
      callout: 'Target: 400 ± 50 km circular (e ≤ 0.02), i = 51.6° ± 1.5°, Plane Error ≤ 2.5°, Δv ≤ 9.50 km/s',
    },
    {
      title: 'Catch the Launch Window',
      body: 'Choose a site with latitude ≤ 51.6° (like Kennedy 28.5° N). Scrub the clock (or let Time Warp run) until your launchpad crosses right under the green ISS hoop (Window OPEN) and match β (≈ 45° NE or 135° SE).',
      callout: 'Follow the pulsing green ISS indicator on the globe and map!',
    },
    {
      title: 'Launch Into the Station Ring',
      body: 'Set Parking Alt = 400 km and click Launch Rocket while Window is OPEN! If your timing is slightly off, small Δi burns are possible if fuel allows—or Re-launch cleanly on the window.',
      callout: 'Mastering timing here prepares you for timed GEO & Molniya transfers!',
    },
  ],
  16: [
    {
      title: 'Mission 4: Hurricane Watch Over Gulf of Mexico (GEO)',
      body: 'To monitor Atlantic and Gulf hurricanes 24/7, our imager must hover stationary in circular Geostationary Orbit (35,786 km, i ≤ 2°) specifically over the highlighted Gulf of Mexico box (75°–105° W)!',
      callout: 'Target: 35,786 ± 600 km, e ≤ 0.03, i ≤ 2.0°, Lon 75°–105° W, Δv ≤ 13.25 km/s',
    },
    {
      title: 'Launch East & Preview Your GTO Crosshair',
      body: 'Launch due East (β = 90°) from Kourou (5.2° N) into 200 km LEO. Dial Planned Δv ≈ +2.46 km/s: the World Map draws a live A* crosshair showing where apogee will land after the ~5.25-hour transfer climb (accounting for Earth’s rotation!).',
      callout: 'Wait at 60×/600× warp until A* turns green inside the Gulf box, then Fire Burn!',
    },
    {
      title: 'Combined Circularize + Plane Change at Apogee',
      body: 'Click Warp to Apsis to ride smoothly up to GEO apogee (35,786 km), then combine +1.48 km/s AND Plane Δi = −5.2° in one burn! Your satellite will lock motionless over the Gulf of Mexico.',
      callout: 'One combined burn at slow GEO apogee saves huge Δv!',
    },
  ],
  17: [
    {
      title: 'Mission 5: Arctic Broadband Relay (Molniya HEO)',
      body: 'Your capstone combines every orbital skill! Historically built to serve both the Soviet Union/Russia and northern latitudes as Earth spins 180° every 12 hours, a Molniya orbit oscillates its high Northern apogees between Russia and the US/North America!',
      callout: 'Target: hp ≥ 500 km, ha ≥ 35,000 km, e ≥ 0.70, i = 63.4° ± 2.5°, Northern Apogees over Russia & US',
    },
    {
      title: 'Why Burning in the South Sends Apogee North',
      body: 'Launch from Baikonur (45.6° N, β ≈ 39.8°) or Kodiak (57.4° N, β ≈ 56.2°) into 550 km LEO at i ≈ 63.4°. Preview +2.43 km/s: notice the A₁/A₂ crosshairs sit in Antarctica when you fly over the North Pole—you MUST fire over the Southern Hemisphere!',
      callout: 'Wait until your rocket reaches the Southern Ocean so A₁ & A₂ jump north!',
    },
    {
      title: 'Lock Onto Both US & Russia',
      body: 'While flying south, watch A₁ and A₂ slide across the northern map until BOTH turn green inside the US and Russia boxes, then Fire Burn! Watch Earth shrink on the 3D globe as your giant Molniya ellipse stretches skyward.',
      callout: 'Complete Mission 5 to graduate from OrbitLab Edu!',
    },
  ],
};
