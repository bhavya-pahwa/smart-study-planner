/**
 * Realistic weighted timetable generator using 1–2 hour sessions.
 *
 * Rules implemented:
 *  - Uses subject difficulty (1–5) as priority to apportion total daily time.
 *  - Each study session is between 1 and 2 hours:
 *      difficulty 4–5 → 2h
 *      difficulty 3   → 1.5h
 *      difficulty 1–2 → 1h
 *  - Same subject never exceeds a single 2h session (no longer continuous run).
 *  - After every study session there is a 15–30 minute break
 *      (1–1.5h sessions → 15m, 2h sessions → 30m).
 *  - Hard subjects appear earlier in the day, then medium, then easy.
 *  - Subjects are rotated throughout the day instead of being grouped.
 */

const MIN_HOURS_PER_SUBJECT = 1; // minimum 1 hour of study per subject
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const START_HOUR = 8; // first session starts at 8:00

function formatTimeRange(startMins, endMins) {
  const sh = String(Math.floor(startMins / 60)).padStart(2, '0');
  const sm = String(startMins % 60).padStart(2, '0');
  const eh = String(Math.floor(endMins / 60)).padStart(2, '0');
  const em = String(endMins % 60).padStart(2, '0');
  return `${sh}:${sm}-${eh}:${em}`;
}

function sessionLengthForDifficulty(difficulty) {
  if (difficulty >= 4) return 2;    // hard
  if (difficulty === 3) return 1.5; // medium
  return 1;                         // easy
}

function breakLengthForSession(sessionHours) {
  return sessionHours >= 2 ? 0.5 : 0.25; // 30m after 2h, 15m otherwise
}

/**
 * Choose preferred difficulty bands for a given session index.
 */
function preferredBandsForIndex(index, totalSessions) {
  if (totalSessions <= 0) return ['hard', 'medium', 'easy'];
  const ratio = index / totalSessions;
  if (ratio < 0.4) return ['hard', 'medium', 'easy'];   // morning
  if (ratio < 0.75) return ['medium', 'hard', 'easy'];  // midday
  return ['easy', 'medium', 'hard'];                    // late
}

/**
 * Build a linear sequence of study sessions (subject + duration), no breaks yet.
 */
function buildStudySessionSequence(allocation) {
  const totalSessions = allocation.reduce((sum, a) => sum + a.sessionCount, 0);
  if (totalSessions === 0) return [];

  const bands = {
    hard: allocation.filter(a => a.difficulty >= 4),
    medium: allocation.filter(a => a.difficulty === 3),
    easy: allocation.filter(a => a.difficulty <= 2)
  };

  function pickFromBand(bandName, lastSubject) {
    const band = bands[bandName];
    if (!band || band.length === 0) return null;
    let best = null;
    for (const a of band) {
      if (a.remainingSessions > 0 && a.name !== lastSubject) {
        if (!best || a.remainingSessions > best.remainingSessions) {
          best = a;
        }
      }
    }
    return best;
  }

  allocation.forEach(a => {
    a.remainingSessions = a.sessionCount;
  });

  const sequence = [];
  let lastSubject = null;

  for (let i = 0; i < totalSessions; i++) {
    const order = preferredBandsForIndex(i, totalSessions);
    let chosen = null;

    for (const bandName of order) {
      const candidate = pickFromBand(bandName, lastSubject);
      if (candidate) {
        chosen = candidate;
        break;
      }
    }

    if (!chosen) {
      // fallback: any subject with remaining sessions, avoid immediate repetition if possible
      for (const a of allocation) {
        if (a.remainingSessions > 0 && a.name !== lastSubject) {
          chosen = a;
          break;
        }
      }
    }

    if (!chosen) {
      for (const a of allocation) {
        if (a.remainingSessions > 0) {
          chosen = a;
          break;
        }
      }
    }

    if (!chosen) break;

    chosen.remainingSessions -= 1;
    sequence.push({
      name: chosen.name,
      difficulty: chosen.difficulty,
      durationHours: chosen.sessionLength
    });
    lastSubject = chosen.name;
  }

  return sequence;
}

/**
 * Build weighted timetable from subjects.
 * @param {Array} subjects - Array of { name, difficulty, dailyStudyHours, examDate?, _id? }
 * @returns {Object} { timeSlotLabels, timetable, allocationSummary, totalDailyHours }
 */
