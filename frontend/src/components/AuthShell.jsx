import { CalendarClock, ListChecks, Sparkles } from "lucide-react";
import BrandLogo from "./BrandLogo";
import SortedBackground from "./SortedBackground";

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: "Natural-language AI planning",
    description: "Describe your goals in plain English and review structured action items before saving.",
  },
  {
    icon: ListChecks,
    title: "Priorities & focus tracking",
    description: "Organize work by urgency, status, and deadlines with complete personal workspace privacy.",
  },
  {
    icon: CalendarClock,
    title: "Live schedule insights",
    description: "Spot upcoming deadlines, overdue items, and daily momentum at a glance.",
  },
];

export default function AuthShell({ children }) {
  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-8">
      <SortedBackground />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Brand & Product Overview */}
        <div className="lg:col-span-6 text-white space-y-6">
          <BrandLogo size="lg" />

          <div className="space-y-3">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
              Chaos in.
              <br />
              <span className="text-[#D7F46E]">Everything sorted.</span>
            </h1>

            <p className="text-sm sm:text-base text-zinc-400 max-w-md leading-relaxed">
              Your AI-powered productivity workspace for turning messy notes into
              clear priorities, deadlines, and daily momentum.
            </p>
          </div>

          <div className="hidden sm:grid gap-3 pt-1 max-w-md">
            {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-2xl bg-zinc-900/65 border border-white/10 backdrop-blur-md p-3.5"
              >
                <div className="h-8 w-8 rounded-xl bg-zinc-800 text-[#D7F46E] flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs text-zinc-400 leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Elevated Auth Form Card */}
        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div className="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/40 p-7 sm:p-9">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
