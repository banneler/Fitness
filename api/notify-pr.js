import { prBatchNotification } from '../js/push-alerts.mjs';
import { readJson, requireUser, statusForRpc } from './lib/http.mjs';
import { dispatchPush } from './lib/send.mjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        res.status(405).json({ error: 'POST only' });
        return;
    }
    const auth = await requireUser(req);
    if (auth.error) {
        res.status(auth.status).json({ error: auth.error });
        return;
    }
    const note = prBatchNotification(readJson(req).prs);
    if (!note) {
        res.status(200).json({ sent: 0 });
        return;
    }
    const { data, error } = await auth.client.rpc('push_pr_targets');
    if (error) {
        res.status(statusForRpc(error)).json({ error: 'Could not load alert targets' });
        return;
    }
    const result = await dispatchPush({
        targets: data || [],
        payloadFor: note,
        client: auth.client,
        secret: auth.config.senderSecret,
        config: auth.config
    });
    res.status(200).json({ sent: result.sent.length });
}
