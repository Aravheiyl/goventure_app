export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type PaymentStatus = 'Fully Paid' | 'Partially Paid' | 'Pending' | 'Late';

export type Booking = {
  id: number;
  tourCode: string;
  clientName: string;
  clientEmail: string;
  initials: string;
  destination: string;
  eta: string;
  etd: string;
  pax: number;
  status: BookingStatus;
  totalPrice: number;
  paymentStatus: PaymentStatus;
  note: string;
};

export const BOOKINGS: Booking[] = [
  {
    id: 1,
    tourCode: 'BK-2026-001',
    clientName: 'Andrea Cruz',
    clientEmail: 'andrea.cruz@email.com',
    initials: 'AC',
    destination: 'Bali Adventure',
    eta: 'Jul 20, 2026',
    etd: 'Jul 27, 2026',
    pax: 2,
    status: 'confirmed',
    totalPrice: 48500,
    paymentStatus: 'Fully Paid',
    note: '',
  },
  {
    id: 2,
    tourCode: 'BK-2026-002',
    clientName: 'Mark Villanueva',
    clientEmail: 'mark.v@email.com',
    initials: 'MV',
    destination: 'Palawan Explorer',
    eta: 'Jul 15, 2026',
    etd: 'Jul 19, 2026',
    pax: 4,
    status: 'pending',
    totalPrice: 32000,
    paymentStatus: 'Partially Paid',
    note: '',
  },
  {
    id: 3,
    tourCode: 'BK-2026-003',
    clientName: 'Grace Lim',
    clientEmail: 'grace.lim@email.com',
    initials: 'GL',
    destination: 'Boracay Getaway',
    eta: 'Aug 2, 2026',
    etd: 'Aug 6, 2026',
    pax: 2,
    status: 'completed',
    totalPrice: 21750,
    paymentStatus: 'Fully Paid',
    note: 'Requested early check-in.',
  },
  {
    id: 4,
    tourCode: 'BK-2026-004',
    clientName: 'Ryan Torres',
    clientEmail: 'ryan.t@email.com',
    initials: 'RT',
    destination: 'Baguio Highlands',
    eta: 'Jul 10, 2026',
    etd: 'Jul 12, 2026',
    pax: 3,
    status: 'cancelled',
    totalPrice: 14900,
    paymentStatus: 'Late',
    note: 'Client requested cancellation due to schedule conflict.',
  },
  {
    id: 5,
    tourCode: 'BK-2026-005',
    clientName: 'Sofia Reyes',
    clientEmail: 'sofia.reyes@email.com',
    initials: 'SR',
    destination: 'Cebu Island Hop',
    eta: 'Aug 15, 2026',
    etd: 'Aug 19, 2026',
    pax: 2,
    status: 'confirmed',
    totalPrice: 27500,
    paymentStatus: 'Fully Paid',
    note: '',
  },
  {
    id: 6,
    tourCode: 'BK-2026-006',
    clientName: 'Daniel Ong',
    clientEmail: 'daniel.ong@email.com',
    initials: 'DO',
    destination: 'Siargao Surf Camp',
    eta: 'Sep 1, 2026',
    etd: 'Sep 6, 2026',
    pax: 1,
    status: 'pending',
    totalPrice: 19800,
    paymentStatus: 'Pending',
    note: '',
  },
];

export type Tour = {
  id: number;
  destination: string;
  subTitle: string;
  duration: string;
  adultPaxCost: number;
  childPaxCost: number;
  tourType: string;
  flightType: string;
  isActive: boolean;
  bookingCount: number;
  rating: number;
  includes: string[];
};

