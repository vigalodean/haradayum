"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { pretty } from "@/lib/dates";
import { ACCEPT, shrink } from "@/lib/image";
import { useEntries, useJournal, useMediaUrls } from "@/lib/queries";
import type { NewMedia } from "@/lib/repo";
import type { Cell } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";

type Draft = NewMedia & { url: string };

export function JournalEditor({ day, actions, doneToday }: { day: string; actions: Cell[]; doneToday: Set<string> }) {
  const { data: entries = [] } = useEntries();
  const journal = useJournal();
  const toast = useToast();
  const [body, setBody] = useState("");
  // Goals ticked in the tracker start checked; the person can add others or leave some out
  const [extra, setExtra] = useState<Set<string>>(new Set());
  const [dropped, setDropped] = useState<Set<string>>(new Set());
  const [media, setMedia] = useState<Draft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const done = actions.filter((a) => doneToday.has(a.id));
  const others = actions.filter((a) => !doneToday.has(a.id) && a.text.trim());
  const isChosen = (id: string) => (doneToday.has(id) && !dropped.has(id)) || extra.has(id);
  const chosen = actions.filter((a) => isChosen(a.id)).map((a) => a.id);

  const dayEntries = useMemo(() => entries.filter((e) => e.day === day), [entries, day]);
  const urls = useMediaUrls(useMemo(() => dayEntries.flatMap((e) => e.media.map((m) => m.path)), [dayEntries]));
  const names = new Map(actions.map((a) => [a.id, a.text || "Untitled action"]));

  const flip = (s: Set<string>, id: string) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; };
  const toggle = (id: string) => (doneToday.has(id) ? setDropped((s) => flip(s, id)) : setExtra((s) => flip(s, id)));

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      try {
        const blob = await shrink(f, 1200, 250);
        setMedia((m) => [...m, { blob, kind: "photo", url: URL.createObjectURL(blob) }]);
      } catch (e) {
        setError((e as Error).message);
      }
    }
  };

  const save = async () => {
    if (!body.trim() && !media.length && !chosen.length) return setError("Write something, add a photo or a voice note, or tick a goal first.");
    setSaving(true);
    setError("");
    try {
      await journal.save(day, body.trim(), chosen, media.map(({ blob, kind }) => ({ blob, kind })));
      media.forEach((m) => URL.revokeObjectURL(m.url));
      setBody("");
      setMedia([]);
      setExtra(new Set());
      setDropped(new Set());
      toast("Journal saved");
    } catch (e) {
      setError(`Not saved: ${(e as Error).message}. Your words are still here.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="grid gap-5" aria-labelledby="journal-h">
      <div>
        <h2 id="journal-h" className="t-h2">Journal</h2>
        <p className="muted">{pretty(day)}</p>
      </div>

      {dayEntries.map((e) => (
        <article key={e.id} className="grid gap-2 p-4 rounded-xl" style={{ background: "var(--surface-2)" }}>
          {e.body && <p className="whitespace-pre-wrap">{e.body}</p>}
          {e.media.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {e.media.map((m) =>
                m.kind === "photo" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  urls[m.path] && <img key={m.id} src={urls[m.path]} alt="Journal photo" className="w-24 h-24 object-cover rounded-lg" />
                ) : (
                  urls[m.path] && <audio key={m.id} src={urls[m.path]} controls className="w-full" />
                )
              )}
            </div>
          )}
          {e.goals.length > 0 && (
            <p className="t-small muted">For: {e.goals.map((g) => names.get(g) ?? "a removed action").join(", ")}</p>
          )}
          <button type="button" className="btn btn-danger btn-sm justify-self-start" onClick={() => journal.remove(e).catch((x) => toast(`Not deleted: ${x.message}`, "error"))}>
            Delete entry
          </button>
        </article>
      ))}

      <label className="field">
        <span>How did it go?</span>
        <textarea className="textarea" rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What you did, what helped, what got in the way" />
      </label>

      <div className="flex flex-wrap gap-2 items-center">
        <input ref={file} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
        <button type="button" className="btn btn-sm" onClick={() => file.current?.click()}>Add photos</button>
        <VoiceNote onDone={(blob) => setMedia((m) => [...m, { blob, kind: "voice", url: URL.createObjectURL(blob) }])} onError={setError} />
      </div>
      {media.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {media.map((m, i) => (
            <li key={m.url} className="relative">
              {m.kind === "photo" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt={`New photo ${i + 1}`} className="w-20 h-20 object-cover rounded-lg" />
              ) : (
                <audio src={m.url} controls />
              )}
              <button type="button" className="btn btn-sm btn-quiet" aria-label="Remove" onClick={() => { URL.revokeObjectURL(m.url); setMedia((x) => x.filter((y) => y !== m)); }}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <fieldset className="grid gap-2">
        <legend className="t-h3 mb-1">Done today</legend>
        {done.length ? (
          done.map((a) => (
            <label key={a.id} className="check">
              <input type="checkbox" checked={isChosen(a.id)} onChange={() => toggle(a.id)} />
              <span>{a.text}</span>
            </label>
          ))
        ) : (
          <p className="t-small muted">Nothing ticked in the tracker for this day yet.</p>
        )}
      </fieldset>

      {others.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="t-h3 mb-1">Also moved forward?</legend>
          <p className="t-small muted">Ticking one here also ticks it in the tracker when you save.</p>
          {others.map((a) => (
            <label key={a.id} className="check">
              <input type="checkbox" checked={isChosen(a.id)} onChange={() => toggle(a.id)} />
              <span>{a.text}{!a.is_habit && <span className="t-small muted"> (adds it to the tracker)</span>}</span>
            </label>
          ))}
        </fieldset>
      )}

      {error && <p role="alert" style={{ color: "var(--danger)" }}>{error}</p>}
      <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save entry"}
      </button>
    </section>
  );
}

function VoiceNote({ onDone, onError }: { onDone: (b: Blob) => void; onError: (m: string) => void }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec]);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        onDone(new Blob(parts, { type: r.mimeType || "audio/webm" }));
        setRec(null);
      };
      r.start();
      setSecs(0);
      setRec(r);
    } catch {
      onError("The microphone is not available. Allow it in your browser to record a voice note.");
    }
  };
  return rec ? (
    <button type="button" className="btn btn-sm" style={{ borderColor: "var(--danger)" }} onClick={() => rec.stop()}>
      Stop recording <span className="num">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span>
    </button>
  ) : (
    <button type="button" className="btn btn-sm" onClick={start}>Record a voice note</button>
  );
}
