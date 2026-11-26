"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  TrendingUp,
  Target,
  Users,
  Briefcase,
  CheckCircle2,
  Clock,
  RefreshCw,
  Award,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { StatCard } from "@/components/StatCard";
import { ErrorBanner } from "@/components/UiStates";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { clsx } from "clsx";

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color?: string }>;
  label?: string;
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-lg text-xs">
        <p className="font-bold text-slate-900 mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} style={{ color: p.color }} className="font-mono font-semibold">
            {p.name}: {p.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function ProgressPage() {
  const { user } = useAdminAuth();
  const role = user?.role || "department_admin";

  const { data, loading, error, refetch } = useApi(
    () => api.getProgressAnalytics(),
    []
  );

  const totalTracked = data?.total_tracked ?? 0;
  const fullyCompleted = data?.fully_completed ?? 0;
  const completionPercentage = data?.completion_percentage ?? 0;
  const inProgress = data?.in_progress ?? 0;
  const verifiedInterns = data?.verified_interns ?? 0;
  const monthlyProgress = data?.monthly_progress ?? [];
  const completionByDept = data?.completion_by_dept ?? [];
  const radarData = data?.radar_data ?? [];
  const milestones = data?.milestones ?? [];

  return (
    <div className="flex min-h-screen bg-[#f8fafc] bg-ambient-glow">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title="Progress Tracking"
          description={
            role === "department_admin"
              ? "Department — Internship & verification progress"
              : role === "college_admin"
              ? "College Oversight — Real-time student verification & internship metrics"
              : "Overall platform progress metrics"
          }
        />

        <main className="flex-1 p-6 space-y-5 overflow-y-auto">
          {/* Top Actions & Live Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Dynamic Sync
              </span>
              <p className="text-xs text-slate-500">
                Data scoped to your institutional role and verified student roster.
              </p>
            </div>

            <button
              onClick={() => refetch()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all shadow-2xs cursor-pointer"
              title="Refresh live metrics"
            >
              <RefreshCw className={clsx("w-3.5 h-3.5 text-slate-500", loading && "animate-spin")} />
              <span>Refresh Metrics</span>
            </button>
          </div>

          {error && <ErrorBanner message={error} onRetry={refetch} />}

          {/* Stats KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                title: "Total Tracked",
                value: loading && !data ? "—" : totalTracked,
                icon: Users,
                color: "cyan" as const,
                subtitle: "Active roster students",
              },
              {
                title: "Fully Completed",
                value: loading && !data ? "—" : fullyCompleted,
                icon: CheckCircle2,
                color: "emerald" as const,
                subtitle: `${completionPercentage}% completion rate`,
              },
              {
                title: "In Progress",
                value: loading && !data ? "—" : inProgress,
                icon: Clock,
                color: "amber" as const,
                subtitle: "Awaiting review / ongoing",
              },
              {
                title: "Verified Interns",
                value: loading && !data ? "—" : verifiedInterns,
                icon: Briefcase,
                color: "indigo" as const,
                subtitle: "Confirmed placements",
              },
            ].map((stat, i) => (
              <motion.div
                key={stat.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <StatCard {...stat} animate={false} />
              </motion.div>
            ))}
          </div>

          {/* Charts Row 1: Line Trend & Radar */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Monthly Verification Progress */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Monthly Verification Progress</h3>
                  <p className="font-mono text-[11px] text-slate-400">Verified / Pending / Rejected trends</p>
                </div>
                <span className="font-mono text-[10px] text-slate-500 font-semibold bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                  Last 6 Months
                </span>
              </div>

              {loading && !data ? (
                <div className="h-[200px] flex items-center justify-center text-slate-400 text-xs font-mono">
                  Loading verification trend...
                </div>
              ) : monthlyProgress.length === 0 ? (
                <div className="h-[200px] flex items-center justify-center text-slate-400 text-xs font-mono">
                  No verification trend data recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={monthlyProgress}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, fontFamily: "monospace" }} />
                    <Line type="monotone" dataKey="verified" name="Verified" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: "#10b981" }} />
                    <Line type="monotone" dataKey="pending" name="Pending" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3, fill: "#f59e0b" }} />
                    <Line type="monotone" dataKey="rejected" name="Rejected" stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: "#ef4444" }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </motion.div>

            {/* Performance Radar */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs"
            >
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900">Performance Radar</h3>
                <p className="font-mono text-[11px] text-slate-400">Multi-dimensional institutional score</p>
              </div>

              {loading && !data ? (
                <div className="h-[200px] flex items-center justify-center text-slate-400 text-xs font-mono">
                  Computing radar dimensions...
                </div>
              ) : radarData.length === 0 ? (
                <div className="h-[200px] flex items-center justify-center text-slate-400 text-xs font-mono">
                  No radar scores available.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 9, fontFamily: "monospace", fill: "#64748b" }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 8 }} />
                    <Radar name="Score" dataKey="A" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.15} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </motion.div>
          </div>

          {/* Charts Row 2: Completion by Dept & Milestone Funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Completion Rate by Department */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Completion Rate by Department</h3>
                  <p className="font-mono text-[11px] text-slate-400">Actual completion vs 85% Target</p>
                </div>
                <span className="font-mono text-[10px] text-slate-500 font-semibold bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                  {completionByDept.length} Departments
                </span>
              </div>

              {loading && !data ? (
                <div className="h-[180px] flex items-center justify-center text-slate-400 text-xs font-mono">
                  Loading department breakdown...
                </div>
              ) : completionByDept.length === 0 ? (
                <div className="h-[180px] flex items-center justify-center text-slate-400 text-xs font-mono">
                  No departments configured yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={completionByDept} barSize={24} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="dept" tick={{ fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 10, fontFamily: "monospace" }} />
                    <Bar dataKey="rate" name="Actual Rate" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="target" name="Target" fill="#c7d2fe" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </motion.div>

            {/* Milestone Funnel */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Milestone Funnel</h3>
                  <p className="font-mono text-[11px] text-slate-400">Student progress pipeline</p>
                </div>
                <span className="font-mono text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-lg border border-sky-200">
                  {completionPercentage}% Overall
                </span>
              </div>

              {loading && !data ? (
                <div className="space-y-4 py-4">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="h-6 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {milestones.map((m, idx) => {
                    const pct = m.total > 0 ? Math.round((m.completed / m.total) * 100) : 0;
                    return (
                      <div key={m.name}>
                        <div className="flex items-center justify-between text-[12px] mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className={clsx("w-2.5 h-2.5 rounded-full", m.color)} />
                            <span className="font-semibold text-slate-800">{m.name}</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono">
                            <span className="text-slate-500 text-[11px]">
                              {m.completed}/{m.total}
                            </span>
                            <span className="font-bold text-slate-900">{pct}%</span>
                          </div>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, pct)}%` }}
                            transition={{ delay: 0.2 + idx * 0.08, duration: 0.6, ease: "easeOut" }}
                            className={clsx("h-full rounded-full", m.color)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
