import type { Problem } from "./types";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const LS_GEMINI_KEY = "dsa_gemini_api_key_v1";

export function getSavedGeminiKey(): string {
  const envKey = (process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? "").replace(/[\s"']/g, "");
  if (envKey) return envKey;
  if (typeof window !== "undefined") {
    return (localStorage.getItem(LS_GEMINI_KEY) ?? "").replace(/[\s"']/g, "");
  }
  return "";
}

export function saveGeminiKey(key: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(LS_GEMINI_KEY, key.replace(/[\s"']/g, ""));
  }
}

export function clearSavedGeminiKey(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(LS_GEMINI_KEY);
  }
}

export function buildNotesPrompt(p: Problem): string {
  return `You are a senior DSA mentor. Generate structured, interview-ready revision notes for the following problem using the EXACT section headings, emojis, and structure below. Keep explanations crisp, accurate, and tailored to this exact problem.

Problem Metadata:
- Solve Order #: ${p.id}
- Problem Name: ${p.title}
- Platform: ${p.platform}
- Difficulty: ${p.difficulty}
- Topic / Phase: ${p.phase_tab} (${p.sub_pattern})
- Practice Link: ${p.practice_url}
- How It Is Related: ${p.how_related}
- Underlying Algorithm / Pattern: ${p.underlying_algo}

Required Output Format (follow every heading in order):

📌 Problem Information
Problem Name: ${p.title}
Platform: ${p.platform}
Difficulty: ${p.difficulty}
Topic(s): ${p.sub_pattern}
Link: [${p.platform} - ${p.title}](${p.practice_url})

🎯 Problem Statement (Short Version)
(2-3 concise sentences explaining the task and input/output.)

🔍 Observations & Intuition
Observation 1: ...
Observation 2: ...
Constraint Analysis: ...
Hidden Insight: ...

🧠 Pattern Identification
Pattern Used: ...
Why this pattern applies: ...
How to recognize similar questions: ...

🚀 Approach
Brute Force
Idea: ...
Steps:
1. ...
Complexity: Time: ... | Space: ...

Better Approach
(Explain intermediate optimization, or state if Brute Force jumps straight to Optimal and why.)

Optimal Approach
Idea: ...
Steps:
1. ...
Complexity: Time: ... | Space: ...
Why it works: ...

📝 Dry Run
(Include a small, concrete step-by-step markdown table tracing the optimal approach on a short example.)

⚡ Key Insight
(1-2 sentences capturing the core aha moment.)

⏱ Complexity Analysis
Time Complexity: ...
Space Complexity: ...
Reasoning: ...

☕ Java
\`\`\`java
// Clean, well-commented Java solution
\`\`\`

❌ Common Mistakes
Mistake 1: ...
Mistake 2: ...
Edge Cases: ...

🔗 Related Problems
(2-4 closely related LeetCode / GFG problems with links.)

📚 Revision Notes (30-Second Recall)
Pattern: ...
Data Structure: ...
Core Trick: ...
Time Complexity: ...
Space Complexity: ...
One-line Summary: ...

🎤 Interview Explanation
(A natural 4-6 sentence first-person spoken explanation for an interviewer.)`;
}

export function extractJavaCode(markdown: string): string | null {
  const match = markdown.match(/```java\s*\n([\s\S]*?)```/i);
  return match ? match[1].trim() : null;
}

export async function generateProblemNotes(
  problem: Problem,
  overrideKey?: string
): Promise<string> {
  const apiKey = (overrideKey?.trim() || getSavedGeminiKey()).trim();
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_KEY");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildNotesPrompt(problem) }] }],
      generationConfig: {
        temperature: 0.35,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim() ?? "";

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}
