import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadWrapped() {
    const context = {
        console,
        URLSearchParams,
        Date,
        Math,
        JSON,
        parseInt,
        parseFloat,
        Number,
        String,
        Array,
        Object,
        Map,
        Set,
        Promise,
        Error
    };
    context.window = context;
    context.globalThis = context;
    vm.createContext(context);
    for (const file of ['js/social.js', 'js/exercise-library.js', 'js/wrapped.js']) {
        vm.runInContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context);
    }
    vm.runInContext('window.FitnessSocial = FitnessSocial; window.FitnessExerciseLibrary = FitnessExerciseLibrary;', context);
    return context;
}

function at(y, m, d, h = 10, min = 0) {
    return new Date(y, m, d, h, min, 0, 0).toISOString();
}

const EXERCISES = [
    { id: 'bench', name: 'Bench Press', muscle_group: 'Chest', secondary_muscles: ['Triceps', 'Shoulders'] },
    { id: 'curl', name: 'Barbell Curl', muscle_group: 'Biceps', secondary_muscles: 'Forearms' },
    { id: 'press', name: 'Overhead Press', muscle_group: 'Shoulders', secondary_muscles: [] },
    { id: 'lat', name: 'Lateral Raise', muscle_group: 'Shoulders' },
    { id: 'squat', name: 'Back Squat', muscle_group: 'Quads', secondary_muscles: ['Glutes', 'Hamstrings'] },
    { id: 'pu', name: 'Pull-Up', muscle_group: 'Back', is_bodyweight: true, weight_type: 'bodyweight' },
    { id: 'face', name: 'Face Pull', muscle_group: 'Shoulders', secondary_muscles: ['Back'] },
    { id: 'plank', name: 'Plank', muscle_group: 'Core', tracking_type: 'duration' },
    { id: 'bike', name: 'Assault Bike', muscle_group: 'Cardio' }
];

function fullLogs() {
    return [
        {
            created_at: at(2025, 11, 31, 18),
            exercise_name: 'Bench Press',
            exercise_id: 'bench',
            session_id: 'old',
            duration_seconds: 9999,
            protocol_name: 'Push',
            sets_data: [{ weight: 500, reps: 10 }]
        },
        {
            created_at: at(2026, 0, 5, 10),
            exercise_name: 'Bench Press',
            exercise_id: 'bench',
            session_id: 's1',
            duration_seconds: 3600,
            protocol_name: 'Push',
            sets_data: [
                { weight: 200, reps: 5 },
                { weight: 200, reps: 5 },
                { weight: 200, reps: 5, done: false }
            ]
        },
        {
            created_at: at(2026, 0, 5, 10, 1),
            exercise_name: 'Barbell Curl',
            exercise_id: 'curl',
            session_id: 's1',
            duration_seconds: 3600,
            protocol_name: 'Push',
            sets_data: [{ weight: 30, reps: 12 }, { weight: 30, reps: 10 }]
        },
        {
            created_at: at(2026, 0, 6, 10, 0),
            exercise_name: 'Overhead Press',
            exercise_id: 'press',
            duration_seconds: 1800,
            protocol_name: 'Push',
            sets_data: [{ weight: 95, reps: 8 }]
        },
        {
            created_at: at(2026, 0, 6, 10, 0) ,
            exercise_name: 'Lateral Raise',
            exercise_id: 'lat',
            duration_seconds: 1800,
            protocol_name: 'Push',
            sets_data: [{ weight: 20, reps: 12 }]
        },
        {
            created_at: at(2026, 0, 6, 10, 5),
            exercise_name: 'Back Squat',
            exercise_id: 'squat',
            session_id: 's4',
            duration_seconds: 2400,
            protocol_name: 'Legs',
            sets_data: [{ weight: 225, reps: 5 }, { weight: 245, reps: 3 }]
        },
        {
            created_at: at(2026, 0, 13, 11),
            exercise_name: 'Barbell Curl',
            exercise_id: 'curl',
            session_id: 's5',
            duration_seconds: null,
            protocol_name: 'Arms',
            sets_data: [{ weight: 35, reps: 10 }, { weight: 35, reps: 10 }, { weight: 35, reps: 10 }]
        },
        {
            created_at: at(2026, 0, 13, 11, 1),
            exercise_name: 'Face Pull',
            exercise_id: 'face',
            session_id: 's5',
            duration_seconds: null,
            protocol_name: 'Arms',
            sets_data: [{ weight: 50, reps: 12 }]
        },
        {
            created_at: at(2026, 0, 20, 9),
            exercise_name: 'Pull-Up',
            exercise_id: 'pu',
            session_id: 's6',
            duration_seconds: 1000,
            protocol_name: 'Pull',
            sets_data: [{ weight: 0, reps: 8 }, { weight: '', reps: 8 }]
        },
        {
            created_at: at(2026, 0, 20, 9, 1),
            exercise_name: 'Plank',
            exercise_id: 'plank',
            session_id: 's6',
            duration_seconds: 1000,
            protocol_name: 'Pull',
            sets_data: [{ weight: 0, reps: 600 }]
        },
        {
            created_at: at(2026, 2, 1, 12),
            exercise_name: 'Bench Press',
            exercise_id: 'bench',
            session_id: 's7',
            duration_seconds: 4000,
            protocol_name: 'Push',
            sets_data: JSON.stringify([{ weight: '225', reps: '3' }, { weight: 225, reps: 3 }, { weight: 225, reps: 3 }])
        },
        {
            created_at: 'not-a-date',
            exercise_name: 'Bench Press',
            exercise_id: 'bench',
            session_id: 'bad',
            sets_data: [{ weight: 100, reps: 100 }]
        },
        {
            created_at: at(2026, 2, 3, 12),
            exercise_name: 'Bench Press',
            exercise_id: 'bench',
            session_id: 'future',
            duration_seconds: 5000,
            sets_data: [{ weight: 315, reps: 5 }]
        }
    ];
}

