import { useEffect, useRef, useState } from "react";
import { supabase, ensureSession } from "./lib/supabase";

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const scrollRef = useRef(null);

  // Boot: ensure an identity, then load this user's saved history.
  useEffect(() => {
    (async () => {
      try {
        await ensureSession();
        const { data } = await supabase
          .from("messages")
          .select("role,content,created_at")
          .order("created_at", { ascending: true })
          .limit(200);
        setMessages(data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setBusy(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json();
      const reply = json.reply || json.error || "Something went wrong.";
      setMessages((m) => [...m, { role: "assistant", content: reply }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Network error. Try again." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-neutral-950 text-neutral-100">
      <header className="flex items-center gap-2 border-b border-neutral-800 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
        <h1 className="text-sm font-semibold tracking-widest">JARVIS</h1>
        <span className="ml-auto text-xs text-neutral-500">remembers you</span>
      </header>

      <main ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {ready && messages.length === 0 && (
          <div className="mx-auto mt-12 max-w-sm text-center text-neutral-500">
            <p className="text-base text-neutral-300">Hi, I'm Jarvis.</p>
            <p className="mt-2 text-sm">
              Tell me about yourself or what you're working on. I'll remember it,
              even in a brand-new chat days from now.
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
          >
            <div
              className={
                "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-[15px] leading-relaxed " +
                (m.role === "user"
                  ? "bg-cyan-600 text-white"
                  : "bg-neutral-800 text-neutral-100")
              }
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-neutral-800 px-4 py-2 text-neutral-400">
              …
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-neutral-800 p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Message Jarvis…"
            className="flex-1 resize-none rounded-2xl bg-neutral-900 px-4 py-3 text-[15px] outline-none ring-1 ring-neutral-800 focus:ring-cyan-500"
          />
          <button
            onClick={send}
            disabled={busy || !input.trim()}
            className="rounded-2xl bg-cyan-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </footer>
    </div>
  );
}
