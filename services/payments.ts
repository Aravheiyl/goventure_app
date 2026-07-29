import {
  apiCreatePaymentMethod,
  apiDeletePaymentMethod,
  apiGetPaymentSchedule,
  apiListPaymentMethodOptions,
  apiListPayments,
  apiRejectPayment,
  apiReuploadPayment,
  apiSubmitFinalPayment,
  apiVerifyPayment,
  PaymentsExportParams,
  PaymentTab,
  paymentProofUrl,
  paymentsExportUrl,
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
export async function rejectPayment(paymentId: number, rejectionReason?: string) {
  const token = await getStoredToken();
  await apiRejectPayment(token, paymentId, rejectionReason);
}

/** Admin-only. Resolves the current token into a viewable proof-of-payment image URL. */
export async function getPaymentProofUrl(paymentId: number) {
  const token = await getStoredToken();
  return paymentProofUrl(token, paymentId);
}

/** Admin-only. Resolves the current token into a downloadable Payments Report file URL. */
export async function getPaymentsExportUrl(params: PaymentsExportParams) {
  const token = await getStoredToken();
  return paymentsExportUrl(token, params);
}

/** Client-only. Installment schedule + payment ledger for one of the client's own bookings. */
export async function getPaymentSchedule(bookingId: number) {
  const token = await getStoredToken();
  return apiGetPaymentSchedule(token, bookingId);
}

/** Any authenticated role. Client-safe payment method list (no admin stats/CRUD). */
export async function listPaymentMethodOptions() {
  const token = await getStoredToken();
  const { methods } = await apiListPaymentMethodOptions(token);
  return methods;
}

/**
 * Mirrors payment-final-submit.php's own fallback: if no admin has configured
 * a payment_methods row yet, the same 3 names are still accepted server-side,
 * so offering them here keeps the booking/payment pickers usable rather than
 * empty.
 */
const DEFAULT_PAY_MODES = ['GCash', 'Maya', 'Bank Transfer'] as const;

/** Any authenticated role. Just the method names, for a plain picker (booking flow, pay-balance modal). */
export async function listPayModeNames(): Promise<string[]> {
  const methods = await listPaymentMethodOptions();
  return methods.length > 0 ? methods.map((m) => m.methodName) : [...DEFAULT_PAY_MODES];
}

/** Client-only. Pays the one open ("Final Payment") installment on a partial-payment booking. */
export async function submitFinalPayment(scheduleId: number, payMode: string, fileUri: string) {
  const token = await getStoredToken();
  return apiSubmitFinalPayment(token, scheduleId, payMode, fileUri);
}

/** Client-only. Re-submits proof of payment after the previous attempt was rejected. */
export async function reuploadPayment(paymentId: number, fileUri: string) {
  const token = await getStoredToken();
  return apiReuploadPayment(token, paymentId, fileUri);
}