// The second legacy log was written at the same minute as the press. Give it a 20s offset.
fullLogs;
function legacyPair(logs) {
    const lateral = logs.find(log => log.exercise_name === 'Lateral Raise');
    lateral.created_at = at(2026, 0, 6, 10, 0);
    const date = new Date(lateral.created_at);
    date.setSeconds(20);
    lateral.created_at = date.toISOString();
    return logs;
}

const NOW = new Date(2026, 2, 2, 15, 0, 0);

function fullInput(ctx) {
    const logs = legacyPair(fullLogs());
    return {
        logs,
        exercises: EXERCISES,
        userId: 'u1',
        now: NOW,
        athleteName: 'Bryan Anneler',
        prEvents: [
            { user_id: 'u1', exercise_name: 'Bench Press', weight: 225, previous_weight: 200, reps: 3, achieved_at: at(2026, 2, 1) },
            { user_id: 'u1', exercise_name: 'Back Squat', weight: 245, previous_weight: 225, reps: 3, achieved_at: at(2026, 0, 6) },
            { user_id: 'u1', exercise_name: 'Pull-Up', weight: 10, previous_weight: null, reps: 8, achieved_at: at(2026, 0, 20) },
            { user_id: 'other', exercise_name: 'Bench Press', weight: 405, previous_weight: 225, achieved_at: at(2026, 1, 1) }
        ],
        rankEvents: [
            { event_type: 'crown_change', metric: 'volume', previous_leader_id: 'other', new_leader_id: 'u1', created_at: at(2026, 0, 10) },
            { event_type: 'crown_change', metric: 'streak', previous_leader_id: 'u1', new_leader_id: 'other', created_at: at(2026, 1, 2) },
            { event_type: 'rank_change', metric: 'volume', user_id: 'u1', old_rank: 4, new_rank: 2, created_at: at(2026, 0, 20) },
            { event_type: 'rank_change', metric: 'sessions', user_id: 'u1', old_rank: 2, new_rank: 5, created_at: at(2026, 1, 1) },
            { event_type: 'season_open', metric: 'volume', new_leader_id: 'u1', created_at: at(2026, 0, 2) }
        ],
        likes: [
            { target_user_id: 'u1', actor_user_id: 'pal', context: 'volume', created_at: at(2026, 0, 11) },
            { target_user_id: 'u1', actor_user_id: 'u1', context: 'volume', created_at: at(2026, 0, 11) },
            { target_user_id: 'other', actor_user_id: 'pal', context: 'streak', created_at: at(2026, 0, 11) }
        ],
        comments: [
            { target_user_id: 'u1', author_user_id: 'pal', created_at: at(2026, 0, 12) },
            { target_user_id: 'u1', author_user_id: 'pal2', created_at: at(2026, 1, 2) }
        ]
    };
}

