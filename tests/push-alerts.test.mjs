import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
    detectSessionPrs,
    prNotification,
    prBatchNotification,
    friendWorkoutNotification,
    nudgeNotification,
    wrappedNotification,
    usualGapDays,
    nudgeDue,
    friendWorkoutAllowed,
    filterFriendTargets,
    wrappedIsOpen,
    wrappedAlreadySent,
    failureAction,
    deliver,
    inAlertWindow
} from '../js/push-alerts.mjs';

function loadArenaPrs() {
    const context = { console, Date, parseFloat, parseInt, Math };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(readFileSync(new URL('../js/arena-prs.js', import.meta.url), 'utf8'), context);
    vm.runInContext('globalThis.FitnessArenaPrs = FitnessArenaPrs;', context);
    return context.FitnessArenaPrs;
}

function loadConfig() {
    const store = new Map();
    const memory = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k)
    };
    const session = new Map();
    const sessionStore = {
        getItem: (k) => (session.has(k) ? session.get(k) : null),
        setItem: (k, v) => session.set(k, String(v)),
        removeItem: (k) => session.delete(k)
    };
    const context = {
        window: {},
        localStorage: memory,
        sessionStorage: sessionStore,
        console,
        navigator: { onLine: true }
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    vm.runInContext(readFileSync(new URL('../js/config.js', import.meta.url), 'utf8'), context);
    vm.runInContext(readFileSync(new URL('../js/arena-prs.js', import.meta.url), 'utf8'), context);
    return context;
}

const history = [
    {
        exercise_name: 'Bench',
        exercise_id: 'bench',
        created_at: '2026-12-01T15:00:00.000Z',
        sets_data: [{ weight: 205, reps: 5 }, { weight: 185, reps: 8 }]
    }
];

const freshBench = {
    exercise_name: 'Bench',
    exercise_id: 'bench',
    created_at: '2026-12-14T16:00:00.000Z',
    sets_data: [{ weight: 215, reps: 3 }, { weight: 225, reps: 5 }]
};

test('a heavier set is a personal record and formats New PR: Bench 225 x 5', () => {
    const arena = loadArenaPrs();
    const fromApp = arena.sessionPrs([freshBench], history);
    const fromPush = detectSessionPrs([freshBench], history);
    assert.equal(fromApp.length, 1);
    assert.equal(fromApp[0].weight, 225);
    assert.equal(fromApp[0].reps, 5);
    assert.equal(fromPush[0].weight, fromApp[0].weight);
    assert.equal(fromPush[0].reps, fromApp[0].reps);
    assert.deepEqual(prNotification(fromApp[0]), {
        title: 'BA Fitness',
        body: 'New PR: Bench 225 x 5',
        url: '/prs.html'
    });
});

test('the same weight is not a PR, and a recovery log is ignored', () => {
    const arena = loadArenaPrs();
    const tied = {
        ...freshBench,
        sets_data: [{ weight: 205, reps: 12 }]
    };
    assert.equal(arena.sessionPrs([tied], history).length, 0);
    const recovery = { ...freshBench, is_recovery: true, sets_data: [{ weight: 315, reps: 1 }] };
    assert.equal(arena.sessionPrs([recovery], history).length, 0);
    assert.equal(prBatchNotification([]), null);
});

test('the first time on an exercise is a PR', () => {
    const arena = loadArenaPrs();
    const found = arena.sessionPrs([freshBench], []);
    assert.equal(found.length, 1);
    assert.equal(prNotification(found[0]).body, 'New PR: Bench 225 x 5');
});

test('usual training gap falls back to 3 days and a nudge waits 7 days', () => {
    assert.equal(usualGapDays(['2026-12-01']), 3);
    assert.equal(usualGapDays(['2026-12-01', '2026-12-03']), 3);
    assert.equal(usualGapDays(['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08']), 2);

    const days = ['2026-12-01', '2026-12-03', '2026-12-05'];
    const morning = new Date('2026-12-14T15:00:00.000Z');
    const quiet = new Date('2026-12-14T13:00:00.000Z');
    assert.equal(inAlertWindow(quiet, 'America/Chicago'), false);
    assert.equal(nudgeDue({ trainingDays: days, now: quiet, timeZone: 'America/Chicago' }).reason, 'quiet-hours');

    const due = nudgeDue({ trainingDays: days, now: morning, timeZone: 'America/Chicago' });
    assert.equal(due.due, true);
    assert.equal(due.gap, 2);

    const recent = new Date(morning.getTime() - 6 * 24 * 60 * 60 * 1000);
    assert.equal(nudgeDue({
        trainingDays: days,
        lastNudgeAt: recent,
        now: morning,
        timeZone: 'America/Chicago'
    }).reason, 'throttled');

    const old = new Date(morning.getTime() - 8 * 24 * 60 * 60 * 1000);
    assert.equal(nudgeDue({
        trainingDays: days,
        lastNudgeAt: old,
        now: morning,
        timeZone: 'America/Chicago'
    }).due, true);

    const stillInside = nudgeDue({
        trainingDays: ['2026-12-12', '2026-12-13', '2026-12-14'],
        now: morning,
        timeZone: 'America/Chicago'
    });
    assert.equal(stillInside.due, false);
    assert.equal(nudgeNotification().body.includes('few days'), true);
});

test('evening Chicago is inside the window and 8pm is not', () => {
    assert.equal(inAlertWindow(new Date('2026-12-14T01:30:00.000Z'), 'America/Chicago'), true);
    assert.equal(inAlertWindow(new Date('2026-12-15T02:00:00.000Z'), 'America/Chicago'), false);
});