export const TOURS: Tour[] = [
  {
    id: 1,
    destination: 'Bali Adventure',
    subTitle: 'Tropical paradise with cultural charm',
    duration: '5 days, 4 nights',
    adultPaxCost: 14500,
    childPaxCost: 9800,
    tourType: 'Adventure',
    flightType: 'Round Trip',
    isActive: true,
    bookingCount: 48,
    rating: 4.9,
    includes: ['Tour guide', 'Transport'],
  },
  {
    id: 2,
    destination: 'Boracay Getaway',
    subTitle: 'White sand beaches and vibrant nightlife',
    duration: '4 days, 3 nights',
    adultPaxCost: 12800,
    childPaxCost: 8500,
    tourType: 'Beach',
    flightType: 'Round Trip',
    isActive: true,
    bookingCount: 39,
    rating: 4.7,
    includes: ['Tour guide', 'Transport', 'Buffet Meal'],
  },
  {
    id: 3,
    destination: 'Palawan Explorer',
    subTitle: 'Underground rivers and island hopping',
    duration: '6 days, 5 nights',
    adultPaxCost: 18900,
    childPaxCost: 12500,
    tourType: 'Adventure',
    flightType: 'Round Trip',
    isActive: true,
    bookingCount: 35,
    rating: 4.8,
    includes: ['Tour guide', 'Transport', 'Buffet Meal'],
  },
  {
    id: 4,
    destination: 'Baguio Highlands',
    subTitle: 'Cool mountain air and pine forests',
    duration: '3 days, 2 nights',
    adultPaxCost: 8500,
    childPaxCost: 5800,
    tourType: 'Family',
    flightType: 'No Flight',
    isActive: true,
    bookingCount: 28,
    rating: 4.5,
    includes: ['Transport'],
  },
  {
    id: 5,
    destination: 'Cebu Island Hop',
    subTitle: 'Whale sharks and heritage sites',
    duration: '4 days, 3 nights',
    adultPaxCost: 13200,
    childPaxCost: 8900,
    tourType: 'Adventure',
    flightType: 'Round Trip',
    isActive: true,
    bookingCount: 22,
    rating: 4.6,
    includes: ['Tour guide', 'Transport', 'Buffet Meal'],
  },
  {
    id: 6,
    destination: 'Siargao Surf Camp',
    subTitle: 'World-class waves and island vibes',
    duration: '5 days, 4 nights',
    adultPaxCost: 16500,
    childPaxCost: 11000,
    tourType: 'Adventure',
    flightType: 'Round Trip',
    isActive: false,
    bookingCount: 11,
    rating: 4.9,
    includes: ['Tour guide', 'Transport'],
  },
  {
    id: 7,
    destination: 'Bohol Discovery',
    subTitle: 'Chocolate Hills and tarsier sanctuaries',
    duration: '3 days, 2 nights',
    adultPaxCost: 9800,
    childPaxCost: 6500,
    tourType: 'Cultural',
    flightType: 'Round Trip',
    isActive: true,
    bookingCount: 19,
    rating: 4.4,
    includes: ['Tour guide', 'Buffet Meal'],
  },
];

export type PaymentMode = 'GCash' | 'Maya' | 'Bank Transfer' | 'Cash' | 'Card';

export type Payment = {
  id: number;
  tourCode: string;
  clientName: string;
  destination: string;
  payAmount: number;
  balance: number;
  payMode: PaymentMode;
  status: PaymentStatus;
  paymentDate: string;
};

export const PAYMENTS: Payment[] = [
  {
    id: 1,
    tourCode: 'BK-2026-001',
    clientName: 'Andrea Cruz',
    destination: 'Bali Adventure',
    payAmount: 48500,
    balance: 0,
    payMode: 'GCash',
    status: 'Fully Paid',
    paymentDate: 'Jul 18, 2026',
  },
  {
    id: 2,
    tourCode: 'BK-2026-002',
    clientName: 'Mark Villanueva',
    destination: 'Palawan Explorer',
    payAmount: 16000,
    balance: 16000,
    payMode: 'Bank Transfer',
    status: 'Partially Paid',
    paymentDate: 'Jul 10, 2026',
  },
  {
    id: 3,
    tourCode: 'BK-2026-003',
    clientName: 'Grace Lim',
    destination: 'Boracay Getaway',
    payAmount: 21750,
    balance: 0,
    payMode: 'Maya',
    status: 'Fully Paid',
    paymentDate: 'Jul 30, 2026',
  },
  {
    id: 4,
    tourCode: 'BK-2026-004',
    clientName: 'Ryan Torres',
    destination: 'Baguio Highlands',
    payAmount: 0,
    balance: 14900,
    payMode: 'Cash',
    status: 'Late',
    paymentDate: 'Jul 5, 2026',
  },
  {
    id: 5,
    tourCode: 'BK-2026-005',
    clientName: 'Sofia Reyes',
    destination: 'Cebu Island Hop',
    payAmount: 27500,
    balance: 0,
    payMode: 'Card',
    status: 'Fully Paid',
    paymentDate: 'Aug 10, 2026',
  },
  {
    id: 6,
    tourCode: 'BK-2026-006',
    clientName: 'Daniel Ong',
    destination: 'Siargao Surf Camp',
    payAmount: 5000,
    balance: 14800,
    payMode: 'GCash',
    status: 'Pending',
    paymentDate: 'Aug 25, 2026',
  },
];

