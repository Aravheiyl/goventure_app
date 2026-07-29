import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DatePickerField } from '@/components/shared/date-picker-field';
import { DepartureDateCalendar } from '@/components/shared/departure-date-calendar';
import { Brand, BrandFonts } from '@/constants/brand';
import {
  ApiBooking,
  ApiTour,
  BookingPrefillResponse,
  NewBookingTraveler,
  SavedTraveler,
  TourAdditionalFee,
  TourDepartureDate,
  TourDiscount,
} from '@/services/api';
import { createBooking, getBookingPrefill } from '@/services/bookings';
import {
  computeBookingQuote,
  isPartialPaymentBlocked,
  QuoteTraveler,
  requiredDownpayment,
} from '@/utils/booking-pricing';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

const STEP_LABELS = ['Trip & Guest Details', 'Quotation', 'Payment'];

type GuestForm = {
  key: string;
  type: 'adult' | 'child' | 'infant';
  fname: string;
  mname: string;
  surname: string;
  gender: string;
  birthDate: string;
  nationality: string;
  passportNum: string;
  passportExpiry: string;
  validIdType: string;
  validIdExpiry: string;
  validIdFileUri: string | null;
  passportScanFileUri: string | null;
  savedTravelerId: number | null;
  saveTraveler: boolean;
};

let guestKeySeq = 0;
function newGuest(type: GuestForm['type']): GuestForm {
  guestKeySeq += 1;
  return {
    key: `g${guestKeySeq}`,
    type,
    fname: '',
    mname: '',
    surname: '',
    gender: 'Female',
    birthDate: '',
    nationality: 'Filipino',
    passportNum: '',
    passportExpiry: '',
    validIdType: '',
    validIdExpiry: '',
    validIdFileUri: null,
    passportScanFileUri: null,
    savedTravelerId: null,
    saveTraveler: false,
  };
}