function keptLogs(logs, range) {
    return logs.filter(log => {
        const t = new Date(log.created_at).getTime();
        return !Number.isNaN(t) && t >= range.start.getTime() && t <= range.end.getTime();
    }).map(log => ({
        ...log,
        sets_data: typeof log.sets_data === 'string' ? JSON.parse(log.sets_data) : log.sets_data
    }));
}

test('full 2026 data matches session grouping, tonnage, and the roast cards', () => {
    const ctx = loadWrapped();
    const input = fullInput(ctx);
    const report = ctx.FitnessWrapped.compute(input);
    const range = ctx.FitnessWrapped.range(NOW);
    const kept = keptLogs(input.logs, range);
    const sessions = ctx.FitnessSocial.groupSessionsFromLogs(kept);

    assert.equal(report.sessions, sessions.length);
    assert.equal(report.sessions, 6);
    assert.equal(report.volumeRaw, kept.reduce((sum, log) => sum + ctx.FitnessSocial.logTonnage(log), 0));
    assert.equal(report.durationSeconds, sessions.reduce((sum, session) => sum + (Number(session.duration) || 0), 0));
    const rawDuration = kept.reduce((sum, log) => sum + (Number(log.duration_seconds) || 0), 0);
    assert.ok(report.durationSeconds < rawDuration, 'shared session timers are not summed per exercise');
    assert.equal(report.durationKnown, true);
    assert.equal(report.gymDays, 5);
    assert.equal(report.setCount, kept.reduce((sum, log) => sum + ctx.FitnessSocial.logSetCount(log), 0));
    assert.equal(report.spam.name, 'Barbell Curl');
    assert.equal(report.spam.reps, 52);
    assert.equal(report.spam.line, 'Did 52 curls');
    assert.equal(report.reps, 127);
    assert.equal(report.muscle.groups.push.sets, 8);
    assert.equal(report.muscle.groups.pull.sets, 7.5);
    assert.equal(report.muscle.groups.legs.sets, 2);
    assert.equal(report.muscle.most.id, 'push');
    assert.equal(report.muscle.legsAreNeglected, true);
    assert.equal(report.muscle.avoidedLegDays, 4);
    assert.match(report.muscle.line, /Avoided 4 leg days/);
    assert.equal(report.dayStreak, 2);
    assert.equal(report.weekStreak, 3);
    assert.equal(report.ghost.days, 39);
    assert.equal(report.busiestWeekday.name, 'Tuesday');
    assert.equal(report.busiestMonth.name, 'January');
    assert.equal(report.prs.count, 3);
    assert.equal(report.prs.biggestJump.delta, 25);
    assert.equal(report.prs.biggestJump.exerciseName, 'Bench Press');
    assert.equal(report.arena.crownsStolen, 1);
    assert.equal(report.arena.crownsLost, 1);
    assert.equal(report.arena.climbs, 1);
    assert.equal(report.arena.bestClimb.oldRank, 4);
    assert.equal(report.arena.bestClimb.newRank, 2);
    assert.equal(report.arena.hypeLikes, 1);
    assert.equal(report.arena.hypeComments, 2);
    assert.equal(report.firstName, 'Bryan');
    assert.match(report.volumeTale.primary, /Ford F-150/);
    assert.match(report.card.closer, /legs/i);
    assert.doesNotMatch(report.card.closer, /cardio/i);
    assert.equal(report.card.rows.some(row => /cardio/i.test(`${row.label} ${row.value}`)), false);
    assert.ok(report.card.rows.every(row => row.icon));
    assert.equal(report.volumeTale.silhouette, 'truck');
    assert.equal(String(report.slides.find(slide => slide.id === 'volume').art), 'truck');
    assert.equal(String(report.slides.find(slide => slide.id === 'muscles').art), 'chart');

    const ids = [...report.slides].map(slide => String(slide.id));
    assert.deepEqual(ids, ['intro', 'days', 'volume', 'spam', 'muscles', 'streak', 'prs', 'arena', 'receipt']);
    const ghost = report.slides.find(slide => slide.id === 'streak');
    assert.equal(ghost.stat, '39');
    assert.match(ghost.unit, /ghost/i);
    assert.equal(report.slides.at(-1).kind, 'receipt');
    assert.equal(report.slides.at(-1).card.volumeLabel, report.volumeLabel);
});

