import { createClient } from '@supabase/supabase-js';
import { timingSafeEqual } from 'crypto';

export function readConfig(env = process.env) {
    const supabaseUrl = env.SUPABASE_URL;
    const anonKey = env.SUPABASE_ANON_KEY;
    const publicKey = env.VAPID_PUBLIC_KEY;
    const privateKey = env.VAPID_PRIVATE_KEY;
    const subject = env.VAPID_SUBJECT;
    const senderSecret = env.CRON_SECRET || '';
    if (!supabaseUrl || !anonKey || !publicKey || !privateKey || !subject) return null;
    return { supabaseUrl, anonKey, publicKey, privateKey, subject, senderSecret };
}

export function anonClient(config) {
    return createClient(config.supabaseUrl, config.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false }
    });
}

export function userClient(config, token) {
    return createClient(config.supabaseUrl, config.anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false }
    });
}

export function readJson(req) {
    if (!req?.body) return {};
    if (typeof req.body === 'string') {
        try {
            return JSON.parse(req.body);
        } catch (e) {
            return {};
        }
    }
    return req.body;
}

export function bearerMatches(header, secret) {
    if (!header || !secret) return false;
    const match = String(header).match(/^Bearer\s+(\S+)\s*$/i);
    if (!match) return false;
    const got = Buffer.from(match[1]);
    const expected = Buffer.from(secret);
    if (got.length !== expected.length) return false;
    return timingSafeEqual(got, expected);
}

export function statusForRpc(error) {
    const code = String(error?.code || '');
    const message = String(error?.message || '');
    if (code === '42501' || /login required|not allowed/i.test(message)) return 403;
    if (code === 'PGRST202' || /could not find the function|schema cache/i.test(message)) return 503;
    return 500;
}

export async function requireUser(req) {
    const header = req.headers?.authorization || req.headers?.Authorization || '';
    const token = String(header).match(/^Bearer\s+(\S+)/i)?.[1];
    if (!token) return { status: 401, error: 'Login required' };
    const config = readConfig();
    if (!config) return { status: 503, error: 'Push is not configured' };
    const client = userClient(config, token);
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return { status: 401, error: 'Login required' };
    return { client, user: data.user, config };
}
