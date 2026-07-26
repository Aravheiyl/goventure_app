import {
  apiCreatePaymentMethod,
  apiDeletePaymentMethod,
  apiListPayments,
  apiRejectPayment,
  apiVerifyPayment,
  PaymentTab,
  paymentProofUrl,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Admin-only. */
export async function listPayments(tab: PaymentTab = 'all') {
  const token = await getStoredToken();
  return apiListPayments(token, tab);
}

/** Admin-only. */
export async function createPaymentMethod(params: {
  methodName: 'GCash' | 'Maya' | 'Bank Transfer';
  accountName: string;
  accountNumber?: string;
  qrImageUri: string;
}) {
  const token = await getStoredToken();
  const { method } = await apiCreatePaymentMethod(token, params);
  return method;
}

/** Admin-only. */
export async function deletePaymentMethod(methodId: number) {
  const token = await getStoredToken();
  await apiDeletePaymentMethod(token, methodId);
}

/** Admin-only. Confirms an uploaded receipt; server decides fully vs. partially paid. */
export async function verifyPayment(paymentId: number) {
  const token = await getStoredToken();
  return apiVerifyPayment(token, paymentId);
}

/** Admin-only. */
export async function rejectPayment(paymentId: number) {
  const token = await getStoredToken();
  await apiRejectPayment(token, paymentId);
}

/** Admin-only. Resolves the current token into a viewable proof-of-payment image URL. */
export async function getPaymentProofUrl(paymentId: number) {
  const token = await getStoredToken();
  return paymentProofUrl(token, paymentId);
}