test('sparse logs and zero arena skip the rivalry card', () => {
    const ctx = loadWrapped();
    const report = ctx.FitnessWrapped.compute({
        now: new Date(2026, 5, 1),
        athleteName: 'Sam',
        userId: 'u1',
        exercises: EXERCISES,
        logs: [
            {
                created_at: at(2026, 3, 2),
                exercise_name: 'Bench Press',
                exercise_id: 'bench',
                session_id: 'a',
                duration_seconds: null,
                sets_data: [{ weight: 135, reps: 8 }]
            },
            {
                created_at: at(2026, 3, 4),
                exercise_name: 'Bench Press',
                exercise_id: 'bench',
                session_id: 'b',
                sets_data: [{ weight: 135, reps: 6 }]
            }
        ],
        prEvents: [],
        rankEvents: [],
        likes: [],
        comments: []
    });
    assert.equal(report.sparse, true);
    assert.equal(report.sessions, 2);
    assert.equal(report.durationKnown, false);
    assert.equal(report.arena.active, false);
    assert.equal(report.prs.count, 0);
    const ids = report.slides.map(slide => slide.id);
    assert.equal(ids.includes('arena'), false);
    assert.equal(ids.includes('cardio'), false);
    assert.equal(ids.includes('prs'), true);
    assert.match(report.slides.find(slide => slide.id === 'days').detail, /Timer was off/);
    assert.match(report.card.closer, /Short season/);
    assert.doesNotMatch(report.card.closer, /cardio/i);
    assert.ok(report.muscle.avoidedLegDays <= report.trainingDays);
    assert.ok(report.muscle.avoidedLegDays < 10);
});

test('legs-only training roasts the missing push work', () => {
    const ctx = loadWrapped();
    const report = ctx.FitnessWrapped.compute({
        now: new Date(2026, 3, 8),
        userId: 'u1',
        exercises: EXERCISES,
        logs: [1, 3, 5].map(day => ({
            created_at: at(2026, 2, day),
            exercise_name: 'Back Squat',
            exercise_id: 'squat',
            session_id: `leg-${day}`,
            duration_seconds: 2000,
            sets_data: [{ weight: 225, reps: 5 }, { weight: 245, reps: 3 }]
        })),
        prEvents: [],
        rankEvents: [],
        likes: [],
        comments: []
    });
    assert.equal(report.muscle.legsAreNeglected, false);
    assert.equal(report.muscle.most.id, 'legs');
    assert.match(report.muscle.line, /Push took the year off/);
    assert.doesNotMatch(report.card.closer, /cardio/i);
});

