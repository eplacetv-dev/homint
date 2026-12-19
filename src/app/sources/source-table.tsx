"use client";
import type { SourceInfo } from "@/lib/source-catalog";
import { LiveStatus } from "./live-status";

export function SourceTable({ groups, sources }: { groups: [string, string][]; sources: SourceInfo[] }) {
  return (
    <LiveStatus ids={sources.map((s) => s.id)}>
      {(h, busy) => groups.map(([g, title]) => (
        <section key={g} className="src-group">
          <h2>{title}</h2>
          <ul>
            {sources.filter((s) => s.group === g).map((s) => {
              const r = h[s.id];
              const st = !r ? (busy ? "wait" : "wait") : r.ok ? "ok" : "fail";
              return (
                <li key={s.id} className={`src-item ${st}`}>
                  <span className="scan2-ic" aria-hidden="true">{st === "ok" ? "✓" : st === "fail" ? "–" : ""}</span>
                  <div>
                    <b>{s.label}</b> <a href={s.url} target="_blank" rel="noopener noreferrer">{s.org}</a>
                    <p>{s.what}</p>
                  </div>
                  <div className="src-live">
                    <span>{r ? r.note : "בודקים…"}</span>
                    {r && <small>{st === "ok" ? "ענה" : "לא ענה"} · {r.ms < 1000 ? `${r.ms} מ"ש` : `${(r.ms / 1000).toFixed(1)} שנ'`}</small>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </LiveStatus>
  );
}
