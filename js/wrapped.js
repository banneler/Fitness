/**
 * BA Fitness Wrapped 2026.
 *
 * Numbers come from the same helpers as recaps and the tracker:
 * FitnessSocial.setLoad / logTonnage / logSetCount / groupSessionsFromLogs.
 * Unilateral (per_side) weight is not doubled — the app stores one side and
 * the recap multiplies that stored weight by reps.
 *
 * The entry point stays hidden until Dec 31, 2026 local time, through
 * Jan 15, 2027. ?preview_wrapped=1 or #preview_wrapped opens it early.
 */
(function () {
    const YEAR = 2026;
    const F150_LBS = 5000;
    const ROLLUP = [
        { id: 'push', label: 'Push', muscles: ['chest', 'shoulders', 'triceps', 'push'] },
        { id: 'pull', label: 'Pull', muscles: ['back', 'biceps', 'forearms', 'pull', 'lats'] },
        { id: 'legs', label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'hips', 'legs', 'quadriceps'] }
    ];
    const CARDIO_MUSCLES = ['cardio', 'conditioning'];
    const CARDIO_NAME = /\b(run|running|jog|jogging|rower|rowing|bike|biking|cycle|cycling|treadmill|elliptical|stairmaster|stair climber|cardio|sprint|swimming|swim|assault bike|ski erg|echo bike)\b/i;
    const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    function social() {
        if (typeof FitnessSocial !== 'undefined') return FitnessSocial;
        throw new Error('FitnessSocial is required for Wrapped');
    }

    function formatInt(num) {
        const n = Math.max(0, Math.trunc(Number(num) || 0));
        return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function formatSigned(num) {
        const n = Math.round(Number(num) || 0);
        const body = formatInt(Math.abs(n));
        return n >= 0 ? `+${body}` : `-${body}`;
    }

    function ordinal(n) {
        const v = Math.trunc(Number(n) || 0);
        const mod100 = v % 100;
        if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
        const mod10 = v % 10;
        if (mod10 === 1) return `${v}st`;
        if (mod10 === 2) return `${v}nd`;
        if (mod10 === 3) return `${v}rd`;
        return `${v}th`;
    }

    function metricLabel(metric) {
        if (metric === 'volume') return 'Volume';
        if (metric === 'sessions') return 'Consistency';
        if (metric === 'streak') return 'Streak';
        return 'the board';
    }

    function dateKeyFromDate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function dateKey(value) {
        if (value instanceof Date) {
            if (Number.isNaN(value.getTime())) return null;
            return dateKeyFromDate(value);
        }
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return null;
        return dateKeyFromDate(date);
    }

    function daysBetween(a, b) {
        const [ay, am, ad] = a.split('-').map(Number);
        const [by, bm, bd] = b.split('-').map(Number);
        return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
    }

    function prettyDate(key) {
        if (!key) return '';
        const parts = key.split('-').map(Number);
        return `${MONTHS_SHORT[parts[1] - 1]} ${parts[2]}`;
    }

    function formatDuration(seconds) {
        const total = Math.max(0, Math.round(Number(seconds) || 0));
        if (!total) return null;
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        if (h <= 0) return `${m} min`;
        if (m === 0) return `${h}h`;
        return `${h}h ${m}m`;
    }

    function asSets(raw) {
        let value = raw;
        if (typeof value === 'string') {
            try { value = JSON.parse(value); } catch (e) { return []; }
        }
        if (!Array.isArray(value)) return [];
        return value.filter(set => set && typeof set === 'object');
    }

    function normalizeMuscle(name) {
        return String(name || '').trim().toLowerCase();
    }

    function secondaryList(exercise) {
        const raw = exercise && exercise.secondary_muscles;
        if (!raw) return [];
        if (Array.isArray(raw)) return raw.map(normalizeMuscle).filter(Boolean);
        if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (!trimmed) return [];
            if (trimmed.startsWith('[')) {
                try { return secondaryList({ secondary_muscles: JSON.parse(trimmed) }); } catch (e) { /* comma list */ }
            }
            return trimmed.split(/[,/|]/).map(normalizeMuscle).filter(Boolean);
        }
        return [];
    }

    function findExercise(library, log) {
        if (typeof FitnessExerciseLibrary !== 'undefined') {
            return FitnessExerciseLibrary.findForLog(library, log);
        }
        if (!log) return null;
        if (log.exercise_id) {
            const byId = (library || []).find(exercise => exercise.id === log.exercise_id);
            if (byId) return byId;
        }
        if (!log.exercise_name) return null;
        const norm = log.exercise_name.trim().toLowerCase();
        return (library || []).find(exercise => String(exercise.name || '').trim().toLowerCase() === norm) || null;
    }

    function isTimed(exercise) {
        const tracking = String(exercise && exercise.tracking_type || '').toLowerCase();
        return tracking === 'duration' || tracking === 'time' || tracking === 'timed';
    }

    function rollupFor(muscle) {
        const key = normalizeMuscle(muscle);
        if (!key) return null;
        if (CARDIO_MUSCLES.includes(key)) return 'cardio';
        const hit = ROLLUP.find(group => group.muscles.includes(key));
        return hit ? hit.id : null;
    }

    function isCardio(exercise, log) {
        const muscle = normalizeMuscle(exercise && exercise.muscle_group);
        if (CARDIO_MUSCLES.includes(muscle)) return true;
        if (muscle) return false;
        return CARDIO_NAME.test(log && log.exercise_name || '');
    }

    function shortName(name) {
        const cleaned = String(name || 'that lift')
            .replace(/^(barbell|dumbbell|dumbell|db|bb|cable|machine|ez[- ]bar|smith)\s+/i, '')
            .trim();
        return cleaned || String(name || 'that lift');
    }

    function firstName(name) {
        const part = String(name || '').trim().split(/\s+/)[0];
        return part || 'Athlete';
    }

    function spamLine(name, reps) {
        const n = formatInt(reps);
        const short = shortName(name);
        if (/curl/i.test(short)) return `Did ${n} curls`;
        return `Did ${n} reps of ${short}`;
    }

    function spamRoast(name) {
        const n = String(name || '').toLowerCase();
        if (n.includes('curl')) return 'Your elbows filed a complaint. Denied.';
        if (n.includes('bench')) return 'The bench has seen things. It wants a raise.';
        if (n.includes('squat')) return 'Legs actually got invited. Rare air.';
        if (n.includes('deadlift')) return 'The bar is still mad about it.';
        if (n.includes('row')) return 'Your back did the heavy lifting. Emotionally, too.';
        if (n.includes('press') || n.includes('shoulder')) return 'Overhead, and somehow still talking.';
        if (n.includes('pull')) return 'Gravity took the L.';
        return 'Same lift, new year, zero shame.';
    }

    function longestStepRun(sortedKeys, stepDays) {
        if (!sortedKeys.length) return 0;
        let best = 1;
        let run = 1;
        for (let i = 1; i < sortedKeys.length; i++) {
            const gap = daysBetween(sortedKeys[i - 1], sortedKeys[i]);
            if (gap === stepDays) {
                run += 1;
                if (run > best) best = run;
            } else if (gap !== 0) {
                run = 1;
            }
        }
        return best;
    }

    function weekStartKey(key) {
        const [y, m, d] = key.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        const offset = (date.getDay() + 6) % 7;
        date.setDate(date.getDate() - offset);
        return dateKeyFromDate(date);
    }

    function emptyGroup(id, label) {
        return { id, label, sets: 0, volume: 0, days: new Set() };
    }

    function previewLocation(loc) {
        if (!loc) {
            if (typeof window !== 'undefined' && window.location) return window.location;
            return { search: '', hash: '' };
        }
        return loc;
    }

    function isMissingTable(error) {
        if (!error) return false;
        const code = String(error.code || '');
        const msg = `${error.message || ''} ${error.details || ''} ${error.hint || ''}`;
        return code === '42P01' || code === 'PGRST205' || /schema cache|does not exist|could not find the table/i.test(msg);
    }

    const api = {
        YEAR,
        F150_LBS,

        isPreview(loc) {
            const source = previewLocation(loc);
            const search = String(source.search || '');
            const hash = String(source.hash || '');
            const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
            if (params.get('preview_wrapped') === '1') return true;
            const raw = hash.replace(/^#/, '');
            if (!raw) return false;
            return raw.split('&').some(part => part === 'preview_wrapped' || part === 'preview_wrapped=1');
        },

        isRolloutOpen(now) {
            const date = now instanceof Date ? now : new Date(now || Date.now());
            const start = new Date(YEAR, 11, 31, 0, 0, 0, 0);
            const end = new Date(YEAR + 1, 0, 16, 0, 0, 0, 0);
            return date >= start && date < end;
        },

        shouldShowEntry(now, loc) {
            return this.isRolloutOpen(now) || this.isPreview(loc);
        },

        withPreview(path, loc) {
            const target = String(path || '');
            if (!this.isPreview(loc)) return target;
            const hashIdx = target.indexOf('#');
            const hash = hashIdx >= 0 ? target.slice(hashIdx) : '';
            const base = hashIdx >= 0 ? target.slice(0, hashIdx) : target;
            if (/[?&]preview_wrapped=1(?:&|$)/.test(base)) return target;
            const join = base.includes('?') ? '&' : '?';
            return `${base}${join}preview_wrapped=1${hash}`;
        },

        range(now) {
            const date = now instanceof Date ? now : new Date(now || Date.now());
            const start = new Date(YEAR, 0, 1, 0, 0, 0, 0);
            const yearEnd = new Date(YEAR, 11, 31, 23, 59, 59, 999);
            let end = date.getTime() < yearEnd.getTime() ? date : yearEnd;
            if (end.getTime() < start.getTime()) end = start;
            return { start, end };
        },

        volumeTale(lbs) {
            const n = Math.max(0, Math.round(Number(lbs) || 0));
            if (n <= 0) {
                return {
                    primary: 'The plates never left the tree.',
                    secondary: 'Bodyweight season. The bar is taking this personally.',
                    count: 0,
                    unit: null
                };
            }
            if (n < 350) {
                return {
                    primary: 'Not even one llama.',
                    secondary: 'The warm-up plates have had louder years.',
                    count: 0,
                    unit: 'llamas'
                };
            }
            const options = [
                { lbs: 20000, one: 'woolly mammoth', many: 'woolly mammoths' },
                { lbs: 12000, one: 'African elephant', many: 'African elephants' },
                { lbs: F150_LBS, one: 'Ford F-150', many: 'Ford F-150s' },
                { lbs: 1600, one: 'moose', many: 'moose' },
                { lbs: 350, one: 'llama', many: 'llamas' }
            ];
            const top = options.find(option => n / option.lbs >= 1) || options[options.length - 1];
            const count = n / top.lbs;
            const rounded = count >= 10 ? Math.round(count) : Math.round(count * 10) / 10;
            const noun = rounded === 1 ? top.one : top.many;
            let secondary = 'The zoo called. They want a cut.';
            if (top.lbs === F150_LBS) {
                secondary = 'The parking lot is nervous.';
            } else if (n >= F150_LBS) {
                const trucks = Math.max(1, Math.round(n / F150_LBS));
                secondary = `About ${formatInt(trucks)} Ford F-150${trucks === 1 ? '' : 's'}. The parking lot is nervous.`;
            } else if (top.lbs === 350) {
                secondary = rounded < 2 ? 'One llama. It looks unimpressed.' : 'The llamas remain unimpressed.';
            }
            return {
                primary: `That's ${rounded} ${noun}.`,
                secondary,
                count: rounded,
                unit: top.many
            };
        },

        isMissingTable,

        compute(input) {
            const source = input || {};
            const now = source.now instanceof Date ? source.now : new Date(source.now || Date.now());
            const { start, end } = this.range(now);
            const startMs = start.getTime();
            const endMs = end.getTime();
            const userId = source.userId || null;
            const athleteName = String(source.athleteName || '').trim() || 'Athlete';
            const library = source.exercises || [];
            const helpers = social();

            const inWindow = (iso) => {
                const t = new Date(iso).getTime();
                return !Number.isNaN(t) && t >= startMs && t <= endMs;
            };

            const normalized = (source.logs || []).filter(log => log && inWindow(log.created_at)).map(log => ({
                ...log,
                sets_data: asSets(log.sets_data)
            }));

            const sessions = helpers.groupSessionsFromLogs(normalized);
            let volumeRaw = 0;
            let setCount = 0;
            let repCount = 0;
            const byExercise = new Map();
            const groups = {
                push: emptyGroup('push', 'Push'),
                pull: emptyGroup('pull', 'Pull'),
                legs: emptyGroup('legs', 'Legs'),
                core: emptyGroup('core', 'Core')
            };
            const cardioDates = new Set();
            let cardioSets = 0;
            const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
            const monthCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

            normalized.forEach(log => {
                const exercise = findExercise(library, log);
                const timed = isTimed(exercise);
                const cardio = isCardio(exercise, log);
                const key = dateKey(log.created_at);
                let logReps = 0;
                (log.sets_data || []).forEach(set => {
                    if (!set || set.done === false) return;
                    const reps = parseInt(set.reps, 10) || 0;
                    if (!timed && reps > 0) {
                        repCount += reps;
                        logReps += reps;
                    }
                });
                const load = helpers.logTonnage(log);
                const sets = helpers.logSetCount(log);
                volumeRaw += load;
                setCount += sets;
                if (cardio && sets > 0 && key) {
                    cardioSets += sets;
                    cardioDates.add(key);
                }
                const name = (log.exercise_name || 'Exercise').trim() || 'Exercise';
                if (!timed && logReps > 0) {
                    const bucket = byExercise.get(name) || { name, reps: 0, sets: 0 };
                    bucket.reps += logReps;
                    bucket.sets += sets;
                    byExercise.set(name, bucket);
                }
                if (sets > 0 && key && !helpers.isRecoveryLog(log)) {
                    const primary = exercise && exercise.muscle_group;
                    const primaryRoll = cardio ? 'cardio' : rollupFor(primary);
                    const seen = new Set();
                    const credit = (roll, amount, volume) => {
                        if (!roll || roll === 'cardio' || !groups[roll] || seen.has(roll)) return;
                        seen.add(roll);
                        groups[roll].sets += amount;
                        groups[roll].volume += volume;
                        groups[roll].days.add(key);
                    };
                    if (primaryRoll && primaryRoll !== 'cardio') credit(primaryRoll, sets, load);
                    else if (normalizeMuscle(primary) === 'core' || normalizeMuscle(primary) === 'abs') {
                        groups.core.sets += sets;
                        groups.core.volume += load;
                        groups.core.days.add(key);
                    }
                    secondaryList(exercise).forEach(muscle => {
                        if (normalizeMuscle(muscle) === normalizeMuscle(primary)) return;
                        if (normalizeMuscle(muscle) === 'core' || normalizeMuscle(muscle) === 'abs') {
                            groups.core.sets += sets * 0.5;
                            groups.core.days.add(key);
                            return;
                        }
                        credit(rollupFor(muscle), sets * 0.5, 0);
                    });
                }
            });

            sessions.forEach(session => {
                const key = dateKey(session.startTime);
                if (!key) return;
                const [y, m, d] = key.split('-').map(Number);
                const date = new Date(y, m - 1, d);
                weekdayCounts[date.getDay()] += 1;
                monthCounts[date.getMonth()] += 1;
            });

            const gymDates = [];
            const trainingDates = [];
            sessions.forEach(session => {
                const key = dateKey(session.startTime);
                if (!key) return;
                if (!gymDates.includes(key)) gymDates.push(key);
                if (!session.isRecovery && !trainingDates.includes(key)) trainingDates.push(key);
            });
            gymDates.sort();
            trainingDates.sort();

            const recoverySessions = sessions.filter(session => session.isRecovery).length;
            const durationSeconds = sessions.reduce((sum, session) => sum + (Number(session.duration) || 0), 0);
            const timedSessions = sessions.filter(session => (Number(session.duration) || 0) > 0).length;
            const durationKnown = sessions.length > 0 && timedSessions / sessions.length >= 0.5;

            let spam = null;
            byExercise.forEach(bucket => {
                if (!spam || bucket.reps > spam.reps || (bucket.reps === spam.reps && bucket.sets > spam.sets)) {
                    spam = bucket;
                }
            });
            if (spam) {
                spam = {
                    name: spam.name,
                    reps: spam.reps,
                    sets: spam.sets,
                    line: spamLine(spam.name, spam.reps),
                    roast: spamRoast(spam.name)
                };
            }

            const bigThree = ['push', 'pull', 'legs'].map(id => ({
                id,
                label: groups[id].label,
                sets: groups[id].sets,
                volume: groups[id].volume,
                days: groups[id].days.size
            }));
            const trainedBig = bigThree.reduce((sum, group) => sum + group.sets, 0);
            let muscle = null;
            if (trainedBig > 0 || groups.core.sets > 0) {
                const maxSets = Math.max(...bigThree.map(group => group.sets));
                const minSets = Math.min(...bigThree.map(group => group.sets));
                const balanced = trainedBig > 0 && maxSets === minSets && maxSets > 0;
                const candidates = bigThree.filter(group => group.sets === minSets);
                const neglected = balanced ? null : (candidates.find(group => group.id === 'legs') || candidates[0]);
                const mostPool = bigThree.concat([{
                    id: 'core',
                    label: 'Core',
                    sets: groups.core.sets,
                    volume: groups.core.volume,
                    days: groups.core.days.size
                }]).filter(group => group.sets > 0);
                mostPool.sort((a, b) => b.sets - a.sets || b.volume - a.volume);
                const most = mostPool[0] || null;
                const legDays = groups.legs.days.size;
                const avoidedLegDays = Math.max(0, trainingDates.length - legDays);
                const legsAreNeglected = !!(neglected && neglected.id === 'legs');
                let line = 'The split was a suggestion, apparently.';
                if (balanced) {
                    line = 'Suspiciously balanced. Did you read a program?';
                } else if (legsAreNeglected) {
                    line = avoidedLegDays > 0
                        ? `Avoided ${formatInt(avoidedLegDays)} leg day${avoidedLegDays === 1 ? '' : 's'}.`
                        : 'Legs showed up light. The squat rack noticed.';
                } else if (neglected && neglected.id === 'push') {
                    line = `Push took the year off. ${most ? most.label : 'Everything else'} has been carrying the group chat.`;
                } else if (neglected && neglected.id === 'pull') {
                    line = 'Back and biceps filed a missing-person report.';
                }
                muscle = {
                    most,
                    neglected,
                    balanced,
                    legsAreNeglected,
                    avoidedLegDays,
                    legDays,
                    line,
                    groups: {
                        push: bigThree[0],
                        pull: bigThree[1],
                        legs: bigThree[2],
                        core: { id: 'core', label: 'Core', sets: groups.core.sets, volume: groups.core.volume, days: groups.core.days.size }
                    }
                };
            }

            const cardioSessions = cardioDates.size;
            const owes = sessions.length > 0 && (cardioSessions === 0 || (cardioSessions < 3 && cardioSessions / sessions.length < 0.1));
            const cardio = {
                sessions: cardioSessions,
                sets: cardioSets,
                owes,
                tiny: owes && cardioSessions > 0,
                headline: cardioSessions === 0 ? 'Owes us cardio' : (owes ? 'Cardio left on read' : 'You actually did cardio'),
                roast: cardioSessions === 0
                    ? 'Heart rate stayed in the group chat.'
                    : (owes
                        ? `${cardioSessions} session${cardioSessions === 1 ? '' : 's'}. That's a warm-up with extra steps.`
                        : `${cardioSessions} session${cardioSessions === 1 ? '' : 's'}. The treadmill is shook.`)
            };

            const dayStreak = longestStepRun(gymDates, 1);
            const weekKeys = [...new Set(gymDates.map(weekStartKey))].sort();
            const weekStreak = longestStepRun(weekKeys, 7);
            const windowStart = dateKey(start);
            const windowEnd = dateKey(end);
            const points = [...new Set([windowStart, ...gymDates, windowEnd].filter(Boolean))].sort();
            let ghost = { days: 0, from: null, to: null, label: '' };
            for (let i = 1; i < points.length; i++) {
                const missed = daysBetween(points[i - 1], points[i]) - 1;
                if (missed > ghost.days) {
                    const fromDate = points[i - 1].split('-').map(Number);
                    const startGhost = new Date(fromDate[0], fromDate[1] - 1, fromDate[2] + 1);
                    const toDate = points[i].split('-').map(Number);
                    const endGhost = new Date(toDate[0], toDate[1] - 1, toDate[2] - 1);
                    ghost = {
                        days: missed,
                        from: dateKeyFromDate(startGhost),
                        to: dateKeyFromDate(endGhost),
                        label: `${prettyDate(dateKeyFromDate(startGhost))} – ${prettyDate(dateKeyFromDate(endGhost))}`
                    };
                }
            }

            let busiestWeekday = null;
            weekdayCounts.forEach((count, index) => {
                if (!busiestWeekday || count > busiestWeekday.sessions) {
                    busiestWeekday = { name: WEEKDAYS[index], sessions: count };
                }
            });
            if (!busiestWeekday || busiestWeekday.sessions <= 0) busiestWeekday = null;
            let busiestMonth = null;
            monthCounts.forEach((count, index) => {
                if (!busiestMonth || count > busiestMonth.sessions) {
                    busiestMonth = { name: MONTHS[index], sessions: count };
                }
            });
            if (!busiestMonth || busiestMonth.sessions <= 0) busiestMonth = null;

            const prs = buildPrs(source.prEvents, userId, inWindow);
            const arena = buildArena(source, userId, inWindow);
            const volumeDisplayed = Math.trunc(volumeRaw);
            const tale = this.volumeTale(volumeDisplayed);
            const recoveryRatio = sessions.length ? recoverySessions / sessions.length : 0;

            const report = {
                year: YEAR,
                athleteName,
                firstName: firstName(athleteName),
                generatedThrough: windowEnd,
                sessions: sessions.length,
                gymDays: gymDates.length,
                trainingDays: trainingDates.length,
                setCount,
                reps: repCount,
                exerciseCount: byExercise.size,
                volumeRaw,
                volume: volumeDisplayed,
                volumeLabel: formatInt(volumeDisplayed),
                volumeTale: tale,
                bodyweightOnly: setCount > 0 && volumeRaw === 0,
                durationSeconds,
                durationLabel: formatDuration(durationSeconds),
                durationKnown,
                timedSessions,
                untimedSessions: sessions.length - timedSessions,
                recoverySessions,
                recoveryRatio,
                recoveryLine: recoverySessions >= 3 && recoveryRatio >= 0.35
                    ? `${recoverySessions} sessions were recovery. The ego stayed in the car.`
                    : '',
                sparse: sessions.length > 0 && sessions.length < 5,
                spam,
                muscle,
                cardio: sessions.length ? cardio : {
                    sessions: 0,
                    sets: 0,
                    owes: false,
                    tiny: false,
                    headline: 'Cardio can wait',
                    roast: 'No workouts, so the treadmill is off the hook.'
                },
                dayStreak,
                weekStreak,
                ghost,
                busiestWeekday,
                busiestMonth,
                prs,
                arena
            };
            report.card = buildCard(report);
            report.slides = this.buildSlides(report);
            return report;
        },

        buildSlides(report) {
            if (!report || !report.sessions) {
                return [
                    {
                        id: 'intro',
                        kind: 'stat',
                        theme: 'blue',
                        kicker: 'BA Fitness',
                        stat: report ? report.firstName : 'Athlete',
                        unit: 'Wrapped 2026',
                        detail: 'This year you',
                        roast: 'The plates kept receipts. There just weren’t many.',
                        hint: 'Tap the sides'
                    },
                    {
                        id: 'empty',
                        kind: 'stat',
                        theme: 'slate',
                        kicker: '2026',
                        stat: '0',
                        unit: 'Workouts',
                        detail: 'A full rest year.',
                        roast: 'The iron is still there. It can wait until 2027.',
                        hint: 'Tap the sides'
                    },
                    receiptSlide(report)
                ];
            }

            const slides = [];
            slides.push({
                id: 'intro',
                kind: 'stat',
                theme: 'blue',
                kicker: 'BA Fitness',
                stat: report.firstName,
                unit: 'Wrapped 2026',
                detail: 'This year you',
                roast: report.sparse ? 'Short season. The rack still remembers.' : 'The plates kept receipts.',
                hint: 'Tap the sides'
            });

            const dayBits = [`${formatInt(report.sessions)} session${report.sessions === 1 ? '' : 's'}`, `${formatInt(report.setCount)} sets`];
            if (report.reps > 0) dayBits.push(`${formatInt(report.reps)} reps`);
            if (report.durationKnown && report.durationLabel) dayBits.push(report.durationLabel);
            else if (!report.durationKnown) dayBits.push('Timer was off');
            let dayRoast = 'You showed up. That’s the whole sport.';
            if (report.busiestWeekday && report.busiestMonth) {
                dayRoast = `Busiest day: ${report.busiestWeekday.name}. ${report.busiestMonth.name} did the most damage.`;
            }
            if (report.recoveryLine) dayRoast = `${dayRoast} ${report.recoveryLine}`;
            slides.push({
                id: 'days',
                kind: 'stat',
                theme: 'orange',
                kicker: 'You showed up',
                stat: formatInt(report.gymDays),
                unit: report.gymDays === 1 ? 'Day' : 'Days',
                detail: dayBits.join(' · '),
                roast: dayRoast,
                hint: 'Tap the sides'
            });

            slides.push({
                id: 'volume',
                kind: 'stat',
                theme: 'purple',
                kicker: 'Iron moved',
                stat: report.volumeLabel,
                unit: 'Lbs',
                detail: report.volumeTale.primary,
                roast: report.volumeTale.secondary,
                hint: 'Tap the sides'
            });

            if (report.spam) {
                slides.push({
                    id: 'spam',
                    kind: 'stat',
                    theme: 'blue',
                    kicker: 'Most spammed',
                    stat: formatInt(report.spam.reps),
                    unit: report.spam.name,
                    detail: report.spam.line,
                    roast: report.spam.roast,
                    hint: 'Tap the sides'
                });
            }

            if (report.muscle && report.muscle.most) {
                const maxSets = Math.max(report.muscle.groups.push.sets, report.muscle.groups.pull.sets, report.muscle.groups.legs.sets, 1);
                slides.push({
                    id: 'muscles',
                    kind: 'stat',
                    theme: 'teal',
                    kicker: 'The split',
                    stat: report.muscle.most.label,
                    unit: 'Most trained',
                    detail: `${prettySets(report.muscle.most.sets)} sets led the year.`,
                    roast: report.muscle.line,
                    bars: ['push', 'pull', 'legs'].map(id => {
                        const group = report.muscle.groups[id];
                        return {
                            label: group.label,
                            value: prettySets(group.sets),
                            pct: Math.max(4, Math.round((group.sets / maxSets) * 100))
                        };
                    }),
                    hint: 'Tap the sides'
                });
            }

            if (report.sessions) {
                slides.push({
                    id: 'cardio',
                    kind: 'stat',
                    theme: report.cardio.owes ? 'red' : 'teal',
                    kicker: 'Cardio',
                    stat: formatInt(report.cardio.sessions),
                    unit: report.cardio.sessions === 1 ? 'Session' : 'Sessions',
                    detail: report.cardio.headline,
                    roast: report.cardio.roast,
                    hint: 'Tap the sides'
                });
            }

            const ghostLeads = report.ghost.days >= 14 && report.ghost.days > report.dayStreak;
            if (ghostLeads) {
                slides.push({
                    id: 'streak',
                    kind: 'stat',
                    theme: 'orange',
                    kicker: 'Where’d you go',
                    stat: formatInt(report.ghost.days),
                    unit: 'Day ghost',
                    detail: report.ghost.label ? `Dark stretch: ${report.ghost.label}.` : 'The gym filed a missing-person report.',
                    roast: report.dayStreak >= 2
                        ? `Then you walked back in. Longest streak was still ${report.dayStreak} days.`
                        : 'Then you walked back in like the plates wouldn’t notice.',
                    hint: 'Tap the sides'
                });
            } else {
                const weekBit = report.weekStreak >= 2 ? `${report.weekStreak} weeks straight.` : '';
                slides.push({
                    id: 'streak',
                    kind: 'stat',
                    theme: 'orange',
                    kicker: 'The run',
                    stat: formatInt(report.dayStreak),
                    unit: report.dayStreak === 1 ? 'Day streak' : 'Day streak',
                    detail: weekBit || (report.dayStreak >= 2 ? 'Consecutive days with iron on them.' : 'No multi-day streak. Showing up still counts.'),
                    roast: report.ghost.days >= 7
                        ? `Longest ghost: ${report.ghost.days} days. The gym kept your rack warm anyway.`
                        : 'You barely left. The front desk knows your name.',
                    hint: 'Tap the sides'
                });
            }

            if (report.prs) {
                const jump = report.prs.biggestJump;
                slides.push({
                    id: 'prs',
                    kind: 'stat',
                    theme: 'gold',
                    kicker: 'Personal records',
                    stat: formatInt(report.prs.count),
                    unit: report.prs.count === 1 ? 'PR' : 'PRs',
                    detail: jump
                        ? `Biggest jump: ${formatSigned(jump.delta)} lb on ${jump.exerciseName}.`
                        : (report.prs.count ? 'New numbers, no before-photo.' : 'The PR board is still a blank page.'),
                    roast: report.prs.count ? 'The board has your handwriting on it.' : 'Next year we write on it.',
                    hint: 'Tap the sides'
                });
            }

            if (report.arena && report.arena.active) {
                slides.push(arenaSlide(report.arena));
            }

            slides.push(receiptSlide(report));
            return slides;
        },

        async load(client, userId, options) {
            const opts = options || {};
            const now = opts.now instanceof Date ? opts.now : new Date(opts.now || Date.now());
            const { start, end } = this.range(now);
            const startIso = start.toISOString();
            const endIso = end.toISOString();
            const logsResult = await fetchPages(query => client
                .from('workout_logs')
                .select('exercise_name, exercise_id, sets_data, duration_seconds, protocol_name, session_id, is_recovery, created_at')
                .eq('user_id', userId)
                .gte('created_at', startIso)
                .lte('created_at', endIso)
                .order('created_at', { ascending: true })
                .range(query.from, query.to));
            if (logsResult.missing) {
                return { error: { message: 'Workout logs are unavailable.' }, report: null };
            }
            if (logsResult.error) {
                return { error: logsResult.error, report: null };
            }

            let exercises = [];
            try {
                if (typeof FitnessExerciseLibrary !== 'undefined') {
                    exercises = await FitnessExerciseLibrary.fetch(client);
                }
            } catch (e) {
                exercises = [];
            }

            const [prEvents, rankEvents, likes, comments] = await Promise.all([
                fetchOptional(client, (query) => client
                    .from('arena_pr_events')
                    .select('user_id, exercise_name, weight, reps, previous_weight, achieved_at')
                    .eq('user_id', userId)
                    .gte('achieved_at', startIso)
                    .lte('achieved_at', endIso)
                    .order('achieved_at', { ascending: true })
                    .range(query.from, query.to)),
                fetchOptional(client, (query) => client
                    .from('arena_rank_events')
                    .select('event_type, metric, user_id, previous_leader_id, new_leader_id, old_rank, new_rank, created_at')
                    .gte('created_at', startIso)
                    .lte('created_at', endIso)
                    .or(`user_id.eq.${userId},previous_leader_id.eq.${userId},new_leader_id.eq.${userId}`)
                    .order('created_at', { ascending: true })
                    .range(query.from, query.to)),
                fetchOptional(client, (query) => client
                    .from('arena_likes')
                    .select('target_user_id, actor_user_id, context, created_at')
                    .eq('target_user_id', userId)
                    .gte('created_at', startIso)
                    .lte('created_at', endIso)
                    .order('created_at', { ascending: true })
                    .range(query.from, query.to)),
                fetchOptional(client, (query) => client
                    .from('arena_comments')
                    .select('target_user_id, author_user_id, context, created_at')
                    .eq('target_user_id', userId)
                    .gte('created_at', startIso)
                    .lte('created_at', endIso)
                    .order('created_at', { ascending: true })
                    .range(query.from, query.to))
            ]);

            const report = this.compute({
                logs: logsResult.missing ? [] : logsResult.data,
                exercises,
                prEvents,
                rankEvents,
                likes,
                comments,
                userId,
                now,
                athleteName: opts.athleteName
            });
            return { error: null, report };
        }
    };

    function prettySets(n) {
        const rounded = Math.round(n * 10) / 10;
        if (Math.abs(rounded - Math.round(rounded)) < 0.05) return String(Math.round(rounded));
        return rounded.toFixed(1);
    }

    function buildPrs(events, userId, inWindow) {
        if (events == null) return null;
        const mine = (events || []).filter(event => {
            if (!event) return false;
            if (userId && event.user_id && event.user_id !== userId) return false;
            return inWindow(event.achieved_at || event.created_at);
        });
        let biggestJump = null;
        mine.forEach(event => {
            const weight = Number(event.weight);
            const previous = event.previous_weight == null || event.previous_weight === '' ? null : Number(event.previous_weight);
            if (!Number.isFinite(weight) || previous == null || !Number.isFinite(previous) || previous <= 0 || weight <= previous) return;
            const delta = weight - previous;
            if (!biggestJump || delta > biggestJump.delta) {
                biggestJump = {
                    delta,
                    exerciseName: event.exercise_name || 'a lift',
                    weight,
                    previousWeight: previous
                };
            }
        });
        return { count: mine.length, biggestJump };
    }

    function buildArena(source, userId, inWindow) {
        const ranks = source.rankEvents;
        const likes = source.likes;
        const comments = source.comments;
        if (ranks == null && likes == null && comments == null) return null;
        const events = (ranks || []).filter(event => event && inWindow(event.created_at));
        const involves = (event) => {
            if (!userId) return true;
            return event.user_id === userId || event.previous_leader_id === userId || event.new_leader_id === userId;
        };
        let crownsStolen = 0;
        let crownsLost = 0;
        let climbs = 0;
        let bestClimb = null;
        events.forEach(event => {
            if (!involves(event)) return;
            if (event.event_type === 'crown_change' && event.new_leader_id === userId) crownsStolen += 1;
            if (event.event_type === 'crown_change' && event.previous_leader_id === userId && event.new_leader_id !== userId) crownsLost += 1;
            if (event.event_type === 'rank_change' && (!userId || event.user_id === userId)) {
                const oldRank = Number(event.old_rank);
                const newRank = Number(event.new_rank);
                if (Number.isFinite(oldRank) && Number.isFinite(newRank) && newRank < oldRank) {
                    climbs += 1;
                    const gain = oldRank - newRank;
                    if (!bestClimb || gain > bestClimb.gain) {
                        bestClimb = { oldRank, newRank, gain, metric: event.metric };
                    }
                }
            }
        });
        const hypeLikes = (likes || []).filter(like => like && inWindow(like.created_at) && (!userId || !like.target_user_id || like.target_user_id === userId) && like.actor_user_id !== userId).length;
        const hypeComments = (comments || []).filter(comment => comment && inWindow(comment.created_at) && (!userId || !comment.target_user_id || comment.target_user_id === userId) && comment.author_user_id !== userId).length;
        const active = crownsStolen + crownsLost + climbs + hypeLikes + hypeComments > 0;
        return { crownsStolen, crownsLost, climbs, bestClimb, hypeLikes, hypeComments, active };
    }

    function clip(value, max) {
        const text = String(value || '');
        if (text.length <= max) return text;
        return `${text.slice(0, max - 1).trim()}…`;
    }

    function buildCard(report) {
        const rows = [];
        if (!report || !report.sessions) {
            rows.push({ label: 'Workouts', value: '0' });
        } else {
            rows.push({ label: 'Days', value: formatInt(report.gymDays) });
            if (report.spam) {
                const short = /curl/i.test(report.spam.name) ? 'curls' : shortName(report.spam.name);
                rows.push({ label: 'Most reps', value: clip(`${formatInt(report.spam.reps)} ${short}`, 28) });
            }
            if (report.muscle && report.muscle.line) {
                rows.push({ label: 'Split', value: clip(report.muscle.line.replace(/\.$/, ''), 36) });
            }
            if (report.cardio) rows.push({ label: 'Cardio', value: report.cardio.headline });
            if (report.prs) {
                const jump = report.prs.biggestJump;
                rows.push({
                    label: 'PRs',
                    value: jump ? `${formatInt(report.prs.count)} · ${formatSigned(jump.delta)} lb` : formatInt(report.prs.count)
                });
            }
            if (report.ghost && report.ghost.days >= 7) {
                rows.push({ label: 'Ghosted', value: `${formatInt(report.ghost.days)} days` });
            } else if (report.dayStreak >= 2) {
                rows.push({ label: 'Streak', value: `${formatInt(report.dayStreak)} days` });
            }
            if (report.arena && report.arena.active) {
                if (report.arena.crownsStolen > 0) {
                    rows.push({ label: 'Arena', value: `${formatInt(report.arena.crownsStolen)} crown${report.arena.crownsStolen === 1 ? '' : 's'} stolen` });
                } else if (report.arena.climbs > 0) {
                    rows.push({ label: 'Arena', value: `${formatInt(report.arena.climbs)} rank climb${report.arena.climbs === 1 ? '' : 's'}` });
                } else {
                    const hype = report.arena.hypeLikes + report.arena.hypeComments;
                    rows.push({ label: 'Arena', value: `${formatInt(hype)} from the crew` });
                }
            }
            if (report.durationKnown && report.durationLabel && rows.length < 8) {
                rows.push({ label: 'Time', value: report.durationLabel });
            }
        }
        let closer = 'That was the year. Run it back.';
        if (!report || !report.sessions) closer = '2027 is a blank bar. Load it.';
        else if (report.sparse) closer = 'Short season. Still counts. The rack remembers.';
        else if (report.cardio && report.cardio.owes && report.muscle && report.muscle.legsAreNeglected) {
            closer = 'Next year: legs, then a little cardio. The group chat will notice.';
        } else if (report.cardio && report.cardio.owes) closer = 'One resolution, already written: touch some cardio.';
        else if (report.muscle && report.muscle.legsAreNeglected) closer = 'The squat rack is still taking new clients.';
        return {
            year: YEAR,
            name: report ? report.athleteName : 'Athlete',
            volumeLabel: report ? report.volumeLabel : '0',
            volumeTale: report ? report.volumeTale.primary : '',
            volumeAside: report ? report.volumeTale.secondary : '',
            rows: rows.slice(0, 8),
            closer
        };
    }

    function arenaSlide(arena) {
        let stat = '0';
        let unit = 'Hype';
        if (arena.crownsStolen > 0) {
            stat = formatInt(arena.crownsStolen);
            unit = arena.crownsStolen === 1 ? 'Crown stolen' : 'Crowns stolen';
        } else if (arena.climbs > 0) {
            stat = formatInt(arena.climbs);
            unit = arena.climbs === 1 ? 'Rank climb' : 'Rank climbs';
        } else {
            stat = formatInt(arena.hypeLikes + arena.hypeComments);
            unit = 'From the crew';
        }
        const bits = [];
        if (arena.crownsLost > 0) bits.push(arena.crownsLost === 1 ? 'Lost 1 crown' : `Lost ${formatInt(arena.crownsLost)} crowns`);
        if (arena.bestClimb) {
            bits.push(`Climbed ${ordinal(arena.bestClimb.oldRank)} to ${ordinal(arena.bestClimb.newRank)} on ${metricLabel(arena.bestClimb.metric)}`);
        }
        const hype = [];
        if (arena.hypeLikes) hype.push(`${formatInt(arena.hypeLikes)} cheer${arena.hypeLikes === 1 ? '' : 's'}`);
        if (arena.hypeComments) hype.push(`${formatInt(arena.hypeComments)} comment${arena.hypeComments === 1 ? '' : 's'}`);
        if (hype.length) bits.push(hype.join(' · '));
        return {
            id: 'arena',
            kind: 'stat',
            theme: 'pink',
            kicker: 'The Arena',
            stat,
            unit,
            detail: bits.join('. ') || 'The board knew your name.',
            roast: arena.crownsStolen
                ? 'The Arena noticed. So did the person you took it from.'
                : 'No new crown, but the board still has your footprints.',
            hint: 'Tap the sides'
        };
    }

    function receiptSlide(report) {
        const card = report && report.card ? report.card : buildCard(report);
        return {
            id: 'receipt',
            kind: 'receipt',
            theme: 'slate',
            kicker: 'The receipt',
            card,
            hint: 'Save it. Send it to the group chat.'
        };
    }

    async function fetchPages(run) {
        const pageSize = 1000;
        const rows = [];
        for (let from = 0; from < 50000; from += pageSize) {
            const { data, error } = await run({ from, to: from + pageSize - 1 });
            if (error) {
                if (isMissingTable(error)) return { data: [], missing: true, error: null };
                return { data: rows, missing: false, error };
            }
            const batch = data || [];
            rows.push(...batch);
            if (batch.length < pageSize) return { data: rows, missing: false, error: null };
        }
        return { data: rows, missing: false, error: null };
    }

    async function fetchOptional(client, run) {
        if (!client) return null;
        try {
            const result = await fetchPages(run);
            if (result.missing || result.error) return null;
            return result.data;
        } catch (e) {
            return null;
        }
    }

    window.FitnessWrapped = api;
})();
