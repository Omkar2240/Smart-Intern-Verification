import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { api, Internship, InternshipReport } from '@/services/api';

export default function ProgressScreen() {
  const [activeInternship, setActiveInternship] = useState<Internship | null>(null);
  const [reports, setReports] = useState<InternshipReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [internship, myReports] = await Promise.all([
        api.getActiveInternship(),
        api.getMyReports().catch(() => []),
      ]);
      setActiveInternship(internship);
      setReports(myReports);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const approvedReports = reports.filter((r) => r.status === 'approved');
  const pendingReports = reports.filter((r) => r.status === 'pending');
  const totalHoursWorked = approvedReports.reduce((acc, r) => acc + (r.hours_worked || 0), 0);
  const ratedReports = approvedReports.filter((r) => r.rating !== null && r.rating !== undefined);
  const averageRating =
    ratedReports.length > 0
      ? (ratedReports.reduce((acc, r) => acc + (r.rating || 0), 0) / ratedReports.length).toFixed(1)
      : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Internship Progress</Text>
        <Text style={styles.subtitle}>Mentor evaluations, milestones & performance metrics</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="small" color="#D97706" />
            <Text style={styles.loadingText}>Loading progress analytics...</Text>
          </View>
        ) : !activeInternship ? (
          <View style={styles.placeholderCard}>
            <Ionicons name="trending-up-outline" size={48} color="#FFA500" />
            <Text style={styles.cardTitle}>No Active Internship</Text>
            <Text style={styles.cardSubtitle}>
              Activate an internship in the Internship tab to view progress analytics and mentor reviews.
            </Text>
          </View>
        ) : (
          <>
            {/* Overview Card */}
            <View style={styles.metricCard}>
              <View style={styles.companyRow}>
                <View>
                  <Text style={styles.companyName}>{activeInternship.company_name}</Text>
                  <Text style={styles.companyRole}>{activeInternship.role}</Text>
                </View>
                <View style={styles.mentorTag}>
                  <Feather name="user-check" size={12} color="#92400E" />
                  <Text style={styles.mentorTagText}>
                    {activeInternship.supervisor_name || 'Assigned Mentor'}
                  </Text>
                </View>
              </View>

              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>{totalHoursWorked}h</Text>
                  <Text style={styles.statLabel}>Approved Hours</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>{approvedReports.length}</Text>
                  <Text style={styles.statLabel}>Approved Diaries</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNumber}>
                    {averageRating ? `${averageRating} ★` : '—'}
                  </Text>
                  <Text style={styles.statLabel}>Mentor Rating</Text>
                </View>
              </View>
            </View>

            {/* Mentor Feedback & Reviews Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Company Mentor Feedbacks</Text>

              {ratedReports.length === 0 ? (
                <View style={styles.emptyFeedback}>
                  <Text style={styles.emptyFeedbackText}>
                    No evaluations from your mentor yet. Keep submitting daily diary reports to receive ratings and feedback!
                  </Text>
                </View>
              ) : (
                ratedReports.map((report) => (
                  <View key={report.id} style={styles.feedbackCard}>
                    <View style={styles.feedbackCardHeader}>
                      <Text style={styles.reportTitleText}>{report.title}</Text>
                      <View style={styles.starsWrapper}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Ionicons
                            key={s}
                            name={s <= (report.rating || 0) ? 'star' : 'star-outline'}
                            size={14}
                            color="#F59E0B"
                          />
                        ))}
                      </View>
                    </View>

                    {report.mentor_feedback ? (
                      <Text style={styles.feedbackQuote}>
                        &quot;{report.mentor_feedback}&quot;
                      </Text>
                    ) : null}

                    <View style={styles.feedbackFooter}>
                      <Text style={styles.reportDate}>{report.report_date}</Text>
                      {report.reviewed_by_name ? (
                        <Text style={styles.reviewedByText}>
                          Verified by {report.reviewed_by_name}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  header: { paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  title: { fontSize: 20, fontWeight: '800', color: '#111827' },
  subtitle: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  content: { padding: 16, gap: 14 },
  centerContainer: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 8, fontSize: 13, color: '#6B7280' },
  placeholderCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginTop: 12 },
  cardSubtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  metricCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 14,
  },
  companyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  companyName: { fontSize: 17, fontWeight: '800', color: '#111827' },
  companyRole: { fontSize: 12, color: '#6B7280', marginTop: 1 },
  mentorTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  mentorTagText: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  statsGrid: { flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 14 },
  statBox: { flex: 1, backgroundColor: '#F9FAFB', padding: 12, borderRadius: 12, alignItems: 'center' },
  statNumber: { fontSize: 18, fontWeight: '800', color: '#D97706' },
  statLabel: { fontSize: 10, fontWeight: '700', color: '#6B7280', marginTop: 2, textAlign: 'center' },
  section: { gap: 10, marginTop: 6 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  emptyFeedback: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  emptyFeedbackText: { fontSize: 12, color: '#6B7280', textAlign: 'center', lineHeight: 18 },
  feedbackCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
  },
  feedbackCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reportTitleText: { fontSize: 14, fontWeight: '700', color: '#111827', flex: 1, marginRight: 8 },
  starsWrapper: { flexDirection: 'row', gap: 2 },
  feedbackQuote: { fontSize: 12, color: '#4B5563', fontStyle: 'italic', backgroundColor: '#FFFBEB', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#FEF3C7' },
  feedbackFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  reportDate: { fontSize: 11, color: '#9CA3AF', fontWeight: '500' },
  reviewedByText: { fontSize: 11, color: '#D97706', fontWeight: '600' },
});
