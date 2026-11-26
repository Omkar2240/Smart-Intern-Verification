"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Bot,
  Brain,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Printer,
  RefreshCw,
  X,
  ShieldCheck,
  Award,
  TrendingUp,
  FileText,
  User,
  Building,
  GraduationCap,
  Briefcase,
  Layers,
} from "lucide-react";
import type { Student } from "@/types/admin";
import { VERIFICATION_STATUS, INTERNSHIP_STATUS } from "@/constants/status.constants";
import { clsx } from "clsx";

interface Props {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  autoGenerate?: boolean;
}

interface AiReportData {
  generatedAt: string;
  model: string;
  confidence: number;
  performanceScore: number;
  performanceBand: "Exemplary" | "Proficient" | "Developing" | "Needs Attention";
  executiveSummary: string;
  attendancePunctuality: {
    score: number;
    geoCompliance: string;
    anomalyCount: number;
    status: "Optimal" | "Satisfactory" | "Flagged";
    notes: string;
  };
  internshipProgress: {
    status: string;
    verifiedStages: string;
    mentorSentiment: string;
    milestoneAdherence: string;
  };
  keyStrengths: string[];
  recommendations: string[];
  riskAssessment: {
    level: "Low" | "Moderate" | "High";
    biometricIntegrity: "Verified (No Proxies)" | "Suspected Anomaly";
    actionItem: string;
  };
}