export function BookingWizardModal({
  visible,
  tour,
  departureDates,
  discounts,
  additionalFees,
  onClose,
  onBooked,
}: {
  visible: boolean;
  tour: ApiTour;
  departureDates: TourDepartureDate[];
  discounts: TourDiscount[];
  additionalFees: TourAdditionalFee[];
  onClose: () => void;
  onBooked: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [prefill, setPrefill] = useState<BookingPrefillResponse | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ApiBooking | null>(null);

  const [departureDateId, setDepartureDateId] = useState<string | null>(null);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [organizerTraveling, setOrganizerTraveling] = useState(true);

  const [fname, setFname] = useState('');
  const [mname, setMname] = useState('');
  const [surname, setSurname] = useState('');
  const [contact, setContact] = useState('');
  const [gender, setGender] = useState('Female');
  const [birthDate, setBirthDate] = useState('');
  const [nationality, setNationality] = useState('Filipino');
  const [passportNum, setPassportNum] = useState('');
  const [passportExpiry, setPassportExpiry] = useState('');
  const [validIdType, setValidIdType] = useState('');
  const [validIdExpiry, setValidIdExpiry] = useState('');
  const [validIdFileUri, setValidIdFileUri] = useState<string | null>(null);
  const [passportScanFileUri, setPassportScanFileUri] = useState<string | null>(null);
  const [showPrimaryDocsForm, setShowPrimaryDocsForm] = useState(false);

  const [guests, setGuests] = useState<GuestForm[]>([]);
  const [specialRequest, setSpecialRequest] = useState('');
  const [savedPickerForGuest, setSavedPickerForGuest] = useState<string | null>(null);

  const [paymentType, setPaymentType] = useState<'full' | 'partial'>('full');
  const [payMode, setPayMode] = useState('');
  const [payReference, setPayReference] = useState('');
  const [paymentProofUri, setPaymentProofUri] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setConfirmedBooking(null);
    setPrefill(null);
    getBookingPrefill()
      .then((p) => {
        setPrefill(p);
        setFname(p.profile.fname);
        setMname(p.profile.mname);
        setSurname(p.profile.surname);
        setContact(p.profile.contactNumber);
        setGender(p.profile.gender || 'Female');
        setBirthDate(p.profile.dateOfBirth ?? '');
        setNationality(p.profile.nationality || 'Filipino');
        setPassportNum(p.profile.passportNum ?? '');
        setPassportExpiry(p.profile.passportExpiry ?? '');
        setValidIdType(p.profile.validIdType ?? '');
        setValidIdExpiry(p.profile.validIdExpiry ?? '');
        setShowPrimaryDocsForm(!p.passportOnFile);
        setPayMode((prev) => prev || p.paymentMethods[0]?.methodName || 'GCash');
      })
      .catch(() => {});
    const firstAvailable = departureDates.find((d) => d.isAvailable) ?? departureDates[0] ?? null;
    setDepartureDateId(firstAvailable?.departureDate ?? null);
    setAdults(1);
    setChildren(0);
    setInfants(0);
    setOrganizerTraveling(true);
    setGuests([]);
    setSpecialRequest('');
    setPaymentType('full');
    setPayReference('');
    setPaymentProofUri(null);
    setValidIdFileUri(null);
    setPassportScanFileUri(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    const neededAdultGuests = organizerTraveling ? Math.max(0, adults - 1) : adults;
    setGuests((prev) => {
      const next: GuestForm[] = [];
      let idx = 0;
      for (let i = 0; i < neededAdultGuests; i++) {
        next.push(prev[idx] ?? newGuest('adult'));
        idx++;
      }
      for (let i = 0; i < children; i++) {
        next.push(prev[idx] ?? newGuest('child'));
        idx++;
      }
      for (let i = 0; i < infants; i++) {
        next.push(prev[idx] ?? newGuest('infant'));
        idx++;
      }
      return next;
    });
  }, [adults, children, infants, organizerTraveling]);

  const selectedDeparture = departureDates.find((d) => d.departureDate === departureDateId) ?? null;

  const quoteTravelers: QuoteTraveler[] = useMemo(() => {
    const list: QuoteTraveler[] = [];
    if (organizerTraveling) {
      list.push({ type: 'adult', birthDate: birthDate || null, label: `${fname} ${surname}`.trim() || 'You (Lead Traveler)' });
    }
    guests.forEach((g) => {
      list.push({ type: g.type, birthDate: g.birthDate || null, label: `${g.fname} ${g.surname}`.trim() });
    });
    return list;
  }, [organizerTraveling, birthDate, fname, surname, guests]);

  const quote = selectedDeparture
    ? computeBookingQuote(tour, selectedDeparture, discounts, additionalFees, quoteTravelers)
    : null;
  const total = quote?.total ?? 0;
  const partialBlocked = selectedDeparture ? isPartialPaymentBlocked(selectedDeparture.departureDate) : true;
  const downpayment = requiredDownpayment(tour, total);
  const dueNow = paymentType === 'partial' && !partialBlocked ? downpayment : total;
  const remaining = Math.max(0, Math.round((total - dueNow) * 100) / 100);

  const paxLabel = useMemo(() => {
    const parts: string[] = [];
    if (adults > 0) parts.push(`${adults} Adult${adults !== 1 ? 's' : ''}`);
    if (children > 0) parts.push(`${children} Child${children !== 1 ? 'ren' : ''}`);
    if (infants > 0) parts.push(`${infants} Infant${infants !== 1 ? 's' : ''}`);
    return parts.join(', ') || 'No guests yet';
  }, [adults, children, infants]);

  const primaryPassportOnFile = !!prefill?.passportOnFile;

  const pickPrimaryValidId = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload your ID.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setValidIdFileUri(result.assets[0].uri);
  };

  const pickPrimaryPassportScan = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload your passport.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setPassportScanFileUri(result.assets[0].uri);
  };

  const updateGuest = (key: string, patch: Partial<GuestForm>) => {
    setGuests((prev) => prev.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  };

  const fillGuestFromSaved = (key: string, saved: SavedTraveler) => {
    updateGuest(key, {
      fname: saved.fname,
      mname: saved.mname ?? '',
      surname: saved.surname,
      gender: saved.gender ?? 'Female',
      birthDate: saved.birthDate ?? '',
      nationality: saved.nationality ?? 'Filipino',
      passportNum: saved.passportNum ?? '',
      passportExpiry: saved.passportExpiry ?? '',
      validIdType: saved.validIdType ?? '',
      validIdExpiry: saved.validIdExpiry ?? '',
      savedTravelerId: saved.id,
    });
    setSavedPickerForGuest(null);
  };

  const pickGuestFile = async (key: string, field: 'validIdFileUri' | 'passportScanFileUri') => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload a file.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    updateGuest(key, { [field]: result.assets[0].uri } as Partial<GuestForm>);
  };

  const pickPaymentProof = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload proof of payment.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setPaymentProofUri(result.assets[0].uri);
  };

  const goStep2 = () => {
    if (!selectedDeparture) {
      Alert.alert('Pick a departure date', 'Please select a date from the calendar.');
      return;
    }
    const requestedPax = quoteTravelers.length;
    if (!fname.trim() || !surname.trim()) {
      Alert.alert('Missing information', 'Please enter your full name.');
      return;
    }
    if (organizerTraveling && !primaryPassportOnFile) {
      if (!passportNum.trim() || !passportExpiry.trim() || !validIdType.trim() || !validIdExpiry.trim() || !validIdFileUri) {
        Alert.alert(
          'Passport and ID required',
          "This is required since none is on file yet (or it's expired). You won't be asked again after this.",
        );
        return;
      }
    }
    if (requestedPax === 0) {
      Alert.alert('Add at least one traveler', 'Please add at least one adult, child, or infant.');
      return;
    }
    setStep(2);
  };

  const submitBooking = async () => {
    if (!payMode) {
      Alert.alert('Payment method required', 'Please select a payment method.');
      return;
    }
    if (!payReference.trim()) {
      Alert.alert('Payment reference required', 'Please enter your payment reference number.');
      return;
    }
    if (!selectedDeparture) return;

    const otherTravelers: NewBookingTraveler[] = guests.map((g) => ({
      type: g.type,
      fname: g.fname,
      mname: g.mname,
      surname: g.surname,
      gender: g.gender,
      birthDate: g.birthDate || null,
      nationality: g.nationality,
      passportNum: g.passportNum,
      passportExpiry: g.passportExpiry,
      validIdType: g.validIdType,
      validIdExpiry: g.validIdExpiry,
      savedTravelerId: g.savedTravelerId,
      saveTraveler: g.saveTraveler,
      validIdFileUri: g.validIdFileUri,
      passportScanFileUri: g.passportScanFileUri,
    }));

    setSubmitting(true);
    try {
      const booking = await createBooking({
        tourId: tour.id,
        travelDateId: selectedDeparture.id,
        organizerTraveling,
        adults,
        children,
        infants,
        payMode,
        payReference: payReference.trim(),
        specialRequest: specialRequest.trim() || undefined,
        paymentType: partialBlocked ? 'full' : paymentType,
        fname: fname.trim(),
        mname: mname.trim() || undefined,
        surname: surname.trim(),
        contact: contact.trim() || undefined,
        gender,
        birthDate: birthDate || null,
        nationality,
        passportNum,
        passportExpiry,
        validIdType,
        validIdExpiry,
        validIdFileUri,
        passportScanFileUri,
        otherTravelers,
        paymentProofUri,
      });
      setConfirmedBooking(booking);
    } catch (e) {
      Alert.alert('Could not submit booking', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Book Your Tour</Text>
            <Text style={styles.headerSubtitle}>
              {confirmedBooking ? 'Your booking has been submitted.' : 'Complete your booking in 3 easy steps'}
            </Text>
          </View>
          <Pressable style={styles.closeButton} onPress={onClose} hitSlop={6}>
            <Ionicons name="close" size={14} color={Brand.white} />
            <Text style={styles.closeButtonText}>Close</Text>
          </Pressable>
        </LinearGradient>

        {!confirmedBooking && (
          <View style={styles.stepRow}>
            {STEP_LABELS.flatMap((label, i) => {
              const n = (i + 1) as 1 | 2 | 3;
              const active = step === n;
              const done = step > n;
              const item = (
                <View key={`item-${label}`} style={styles.stepItemInline}>
                  <View style={[styles.stepCircle, active && styles.stepCircleActive, done && styles.stepCircleDone]}>
                    {done ? (
                      <Ionicons name="checkmark" size={12} color={Brand.white} />
                    ) : (
                      <Text style={[styles.stepCircleText, active && styles.stepCircleTextActive]}>{n}</Text>
                    )}
                  </View>
                  <Text style={[styles.stepLabel, active && styles.stepLabelActive]} numberOfLines={1}>
                    {label}
                  </Text>
                </View>
              );
              if (i === STEP_LABELS.length - 1) return [item];
              return [item, <View key={`conn-${label}`} style={[styles.stepConnector, done && styles.stepConnectorDone]} />];
            })}
          </View>
        )}

        {confirmedBooking ? (
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <ConfirmationView booking={confirmedBooking} onDone={() => { onClose(); onBooked(); }} />
          </ScrollView>
        ) : !prefill ? (
          <ActivityIndicator color={Brand.teal} style={{ marginVertical: 32 }} />
        ) : (
          <>
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <TripSummaryCard tour={tour} selectedDeparture={selectedDeparture} paxLabel={paxLabel} total={total} />

              {step === 1 && (
                <Step1
                  tour={tour}
                  departureDates={departureDates}
                  departureDateId={departureDateId}
                  onSelectDeparture={setDepartureDateId}
                  adults={adults}
                  onAdults={setAdults}
                  children={children}
                  onChildren={setChildren}
                  infants={infants}
                  onInfants={setInfants}
                  organizerTraveling={organizerTraveling}
                  onOrganizerTraveling={(v) => {
                    setOrganizerTraveling(v);
                    if (!v) {
                      setBirthDate('');
                      setPassportNum('');
                      setPassportExpiry('');
                      setValidIdType('');
                      setValidIdExpiry('');
                      setValidIdFileUri(null);
                      setPassportScanFileUri(null);
                    }
                  }}
                  fname={fname}
                  onFname={setFname}
                  mname={mname}
                  onMname={setMname}
                  surname={surname}
                  onSurname={setSurname}
                  contact={contact}
                  onContact={setContact}
                  gender={gender}
                  onGender={setGender}
                  birthDate={birthDate}
                  onBirthDate={setBirthDate}
                  nationality={nationality}
                  onNationality={setNationality}
                  passportNum={passportNum}
                  onPassportNum={setPassportNum}
                  passportExpiry={passportExpiry}
                  onPassportExpiry={setPassportExpiry}
                  validIdType={validIdType}
                  onValidIdType={setValidIdType}
                  validIdExpiry={validIdExpiry}
                  onValidIdExpiry={setValidIdExpiry}
                  validIdFileUri={validIdFileUri}
                  onPickValidId={pickPrimaryValidId}
                  passportScanFileUri={passportScanFileUri}
                  onPickPassportScan={pickPrimaryPassportScan}
                  passportOnFile={primaryPassportOnFile}
                  passportExpiringSoon={!!prefill.passportExpiringSoon}
                  showPrimaryDocsForm={showPrimaryDocsForm}
                  onShowPrimaryDocsForm={() => setShowPrimaryDocsForm(true)}
                  validIdTypes={prefill.validIdTypes}
                  guests={guests}
                  onUpdateGuest={updateGuest}
                  onPickGuestFile={pickGuestFile}
                  savedTravelers={prefill.savedTravelers}
                  savedPickerForGuest={savedPickerForGuest}
                  onOpenSavedPicker={setSavedPickerForGuest}
                  onFillGuestFromSaved={fillGuestFromSaved}
                  specialRequest={specialRequest}
                  onSpecialRequest={setSpecialRequest}
                />
              )}
              {step === 2 && (
                <Step2
                  tour={tour}
                  quote={quote}
                  quoteTravelers={quoteTravelers}
                  selectedDeparture={selectedDeparture}
                />
              )}
              {step === 3 && (
                <Step3
                  total={total}
                  paymentType={paymentType}
                  onPaymentType={setPaymentType}
                  partialBlocked={partialBlocked}
                  downpayment={downpayment}
                  dueNow={dueNow}
                  remaining={remaining}
                  paymentMethods={prefill.paymentMethods}
                  payMode={payMode}
                  onPayMode={setPayMode}
                  payReference={payReference}
                  onPayReference={setPayReference}
                  paymentProofUri={paymentProofUri}
                  onPickProof={pickPaymentProof}
                />
              )}
            </ScrollView>

            <View style={styles.footer}>
              <Pressable
                style={styles.btnCancel}
                onPress={() => (step === 1 ? onClose() : setStep((s) => ((s - 1) as 1 | 2 | 3)))}
                disabled={submitting}>
                <Text style={styles.btnCancelText}>{step === 1 ? 'Cancel' : '← Back'}</Text>
              </Pressable>
              <Pressable
                style={styles.btnSubmit}
                onPress={step === 1 ? goStep2 : step === 2 ? () => setStep(3) : submitBooking}
                disabled={submitting || !prefill}>
                {submitting ? (
                  <ActivityIndicator color={Brand.white} size="small" />
                ) : (
                  <Text style={styles.btnSubmitText}>
                    {step === 1 ? 'Next Step →' : step === 2 ? 'Proceed to Payment →' : 'Confirm Booking ✓'}
                  </Text>
                )}
              </Pressable>
            </View>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

// ─── Trip Summary (persistent across all steps) ────────────────────────────

function TripSummaryCard({
  tour,
  selectedDeparture,
  paxLabel,
  total,
}: {
  tour: ApiTour;
  selectedDeparture: TourDepartureDate | null;
  paxLabel: string;
  total: number;
}) {
  return (
    <View style={styles.tripCard}>
      <LinearGradient colors={[Brand.teal, Brand.teal2]} style={styles.tripCardHeader}>
        <Text style={styles.tripCardHeaderText}>Trip Summary</Text>
      </LinearGradient>
      <View style={styles.tripCardBody}>
        {!!tour.coverImageUrl && <Image source={{ uri: tour.coverImageUrl }} style={styles.tripCardImage} contentFit="cover" />}
        <Text style={styles.tripCardDest}>{tour.destination}</Text>
        <View style={styles.tripCardRow}>
          <Ionicons name="location-outline" size={12} color={Brand.muted} />
          <Text style={styles.tripCardRowText}>{tour.subTitle || tour.destination}</Text>
        </View>
        <View style={styles.tripCardRow}>
          <Ionicons name="calendar-outline" size={12} color={Brand.muted} />
          <Text style={styles.tripCardRowText}>
            {selectedDeparture
              ? new Date(selectedDeparture.departureDate).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Select dates'}
          </Text>
        </View>
        <View style={styles.tripCardRow}>
          <Ionicons name="person-outline" size={12} color={Brand.muted} />
          <Text style={styles.tripCardRowText}>{paxLabel}</Text>
        </View>
        <View style={styles.tripCardTotalBox}>
          <Text style={styles.tripCardTotalLabel}>TOTAL</Text>
          <Text style={styles.tripCardTotalValue}>₱{total.toLocaleString()}</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Step 1 ─────────────────────────────────────────────────────────────────

function Step1(props: {
  tour: ApiTour;
  departureDates: TourDepartureDate[];
  departureDateId: string | null;
  onSelectDeparture: (iso: string) => void;
  adults: number;
  onAdults: (v: number) => void;
  children: number;
  onChildren: (v: number) => void;
  infants: number;
  onInfants: (v: number) => void;
  organizerTraveling: boolean;
  onOrganizerTraveling: (v: boolean) => void;
  fname: string;
  onFname: (v: string) => void;
  mname: string;
  onMname: (v: string) => void;
  surname: string;
  onSurname: (v: string) => void;
  contact: string;
  onContact: (v: string) => void;
  gender: string;
  onGender: (v: string) => void;
  birthDate: string;
  onBirthDate: (v: string) => void;
  nationality: string;
  onNationality: (v: string) => void;
  passportNum: string;
  onPassportNum: (v: string) => void;
  passportExpiry: string;
  onPassportExpiry: (v: string) => void;
  validIdType: string;
  onValidIdType: (v: string) => void;
  validIdExpiry: string;
  onValidIdExpiry: (v: string) => void;
  validIdFileUri: string | null;
  onPickValidId: () => void;
  passportScanFileUri: string | null;
  onPickPassportScan: () => void;
  passportOnFile: boolean;
  passportExpiringSoon: boolean;
  showPrimaryDocsForm: boolean;
  onShowPrimaryDocsForm: () => void;
  validIdTypes: string[];
  guests: GuestForm[];
  onUpdateGuest: (key: string, patch: Partial<GuestForm>) => void;
  onPickGuestFile: (key: string, field: 'validIdFileUri' | 'passportScanFileUri') => void;
  savedTravelers: SavedTraveler[];
  savedPickerForGuest: string | null;
  onOpenSavedPicker: (key: string | null) => void;
  onFillGuestFromSaved: (key: string, saved: SavedTraveler) => void;
  specialRequest: string;
  onSpecialRequest: (v: string) => void;
}) {
  const p = props;
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.sectionTitle}>Departure Date</Text>
      {p.departureDates.length === 0 ? (
        <Text style={styles.emptyHint}>No departure dates have been scheduled for this tour yet.</Text>
      ) : (
        <DepartureDateCalendar
          mode="select"
          basePrice={p.tour.adultPaxCost}
          dates={p.departureDates.map((d) => ({ departureDate: d.departureDate, priceOverride: d.priceOverride }))}
          selectedDate={p.departureDateId}
          onSelect={p.onSelectDeparture}
        />
      )}

      <View style={styles.fieldRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.fieldLabel}>Adults</Text>
          <Stepper value={p.adults} onChange={(v) => p.onAdults(Math.max(1, v))} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.fieldLabel}>Children</Text>
          <Stepper value={p.children} onChange={(v) => p.onChildren(Math.max(0, v))} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.fieldLabel}>Infants</Text>
          <Stepper value={p.infants} onChange={(v) => p.onInfants(Math.max(0, v))} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Guest Information</Text>
      <Pressable style={styles.checkRow} onPress={() => p.onOrganizerTraveling(!p.organizerTraveling)}>
        <View style={[styles.checkbox, p.organizerTraveling && styles.checkboxChecked]}>
          {p.organizerTraveling && <Ionicons name="checkmark" size={12} color={Brand.white} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.checkLabel}>I am also traveling</Text>
          <Text style={styles.checkSubLabel}>Uncheck if you&apos;re only creating this booking for others.</Text>
        </View>
      </Pressable>

      <View style={styles.sectionCard}>
        <Field label="First Name" value={p.fname} onChangeText={p.onFname} />
        <Field label="Middle Name" value={p.mname} onChangeText={p.onMname} />
        <Field label="Last Name" value={p.surname} onChangeText={p.onSurname} />
        <Field label="Contact Number" value={p.contact} onChangeText={p.onContact} keyboardType="phone-pad" />
        <Text style={styles.fieldLabel}>Gender</Text>
        <RadioRow options={['Female', 'Male']} value={p.gender} onChange={p.onGender} />

        {p.organizerTraveling && (
          <>
            {p.passportOnFile && !p.showPrimaryDocsForm ? (
              <View style={styles.onFileCard}>
                <Ionicons name="checkmark-circle" size={16} color={Brand.teal2} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.onFileText}>
                    Passport & valid ID on file — passport {p.passportNum}, expires {p.passportExpiry}
                  </Text>
                  {p.passportExpiringSoon && <Text style={styles.onFileWarn}>⚠ Expiring soon</Text>}
                </View>
                <Pressable onPress={p.onShowPrimaryDocsForm} hitSlop={4}>
                  <Text style={styles.updateLink}>Update</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={styles.docsHint}>
                  {p.passportOnFile
                    ? 'Update your passport/ID below.'
                    : "We don't have a passport/ID on file for you yet (or it's expired) — this is required for your first booking, and you won't be asked again after this."}
                </Text>
                <DatePickerField
                  label="Birth Date"
                  value={p.birthDate}
                  onChange={p.onBirthDate}
                  maximumDate={new Date()}
                  containerStyle={{ marginBottom: 10 }}
                />
                <Field label="Nationality" value={p.nationality} onChangeText={p.onNationality} />
                <Field label="Passport Number *" value={p.passportNum} onChangeText={p.onPassportNum} />
                <DatePickerField
                  label="Passport Expiry *"
                  value={p.passportExpiry}
                  onChange={p.onPassportExpiry}
                  containerStyle={{ marginBottom: 10 }}
                />
                <Text style={styles.fieldLabel}>Valid ID Type *</Text>
                <PillRow options={p.validIdTypes} value={p.validIdType} onChange={p.onValidIdType} />
                <DatePickerField
                  label="ID Expiry *"
                  value={p.validIdExpiry}
                  onChange={p.onValidIdExpiry}
                  containerStyle={{ marginBottom: 10 }}
                />
                <UploadButton label="Upload Valid ID *" fileUri={p.validIdFileUri} onPress={p.onPickValidId} />
                <UploadButton
                  label="Upload Passport Scan (optional)"
                  fileUri={p.passportScanFileUri}
                  onPress={p.onPickPassportScan}
                />
              </>
            )}
          </>
        )}
      </View>

      <Text style={styles.sectionTitle}>Other Guests on This Booking</Text>
      <Text style={styles.sectionHint}>Add details for everyone else traveling on this booking.</Text>
      {p.guests.length === 0 ? (
        <Text style={styles.emptyHint}>No other guests yet — increase the counters above to add them.</Text>
      ) : (
        p.guests.map((g, i) => (
          <GuestCard
            key={g.key}
            guest={g}
            index={i}
            savedTravelers={p.savedTravelers}
            pickerOpen={p.savedPickerForGuest === g.key}
            onOpenPicker={() => p.onOpenSavedPicker(g.key)}
            onClosePicker={() => p.onOpenSavedPicker(null)}
            onFillFromSaved={(saved) => p.onFillGuestFromSaved(g.key, saved)}
            onChange={(patch) => p.onUpdateGuest(g.key, patch)}
            onPickFile={(field) => p.onPickGuestFile(g.key, field)}
          />
        ))
      )}

      <Text style={styles.sectionTitle}>Special Request/s</Text>
      <TextInput
        style={[styles.input, styles.textarea]}
        value={p.specialRequest}
        onChangeText={(t) => p.onSpecialRequest(t.slice(0, 255))}
        placeholder="Write any requests… (max 255 characters)"
        placeholderTextColor={Brand.muted}
        multiline
      />
    </View>
  );
}

function GuestCard({
  guest,
  index,
  savedTravelers,
  pickerOpen,
  onOpenPicker,
  onClosePicker,
  onFillFromSaved,
  onChange,
  onPickFile,
}: {
  guest: GuestForm;
  index: number;
  savedTravelers: SavedTraveler[];
  pickerOpen: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  onFillFromSaved: (saved: SavedTraveler) => void;
  onChange: (patch: Partial<GuestForm>) => void;
  onPickFile: (field: 'validIdFileUri' | 'passportScanFileUri') => void;
}) {
  const typeLabel = guest.type.charAt(0).toUpperCase() + guest.type.slice(1);
  return (
    <View style={styles.sectionCard}>
      <Text style={styles.guestTitle}>
        {typeLabel} — Guest {index + (guest.type === 'adult' ? 2 : 1)}
      </Text>

      {savedTravelers.length > 0 && (
        <>
          <Pressable style={styles.savedPickerBtn} onPress={onOpenPicker}>
            <Ionicons name="people-outline" size={13} color={Brand.teal2} />
            <Text style={styles.savedPickerBtnText}>
              {guest.savedTravelerId
                ? savedTravelers.find((s) => s.id === guest.savedTravelerId)?.label ?? 'Saved traveler'
                : 'Fill from a saved traveler (optional)'}
            </Text>
            <Ionicons name="chevron-down" size={13} color={Brand.muted} />
          </Pressable>
          <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={onClosePicker}>
            <Pressable style={styles.pickerBackdrop} onPress={onClosePicker}>
              <Pressable style={styles.pickerCard} onPress={(e) => e.stopPropagation()}>
                <Text style={styles.pickerTitle}>Fill from a saved traveler</Text>
                <ScrollView style={{ maxHeight: 300 }}>
                  <Pressable
                    style={styles.pickerOption}
                    onPress={() => {
                      onChange({ savedTravelerId: null });
                      onClosePicker();
                    }}>
                    <Text style={styles.pickerOptionText}>— Type details manually —</Text>
                  </Pressable>
                  {savedTravelers.map((s) => (
                    <Pressable key={s.id} style={styles.pickerOption} onPress={() => onFillFromSaved(s)}>
                      <Text style={styles.pickerOptionText}>{s.label}</Text>
                      {guest.savedTravelerId === s.id && <Ionicons name="checkmark" size={16} color={Brand.teal2} />}
                    </Pressable>
                  ))}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
          {guest.savedTravelerId != null &&
            (() => {
              const saved = savedTravelers.find((s) => s.id === guest.savedTravelerId);
              if (!saved) return null;
              return (
                <Text style={styles.savedStatusText}>
                  {saved.hasValidId ? '✓ Filled in — using their ID already on file.' : '✓ Filled in — no ID on file for them yet, please upload one.'}
                </Text>
              );
            })()}
        </>
      )}

      <Field label="First Name" value={guest.fname} onChangeText={(v) => onChange({ fname: v })} />
      <Field label="Middle Name" value={guest.mname} onChangeText={(v) => onChange({ mname: v })} />
      <Field label="Last Name" value={guest.surname} onChangeText={(v) => onChange({ surname: v })} />
      <Text style={styles.fieldLabel}>Gender</Text>
      <RadioRow options={['Female', 'Male']} value={guest.gender} onChange={(v) => onChange({ gender: v })} />
      <DatePickerField
        label="Birth Date"
        value={guest.birthDate}
        onChange={(v) => onChange({ birthDate: v })}
        maximumDate={new Date()}
        containerStyle={{ marginBottom: 10 }}
      />
      <Field label="Nationality" value={guest.nationality} onChangeText={(v) => onChange({ nationality: v })} />
      <Field label="Passport Number (optional)" value={guest.passportNum} onChangeText={(v) => onChange({ passportNum: v })} />
      <DatePickerField
        label="Passport Expiry (optional)"
        value={guest.passportExpiry}
        onChange={(v) => onChange({ passportExpiry: v })}
        containerStyle={{ marginBottom: 10 }}
      />
      <Field label="Valid ID Type (optional)" value={guest.validIdType} onChangeText={(v) => onChange({ validIdType: v })} />
      <DatePickerField
        label="ID Expiry (optional)"
        value={guest.validIdExpiry}
        onChange={(v) => onChange({ validIdExpiry: v })}
        containerStyle={{ marginBottom: 10 }}
      />
      <UploadButton label="Upload ID (optional)" fileUri={guest.validIdFileUri} onPress={() => onPickFile('validIdFileUri')} />

      <Pressable style={styles.checkRow} onPress={() => onChange({ saveTraveler: !guest.saveTraveler })}>
        <View style={[styles.checkbox, guest.saveTraveler && styles.checkboxChecked]}>
          {guest.saveTraveler && <Ionicons name="checkmark" size={12} color={Brand.white} />}
        </View>
        <Text style={styles.checkLabel}>Save this traveler for next time</Text>
      </Pressable>
    </View>
  );
}

// ─── Step 2 ─────────────────────────────────────────────────────────────────

function Step2({
  tour,
  quote,
  quoteTravelers,
  selectedDeparture,
}: {
  tour: ApiTour;
  quote: ReturnType<typeof computeBookingQuote> | null;
  quoteTravelers: QuoteTraveler[];
  selectedDeparture: TourDepartureDate | null;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.sectionTitle}>Detailed Quotation</Text>
      <View style={styles.sectionCard}>
        <DetailRow label="Tour" value={tour.destination} />
        <DetailRow
          label="Departure"
          value={
            selectedDeparture
              ? new Date(selectedDeparture.departureDate).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '—'
          }
        />
        {quote &&
          quoteTravelers.map((t, i) => (
            <DetailRow key={i} label={`${t.label || 'Guest'} (${t.type})`} value={`₱${quote.perTravelerPrices[i].toLocaleString()}`} />
          ))}
        <View style={styles.totalDivider} />
        <DetailRow label="TOTAL" value={`₱${(quote?.total ?? 0).toLocaleString()}`} emphasize />
      </View>

      <Text style={styles.sectionTitle}>Traveler Manifest</Text>
      <View style={styles.sectionCard}>
        {quoteTravelers.map((t, i) => (
          <View key={i} style={styles.manifestRow}>
            <Text style={styles.manifestRowText}>
              {i + 1}. {t.label || '(unnamed guest)'}
            </Text>
            <Text style={styles.manifestRowBadge}>
              {t.type.charAt(0).toUpperCase() + t.type.slice(1)}
              {i === 0 ? ' (Lead Traveler)' : ''}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Step 3 ─────────────────────────────────────────────────────────────────

function Step3({
  total,
  paymentType,
  onPaymentType,
  partialBlocked,
  downpayment,
  dueNow,
  remaining,
  paymentMethods,
  payMode,
  onPayMode,
  payReference,
  onPayReference,
  paymentProofUri,
  onPickProof,
}: {
  total: number;
  paymentType: 'full' | 'partial';
  onPaymentType: (t: 'full' | 'partial') => void;
  partialBlocked: boolean;
  downpayment: number;
  dueNow: number;
  remaining: number;
  paymentMethods: BookingPrefillResponse['paymentMethods'];
  payMode: string;
  onPayMode: (v: string) => void;
  payReference: string;
  onPayReference: (v: string) => void;
  paymentProofUri: string | null;
  onPickProof: () => void;
}) {
  const methods = paymentMethods.length > 0 ? paymentMethods : [{ id: 0, methodName: 'GCash', accountName: null, accountNumber: null, qrImageUrl: null }, { id: -1, methodName: 'Maya', accountName: null, accountNumber: null, qrImageUrl: null }, { id: -2, methodName: 'Bank Transfer', accountName: null, accountNumber: null, qrImageUrl: null }];
  const selectedMethod = methods.find((m) => m.methodName === payMode) ?? null;

  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.sectionTitle}>Payment Plan</Text>
      <View style={styles.planRow}>
        <Pressable style={[styles.planTile, paymentType === 'full' && styles.planTileActive]} onPress={() => onPaymentType('full')}>
          <Ionicons name="cash-outline" size={16} color={paymentType === 'full' ? Brand.teal2 : Brand.muted} />
          <Text style={[styles.planTileTitle, paymentType === 'full' && styles.planTileTitleActive]}>Pay in Full</Text>
          <Text style={styles.planTileSub}>₱{total.toLocaleString()}</Text>
        </Pressable>
        <Pressable
          style={[styles.planTile, paymentType === 'partial' && styles.planTileActive, partialBlocked && styles.planTileDisabled]}
          onPress={() => !partialBlocked && onPaymentType('partial')}
          disabled={partialBlocked}>
          <Ionicons name="pricetag-outline" size={16} color={paymentType === 'partial' ? Brand.teal2 : Brand.muted} />
          <Text style={[styles.planTileTitle, paymentType === 'partial' && styles.planTileTitleActive]}>Down Payment</Text>
          <Text style={styles.planTileSub}>₱{downpayment.toLocaleString()}</Text>
          {partialBlocked && <Text style={styles.planTileNote}>Not available within 45 days of departure</Text>}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Payment Method</Text>
      <View style={styles.methodRow}>
        {methods.map((m) => (
          <Pressable
            key={m.methodName}
            style={[styles.methodTile, payMode === m.methodName && styles.methodTileActive]}
            onPress={() => onPayMode(m.methodName)}>
            <Text style={[styles.methodTileText, payMode === m.methodName && styles.methodTileTextActive]}>{m.methodName}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Reference Number</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter payment reference number"
        placeholderTextColor={Brand.muted}
        value={payReference}
        onChangeText={onPayReference}
      />

      {selectedMethod && (selectedMethod.qrImageUrl || selectedMethod.accountName) && (
        <>
          <Text style={styles.sectionTitle}>QR Code</Text>
          <View style={styles.qrPanel}>
            {selectedMethod.qrImageUrl ? (
              <Image source={{ uri: selectedMethod.qrImageUrl }} style={styles.qrImage} contentFit="contain" />
            ) : (
              <Ionicons name="qr-code-outline" size={32} color={Brand.muted} />
            )}
            {!!selectedMethod.accountName && <Text style={styles.qrAccountName}>{selectedMethod.accountName}</Text>}
            {!!selectedMethod.accountNumber && <Text style={styles.qrAccountNumber}>{selectedMethod.accountNumber}</Text>}
            <Text style={styles.qrCaption}>Scan to pay via your selected wallet. Enter the reference number after payment.</Text>
          </View>
        </>
      )}

      <Text style={styles.sectionTitle}>Upload Payment Proof</Text>
      <ProofUploadZone fileUri={paymentProofUri} onPress={onPickProof} />

      <View style={styles.summaryRow}>
        <View>
          <Text style={styles.summaryLabel}>Amount Due</Text>
          <Text style={styles.summaryValue}>₱{dueNow.toLocaleString()}</Text>
        </View>
        {paymentType === 'partial' && !partialBlocked && remaining > 0 && (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.summaryLabel}>Remaining</Text>
            <Text style={styles.summaryValueMuted}>₱{remaining.toLocaleString()}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ─── Confirmation ───────────────────────────────────────────────────────────

function ConfirmationView({ booking, onDone }: { booking: ApiBooking; onDone: () => void }) {
  const balance = Math.max(0, booking.estTotal - booking.paidAmount);
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}>
      <View style={styles.confirmIconWrap}>
        <Ionicons name="checkmark-circle" size={40} color={Brand.teal} />
      </View>
      <Text style={styles.confirmTitle}>Booking Submitted!</Text>
      <Text style={styles.confirmSub}>We&apos;ll confirm once your payment is verified.</Text>

      <View style={[styles.sectionCard, { width: '100%' }]}>
        <DetailRow label="Booking Reference" value={booking.bookingCode} />
        <DetailRow label="Destination" value={booking.destination} />
        <DetailRow label="Payment Method" value={booking.payMode} />
        <DetailRow label="Total" value={`₱${booking.estTotal.toLocaleString()}`} />
        <DetailRow label="Paid" value={`₱${booking.paidAmount.toLocaleString()}`} />
        {balance > 0 && <DetailRow label="Balance" value={`₱${balance.toLocaleString()}`} />}
        <DetailRow label="Status" value={booking.payStatus} />
      </View>

      <Pressable style={[styles.btnSubmit, { width: '100%' }]} onPress={onDone}>
        <Text style={styles.btnSubmitText}>View My Bookings</Text>
      </Pressable>
    </View>
  );
}

// ─── Shared small components ───────────────────────────────────────────────

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad' | 'email-address' | 'number-pad';
}) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Brand.muted}
        keyboardType={keyboardType}
      />
    </View>
  );
}

function PillRow({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {options.map((opt) => (
          <Pressable key={opt} style={[styles.pill, value === opt && styles.pillActive]} onPress={() => onChange(opt)}>
            <Text style={[styles.pillText, value === opt && styles.pillTextActive]}>{opt}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

function RadioRow({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 22, marginBottom: 10 }}>
      {options.map((opt) => {
        const selected = value === opt;
        return (
          <Pressable key={opt} style={styles.radioRow} onPress={() => onChange(opt)}>
            <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
              {selected && <View style={styles.radioInner} />}
            </View>
            <Text style={styles.radioLabel}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function UploadButton({ label, fileUri, onPress }: { label: string; fileUri: string | null; onPress: () => void }) {
  return (
    <Pressable style={styles.uploadBtn} onPress={onPress}>
      <Ionicons name={fileUri ? 'checkmark-circle' : 'cloud-upload-outline'} size={15} color={fileUri ? Brand.teal2 : Brand.muted} />
      <Text style={styles.uploadBtnText} numberOfLines={1}>
        {fileUri ? 'File selected — tap to change' : label}
      </Text>
    </Pressable>
  );
}

function ProofUploadZone({ fileUri, onPress }: { fileUri: string | null; onPress: () => void }) {
  return (
    <Pressable style={styles.dropzone} onPress={onPress}>
      <Ionicons name={fileUri ? 'checkmark-circle' : 'cloud-upload-outline'} size={26} color={Brand.teal2} />
      <Text style={styles.dropzoneTitle}>{fileUri ? 'File selected — tap to change' : 'Drag & drop or click to upload'}</Text>
      {!fileUri && <Text style={styles.dropzoneHint}>PNG, JPG or PDF · Max 10MB</Text>}
    </Pressable>
  );
}

function DetailRow({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.detailValue, emphasize && styles.detailValueEmphasis]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value - 1)} hitSlop={6}>
        <Ionicons name="remove" size={14} color={Brand.navy} />
      </Pressable>
      <Text style={styles.stepperValue}>{value}</Text>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value + 1)} hitSlop={6}>
        <Ionicons name="add" size={14} color={Brand.navy} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f0f4f8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 18,
  },
  headerTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 17,
    color: Brand.white,
  },
  headerSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  closeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  closeButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.white,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Brand.white,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  stepItemInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: Brand.border,
    marginHorizontal: 6,
  },
  stepConnectorDone: {
    backgroundColor: Brand.teal,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: Brand.coral,
    borderColor: Brand.coral,
  },
  stepCircleDone: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  stepCircleText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.muted,
  },
  stepCircleTextActive: {
    color: Brand.white,
  },
  stepLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.muted,
  },
  stepLabelActive: {
    fontFamily: BrandFonts.bodySemiBold,
    color: Brand.coral,
  },
  body: {
    padding: 16,
    paddingBottom: 32,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
    backgroundColor: Brand.white,
  },
  btnCancel: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  btnSubmit: {
    flex: 1.4,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnSubmitText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  tripCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: Brand.white,
    overflow: 'hidden',
    marginBottom: 14,
  },
  tripCardHeader: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  tripCardHeaderText: {
    fontFamily: BrandFonts.heading,
    fontSize: 13.5,
    color: Brand.white,
  },
  tripCardBody: {
    padding: 14,
  },
  tripCardImage: {
    width: '100%',
    height: 100,
    borderRadius: 10,
    marginBottom: 10,
  },
  tripCardDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginBottom: 6,
  },
  tripCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  tripCardRowText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11.5,
    color: Brand.muted,
  },
  tripCardTotalBox: {
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  tripCardTotalLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tripCardTotalValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.navy,
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
    marginTop: 12,
    marginBottom: 6,
  },
  sectionHint: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginBottom: 6,
  },
  emptyHint: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    fontStyle: 'italic',
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 5,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: Brand.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  checkLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  checkSubLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  sectionCard: {
    backgroundColor: '#fafbfc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.navy,
    backgroundColor: Brand.white,
  },
  textarea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  onFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  onFileText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11.5,
    color: Brand.navy,
  },
  onFileWarn: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.coral2,
    marginTop: 2,
  },
  updateLink: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11.5,
    color: Brand.teal2,
  },
  docsHint: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 4,
    marginBottom: 8,
    lineHeight: 15,
  },
  pill: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  pillActive: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  pillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.muted,
  },
  pillTextActive: {
    color: Brand.teal2,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: Brand.teal,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: Brand.teal,
  },
  radioLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.navy,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  uploadBtnText: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.muted,
  },
  dropzone: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 26,
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.white,
  },
  dropzoneTitle: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
    marginTop: 4,
  },
  dropzoneHint: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  guestTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
    marginBottom: 8,
  },
  savedPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 6,
  },
  savedPickerBtnText: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  savedStatusText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.teal2,
    marginBottom: 8,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 14,
  },
  pickerTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14.5,
    color: Brand.navy,
    marginBottom: 8,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderRadius: 10,
  },
  pickerOptionText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13,
    color: Brand.navy,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Brand.tealLight,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    marginBottom: 4,
  },
  summaryLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  summaryValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.navy,
    marginTop: 2,
  },
  summaryValueMuted: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.muted,
    marginTop: 2,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  detailLabel: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
  },
  detailValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
    textAlign: 'right',
  },
  detailValueEmphasis: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.teal2,
  },
  totalDivider: {
    height: 1,
    backgroundColor: Brand.border,
    marginVertical: 4,
  },
  manifestRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  manifestRowText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.navy,
  },
  manifestRowBadge: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.teal2,
  },
  planRow: {
    flexDirection: 'row',
    gap: 10,
  },
  planTile: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 3,
  },
  planTileActive: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  planTileDisabled: {
    opacity: 0.5,
  },
  planTileTitle: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  planTileTitleActive: {
    color: Brand.teal2,
  },
  planTileSub: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginTop: 3,
  },
  planTileNote: {
    fontFamily: BrandFonts.body,
    fontSize: 9,
    color: Brand.coral2,
    textAlign: 'center',
    marginTop: 4,
  },
  methodRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  methodTile: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  methodTileActive: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  methodTileText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  methodTileTextActive: {
    color: Brand.teal2,
  },
  qrPanel: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fafbfc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
    marginTop: 4,
  },
  qrImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  qrAccountName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
    marginTop: 4,
  },
  qrAccountNumber: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  qrCaption: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  confirmIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.navy,
  },
  confirmSub: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  stepperBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.navy,
  },
});