test('bike logs do not grow a cardio slide or receipt row', () => {
    const ctx = loadWrapped();
    const logs = [0, 1, 2, 3].map(day => ({
        created_at: at(2026, 4, 4 + day),
        exercise_name: 'Assault Bike',
        exercise_id: 'bike',
        session_id: `c${day}`,
        duration_seconds: 1200,
        sets_data: [{ weight: 0, reps: 1 }]
    }));
    logs.push({
        created_at: at(2026, 4, 10),
        exercise_name: 'Bench Press',
        exercise_id: 'bench',
        session_id: 'push',
        duration_seconds: 1800,
        sets_data: [{ weight: 185, reps: 5 }]
    });
    const report = ctx.FitnessWrapped.compute({
        now: new Date(2026, 4, 11),
        exercises: EXERCISES,
        logs,
        userId: 'u1',
        prEvents: null,
        rankEvents: null,
        likes: null,
        comments: null
    });
    assert.equal(report.prs, null);
    assert.equal(report.arena, null);
    const ids = [...report.slides].map(slide => String(slide.id));
    assert.equal(ids.includes('cardio'), false);
    assert.equal(ids.includes('prs'), false);
    assert.equal(ids.includes('arena'), false);
    assert.equal(report.card.rows.some(row => /cardio/i.test(`${row.label} ${row.value}`)), false);
    assert.doesNotMatch(report.card.closer, /cardio/i);
    assert.equal(report.muscle.most.id, 'push');
});

test('bodyweight-only training moves zero pounds', () => {
    const ctx = loadWrapped();
    const report = ctx.FitnessWrapped.compute({
        now: new Date(2026, 6, 1),
        exercises: EXERCISES,
        logs: [{
            created_at: at(2026, 5, 2),
            exercise_name: 'Pull-Up',
            exercise_id: 'pu',
            session_id: 'bw',
            duration_seconds: 600,
            sets_data: [{ weight: '', reps: 10 }, { weight: 0, reps: 8 }]
        }]
    });
    assert.equal(report.volumeRaw, 0);
    assert.equal(report.bodyweightOnly, true);
    assert.equal(report.reps, 18);
    assert.match(`${report.volumeTale.primary} ${report.volumeTale.secondary}`, /plates|bodyweight|bar/i);
});

test('per-side weight is not doubled, matching recap tonnage', () => {
    const ctx = loadWrapped();
    const sets = [{ weight: 30, reps: 10 }];
    const report = ctx.FitnessWrapped.compute({
        now: new Date(2026, 1, 2),
        exercises: [{ id: 'db', name: 'Dumbbell Press', muscle_group: 'Chest', weight_type: 'per_side' }],
        logs: [{
            created_at: at(2026, 1, 1),
            exercise_name: 'Dumbbell Press',
            exercise_id: 'db',
            session_id: 'db1',
            sets_data: sets
        }]
    });
    assert.equal(report.volumeRaw, ctx.FitnessSocial.setLoad(sets[0]));
    assert.equal(report.volumeRaw, 300);
});

test('an empty year still renders a receipt', () => {
    const ctx = loadWrapped();
    const report = ctx.FitnessWrapped.compute({
        now: new Date(2026, 11, 31, 20),
        logs: [],
        exercises: [],
        prEvents: [],
        rankEvents: [],
        likes: [],
        comments: []
    });
    assert.equal(report.sessions, 0);
    assert.equal(report.slides.map(slide => slide.id).join(','), 'intro,empty,receipt');
    assert.match(report.card.closer, /2027/);
});

test('the New Year gate and preview param', () => {
    const ctx = loadWrapped();
    const gate = ctx.FitnessWrapped;
    const closed = { search: '', hash: '' };
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12, 18), closed), false);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 30, 23, 59, 59), closed), false);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 31, 0, 0, 0), closed), true);
    assert.equal(gate.shouldShowEntry(new Date(2027, 0, 15, 23, 59), closed), true);
    assert.equal(gate.shouldShowEntry(new Date(2027, 0, 16, 0, 0, 1), closed), false);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '?preview_wrapped=1', hash: '' }), true);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '?x=1&preview_wrapped=1', hash: '' }), true);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '?preview_wrapped=0', hash: '' }), false);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '', hash: '#preview_wrapped' }), true);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '', hash: '#preview_wrapped=1' }), true);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '', hash: '#type=recovery&preview_wrapped=1' }), true);
    assert.equal(gate.shouldShowEntry(new Date(2026, 11, 12), { search: '', hash: '#type=recovery' }), false);
    assert.equal(gate.withPreview('today.html', closed), 'today.html');
    assert.equal(gate.withPreview('today.html', { search: '?preview_wrapped=1', hash: '' }), 'today.html?preview_wrapped=1');
    assert.equal(gate.withPreview('today.html?x=1', { search: '?preview_wrapped=1', hash: '' }), 'today.html?x=1&preview_wrapped=1');
    assert.equal(gate.withPreview('index.html', { search: '', hash: '#preview_wrapped' }), 'index.html?preview_wrapped=1');
    assert.equal(gate.withPreview('today.html?preview_wrapped=1', { search: '?preview_wrapped=1', hash: '' }), 'today.html?preview_wrapped=1');
    assert.equal(gate.withPreview('today.html#section', { search: '?preview_wrapped=1', hash: '' }), 'today.html?preview_wrapped=1#section');
});

