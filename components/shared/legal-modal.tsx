import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';

// Verbatim copy of the website's Terms & Conditions / Privacy Policy modal
// (public/pages/frontend/auth/fe_register.php) — same effective date, same
// section text, so the two apps never disagree on what a user agreed to.
const EFFECTIVE_DATE = 'July 2026';

export type LegalTab = 'terms' | 'privacy';

type Block = { type: 'p'; text: string } | { type: 'bullets'; items: string[] } | { type: 'sub'; text: string };
type LegalSection = { title: string; blocks: Block[] };

const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. Acceptance of Terms',
    blocks: [
      {
        type: 'p',
        text: 'By creating an account and using the GoVenture Travel and Tours mobile application, website, and booking services ("Services"), you agree to be bound by these Terms & Conditions. If you do not agree, please do not use our Services.',
      },
    ],
  },
  {
    title: '2. Eligibility',
    blocks: [
      {
        type: 'p',
        text: 'You must be at least 18 years old, or have the consent of a parent or legal guardian, to create an account and book travel services through GoVenture.',
      },
    ],
  },
  {
    title: '3. Account Registration',
    blocks: [
      {
        type: 'bullets',
        items: [
          'You must provide accurate, current, and complete information during registration.',
          'You are responsible for maintaining the confidentiality of your account credentials.',
          'You are responsible for all activities that occur under your account.',
        ],
      },
    ],
  },
  {
    title: '4. Bookings and Payments',
    blocks: [
      {
        type: 'bullets',
        items: [
          'All bookings are subject to availability and confirmation by GoVenture and its partner airlines, hotels, and tour providers.',
          'Prices, packages, and schedules are subject to change without prior notice unless already confirmed.',
          'Full or partial payment may be required to confirm a reservation, in accordance with the payment terms shown at checkout.',
        ],
      },
    ],
  },
  {
    title: '5. Cancellations and Refunds',
    blocks: [
      {
        type: 'p',
        text: 'Cancellation, rebooking, and refund policies vary depending on the tour package, airline, or hotel partner involved, and will be disclosed at the time of booking. GoVenture is not liable for losses arising from cancellations made by third-party providers.',
      },
    ],
  },
  {
    title: '6. User Conduct',
    blocks: [
      {
        type: 'p',
        text: 'You agree not to misuse the Services, including but not limited to submitting false information, attempting to gain unauthorized access to other accounts, or using the platform for any unlawful purpose.',
      },
    ],
  },
  {
    title: '7. Limitation of Liability',
    blocks: [
      {
        type: 'p',
        text: 'GoVenture acts as an intermediary between you and third-party travel service providers. We are not liable for delays, cancellations, accidents, loss of belongings, or other issues caused by airlines, hotels, transportation providers, or circumstances beyond our reasonable control.',
      },
    ],
  },
  {
    title: '8. Amendments',
    blocks: [
      {
        type: 'p',
        text: 'GoVenture may update these Terms & Conditions from time to time. Continued use of the Services after changes take effect constitutes acceptance of the revised terms.',
      },
    ],
  },
  {
    title: '9. Governing Law',
    blocks: [
      {
        type: 'p',
        text: 'These Terms & Conditions shall be governed by and construed in accordance with the laws of the Republic of the Philippines.',
      },
    ],
  },
  {
    title: '10. Contact Information',
    blocks: [
      {
        type: 'p',
        text: 'For questions regarding these Terms & Conditions, you may contact us at goventure.travelagency@gmail.com or call us at 0936 281 8335.',
      },
    ],
  },
];

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: '1. Introduction',
    blocks: [
      {
        type: 'p',
        text: 'GoVenture Travel and Tours ("GoVenture," "we," "our," or "us") values your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, store, and protect your personal data when you use the GoVenture mobile application and booking services.',
      },
      {
        type: 'p',
        text: 'This Privacy Policy is implemented in accordance with Republic Act No. 10173 (Data Privacy Act of 2012) and its Implementing Rules and Regulations.',
      },
    ],
  },
  {
    title: '2. Scope',
    blocks: [
      {
        type: 'p',
        text: 'This Privacy Policy applies to all users of the GoVenture Travel and Tours mobile application, website, and official communication channels used for inquiries, reservations, bookings, payments, and customer support.',
      },
      {
        type: 'p',
        text: 'By using our services, you acknowledge that you have read and understood this Privacy Policy and consent to the processing of your personal information as described herein.',
      },
    ],
  },
  {
    title: '3. Information We Collect',
    blocks: [
      { type: 'p', text: 'To process your booking reservations and provide travel services, we may collect the following information:' },
      { type: 'sub', text: 'Personal Information' },
      {
        type: 'bullets',
        items: [
          'Full Name',
          'Mobile Number',
          'Email Address',
          'Home Address (if required)',
          'Date of Birth (if required)',
          'Government-issued Identification',
          'Passport Information (for international travel)',
        ],
      },
      { type: 'sub', text: 'Booking Information' },
      { type: 'bullets', items: ['Destination', 'Travel Dates', 'Tour Package Selected', 'Number of Travelers', 'Special Requests'] },
      { type: 'sub', text: 'Payment Information' },
      { type: 'bullets', items: ['Payment Reference Number', 'Proof of Payment', 'Transaction History'] },
    ],
  },
  {
    title: '4. Purpose of Collecting Information',
    blocks: [
      { type: 'p', text: 'Your personal information is collected only for legitimate business purposes, including:' },
      {
        type: 'bullets',
        items: [
          'Processing booking reservations',
          'Preparing travel itineraries',
          'Confirming bookings',
          'Coordinating with partner airlines, hotels, and tour providers',
          'Processing payments',
          'Providing customer support',
          'Sending booking confirmations and travel updates',
          'Improving our services',
          'Complying with legal obligations',
        ],
      },
    ],
  },
  {
    title: '5. Data Security',
    blocks: [
      {
        type: 'p',
        text: 'GoVenture Travel and Tours implements appropriate organizational, physical, and technical safeguards to protect your personal information from unauthorized access, disclosure, alteration, or destruction.',
      },
      {
        type: 'p',
        text: 'Although we take reasonable measures to secure your information, no electronic storage or internet transmission is completely secure.',
      },
    ],
  },
  {
    title: '6. Sharing of Information',
    blocks: [
      { type: 'p', text: 'Your information may only be shared when necessary with:' },
      {
        type: 'bullets',
        items: ['Airlines', 'Hotels', 'Tour Operators', 'Transportation Providers', 'Payment Service Providers', 'Government Agencies when required by law'],
      },
      {
        type: 'p',
        text: 'GoVenture Travel and Tours does not sell, rent, or trade your personal information to third parties for marketing purposes.',
      },
    ],
  },
  {
    title: '7. Data Retention',
    blocks: [
      { type: 'p', text: 'We retain your personal information only for as long as necessary to:' },
      {
        type: 'bullets',
        items: [
          'Complete your booking transactions;',
          'Provide customer support;',
          'Comply with Philippine laws and regulations;',
          'Resolve disputes and enforce agreements.',
        ],
      },
      { type: 'p', text: 'Once the information is no longer necessary, it will be securely deleted or anonymized.' },
    ],
  },
  {
    title: '8. Your Rights',
    blocks: [
      { type: 'p', text: 'Under the Data Privacy Act of 2012, you have the right to:' },
      {
        type: 'bullets',
        items: [
          'Be informed',
          'Access your personal information',
          'Correct inaccurate information',
          'Object to data processing',
          'Request deletion of your information when applicable',
          'Request data portability',
          'File a complaint with the National Privacy Commission if your rights have been violated',
        ],
      },
    ],
  },
  {
    title: '9. Updates to this Privacy Policy',
    blocks: [
      {
        type: 'p',
        text: 'GoVenture Travel and Tours may revise this Privacy Policy from time to time. Any updates will be posted within the application, and the Effective Date will be updated accordingly.',
      },
    ],
  },
  {
    title: '10. Contact Information',
    blocks: [
      { type: 'p', text: 'For questions regarding this Privacy Policy or your personal information, you may contact:' },
      {
        type: 'p',
        text: 'GoVenture Travel and Tours\nEmail: goventure.travelagency@gmail.com\nPhone: 0936 281 8335\nOffice Address: 12 Zorsozo St, Lian, Batangas',
      },
    ],
  },
];

