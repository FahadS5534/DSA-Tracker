"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Mail, Lock, Sparkles, ArrowRight } from "lucide-react";

export function AuthScreen() {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "magic") {
        const { error: err } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: window.location.origin },
        });
        if (err) throw err;
        setMessage("Magic link sent. Check your inbox to sign in.");
      } else if (isSignUp) {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
        });
        if (err) throw err;
        if (data.session) {
          setMessage("Account created and signed in.");
        } else {
          setMessage("Check your email to confirm your account, then sign in.");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md noir-card rounded-[24px] p-7 border border-[#E50914]/35">
        <div className="mb-6">
          <div className="font-display text-xs font-bold tracking-[0.2em] text-[#FF1E2D] uppercase">
            DSA TRACKER
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#F5F5F5]">
            SIGN IN TO SYNC
          </h1>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            214 Ordered Problems • Web &amp; Mobile Live Sync
          </p>
        </div>

        {/* Segmented Toggle */}
        <div className="relative grid grid-cols-2 rounded-full bg-[#1C1C20] p-1 mb-5 border border-white/10">
          <div
            className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-[#E50914]/20 border border-[#E50914]/60 shadow-[0_0_14px_rgba(229,9,20,0.25)] transition-transform duration-300 ease-out ${
              mode === "magic" ? "translate-x-[calc(100%+4px)]" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => {
              setMode("password");
              setError(null);
              setMessage(null);
            }}
            className={`relative z-10 rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
              mode === "password" ? "text-white" : "text-[#A1A1AA]"
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("magic");
              setError(null);
              setMessage(null);
            }}
            className={`relative z-10 rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
              mode === "magic" ? "text-white" : "text-[#A1A1AA]"
            }`}
          >
            Magic Link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#6B6B73]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-[14px] border border-white/10 bg-[#1C1C20] pl-10 pr-3 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#6B6B73] focus:border-[#E50914] focus:shadow-[0_0_15px_rgba(229,9,20,0.2)] focus:outline-none transition"
              />
            </div>
          </div>

          {mode === "password" && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#6B6B73]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-[14px] border border-white/10 bg-[#1C1C20] pl-10 pr-3 py-2.5 text-sm text-[#F5F5F5] placeholder:text-[#6B6B73] focus:border-[#E50914] focus:shadow-[0_0_15px_rgba(229,9,20,0.2)] focus:outline-none transition"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-[14px] border border-[#FF1E2D]/40 bg-[#E50914]/15 px-3.5 py-2.5 text-xs text-[#FFB4AA]">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-[14px] border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-300">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-[15px] bg-[#E50914] hover:bg-[#FF1E2D] active:scale-[0.98] disabled:opacity-50 text-white font-semibold py-2.5 text-sm noir-red-glow transition cursor-pointer"
          >
            {mode === "magic" ? (
              <>
                <Sparkles className="h-4 w-4" />
                {loading ? "Sending..." : "Send Magic Link"}
              </>
            ) : (
              <>
                {loading
                  ? "Please wait..."
                  : isSignUp
                    ? "Create Account"
                    : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {mode === "password" && (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setError(null);
                setMessage(null);
              }}
              className="text-xs text-[#A1A1AA] hover:text-white transition cursor-pointer"
            >
              {isSignUp
                ? "Already have an account? Sign in"
                : "Need an account? Sign up"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
