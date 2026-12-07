import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Flame,
  Loader2,
  MoreVertical,
  Plus,
  Sparkles,
  Zap,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import PriorityBadge from "../components/PriorityBadge";
import StatusBadge from "../components/StatusBadge";
import TaskModal from "../components/TaskModal";
import { dashboardService } from "../services/dashboardService";
import { taskService } from "../services/taskService";
import { extractApiError, formatDateTime } from "../utils/dateUtils";

function useCountUp(target, duration = 650) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const end = Number(target) || 0;
    if (end === 0) {
      setDisplay(0);
      return;
    }
    let frame = 0;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // Cubic ease-out for crisp deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(end * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return display;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [barsReady, setBarsReady] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [hoveredDotDay, setHoveredDotDay] = useState(null);
  const [completingId, setCompletingId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setBarsReady(false);
    setError("");
    try {
      const [summaryData, tasksData] = await Promise.all([
        dashboardService.getSummary(),
        taskService.listTasks({ limit: 100 }),
      ]);
      setSummary(summaryData);
      setAllTasks(tasksData.items || []);
      requestAnimationFrame(() => {
        setTimeout(() => setBarsReady(true), 80);
      });
    } catch (err) {
      setError(extractApiError(err, "Failed to load dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickCreate = async (payload) => {
    await taskService.createTask(payload);
    await loadData();
  };

  const handleQuickComplete = async (taskId) => {
    setCompletingId(taskId);
    try {
      await taskService.completeTask(taskId);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, "Could not mark item complete."));
    } finally {
      setCompletingId(null);
    }
  };

  const analytics = useMemo(() => {
    const total = summary?.total_tasks || 0;
    const completed = summary?.completed_tasks || 0;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const prioCounts = { high: 0, medium: 0, low: 0 };
    allTasks.forEach((t) => {
      if (prioCounts[t.priority] !== undefined) prioCounts[t.priority] += 1;
    });

    const pct = (count) => (total > 0 ? Math.round((count / total) * 100) : 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      const dateKey = d.toISOString().slice(0, 10);

      let dueCount = 0;
      let doneCount = 0;
      allTasks.forEach((t) => {
        if (t.due_date && t.due_date.slice(0, 10) === dateKey) {
          dueCount += 1;
        }
        if (t.completed_at && t.completed_at.slice(0, 10) === dateKey) {
          doneCount += 1;
        }
      });
      return { label, dateKey, dueCount, doneCount, isToday: i === 0 };
    });

    const maxBar = Math.max(
      1,
      ...days.map((d) => Math.max(d.dueCount, d.doneCount))
    );

    return {
      completionRate,
      highPct: pct(prioCounts.high),
      mediumPct: pct(prioCounts.medium),
      lowPct: pct(prioCounts.low),
      days,
      maxBar,
    };
  }, [summary, allTasks]);

  const totalCountAnim = useCountUp(summary?.total_tasks || 0);
  const completionAnim = useCountUp(analytics.completionRate);
  const completedAnim = useCountUp(summary?.completed_tasks || 0);
  const inProgressAnim = useCountUp(summary?.in_progress_tasks || 0);
  const pendingAnim = useCountUp(summary?.pending_tasks || 0);
  const overdueAnim = useCountUp(summary?.overdue_tasks || 0);
  const highPriorityAnim = useCountUp(summary?.high_priority_tasks || 0);
  const activeQueueAnim = useCountUp(
    (summary?.pending_tasks || 0) + (summary?.in_progress_tasks || 0)
  );
  const upcomingCountAnim = useCountUp(
    summary?.upcoming_deadlines?.length || 0
  );

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-zinc-500 gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
        <span>Loading your focus overview...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 animate-fade-up">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900">
            Focus Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Take control of your priorities and momentum today.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-mono-ui text-xs font-medium text-zinc-500">
            {todayFormatted}
          </span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-zinc-900 text-xs font-semibold shadow-sm hover:bg-zinc-50 hover:-translate-y-0.5 hover:shadow transition-all duration-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Item</span>
          </button>
          <Link
            to="/assistant"
            className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] text-white text-xs font-semibold shadow-sm hover:bg-zinc-800 hover:-translate-y-0.5 hover:shadow transition-all duration-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D7F46E] group-hover:rotate-12 transition-transform duration-200" />
            <span>Ask Sorted</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadData}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {summary && (
        <>
          {/* Signature Reference Bento Grid (exact positions preserved) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tall Left White Card: Workload Mix */}
            <div
              className="lg:col-span-4 bg-white rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-card-reveal"
              style={{ animationDelay: "60ms" }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 group">
                    <span className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-700 group-hover:bg-[#D7F46E] transition-colors duration-200">
                      <Zap className="h-4 w-4 group-hover:scale-110 transition-transform duration-200" />
                    </span>
                    <span className="text-sm font-semibold text-zinc-800">
                      Workload Mix
                    </span>
                  </div>
                  <Link
                    to="/tasks"
                    className="p-1.5 rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors"
                    title="Open Workspace"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Link>
                </div>

                <div className="mt-4 flex items-baseline gap-2.5">
                  <span className="text-4xl font-bold tracking-tight text-zinc-900">
                    {totalCountAnim}
                  </span>
                  <span className="text-xs font-medium text-zinc-500">
                    total items
                  </span>
                  <span className="ml-auto px-2.5 py-0.5 rounded-full bg-[#D7F46E] text-zinc-900 text-[11px] font-bold">
                    {completionAnim}% done
                  </span>
                </div>

                {/* Proportional Overlapping Circles with spring entrance + cursor pop */}
                <div className="relative h-56 my-4 flex items-center justify-center">
                  <div className="relative w-60 h-52">
                    <button
                      type="button"
                      onClick={() => navigate("/tasks?status=completed")}
                      title="View completed items"
                      style={{ animationDelay: "140ms" }}
                      className="animate-pop-spring absolute left-1 top-2 h-32 w-32 rounded-full bg-[#C6BDF2] flex flex-col items-center justify-center text-zinc-900 shadow-sm hover:scale-110 hover:z-20 hover:shadow-lg transition-all duration-300 cursor-pointer"
                    >
                      <span className="text-2xl font-bold">
                        {completedAnim}
                      </span>
                      <span className="text-[11px] font-medium text-zinc-700">
                        Completed
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/tasks?status=in_progress")}
                      title="View in-progress items"
                      style={{ animationDelay: "220ms" }}
                      className="animate-pop-spring absolute right-2 top-6 h-28 w-28 rounded-full bg-[#18181B] flex flex-col items-center justify-center text-white shadow-md hover:scale-110 hover:z-20 hover:shadow-xl transition-all duration-300 cursor-pointer"
                    >
                      <span className="text-xl font-bold">
                        {inProgressAnim}
                      </span>
                      <span className="text-[11px] text-zinc-300">
                        In Progress
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/tasks?status=pending")}
                      title="View pending items"
                      style={{ animationDelay: "300ms" }}
                      className="animate-pop-spring absolute left-16 bottom-1 h-24 w-24 rounded-full bg-[#D7F46E] flex flex-col items-center justify-center text-zinc-900 shadow-sm ring-4 ring-white hover:scale-110 hover:z-20 hover:shadow-lg transition-all duration-300 cursor-pointer"
                    >
                      <span className="text-xl font-bold">
                        {pendingAnim}
                      </span>
                      <span className="text-[11px] font-medium text-zinc-800">
                        Pending
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Priority Distribution Progress Bars (animated fill on reload) */}
              <div className="space-y-4 pt-2">
                {[
                  {
                    key: "high",
                    label: "High Priority",
                    pct: analytics.highPct,
                    barColor: "bg-[#C6BDF2]",
                    dotColor: "bg-[#C6BDF2]",
                    delay: "120ms",
                  },
                  {
                    key: "medium",
                    label: "Medium Priority",
                    pct: analytics.mediumPct,
                    barColor: "bg-[#18181B]",
                    dotColor: "bg-[#18181B]",
                    delay: "200ms",
                  },
                  {
                    key: "low",
                    label: "Low Priority",
                    pct: analytics.lowPct,
                    barColor: "bg-[#D7F46E]",
                    dotColor: "bg-[#D7F46E]",
                    delay: "280ms",
                  },
                ].map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => navigate(`/tasks?priority=${row.key}`)}
                    className="w-full text-left group cursor-pointer"
                    title={`Filter Workspace by ${row.label}`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-lg font-bold text-zinc-900 group-hover:translate-x-0.5 transition-transform duration-200">
                        {row.pct}
                        <span className="text-xs font-medium text-zinc-500 ml-0.5">
                          %
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-zinc-600 font-medium group-hover:text-zinc-900 transition-colors">
                        {row.label}
                        <span
                          className={`h-2 w-2 rounded-full ${row.dotColor} group-hover:scale-125 transition-transform duration-200`}
                        />
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.barColor} transition-all duration-700 ease-out group-hover:brightness-95`}
                        style={{
                          width: barsReady ? `${row.pct}%` : "0%",
                          transitionDelay: row.delay,
                        }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right 8 Columns */}
            <div className="lg:col-span-8 flex flex-col gap-5">
              {/* Top Row: Two stacked mini cards + Focus Matrix card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Stacked mini cards (Overdue + High Priority) */}
                <div className="flex flex-col gap-5">
                  <div
                    onClick={() => navigate("/tasks?overdue_only=true")}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        navigate("/tasks?overdue_only=true");
                      }
                    }}
                    className="group bg-white rounded-3xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex-1 flex flex-col justify-between cursor-pointer animate-card-reveal"
                    style={{ animationDelay: "120ms" }}
                    title="Click to view overdue items"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-rose-600 group-hover:bg-rose-50 group-hover:scale-110 transition-all duration-200">
                          <AlertTriangle className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-semibold text-zinc-800">
                          Overdue
                        </span>
                      </div>
                      <MoreVertical className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-colors" />
                    </div>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <span className="text-3xl font-bold text-zinc-900 group-hover:text-rose-600 transition-colors">
                          {overdueAnim}
                        </span>
                        <span className="ml-1.5 text-xs text-zinc-500">
                          items
                        </span>
                      </div>
                      <div className="text-right text-xs text-zinc-500">
                        <p>Upcoming</p>
                        <p className="font-semibold text-zinc-800">
                          {summary.upcoming_deadlines.length} due soon
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    onClick={() => navigate("/tasks?priority=high")}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        navigate("/tasks?priority=high");
                      }
                    }}
                    className="group bg-white rounded-3xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex-1 flex flex-col justify-between cursor-pointer animate-card-reveal"
                    style={{ animationDelay: "180ms" }}
                    title="Click to view high-priority items"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-800 group-hover:bg-[#D7F46E] group-hover:scale-110 transition-all duration-200">
                          <Flame className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-semibold text-zinc-800">
                          High Priority
                        </span>
                      </div>
                      <MoreVertical className="h-4 w-4 text-zinc-400 group-hover:text-zinc-700 transition-colors" />
                    </div>
                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <span className="text-3xl font-bold text-zinc-900">
                          {highPriorityAnim}
                        </span>
                        <span className="ml-1.5 text-xs text-zinc-500">
                          active
                        </span>
                      </div>
                      <div className="text-right text-xs text-zinc-500">
                        <p>Queue</p>
                        <p className="font-semibold text-zinc-800">
                          {summary.pending_tasks + summary.in_progress_tasks}{" "}
                          open
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Focus Score Dot-Matrix Card */}
                <div
                  className="bg-white rounded-3xl p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between animate-card-reveal"
                  style={{ animationDelay: "220ms" }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-8 w-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-700">
                          <Activity className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-semibold text-zinc-800">
                          Focus Score
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#D7F46E] text-zinc-900 text-[11px] font-bold transition-all duration-200">
                        {hoveredDotDay
                          ? `${hoveredDotDay.label}: ${hoveredDotDay.dueCount} due · ${hoveredDotDay.doneCount} done`
                          : `+${completedAnim} done`}
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-4xl font-bold text-zinc-900">
                        {completionAnim}
                      </span>
                      <span className="text-sm font-medium text-zinc-500">
                        %
                      </span>
                    </div>
                  </div>

                  {/* 7-column Interactive Dot Matrix */}
                  <div className="mt-4 grid grid-cols-7 gap-2 items-end pt-2">
                    {analytics.days.map((day, colIdx) => {
                      const activeDots = Math.min(
                        6,
                        Math.max(
                          day.isToday ? 2 : 1,
                          day.dueCount + day.doneCount + (day.isToday ? 1 : 0)
                        )
                      );
                      const isColHovered = hoveredDotDay?.dateKey === day.dateKey;
                      return (
                        <div
                          key={day.dateKey}
                          onMouseEnter={() => setHoveredDotDay(day)}
                          onMouseLeave={() => setHoveredDotDay(null)}
                          className="flex flex-col items-center gap-1.5 cursor-pointer py-1 rounded-xl hover:bg-zinc-50 transition-colors"
                        >
                          {Array.from({ length: 6 }, (_, rowIdx) => {
                            const dotOrderFromBottom = 6 - rowIdx;
                            const isLit = barsReady && dotOrderFromBottom <= activeDots;
                            return (
                              <span
                                key={rowIdx}
                                style={{
                                  transitionDelay: `${colIdx * 45 + dotOrderFromBottom * 30}ms`,
                                }}
                                className={`h-3 w-3 rounded-full transition-all duration-300 ${
                                  isColHovered ? "scale-125" : ""
                                } ${
                                  isLit
                                    ? isColHovered
                                      ? "bg-[#18181B]"
                                      : dotOrderFromBottom === activeDots
                                      ? "bg-[#9F92EC]"
                                      : "bg-[#C6BDF2]"
                                    : "bg-zinc-100"
                                }`}
                              />
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Bottom Wide Dark Charcoal Card (7-Day Schedule Pulse) */}
              <div
                className="bg-[#18181B] text-white rounded-3xl p-6 shadow-sm hover:shadow-lg transition-all duration-300 animate-card-reveal"
                style={{ animationDelay: "280ms" }}
              >
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="h-8 w-8 rounded-full bg-zinc-800 flex items-center justify-center text-[#D7F46E]">
                      <CalendarClock className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-semibold">
                      7-Day Schedule Pulse
                    </span>
                  </div>
                  <span className="font-mono-ui px-3 py-1 rounded-full bg-zinc-800 text-xs text-zinc-300 font-medium transition-all duration-200">
                    {hoveredDay
                      ? `${hoveredDay.label} · ${hoveredDay.dueCount} due · ${hoveredDay.doneCount} done`
                      : "Next 7 Days"}
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-8">
                  <div className="flex items-center gap-3 group cursor-default">
                    <span className="w-1.5 h-8 rounded-full bg-[#D7F46E] group-hover:scale-y-125 transition-transform duration-200" />
                    <div>
                      <p className="text-2xl font-bold leading-none">
                        {activeQueueAnim}
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">Active Queue</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 group cursor-default">
                    <span className="w-1.5 h-8 rounded-full bg-[#C6BDF2] group-hover:scale-y-125 transition-transform duration-200" />
                    <div>
                      <p className="text-2xl font-bold leading-none">
                        {upcomingCountAnim}
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">
                        Upcoming Deadlines
                      </p>
                    </div>
                  </div>
                </div>

                {/* 7-day Interactive Striped + Lime/Lavender Bar Chart (grows from 0 on reload) */}
                <div className="mt-6 grid grid-cols-7 gap-3 items-end h-36">
                  {analytics.days.map((day, colIdx) => {
                    const duePct = Math.round(
                      (day.dueCount / analytics.maxBar) * 100
                    );
                    const donePct = Math.round(
                      (day.doneCount / analytics.maxBar) * 100
                    );
                    const isHovered = hoveredDay?.dateKey === day.dateKey;
                    return (
                      <div
                        key={day.dateKey}
                        onMouseEnter={() => setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        className="relative flex flex-col items-center h-full justify-end gap-2 cursor-pointer group"
                      >
                        {isHovered && (
                          <div className="absolute -top-8 z-20 whitespace-nowrap rounded-full bg-white text-zinc-900 px-2.5 py-0.5 text-[10px] font-bold shadow-lg animate-fade-up">
                            {day.dueCount} due · {day.doneCount} done
                          </div>
                        )}
                        <div
                          className={`flex items-end gap-1.5 w-full justify-center h-28 transition-transform duration-200 ${
                            isHovered ? "scale-105" : ""
                          }`}
                        >
                          <div className="w-3.5 sm:w-4 h-full rounded-full striped-bar flex items-end overflow-hidden">
                            {duePct > 0 && (
                              <div
                                className="w-full rounded-full bg-[#D7F46E] transition-all duration-700 ease-out group-hover:brightness-110"
                                style={{
                                  height: barsReady ? `${Math.max(22, duePct)}%` : "0%",
                                  transitionDelay: `${colIdx * 65}ms`,
                                }}
                              />
                            )}
                          </div>
                          <div className="w-3.5 sm:w-4 h-full rounded-full striped-bar flex items-end overflow-hidden">
                            {donePct > 0 && (
                              <div
                                className="w-full rounded-full bg-[#C6BDF2] transition-all duration-700 ease-out group-hover:brightness-110"
                                style={{
                                  height: barsReady ? `${Math.max(22, donePct)}%` : "0%",
                                  transitionDelay: `${colIdx * 65 + 75}ms`,
                                }}
                              />
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-medium transition-colors ${
                            isHovered
                              ? "text-white font-bold"
                              : day.isToday
                              ? "text-[#D7F46E]"
                              : "text-zinc-400"
                          }`}
                        >
                          {day.isToday ? `${day.label} ↗` : day.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Deadlines & Recent Activity Cards (exact positions preserved) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section
              className="bg-white rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 animate-card-reveal"
              style={{ animationDelay: "340ms" }}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-zinc-900">
                  Upcoming Deadlines
                </h2>
                <Link
                  to="/tasks"
                  className="text-xs font-semibold text-zinc-900 hover:underline"
                >
                  View all →
                </Link>
              </div>
              {summary.upcoming_deadlines.length === 0 ? (
                <EmptyState
                  icon={CalendarClock}
                  title="No upcoming deadlines"
                  description="Tasks with future due dates will appear here."
                />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {summary.upcoming_deadlines.map((task) => (
                    <li
                      key={task.id}
                      className="py-3 px-2 -mx-2 rounded-2xl flex items-center justify-between gap-3 hover:bg-zinc-50 hover:translate-x-1 transition-all duration-200 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          disabled={completingId === task.id}
                          onClick={() => handleQuickComplete(task.id)}
                          title="Quick mark complete"
                          className="h-7 w-7 rounded-full border border-zinc-200 bg-white text-zinc-400 hover:bg-[#D7F46E] hover:border-[#D7F46E] hover:text-zinc-900 flex items-center justify-center shrink-0 transition-all duration-200"
                        >
                          {completingId === task.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-zinc-900 truncate">
                            {task.title}
                          </p>
                          <p className="text-xs text-zinc-500">
                            Due {formatDateTime(task.due_date)}
                          </p>
                        </div>
                      </div>
                      <PriorityBadge priority={task.priority} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              className="bg-white rounded-3xl p-6 shadow-sm hover:shadow-md transition-all duration-300 animate-card-reveal"
              style={{ animationDelay: "400ms" }}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-zinc-900">
                  Recent Activity
                </h2>
                <Link
                  to="/tasks"
                  className="text-xs font-semibold text-zinc-900 hover:underline"
                >
                  Open Workspace →
                </Link>
              </div>
              {summary.recent_activity.length === 0 ? (
                <EmptyState
                  icon={Zap}
                  title="No activity yet"
                  description="Create an item or ask Sorted AI to organize your day."
                />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {summary.recent_activity.map((task) => (
                    <li
                      key={task.id}
                      onClick={() => navigate("/tasks")}
                      className="py-3 px-2 -mx-2 rounded-2xl flex items-center justify-between gap-3 hover:bg-zinc-50 hover:translate-x-1 transition-all duration-200 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-zinc-500">
                          Updated {formatDateTime(task.updated_at)}
                        </p>
                      </div>
                      <StatusBadge status={task.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      <TaskModal
        isOpen={modalOpen}
        task={null}
        onClose={() => setModalOpen(false)}
        onSave={handleQuickCreate}
      />
    </div>
  );
}
