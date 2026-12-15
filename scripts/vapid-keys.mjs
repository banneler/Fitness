import webpush from 'web-push';

const keys = webpush.generateVAPIDKeys();
process.stdout.write(`VAPID_PUBLIC_KEY=${keys.publicKey}\n`);
process.stdout.write(`VAPID_PRIVATE_KEY=${keys.privateKey}\n`);
process.stdout.write('VAPID_SUBJECT=mailto:you@example.com\n');
process.stdout.write('Put the private key in Vercel only. Do not commit it.\n');
