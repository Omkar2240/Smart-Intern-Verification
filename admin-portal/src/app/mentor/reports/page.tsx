"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Search,
  CheckCircle2,
  XCircle,
  Star,
  ChevronRight,
  X,
  Loader2,
  Send,
  Calendar,
  User,
  Clock,
  Filter,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { api } from "@/lib/api";
import { useAdminAuth } from "@/context/AdminAuthContext";
import type { InternshipReport, ReportReviewPayload } from "@/types/admin";
import { clsx } from "clsx";

export default function MentorReportsPage() {
  const { user } = useAdminAuth();

  const [reports, setReports] = useState<InternshipReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  // Review Drawer state
  const [selectedReport, setSelectedReport] = useState<InternshipReport | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");
  const [rejectionReason, setRejectionReason] = useState("");
  const [mentorFeedback, setMentorFeedback] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const data = await api.getMentorReports({
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      setReports(data);
    } catch (e) {
      console.warn("Failed to load reports:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter]);

  const openReviewDrawer = (report: InternshipReport) => {
    setSelectedReport(report);
    setReviewStatus(report.status === "rejected" ? "rejected" : "approved");
    setRejectionReason(report.rejection_reason || "");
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
      setReviewMessage(`Report updated to ${reviewStatus}!`);
      await fetchReports();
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

  const filteredReports = reports.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (r.student_name && r.student_name.toLowerCase().includes(q)) ||
      r.title.toLowerCase().includes(q) ||
      r.tasks_completed.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex min-h-screen bg-[#f8fafc] bg-ambient-glow">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title="Daily Reports & Progress Review"
          description="Evaluate student tasks, provide constructive feedback, and submit performance ratings."
        />

        <main className="flex-1 p-6 overflow-y-auto space-y-5">
          {/* Filters Bar */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by student name, title, or task..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-amber-500 bg-slate-50/50"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {["all", "pending", "approved", "rejected"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={clsx(
                      "px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all",
                      statusFilter === s
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <span className="font-mono text-xs text-slate-500">
              Showing <span className="font-bold text-slate-900">{filteredReports.length}</span> reports
            </span>
          </div>

          {/* Reports Grid */}
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
              <p className="text-xs font-mono">Loading intern progress reports...</p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 shadow-xs">
              <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Reports Found</h3>
              <p className="text-xs text-slate-500 mt-1">
                No daily diary reports match your active filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredReports.map((report) => (
                <div
                  key={report.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:border-amber-300 hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" /> {report.report_date}
                      </span>
                      <span
                        className={clsx(
                          "text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border",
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

                    <div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug">{report.title}</h4>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <User className="w-3 h-3" /> {report.student_name} ({report.student_registration_number || "Student"})
                      </p>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[9px] font-mono uppercase font-bold text-slate-400">
                        Work Log / Tasks
                      </span>
                      <p className="text-xs text-slate-700 line-clamp-3 leading-relaxed mt-0.5 whitespace-pre-wrap">
                        {report.tasks_completed}
                      </p>
                    </div>

                    {report.rating && (
                      <div className="flex items-center gap-1 text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={clsx(
                              "w-3.5 h-3.5",
                              s <= report.rating!
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-200"
                            )}
                          />
                        ))}
                        <span className="text-xs font-bold text-amber-700 ml-1">
                          {report.rating}/5
                        </span>
                      </div>
                    )}

                    {report.mentor_feedback && (
                      <p className="text-[11px] text-slate-600 italic bg-amber-50/50 p-2 rounded-lg border border-amber-100">
                        &quot;{report.mentor_feedback}&quot;
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" /> {report.hours_worked} hrs
                    </span>
                    <button
                      type="button"
                      onClick={() => openReviewDrawer(report)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-1 rounded-xl border border-amber-200 transition-colors"
                    >
                      {report.status === "pending" ? "Review & Rate" : "Edit Review"}
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Review Drawer */}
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

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Mentor Feedback & Guidance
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