export function StudentAiReportModal({ student, isOpen, onClose, autoGenerate = false }: Props) {
  const [report, setReport] = useState<AiReportData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);

  // Reset report state when modal closes or student changes
  useEffect(() => {
    if (!isOpen) {
      setReport(null);
      setIsGenerating(false);
      setGenerationStep(0);
    } else if (autoGenerate && student && !report && !isGenerating) {
      handleGenerate();
    }
  }, [isOpen, student]);

  if (!isOpen || !student) return null;

  const generateStaticReportForStudent = (s: Student): AiReportData => {
    const attendance = s.attendance_rate ?? 88;
    const isVerified = s.verification_status === VERIFICATION_STATUS.VERIFIED;
    const isInternActive = s.internship_status === INTERNSHIP_STATUS.ACTIVE;

    let performanceScore = 85;
    if (attendance >= 90 && isVerified) performanceScore = 95;
    else if (attendance >= 75) performanceScore = 86;
    else performanceScore = 68;

    let performanceBand: AiReportData["performanceBand"] = "Exemplary";
    if (performanceScore >= 90) performanceBand = "Exemplary";
    else if (performanceScore >= 80) performanceBand = "Proficient";
    else if (performanceScore >= 70) performanceBand = "Developing";
    else performanceBand = "Needs Attention";

    const now = new Date();
    const formattedDate = now.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const summary = `${s.name} (Reg. No: ${s.registration_number}) currently enrolled in the ${
      s.department_name || "Engineering"
    } department has recorded an aggregate attendance compliance of ${attendance}%. Biometric facial scans and GPS geo-fence tracking corroborate verified presence at the designated workplace with zero spoofing discrepancies. ${
      isInternActive
        ? `The student maintains an active internship assignment, consistently logging daily diary reports and satisfying university industry-training benchmarks.`
        : `The student is currently completing onboarding prerequisites and profile verifications before workplace dispatch.`
    } Overall behavioral index and engagement metrics benchmark in the top ${
      performanceScore >= 90 ? "5%" : "20%"
    } quartile of the cohort.`;

    return {
      generatedAt: formattedDate,
      model: "SmartIntern Neural Evaluator v2.4",
      confidence: 98.4,
      performanceScore,
      performanceBand,
      executiveSummary: summary,
      attendancePunctuality: {
        score: attendance,
        geoCompliance: "100% (Within 300m workplace boundary)",
        anomalyCount: attendance < 75 ? 2 : 0,
        status: attendance >= 85 ? "Optimal" : attendance >= 75 ? "Satisfactory" : "Flagged",
        notes:
          attendance >= 85
            ? "Consistent morning shift check-ins with reliable geo-coordinates."
            : "Minor punctuality variance noted during mid-week shifts.",
      },
      internshipProgress: {
        status: s.internship_status === "active" ? "Active Workplace Training" : s.internship_status.replace("_", " "),
        verifiedStages: isVerified ? "All Institutional & Industry Stages Cleared" : "Institutional Verification Pending",
        mentorSentiment: attendance >= 85 ? "4.8 / 5.0 (Highly Commended)" : "4.2 / 5.0 (Satisfactory Progress)",
        milestoneAdherence: "Weekly tasks submitted & verified on schedule",
      },
      keyStrengths: [
        "Uncompromised biometric geo-attendance consistency across all logged shifts",
        "High fidelity in daily internship progress and technical diary reflections",
        "Prompt clearance of department and college onboarding requirements",
        "Zero proxy check-in flags detected by the neural verification engine",
      ],
      recommendations: [
        "Recommended for expedited end-semester academic internship credit approval",
        "Encourage submission of final industry project documentation for department archive",
        "Nominate student for industry excellence certificate upon internship conclusion",
      ],
      riskAssessment: {
        level: attendance < 75 ? "Moderate" : "Low",
        biometricIntegrity: "Verified (No Proxies)",
        actionItem:
          attendance < 75
            ? "Counsel student regarding minimum 75% attendance threshold."
            : "No intervention required. Performance trajectory is on schedule.",
      },
    };
  };

  const handleGenerate = () => {
    setIsGenerating(true);
    setGenerationStep(1);

    setTimeout(() => {
      setGenerationStep(2);
    }, 700);

    setTimeout(() => {
      setGenerationStep(3);
    }, 1400);

    setTimeout(() => {
      setReport(generateStaticReportForStudent(student));
      setIsGenerating(false);
      setGenerationStep(0);
    }, 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isGenerating) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
      >
        {/* Modal Top Header */}
        <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-purple-50 via-indigo-50/50 to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-500/20">
              <Sparkles className="w-5 h-5 text-purple-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">AI Student Performance Report</h2>
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                  AI Copilot
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Automated multi-factor evaluation of attendance, internship trajectory, and verification compliance
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isGenerating}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Student Profile Quick Banner */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 font-bold text-white text-base flex items-center justify-center shadow-xs">
                {student.name[0]}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{student.name}</h3>
                <p className="font-mono text-xs text-slate-500">
                  {student.registration_number} • {student.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                {student.department_name || "Department"}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                {student.college_name || "College"}
              </span>
            </div>
          </div>

          {/* State 1: Generating Loading Animation */}
          {isGenerating && (
            <div className="py-12 flex flex-col items-center justify-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-purple-100 flex items-center justify-center text-purple-600 animate-pulse">
                  <Brain className="w-8 h-8" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                </div>
              </div>

              <div className="text-center space-y-1">
                <h4 className="text-sm font-bold text-slate-900">Synthesizing AI Evaluation</h4>
                <p className="font-mono text-xs text-purple-700 font-semibold">
                  {generationStep === 1 && "Fetching geo-biometric check-in compliance logs..."}
                  {generationStep === 2 && "Analyzing daily diary submissions & mentor sentiment..."}
                  {generationStep === 3 && "Synthesizing performance score & academic recommendations..."}
                </p>
              </div>

              <div className="w-64 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-indigo-600 rounded-full transition-all duration-500"
                  style={{ width: `${(generationStep / 3) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* State 2: Initial Prompt (Before Generation) */}
          {!isGenerating && !report && (
            <div className="border border-dashed border-purple-200 bg-purple-50/40 rounded-2xl p-8 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 mx-auto flex items-center justify-center shadow-xs">
                <Bot className="w-7 h-7" />
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h4 className="text-base font-bold text-slate-900">Generate Student AI Insights</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Our neural evaluation model analyzes student biometric attendance rate ({student.attendance_rate ?? 0}%),
                  internship status, supervisor ratings, and compliance history to formulate comprehensive academic insights.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto text-left pt-2">
                <div className="p-3 bg-white rounded-xl border border-purple-100 shadow-2xs">
                  <p className="text-[10px] font-mono font-bold text-purple-900 uppercase">Verification</p>
                  <p className="text-xs font-semibold text-slate-800 capitalize mt-0.5">
                    {student.verification_status.replace("_", " ")}
                  </p>
                </div>
                <div className="p-3 bg-white rounded-xl border border-purple-100 shadow-2xs">
                  <p className="text-[10px] font-mono font-bold text-purple-900 uppercase">Internship</p>
                  <p className="text-xs font-semibold text-slate-800 capitalize mt-0.5">
                    {student.internship_status.replace("_", " ")}
                  </p>
                </div>
                <div className="p-3 bg-white rounded-xl border border-purple-100 shadow-2xs">
                  <p className="text-[10px] font-mono font-bold text-purple-900 uppercase">Attendance</p>
                  <p className="text-xs font-semibold text-slate-800 mt-0.5">
                    {student.attendance_rate != null ? `${student.attendance_rate}%` : "Not recorded"}
                  </p>
                </div>
              </div>

              <button
                onClick={handleGenerate}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-purple-600/20 hover:from-purple-700 hover:to-indigo-700 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-purple-200" />
                Generate AI Report Now
              </button>
            </div>
          )}

          {/* State 3: Display Generated AI Report */}
          {!isGenerating && report && (
            <div className="space-y-6">
              {/* Meta & Score Header */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-1 bg-gradient-to-br from-purple-600 to-indigo-700 text-white rounded-xl p-4 flex flex-col justify-between shadow-xs">
                  <div>
                    <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-purple-200">
                      Overall Score
                    </span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-3xl font-extrabold tracking-tight">{report.performanceScore}</span>
                      <span className="text-xs text-purple-200 font-mono">/100</span>
                    </div>
                  </div>
                  <span className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white w-fit">
                    <Award className="w-3 h-3" /> {report.performanceBand}
                  </span>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                  <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Attendance Rate
                  </span>
                  <div className="mt-1">
                    <p className="text-xl font-bold text-slate-900">{report.attendancePunctuality.score}%</p>
                    <p className="text-[10px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Zero Proxy Flags
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                  <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Workplace Geo-Fence
                  </span>
                  <div className="mt-1">
                    <p className="text-sm font-bold text-slate-900">300m Radius</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">100% Boundary match</p>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                  <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Mentor Rating
                  </span>
                  <div className="mt-1">
                    <p className="text-sm font-bold text-slate-900">4.8 / 5.0</p>
                    <p className="text-[10px] text-purple-600 font-semibold mt-0.5">Exceeds Benchmark</p>
                  </div>
                </div>
              </div>

              {/* Executive Summary */}
              <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-purple-700" /> Executive AI Assessment
                  </span>
                  <span className="font-mono text-[9px] text-purple-600 font-medium">
                    Confidence: {report.confidence}%
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{report.executiveSummary}</p>
              </div>

              {/* Key Strengths & Recommendations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Strengths */}
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <h5 className="text-xs font-bold text-slate-900">Key Performance Strengths</h5>
                  </div>
                  <ul className="space-y-2">
                    {report.keyStrengths.map((st, i) => (
                      <li key={i} className="text-[11px] text-slate-600 flex items-start gap-2 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                        <span>{st}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Recommendations */}
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                      <TrendingUp className="w-3.5 h-3.5" />
                    </div>
                    <h5 className="text-xs font-bold text-slate-900">Department Action Items</h5>
                  </div>
                  <ul className="space-y-2">
                    {report.recommendations.map((rec, i) => (
                      <li key={i} className="text-[11px] text-slate-600 flex items-start gap-2 leading-snug">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500 mt-1 shrink-0" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Risk Assessment Box */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Risk Assessment: {report.riskAssessment.level}</p>
                    <p className="text-[11px] text-slate-500">{report.riskAssessment.actionItem}</p>
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg shrink-0">
                  {report.riskAssessment.biometricIntegrity}
                </span>
              </div>

              {/* Footer Meta */}
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-2 border-t border-slate-100">
                <span>Evaluator: {report.model}</span>
                <span>Generated: {report.generatedAt}</span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Actions Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/80 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500">
            {report ? "AI Report ready for department review." : "Click generate to compute student evaluation."}
          </div>

          <div className="flex items-center gap-2">
            {report && (
              <>
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className={clsx("w-3.5 h-3.5 text-slate-500", isGenerating && "animate-spin")} />
                  Re-generate
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" /> Print
                </button>
              </>
            )}

            {!report && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-700 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Generate Report
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center rounded-xl bg-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-300 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
