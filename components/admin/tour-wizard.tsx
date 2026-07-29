import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { PickedPlace, PlaceMapPicker } from '@/components/shared/place-map-picker';
import { Brand, BrandFonts } from '@/constants/brand';
import {
  AdminClientOption,
  ApiTour,
  NewTourAdditionalFee,
  NewTourActivity,
  NewTourDateRange,
  NewTourDiscount,
  NewTourItineraryDay,
  NewTourStop,
  TourDetail,
  TourFormat,
  TourStatus,
} from '@/services/api';
import { createTour, listAdminClients, updateTour } from '@/services/tours';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

const CATEGORY_OPTIONS = [
  'Adventure',
  'Cultural',
  'Beach',
  'Family',
  'Honeymoon',
  'Budget',
  'Nature',
  'City Tour',
  'Religious',
];
const FLIGHT_TYPE_OPTIONS = ['Round Trip', 'One Way', 'No Flight'];
const INCLUDES_TAG_OPTIONS = ['Tour guide', 'Transport', 'Buffet Meal'];
const MEAL_OPTIONS = ['Breakfast', 'Lunch', 'Dinner'];
const AIRLINE_SUGGESTIONS = ['Philippine Airlines', 'Cebu Pacific', 'AirAsia Philippines', 'PAL Express'];
const CRUISE_LINE_SUGGESTIONS = ['Royal Caribbean', 'Princess Cruises', 'Costa Cruises'];
const FEE_NAME_SUGGESTIONS = ['Environmental Fee', 'Terminal Fee', 'Service Charge', 'Entrance Fee'];

const TOUR_FORMAT_OPTIONS: { key: TourFormat; label: string }[] = [
  { key: 'charter_flight', label: 'Charter Flight' },
  { key: 'cruise', label: 'Cruise' },
  { key: 'land_tour', label: 'Land Tour' },
  { key: 'custom', label: 'Custom' },
];

const STATUS_OPTIONS: { key: TourStatus; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'draft', label: 'Draft' },
  { key: 'inactive', label: 'Inactive' },
];

const STEP_LABELS = ['Tour Details', 'Pricing & Availability', 'Itinerary', 'Inclusions & Exclusions', 'Summary'];

const emptyDay = (): NewTourItineraryDay => ({
  dayLabel: '',
  title: '',
  startTime: '08:00',
  endTime: '18:00',
  meals: [],
  hotel: '',
  body: '',
  dayPhotoUri: undefined,
  stops: [],
  activities: [],
});

const emptyRange = (): NewTourDateRange => ({
  departureDate: '',
  capacity: 45,
  adultPrice: 0,
  additionalCost: 0,
  isAvailable: true,
});

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Local-calendar-day ISO string — avoids toISOString()'s UTC shift, which
 * can roll the date picker's selection back a day for timezones behind UTC. */
