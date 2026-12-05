import { CAPSTONE_BRIEFS, R_EARTH } from './constants.js';
import {
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  launchInclinationDeg,
  launchSpinAssist,
  molniyaNorthernDwellPct,
  orbitFromState2D,
  orbitalPeriod,
} from './physics.js';

/**
 * Evaluate simulation pass criteria for a given lesson (1..15).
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
          detailText: 'Adjust Launch Speed and click Fire Probe.',
        };
      }
      if (c.impacted) {
        return {
          passed: false,
          statusText: 'Probe impacted Earth — increase Launch Speed',
          detailText: `Min altitude fell below 0 km (need ≥ 6.45 km/s at 2,000 km tower).`,
        };
      }
      if (c.escaped) {
        return {
          passed: false,
          statusText: 'Probe escaped Earth — lower Launch Speed',
          detailText: `Speed ≥ 9.76 km/s escapes Earth gravity.`,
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
      const v = Math.sqrt(398600.4418 / r);
      const inBand = Math.abs(v - 4.5) <= 0.1;
      const passed = inBand && sim.observeTimeSec >= 2.0;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Circular speed matched at 4.50 km/s!'
          : inBand
            ? `In target speed band (${v.toFixed(2)} km/s) — observing (${sim.observeTimeSec.toFixed(1)}/2.0s)`
            : `Goal: Match circular speed 4.50 ± 0.10 km/s (now ${v.toFixed(2)} km/s)`,
        detailText: `Altitude ${Math.round(p.altitude).toLocaleString()} km`,
      };
    }

    case 3: {
      const r = R_EARTH + p.altitude;
      const T = orbitalPeriod(r);
      const hours = T / 3600;
      const inBand = Math.abs(hours - 12.0) <= 0.25;
      const sweptHalf = sim.angleSwept >= Math.PI;
      const passed = inBand && sweptHalf;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ 12.0-hour MEO period verified!'
          : inBand
            ? `Period ${hours.toFixed(2)} h matched — watch half an orbit (${Math.min(100, Math.round((sim.angleSwept / Math.PI) * 100))}%)`
            : `Goal: Set Orbital Period to 12.00 ± 0.25 h (now ${hours.toFixed(2)} h)`,
        detailText: `Try warping faster if waiting on the orbit sweep.`,
      };
    }

    case 4: {
      const rp = R_EARTH + 400;
      const vp = p.perigeeSpeed;
      const orbit = orbitFromState2D([rp, 0], [0, vp]);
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
        detailText: 'Tip: Warp to Apogee and fire a positive prograde burn.',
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
          ? 'Challenge Complete ✓ Hohmann transfer to GEO within Δv budget!'
          : !budgetOk
            ? 'Out of Δv budget — click Reset to retry efficiently'
            : `Goal: Circular GEO (35,786 ± 600 km, e ≤ 0.03). Now ${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km`,
        detailText: `Remaining Δv: ${(sim.dvBudget - sim.dvUsed).toFixed(2)} km/s`,
      };
    }

    case 7: {
      const incOk = Math.abs(p.inclination - 90) <= 2.0;
      const polePass = sim.maxLatObserved >= 88.0;
      const passed = incOk && polePass;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Polar orbit verified over both poles!'
          : incOk
            ? `Polar inclination set (${p.inclination.toFixed(1)}°) — watch satellite cross poles (${sim.maxLatObserved.toFixed(0)}°/88°)`
            : `Goal: Set Inclination to 90° ± 2° Polar Orbit (now ${p.inclination.toFixed(0)}°)`,
        detailText: `Max latitude observed: ${sim.maxLatObserved.toFixed(1)}°`,
      };
    }

    case 8: {
      const r = R_EARTH + p.altitude;
      const T = orbitalPeriod(r);
      const altOk = Math.abs(p.altitude - 35786) <= 400;
      const periodOk = Math.abs(T - 86164.09) <= 900; // ±15 min
      const passed = altOk && periodOk && sim.observeTimeSec >= 3.0;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Locked onto Geostationary Orbit!'
          : altOk && periodOk
            ? `GEO altitude matched — observing station-lock (${sim.observeTimeSec.toFixed(1)}/3.0s)`
            : `Goal: Match GEO (35,786 ± 400 km, 23h 56m ± 15m). Now ${Math.round(p.altitude).toLocaleString()} km`,
        detailText: 'Switch Time Warp to 3600× to verify Earth spin lock.',
      };
    }

    case 9: {
      const isBuilder = p.explorerMode === 'molniya';
      const incOk = Math.abs(p.inclination - 63.4) <= 3.0;
      const apogeeOk = p.apogeeAlt >= 35000;
      const dwell = molniyaNorthernDwellPct(600, p.apogeeAlt, p.inclination, 45, 270);
      const dwellOk = dwell >= 65;
      const passed = isBuilder && incOk && apogeeOk && dwellOk;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Molniya orbit (${dwell.toFixed(0)}% northern dwell)!`
          : !isBuilder
            ? 'Goal: Switch to Molniya Builder and configure i ≈ 63.4°, Apogee ≥ 35,000 km'
            : `Goal: i = 63.4° ± 3° (now ${p.inclination.toFixed(1)}°), Apogee ≥ 35,000 km (now ${Math.round(p.apogeeAlt).toLocaleString()} km), Dwell ≥ 65% (${dwell.toFixed(0)}%)`,
        detailText: `Northern dwell > 45° N: ${dwell.toFixed(1)}%`,
      };
    }

    case 10: {
      if (!sim.launchAnim.launched) {
        return {
          passed: false,
          statusText: 'Goal: Launch Eastward into a 400 km circular LEO (Δv ≤ 9.00 km/s)',
          detailText: 'Select direction & pitch profile, then click Launch Rocket.',
        };
      }
      const res = sim.launchAnim.outcomeObj || computeEquatorialLaunchOutcome(p.launchDir, p.pitchPct);
      const passed = Boolean(res && res.success);
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Equatorial Eastward LEO achieved!'
          : `Outcome: ${res.outcome} (Δv ${res.dvSpent.toFixed(2)} / 9.00 km/s)`,
        detailText: `Perigee ${Math.round(res.hp)} km · Apogee ${Number.isFinite(res.ha) ? Math.round(res.ha) : '∞'} km`,
      };
    }

    case 11: {
      const launched = sim.launchedOrbit;
      if (!launched) {
        return {
          passed: false,
          statusText: 'Goal: From Kennedy (28.5° N), launch directly to i = 51.6° ± 1.5° with spin assist ≥ 0.25 km/s',
          detailText: 'Pick Kennedy Space Center, tune Azimuth β, and click Launch into Orbit.',
        };
      }
      const siteOk = launched.siteId === 'kennedy';
      const incOk = Math.abs(launched.incDeg - 51.6) <= 1.5;
      const spinOk = launched.spinAssist >= 0.25;
      const passed = siteOk && incOk && spinOk;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Launched to i = ${launched.incDeg.toFixed(1)}° from Kennedy!`
          : `Launched from ${launched.siteName}: i=${launched.incDeg.toFixed(1)}° (need Kennedy 28.5° N → 51.6° ± 1.5°, spin assist ≥ 0.25 km/s)`,
        detailText: `Spin assist: ${launched.spinAssist >= 0 ? '+' : ''}${launched.spinAssist.toFixed(3)} km/s`,
      };
    }

    case 12: {
      const launched = sim.launchedOrbit;
      if (!launched) {
        return {
          passed: false,
          statusText: 'Goal: Wait for a launch window at Kennedy and launch within 2.0° of the green plane (plane Δv ≤ 0.25 km/s)',
          detailText: 'Use Scrub Clock or Time Warp until Window is OPEN, set NE/SE azimuth, and Launch Now.',
        };
      }
      const errOk = launched.planeErrorDeg <= 2.0;
      const dvOk = launched.planeChangeDvSpent <= 0.25;
      const passed = errOk && dvOk;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Clean window launch (error ${launched.planeErrorDeg.toFixed(1)}°, plane Δv ${launched.planeChangeDvSpent.toFixed(2)} km/s)!`
          : `Plane error ${launched.planeErrorDeg.toFixed(1)}° (need ≤ 2.0°) · Plane Δv ${launched.planeChangeDvSpent.toFixed(2)} km/s (cap 0.25 km/s)`,
        detailText: 'Reset and align the launchpad directly under the green plane before launching.',
      };
    }

    case 13: {
      const altOk = p.altitude >= 500 && p.altitude <= 800;
      const eccOk = p.eccentricity <= 0.02;
      const incOk = p.inclination >= 97.0 && p.inclination <= 99.0;
      const passed = altOk && eccOk && incOk;
      return {
        passed,
        statusText: passed
          ? 'Challenge Complete ✓ Global Optical Earth-Mapping SSO selected!'
          : `Goal: Alt 500–800 km (${Math.round(p.altitude)} km), e ≤ 0.02 (${p.eccentricity.toFixed(2)}), i 97–99° (${p.inclination.toFixed(1)}°)`,
        detailText: 'Avoid the Van Allen radiation belts while keeping lighting Sun-Synchronous.',
      };
    }

    case 14: {
      if (!sim.missionAnim.launched) {
        return {
          passed: false,
          statusText: 'Goal: Reach circular equatorial GEO (35,786 km, i ≤ 2°) with Total Δv ≤ 13.25 km/s',
          detailText: 'Pick Launch Site and Plane Change Strategy, then click Run Mission Profile.',
        };
      }
      const b = sim.missionAnim.budgetObj;
      const passed = b && b.totalDv <= 13.25 && b.finalIncDeg <= 2.0;
      return {
        passed,
        statusText: passed
          ? `Challenge Complete ✓ Reached GEO using ${b.totalDv.toFixed(2)} / 13.25 km/s!`
          : `Total Δv ${b.totalDv.toFixed(2)} km/s exceeded the 13.25 km/s rocket cap!`,
        detailText: `Launch ${b.launchDv.toFixed(2)} + Transfer/Plane ${b.transferAndPlaneDv.toFixed(2)} km/s`,
      };
    }

    case 15: {
      const brief = CAPSTONE_BRIEFS.find((b) => b.id === p.briefId) || CAPSTONE_BRIEFS[0];
      const cap = sim.capstone;
      if (!cap.launched) {
        return {
          passed: false,
          statusText: `Brief: ${brief.shortTitle} — Launch to parking orbit, then execute burns`,
          detailText: brief.hint,
        };
      }
      const orbit = orbitFromState2D(cap.sat.pos, cap.sat.vel);
      const hpOk = brief.mode === 'elliptical'
        ? orbit.hp >= brief.targetHpMin
        : orbit.hp >= brief.targetAltMin && orbit.hp <= brief.targetAltMax;
      const haOk = brief.mode === 'elliptical'
        ? Number.isFinite(orbit.ha) && orbit.ha >= brief.targetHaMin
        : Number.isFinite(orbit.ha) && orbit.ha >= brief.targetAltMin && orbit.ha <= brief.targetAltMax;
      const eccOk = brief.mode === 'elliptical'
        ? orbit.e >= brief.minEcc && orbit.e < 1.0
        : orbit.e <= brief.maxEcc;
      const incOk = cap.incDeg >= brief.targetIncMin && cap.incDeg <= brief.targetIncMax;
      const dvOk = cap.totalDv <= brief.maxTotalDv;
      const allMet = hpOk && haOk && eccOk && incOk && dvOk;
      const passed = allMet && cap.stableTimeSec >= 3.0;
      return {
        passed,
        statusText: passed
          ? `Capstone Complete ✓ ${brief.shortTitle} verified!`
          : allMet
            ? `All mission metrics green — verifying orbital stability (${cap.stableTimeSec.toFixed(1)}/3.0s)`
            : `Target ${brief.shortTitle}: hp=${Math.round(orbit.hp)} km, ha=${Number.isFinite(orbit.ha) ? Math.round(orbit.ha) : '∞'} km, e=${orbit.e.toFixed(2)}, i=${cap.incDeg.toFixed(1)}°, Δv=${cap.totalDv.toFixed(2)}/${brief.maxTotalDv.toFixed(2)}`,
        detailText: brief.hint,
      };
    }

    default:
      return { passed: false, statusText: '', detailText: '' };
  }
}

export function previewLaunchMetrics(site, azDeg) {
  return {
    incDeg: launchInclinationDeg(site.latDeg, azDeg),
    spinAssist: launchSpinAssist(site.latDeg, azDeg),
  };
}

export function previewMissionBudget(site, planeChangeStrategy) {
  return computeMissionBudget({
    siteLatDeg: site.latDeg,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: 35786,
    targetHaKm: 35786,
    targetIncDeg: 0,
    planeChangeStrategy,
  });
}