test('a friend workout notifies each friend at most once per day', () => {
    const now = new Date('2026-12-14T18:00:00.000Z');
    const targets = [
        { user_id: 'friend-a', actor_id: 'lifter', timezone: 'America/Chicago', endpoint: 'https://push.example/a' },
        { user_id: 'friend-b', actor_id: 'lifter', timezone: 'America/Chicago', endpoint: 'https://push.example/b' }
    ];
    const log = [{
        user_id: 'friend-a',
        actor_id: 'lifter',
        kind: 'friend_workout',
        sent_on: '2026-12-14'
    }];
    const allowed = filterFriendTargets(targets, log, now);
    assert.deepEqual(allowed.map((row) => row.user_id), ['friend-b']);
    assert.equal(friendWorkoutAllowed(log, {
        recipientId: 'friend-a',
        actorId: 'lifter',
        now: new Date('2026-12-15T18:00:00.000Z'),
        timeZone: 'America/Chicago'
    }), true);
    assert.equal(friendWorkoutAllowed([], {
        recipientId: 'lifter',
        actorId: 'lifter',
        now,
        timeZone: 'America/Chicago'
    }), false);
    assert.equal(friendWorkoutNotification('Alex Rivera').body, 'Alex logged a workout');
});

test('Wrapped push opens Dec 31, 2026 at 10:00 America/Chicago and not before', () => {
    assert.equal(wrappedIsOpen(new Date('2026-12-31T15:59:00.000Z'), 'America/Chicago'), false);
    assert.equal(wrappedIsOpen(new Date('2026-12-31T16:00:00.000Z'), 'America/Chicago'), true);
    assert.equal(wrappedIsOpen(new Date('2026-12-31T10:00:00.000Z'), 'America/Chicago'), false);
    assert.equal(wrappedIsOpen(new Date('2026-12-30T16:00:00.000Z'), 'America/Chicago'), false);
    assert.equal(wrappedIsOpen(new Date('2027-01-01T16:00:00.000Z'), 'America/Chicago'), false);
    assert.equal(wrappedAlreadySent([{ user_id: 'u1', kind: 'wrapped' }], 'u1'), true);
    assert.equal(wrappedAlreadySent([{ user_id: 'u1', kind: 'nudge' }], 'u1'), false);
    assert.deepEqual(wrappedNotification(), {
        title: 'BA Fitness',
        body: 'Your 2026 Gym Wrapped is ready',
        url: '/today.html'
    });
});

test('deliver uses the injected sender and classifies dead subscriptions', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
        throw new Error('tests must not call the network');
    };
    try {
        const calls = [];
        const result = await deliver([
            { endpoint: 'https://push.example/ok', body: 'New PR: Bench 225 x 5' },
            { endpoint: 'https://push.example/gone' },
            { endpoint: 'https://push.example/down' }
        ], async (target) => {
            calls.push(target.endpoint);
            if (target.endpoint.endsWith('/gone')) {
                const error = new Error('gone');
                error.statusCode = 410;
                throw error;
            }
            if (target.endpoint.endsWith('/down')) {
                const error = new Error('down');
                error.statusCode = 500;
                throw error;
            }
            return { ok: true };
        });
        assert.deepEqual(calls, [
            'https://push.example/ok',
            'https://push.example/gone',
            'https://push.example/down'
        ]);
        assert.equal(result.sent.length, 1);
        assert.equal(result.failed[0].action, 'prune');
        assert.equal(result.failed[1].action, 'mark-failed');
        assert.equal(failureAction({ statusCode: 404 }), 'prune');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('a saved workout asks push once and a push failure does not fail the save', async () => {
    const ctx = loadConfig();
    const calls = [];
    ctx.FitnessPush = {
        onWorkoutSaved: async (_client, item) => {
            calls.push(item.prs.map((pr) => pr.exercise_name));
            throw new Error('push down');
        }
    };
    ctx.FitnessWorkoutSync.enqueueFinish({
        sessionId: 'sess-pr',
        logs: [{
            exercise_name: 'Bench',
            exercise_id: 'bench',
            session_id: 'sess-pr',
            created_at: '2026-12-14T16:00:00.000Z',
            sets_data: [{ weight: 225, reps: 5 }],
            user_id: 'user-1'
        }],
        userId: 'user-1',
        queuedAt: 1,
        isRecovery: false
    });
    const client = {
        from() {
            return {
                select() { return this; },
                eq() { return this; },
                order() { return this; },
                limit() { return Promise.resolve({ data: [], error: null }); },
                insert() {
                    return {
                        select() {
                            return {
                                maybeSingle: async () => ({ data: null, error: { code: '42P01' } })
                            };
                        }
                    };
                }
            };
        }
    };
    const result = await ctx.FitnessWorkoutSync.flush(client);
    assert.equal(result.saved, 1);
    assert.equal(result.pending, 0);
    assert.equal(calls.length, 1);
    assert.equal(String(calls[0][0]), 'Bench');
});

test('the migration grants the new tables and does not touch existing ones', () => {
    const sql = readFileSync(new URL('../supabase/migrations/20261215000000_push_notifications.sql', import.meta.url), 'utf8');
    for (const table of ['push_subscriptions', 'push_prefs', 'push_log', 'push_runtime']) {
        assert.match(sql, new RegExp(`GRANT SELECT ON TABLE public\\.${table} TO anon;`));
        assert.match(sql, new RegExp(`GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\\.${table} TO authenticated, service_role;`));
        assert.match(sql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`));
    }
    assert.match(sql, /SECURITY DEFINER/);
    assert.match(sql, /push_secret_ok/);
    assert.doesNotMatch(sql, /CREATE EXTENSION/i);
    assert.doesNotMatch(sql, /pg_net|pg_cron/i);
    assert.doesNotMatch(sql, /ALTER TABLE public\.workout_logs/i);
    assert.doesNotMatch(sql, /service_role key/i);
});
