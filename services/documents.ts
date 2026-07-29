import {
  apiAddBookingNote,
  apiApproveGeneratedDocument,
  apiDeleteDocumentRequirement,
  apiGenerateDocument,
  apiGetDocumentOverview,
  apiRegenerateDocument,
  apiRejectGeneratedDocument,
  apiRequestDocument,
  apiResendGeneratedDocument,
  apiReviewDocumentSubmission,
  apiSendGeneratedDocument,
  apiSubmitDocument,
  apiSubmitDocumentForReview,
  apiUploadTourMemo,
  documentServeUrl,
  DocRequestPriority,
  generatedDocumentServeUrl,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Everything the Documents tab needs for one booking: Client/Booking/Travel Documents, tracker, admin notes. */
export async function getDocumentOverview(bookingId: number) {
  const token = await getStoredToken();
  return apiGetDocumentOverview(token, bookingId);
}

/** Admin-only. */
export async function requestDocument(params: {
  bookingId: number;
  docName: string;
  docDescription?: string;
  requestReason?: string;
  requestDeadline?: string;
  requestPriority?: DocRequestPriority;
  requestNotes?: string;
}) {
  const token = await getStoredToken();
  return apiRequestDocument(token, params);
}

/** Admin-only. Manual requests only — system-seeded Passport/Government ID can't be removed. */
export async function deleteDocumentRequirement(reqId: number) {
  const token = await getStoredToken();
  await apiDeleteDocumentRequirement(token, reqId);
}

/** Admin-only: approve / reject / request re-upload / mark under review. */
export async function reviewDocumentSubmission(params: {
  subId: number;
  status: 'under_review' | 'approved' | 'rejected' | 'reupload_requested';
  adminComment?: string;
}) {
  const token = await getStoredToken();
  await apiReviewDocumentSubmission(token, params);
}

/** Admin-only. */
export async function addBookingNote(bookingId: number, noteText: string) {
  const token = await getStoredToken();
  await apiAddBookingNote(token, bookingId, noteText);
}

/** Client-only: upload/replace a document against a requirement. Accepts photos
 * (expo-image-picker) or files like PDF/DOC (expo-document-picker) — pass the
 * picked asset's own name/mimeType when available rather than relying on the
 * URI's extension. */
export async function submitDocument(reqId: number, fileUri: string, fileName?: string, mimeType?: string) {
  const token = await getStoredToken();
  return apiSubmitDocument(token, reqId, fileUri, fileName, mimeType);
}

/** Resolves the current token into a viewable/downloadable URL for a client document submission. */
export async function getDocumentServeUrl(subId: number) {
  const token = await getStoredToken();
  return documentServeUrl(token, subId);
}

/** Resolves the current token into a viewable/downloadable URL for a generated document PDF. */
export async function getGeneratedDocumentServeUrl(genId: number) {
  const token = await getStoredToken();
  return generatedDocumentServeUrl(token, genId);
}

/** Admin-only: Generate → Preview → Approve → Share to Client workflow for Tour Voucher / Tour Itinerary. */
export async function generateDocument(bookingId: number, docType: 'voucher' | 'flight_itinerary') {
  const token = await getStoredToken();
  return apiGenerateDocument(token, bookingId, docType);
}

export async function regenerateDocument(genId: number) {
  const token = await getStoredToken();
  return apiRegenerateDocument(token, genId);
}

export async function submitDocumentForReview(genId: number) {
  const token = await getStoredToken();
  return apiSubmitDocumentForReview(token, genId);
}

export async function approveGeneratedDocument(genId: number) {
  const token = await getStoredToken();
  return apiApproveGeneratedDocument(token, genId);
}

export async function rejectGeneratedDocument(genId: number, remarks?: string) {
  const token = await getStoredToken();
  return apiRejectGeneratedDocument(token, genId, remarks);
}

/** "Share to Client" — the point a document becomes client-visible. */
export async function sendGeneratedDocument(genId: number) {
  const token = await getStoredToken();
  return apiSendGeneratedDocument(token, genId);
}

/** "Send Again" for a document already shared. */
export async function resendGeneratedDocument(genId: number) {
  const token = await getStoredToken();
  return apiResendGeneratedDocument(token, genId);
}

/** Admin-only: Tour Memo is a third-party PDF — Upload/Replace directly, no generation step. */
export async function uploadTourMemo(bookingId: number, fileUri: string) {
  const token = await getStoredToken();
  return apiUploadTourMemo(token, bookingId, fileUri);
}
