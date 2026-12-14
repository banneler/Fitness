export default function handler(req, res) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        res.status(405).json({ error: 'GET only' });
        return;
    }
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    if (!publicKey) {
        res.status(503).json({ error: 'Push is not configured' });
        return;
    }
    res.status(200).json({ publicKey });
}
