import { wrappedIsOpen, wrappedNotification } from '../js/push-alerts.mjs';
import { anonClient, bearerMatches, readConfig, statusForRpc } from './lib/http.mjs';
import { dispatchPush } from './lib/send.mjs';

const note = wrappedNotification();

export default async function handler(req, res) {
    if (req.method !== 'GET' && req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        res.status(405).json({ error: 'GET only' });
        return;
    }
    const config = readConfig();
    if (!config?.senderSecret || !bearerMatches(req.headers.authorization || req.headers.Authorization, config.senderSecret)) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }
    if (!wrappedIsOpen(new Date(), 'America/Chicago')) {
        res.status(200).json({ sent: 0, skipped: 'date-gate' });
        return;
    }
    const client = anonClient(config);
    const { data, error } = await client.rpc('push_wrapped_targets', { p_secret: config.senderSecret });
    if (error) {
        res.status(statusForRpc(error)).json({ error: 'Could not load alert targets' });
        return;
    }
    const result = await dispatchPush({
        targets: data || [],
        payloadFor: (target) => ({
            title: target.title || note.title,
            body: target.body || note.body,
            url: target.url || note.url
        }),
        client,
        secret: config.senderSecret,
        config
    });
    res.status(200).json({ sent: result.sent.length });
}
