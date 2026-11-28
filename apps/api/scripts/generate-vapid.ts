import { generateVAPIDKeys } from 'web-push';

const keys = generateVAPIDKeys();

console.log('Add these to apps/api/.env (keep the private key secret, never commit it):\n');
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log('VAPID_SUBJECT=mailto:campusgo-demo@example.com');
