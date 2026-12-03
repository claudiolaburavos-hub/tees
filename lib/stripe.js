const Stripe = require('stripe');
let client = null;
module.exports = function stripe() {
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_missing', { apiVersion: '2024-06-20' });
  return client;
};