export type PaymentMethod = {
  id: number;
  methodName: 'GCash' | 'Maya' | 'Bank Transfer';
  accountName: string;
};

export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: 1, methodName: 'GCash', accountName: 'GoVenture Travel & Tours' },
  { id: 2, methodName: 'Maya', accountName: 'GoVenture Travel & Tours' },
  { id: 3, methodName: 'Bank Transfer', accountName: 'BDO - 0012 3456 7890' },
];

export type AccountType = 'admin' | 'staff' | 'client';

export type Account = {
  id: number;
  type: AccountType;
  name: string;
  email: string;
  initials: string;
  roleLabel: string;
  address: string;
  contactNumber: string;
  createdAt: string;
};

export const ACCOUNTS: Account[] = [
  {
    id: 1,
    type: 'admin',
    name: 'Maria Santos',
    email: 'maria.santos@goventure.ph',
    initials: 'MS',
    roleLabel: 'Administrator',
    address: 'Quezon City, Metro Manila',
    contactNumber: '0917 123 4567',
    createdAt: 'January 5, 2025',
  },
  {
    id: 2,
    type: 'staff',
    name: 'Carlos Dizon',
    email: 'carlos.dizon@goventure.ph',
    initials: 'CD',
    roleLabel: 'Staff',
    address: 'Makati City, Metro Manila',
    contactNumber: '0918 234 5678',
    createdAt: 'March 12, 2025',
  },
  {
    id: 3,
    type: 'staff',
    name: 'Patricia Reyes',
    email: 'patricia.reyes@goventure.ph',
    initials: 'PR',
    roleLabel: 'Staff',
    address: 'Quezon City, Metro Manila',
    contactNumber: '0925 901 2345',
    createdAt: 'April 8, 2025',
  },
  {
    id: 4,
    type: 'client',
    name: 'Andrea Cruz',
    email: 'andrea.cruz@email.com',
    initials: 'AC',
    roleLabel: 'Client',
    address: 'Pasig City, Metro Manila',
    contactNumber: '0919 345 6789',
    createdAt: 'June 1, 2025',
  },
  {
    id: 5,
    type: 'client',
    name: 'Mark Villanueva',
    email: 'mark.v@email.com',
    initials: 'MV',
    roleLabel: 'Client',
    address: 'Taguig City, Metro Manila',
    contactNumber: '0920 456 7890',
    createdAt: 'June 3, 2025',
  },
  {
    id: 6,
    type: 'client',
    name: 'Grace Lim',
    email: 'grace.lim@email.com',
    initials: 'GL',
    roleLabel: 'Client',
    address: 'Mandaluyong City, Metro Manila',
    contactNumber: '0921 567 8901',
    createdAt: 'June 10, 2025',
  },
  {
    id: 7,
    type: 'client',
    name: 'Ryan Torres',
    email: 'ryan.t@email.com',
    initials: 'RT',
    roleLabel: 'Client',
    address: 'Manila City',
    contactNumber: '0922 678 9012',
    createdAt: 'June 15, 2025',
  },
  {
    id: 8,
    type: 'client',
    name: 'Sofia Reyes',
    email: 'sofia.reyes@email.com',
    initials: 'SR',
    roleLabel: 'Client',
    address: 'Antipolo City, Rizal',
    contactNumber: '0923 789 0123',
    createdAt: 'June 20, 2025',
  },
  {
    id: 9,
    type: 'client',
    name: 'Daniel Ong',
    email: 'daniel.ong@email.com',
    initials: 'DO',
    roleLabel: 'Client',
    address: 'Marikina City, Metro Manila',
    contactNumber: '0924 890 1234',
    createdAt: 'July 1, 2025',
  },
];
