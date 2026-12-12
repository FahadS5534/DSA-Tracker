"use client";

import { CONFIDENCE_OPTIONS, Confidence, Problem } from "@/lib/types";
import { LiquidGlass } from "@/components/ui/liquid-glass";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm px-4">
      <LiquidGlass
        radius={32}
        tint={0.1}
        scale={28}
        bevelDepth={14}
        className="w-full max-w-md border border-white/20 bg-[#121624]/80 p-6 shadow-2xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/30" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/45 px-2.5 py-0.5 text-[11px] font-bold text-[#38BDF8]">
                #{problem.id}
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                Spaced Repetition
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-[#F8FAFC]">
              {problem.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 border border-white/15 p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#CBD5E1] mb-4">
          Rate how cleanly you solved this to schedule your next revision.
        </p>

        <div className="space-y-2.5">
          {CONFIDENCE_OPTIONS.map((opt) => {
            const cls =
              opt.value === "struggled"
                ? "border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                : opt.value === "effort"
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                  : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25";

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelect(opt.value)}
                className={`w-full flex items-center justify-between rounded-full border px-5 py-3 text-left active:scale-[0.97] transition cursor-pointer ${cls}`}
              >
                <span className="text-sm font-semibold">{opt.label}</span>
                <span className="text-xs font-bold opacity-90">
                  {opt.days}d
                </span>
              </button>
            );
          })}
        </div>
      </LiquidGlass>
    </div>
  );
}
