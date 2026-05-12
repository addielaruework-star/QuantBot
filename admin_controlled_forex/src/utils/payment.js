/**
 * QuantBot — Razorpay Payment Utility
 * =====================================
 * Handles the full Razorpay payment flow from the frontend:
 *   1. Call GET  /payment/status       → confirm payment system is live
 *   2. Call POST /payment/create-order → get Razorpay order details
 *   3. Open Razorpay checkout popup
 *   4. On success → call POST /payment/verify → activate subscription
 *
 * Usage:
 *   import { initiatePayment, fetchPaymentStatus, fetchPlans } from '../utils/payment';
 *
 *   // Check status before rendering button:
 *   const { configured, message } = await fetchPaymentStatus();
 *
 *   // Launch payment flow:
 *   await initiatePayment({
 *     plan:      'forex',
 *     token:     localStorage.getItem('token'),
 *     onSuccess: (subscription) => console.log('Subscribed!', subscription),
 *     onFailure: (error)        => console.error('Failed:', error),
 *   });
 */

import api from '../api/client';

// ─── Razorpay script loader ───────────────────────────────────────────────────

/**
 * Dynamically loads the Razorpay checkout.js script if not already present.
 */
function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement('script');
    script.src   = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload  = resolve;
    script.onerror = () => reject(new Error('Failed to load Razorpay script.'));
    document.body.appendChild(script);
  });
}

// ─── Main payment flow ────────────────────────────────────────────────────────

/**
 * Full end-to-end Razorpay payment flow.
 */
export async function initiatePayment({ plan, user = {}, onSuccess, onFailure }) {
  try {
    await loadRazorpayScript();

    const orderRes = await api.post('/payment/create-order', { plan });
    const data = orderRes.data;

    const { order_id, amount, currency, key_id, plan_label } = data;

    const options = {
      key:         key_id,
      amount:      amount,
      currency:    currency,
      name:        'QuantBot',
      description: plan_label,
      order_id:    order_id,
      prefill: { email: user.email || '' },
      theme: { color: '#00d68f' },
      handler: async function (response) {
        try {
          const verifyRes = await api.post('/payment/verify', {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature
          });
          onSuccess && onSuccess(verifyRes.data.subscription);
          window.location.href = "/user-dashboard";
        } catch (err) {
          onFailure && onFailure(err.message);
        }
      },
      modal: { ondismiss: () => console.log("Modal closed") }
    };

    new window.Razorpay(options).open();

  } catch (err) {
    onFailure && onFailure(err.response?.data?.error || err.message);
  }
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

export async function fetchSubscription() {
  const res = await api.get('/payment/subscription');
  return res.data;
}

export async function fetchPlans() {
  const res = await api.get('/payment/plans');
  return res.data;
}

export async function fetchProfile() {
  const res = await api.get('/user/profile');
  return res.data;
}

export async function fetchClients() {
  const res = await api.get('/clients');
  return res.data;
}

