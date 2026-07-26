export type DocStatus = 'pending' | 'uploaded' | 'under_review' | 'approved' | 'rejected';

export type DocRequirement = {
  id: number;
  docType: 'client' | 'agency';
  name: string;
  description: string;
  status: DocStatus;
  uploadedAt?: string;
  generated?: boolean;
};

export type DocBooking = {
  id: number;
  tourCode: string;
  clientName: string;
  clientEmail: string;
  initials: string;
  destination: string;
  eta: string;
  bookingStatus: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  pax: number;
  requirements: DocRequirement[];
};

export const DOC_BOOKINGS: DocBooking[] = [
  {
    id: 1,
    tourCode: 'BK-2026-001',
    clientName: 'Andrea Cruz',
    clientEmail: 'andrea.cruz@email.com',
    initials: 'AC',
    destination: 'Bali Adventure',
    eta: 'Jul 20, 2026',
    bookingStatus: 'confirmed',
    pax: 2,
    requirements: [
      { id: 1, docType: 'client', name: 'Passport Copy', description: 'Clear photo of passport bio page', status: 'approved', uploadedAt: 'Jul 2, 2026' },
      { id: 2, docType: 'client', name: 'Visa Application Form', description: 'Signed and completed form', status: 'under_review', uploadedAt: 'Jul 5, 2026' },
      { id: 3, docType: 'client', name: 'Travel Insurance', description: 'Proof of valid travel insurance', status: 'rejected', uploadedAt: 'Jul 3, 2026' },
      { id: 4, docType: 'client', name: 'Vaccination Card', description: '', status: 'pending' },
      { id: 5, docType: 'agency', name: 'Flight Itinerary', description: 'Auto-generated from booking', status: 'approved', uploadedAt: 'Jul 1, 2026', generated: true },
      { id: 6, docType: 'agency', name: 'Hotel Voucher', description: 'Manually uploaded confirmation', status: 'pending' },
    ],
  },
  {
    id: 2,
    tourCode: 'BK-2026-002',
    clientName: 'Mark Villanueva',
    clientEmail: 'mark.v@email.com',
    initials: 'MV',
    destination: 'Palawan Explorer',
    eta: 'Jul 15, 2026',
    bookingStatus: 'pending',
    pax: 4,
    requirements: [
      { id: 7, docType: 'client', name: 'Valid ID', description: 'Government-issued ID', status: 'uploaded', uploadedAt: 'Jul 4, 2026' },
      { id: 8, docType: 'client', name: 'Proof of Payment', description: '', status: 'pending' },
      { id: 9, docType: 'agency', name: 'Tour Confirmation', description: 'Auto-generated from booking', status: 'approved', uploadedAt: 'Jul 2, 2026', generated: true },
    ],
  },
  {
    id: 3,
    tourCode: 'BK-2026-003',
    clientName: 'Grace Lim',
    clientEmail: 'grace.lim@email.com',
    initials: 'GL',
    destination: 'Boracay Getaway',
    eta: 'Aug 2, 2026',
    bookingStatus: 'completed',
    pax: 2,
    requirements: [
      { id: 10, docType: 'client', name: 'Passport Copy', description: '', status: 'approved', uploadedAt: 'Jun 20, 2026' },
      { id: 11, docType: 'agency', name: 'Flight Itinerary', description: '', status: 'approved', uploadedAt: 'Jun 18, 2026', generated: true },
    ],
  },
];

export function docProgress(booking: DocBooking) {
  const total = booking.requirements.length;
  const submitted = booking.requirements.filter((r) => r.status !== 'pending').length;
  const approved = booking.requirements.filter((r) => r.status === 'approved').length;
  const rejected = booking.requirements.filter((r) => r.status === 'rejected').length;
  const pct = total === 0 ? 0 : Math.round((approved / total) * 100);
  return { total, submitted, approved, rejected, pct };
}

export const DOC_STATUS_META: Record<DocStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Awaiting Upload', bg: '#e5e7eb', fg: '#6b7280' },
  uploaded: { label: 'Uploaded', bg: '#dbeafe', fg: '#1d4ed8' },
  under_review: { label: 'Under Review', bg: '#fef3c7', fg: '#b45309' },
  approved: { label: 'Approved', bg: '#d1fae5', fg: '#065f46' },
  rejected: { label: 'Rejected', bg: '#fee2e2', fg: '#b91c1c' },
};