function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(iso: string): string {
  if (!isValidIsoDate(iso)) return '';
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Create-or-edit wizard: pass `initialData` (a loaded TourDetail) to prefill
 * every step and save via update instead of create. */
export function TourWizard({
  visible,
  initialData,
  onClose,
  onSaved,
}: {
  visible: boolean;
  initialData?: TourDetail;
  onClose: () => void;
  onSaved: (tour: ApiTour) => void;
}) {
  const isEdit = !!initialData;
  const [step, setStep] = useState(1);
  const [publishing, setPublishing] = useState(false);

  // Step 1
  const [destination, setDestination] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [tourFormat, setTourFormat] = useState<TourFormat>('charter_flight');
  const [airline, setAirline] = useState('');
  const [clientId, setClientId] = useState<number | null>(null);
  const [clientName, setClientName] = useState('');
  const [clientPickerVisible, setClientPickerVisible] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [clientResults, setClientResults] = useState<AdminClientOption[]>([]);
  const [clientSearching, setClientSearching] = useState(false);
  const [flightType, setFlightType] = useState(FLIGHT_TYPE_OPTIONS[0]);
  const [status, setStatus] = useState<TourStatus>('active');
  const [includesTags, setIncludesTags] = useState<string[]>([]);
  const [coverImageUri, setCoverImageUri] = useState<string | undefined>(undefined);
  const [galleryImageUris, setGalleryImageUris] = useState<string[]>([]);

  // Step 2
  const [durationDays, setDurationDays] = useState('');
  const [durationNights, setDurationNights] = useState('');
  const [dateRanges, setDateRanges] = useState<NewTourDateRange[]>([]);
  const [rangeModalVisible, setRangeModalVisible] = useState(false);
  const [editingRangeIndex, setEditingRangeIndex] = useState<number | null>(null);
  const [rangeDraft, setRangeDraft] = useState<NewTourDateRange>(emptyRange());
  const [showRangeDatePicker, setShowRangeDatePicker] = useState(false);
  const [infantDiscountType, setInfantDiscountType] = useState<'percent' | 'fixed'>('fixed');
  const [infantDiscountValue, setInfantDiscountValue] = useState('');
  const [childDiscountType, setChildDiscountType] = useState<'percent' | 'fixed'>('fixed');
  const [childDiscountAmount, setChildDiscountAmount] = useState('');
  const [downpayment, setDownpayment] = useState('');
  const [additionalFees, setAdditionalFees] = useState<NewTourAdditionalFee[]>([]);
  const [discounts, setDiscounts] = useState<NewTourDiscount[]>([]);

  // Step 3
  const [itinerary, setItinerary] = useState<NewTourItineraryDay[]>([]);
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [mapPickerVisible, setMapPickerVisible] = useState(false);
  const [editingStopIndex, setEditingStopIndex] = useState<number | null>(null);

  // Step 4
  const [inclusions, setInclusions] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState<string[]>([]);

  const resetWizard = () => {
    setStep(1);
    setDestination('');
    setSubTitle('');
    setDescription('');
    setCategories([]);
    setTourFormat('charter_flight');
    setAirline('');
    setClientId(null);
    setClientName('');
    setFlightType(FLIGHT_TYPE_OPTIONS[0]);
    setStatus('active');
    setIncludesTags([]);
    setCoverImageUri(undefined);
    setGalleryImageUris([]);
    setDurationDays('');
    setDurationNights('');
    setDateRanges([]);
    setInfantDiscountType('fixed');
    setInfantDiscountValue('');
    setChildDiscountType('fixed');
    setChildDiscountAmount('');
    setDownpayment('');
    setAdditionalFees([]);
    setDiscounts([]);
    setItinerary([]);
    setActiveDayIndex(0);
    setInclusions([]);
    setExclusions([]);
  };

  // Re-seeds every field whenever the modal opens: from `initialData` in edit
  // mode, or blank in create mode. Runs on `visible` so re-opening the same
  // modal (create after create, or a different tour's edit) always starts fresh.
  useEffect(() => {
    if (!visible) return;
    if (initialData) {
      const { tour, itinerary: itin, inclusions: incl, exclusions: excl, discounts: disc, departureDates: dates, additionalFees: fees } =
        initialData;
      setStep(1);
      setDestination(tour.destination);
      setSubTitle(tour.subTitle ?? '');
      setDescription(tour.description ?? '');
      setCategories(tour.categories.length > 0 ? tour.categories : tour.tourType ? [tour.tourType] : []);
      setTourFormat(tour.tourFormat);
      setAirline(tour.airline ?? '');
      setClientId(tour.clientId);
      setClientName(tour.clientName ?? '');
      setFlightType(FLIGHT_TYPE_OPTIONS.includes(tour.flightType) ? tour.flightType : FLIGHT_TYPE_OPTIONS[0]);
      setStatus(tour.status);
      setIncludesTags(tour.includes.filter((t) => INCLUDES_TAG_OPTIONS.includes(t)));
      setCoverImageUri(tour.coverImageUrl ?? undefined);
      setGalleryImageUris(tour.galleryImageUrls ?? []);
      setDurationDays(tour.durationDays ? String(tour.durationDays) : '');
      setDurationNights(tour.durationNights ? String(tour.durationNights) : '');
      setDateRanges(
        dates.map((d) => ({
          departureDate: d.departureDate.slice(0, 10),
          capacity: d.capacity,
          adultPrice: d.adultPriceOverride ?? tour.adultPaxCost,
          additionalCost: d.additionalCost,
          isAvailable: d.isAvailable,
        })),
      );
      setInfantDiscountType(tour.infantDiscountType);
      setInfantDiscountValue(tour.infantDiscountValue ? String(tour.infantDiscountValue) : '');
      setChildDiscountType(tour.childDiscountType);
      setChildDiscountAmount(tour.childDiscountAmount ? String(tour.childDiscountAmount) : '');
      setDownpayment(tour.downpayment !== null ? String(tour.downpayment) : '');
      setAdditionalFees(fees.map((f) => ({ name: f.name, amount: f.amount })));
      setDiscounts(disc.map((d) => ({ name: d.name, type: d.type, value: d.value })));
      setItinerary(
        itin.map((item) => ({
          dayLabel: item.day,
          title: item.title ?? '',
          startTime: item.startTime ?? '',
          endTime: item.endTime ?? '',
          meals: item.meals,
          hotel: item.hotel ?? '',
          body: item.body,
          dayPhotoUri: item.photoUrl ?? undefined,
          stops: item.stops.map((s) => ({ name: s.name, lat: s.lat, lng: s.lng })),
          activities: item.activities.map((a) => ({
            text: a.text,
            stopIndex: a.stopId !== null ? item.stops.findIndex((s) => s.id === a.stopId) : null,
          })),
        })),
      );
      setActiveDayIndex(0);
      setInclusions(incl);
      setExclusions(excl);
    } else {
      resetWizard();
    }
  }, [visible, initialData]);

  useEffect(() => {
    if (!clientPickerVisible) return;
    let cancelled = false;
    setClientSearching(true);
    const timeout = setTimeout(async () => {
      try {
        const clients = await listAdminClients(clientSearch.trim() || undefined);
        if (!cancelled) setClientResults(clients);
      } catch {
        if (!cancelled) setClientResults([]);
      } finally {
        if (!cancelled) setClientSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [clientPickerVisible, clientSearch]);

  const handleClose = () => {
    onClose();
  };

  const pickCoverImage = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to choose a cover image.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    setCoverImageUri(result.assets[0].uri);
  };

  const pickGalleryImage = async () => {
    if (galleryImageUris.length >= 3) return;
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to add gallery photos.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    setGalleryImageUris((prev) => [...prev, result.assets[0].uri]);
  };

  const removeGalleryImage = (index: number) => {
    setGalleryImageUris((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleCategory = (opt: string) => {
    setCategories((prev) => (prev.includes(opt) ? prev.filter((c) => c !== opt) : [...prev, opt]));
  };

  const toggleIncludesTag = (tag: string) => {
    setIncludesTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const addDiscount = () => {
    setDiscounts((prev) => [...prev, { name: '', type: 'percent', value: 0 }]);
  };
  const updateDiscount = (index: number, patch: Partial<NewTourDiscount>) => {
    setDiscounts((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  };
  const removeDiscount = (index: number) => {
    setDiscounts((prev) => prev.filter((_, i) => i !== index));
  };

  const addFee = () => setAdditionalFees((prev) => [...prev, { name: '', amount: 0 }]);
  const updateFee = (index: number, patch: Partial<NewTourAdditionalFee>) =>
    setAdditionalFees((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  const removeFee = (index: number) => setAdditionalFees((prev) => prev.filter((_, i) => i !== index));

  const openAddRange = () => {
    setEditingRangeIndex(null);
    setRangeDraft({ ...emptyRange(), departureDate: todayPlus(30) });
    setShowRangeDatePicker(false);
    setRangeModalVisible(true);
  };
  const openEditRange = (index: number) => {
    setEditingRangeIndex(index);
    setRangeDraft(dateRanges[index]);
    setShowRangeDatePicker(false);
    setRangeModalVisible(true);
  };
  const saveRangeDraft = () => {
    if (!isValidIsoDate(rangeDraft.departureDate)) {
      Alert.alert('Missing date', 'Please pick a departure date.');
      return;
    }
    if (!rangeDraft.adultPrice || rangeDraft.adultPrice <= 0) {
      Alert.alert('Missing price', 'Please enter a valid adult price for this date range.');
      return;
    }
    setDateRanges((prev) => {
      const next = [...prev];
      if (editingRangeIndex !== null) {
        next[editingRangeIndex] = rangeDraft;
      } else {
        next.push(rangeDraft);
      }
      return next.sort((a, b) => a.departureDate.localeCompare(b.departureDate));
    });
    setRangeModalVisible(false);
  };
  const removeRange = (index: number) => setDateRanges((prev) => prev.filter((_, i) => i !== index));

  const onChangeRangeDate = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') setShowRangeDatePicker(false);
    if (event.type === 'dismissed' || !selectedDate) return;
    setRangeDraft((prev) => ({ ...prev, departureDate: toIsoDate(selectedDate) }));
  };

  const addItineraryDay = () => {
    setItinerary((prev) => {
      const next = [...prev, { ...emptyDay(), dayLabel: `Day ${prev.length + 1}` }];
      setActiveDayIndex(next.length - 1);
      return next;
    });
  };
  const updateActiveDay = (patch: Partial<NewTourItineraryDay>) => {
    setItinerary((prev) => prev.map((d, i) => (i === activeDayIndex ? { ...d, ...patch } : d)));
  };
  const toggleActiveDayMeal = (meal: string) => {
    setItinerary((prev) =>
      prev.map((d, i) =>
        i === activeDayIndex ? { ...d, meals: d.meals.includes(meal) ? d.meals.filter((m) => m !== meal) : [...d.meals, meal] } : d,
      ),
    );
  };
  const removeItineraryDay = (index: number) => {
    setItinerary((prev) => {
      const next = prev.filter((_, i) => i !== index).map((d, i) => ({ ...d, dayLabel: `Day ${i + 1}` }));
      return next;
    });
    setActiveDayIndex((prev) => Math.max(0, Math.min(prev, itinerary.length - 2)));
  };

  const pickDayPhoto = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to choose a day photo.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    updateActiveDay({ dayPhotoUri: result.assets[0].uri });
  };

  const activeDay = itinerary[activeDayIndex];

  const openAddStop = () => {
    setEditingStopIndex(null);
    setMapPickerVisible(true);
  };
  const openEditStop = (index: number) => {
    setEditingStopIndex(index);
    setMapPickerVisible(true);
  };
  const saveStop = (place: PickedPlace) => {
    setItinerary((prev) =>
      prev.map((d, i) => {
        if (i !== activeDayIndex) return d;
        const stop: NewTourStop = { name: place.name, lat: place.lat, lng: place.lng };
        const nextStops = [...d.stops];
        if (editingStopIndex !== null) {
          nextStops[editingStopIndex] = stop;
        } else {
          nextStops.push(stop);
        }
        return { ...d, stops: nextStops };
      }),
    );
    setMapPickerVisible(false);
  };
  const removeStop = (stopIndex: number) => {
    setItinerary((prev) =>
      prev.map((d, i) => {
        if (i !== activeDayIndex) return d;
        return {
          ...d,
          stops: d.stops.filter((_, si) => si !== stopIndex),
          // Activities pointing at a removed stop, or a later stop whose
          // index just shifted down, need to stay in sync with the array.
          activities: d.activities.map((a) => ({
            ...a,
            stopIndex: a.stopIndex === null ? null : a.stopIndex === stopIndex ? null : a.stopIndex > stopIndex ? a.stopIndex - 1 : a.stopIndex,
          })),
        };
      }),
    );
  };

  const addActivity = () => {
    setItinerary((prev) =>
      prev.map((d, i) => (i === activeDayIndex ? { ...d, activities: [...d.activities, { text: '', stopIndex: null }] } : d)),
    );
  };
  const updateActivity = (activityIndex: number, patch: Partial<NewTourActivity>) => {
    setItinerary((prev) =>
      prev.map((d, i) =>
        i === activeDayIndex
          ? { ...d, activities: d.activities.map((a, ai) => (ai === activityIndex ? { ...a, ...patch } : a)) }
          : d,
      ),
    );
  };
  const removeActivity = (activityIndex: number) => {
    setItinerary((prev) =>
      prev.map((d, i) => (i === activeDayIndex ? { ...d, activities: d.activities.filter((_, ai) => ai !== activityIndex) } : d)),
    );
  };

  const addInclusion = () => setInclusions((prev) => [...prev, '']);
  const updateInclusion = (index: number, value: string) =>
    setInclusions((prev) => prev.map((v, i) => (i === index ? value : v)));
  const removeInclusion = (index: number) => setInclusions((prev) => prev.filter((_, i) => i !== index));

  const addExclusion = () => setExclusions((prev) => [...prev, '']);
  const updateExclusion = (index: number, value: string) =>
    setExclusions((prev) => prev.map((v, i) => (i === index ? value : v)));
  const removeExclusion = (index: number) => setExclusions((prev) => prev.filter((_, i) => i !== index));

  const goNext = () => {
    if (step === 1) {
      if (!destination.trim()) {
        Alert.alert('Missing information', 'Please enter a destination.');
        return;
      }
      if (categories.length === 0) {
        Alert.alert('Missing information', 'Please select at least one category.');
        return;
      }
      if (tourFormat === 'custom' && !clientId) {
        Alert.alert('Missing information', 'Please select the client this custom tour is for.');
        return;
      }
    }
    if (step === 2) {
      if (!durationDays.trim() || Number(durationDays) <= 0) {
        Alert.alert('Missing information', 'Please provide a valid duration.');
        return;
      }
      if (dateRanges.length === 0) {
        Alert.alert('Missing information', 'Please add at least one departure date range with a price.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  };
  const goPrev = () => setStep((s) => Math.max(1, s - 1));

  const minAdultPrice = dateRanges.length > 0 ? Math.min(...dateRanges.map((r) => r.adultPrice || Infinity)) : 0;
  const infantValueNum = Number(infantDiscountValue) || 0;
  const toddlerPreview =
    minAdultPrice > 0
      ? Math.max(0, infantDiscountType === 'percent' ? minAdultPrice * (1 - infantValueNum / 100) : minAdultPrice - infantValueNum)
      : 0;

  const saveTour = async () => {
    setPublishing(true);
    try {
      const payload = {
        destination: destination.trim(),
        subTitle: subTitle.trim() || undefined,
        description: description.trim() || undefined,
        airline: airline.trim() || undefined,
        tourFormat,
        clientId: tourFormat === 'custom' ? clientId ?? undefined : undefined,
        status,
        categories,
        durationDays: Number(durationDays) || 0,
        durationNights: Number(durationNights) || 0,
        dateRanges,
        infantDiscountType,
        infantDiscountValue: infantValueNum,
        childDiscountType,
        childDiscountAmount: Number(childDiscountAmount) || 0,
        downpayment: downpayment.trim() ? Number(downpayment) : undefined,
        additionalFees,
        discounts,
        itinerary,
        inclusions,
        exclusions,
        coverImageUri,
        galleryImageUris,
      };
      const tour = isEdit ? await updateTour(initialData!.tour.id, payload) : await createTour(payload);
      Alert.alert(
        isEdit ? 'Saved!' : 'Published!',
        isEdit
          ? `${destination.trim()} has been updated.`
          : `${destination.trim()} has been added to your tour packages.`,
      );
      if (!isEdit) resetWizard();
      onSaved(tour);
    } catch (e) {
      Alert.alert(
        isEdit ? 'Could not save changes' : 'Could not publish tour',
        e instanceof Error ? e.message : 'Please try again.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const airlineSuggestions = tourFormat === 'cruise' ? CRUISE_LINE_SUGGESTIONS : AIRLINE_SUGGESTIONS;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      {/* Both react-native-gesture-handler AND react-native-safe-area-context
          need their own root inside RN's Modal (a separate native window on
          iOS) — otherwise gesture-based children (map picker, etc.) aren't
          recognized reliably, and SafeAreaView here inherits stale/zero
          insets from the app's outer SafeAreaProvider instead of this
          Modal's own window, letting the header collide with the status bar. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
      <SafeAreaView style={styles.wizardRoot} edges={['top', 'bottom']}>
        <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.wizardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.wizardTitle}>{isEdit ? 'Edit Tour Package' : 'Add New Tour Package'}</Text>
            <Text style={styles.wizardSubtitle}>
              {isEdit ? 'Update the details below and save your changes.' : 'Follow the steps to create a complete tour package.'}
            </Text>
          </View>
          <Pressable style={styles.wizardCloseButton} onPress={handleClose} hitSlop={6}>
            <Ionicons name="close" size={18} color={Brand.white} />
          </Pressable>
        </LinearGradient>

        <View style={styles.stepRow}>
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const active = step === n;
            const done = step > n;
            return (
              <View key={label} style={styles.stepItem}>
                <View style={[styles.stepCircle, active && styles.stepCircleActive, done && styles.stepCircleDone]}>
                  {done ? (
                    <Ionicons name="checkmark" size={12} color={Brand.white} />
                  ) : (
                    <Text style={[styles.stepNum, active && styles.stepNumActive]}>{n}</Text>
                  )}
                </View>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]} numberOfLines={1}>
                  {label}
                </Text>
              </View>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={styles.wizardContent} showsVerticalScrollIndicator={false}>
          {step === 1 && (
            <>
              <Text style={styles.fieldLabel}>Tour Code</Text>
              <View style={styles.readOnlyBox}>
                <Text style={styles.readOnlyText}>{isEdit ? `TOUR-${initialData!.tour.id}` : 'Auto-generated on save'}</Text>
              </View>

              <Text style={styles.fieldLabel}>Destination</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Bali Adventure"
                placeholderTextColor={Brand.muted}
                value={destination}
                onChangeText={setDestination}
              />

              <Text style={styles.fieldLabel}>Tour Name / Tagline</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Tropical paradise with cultural charm"
                placeholderTextColor={Brand.muted}
                value={subTitle}
                onChangeText={setSubTitle}
              />

              <Text style={styles.fieldLabel}>Short Description</Text>
              <TextInput
                style={[styles.modalInput, styles.modalTextArea]}
                placeholder="Describe what makes this tour special…"
                placeholderTextColor={Brand.muted}
                value={description}
                onChangeText={(t) => setDescription(t.slice(0, 300))}
                maxLength={300}
                multiline
              />
              <Text style={styles.charCounter}>{description.length}/300</Text>

              <Text style={styles.fieldLabel}>Tour Categories (select one or more)</Text>
              <View style={styles.pillRow}>
                {CATEGORY_OPTIONS.map((opt) => {
                  const sel = categories.includes(opt);
                  return (
                    <Pressable key={opt} style={[styles.pill, sel && styles.pillSel]} onPress={() => toggleCategory(opt)}>
                      <Text style={[styles.pillText, sel && styles.pillTextSel]}>{opt}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Tour Type</Text>
              <View style={styles.pillRow}>
                {TOUR_FORMAT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.pill, tourFormat === opt.key && styles.pillSel]}
                    onPress={() => setTourFormat(opt.key)}>
                    <Text style={[styles.pillText, tourFormat === opt.key && styles.pillTextSel]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>

              {(tourFormat === 'charter_flight' || tourFormat === 'cruise') && (
                <>
                  <Text style={styles.fieldLabel}>{tourFormat === 'cruise' ? 'Cruise Line' : 'Airline'}</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder={tourFormat === 'cruise' ? 'e.g. Royal Caribbean' : 'e.g. Philippine Airlines'}
                    placeholderTextColor={Brand.muted}
                    value={airline}
                    onChangeText={setAirline}
                  />
                  <View style={[styles.pillRow, { marginTop: 8 }]}>
                    {airlineSuggestions.map((opt) => (
                      <Pressable key={opt} style={styles.pill} onPress={() => setAirline(opt)}>
                        <Text style={styles.pillText}>{opt}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {tourFormat === 'custom' && (
                <>
                  <Text style={styles.fieldLabel}>Client</Text>
                  <Pressable style={styles.modalInput} onPress={() => setClientPickerVisible(true)}>
                    <Text style={clientName ? styles.clientPickerValue : styles.clientPickerPlaceholder}>
                      {clientName || 'Select the client this tour is for'}
                    </Text>
                  </Pressable>
                </>
              )}

              <Text style={styles.fieldLabel}>Flight Type</Text>
              <View style={styles.pillRow}>
                {FLIGHT_TYPE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    style={[styles.pill, flightType === opt && styles.pillSel]}
                    onPress={() => setFlightType(opt)}>
                    <Text style={[styles.pillText, flightType === opt && styles.pillTextSel]}>{opt}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Status</Text>
              <View style={styles.pillRow}>
                {STATUS_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.pill, { flex: 1 }, status === opt.key && styles.pillSel]}
                    onPress={() => setStatus(opt.key)}>
                    <Text style={[styles.pillText, status === opt.key && styles.pillTextSel]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Filter Tags</Text>
              <View style={styles.includesList}>
                {INCLUDES_TAG_OPTIONS.map((tag) => {
                  const checked = includesTags.includes(tag);
                  return (
                    <Pressable key={tag} style={styles.includeRow} onPress={() => toggleIncludesTag(tag)}>
                      <View style={[styles.includeBox, checked && styles.includeBoxChecked]}>
                        {checked && <Ionicons name="checkmark" size={11} color={Brand.white} />}
                      </View>
                      <Text style={styles.includeLabel}>{tag}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Cover Image</Text>
              {coverImageUri ? (
                <Pressable onPress={pickCoverImage}>
                  <Image source={{ uri: coverImageUri }} style={styles.coverPreview} contentFit="cover" />
                </Pressable>
              ) : (
                <Pressable style={styles.uploadArea} onPress={pickCoverImage}>
                  <Ionicons name="cloud-upload-outline" size={22} color={Brand.teal2} />
                  <Text style={styles.uploadTitle}>Upload Cover Image</Text>
                  <Text style={styles.uploadHint}>JPG, PNG up to 5MB</Text>
                </Pressable>
              )}

              <Text style={styles.fieldLabel}>Additional Photos (up to 3)</Text>
              <View style={styles.galleryRow}>
                {galleryImageUris.map((uri, i) => (
                  <View key={i} style={styles.gallerySlot}>
                    <Image source={{ uri }} style={styles.galleryImage} contentFit="cover" />
                    <Pressable style={styles.galleryRemove} onPress={() => removeGalleryImage(i)} hitSlop={6}>
                      <Ionicons name="close" size={12} color={Brand.white} />
                    </Pressable>
                  </View>
                ))}
                {galleryImageUris.length < 3 && (
                  <Pressable style={[styles.gallerySlot, styles.galleryAddSlot]} onPress={pickGalleryImage}>
                    <Ionicons name="add" size={20} color={Brand.teal2} />
                  </Pressable>
                )}
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Duration (Days)</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="5"
                    placeholderTextColor={Brand.muted}
                    keyboardType="numeric"
                    value={durationDays}
                    onChangeText={setDurationDays}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Duration (Nights)</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="4"
                    placeholderTextColor={Brand.muted}
                    keyboardType="numeric"
                    value={durationNights}
                    onChangeText={setDurationNights}
                  />
                </View>
              </View>

              <View style={styles.sectionHeadRow}>
                <Text style={styles.fieldLabel}>Departure Date Ranges</Text>
                <Pressable style={styles.smallAddButton} onPress={openAddRange}>
                  <Ionicons name="add" size={13} color={Brand.teal2} />
                  <Text style={styles.smallAddButtonText}>Add Range</Text>
                </Pressable>
              </View>
              {dateRanges.length === 0 ? (
                <Text style={styles.emptyHint}>No departure dates yet. Each range needs its own adult price and slot count.</Text>
              ) : (
                dateRanges.map((r, i) => (
                  <Pressable key={i} style={styles.rangeCard} onPress={() => openEditRange(i)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rangeCardDate}>{r.departureDate}</Text>
                      <Text style={styles.rangeCardMeta}>
                        ₱{r.adultPrice.toLocaleString()} · {r.capacity} slots{r.additionalCost > 0 ? ` · +₱${r.additionalCost}` : ''}
                        {!r.isAvailable ? ' · Closed' : ''}
                      </Text>
                    </View>
                    <Pressable style={styles.removeRowButton} onPress={() => removeRange(i)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                    </Pressable>
                  </Pressable>
                ))
              )}
              {minAdultPrice > 0 && (
                <Text style={styles.derivedHint}>Starting-from adult price (lowest range): ₱{minAdultPrice.toLocaleString()}</Text>
              )}

              <Text style={styles.fieldLabel}>Infant Price (ages 0-1)</Text>
              <View style={styles.fieldRow}>
                <View style={styles.pillRow}>
                  {(['percent', 'fixed'] as const).map((t) => (
                    <Pressable
                      key={t}
                      style={[styles.pill, infantDiscountType === t && styles.pillSel]}
                      onPress={() => setInfantDiscountType(t)}>
                      <Text style={[styles.pillText, infantDiscountType === t && styles.pillTextSel]}>
                        {t === 'percent' ? 'Discount %' : 'Discount ₱'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={[styles.modalInput, { width: 90 }]}
                  placeholder="Value"
                  placeholderTextColor={Brand.muted}
                  keyboardType="numeric"
                  value={infantDiscountValue}
                  onChangeText={setInfantDiscountValue}
                />
              </View>
              {minAdultPrice > 0 && <Text style={styles.derivedHint}>Infant price preview: ₱{toddlerPreview.toLocaleString()}</Text>}

              <Text style={styles.fieldLabel}>Child Discount (ages 2-5)</Text>
              <View style={styles.fieldRow}>
                <View style={styles.pillRow}>
                  {(['percent', 'fixed'] as const).map((t) => (
                    <Pressable
                      key={t}
                      style={[styles.pill, childDiscountType === t && styles.pillSel]}
                      onPress={() => setChildDiscountType(t)}>
                      <Text style={[styles.pillText, childDiscountType === t && styles.pillTextSel]}>
                        {t === 'percent' ? 'Discount %' : 'Discount ₱'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={[styles.modalInput, { width: 90 }]}
                  placeholder="Value"
                  placeholderTextColor={Brand.muted}
                  keyboardType="numeric"
                  value={childDiscountAmount}
                  onChangeText={setChildDiscountAmount}
                />
              </View>

              <Text style={styles.fieldLabel}>Required Down Payment (optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Leave blank for the default 50%"
                placeholderTextColor={Brand.muted}
                keyboardType="numeric"
                value={downpayment}
                onChangeText={setDownpayment}
              />

              <View style={styles.sectionHeadRow}>
                <Text style={styles.fieldLabel}>Additional Charges (optional)</Text>
                <Pressable style={styles.smallAddButton} onPress={addFee}>
                  <Ionicons name="add" size={13} color={Brand.teal2} />
                  <Text style={styles.smallAddButtonText}>Add</Text>
                </Pressable>
              </View>
              {additionalFees.map((fee, i) => (
                <View key={i} style={styles.discountCard}>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="Fee name"
                    placeholderTextColor={Brand.muted}
                    value={fee.name}
                    onChangeText={(v) => updateFee(i, { name: v })}
                  />
                  <View style={styles.pillRow}>
                    {FEE_NAME_SUGGESTIONS.map((opt) => (
                      <Pressable key={opt} style={styles.pill} onPress={() => updateFee(i, { name: opt })}>
                        <Text style={styles.pillText}>{opt}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.fieldRow}>
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="Amount (₱)"
                      placeholderTextColor={Brand.muted}
                      keyboardType="numeric"
                      value={fee.amount ? String(fee.amount) : ''}
                      onChangeText={(v) => updateFee(i, { amount: Number(v) || 0 })}
                    />
                    <Pressable style={styles.removeRowButton} onPress={() => removeFee(i)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                    </Pressable>
                  </View>
                </View>
              ))}

              <View style={styles.sectionHeadRow}>
                <Text style={styles.fieldLabel}>Additional Discounts (optional)</Text>
                <Pressable style={styles.smallAddButton} onPress={addDiscount}>
                  <Ionicons name="add" size={13} color={Brand.teal2} />
                  <Text style={styles.smallAddButtonText}>Add</Text>
                </Pressable>
              </View>
              {discounts.map((d, i) => (
                <View key={i} style={styles.discountCard}>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="e.g. Early Bird, Senior"
                    placeholderTextColor={Brand.muted}
                    value={d.name}
                    onChangeText={(v) => updateDiscount(i, { name: v })}
                  />
                  <View style={styles.fieldRow}>
                    <View style={styles.pillRow}>
                      {(['percent', 'fixed'] as const).map((t) => (
                        <Pressable
                          key={t}
                          style={[styles.pill, d.type === t && styles.pillSel]}
                          onPress={() => updateDiscount(i, { type: t })}>
                          <Text style={[styles.pillText, d.type === t && styles.pillTextSel]}>
                            {t === 'percent' ? 'Percent (%)' : 'Fixed (₱)'}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      style={[styles.modalInput, { width: 90 }]}
                      placeholder="Value"
                      placeholderTextColor={Brand.muted}
                      keyboardType="numeric"
                      value={d.value ? String(d.value) : ''}
                      onChangeText={(v) => updateDiscount(i, { value: Number(v) || 0 })}
                    />
                    <Pressable style={styles.removeRowButton} onPress={() => removeDiscount(i)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                    </Pressable>
                  </View>
                </View>
              ))}
            </>
          )}

          {step === 3 && (
            <>
              <View style={styles.sectionHeadRow}>
                <Text style={styles.fieldLabel}>Itinerary Days</Text>
                <Pressable style={styles.smallAddButton} onPress={addItineraryDay}>
                  <Ionicons name="add" size={13} color={Brand.teal2} />
                  <Text style={styles.smallAddButtonText}>Add Day</Text>
                </Pressable>
              </View>

              {itinerary.length === 0 ? (
                <Text style={styles.emptyHint}>No days added yet. Tap &quot;Add Day&quot; to start building the itinerary.</Text>
              ) : (
                <>
                  <View style={styles.dayChipRow}>
                    {itinerary.map((d, i) => (
                      <Pressable
                        key={i}
                        style={[styles.dayChip, activeDayIndex === i && styles.dayChipActive]}
                        onPress={() => setActiveDayIndex(i)}>
                        <Text style={[styles.dayChipText, activeDayIndex === i && styles.dayChipTextActive]}>
                          {d.dayLabel}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {activeDay && (
                    <View style={styles.dayEditor}>
                      <View style={styles.sectionHeadRow}>
                        <Text style={styles.dayEditorTitle}>{activeDay.dayLabel}</Text>
                        <Pressable onPress={() => removeItineraryDay(activeDayIndex)} hitSlop={6}>
                          <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                        </Pressable>
                      </View>

                      <Text style={styles.fieldLabel}>Day Title</Text>
                      <TextInput
                        style={styles.modalInput}
                        placeholder="e.g. Arrival in Manila"
                        placeholderTextColor={Brand.muted}
                        value={activeDay.title}
                        onChangeText={(v) => updateActiveDay({ title: v })}
                      />

                      <View style={styles.fieldRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Start Time</Text>
                          <TextInput
                            style={styles.modalInput}
                            placeholder="08:00"
                            placeholderTextColor={Brand.muted}
                            value={activeDay.startTime}
                            onChangeText={(v) => updateActiveDay({ startTime: v })}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>End Time</Text>
                          <TextInput
                            style={styles.modalInput}
                            placeholder="18:00"
                            placeholderTextColor={Brand.muted}
                            value={activeDay.endTime}
                            onChangeText={(v) => updateActiveDay({ endTime: v })}
                          />
                        </View>
                      </View>

                      <Text style={styles.fieldLabel}>Notes / Description</Text>
                      <TextInput
                        style={[styles.modalInput, styles.modalTextArea]}
                        placeholder="What happens this day…"
                        placeholderTextColor={Brand.muted}
                        value={activeDay.body}
                        onChangeText={(v) => updateActiveDay({ body: v })}
                        multiline
                      />

                      <Text style={styles.fieldLabel}>Meals</Text>
                      <View style={styles.includesList}>
                        {MEAL_OPTIONS.map((meal) => {
                          const checked = activeDay.meals.includes(meal);
                          return (
                            <Pressable key={meal} style={styles.includeRow} onPress={() => toggleActiveDayMeal(meal)}>
                              <View style={[styles.includeBox, checked && styles.includeBoxChecked]}>
                                {checked && <Ionicons name="checkmark" size={11} color={Brand.white} />}
                              </View>
                              <Text style={styles.includeLabel}>{meal}</Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <Text style={styles.fieldLabel}>Accommodation (optional)</Text>
                      <TextInput
                        style={styles.modalInput}
                        placeholder="Hotel name"
                        placeholderTextColor={Brand.muted}
                        value={activeDay.hotel}
                        onChangeText={(v) => updateActiveDay({ hotel: v })}
                      />

                      <Text style={styles.fieldLabel}>Day Photo (optional)</Text>
                      {activeDay.dayPhotoUri ? (
                        <Pressable onPress={pickDayPhoto}>
                          <Image source={{ uri: activeDay.dayPhotoUri }} style={styles.dayPhotoPreview} contentFit="cover" />
                        </Pressable>
                      ) : (
                        <Pressable style={styles.uploadAreaSmall} onPress={pickDayPhoto}>
                          <Ionicons name="camera-outline" size={18} color={Brand.teal2} />
                          <Text style={styles.uploadHint}>Add a photo for this day</Text>
                        </Pressable>
                      )}

                      <View style={styles.sectionHeadRow}>
                        <Text style={styles.fieldLabel}>Places to Visit</Text>
                        <Pressable style={styles.smallAddButton} onPress={openAddStop}>
                          <Ionicons name="add" size={13} color={Brand.teal2} />
                          <Text style={styles.smallAddButtonText}>Add Place</Text>
                        </Pressable>
                      </View>
                      {activeDay.stops.length === 0 ? (
                        <Text style={styles.emptyHint}>No places pinned yet for this day.</Text>
                      ) : (
                        activeDay.stops.map((s, si) => (
                          <Pressable key={si} style={styles.stopRow} onPress={() => openEditStop(si)}>
                            <Ionicons name="location" size={15} color={Brand.coral} />
                            <Text style={styles.stopRowText} numberOfLines={1}>
                              {s.name}
                            </Text>
                            <Pressable style={styles.removeRowButton} onPress={() => removeStop(si)} hitSlop={6}>
                              <Ionicons name="trash-outline" size={15} color={Brand.coral} />
                            </Pressable>
                          </Pressable>
                        ))
                      )}

                      <View style={styles.sectionHeadRow}>
                        <Text style={styles.fieldLabel}>Activities</Text>
                        <Pressable style={styles.smallAddButton} onPress={addActivity}>
                          <Ionicons name="add" size={13} color={Brand.teal2} />
                          <Text style={styles.smallAddButtonText}>Add Activity</Text>
                        </Pressable>
                      </View>
                      {activeDay.activities.length === 0 ? (
                        <Text style={styles.emptyHint}>No activities added yet.</Text>
                      ) : (
                        activeDay.activities.map((a, ai) => (
                          <View key={ai} style={styles.discountCard}>
                            <TextInput
                              style={[styles.modalInput, styles.modalTextArea, { minHeight: 50 }]}
                              placeholder="Describe the activity…"
                              placeholderTextColor={Brand.muted}
                              value={a.text}
                              onChangeText={(v) => updateActivity(ai, { text: v.slice(0, 300) })}
                              maxLength={300}
                              multiline
                            />
                            {activeDay.stops.length > 0 && (
                              <View style={styles.pillRow}>
                                <Pressable
                                  style={[styles.pill, a.stopIndex === null && styles.pillSel]}
                                  onPress={() => updateActivity(ai, { stopIndex: null })}>
                                  <Text style={[styles.pillText, a.stopIndex === null && styles.pillTextSel]}>No place</Text>
                                </Pressable>
                                {activeDay.stops.map((s, si) => (
                                  <Pressable
                                    key={si}
                                    style={[styles.pill, a.stopIndex === si && styles.pillSel]}
                                    onPress={() => updateActivity(ai, { stopIndex: si })}>
                                    <Text style={[styles.pillText, a.stopIndex === si && styles.pillTextSel]} numberOfLines={1}>
                                      {s.name}
                                    </Text>
                                  </Pressable>
                                ))}
                              </View>
                            )}
                            <Pressable style={[styles.removeRowButton, { alignSelf: 'flex-end' }]} onPress={() => removeActivity(ai)} hitSlop={6}>
                              <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                            </Pressable>
                          </View>
                        ))
                      )}
                    </View>
                  )}
                </>
              )}
            </>
          )}

          {step === 4 && (
            <>
              <View style={[styles.inclPanel, styles.inclPanelTeal]}>
                <View style={styles.sectionHeadRow}>
                  <Text style={styles.inclPanelTitle}>Inclusions</Text>
                  <Pressable style={styles.smallAddButton} onPress={addInclusion}>
                    <Ionicons name="add" size={13} color={Brand.teal2} />
                    <Text style={styles.smallAddButtonText}>Add</Text>
                  </Pressable>
                </View>
                {inclusions.map((item, i) => (
                  <View key={i} style={styles.inclRow}>
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="e.g. Round-trip airport transfers"
                      placeholderTextColor={Brand.muted}
                      value={item}
                      onChangeText={(v) => updateInclusion(i, v)}
                    />
                    <Pressable style={styles.removeRowButton} onPress={() => removeInclusion(i)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                    </Pressable>
                  </View>
                ))}
              </View>

              <View style={[styles.inclPanel, styles.inclPanelCoral]}>
                <View style={styles.sectionHeadRow}>
                  <Text style={styles.inclPanelTitle}>Exclusions</Text>
                  <Pressable style={styles.smallAddButton} onPress={addExclusion}>
                    <Ionicons name="add" size={13} color={Brand.coral2} />
                    <Text style={[styles.smallAddButtonText, { color: Brand.coral2 }]}>Add</Text>
                  </Pressable>
                </View>
                {exclusions.map((item, i) => (
                  <View key={i} style={styles.inclRow}>
                    <TextInput
                      style={[styles.modalInput, { flex: 1 }]}
                      placeholder="e.g. Visa fees and travel documents"
                      placeholderTextColor={Brand.muted}
                      value={item}
                      onChangeText={(v) => updateExclusion(i, v)}
                    />
                    <Pressable style={styles.removeRowButton} onPress={() => removeExclusion(i)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </>
          )}

          {step === 5 && (
            <>
              <View style={styles.reviewCard}>
                <Text style={styles.reviewCardTitle}>Basic Information</Text>
                <ReviewRow label="Destination" value={destination || '—'} />
                <ReviewRow label="Tour Name" value={subTitle || '—'} />
                <ReviewRow label="Categories" value={categories.length ? categories.join(', ') : '—'} />
                <ReviewRow label="Tour Type" value={TOUR_FORMAT_OPTIONS.find((o) => o.key === tourFormat)?.label ?? ''} />
                {!!airline && <ReviewRow label={tourFormat === 'cruise' ? 'Cruise Line' : 'Airline'} value={airline} />}
                {tourFormat === 'custom' && <ReviewRow label="Client" value={clientName || '—'} />}
                <ReviewRow label="Status" value={STATUS_OPTIONS.find((o) => o.key === status)?.label ?? ''} />
                <ReviewRow label="Gallery Photos" value={`${galleryImageUris.length} of 3`} />
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewCardTitle}>Pricing</Text>
                <ReviewRow
                  label="Duration"
                  value={durationDays ? `${durationDays} Days / ${durationNights || 0} Nights` : '—'}
                />
                <ReviewRow label="Departure Ranges" value={`${dateRanges.length} added`} />
                <ReviewRow label="Starting From" value={minAdultPrice > 0 ? `₱${minAdultPrice.toLocaleString()}` : '—'} />
                <ReviewRow label="Infant Price" value={minAdultPrice > 0 ? `₱${toddlerPreview.toLocaleString()}` : '—'} />
                <ReviewRow
                  label="Child Discount"
                  value={
                    Number(childDiscountAmount) > 0
                      ? childDiscountType === 'percent'
                        ? `${childDiscountAmount}%`
                        : `₱${childDiscountAmount}`
                      : 'None'
                  }
                />
                <ReviewRow label="Down Payment" value={downpayment.trim() ? `₱${Number(downpayment).toLocaleString()}` : 'Default 50%'} />
                <ReviewRow label="Additional Charges" value={`${additionalFees.length} added`} />
                <ReviewRow label="Discounts" value={`${discounts.length} added`} />
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewCardTitle}>Itinerary</Text>
                {itinerary.length === 0 ? (
                  <Text style={styles.emptyHint}>No itinerary days added.</Text>
                ) : (
                  itinerary.map((d, i) => (
                    <Text key={i} style={styles.reviewItinLine}>
                      {d.dayLabel}: {d.title || 'Untitled'} · {d.stops.length} place{d.stops.length !== 1 ? 's' : ''} ·{' '}
                      {d.activities.length} activit{d.activities.length !== 1 ? 'ies' : 'y'}
                    </Text>
                  ))
                )}
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewCardTitle}>Inclusions / Exclusions</Text>
                <ReviewRow label="Inclusions" value={`${inclusions.filter((i) => i.trim()).length} items`} />
                <ReviewRow label="Exclusions" value={`${exclusions.filter((i) => i.trim()).length} items`} />
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.wizardFooter}>
          <Pressable style={styles.btnCancel} onPress={handleClose} disabled={publishing}>
            <Text style={styles.btnCancelText}>Cancel</Text>
          </Pressable>
          {step > 1 && (
            <Pressable style={styles.btnPrev} onPress={goPrev} disabled={publishing}>
              <Text style={styles.btnPrevText}>← Previous</Text>
            </Pressable>
          )}
          {step < 5 ? (
            <Pressable style={styles.btnSubmit} onPress={goNext}>
              <Text style={styles.btnSubmitText}>Next Step →</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.btnSubmit} onPress={saveTour} disabled={publishing}>
              {publishing ? (
                <ActivityIndicator color={Brand.white} size="small" />
              ) : (
                <Text style={styles.btnSubmitText}>{isEdit ? 'Save Changes' : 'Publish Tour'}</Text>
              )}
            </Pressable>
          )}
        </View>
      </SafeAreaView>

      <Modal visible={rangeModalVisible} transparent animationType="fade" onRequestClose={() => setRangeModalVisible(false)}>
        <Pressable style={styles.rangeModalBackdrop} onPress={() => setRangeModalVisible(false)}>
          <Pressable style={styles.rangeModalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>{editingRangeIndex !== null ? 'Edit Date Range' : 'Add Date Range'}</Text>

            <Text style={styles.fieldLabel}>Departure Date</Text>
            <Pressable style={styles.dateInputBox} onPress={() => setShowRangeDatePicker(true)}>
              <Ionicons name="calendar-outline" size={16} color={Brand.teal2} />
              <Text style={rangeDraft.departureDate ? styles.dateInputText : styles.dateInputPlaceholder}>
                {rangeDraft.departureDate ? formatDisplayDate(rangeDraft.departureDate) : 'Select a departure date'}
              </Text>
            </Pressable>
            {showRangeDatePicker && (
              <DateTimePicker
                value={isValidIsoDate(rangeDraft.departureDate) ? new Date(`${rangeDraft.departureDate}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={onChangeRangeDate}
              />
            )}
            {Platform.OS === 'ios' && showRangeDatePicker && (
              <Pressable style={styles.dateDoneButton} onPress={() => setShowRangeDatePicker(false)}>
                <Text style={styles.dateDoneButtonText}>Done</Text>
              </Pressable>
            )}

            <View style={styles.fieldRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Adult Price (₱)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="10500"
                  placeholderTextColor={Brand.muted}
                  keyboardType="numeric"
                  value={rangeDraft.adultPrice ? String(rangeDraft.adultPrice) : ''}
                  onChangeText={(v) => setRangeDraft((prev) => ({ ...prev, adultPrice: Number(v) || 0 }))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Slots</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="45"
                  placeholderTextColor={Brand.muted}
                  keyboardType="numeric"
                  value={rangeDraft.capacity ? String(rangeDraft.capacity) : ''}
                  onChangeText={(v) => setRangeDraft((prev) => ({ ...prev, capacity: Number(v) || 0 }))}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Additional Cost (optional, ₱)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="0"
              placeholderTextColor={Brand.muted}
              keyboardType="numeric"
              value={rangeDraft.additionalCost ? String(rangeDraft.additionalCost) : ''}
              onChangeText={(v) => setRangeDraft((prev) => ({ ...prev, additionalCost: Number(v) || 0 }))}
            />

            <View style={styles.switchRow}>
              <Text style={styles.fieldLabelInline}>Open for booking</Text>
              <Switch
                value={rangeDraft.isAvailable}
                onValueChange={(v) => setRangeDraft((prev) => ({ ...prev, isAvailable: v }))}
                trackColor={{ true: Brand.teal }}
              />
            </View>

            <View style={styles.modalFooter}>
              <Pressable style={styles.btnCancelModal} onPress={() => setRangeModalVisible(false)}>
                <Text style={styles.btnCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.btnSaveModal} onPress={saveRangeDraft}>
                <Text style={styles.btnSubmitText}>Save Range</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={clientPickerVisible} transparent animationType="fade" onRequestClose={() => setClientPickerVisible(false)}>
        <Pressable style={styles.rangeModalBackdrop} onPress={() => setClientPickerVisible(false)}>
          <Pressable style={styles.rangeModalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Select Client</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Search by name or email…"
              placeholderTextColor={Brand.muted}
              value={clientSearch}
              onChangeText={setClientSearch}
            />
            <ScrollView style={{ maxHeight: 260, marginTop: 8 }}>
              {clientSearching ? (
                <ActivityIndicator color={Brand.teal2} style={{ marginTop: 12 }} />
              ) : clientResults.length === 0 ? (
                <Text style={styles.emptyHint}>No clients found.</Text>
              ) : (
                clientResults.map((c) => (
                  <Pressable
                    key={c.id}
                    style={styles.clientRow}
                    onPress={() => {
                      setClientId(c.id);
                      setClientName(c.name);
                      setClientPickerVisible(false);
                    }}>
                    <Text style={styles.clientRowName}>{c.name}</Text>
                    <Text style={styles.clientRowEmail}>{c.email}</Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
            <Pressable style={styles.btnCancelModal} onPress={() => setClientPickerVisible(false)}>
              <Text style={styles.btnCancelText}>Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <PlaceMapPicker
        visible={mapPickerVisible}
        initialValue={(() => {
          const stop = editingStopIndex !== null && activeDay ? activeDay.stops[editingStopIndex] : null;
          return stop && stop.lat !== null && stop.lng !== null ? { name: stop.name, lat: stop.lat, lng: stop.lng } : null;
        })()}
        onClose={() => setMapPickerVisible(false)}
        onSave={saveStop}
      />
      </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reviewRow2}>
      <Text style={styles.reviewRowLabel}>{label}</Text>
      <Text style={styles.reviewRowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wizardRoot: {
    flex: 1,
    backgroundColor: '#f0f4f8',
  },
  wizardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 18,
  },
  wizardTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 17,
    color: Brand.white,
  },
  wizardSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  wizardCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepRow: {
    flexDirection: 'row',
    backgroundColor: Brand.white,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: Brand.coral,
  },
  stepCircleDone: {
    backgroundColor: Brand.teal,
  },
  stepNum: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.muted,
  },
  stepNumActive: {
    color: Brand.white,
  },
  stepLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 8.5,
    color: Brand.muted,
    textAlign: 'center',
  },
  stepLabelActive: {
    color: Brand.navy,
    fontFamily: BrandFonts.bodySemiBold,
  },
  wizardContent: {
    padding: 18,
    paddingBottom: 40,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 10,
    marginBottom: 6,
  },
  fieldLabelInline: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
    backgroundColor: Brand.white,
  },
  modalTextArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  dateInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Brand.white,
  },
  dateInputText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13,
    color: Brand.navy,
  },
  dateInputPlaceholder: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.muted,
  },
  dateDoneButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginTop: 2,
  },
  dateDoneButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.teal2,
  },
  charCounter: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    textAlign: 'right',
    marginTop: 4,
  },
  readOnlyBox: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f4f6f8',
  },
  readOnlyText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.muted,
  },
  clientPickerValue: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13,
    color: Brand.navy,
  },
  clientPickerPlaceholder: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.muted,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: Brand.white,
  },
  pillSel: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  pillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.muted,
  },
  pillTextSel: {
    color: Brand.teal2,
  },
  includesList: {
    gap: 10,
    marginBottom: 4,
  },
  includeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  includeBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  includeBoxChecked: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  includeLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.navy,
  },
  uploadArea: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.white,
  },
  uploadAreaSmall: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.white,
  },
  uploadTitle: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
    marginTop: 4,
  },
  uploadHint: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  coverPreview: {
    width: '100%',
    height: 140,
    borderRadius: 12,
  },
  dayPhotoPreview: {
    width: '100%',
    height: 110,
    borderRadius: 10,
  },
  galleryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gallerySlot: {
    width: 80,
    height: 80,
    borderRadius: 10,
    overflow: 'hidden',
  },
  galleryAddSlot: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  galleryRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  smallAddButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  smallAddButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.teal2,
  },
  emptyHint: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: 6,
  },
  derivedHint: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11,
    color: Brand.teal2,
    marginTop: 6,
  },
  removeRowButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discountCard: {
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    gap: 8,
    backgroundColor: Brand.white,
  },
  rangeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    backgroundColor: Brand.white,
  },
  rangeCardDate: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
  },
  rangeCardMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 2,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    backgroundColor: Brand.white,
  },
  stopRowText: {
    flex: 1,
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.navy,
  },
  dayChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  dayChip: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: Brand.white,
  },
  dayChipActive: {
    backgroundColor: Brand.navy,
    borderColor: Brand.navy,
  },
  dayChipText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  dayChipTextActive: {
    color: Brand.white,
  },
  dayEditor: {
    marginTop: 14,
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
  },
  dayEditorTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  inclPanel: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginTop: 12,
  },
  inclPanelTeal: {
    backgroundColor: Brand.tealLight,
    borderColor: Brand.border,
  },
  inclPanelCoral: {
    backgroundColor: Brand.coralLight,
    borderColor: 'rgba(255,107,107,0.3)',
  },
  inclPanelTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  inclRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  reviewCard: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
    marginTop: 12,
    gap: 4,
  },
  reviewCardTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 13.5,
    color: Brand.navy,
    marginBottom: 4,
  },
  reviewRow2: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  reviewRowLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11.5,
    color: Brand.muted,
  },
  reviewRowValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
    flexShrink: 1,
    textAlign: 'right',
  },
  reviewItinLine: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.navy,
    paddingVertical: 3,
  },
  wizardFooter: {
    flexDirection: 'row',
    gap: 8,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
    backgroundColor: Brand.white,
  },
  btnCancel: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  btnCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  btnPrev: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Brand.navy,
  },
  btnPrevText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  btnSubmit: {
    flex: 1,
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
  rangeModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  rangeModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginBottom: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  btnCancelModal: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnSaveModal: {
    flex: 2,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  clientRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  clientRowName: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  clientRowEmail: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 1,
  },
});