function buildWeightedTimetable(subjects) {
  if (!subjects || subjects.length === 0) {
    return {
      timeSlotLabels: [],
      timetable: Object.fromEntries(DAYS.map(d => [d, []])),
      allocationSummary: [],
      totalDailyHours: 0
    };
  }

  // 1. Total priority (sum of difficulty)
  const totalPriority = subjects.reduce((sum, s) => sum + (s.difficulty || 0), 0);
  const normalizedSubjects = totalPriority > 0
    ? subjects
    : subjects.map(s => ({ ...s, difficulty: 1 }));

  const effectiveTotalPriority = totalPriority > 0
    ? totalPriority
    : normalizedSubjects.length;

  // 2. Total available time per day = sum of desired daily study hours
  const totalAvailableTime = normalizedSubjects.reduce(
    (sum, s) => sum + (Number(s.dailyStudyHours) || 0),
    0
  );

  if (totalAvailableTime <= 0) {
    return {
      timeSlotLabels: [],
      timetable: Object.fromEntries(DAYS.map(d => [d, []])),
      allocationSummary: [],
      totalDailyHours: 0
    };
  }

  const n = normalizedSubjects.length;
  const minTotal = n * MIN_HOURS_PER_SUBJECT;
  const remainder = Math.max(0, totalAvailableTime - minTotal);

  // 3. Allocate hours per subject from difficulty (priority) and choose session length
  const allocation = normalizedSubjects.map(s => {
    const priority = Number(s.difficulty) || 1;
    const share = remainder * (priority / effectiveTotalPriority);
    const rawHours = MIN_HOURS_PER_SUBJECT + share;
    const sessionLength = sessionLengthForDifficulty(priority);
    const hoursPerDay = Math.max(sessionLength, rawHours);
    const sessionCount = Math.max(1, Math.round(hoursPerDay / sessionLength));
    return {
      name: s.name,
      difficulty: priority,
      sessionLength,
      hoursPerDay: sessionCount * sessionLength,
      sessionCount
    };
  });

  // 4. Build ordered sequence of study sessions (no breaks yet)
  const allStudySessions = buildStudySessionSequence(allocation);

  // Apply realistic daily limits: max 8h study, max 5 sessions,
  // and avoid having the same subject more than twice in a row.
  const MAX_STUDY_HOURS = 8;
  const MAX_STUDY_SESSIONS = 5;
  const studySessions = [];
  let usedStudyHours = 0;

  for (const sess of allStudySessions) {
    if (studySessions.length >= MAX_STUDY_SESSIONS) break;
    if (usedStudyHours + sess.durationHours > MAX_STUDY_HOURS) continue;

    const len = studySessions.length;
    if (
      len >= 2 &&
      studySessions[len - 1].name === sess.name &&
      studySessions[len - 2].name === sess.name
    ) {
      continue;
    }

    studySessions.push(sess);
    usedStudyHours += sess.durationHours;
  }

  const effectiveStudySessions =
    studySessions.length > 0
      ? studySessions
      : allStudySessions.slice(0, Math.min(allStudySessions.length, MAX_STUDY_SESSIONS));

  // 5. Attach concrete times and breaks (plus 1h lunch around 13:00)
  const daySchedule = [];
  let currentMins = START_HOUR * 60;
  let totalStudyHours = 0;
  let hasLunch = false;

  for (const session of effectiveStudySessions) {
    const durationMins = session.durationHours * 60;
    // Insert lunch break if this session would cross 13:00 and lunch not yet added
    const lunchStart = 13 * 60;
    const lunchEnd = 14 * 60;
    if (!hasLunch) {
      if (currentMins < lunchStart && currentMins + durationMins > lunchStart) {
        daySchedule.push({
          startTime: '13:00',
          endTime: '14:00',
          timeRange: '13:00-14:00',
          subject: 'Lunch Break',
          type: 'lunch',
          isBreak: true,
          difficulty: null,
          durationHours: 1
        });
        currentMins = lunchEnd;
        hasLunch = true;
      } else if (currentMins >= lunchStart && currentMins < lunchEnd) {
        const lunchBlockStart = lunchStart;
        const lunchBlockEnd = lunchEnd;
        daySchedule.push({
          startTime: '13:00',
          endTime: '14:00',
          timeRange: '13:00-14:00',
          subject: 'Lunch Break',
          type: 'lunch',
          isBreak: true,
          difficulty: null,
          durationHours: 1
        });
        currentMins = lunchBlockEnd;
        hasLunch = true;
      }
    }

    const start = currentMins;
    const end = start + durationMins;

    daySchedule.push({
      startTime: formatTimeRange(start, start).split('-')[0],
      endTime: formatTimeRange(end, end).split('-')[1],
      timeRange: formatTimeRange(start, end),
      subject: session.name,
      type: 'study',
      isBreak: false,
      difficulty: session.difficulty,
      durationHours: session.durationHours
    });
    totalStudyHours += session.durationHours;
    currentMins = end;

    const breakHours = breakLengthForSession(session.durationHours);
    const breakMins = breakHours * 60;
    const breakStart = currentMins;
    const breakEnd = breakStart + breakMins;

    daySchedule.push({
      startTime: formatTimeRange(breakStart, breakStart).split('-')[0],
      endTime: formatTimeRange(breakEnd, breakEnd).split('-')[1],
      timeRange: formatTimeRange(breakStart, breakEnd),
      subject: 'Break',
      type: 'break',
      isBreak: true,
      difficulty: null,
      durationHours: breakHours
    });
    currentMins = breakEnd;
  }

  // 6. Replicate this day schedule across the week
  const timetable = {};
  for (const day of DAYS) {
    timetable[day] = daySchedule.map(s => ({ ...s }));
  }

  const allocationSummary = allocation.map(a => ({
    name: a.name,
    difficulty: a.difficulty,
    hoursPerDay: a.hoursPerDay,
    sessionCount: a.sessionCount,
    sessionLength: a.sessionLength
  }));

  return {
    timeSlotLabels: daySchedule.map(s => s.timeRange),
    timetable,
    allocationSummary,
    totalDailyHours: totalStudyHours
  };
}

module.exports = {
  buildWeightedTimetable,
  DAYS,
  MIN_HOURS_PER_SUBJECT
};
