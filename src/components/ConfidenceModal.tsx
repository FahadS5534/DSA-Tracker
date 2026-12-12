"use client";

import { CONFIDENCE_OPTIONS, Confidence, Problem } from "@/lib/types";
import { X } from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md px-4">
      <div className="w-full max-w-md rounded-[26px] border border-white/15 bg-[#151518]/95 backdrop-blur-xl p-6 shadow-2xl">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="rounded-full bg-[#E50914]/20 border border-[#E50914]/45 px-2.5 py-0.5 text-[11px] font-bold text-[#FF1E2D]">
                #{problem.id}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF1E2D]">
                Spaced Repetition
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-[#F5F5F5]">
              {problem.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#1C1C20] border border-white/10 p-1.5 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#A1A1AA] mb-4">
          Rate how cleanly you solved this to schedule your next revision.
        </p>

        <div className="space-y-2.5">
          {CONFIDENCE_OPTIONS.map((opt) => {
            const accent =
              opt.value === "struggled"
                ? "border-l-[#FF1E2D] hover:border-[#FF1E2D]/50"
                : opt.value === "effort"
                  ? "border-l-amber-400 hover:border-amber-400/50"
                  : "border-l-emerald-400 hover:border-emerald-400/50";
            const badge =
              opt.value === "struggled"
                ? "text-[#FF1E2D] bg-[#E50914]/15 border-[#E50914]/40"
                : opt.value === "effort"
                  ? "text-amber-300 bg-amber-500/15 border-amber-500/40"
                  : "text-emerald-300 bg-emerald-500/15 border-emerald-500/40";

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelect(opt.value)}
                className={`w-full flex items-center justify-between rounded-[16px] border border-white/10 border-l-4 bg-[#1C1C20] px-4 py-3.5 text-left active:scale-[0.98] transition cursor-pointer ${accent}`}
              >
                <span className="text-sm font-semibold text-[#F5F5F5]">
                  {opt.label}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge}`}
                >
                  {opt.days} days
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
