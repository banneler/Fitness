import webpush from 'web-push';
import { deliver } from '../../js/push-alerts.mjs';

let configured = false;

export function configureWebPush(config) {
    if (configured) return;
    webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
    configured = true;
}

export function resetWebPushConfig() {
    configured = false;
}

async function forget(client, secret, endpoint, action) {
    const fn = action === 'prune' ? 'prune_push_subscription' : 'mark_push_failed';
    try {
        await client.rpc(fn, { p_secret: secret || '', p_endpoint: endpoint });
    } catch (e) {
        console.error('Push subscription cleanup failed');
    }
}

export async function dispatchPush({ targets, payloadFor, client, secret, config }) {
    configureWebPush(config);
    return deliver(targets, async (target) => {
        const payload = typeof payloadFor === 'function' ? payloadFor(target) : payloadFor;
        if (!payload?.body) return { skipped: true };
        try {
            await webpush.sendNotification(
                { endpoint: target.endpoint, keys: target.keys },
                JSON.stringify({
                    title: payload.title,
                    body: payload.body,
                    url: payload.url
                }),
                { TTL: 60 * 60 * 12 }
            );
            return { ok: true };
        } catch (error) {
            const action = error?.statusCode === 404 || error?.statusCode === 410 ? 'prune' : 'mark-failed';
            await forget(client, secret, target.endpoint, action);
            throw error;
        }
    });
}
