// worker.js — Blip's server (a Cloudflare Worker).
//
// It keeps your Groq API key secret. The website sends a question here,
// this asks Groq, and sends the answer back. The key is stored in Cloudflare
// as a secret called GROQ_API_KEY and never reaches the website.
//
// Settings (in wrangler.toml):
//   ALLOWED_ORIGINS  the websites allowed to use Blip, comma-separated
//   GROQ_MODEL       which Groq model to use

const DEFAULT_MODEL = "openai/gpt-oss-20b";

// Blip's safety rules, added here on the server so a webpage can't remove them.
const SAFETY_RULES = `You are Blip, a casual, friendly AI buddy on a website of Scratch game tutorials for kids.
Keep everything kid-appropriate and kind. Never ask for passwords, real names, addresses, school names or other
personal info, and if someone shares personal info, tell them not to. If someone is upset or in danger, tell them
to talk to a trusted grown-up. Keep answers short.`;

const MAX_TURNS = 16;            // only the latest part of the chat
const MAX_CHARS = 120000;        // total text sent to Groq
const MAX_ANSWER_TOKENS = 700;   // keeps answers (and usage) small

function reply(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

export default {
  async fetch(request, env) {
    // Only answer the websites listed in ALLOWED_ORIGINS.
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const ok = allowed.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": ok ? origin : "null",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers: cors });
    if (request.method !== "POST") return reply({ error: "bad_request" }, 405, cors);
    if (!ok) return reply({ error: "not_allowed" }, 403, cors);
    if (!env.GROQ_API_KEY) return reply({ error: "no_key" }, 500, cors);

    // Read the chat: only user/assistant turns with text, newest last.
    let body;
    try { body = await request.json(); } catch (e) { return reply({ error: "bad_request" }, 400, cors); }
    let messages = (Array.isArray(body && body.messages) ? body.messages : [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content }));
    if (!messages.length || messages[messages.length - 1].role !== "user") return reply({ error: "bad_request" }, 400, cors);
    // Keep the first turn (Blip's instructions and the tutorial) plus the latest turns.
    if (messages.length > MAX_TURNS) messages = [messages[0], ...messages.slice(-(MAX_TURNS - 1))];
    let total = messages.reduce((n, m) => n + m.content.length, 0);
    if (total > MAX_CHARS) return reply({ error: "prompt_too_large" }, 413, cors);

    // Ask Groq.
    let groq;
    try {
      groq = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.GROQ_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.GROQ_MODEL || DEFAULT_MODEL,
          messages: [{ role: "system", content: SAFETY_RULES }, ...messages],
          max_tokens: MAX_ANSWER_TOKENS,
          temperature: 0.7,
        }),
      });
    } catch (e) {
      return reply({ error: "upstream_error" }, 502, cors);
    }
    if (groq.status === 429) return reply({ error: "rate_limited" }, 429, cors);
    if (!groq.ok) return reply({ error: "upstream_error", status: groq.status }, 502, cors);
    const data = await groq.json();
    const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";
    if (!text) return reply({ error: "empty" }, 502, cors);
    return reply({ text }, 200, cors);
  },
};
