import { ApiTour, TourAdditionalFee, TourDepartureDate, TourDiscount } from '@/services/api';

/**
 * Verbatim port of the website's client-side quotation math
 * (be_bookings.php's renderQuotation()/requiredDownpayment(), backed by
 * helpers/tours.php's priceTraveler()) — the website never round-trips to
 * the server to price a quote either, so this has to match
 * goventure-api/config/tour-pricing.php exactly or the wizard's Step 2
 * total would disagree with what booking-create.php actually charges.
 */

export type TravelerType = 'adult' | 'child' | 'infant';
export type TravelerRates = { adult: number; child: number; infant: number };

function applyDiscountAmount(basePrice: number, discount: TourDiscount | null): number {
  if (!discount) return 0;
  const amount = discount.type === 'percent' ? basePrice * (discount.value / 100) : discount.value;
  return Math.min(basePrice, Math.max(0, amount));
}

export function applyDiscount(basePrice: number, discount: TourDiscount | null): number {
  return basePrice - applyDiscountAmount(basePrice, discount);
}

/** Best (largest-savings) discount among a tour's active discounts, or null. Mirrors getActiveTourDiscount(). */
export function bestDiscount(discounts: TourDiscount[]): TourDiscount | null {
  let best: TourDiscount | null = null;
  let bestSaved = -1;
  for (const d of discounts) {
    const saved = applyDiscountAmount(1000, d);
    if (saved > bestSaved) {
      bestSaved = saved;
      best = d;
    }
  }
  return best;
}

export function sumAdditionalFees(fees: TourAdditionalFee[]): number {
  return fees.reduce((sum, f) => sum + f.amount, 0);
}

function travelerAgeAt(birthDate: string | null | undefined, atDateIso: string): number | null {
  if (!birthDate) return null;
  const bd = new Date(birthDate);
  const at = new Date(atDateIso);
  if (isNaN(bd.getTime()) || isNaN(at.getTime()) || bd > at) return null;
  let age = at.getFullYear() - bd.getFullYear();
  const m = at.getMonth() - bd.getMonth();
  if (m < 0 || (m === 0 && at.getDate() < bd.getDate())) age--;
  return age;
}

/** The per-tour child discount (ages 2-5 at departure) applies to this age. */
export function isChildDiscountEligible(age: number | null): boolean {
  return age !== null && age >= 2 && age <= 5;
}

/** Final per-pax price for one traveler. Mirrors priceTraveler() in config/tour-pricing.php exactly. */
export function priceTraveler(
  type: TravelerType,
  birthDate: string | null | undefined,
  departureDateIso: string,
  rates: TravelerRates,
  childDiscountValue: number,
  childDiscountType: 'percent' | 'fixed',
): number {
  const base = rates[type] ?? rates.adult;
  const age = travelerAgeAt(birthDate, departureDateIso);
  if (!isChildDiscountEligible(age)) return base;
  const discounted = childDiscountType === 'percent' ? base * (1 - childDiscountValue / 100) : base - childDiscountValue;
  return Math.max(0, discounted);
}

export type QuoteTraveler = { type: TravelerType; birthDate?: string | null; label: string };

export type BookingQuote = {
  rates: TravelerRates;
  total: number;
  /** Same order as the input travelers array. */
  perTravelerPrices: number[];
};

export function computeBookingQuote(
  tour: ApiTour,
  departureDate: TourDepartureDate,
  discounts: TourDiscount[],
  fees: TourAdditionalFee[],
  travelers: QuoteTraveler[],
): BookingQuote {
  const discount = bestDiscount(discounts);
  const feesTotal = sumAdditionalFees(fees);
  const additionalCost = departureDate.additionalCost;
  const adultBase = departureDate.adultPriceOverride ?? tour.adultPaxCost;

  const rates: TravelerRates = {
    adult: applyDiscount(adultBase, discount) + additionalCost + feesTotal,
    child: applyDiscount(adultBase, discount) + additionalCost + feesTotal,
    infant: applyDiscount(tour.toddlerPaxCost, discount) + additionalCost + feesTotal,
  };

  const perTravelerPrices = travelers.map((t) =>
    priceTraveler(t.type, t.birthDate, departureDate.departureDate, rates, tour.childDiscountAmount, tour.childDiscountType),
  );
  const total = Math.round(perTravelerPrices.reduce((sum, p) => sum + p, 0) * 100) / 100;

  return { rates, total, perTravelerPrices };
}

/** Required down payment for a partial plan, capped at the total. Mirrors be_bookings.php's requiredDownpayment(). */
export function requiredDownpayment(tour: ApiTour, total: number): number {
  const base = tour.downpayment ?? Math.round((total / 2) * 100) / 100;
  return Math.min(base, total);
}

/** True when a departure is too close for a partial-payment plan to make sense. Mirrors isPartialPaymentBlocked(). */
export function isPartialPaymentBlocked(departureDateIso: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dep = new Date(departureDateIso);
  dep.setHours(0, 0, 0, 0);
  if (dep < today) return true;
  const diffDays = Math.round((dep.getTime() - today.getTime()) / 86400000);
  return diffDays < 45;
}
