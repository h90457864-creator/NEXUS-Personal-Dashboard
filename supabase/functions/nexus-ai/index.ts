// NEXUS AI edge function — proxies Gemini with the server-side key.
import { createClient, type User } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function contextBlock(rows: unknown[] | null | undefined, label: string, format: (r: any) => string): string {
  if (!rows || rows.length === 0) return `${label}: none yet.\n`;
  return `${label}:\n${rows.slice(0, 40).map(format).join("\n")}\n`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return json({ error: "GEMINI_API_KEY is not configured for this project's edge functions. Add it in the Supabase dashboard under Edge Functions secrets, then try again." }, 503);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Please sign in to use the AI assistant." }, 401);
    const user: User = userData.user;

    const body = await req.json().catch(() => null);
    const message: string | undefined = body?.message;
    const conversationId: string | undefined = body?.conversationId;
    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return json({ error: "Message is required." }, 400);
    }

    // Pull the user's real data (RLS-scoped via the user's own JWT) for grounding.
    const [tasks, goals, subjects, sessions, focus, expenses, habits, logs] = await Promise.all([
      supabase.from("tasks").select("title,status,priority,due_date").limit(50),
      supabase.from("goals").select("title,status,progress,target_date").limit(20),
      supabase.from("subjects").select("name").limit(15),
      supabase.from("study_sessions").select("duration_minutes,session_date").gte("session_date", new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).limit(30),
      supabase.from("focus_sessions").select("duration_minutes,session_date").gte("session_date", new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).limit(30),
      supabase.from("expenses").select("type,amount,category,transaction_date").gte("transaction_date", new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)).limit(60),
      supabase.from("habits").select("name").limit(15),
      supabase.from("habit_logs").select("habit_id,log_date").gte("log_date", new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)).limit(60),
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const context = `Today is ${today}. The user is ${user.email}. Use ONLY the data below for personal questions; if the data is empty, say they haven't recorded anything yet and suggest what to add. Do not invent statistics.

${contextBlock(tasks.data, "Tasks (title|status|priority|due)", (r: any) => `- ${r.title} | ${r.status} | ${r.priority} | ${r.due_date ?? "no date"}`)}
${contextBlock(goals.data, "Goals (title|status|progress%|target)", (r: any) => `- ${r.title} | ${r.status} | ${r.progress}% | ${r.target_date ?? "no date"}`)}
${contextBlock(subjects.data, "Study subjects", (r: any) => `- ${r.name}`)}
${contextBlock(sessions.data, "Recent study sessions (minutes|date)", (r: any) => `- ${r.duration_minutes} | ${r.session_date}`)}
${contextBlock(focus.data, "Recent focus sessions (minutes|date)", (r: any) => `- ${r.duration_minutes} | ${r.session_date}`)}
${contextBlock(habits.data, "Habits", (r: any) => `- ${r.name}`)}
${contextBlock(logs.data, "Habit completions (date)", (r: any) => `- ${r.log_date}`)}
${contextBlock(expenses.data, "Recent transactions (type|amount|category|date)", (r: any) => `- ${r.type} | ${r.amount} | ${r.category} | ${r.transaction_date}`)}
`;

    // Recent conversation history for continuity
    let historyText = "";
    if (conversationId) {
      const { data: msgs } = await supabase
        .from("ai_messages")
        .select("role,content")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(20);
      historyText = (msgs ?? [])
        .map((m) => `${m.role === "user" ? "User" : "NEXUS AI"}: ${m.content}`)
        .join("\n");
    }

    const systemPrompt = `You are NEXUS AI, the assistant inside a personal productivity app. You help with daily planning, task breakdown, goal and study planning, productivity suggestions, and daily/weekly reviews. Be concise, actionable and warm. Use markdown-style lists when suggesting plans. ${context}\n${historyText ? `Recent conversation:\n${historyText}\n` : ""}`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            { role: "user", parts: [{ text: systemPrompt }] },
            { role: "user", parts: [{ text: message }] },
          ],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
        }),
      }
    );

    if (!geminiRes.ok) {
      const errText = await geminiRes.text().catch(() => "");
      console.error("Gemini error", geminiRes.status, errText.slice(0, 500));
      return json({ error: geminiRes.status === 429
        ? "The AI service is rate-limited right now. Please try again in a moment."
        : `The AI service returned an error (${geminiRes.status}). Please try again.` }, 502);
    }

    const geminiData = await geminiRes.json();
    const reply: string | undefined = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply) return json({ error: "The AI returned an empty response. Please try rephrasing." }, 502);

    return json({ reply });
  } catch (err) {
    console.error("nexus-ai error", err);
    return json({ error: "Unexpected server error. Please try again." }, 500);
  }
});
