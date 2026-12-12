"use client";

import { CONFIDENCE_OPTIONS, Confidence, Problem } from "@/lib/types";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { CheckCircle2, Clock, TrendingUp, X } from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 px-4 pb-4 sm:pb-0">
      <LiquidGlass
        radius={28}
        tint={0.12}
        scale={24}
        bevelDepth={12}
        className="w-full max-w-md border border-white/20 bg-[#151822]/90 p-6 shadow-2xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/30" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8] mb-1">
              #{problem.id} • {problem.phase_tab}
            </div>
            <h3 className="font-display text-base font-bold text-[#F5F7FA]">
              {problem.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full bg-white/10 border border-white/15 p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[#CBD5E1] mb-4">
          Rate how cleanly you solved this to schedule your next revision.
        </p>

        <div className="space-y-2">
          {CONFIDENCE_OPTIONS.map((opt) => {
            const Icon =
              opt.value === "struggled"
                ? Clock
                : opt.value === "effort"
                  ? TrendingUp
                  : CheckCircle2;

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelect(opt.value)}
                className="w-full flex items-center justify-between rounded-[14px] border border-white/10 bg-[#10131B] hover:bg-white/10 px-4 py-3 text-left text-[#F5F7FA] active:scale-[0.98] transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold">
                  <Icon className="h-4 w-4 text-[#94A3B8]" />
                  {opt.label}
                </span>
                <span className="text-xs font-semibold text-[#94A3B8]">
                  {opt.days} days
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full py-2 text-xs font-semibold text-[#94A3B8] hover:text-white transition cursor-pointer"
        >
          Cancel
        </button>
      </LiquidGlass>
    </div>
  );
}
