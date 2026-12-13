import { MISSION_BRIEFS, R_EARTH, T_SIDEREAL } from './constants.js';
import {
  computeEquatorialLaunchOutcome,
  formatLatDeg,
  isGeoGulfAligned,
  isMolniyaUsRussiaAligned,
  j2NodalDriftDegPerDay,
  molniyaNorthernDwellPct,
  orbitFromState2D,
  orbitalPeriod,
  planeAngleDiffDeg,
  predictApogeeSubpoints,
  signedAngleDiffDeg,
  subsatelliteLatLon,
} from './physics.js';

export function evaluateMissionChecks(brief, sim) {
  const m = sim.mission;
  if (!m.launched) return null;
  const orbit = orbitFromState2D(m.sat.pos, m.sat.vel);
  const earthRotDeg = (sim.earthAngle * 180) / Math.PI;

  const hpOk =
    brief.mode === 'elliptical'
      ? orbit.hp >= brief.targetHpMin
      : orbit.hp >= brief.targetAltMin && orbit.hp <= brief.targetAltMax;
  const haOk =
    brief.mode === 'elliptical'
      ? Number.isFinite(orbit.ha) && orbit.ha >= brief.targetHaMin
      : Number.isFinite(orbit.ha) && orbit.ha >= brief.targetAltMin && orbit.ha <= brief.targetAltMax;
  const eccOk =
    brief.mode === 'elliptical' ? orbit.e >= brief.minEcc && orbit.e < 1.0 : orbit.e <= brief.maxEcc;
  const incOk = m.incDeg >= brief.targetIncMin && m.incDeg <= brief.targetIncMax;
  const dvOk = m.totalDv <= brief.maxTotalDv;

  const windowErr = brief.requiresWindow
    ? planeAngleDiffDeg(m.incDeg, m.raanDeg, 51.6, brief.targetRaanDeg)
    : 0;
  const winOk = !brief.requiresWindow || windowErr <= brief.maxPlaneErrorDeg;

  let locOk = true;
  let locLabel = '';
  if (brief.targetLonMin !== undefined) {
    const sub = subsatelliteLatLon(m.sat.pos, m.incDeg, m.raanDeg, earthRotDeg);
    locOk = isGeoGulfAligned(sub.lonDeg);
    locLabel = `Gulf (${sub.lonDeg.toFixed(0)}°)`;
  } else if (brief.russiaLonRange) {
    const pred = predictApogeeSubpoints(m.sat.pos, m.sat.vel, m.incDeg, m.raanDeg, earthRotDeg);
    locOk = Boolean(pred && isMolniyaUsRussiaAligned(pred));
    locLabel = pred ? `US/RU (${formatLatDeg(pred.apogeeLatDeg, 0)})` : 'US/RU';
  }

  return {
    orbit,
    hpOk,
    haOk,
    eccOk,
    incOk,
    dvOk,
    winOk,
    windowErr,
    locOk,
    locLabel,
    allMet: hpOk && haOk && eccOk && incOk && dvOk && winOk && locOk,
  };
}

/**
 * Evaluate simulation pass criteria for a given lesson (1..17).
 * Returns { passed: boolean, statusText: string, detailText: string }
 */
