"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Briefcase,
  Clock,
  FileText,
  Star,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronRight,
  X,
  Loader2,
  Send,
} from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { api } from "@/lib/api";
import { useAdminAuth } from "@/context/AdminAuthContext";
import type {
  MentorStatsResponse,
  MentorInternItem,
  InternshipReport,
  ReportReviewPayload,
} from "@/types/admin";
import { clsx } from "clsx";

export function CompanyMentorDashboard() {
  const { user } = useAdminAuth();

  const [stats, setStats] = useState<MentorStatsResponse | null>(null);
  const [interns, setInterns] = useState<MentorInternItem[]>([]);
  const [reports, setReports] = useState<InternshipReport[]>([]);
  const [loading, setLoading] = useState(true);

  // Review Drawer state
  const [selectedReport, setSelectedReport] = useState<InternshipReport | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");
  const [rejectionReason, setRejectionReason] = useState("");
  const [mentorFeedback, setMentorFeedback] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [sData, iData, rData] = await Promise.all([
        api.getMentorStats().catch(() => null),
        api.getMentorInterns().catch(() => []),
        api.getMentorReports().catch(() => []),
      ]);
      if (sData) setStats(sData);
      setInterns(iData);
      setReports(rData);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openReviewDrawer = (report: InternshipReport) => {
    setSelectedReport(report);
    setReviewStatus("approved");
    setRejectionReason("");
    setMentorFeedback(report.mentor_feedback || "");
    setRating(report.rating || 5);
    setReviewMessage(null);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setSubmittingReview(true);
    setReviewMessage(null);

    const payload: ReportReviewPayload = {
      status: reviewStatus,
      rejection_reason: reviewStatus === "rejected" ? rejectionReason : undefined,
      mentor_feedback: mentorFeedback.trim() || undefined,
      rating: reviewStatus === "approved" ? rating : undefined,
    };

    try {
      await api.reviewMentorReport(selectedReport.id, payload);
      setReviewMessage(`Report marked as ${reviewStatus} successfully!`);
      await loadData();
      setTimeout(() => {
        setSelectedReport(null);
        setReviewMessage(null);
      }, 1200);
    } catch (err: any) {
      setReviewMessage(err.message || "Failed to submit review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mentor Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-5 rounded-2xl bg-linear-to-r from-amber-500/10 via-orange-500/5 to-transparent border border-amber-200/80 flex items-center justify-between"
      >
        <div>
          <span className="font-mono text-[10px] font-bold text-amber-700 uppercase tracking-widest bg-amber-100/80 px-2 py-0.5 rounded-md border border-amber-200">
            Company Supervisor Portal
          </span>
          <h2 className="text-xl font-bold text-slate-900 mt-1">
            Welcome, {user?.name || "Industry Mentor"}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Manage your company&apos;s assigned interns, verify daily attendance, and review learning diaries.
          </p>
        </div>
      </motion.div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Assigned Interns"
          value={stats?.total_interns ?? interns.length}
          icon={Users}
          color="indigo"
          subtitle="Total active student placements"
        />
        <StatCard
          title="Active On-Site / Remote"
          value={stats?.active_interns ?? interns.length}
          icon={Briefcase}
          color="amber"
          subtitle="Currently undergoing internship"
        />
        <StatCard
          title="Today's Attendance"
          value={stats?.today_attendance_count ?? 0}
          icon={Clock}
          color="emerald"
          subtitle="Biometric & geofenced check-ins"
        />
        <StatCard
          title="Pending Reports to Review"
          value={stats?.pending_reports_to_review ?? reports.filter((r) => r.status === "pending").length}
          icon={FileText}
          color="purple"
          subtitle="Awaiting your feedback & rating"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Assigned Interns Card (2 cols on xl) */}
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Assigned Student Interns</h3>
              <p className="text-[11px] text-slate-500">Students under your direct mentorship</p>
            </div>
            <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              {interns.length} Students
            </span>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
              <p className="text-xs font-mono">Loading assigned interns...</p>
            </div>
          ) : interns.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No interns assigned to your mentorship account yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-mono uppercase text-slate-400 tracking-wider">
                    <th className="pb-2.5">Intern Name</th>
                    <th className="pb-2.5">Company Role</th>
                    <th className="pb-2.5">Type & Hours</th>
                    <th className="pb-2.5">Reports</th>
                    <th className="pb-2.5">Avg Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {interns.map((intern) => (
                    <tr key={intern.internship_id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pr-3">
                        <p className="text-xs font-bold text-slate-900">{intern.student_name}</p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          {intern.student_registration_number} · {intern.student_email}
                        </p>
                      </td>
                      <td className="py-3 px-2">
                        <p className="text-xs font-medium text-slate-800">{intern.role}</p>
                        <p className="text-[10px] text-slate-500">{intern.company_name}</p>
                      </td>
                      <td className="py-3 px-2">
                        <span className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 capitalize">
                          {intern.internship_type}
                        </span>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                          {intern.total_hours_worked} hrs logged
                        </p>
                      </td>
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            {intern.approved_reports_count} done
                          </span>
                          {intern.pending_reports_count > 0 && (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 animate-pulse">
                              {intern.pending_reports_count} pending
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pl-2">
                        {intern.average_rating ? (
                          <div className="flex items-center gap-1 text-amber-500 font-bold text-xs">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{intern.average_rating}</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Work Diaries / Reports Queue (1 col on xl) */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Work Diaries & Reports</h3>
              <p className="text-[11px] text-slate-500">Submitted for review & ratings</p>
            </div>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-[460px] pr-1">
            {reports.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No reports submitted by interns yet.
              </div>
            ) : (
              reports.map((report) => (
                <div
                  key={report.id}
                  className="p-3 rounded-xl border border-slate-200/80 hover:border-amber-300 bg-slate-50/50 hover:bg-white transition-all space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{report.title}</p>
                      <p className="text-[10px] text-slate-500">
                        {report.student_name} · {report.report_date}
                      </p>
                    </div>
                    <span
                      className={clsx(
                        "text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-md border",
                        report.status === "approved"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : report.status === "rejected"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-amber-50 text-amber-700 border-amber-200"
                      )}
                    >
                      {report.status}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                    {report.tasks_completed}
                  </p>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="font-mono text-[9px] text-slate-500">
                      {report.hours_worked} Hours Logged
                    </span>
                    <button
                      type="button"
                      onClick={() => openReviewDrawer(report)}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-200 transition-colors"
                    >
                      {report.status === "pending" ? "Review & Rate" : "View Feedback"}
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Review & Feedback Drawer */}
      <AnimatePresence>
        {selectedReport && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/30 backdrop-blur-xs z-40"
              onClick={() => setSelectedReport(null)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col"
            >
              <div className="p-5 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Intern Report Review</h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedReport.student_name} · {selectedReport.report_date}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedReport(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReviewSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Details Box */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <p className="text-xs font-bold text-slate-900">{selectedReport.title}</p>
                  <div>
                    <span className="font-mono text-[9px] text-slate-400 uppercase tracking-wider">
                      Tasks Completed
                    </span>
                    <p className="text-xs text-slate-700 mt-0.5 leading-relaxed whitespace-pre-wrap">
                      {selectedReport.tasks_completed}
                    </p>
                  </div>
                  {selectedReport.learnings && (
                    <div>
                      <span className="font-mono text-[9px] text-slate-400 uppercase tracking-wider">
                        Learnings & Takeaways
                      </span>
                      <p className="text-xs text-slate-700 mt-0.5 leading-relaxed whitespace-pre-wrap">
                        {selectedReport.learnings}
                      </p>
                    </div>
                  )}
                  <p className="font-mono text-[10px] text-slate-500 pt-1 border-t border-slate-200">
                    Hours Worked: <span className="font-bold">{selectedReport.hours_worked} hrs</span>
                  </p>
                </div>

                {/* Status Toggle */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Review Decision
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewStatus("approved")}
                      className={clsx(
                        "py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all",
                        reviewStatus === "approved"
                          ? "bg-emerald-500 text-white border-emerald-600 shadow-sm"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      )}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve Report
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewStatus("rejected")}
                      className={clsx(
                        "py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all",
                        reviewStatus === "rejected"
                          ? "bg-rose-500 text-white border-rose-600 shadow-sm"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      )}
                    >
                      <XCircle className="w-4 h-4" /> Reject Report
                    </button>
                  </div>
                </div>

                {/* Rating Input (if approved) */}
                {reviewStatus === "approved" && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Performance Rating (1 to 5 Stars)
                    </label>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((starVal) => (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => setRating(starVal)}
                          className="p-1 hover:scale-110 transition-transform"
                        >
                          <Star
                            className={clsx(
                              "w-6 h-6",
                              starVal <= rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            )}
                          />
                        </button>
                      ))}
                      <span className="font-mono text-xs font-bold text-amber-600 ml-2">
                        {rating} / 5 Stars
                      </span>
                    </div>
                  </div>
                )}

                {/* Rejection Reason (if rejected) */}
                {reviewStatus === "rejected" && (
                  <div>
                    <label className="block text-[11px] font-bold text-rose-700 uppercase tracking-wider mb-1">
                      Reason for Rejection *
                    </label>
                    <textarea
                      required
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      rows={2}
                      placeholder="e.g. Inadequate detail on project deliverables..."
                      className="w-full text-xs p-2.5 rounded-xl border border-rose-200 bg-rose-50/30 focus:outline-rose-500 text-slate-900"
                    />
                  </div>
                )}

                {/* Mentor Feedback Notes */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Mentor Feedback & Guidance (Optional)
                  </label>
                  <textarea
                    value={mentorFeedback}
                    onChange={(e) => setMentorFeedback(e.target.value)}
                    rows={3}
                    placeholder="Provide constructive feedback, suggestions, or praise for the intern..."
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:outline-amber-500 text-slate-900"
                  />
                </div>

                {reviewMessage && (
                  <p className="text-xs text-center font-bold text-emerald-600 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                    {reviewMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white shadow-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {submittingReview ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving Review...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Submit Review & Rating
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
