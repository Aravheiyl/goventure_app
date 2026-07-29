import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { CustomTrip, CustomTripActivity, CustomTripDay, CustomTripStatus } from '@/services/api';
import { generateTripItinerary, listMyTrips, saveTrip } from '@/services/customTrips';

const BUDGET_OPTIONS = [
  { value: '10000_below', label: '₱10,000 and below' },
  { value: '10000_20000', label: '₱10,000 – ₱20,000' },
  { value: '20000_30000', label: '₱20,000 – ₱30,000' },
  { value: '30000_above', label: '₱30,000 and above' },
];

const STYLE_OPTIONS = [
  { value: 'relaxed', label: 'Relaxed', desc: 'Take it easy and unwind', icon: 'leaf-outline' as const },
  { value: 'balanced', label: 'Balanced', desc: 'A mix of relaxation and activities', icon: 'options-outline' as const },
  { value: 'adventure', label: 'Adventure', desc: 'Action-packed experiences', icon: 'trail-sign-outline' as const },
];

const ACCOMMODATION_OPTIONS = [
  { value: 'budget', label: 'Budget', desc: 'Budget Hotel', icon: 'bed-outline' as const },
  { value: 'midrange', label: 'Midrange', desc: '3-star Hotel', icon: 'business-outline' as const },
  { value: 'luxury', label: 'Luxury', desc: '4-5 star Hotel', icon: 'sparkles-outline' as const },
];

const INTEREST_OPTIONS = ['Beaches', 'Island Hopping', 'Food', 'Culture', 'Nature', 'Adventure Activities', 'Nightlife', 'Shopping', 'History'];

const ACTIVITY_TYPES = ['Activity', 'Tour', 'Dining', 'Leisure', 'Shopping', 'Show'];