export function evaluateChallenge(lessonId, sim) {
  const p = sim.params;

  switch (lessonId) {
    case 1: {
      const c = sim.cannon;
      if (!c.launched) {
        return {
          passed: false,
          statusText: 'Goal: Complete 1 full bound orbit',
          detailText: 'Set Launch Speed and click Fire Probe.',
        };
      }
      if (c.impacted) {
        return {
          passed: false,
          statusText: 'Probe impacted Earth — increase Launch Speed',
          detailText: 'Speed < 6.41 km/s at 2,000 km drops into Earth.',
        };
      }
      if (c.escaped) {
        return {
          passed: false,
          statusText: 'Probe escaped Earth — lower Launch Speed',
          detailText: 'Speed ≥ 9.75 km/s escapes Earth’s gravity.',
        };
      }
      const orbit = orbitFromState2D(c.pos, c.vel);
      const revProgress = Math.min(100, Math.round((c.sweptAngle / (2 * Math.PI)) * 100));
      const safe = orbit.hp >= 150 && orbit.e < 1.0 && c.launchSpeedUsed >= 6.45 && c.launchSpeedUsed <= 9.6;
      const passed = safe && c.completedOrbit;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Full bound orbit achieved!'
          : `Orbiting (${revProgress}% of 1st lap) — hold until 100%`,
        detailText: `Perigee ${Math.round(orbit.hp)} km · Eccentricity ${orbit.e.toFixed(2)}`,
      };
    }

    case 2: {
      const r = R_EARTH + p.altitude;
      const T = orbitalPeriod(r);
      const hours = T / 3600;
      const inBand = Math.abs(hours - 12.0) <= 0.25;
      const sweptHalf = sim.angleSwept >= Math.PI;
      const passed = inBand && sweptHalf;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ 12.0-hour MEO orbit matched!'
          : inBand
            ? `Period ${hours.toFixed(2)} h matched — observe half an orbit (${Math.min(100, Math.round((sim.angleSwept / Math.PI) * 100))}%)`
            : `Goal: Match Orbital Period 12.00 ± 0.25 h (now ${hours.toFixed(2)} h)`,
        detailText: 'Watch how orbit diameter, speed, and period change together.',
      };
    }

    case 3: {
      const r = R_EARTH + p.altitude;
      const T = orbitalPeriod(r);
      const altOk = Math.abs(p.altitude - 35786) <= 400;
      const periodOk = Math.abs(T - T_SIDEREAL) <= 900;
      const lonDiff = signedAngleDiffDeg(sim.theta, sim.earthAngle);
      const alignedOk = Math.abs(lonDiff) <= 45;
      const passed = altOk && periodOk && alignedOk && sim.observeTimeSec >= 3.0;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Locked onto GEO over Ground Station!'
          : altOk && periodOk && !alignedOk
            ? `GEO altitude matched, but ${Math.round(Math.abs(lonDiff))}° from Ground Pin — drop lower or higher briefly to phase inside ±45°!`
            : altOk && periodOk && alignedOk
              ? `GEO slot aligned (${Math.round(Math.abs(lonDiff))}°) — verifying spin lock (${sim.observeTimeSec.toFixed(1)}/3.0s)`
              : `Goal: Park in GEO (35,786 ± 400 km) inside ±45° above Ground Pin`,
        detailText: 'Lower orbits move faster than Earth spin; higher orbits lag behind. Phase into the green ±45° wedge!',
      };
    }

    case 4: {
      const rp = R_EARTH + 345;
      const orbit = orbitFromState2D([rp, 0], [0, p.perigeeSpeed]);
      const valid =
        Number.isFinite(orbit.ha) &&
        orbit.hp >= 200 &&
        Math.abs(orbit.ha - 10000) <= 400 &&
        orbit.e >= 0.4;
      return {
        passed: valid,
        statusText: valid
          ? 'Challenge Complete ✓ Safe elliptical orbit built!'
          : `Goal: Apogee 10,000 ± 400 km & e ≥ 0.40 (now ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km, e=${orbit.e.toFixed(2)})`,
        detailText: `Perigee ${Math.round(orbit.hp)} km`,
      };
    }

    case 5: {
      const orbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
      const hpOk = Math.abs(orbit.hp - 8000) <= 300;
      const haOk = Number.isFinite(orbit.ha) && Math.abs(orbit.ha - 8000) <= 300;
      const eOk = orbit.e <= 0.025;
      const passed = hpOk && haOk && eOk;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Orbit circularized at 8,000 km!'
          : `Goal: Circularize at 8,000 ± 300 km (e ≤ 0.025). Now ${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km (e=${orbit.e.toFixed(3)})`,
        detailText: 'Tip: Click Warp to Next Apsis (Apogee) and fire a positive prograde burn.',
      };
    }

    case 6: {
      const orbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
      const hpOk = Math.abs(orbit.hp - 35786) <= 600;
      const haOk = Number.isFinite(orbit.ha) && Math.abs(orbit.ha - 35786) <= 600;
      const eOk = orbit.e <= 0.03;
      const budgetOk = sim.dvBudget - sim.dvUsed >= -1e-6;
      const passed = hpOk && haOk && eOk && budgetOk;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Hohmann transfer to GEO complete!'
          : !budgetOk
            ? 'Out of Δv budget — click Reset to retry efficiently'
            : `Goal: Circular GEO (35,786 ± 600 km, e ≤ 0.03). Now ${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km`,
        detailText: `Remaining Δv: ${(sim.dvBudget - sim.dvUsed).toFixed(2)} km/s`,
      };
    }

    case 7: {
      const incOk = Math.abs(p.inclination - 55) <= 2.0;
      const altOk = Math.abs(p.altitude - 20200) <= 500;
      const latOk = sim.maxLatObserved >= 52.5;
      const passed = incOk && altOk && latOk;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ 55° MEO orbit verified!'
          : incOk && altOk
            ? `Target set (55°, 20,200 km) — observe latitude reach (${sim.maxLatObserved.toFixed(0)}°/53°)`
            : `Goal: i = 55° ± 2° (now ${p.inclination.toFixed(0)}°) & Alt = 20,200 ± 500 km (now ${Math.round(p.altitude).toLocaleString()} km)`,
        detailText: `Swept latitude reach: ±${sim.maxLatObserved.toFixed(1)}°`,
      };
    }

    case 8: {
      const altOk = p.altitude >= 600 && p.altitude <= 800;
      const drift = j2NodalDriftDegPerDay(p.altitude, 0, p.inclination);
      const driftOk = Math.abs(drift - 0.9856) <= 0.05;
      const passed = altOk && driftOk;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Sun-Synchronous lock (${drift.toFixed(2)}°/day)!`
          : `Goal: Alt 600–800 km (now ${Math.round(p.altitude)} km) & J₂ Drift +0.99 ± 0.05°/day (now ${drift >= 0 ? '+' : ''}${drift.toFixed(2)}°/day)`,
        detailText: 'Remember: 360° / 365.25 days = +0.986°/day requires slight retrograde tilt (~98°).',
      };
    }

    case 9: {
      const incOk = Math.abs(p.inclination - 63.4) <= 2.5;
      const eccOk = p.eccentricity >= 0.7;
      const rp = R_EARTH + 600;
      const ra = rp * ((1 + p.eccentricity) / (1 - p.eccentricity));
      const haKm = ra - R_EARTH;
      const dwell = molniyaNorthernDwellPct(600, haKm, p.inclination, 45, 270);
      const dwellOk = dwell >= 65;
      const passed = incOk && eccOk && dwellOk;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Molniya HEO (${dwell.toFixed(0)}% northern dwell)!`
          : `Goal: i = 63.4° ± 2.5° (now ${p.inclination.toFixed(1)}°), e ≥ 0.70 (now ${p.eccentricity.toFixed(2)}), Dwell ≥ 65% (${dwell.toFixed(0)}%)`,
        detailText: `Apogee ${Math.round(haKm).toLocaleString()} km · Northern dwell > 45° N: ${dwell.toFixed(1)}%`,
      };
    }

    case 10: {
      if (!sim.launchAnim.launched) {
        return {
          passed: false,
          statusText: 'Goal: Reach 400 ± 50 km circular LEO (Δv ≤ 9.00 km/s)',
          detailText: 'Choose East/West, set Sideways Tilt & Turn Start Altitude, then Launch Rocket.',
        };
      }
      const res = sim.launchAnim.outcomeObj || computeEquatorialLaunchOutcome(p.launchDir, p.tiltPct, p.turnStartKm);
      const passed = Boolean(res && res.success);
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Equatorial Eastward 400 km LEO achieved!'
          : `Outcome: ${res.outcome} (Δv ${res.dvSpent.toFixed(2)} / 9.00 km/s)`,
        detailText: `Perigee ${Math.round(res.hp)} km · Apogee ${Math.round(res.ha)} km · e=${res.e.toFixed(2)}`,
      };
    }

    case 11: {
      if (!sim.missionAnim.launched) {
        return {
          passed: false,
          statusText: 'Goal: Reach equatorial GEO (35,786 km, 0°) with Total Δv ≤ 13.25 km/s',
          detailText: 'Choose a Launch Site, Azimuth β, and Apogee Plane-Change Share, then Run Mission Profile.',
        };
      }
      const b = sim.missionAnim.budgetObj;
      const passed = Boolean(b && b.totalDv <= 13.25);
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Reached GEO using ${b.totalDv.toFixed(2)} / 13.25 km/s!`
          : `Total Δv ${b.totalDv.toFixed(2)} km/s exceeded the 13.25 km/s rocket cap!`,
        detailText: `Launch ${b.launchDv.toFixed(2)} + LEO Plane ${b.leoPlaneDv.toFixed(2)} + Transfer/Apogee ${(b.burn1Dv + b.burn2Dv).toFixed(2)} km/s`,
      };
    }

    case 12: {
      const launched = sim.launchedOrbit;
      if (!launched) {
        return {
          passed: false,
          statusText: 'Goal: Launch inside the window (≤ 2.0° plane error) into 400 ± 50 km, 51.6° orbit',
          detailText: 'Pick a site ≤ 51.6° latitude, scrub until Window OPEN, set Azimuth & Altitude, and Launch Now.',
        };
      }
      const errOk = launched.planeErrorDeg <= 2.0 && launched.planeChangeDvSpent <= 0.25;
      const altOk = Math.abs(launched.altitudeKm - 400) <= 50;
      const passed = errOk && altOk;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Clean window launch (error ${launched.planeErrorDeg.toFixed(1)}°, ${launched.altitudeKm} km)!`
          : `Error ${launched.planeErrorDeg.toFixed(1)}° (need ≤ 2.0°), Alt ${launched.altitudeKm} km (need 400 ± 50 km)`,
        detailText: `Plane-change penalty: ${launched.planeChangeDvSpent.toFixed(2)} km/s`,
      };
    }

    case 13:
    case 14:
    case 15:
    case 16:
    case 17: {
      const brief = MISSION_BRIEFS[lessonId];
      const m = sim.mission;
      if (!m.launched) {
        return {
          passed: false,
          statusText: `${brief.shortTitle} — Configure launch & click Launch Rocket`,
          detailText: brief.hint,
        };
      }
      const status = evaluateMissionChecks(brief, sim);
      const passed = status.allMet && m.stableTimeSec >= 3.0;
      return {
        passed,
        statusText: passed
          ? `Mission Complete ✓ ${brief.shortTitle} verified!`
          : status.allMet
            ? `All specs green — verifying orbital stability (${m.stableTimeSec.toFixed(1)}/3.0s)`
            : `${brief.shortTitle}: hp=${Math.round(status.orbit.hp)} km, ha=${Number.isFinite(status.orbit.ha) ? Math.round(status.orbit.ha) : '∞'} km, e=${status.orbit.e.toFixed(2)}, i=${m.incDeg.toFixed(1)}°, Δv=${m.totalDv.toFixed(2)}/${brief.maxTotalDv.toFixed(2)}${brief.requiresWindow ? `, Win=${status.windowErr.toFixed(1)}°` : ''}${status.locLabel ? `, ${status.locLabel}${status.locOk ? ' ✓' : ''}` : ''}`,
        detailText: brief.hint,
      };
    }

    default:
      return { passed: false, statusText: '', detailText: '' };
  }
}
