import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { api, Internship, InternshipReport, ReportCreatePayload } from '@/services/api';

export default function DiaryScreen() {
  const [activeInternship, setActiveInternship] = useState<Internship | null>(null);
  const [reports, setReports] = useState<InternshipReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [title, setTitle] = useState('');
  const [tasksCompleted, setTasksCompleted] = useState('');
  const [learnings, setLearnings] = useState('');
  const [hoursWorked, setHoursWorked] = useState('8');
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);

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

  const handleSubmit = async () => {
    if (!activeInternship) {
      Alert.alert('No Active Internship', 'Please register and activate an internship first.');
      return;
    }
    if (!title.trim() || !tasksCompleted.trim()) {
      Alert.alert('Missing Fields', 'Please enter a title and description of tasks completed.');
      return;
    }

    const hours = parseFloat(hoursWorked);
    if (isNaN(hours) || hours <= 0 || hours > 24) {
      Alert.alert('Invalid Hours', 'Please enter valid hours worked (between 1 and 24).');
      return;
    }

    setSubmitting(true);
    const payload: ReportCreatePayload = {
      report_date: reportDate,
      title: title.trim(),
      tasks_completed: tasksCompleted.trim(),
      learnings: learnings.trim() || undefined,
      hours_worked: hours,
    };

    try {
      await api.submitDailyReport(activeInternship.id, payload);
      Alert.alert('Success', 'Daily work report submitted for company mentor review!');
      setTitle('');
      setTasksCompleted('');
      setLearnings('');
      setHoursWorked('8');
      setModalVisible(false);
      await loadData();
    } catch (err: any) {
      Alert.alert('Submission Error', err.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Daily Work Diary</Text>
          <Text style={styles.headerSubtitle}>
            {activeInternship
              ? `${activeInternship.company_name} · ${activeInternship.role}`
              : 'Log daily tasks for company mentor review'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New Log</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="small" color="#D97706" />
            <Text style={styles.loadingText}>Loading diary logs...</Text>
          </View>
        ) : !activeInternship ? (
          <View style={styles.card}>
            <Ionicons name="briefcase-outline" size={42} color="#D97706" />
            <Text style={styles.cardTitle}>No Active Internship Found</Text>
            <Text style={styles.cardSubtitle}>
              Register your internship details under the Internship tab first to start logging daily reports.
            </Text>
          </View>
        ) : reports.length === 0 ? (
          <View style={styles.card}>
            <Ionicons name="document-text-outline" size={42} color="#D97706" />
            <Text style={styles.cardTitle}>No Work Entries Logged Yet</Text>
            <Text style={styles.cardSubtitle}>
              Tap the &quot;New Log&quot; button above to submit your first daily work report to your company mentor.
            </Text>
          </View>
        ) : (
          reports.map((report) => (
            <View key={report.id} style={styles.reportCard}>
              <View style={styles.reportHeader}>
                <View style={styles.dateBadge}>
                  <Feather name="calendar" size={12} color="#6B7280" />
                  <Text style={styles.dateText}>{report.report_date}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    report.status === 'approved'
                      ? styles.statusApproved
                      : report.status === 'rejected'
                      ? styles.statusRejected
                      : styles.statusPending,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      report.status === 'approved'
                        ? styles.statusTextApproved
                        : report.status === 'rejected'
                        ? styles.statusTextRejected
                        : styles.statusTextPending,
                    ]}
                  >
                    {report.status.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={styles.reportTitle}>{report.title}</Text>

              <View style={styles.sectionBox}>
                <Text style={styles.sectionLabel}>TASKS COMPLETED</Text>
                <Text style={styles.sectionBody}>{report.tasks_completed}</Text>
              </View>

              {report.learnings ? (
                <View style={styles.sectionBox}>
                  <Text style={styles.sectionLabel}>LEARNINGS & TAKEAWAYS</Text>
                  <Text style={styles.sectionBody}>{report.learnings}</Text>
                </View>
              ) : null}

              {/* Mentor Feedback & Rating Box */}
              {report.status === 'approved' && report.rating ? (
                <View style={styles.feedbackBox}>
                  <View style={styles.ratingRow}>
                    <Text style={styles.feedbackTitle}>Company Mentor Evaluation:</Text>
                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Ionicons
                          key={s}
                          name={s <= (report.rating || 0) ? 'star' : 'star-outline'}
                          size={14}
                          color="#F59E0B"
                        />
                      ))}
                      <Text style={styles.ratingValue}>{report.rating}/5</Text>
                    </View>
                  </View>
                  {report.mentor_feedback ? (
                    <Text style={styles.feedbackBody}>&quot;{report.mentor_feedback}&quot;</Text>
                  ) : null}
                  {report.reviewed_by_name ? (
                    <Text style={styles.reviewedBy}>Reviewed by {report.reviewed_by_name}</Text>
                  ) : null}
                </View>
              ) : report.status === 'rejected' && report.rejection_reason ? (
                <View style={styles.rejectionBox}>
                  <Text style={styles.rejectionTitle}>Mentor Rejection Reason:</Text>
                  <Text style={styles.rejectionBody}>{report.rejection_reason}</Text>
                </View>
              ) : null}

              <View style={styles.reportFooter}>
                <View style={styles.footerItem}>
                  <Feather name="clock" size={12} color="#9CA3AF" />
                  <Text style={styles.footerText}>{report.hours_worked} Hours Logged</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* New Report Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Submit Daily Work Log</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} hitSlop={10}>
                <Ionicons name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalForm} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={reportDate}
                onChangeText={setReportDate}
                placeholder="2026-11-26"
              />

              <Text style={styles.inputLabel}>Work Title / Module *</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Backend API Auth Integration"
              />

              <Text style={styles.inputLabel}>Hours Worked</Text>
              <TextInput
                style={styles.input}
                value={hoursWorked}
                onChangeText={setHoursWorked}
                keyboardType="numeric"
                placeholder="8"
              />

              <Text style={styles.inputLabel}>Tasks Completed *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={tasksCompleted}
                onChangeText={setTasksCompleted}
                multiline
                numberOfLines={4}
                placeholder="Describe what you built, fixed, or designed today..."
              />

              <Text style={styles.inputLabel}>Key Learnings (Optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={learnings}
                onChangeText={setLearnings}
                multiline
                numberOfLines={3}
                placeholder="New frameworks, tools, or concepts learned..."
              />

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmit}
                disabled={submitting}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Submit to Company Mentor</Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flex: 1, marginRight: 10 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#111827' },
  headerSubtitle: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  addBtn: {
    backgroundColor: '#D97706',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  content: { padding: 16, gap: 14 },
  centerContainer: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  loadingText: { marginTop: 8, fontSize: 13, color: '#6B7280' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginTop: 12 },
  cardSubtitle: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginTop: 6, lineHeight: 18 },
  reportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  reportHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dateText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  statusPending: { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' },
  statusApproved: { backgroundColor: '#D1FAE5', borderColor: '#A7F3D0' },
  statusRejected: { backgroundColor: '#FEE2E2', borderColor: '#FECACA' },
  statusText: { fontSize: 10, fontWeight: '800' },
  statusTextPending: { color: '#B45309' },
  statusTextApproved: { color: '#047857' },
  statusTextRejected: { color: '#B91C1C' },
  reportTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  sectionBox: { backgroundColor: '#F9FAFB', padding: 10, borderRadius: 10, gap: 3 },
  sectionLabel: { fontSize: 9, fontWeight: '800', color: '#9CA3AF', letterSpacing: 0.5 },
  sectionBody: { fontSize: 13, color: '#374151', lineHeight: 18 },
  feedbackBox: {
    backgroundColor: '#FFFBEB',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 4,
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  feedbackTitle: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingValue: { fontSize: 12, fontWeight: '800', color: '#B45309', marginLeft: 4 },
  feedbackBody: { fontSize: 12, color: '#78350F', fontStyle: 'italic', marginTop: 2 },
  reviewedBy: { fontSize: 10, color: '#B45309', marginTop: 2 },
  rejectionBox: {
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 3,
  },
  rejectionTitle: { fontSize: 11, fontWeight: '700', color: '#991B1B' },
  rejectionBody: { fontSize: 12, color: '#B91C1C' },
  reportFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 8 },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  footerText: { fontSize: 11, color: '#9CA3AF', fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#111827' },
  modalForm: { gap: 12 },
  inputLabel: { fontSize: 11, fontWeight: '700', color: '#374151', marginBottom: 4, marginTop: 8 },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  submitBtn: {
    backgroundColor: '#D97706',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 20,
    marginBottom: 30,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
