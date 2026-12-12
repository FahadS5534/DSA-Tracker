"use client";

import { CONFIDENCE_OPTIONS, Confidence, Problem } from "@/lib/types";
import { X, CalendarClock } from "lucide-react";

interface ConfidenceModalProps {
  problem: Problem | null;
  onSelect: (confidence: Confidence) => void;
  onClose: () => void;
}

export function ConfidenceModal({
  problem,
  onSelect,
  onClose,
}: ConfidenceModalProps) {
  if (!problem) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs px-4">
      <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 mb-1">
              <CalendarClock className="h-3.5 w-3.5" />
              Spaced Repetition Rating
            </div>
            <h3 className="text-sm font-semibold text-zinc-100">
              #{problem.id} — {problem.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400 mb-4">
          How cleanly did you solve this? Your next revision will be scheduled
          automatically.
        </p>

        <div className="space-y-2.5">
          {CONFIDENCE_OPTIONS.map((opt) => {
            const colorClasses =
              opt.value === "struggled"
                ? "border-amber-500/30 hover:border-amber-400/60 hover:bg-amber-500/10"
                : opt.value === "effort"
                  ? "border-sky-500/30 hover:border-sky-400/60 hover:bg-sky-500/10"
                  : "border-emerald-500/30 hover:border-emerald-400/60 hover:bg-emerald-500/10";
            const badgeClasses =
              opt.value === "struggled"
                ? "text-amber-300 bg-amber-500/15"
                : opt.value === "effort"
                  ? "text-sky-300 bg-sky-500/15"
                  : "text-emerald-300 bg-emerald-500/15";

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelect(opt.value)}
                className={`w-full flex items-center justify-between rounded-lg border bg-zinc-950/80 px-4 py-3 text-left transition cursor-pointer ${colorClasses}`}
              >
                <span className="text-sm font-medium text-zinc-100">
                  {opt.label}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-medium ${badgeClasses}`}
                >
                  {opt.sublabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
