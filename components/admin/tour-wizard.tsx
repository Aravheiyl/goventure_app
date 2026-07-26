import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DepartureDateCalendar } from '@/components/shared/departure-date-calendar';
import { Brand, BrandFonts } from '@/constants/brand';
import {
  ApiTour,
  NewTourDiscount,
  NewTourDepartureDate,
  NewTourItineraryDay,
  TourDetail,
  TourFormat,
  TourStatus,
} from '@/services/api';
import { createTour, updateTour } from '@/services/tours';

const CATEGORY_OPTIONS = ['Adventure', 'Cultural', 'Beach', 'Family', 'Honeymoon', 'Budget'];
const FLIGHT_TYPE_OPTIONS = ['Round Trip', 'One Way', 'No Flight'];
const INCLUDES_TAG_OPTIONS = ['Tour guide', 'Transport', 'Buffet Meal'];
const MEAL_OPTIONS = ['Breakfast', 'Lunch', 'Dinner'];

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
  location: '',
  meals: [],
  hotel: '',
  body: '',
});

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
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0]);
  const [tourFormat, setTourFormat] = useState<TourFormat>('charter_flight');
  const [flightType, setFlightType] = useState(FLIGHT_TYPE_OPTIONS[0]);
  const [status, setStatus] = useState<TourStatus>('active');
  const [includesTags, setIncludesTags] = useState<string[]>([]);
  const [coverImageUri, setCoverImageUri] = useState<string | undefined>(undefined);

  // Step 2
  const [duration, setDuration] = useState('');
  const [adultPrice, setAdultPrice] = useState('');
  const [childPrice, setChildPrice] = useState('');
  const [departureDates, setDepartureDates] = useState<NewTourDepartureDate[]>([]);
  const [discounts, setDiscounts] = useState<NewTourDiscount[]>([]);

  // Step 3
  const [itinerary, setItinerary] = useState<NewTourItineraryDay[]>([]);
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  // Step 4
  const [inclusions, setInclusions] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState<string[]>([]);

  const resetWizard = () => {
    setStep(1);
    setDestination('');
    setSubTitle('');
    setDescription('');
    setCategory(CATEGORY_OPTIONS[0]);
    setTourFormat('charter_flight');
    setFlightType(FLIGHT_TYPE_OPTIONS[0]);
    setStatus('active');
    setIncludesTags([]);
    setCoverImageUri(undefined);
    setDuration('');
    setAdultPrice('');
    setChildPrice('');
    setDepartureDates([]);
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
      const { tour, itinerary: itin, inclusions: incl, exclusions: excl, discounts: disc, departureDates: dates } = initialData;
      setStep(1);
      setDestination(tour.destination);
      setSubTitle(tour.subTitle ?? '');
      setDescription(tour.description ?? '');
      setCategory(CATEGORY_OPTIONS.includes(tour.tourType) ? tour.tourType : CATEGORY_OPTIONS[0]);
      setTourFormat(tour.tourFormat);
      setFlightType(FLIGHT_TYPE_OPTIONS.includes(tour.flightType) ? tour.flightType : FLIGHT_TYPE_OPTIONS[0]);
      setStatus(tour.status);
      setIncludesTags(tour.includes.filter((t) => INCLUDES_TAG_OPTIONS.includes(t)));
      setCoverImageUri(tour.coverImageUrl ?? undefined);
      setDuration(tour.duration);
      setAdultPrice(String(tour.adultPaxCost));
      setChildPrice(tour.childPaxCost ? String(tour.childPaxCost) : '');
      setDepartureDates(
        dates.map((d) => ({ departureDate: d.departureDate, returnDate: d.returnDate ?? '', priceOverride: d.priceOverride ?? undefined })),
      );
      setDiscounts(disc.map((d) => ({ name: d.name, type: d.type, value: d.value })));
      setItinerary(
        itin.map((item) => ({
          dayLabel: item.day,
          title: item.title ?? '',
          startTime: item.startTime ?? '',
          endTime: item.endTime ?? '',
          location: item.location ?? '',
          meals: item.meals,
          hotel: item.hotel ?? '',
          body: item.body,
        })),
      );
      setActiveDayIndex(0);
      setInclusions(incl);
      setExclusions(excl);
    } else {
      resetWizard();
    }
  }, [visible, initialData]);

  const handleClose = () => {
    onClose();
  };

  const pickCoverImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow photo library access to choose a cover image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    setCoverImageUri(result.assets[0].uri);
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
    }
    if (step === 2) {
      if (!duration.trim() || !adultPrice.trim() || Number(adultPrice) <= 0) {
        Alert.alert('Missing information', 'Please provide a duration and a valid adult price.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
  };
  const goPrev = () => setStep((s) => Math.max(1, s - 1));

  const saveTour = async () => {
    setPublishing(true);
    try {
      const payload = {
        destination: destination.trim(),
        subTitle: subTitle.trim() || undefined,
        description: description.trim() || undefined,
        duration: duration.trim(),
        adultPrice: Number(adultPrice) || 0,
        childPrice: Number(childPrice) || 0,
        tourType: category,
        tourFormat,
        flightType,
        status,
        includesTags,
        itinerary,
        inclusions,
        exclusions,
        discounts,
        departureDates,
        coverImageUri,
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

  const activeDay = itinerary[activeDayIndex];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      {/* react-native-gesture-handler needs its own root inside RN's Modal
          (a separate native window on iOS) for the calendar's drag gesture
          below to be recognized reliably. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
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

              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.pillRow}>
                {CATEGORY_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    style={[styles.pill, category === opt && styles.pillSel]}
                    onPress={() => setCategory(opt)}>
                    <Text style={[styles.pillText, category === opt && styles.pillTextSel]}>{opt}</Text>
                  </Pressable>
                ))}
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
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.fieldLabel}>Duration</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. 5 Days / 4 Nights"
                placeholderTextColor={Brand.muted}
                value={duration}
                onChangeText={setDuration}
              />

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Adult Price</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="₱ 10,500"
                    placeholderTextColor={Brand.muted}
                    keyboardType="numeric"
                    value={adultPrice}
                    onChangeText={setAdultPrice}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Child Price</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="₱ 7,000"
                    placeholderTextColor={Brand.muted}
                    keyboardType="numeric"
                    value={childPrice}
                    onChangeText={setChildPrice}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Available Departure Dates</Text>
              <DepartureDateCalendar
                mode="edit"
                basePrice={Number(adultPrice) || 0}
                dates={departureDates.map((d) => ({ departureDate: d.departureDate, priceOverride: d.priceOverride }))}
                onChange={(next) =>
                  setDepartureDates(
                    next.map((d) => ({
                      departureDate: d.departureDate,
                      returnDate: '',
                      priceOverride: d.priceOverride ?? undefined,
                    })),
                  )
                }
              />

              <View style={styles.sectionHeadRow}>
                <Text style={styles.fieldLabel}>Discounts (optional)</Text>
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

                      <Text style={styles.fieldLabel}>Location</Text>
                      <TextInput
                        style={styles.modalInput}
                        placeholder="e.g. Intramuros, Manila"
                        placeholderTextColor={Brand.muted}
                        value={activeDay.location}
                        onChangeText={(v) => updateActiveDay({ location: v })}
                      />

                      <Text style={styles.fieldLabel}>Description / Activities</Text>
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
                <ReviewRow label="Category" value={category} />
                <ReviewRow label="Tour Type" value={TOUR_FORMAT_OPTIONS.find((o) => o.key === tourFormat)?.label ?? ''} />
                <ReviewRow label="Status" value={STATUS_OPTIONS.find((o) => o.key === status)?.label ?? ''} />
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewCardTitle}>Pricing</Text>
                <ReviewRow label="Duration" value={duration || '—'} />
                <ReviewRow label="Adult Price" value={adultPrice ? `₱${Number(adultPrice).toLocaleString()}` : '—'} />
                <ReviewRow label="Child Price" value={childPrice ? `₱${Number(childPrice).toLocaleString()}` : '—'} />
                <ReviewRow label="Departure Dates" value={`${departureDates.length} added`} />
                <ReviewRow label="Discounts" value={`${discounts.length} added`} />
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewCardTitle}>Itinerary</Text>
                {itinerary.length === 0 ? (
                  <Text style={styles.emptyHint}>No itinerary days added.</Text>
                ) : (
                  itinerary.map((d, i) => (
                    <Text key={i} style={styles.reviewItinLine}>
                      {d.dayLabel}: {d.title || 'Untitled'}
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
  charCounter: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    textAlign: 'right',
    marginTop: 4,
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
});