const STATUS_META: Record<CustomTripStatus, { bg: string; fg: string }> = {
  draft: { bg: '#e5e7eb', fg: '#6b7280' },
  quotation_requested: { bg: '#dbeafe', fg: '#1d4ed8' },
  under_review: { bg: '#fef3c7', fg: '#b45309' },
  quotation_sent: { bg: '#dbeafe', fg: '#1d4ed8' },
  customer_approved: { bg: '#d1fae5', fg: '#065f46' },
  payment_pending: { bg: '#fde8cc', fg: '#7c4700' },
  confirmed: { bg: '#d1fae5', fg: '#065f46' },
  declined: { bg: '#fee2e2', fg: '#b91c1c' },
};

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function formatDisplayDate(iso: string): string {
  if (!iso) return '';
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

type PlanTripView = 'list' | 'prefs' | 'itinerary' | 'detail';

const emptyActivity = (): CustomTripActivity => ({ time: '09:00 AM', type: 'Activity', name: '', desc: '', notes: '' });

export default function PlanTripScreen() {
  const [view, setView] = useState<PlanTripView>('list');
  const [trips, setTrips] = useState<CustomTrip[] | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<CustomTrip | null>(null);

  const [tripId, setTripId] = useState<number | undefined>(undefined);
  const [destination, setDestination] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);
  const [numTravelers, setNumTravelers] = useState(2);
  const [budgetRange, setBudgetRange] = useState('');
  const [customBudget, setCustomBudget] = useState('');
  const [travelStyle, setTravelStyle] = useState('balanced');
  const [accommodation, setAccommodation] = useState('midrange');
  const [interests, setInterests] = useState<string[]>([]);
  const [specialNotes, setSpecialNotes] = useState('');

  const [itinerary, setItinerary] = useState<CustomTripDay[]>([]);
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadTrips = useCallback(() => {
    listMyTrips()
      .then(setTrips)
      .catch(() => setTrips([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (view === 'list') loadTrips();
    }, [view, loadTrips]),
  );

  const resetForm = () => {
    setTripId(undefined);
    setDestination('');
    setDateFrom(todayIso(30));
    setDateTo(todayIso(33));
    setNumTravelers(2);
    setBudgetRange('');
    setCustomBudget('');
    setTravelStyle('balanced');
    setAccommodation('midrange');
    setInterests([]);
    setSpecialNotes('');
    setItinerary([]);
    setActiveDayIndex(0);
  };

  const startNewTrip = () => {
    resetForm();
    setView('prefs');
  };

  const openTripDetail = (trip: CustomTrip) => {
    setSelectedTrip(trip);
    setView('detail');
  };

  const editTrip = (trip: CustomTrip) => {
    setTripId(trip.id);
    setDestination(trip.destination);
    setDateFrom(trip.dateFrom);
    setDateTo(trip.dateTo);
    setNumTravelers(trip.numTravelers);
    setBudgetRange(trip.budgetRange ?? '');
    setCustomBudget(trip.customBudget ?? '');
    setTravelStyle(trip.travelStyle);
    setAccommodation(trip.accommodation);
    setInterests(trip.interests);
    setSpecialNotes(trip.specialNotes ?? '');
    setItinerary(trip.itinerary);
    setActiveDayIndex(0);
    setView(trip.itinerary.length > 0 ? 'itinerary' : 'prefs');
  };

  const toggleInterest = (val: string) => {
    setInterests((prev) => (prev.includes(val) ? prev.filter((i) => i !== val) : [...prev, val]));
  };

  const onChangeFromDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowFromPicker(false);
    if (event.type === 'dismissed' || !selected) return;
    const iso = selected.toISOString().slice(0, 10);
    setDateFrom(iso);
    if (dateTo && dateTo < iso) setDateTo(iso);
  };
  const onChangeToDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowToPicker(false);
    if (event.type === 'dismissed' || !selected) return;
    setDateTo(selected.toISOString().slice(0, 10));
  };

  const handleGenerate = async () => {
    if (!destination.trim()) {
      Alert.alert('Missing information', 'Please enter a destination.');
      return;
    }
    if (!dateFrom || !dateTo) {
      Alert.alert('Missing information', 'Please select your travel dates.');
      return;
    }
    setGenerating(true);
    try {
      const days = await generateTripItinerary({
        destination: destination.trim(),
        dateFrom,
        dateTo,
        travelStyle,
        accommodation,
        interests,
      });
      setItinerary(days);
      setActiveDayIndex(0);
      setView('itinerary');
    } catch (e) {
      Alert.alert('Could not generate itinerary', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const addDay = () => {
    setItinerary((prev) => {
      const nextDayNum = prev.length + 1;
      const next: CustomTripDay = { day: nextDayNum, title: `Day ${nextDayNum}`, acts: [] };
      return [...prev, next];
    });
    setActiveDayIndex(itinerary.length);
  };
  const removeDay = (index: number) => {
    setItinerary((prev) => prev.filter((_, i) => i !== index).map((d, i) => ({ ...d, day: i + 1 })));
    setActiveDayIndex((prev) => Math.max(0, Math.min(prev, itinerary.length - 2)));
  };
  const updateDayTitle = (title: string) => {
    setItinerary((prev) => prev.map((d, i) => (i === activeDayIndex ? { ...d, title } : d)));
  };

  const addActivity = () => {
    setItinerary((prev) => prev.map((d, i) => (i === activeDayIndex ? { ...d, acts: [...d.acts, emptyActivity()] } : d)));
  };
  const updateActivity = (actIndex: number, patch: Partial<CustomTripActivity>) => {
    setItinerary((prev) =>
      prev.map((d, i) => (i === activeDayIndex ? { ...d, acts: d.acts.map((a, ai) => (ai === actIndex ? { ...a, ...patch } : a)) } : d)),
    );
  };
  const removeActivity = (actIndex: number) => {
    setItinerary((prev) => prev.map((d, i) => (i === activeDayIndex ? { ...d, acts: d.acts.filter((_, ai) => ai !== actIndex) } : d)));
  };
  const moveActivity = (actIndex: number, dir: -1 | 1) => {
    setItinerary((prev) =>
      prev.map((d, i) => {
        if (i !== activeDayIndex) return d;
        const target = actIndex + dir;
        if (target < 0 || target >= d.acts.length) return d;
        const acts = [...d.acts];
        [acts[actIndex], acts[target]] = [acts[target], acts[actIndex]];
        return { ...d, acts };
      }),
    );
  };

  const persist = async (action: 'save' | 'submit') => {
    if (!destination.trim() || !dateFrom || !dateTo) {
      Alert.alert('Missing information', 'Please fill in the destination and travel dates.');
      return;
    }
    setSaving(true);
    try {
      const result = await saveTrip({
        tripId,
        destination: destination.trim(),
        dateFrom,
        dateTo,
        numTravelers,
        budgetRange: budgetRange || undefined,
        customBudget: customBudget || undefined,
        travelStyle,
        accommodation,
        interests,
        specialNotes: specialNotes.trim() || undefined,
        itinerary,
        action,
      });
      setTripId(result.tripId);
      Alert.alert(
        action === 'submit' ? 'Submitted!' : 'Draft Saved',
        action === 'submit'
          ? "Your custom trip request has been sent for review. We'll notify you once it's ready."
          : 'Your trip has been saved as a draft.',
      );
      setView('list');
      loadTrips();
    } catch (e) {
      Alert.alert('Could not save your trip', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const activeDay = itinerary[activeDayIndex];
  const canGoBackToList = view !== 'list';

  return (
    <ClientShell
      activeNav="plan-trip"
      title="Plan a Trip"
      subtitle="Design your own custom itinerary and get a quote from our team."
      variant="compact">
      {canGoBackToList && (
        <Pressable style={styles.backRow} onPress={() => setView('list')}>
          <Ionicons name="arrow-back" size={16} color={Brand.teal2} />
          <Text style={styles.backRowText}>Back to My Trips</Text>
        </Pressable>
      )}

      {view === 'list' && (
        <View style={{ gap: 10 }}>
          <Pressable style={styles.newTripButton} onPress={startNewTrip}>
            <Ionicons name="add-circle" size={18} color={Brand.white} />
            <Text style={styles.newTripButtonText}>Plan a New Trip</Text>
          </Pressable>

          {trips === null ? (
            <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
          ) : trips.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="compass-outline" size={26} color={Brand.muted} />
              <Text style={styles.emptyText}>No custom trips yet. Tap &quot;Plan a New Trip&quot; to get started.</Text>
            </View>
          ) : (
            trips.map((t) => {
              const meta = STATUS_META[t.status];
              return (
                <Pressable key={t.id} style={styles.tripCard} onPress={() => openTripDetail(t)}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripCardDest}>{t.destination}</Text>
                    <Text style={styles.tripCardMeta}>
                      {formatDisplayDate(t.dateFrom)} – {formatDisplayDate(t.dateTo)} · {t.numTravelers} pax
                    </Text>
                    <Text style={styles.tripCardCode}>{t.requestCode}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{t.statusLabel}</Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      )}

      {view === 'detail' && selectedTrip && (
        <View style={{ gap: 4 }}>
          <View style={styles.detailHeaderRow}>
            <Text style={styles.sectionTitle}>{selectedTrip.destination}</Text>
            <View style={[styles.statusBadge, { backgroundColor: STATUS_META[selectedTrip.status].bg }]}>
              <Text style={[styles.statusBadgeText, { color: STATUS_META[selectedTrip.status].fg }]}>{selectedTrip.statusLabel}</Text>
            </View>
          </View>
          <View style={styles.sectionCard}>
            <DetailRow label="Request Code" value={selectedTrip.requestCode} />
            <DetailRow label="Dates" value={`${formatDisplayDate(selectedTrip.dateFrom)} – ${formatDisplayDate(selectedTrip.dateTo)}`} />
            <DetailRow label="Travelers" value={String(selectedTrip.numTravelers)} />
            <DetailRow label="Budget" value={selectedTrip.budgetDisplay} />
            <DetailRow label="Travel Style" value={STYLE_OPTIONS.find((s) => s.value === selectedTrip.travelStyle)?.label ?? selectedTrip.travelStyle} />
            <DetailRow
              label="Accommodation"
              value={ACCOMMODATION_OPTIONS.find((a) => a.value === selectedTrip.accommodation)?.desc ?? selectedTrip.accommodation}
            />
            {selectedTrip.interests.length > 0 && <DetailRow label="Interests" value={selectedTrip.interests.join(', ')} />}
            {!!selectedTrip.specialNotes && <DetailRow label="Notes" value={selectedTrip.specialNotes} />}
          </View>

          <Text style={styles.sectionTitle}>Itinerary</Text>
          {selectedTrip.itinerary.map((day, i) => (
            <View key={i} style={styles.sectionCard}>
              <Text style={styles.dayReadTitle}>
                Day {day.day}: {day.title}
              </Text>
              {day.acts.map((act, ai) => (
                <View key={ai} style={styles.actReadRow}>
                  <Text style={styles.actReadTime}>{act.time}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.actReadName}>
                      {act.type}: {act.name}
                    </Text>
                    {!!act.desc && <Text style={styles.actReadDesc}>{act.desc}</Text>}
                  </View>
                </View>
              ))}
            </View>
          ))}

          {(selectedTrip.status === 'draft' || selectedTrip.status === 'declined') && (
            <Pressable style={styles.newTripButton} onPress={() => editTrip(selectedTrip)}>
              <Ionicons name="create-outline" size={18} color={Brand.white} />
              <Text style={styles.newTripButtonText}>{selectedTrip.status === 'declined' ? 'Edit & Resubmit' : 'Continue Editing'}</Text>
            </Pressable>
          )}
        </View>
      )}

      {view === 'prefs' && (
        <View style={{ gap: 4 }}>
          <Text style={styles.fieldLabel}>Destination</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Palawan, Philippines"
            placeholderTextColor={Brand.muted}
            value={destination}
            onChangeText={setDestination}
          />

          <View style={styles.fieldRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Date From</Text>
              <Pressable style={styles.dateBox} onPress={() => setShowFromPicker(true)}>
                <Ionicons name="calendar-outline" size={14} color={Brand.teal2} />
                <Text style={dateFrom ? styles.dateBoxText : styles.dateBoxPlaceholder}>{dateFrom ? formatDisplayDate(dateFrom) : 'Select'}</Text>
              </Pressable>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Date To</Text>
              <Pressable style={styles.dateBox} onPress={() => setShowToPicker(true)}>
                <Ionicons name="calendar-outline" size={14} color={Brand.teal2} />
                <Text style={dateTo ? styles.dateBoxText : styles.dateBoxPlaceholder}>{dateTo ? formatDisplayDate(dateTo) : 'Select'}</Text>
              </Pressable>
            </View>
          </View>
          {showFromPicker && (
            <DateTimePicker
              value={dateFrom ? new Date(`${dateFrom}T00:00:00`) : new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date()}
              onChange={onChangeFromDate}
            />
          )}
          {showToPicker && (
            <DateTimePicker
              value={dateTo ? new Date(`${dateTo}T00:00:00`) : new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={dateFrom ? new Date(`${dateFrom}T00:00:00`) : new Date()}
              onChange={onChangeToDate}
            />
          )}
          {(showFromPicker || showToPicker) && Platform.OS === 'ios' && (
            <Pressable
              style={styles.dateDoneButton}
              onPress={() => {
                setShowFromPicker(false);
                setShowToPicker(false);
              }}>
              <Text style={styles.dateDoneButtonText}>Done</Text>
            </Pressable>
          )}

          <Text style={styles.fieldLabel}>Number of Travelers</Text>
          <View style={styles.stepper}>
            <Pressable style={styles.stepperBtn} onPress={() => setNumTravelers((v) => Math.max(1, v - 1))} hitSlop={6}>
              <Ionicons name="remove" size={14} color={Brand.navy} />
            </Pressable>
            <Text style={styles.stepperValue}>{numTravelers}</Text>
            <Pressable style={styles.stepperBtn} onPress={() => setNumTravelers((v) => v + 1)} hitSlop={6}>
              <Ionicons name="add" size={14} color={Brand.navy} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Budget</Text>
          <View style={styles.pillRow}>
            {BUDGET_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                style={[styles.pill, budgetRange === opt.value && styles.pillSel]}
                onPress={() => setBudgetRange(opt.value)}>
                <Text style={[styles.pillText, budgetRange === opt.value && styles.pillTextSel]}>{opt.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            placeholder="Or enter a custom amount (₱)"
            placeholderTextColor={Brand.muted}
            keyboardType="numeric"
            value={customBudget}
            onChangeText={setCustomBudget}
          />

          <Text style={styles.fieldLabel}>Travel Style</Text>
          <View style={{ gap: 8 }}>
            {STYLE_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                style={[styles.radioCard, travelStyle === opt.value && styles.radioCardActive]}
                onPress={() => setTravelStyle(opt.value)}>
                <Ionicons name={opt.icon} size={18} color={travelStyle === opt.value ? Brand.teal2 : Brand.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioCardLabel}>{opt.label}</Text>
                  <Text style={styles.radioCardDesc}>{opt.desc}</Text>
                </View>
                {travelStyle === opt.value && <Ionicons name="checkmark-circle" size={18} color={Brand.teal2} />}
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Accommodation</Text>
          <View style={{ gap: 8 }}>
            {ACCOMMODATION_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                style={[styles.radioCard, accommodation === opt.value && styles.radioCardActive]}
                onPress={() => setAccommodation(opt.value)}>
                <Ionicons name={opt.icon} size={18} color={accommodation === opt.value ? Brand.teal2 : Brand.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioCardLabel}>{opt.label}</Text>
                  <Text style={styles.radioCardDesc}>{opt.desc}</Text>
                </View>
                {accommodation === opt.value && <Ionicons name="checkmark-circle" size={18} color={Brand.teal2} />}
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Interests</Text>
          <View style={styles.pillRow}>
            {INTEREST_OPTIONS.map((opt) => (
              <Pressable key={opt} style={[styles.pill, interests.includes(opt) && styles.pillSel]} onPress={() => toggleInterest(opt)}>
                <Text style={[styles.pillText, interests.includes(opt) && styles.pillTextSel]}>{opt}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Special Notes (Optional)</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            placeholder="Any special requests or notes for your trip…"
            placeholderTextColor={Brand.muted}
            value={specialNotes}
            onChangeText={setSpecialNotes}
            multiline
          />

          <Pressable style={[styles.newTripButton, { marginTop: 14 }]} onPress={handleGenerate} disabled={generating}>
            {generating ? (
              <ActivityIndicator color={Brand.white} size="small" />
            ) : (
              <>
                <Text style={styles.newTripButtonText}>Generate Itinerary</Text>
                <Ionicons name="arrow-forward" size={16} color={Brand.white} />
              </>
            )}
          </Pressable>
        </View>
      )}

      {view === 'itinerary' && (
        <View style={{ gap: 4 }}>
          <View style={styles.dayChipRow}>
            {itinerary.map((d, i) => (
              <Pressable key={i} style={[styles.dayChip, activeDayIndex === i && styles.dayChipActive]} onPress={() => setActiveDayIndex(i)}>
                <Text style={[styles.dayChipText, activeDayIndex === i && styles.dayChipTextActive]}>Day {d.day}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.addDayChip} onPress={addDay}>
              <Ionicons name="add" size={14} color={Brand.teal2} />
            </Pressable>
          </View>

          {activeDay && (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeadRow}>
                <TextInput style={styles.dayTitleInput} value={activeDay.title} onChangeText={updateDayTitle} placeholder="Day title" />
                {itinerary.length > 1 && (
                  <Pressable onPress={() => removeDay(activeDayIndex)} hitSlop={6}>
                    <Ionicons name="trash-outline" size={16} color={Brand.coral} />
                  </Pressable>
                )}
              </View>

              {activeDay.acts.map((act, ai) => (
                <View key={ai} style={styles.actEditCard}>
                  <View style={styles.fieldRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="09:00 AM"
                      placeholderTextColor={Brand.muted}
                      value={act.time}
                      onChangeText={(v) => updateActivity(ai, { time: v })}
                    />
                    <View style={styles.pillRowInline}>
                      {ACTIVITY_TYPES.map((t) => (
                        <Pressable key={t} style={[styles.miniPill, act.type === t && styles.miniPillSel]} onPress={() => updateActivity(ai, { type: t })}>
                          <Text style={[styles.miniPillText, act.type === t && styles.miniPillTextSel]}>{t}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder="Activity name"
                    placeholderTextColor={Brand.muted}
                    value={act.name}
                    onChangeText={(v) => updateActivity(ai, { name: v })}
                  />
                  <TextInput
                    style={[styles.input, styles.textarea, { minHeight: 50 }]}
                    placeholder="Description (optional)"
                    placeholderTextColor={Brand.muted}
                    value={act.desc}
                    onChangeText={(v) => updateActivity(ai, { desc: v })}
                    multiline
                  />
                  <View style={styles.actEditFooter}>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <Pressable style={styles.moveBtn} onPress={() => moveActivity(ai, -1)} hitSlop={6}>
                        <Ionicons name="chevron-up" size={14} color={Brand.navy} />
                      </Pressable>
                      <Pressable style={styles.moveBtn} onPress={() => moveActivity(ai, 1)} hitSlop={6}>
                        <Ionicons name="chevron-down" size={14} color={Brand.navy} />
                      </Pressable>
                    </View>
                    <Pressable style={styles.removeRowButton} onPress={() => removeActivity(ai)} hitSlop={6}>
                      <Ionicons name="trash-outline" size={15} color={Brand.coral} />
                    </Pressable>
                  </View>
                </View>
              ))}

              <Pressable style={styles.addActivityBtn} onPress={addActivity}>
                <Ionicons name="add" size={14} color={Brand.teal2} />
                <Text style={styles.addActivityBtnText}>Add Activity</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.itinActionsRow}>
            <Pressable style={styles.outlineBtn} onPress={handleGenerate} disabled={generating}>
              <Text style={styles.outlineBtnText}>{generating ? 'Regenerating…' : '↺ Regenerate'}</Text>
            </Pressable>
            <Pressable style={styles.outlineBtn} onPress={() => persist('save')} disabled={saving}>
              <Text style={styles.outlineBtnText}>Save as Draft</Text>
            </Pressable>
          </View>
          <Pressable style={styles.newTripButton} onPress={() => persist('submit')} disabled={saving}>
            {saving ? <ActivityIndicator color={Brand.white} size="small" /> : <Text style={styles.newTripButtonText}>Submit for Review</Text>}
          </Pressable>
        </View>
      )}
    </ClientShell>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  backRowText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.teal2,
  },
  newTripButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Brand.coral,
    borderRadius: 12,
    paddingVertical: 13,
  },
  newTripButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
  emptyBox: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
  },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
  },
  tripCardDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 14.5,
    color: Brand.navy,
  },
  tripCardMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 2,
  },
  tripCardCode: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10,
    color: Brand.teal2,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
  },
  detailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginTop: 10,
    marginBottom: 6,
  },
  sectionCard: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 14,
    marginBottom: 10,
    gap: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  detailLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  detailValue: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.navy,
    textAlign: 'right',
  },
  dayReadTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
    marginBottom: 6,
  },
  actReadRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#f4f6f8',
  },
  actReadTime: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.teal2,
    width: 62,
  },
  actReadName: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12,
    color: Brand.navy,
  },
  actReadDesc: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginTop: 10,
    marginBottom: 6,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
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
    marginTop: 8,
  },
  textarea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: Brand.white,
  },
  dateBoxText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12,
    color: Brand.navy,
  },
  dateBoxPlaceholder: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
  },
  dateDoneButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  dateDoneButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.teal2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    width: 140,
    backgroundColor: Brand.white,
  },
  stepperBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: Brand.white,
  },
  radioCardActive: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  radioCardLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  radioCardDesc: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  dayChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  dayChip: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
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
  addDayChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: Brand.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dayTitleInput: {
    flex: 1,
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.navy,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
    paddingVertical: 4,
  },
  actEditCard: {
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    gap: 6,
    backgroundColor: '#fafbfc',
  },
  pillRowInline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    flex: 1.4,
  },
  miniPill: {
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 14,
    paddingHorizontal: 7,
    paddingVertical: 5,
    backgroundColor: Brand.white,
  },
  miniPillSel: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  miniPillText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 9,
    color: Brand.muted,
  },
  miniPillTextSel: {
    color: Brand.teal2,
  },
  actEditFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  moveBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeRowButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addActivityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    borderRadius: 9,
    paddingVertical: 10,
  },
  addActivityBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.teal2,
  },
  itinActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  outlineBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.navy,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  outlineBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
});
