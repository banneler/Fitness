/**
 * Pure alert rules for BA Fitness web push.
 * Browser pages read window.FitnessPushAlerts. API routes and unit tests import
 * the named exports. No network, no Supabase.
 *
 * Personal records use the same weight comparison as FitnessArenaPrs.sessionPrs:
 * the heaviest working set must beat the prior max for that exercise.
 * Recovery logs are ignored. Reps do not break a weight tie.
 */

export const DEFAULT_GAP_DAYS = 3;
export const DEFAULT_TIMEZONE = 'America/Chicago';
export const NUDGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
export const ALERT_HOUR_START = 9;
export const ALERT_HOUR_END = 19;

const NIL_ACTOR = '00000000-0000-0000-0000-000000000000';

export function exerciseKey(log) {
    if (log?.exercise_id) return `id:${log.exercise_id}`;
    return `name:${String(log?.exercise_name || '').trim().toLowerCase()}`;
}

export function maxWeightFromSets(sets) {
    let max = 0;
    let repsAtMax = 0;
    (sets || []).forEach((set) => {
        const weight = parseFloat(set?.weight) || 0;
        const reps = parseInt(set?.reps, 10) || 0;
        if (weight > max) {
            max = weight;
            repsAtMax = reps;
        }
    });
    return max > 0 ? { weight: max, reps: repsAtMax } : null;
}

export function priorMaxBefore(history, log, excludeCreatedAt = null) {
    const key = exerciseKey(log);
    const cutoff = excludeCreatedAt || log?.created_at;
    let prior = 0;
    (history || []).forEach((row) => {
        if (exerciseKey(row) !== key) return;
        if (new Date(row.created_at).getTime() >= new Date(cutoff).getTime()) return;
        const peak = maxWeightFromSets(row.sets_data);
        if (peak && peak.weight > prior) prior = peak.weight;
    });
    return prior;
}

export function isRecoveryLog(log) {
    return !!(log && (log.is_recovery === true || log.is_recovery === 'true'));
}

/** Same decision as FitnessArenaPrs.recordSessionPrs, without writing a row. */
export function detectSessionPrs(newLogs, historyLogs) {
    const working = (newLogs || []).filter((log) => !isRecoveryLog(log));
    const found = [];
    working.forEach((log) => {
        const peak = maxWeightFromSets(log.sets_data);
        if (!peak) return;
        const previous = priorMaxBefore(historyLogs, log, log.created_at);
        if (peak.weight <= previous) return;
        found.push({
            exercise_id: log.exercise_id || null,
            exercise_name: cleanLabel(log.exercise_name),
            weight: peak.weight,
            reps: peak.reps || null,
            previous_weight: previous > 0 ? previous : null,
            achieved_at: log.created_at || null
        });
    });
    return found;
}

export function cleanLabel(name) {
    const cleaned = String(name || 'Lift').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40);
    return cleaned || 'Lift';
}

export function formatWeight(weight) {
    const value = Number(weight);
    if (!Number.isFinite(value) || value <= 0) return null;
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function prNotification(pr) {
    const weight = formatWeight(pr?.weight);
    if (!weight) return null;
    const reps = parseInt(pr?.reps, 10);
    const repLabel = reps > 0 ? ` x ${reps}` : '';
    return {
        title: 'BA Fitness',
        body: `New PR: ${cleanLabel(pr?.exercise_name)} ${weight}${repLabel}`,
        url: '/prs.html'
    };
}

export function prBatchNotification(prs) {
    const notes = [];
    (prs || []).forEach((pr) => {
        const note = prNotification(pr);
        if (note) notes.push(note);
    });
    if (!notes.length) return null;
    if (notes.length === 1) return notes[0];
    const details = notes.slice(0, 3).map((note) => note.body.replace(/^New PR: /, ''));
    return {
        title: 'BA Fitness',
        body: `New PRs: ${details.join(', ')}`,
        url: '/prs.html'
    };
}

export function friendWorkoutNotification(name) {
    const raw = String(name || '').replace(/[\r\n\t]+/g, ' ').trim();
    const who = (raw.split(/\s+/)[0] || 'Friend').slice(0, 40);
    return {
        title: 'BA Fitness',
        body: `${who} logged a workout`,
        url: '/leaderboard.html'
    };
}

export function nudgeNotification() {
    return {
        title: 'BA Fitness',
        body: "It's been a few days. Come back when you are ready.",
        url: '/gym.html'
    };
}

export function wrappedNotification() {
    return {
        title: 'BA Fitness',
        body: 'Your 2026 Gym Wrapped is ready',
        url: '/today.html'
    };
}

export function zonedParts(value, timeZone = DEFAULT_TIMEZONE) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    });
    const parts = {};
    fmt.formatToParts(date).forEach((part) => {
        if (part.type !== 'literal') parts[part.type] = part.value;
    });
    let hour = Number(parts.hour);
    if (hour === 24) hour = 0;
    return {
        year: Number(parts.year),
        month: Number(parts.month),
        day: Number(parts.day),
        hour,
        minute: Number(parts.minute)
    };
}

export function zonedDateKey(value, timeZone = DEFAULT_TIMEZONE) {
    const parts = zonedParts(value, timeZone);
    if (!parts) return null;
    const month = String(parts.month).padStart(2, '0');
    const day = String(parts.day).padStart(2, '0');
    return `${parts.year}-${month}-${day}`;
}

