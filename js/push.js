/**
 * Browser side of BA Fitness web push.
 * The private VAPID key stays on Vercel. This file only talks to
 * /api/push-config for the public key and to the user's own rows.
 */
window.FitnessPush = {
    PREFS_KEY: 'ba_fitness_push_prefs',

    defaultPrefs() {
        return {
            pr_self: true,
            pr_friends: false,
            nudge: true,
            friend_workout: true,
            wrapped: true,
            timezone: 'America/Chicago'
        };
    },

    mergePrefs(saved) {
        const base = this.defaultPrefs();
        if (!saved || typeof saved !== 'object') return base;
        const timezone = typeof saved.timezone === 'string' ? saved.timezone.trim() : '';
        return {
            pr_self: saved.pr_self !== false,
            pr_friends: saved.pr_friends === true,
            nudge: saved.nudge !== false,
            friend_workout: saved.friend_workout !== false,
            wrapped: saved.wrapped !== false,
            timezone: timezone || base.timezone
        };
    },

    readLocalPrefs() {
        try {
            const raw = localStorage.getItem(this.PREFS_KEY);
            if (!raw) return this.defaultPrefs();
            return this.mergePrefs(JSON.parse(raw));
        } catch (e) {
            return this.defaultPrefs();
        }
    },

    writeLocalPrefs(prefs) {
        const merged = this.mergePrefs(prefs);
        try {
            localStorage.setItem(this.PREFS_KEY, JSON.stringify(merged));
        } catch (e) { /* private mode */ }
        return merged;
    },

    missingTable(error) {
        if (!error) return false;
        const code = String(error.code || '');
        const msg = `${error.message || ''} ${error.details || ''} ${error.hint || ''}`;
        return code === '42P01' || code === 'PGRST205' || /schema cache|does not exist|could not find the table/i.test(msg);
    },

    isIos() {
        const ua = navigator.userAgent || '';
        if (/iphone|ipad|ipod/i.test(ua)) return true;
        return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    },

    isStandalone() {
        if (window.navigator.standalone === true) return true;
        return window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    },

    iosNeedsInstall() {
        return this.isIos() && !this.isStandalone();
    },

    async ensureWorker() {
        if (!window.FitnessPwa || typeof FitnessPwa.registerPushWorker !== 'function') return null;
        return FitnessPwa.registerPushWorker();
    },

    async loadPrefs(client, userId) {
        const local = this.readLocalPrefs();
        if (!client || !userId) return local;
        try {
            const { data, error } = await client
                .from('push_prefs')
                .select('pr_self, pr_friends, nudge, friend_workout, wrapped, timezone')
                .eq('user_id', userId)
                .maybeSingle();
            if (error) {
                if (this.missingTable(error)) return local;
                return local;
            }
            if (!data) return local;
            return this.writeLocalPrefs(data);
        } catch (e) {
            return local;
        }
    },

    async savePrefs(client, userId, prefs) {
        const merged = this.writeLocalPrefs(prefs);
        if (!client || !userId) return { prefs: merged, error: null, missing: false };
        const { error } = await client.from('push_prefs').upsert({
            user_id: userId,
            pr_self: merged.pr_self,
            pr_friends: merged.pr_friends,
            nudge: merged.nudge,
            friend_workout: merged.friend_workout,
            wrapped: merged.wrapped,
            timezone: merged.timezone,
            updated_at: new Date().toISOString()
        });
        return { prefs: merged, error: error || null, missing: this.missingTable(error) };
    },

    urlBase64ToUint8Array(value) {
        const padding = '='.repeat((4 - (value.length % 4)) % 4);
        const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
        const raw = atob(base64);
        const out = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
        return out;
    },

    async thisPhoneSubscribed() {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
        try {
            const reg = await navigator.serviceWorker.getRegistration('/');
            if (!reg) return false;
            const sub = await reg.pushManager.getSubscription();
            return !!sub;
        } catch (e) {
            return false;
        }
    },

    async enableOnThisPhone(client, userId) {
        if (this.iosNeedsInstall()) {
            return { ok: false, reason: 'ios-install' };
        }
        if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) {
            return { ok: false, reason: 'unsupported' };
        }
        let permission = Notification.permission;
        if (permission === 'default') permission = await Notification.requestPermission();
        if (permission !== 'granted') return { ok: false, reason: 'denied' };

        const reg = await this.ensureWorker();
        if (!reg) return { ok: false, reason: 'worker' };

        const configRes = await fetch('/api/push-config');
        if (!configRes.ok) return { ok: false, reason: 'config' };
        const config = await configRes.json();
        if (!config?.publicKey) return { ok: false, reason: 'config' };

        const subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: this.urlBase64ToUint8Array(config.publicKey)
        });
        const json = subscription.toJSON();
        if (!json?.endpoint || !json.keys) return { ok: false, reason: 'subscribe' };

        const row = {
            user_id: userId,
            endpoint: json.endpoint,
            keys: json.keys,
            failed_count: 0,
            last_failed_at: null
        };
        const { data: existing, error: readError } = await client
            .from('push_subscriptions')
            .select('id')
            .eq('endpoint', json.endpoint)
            .eq('user_id', userId)
            .maybeSingle();
        if (readError && !this.missingTable(readError)) return { ok: false, reason: 'save', missing: this.missingTable(readError) };
        if (this.missingTable(readError)) return { ok: false, reason: 'save', missing: true };

        const write = existing
            ? await client.from('push_subscriptions').update({
                keys: row.keys,
                failed_count: 0,
                last_failed_at: null
            }).eq('id', existing.id)
            : await client.from('push_subscriptions').insert(row);
        if (write.error) return { ok: false, reason: 'save', missing: this.missingTable(write.error) };
        return { ok: true };
    },

    async disableOnThisPhone(client, userId) {
        if (!('serviceWorker' in navigator)) return { ok: true };
        try {
            const reg = await navigator.serviceWorker.getRegistration('/');
            const sub = reg ? await reg.pushManager.getSubscription() : null;
            const endpoint = sub?.endpoint;
            if (sub) await sub.unsubscribe();
            if (client && userId && endpoint) {
                await client.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', endpoint);
            }
            return { ok: true };
        } catch (e) {
            return { ok: false, reason: 'unsubscribe' };
        }
    },

    async authHeader(client) {
        const { data } = await client.auth.getSession();
        const token = data?.session?.access_token;
        if (!token) return null;
        return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    },

    async post(client, path, body) {
        const headers = await this.authHeader(client);
        if (!headers) return { ok: false, skipped: true };
        const response = await fetch(path, {
            method: 'POST',
            headers,
            body: JSON.stringify(body || {})
        });
        return { ok: response.ok, status: response.status };
    },

    async onWorkoutSaved(client, item) {
        if (!client || !item) return;
        const prs = (item.prs || [])
            .filter((pr) => pr && pr.exercise_name && Number(pr.weight) > 0)
            .map((pr) => ({
                exercise_name: pr.exercise_name,
                weight: pr.weight,
                reps: pr.reps
            }));
        if (!item.isRecovery && prs.length) {
            await this.post(client, '/api/notify-pr', { prs });
        }
        await this.post(client, '/api/notify-workout', {});
    }
};