export function LegalModal({
  visible,
  initialTab = 'terms',
  onClose,
}: {
  visible: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (visible) setTab(initialTab);
  }, [visible, initialTab]);

  const sections = tab === 'terms' ? TERMS_SECTIONS : PRIVACY_SECTIONS;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={2}>
              Terms & Conditions and Privacy Policy
            </Text>
            <Pressable onPress={onClose} hitSlop={6}>
              <Ionicons name="close" size={20} color={Brand.muted} />
            </Pressable>
          </View>

          <View style={styles.tabRow}>
            <Pressable style={[styles.tabBtn, tab === 'terms' && styles.tabBtnActive]} onPress={() => setTab('terms')}>
              <Text style={[styles.tabText, tab === 'terms' && styles.tabTextActive]}>Terms & Conditions</Text>
            </Pressable>
            <Pressable style={[styles.tabBtn, tab === 'privacy' && styles.tabBtnActive]} onPress={() => setTab('privacy')}>
              <Text style={[styles.tabText, tab === 'privacy' && styles.tabTextActive]}>Privacy Policy</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={styles.effective}>Effective Date: {EFFECTIVE_DATE}</Text>
            {sections.map((section) => (
              <View key={section.title} style={styles.section}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.blocks.map((block, i) => {
                  if (block.type === 'p') {
                    return (
                      <Text key={i} style={styles.paragraph}>
                        {block.text}
                      </Text>
                    );
                  }
                  if (block.type === 'sub') {
                    return (
                      <Text key={i} style={styles.subheading}>
                        {block.text}
                      </Text>
                    );
                  }
                  return (
                    <View key={i} style={styles.bulletList}>
                      {block.items.map((item, j) => (
                        <View key={j} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>{'•'}</Text>
                          <Text style={styles.bulletText}>{item}</Text>
                        </View>
                      ))}
                    </View>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          <Pressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>I Understand, Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    // A fixed height (not maxHeight) gives the ScrollView body below a
    // concrete parent size to flex:1 against — with only a cap, this
    // column's height was content-driven, so the flexed ScrollView had
    // nothing to fill and collapsed instead of showing its content.
    height: '86%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 10,
  },
  title: {
    flex: 1,
    fontFamily: BrandFonts.heading,
    fontSize: 15.5,
    color: Brand.navy,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  tabText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.muted,
  },
  tabTextActive: {
    color: Brand.teal2,
  },
  body: {
    flex: 1,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    paddingTop: 10,
  },
  effective: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.muted,
    marginBottom: 12,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
    marginBottom: 4,
  },
  subheading: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.navy,
    marginTop: 6,
    marginBottom: 2,
  },
  paragraph: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.navy,
    marginBottom: 4,
  },
  bulletList: {
    gap: 3,
    marginBottom: 4,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: 6,
  },
  bulletDot: {
    fontSize: 12.5,
    color: Brand.teal2,
    lineHeight: 18,
  },
  bulletText: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.navy,
  },
  closeButton: {
    marginTop: 12,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
});