test('90,000 pounds is mammoths and F-150s', () => {
    const ctx = loadWrapped();
    const tale = ctx.FitnessWrapped.volumeTale(90000);
    assert.equal(tale.silhouette, 'mammoth');
    assert.match(tale.primary, /4\.5 woolly mammoths/);
    assert.match(tale.secondary, /18 Ford F-150s/);
    const zero = ctx.FitnessWrapped.volumeTale(0);
    assert.match(`${zero.primary} ${zero.secondary}`, /plates|bodyweight/i);
});

test('load paginates logs and treats a missing arena table as no rivalry card', async () => {
    const ctx = loadWrapped();
    const logs = Array.from({ length: 1001 }, (_, index) => ({
        user_id: 'u1',
        created_at: at(2026, 0, 15, 8, index % 50),
        exercise_name: 'Bench Press',
        exercise_id: 'bench',
        session_id: `p${index}`,
        duration_seconds: 60,
        sets_data: [{ weight: 100, reps: 10 }]
    }));
    const tables = {
        workout_logs: logs,
        exercises: EXERCISES,
        arena_pr_events: [],
        arena_rank_events: 'missing',
        arena_likes: 'missing',
        arena_comments: 'missing'
    };
    const client = fakeClient(tables);
    const result = await ctx.FitnessWrapped.load(client, 'u1', {
        now: new Date(2026, 0, 20),
        athleteName: 'Bryan'
    });
    assert.equal(result.error, null);
    assert.equal(result.report.sessions, 1001);
    assert.equal(result.report.volumeRaw, 1001 * 1000);
    assert.equal(result.report.prs.count, 0);
    assert.equal(result.report.arena, null);
    assert.equal(result.report.slides.some(slide => slide.id === 'arena'), false);
});

test('a workout query failure does not invent a zero year', async () => {
    const ctx = loadWrapped();
    const client = fakeClient({ workout_logs: 'error', exercises: [] });
    const result = await ctx.FitnessWrapped.load(client, 'u1', { now: new Date(2026, 5, 1) });
    assert.ok(result.error);
    assert.equal(result.report, null);
});

function fakeClient(tables) {
    return {
        from(name) {
            const state = { filters: [] };
            const api = {
                select() { return api; },
                eq(col, val) { state.filters.push(row => row[col] === val); return api; },
                gte(col, val) { state.filters.push(row => String(row[col]) >= String(val)); return api; },
                lte(col, val) { state.filters.push(row => String(row[col]) <= String(val)); return api; },
                or() { return api; },
                order() { return api; },
                range(from, to) {
                    return Promise.resolve(run(from, to));
                },
                then(onFulfilled, onRejected) {
                    return Promise.resolve(run(0, Number.MAX_SAFE_INTEGER)).then(onFulfilled, onRejected);
                }
            };
            function run(from, to) {
                const rows = tables[name];
                if (rows === 'missing') {
                    return { data: null, error: { code: '42P01', message: 'relation does not exist' } };
                }
                if (rows === 'error') {
                    return { data: null, error: { code: '500', message: 'boom' } };
                }
                let list = rows || [];
                state.filters.forEach(fn => { list = list.filter(fn); });
                const end = Number.isFinite(to) ? to + 1 : list.length;
                return { data: list.slice(from, end), error: null };
            }
            return api;
        }
    };
}