export function daysBetween(earlier, later) {
    const [ay, am, ad] = String(earlier).split('-').map(Number);
    const [by, bm, bd] = String(later).split('-').map(Number);
    return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

export function uniqueTrainingDays(logs, timeZone = DEFAULT_TIMEZONE) {
    const days = new Set();
    (logs || []).forEach((log) => {
        if (isRecoveryLog(log)) return;
        const key = zonedDateKey(log.created_at || log, timeZone);
        if (key) days.add(key);
    });
    return [...days].sort();
}

/** Median gap between training days. Fewer than two gaps falls back to 3. */
export function usualGapDays(trainingDays) {
    const days = [...(trainingDays || [])].filter(Boolean).sort();
    const gaps = [];
    for (let i = 1; i < days.length; i += 1) {
        const gap = daysBetween(days[i - 1], days[i]);
        if (gap > 0) gaps.push(gap);
    }
    if (gaps.length < 2) return DEFAULT_GAP_DAYS;
    gaps.sort((a, b) => a - b);
    const mid = Math.floor(gaps.length / 2);
    const median = gaps.length % 2 === 1 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
    return Math.max(1, Math.round(median));
}

export function localHour(value, timeZone = DEFAULT_TIMEZONE) {
    const parts = zonedParts(value, timeZone);
    return parts ? parts.hour : null;
}

/** 9:00 through the 7 PM hour, in the user's zone. Default America/Chicago. */
export function inAlertWindow(value, timeZone = DEFAULT_TIMEZONE) {
    const hour = localHour(value, timeZone);
    return hour != null && hour >= ALERT_HOUR_START && hour <= ALERT_HOUR_END;
}

export function nudgeDue({ trainingDays, lastNudgeAt, now, timeZone } = {}) {
    const tz = timeZone || DEFAULT_TIMEZONE;
    const at = now instanceof Date ? now : new Date(now || Date.now());
    if (Number.isNaN(at.getTime())) return { due: false, reason: 'bad-clock' };
    if (!inAlertWindow(at, tz)) return { due: false, reason: 'quiet-hours' };
    if (lastNudgeAt) {
        const prev = lastNudgeAt instanceof Date ? lastNudgeAt : new Date(lastNudgeAt);
        if (!Number.isNaN(prev.getTime()) && at.getTime() - prev.getTime() < NUDGE_COOLDOWN_MS) {
            return { due: false, reason: 'throttled' };
        }
    }
    const days = [...(trainingDays || [])].filter(Boolean).sort();
    if (!days.length) return { due: false, reason: 'no-history' };
    const gap = usualGapDays(days);
    const today = zonedDateKey(at, tz);
    const since = daysBetween(days[days.length - 1], today);
    if (since > gap) return { due: true, reason: 'past-gap', gap, since };
    return { due: false, reason: 'within-gap', gap, since };
}

export function friendDayKey(row) {
    const actor = row?.actor_id || NIL_ACTOR;
    return `${row?.user_id || ''}|${actor}|${row?.sent_on || ''}`;
}

/**
 * At most one "friend logged a workout" push per recipient, per actor, per local day.
 * `log` rows are previous sends: { user_id, actor_id, kind, sent_on }.
 */
export function friendWorkoutAllowed(log, { recipientId, actorId, now, timeZone } = {}) {
    if (!recipientId || !actorId || recipientId === actorId) return false;
    const tz = timeZone || DEFAULT_TIMEZONE;
    const sentOn = zonedDateKey(now || new Date(), tz);
    return !(log || []).some((row) => (
        row.kind === 'friend_workout'
        && row.user_id === recipientId
        && row.actor_id === actorId
        && row.sent_on === sentOn
    ));
}

export function filterFriendTargets(targets, log, now) {
    return (targets || []).filter((target) => friendWorkoutAllowed(log, {
        recipientId: target.user_id,
        actorId: target.actor_id,
        now,
        timeZone: target.timezone || DEFAULT_TIMEZONE
    }));
}

/** Push unlocks Dec 31, 2026 at 10:00 America/Chicago. The in-app card opens at local midnight. */
export function wrappedIsOpen(now, timeZone = DEFAULT_TIMEZONE) {
    const parts = zonedParts(now, timeZone);
    if (!parts) return false;
    if (parts.year !== 2026 || parts.month !== 12 || parts.day !== 31) return false;
    return parts.hour >= 10;
}

export function wrappedAlreadySent(log, userId) {
    return (log || []).some((row) => row.user_id === userId && row.kind === 'wrapped');
}

export function failureAction(error) {
    const status = Number(error?.statusCode || error?.status || 0);
    if (status === 404 || status === 410) return 'prune';
    return 'mark-failed';
}

/** send is injected. Tests pass a mock. Production passes web-push. */
export async function deliver(targets, send) {
    const sent = [];
    const failed = [];
    for (const target of targets || []) {
        try {
            const result = await send(target);
            sent.push({ target, result });
        } catch (error) {
            failed.push({ target, error, action: failureAction(error) });
        }
    }
    return { sent, failed };
}

const browserApi = {
    DEFAULT_GAP_DAYS,
    DEFAULT_TIMEZONE,
    detectSessionPrs,
    prNotification,
    prBatchNotification,
    friendWorkoutNotification,
    nudgeNotification,
    wrappedNotification,
    usualGapDays,
    uniqueTrainingDays,
    nudgeDue,
    friendWorkoutAllowed,
    filterFriendTargets,
    wrappedIsOpen,
    wrappedAlreadySent,
    inAlertWindow,
    zonedDateKey
};

if (typeof window !== 'undefined') {
    window.FitnessPushAlerts = browserApi;
}
