"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { VerificationSession, Voiceprint } from "@pzh/api-client";
import { cn, fmtDateTime } from "@/lib/utils";

type NType = "pensioner" | "voiceprint" | "call";

interface GNode {
  id: string;
  label: string;
  sub: string;
  type: NType;
  r: number;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number | null;
  fy: number | null;
  session?: VerificationSession;
  active?: boolean;
}

interface GLink {
  source: string;
  target: string;
  weight: number; // 0..1 edge strength (thickness)
  color: string;
  label: string;
  dashed: boolean;
}

const W = 680;
const H = 440;
const CX = W / 2;
const CY = H / 2;

const NAVY = "#1F4E9A";
const NAVY_DARK = "#123368";
const VIOLET = "#3F6FB5";

function decisionColor(s: VerificationSession): string {
  if (s.decision === "verified") return "#059669";
  if (s.decision === "review") return "#D97706";
  if (s.decision) return "#E11D48";
  return "#64748B";
}

function buildGraph(name: string, vps: Voiceprint[], sessions: VerificationSession[], cx: number, cy: number): { nodes: GNode[]; links: GLink[] } {
  const nodes: GNode[] = [];
  const links: GLink[] = [];

  nodes.push({ id: "pensioner", label: name, sub: "Pensioner", type: "pensioner", r: 38, color: NAVY, x: cx, y: cy, vx: 0, vy: 0, fx: null, fy: null });

  const primary = vps.find((v) => v.active && v.kind === "enrollment") ?? vps.find((v) => v.active) ?? vps[0];
  vps.forEach((v, i) => {
    const a = (Math.PI * 2 * i) / Math.max(vps.length, 1) - Math.PI / 2;
    nodes.push({
      id: `vp-${v.id}`,
      label: v.kind === "enrollment" ? "Voiceprint" : "Adapted print",
      sub: `${v.engine} · ${v.samples} samples`,
      type: "voiceprint",
      r: 28,
      color: VIOLET,
      x: cx + Math.cos(a) * 120,
      y: cy + Math.sin(a) * 120,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
      active: v.active,
    });
    links.push({ source: "pensioner", target: `vp-${v.id}`, weight: v.quality_score, color: VIOLET, label: "enrolled", dashed: !v.active });
  });

  const anchor = primary ? `vp-${primary.id}` : "pensioner";
  sessions.forEach((s, i) => {
    const a = (Math.PI * 2 * i) / Math.max(sessions.length, 1);
    const voice = typeof s.scores.voice === "number" ? s.scores.voice : 0;
    const col = decisionColor(s);
    nodes.push({
      id: `s-${s.id}`,
      label: s.decision ? s.decision[0].toUpperCase() + s.decision.slice(1) : "In progress",
      sub: fmtDateTime(s.started_at),
      type: "call",
      r: 22,
      color: col,
      x: cx + Math.cos(a) * 210,
      y: cy + Math.sin(a) * 160,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
      session: s,
    });
    links.push({ source: anchor, target: `s-${s.id}`, weight: voice, color: col, label: voice ? voice.toFixed(2) : "—", dashed: voice > 0 && voice < 0.4 });
  });

  return { nodes, links };
}

export function VoiceGraph({ name, voiceprints, sessions }: { name: string; voiceprints: Voiceprint[]; sessions: VerificationSession[] }) {
  const built = useMemo(() => buildGraph(name, voiceprints, sessions, CX, CY), [name, voiceprints, sessions]);
  const nodesRef = useRef<GNode[]>(built.nodes);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const [, setFrame] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    nodesRef.current = built.nodes;
    setSelected(null);
    let alpha = 1;
    const nodes = nodesRef.current;
    const links = built.links;
    const byId = (id: string) => nodes.find((n) => n.id === id);

    const step = () => {
      const kRep = 7000;
      const kSpring = 0.035;
      const gravity = 0.02;
      const damping = 0.84;

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) d2 = 1;
          if (dx === 0 && dy === 0) {
            dx = Math.random() - 0.5;
            dy = Math.random() - 0.5;
          }
          const f = (kRep * alpha) / d2;
          const d = Math.sqrt(d2);
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      for (const l of links) {
        const a = byId(l.source);
        const b = byId(l.target);
        if (!a || !b) continue;
        const L = a.type === "pensioner" || b.type === "pensioner" ? 130 : 108;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = kSpring * (d - L) * alpha;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      for (const n of nodes) {
        n.vx += (CX - n.x) * gravity * alpha;
        n.vy += (CY - n.y) * gravity * alpha;
        if (n.fx !== null && n.fy !== null) {
          n.x = n.fx;
          n.y = n.fy;
          n.vx = 0;
          n.vy = 0;
        } else {
          n.vx *= damping;
          n.vy *= damping;
          n.x += n.vx;
          n.y += n.vy;
          n.x = Math.max(n.r + 6, Math.min(W - n.r - 6, n.x));
          n.y = Math.max(n.r + 6, Math.min(H - n.r - 6, n.y));
        }
      }

      alpha *= 0.986;
      setFrame((f) => f + 1);
      if (alpha > 0.02 || dragRef.current) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [built]);

  const reheat = () => {
    if (rafRef.current === null) {
      // restart the loop by toggling a tiny motion; re-run effect-like loop
      const nodes = nodesRef.current;
      const links = built.links;
      const byId = (id: string) => nodes.find((n) => n.id === id);
      let alpha = 0.6;
      const loop = () => {
        const kRep = 7000;
        const kSpring = 0.035;
        const gravity = 0.02;
        const damping = 0.84;
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            let dx = a.x - b.x;
            let dy = a.y - b.y;
            let d2 = dx * dx + dy * dy;
            if (d2 < 1) d2 = 1;
            const f = (kRep * alpha) / d2;
            const d = Math.sqrt(d2);
            a.vx += (dx / d) * f;
            a.vy += (dy / d) * f;
            b.vx -= (dx / d) * f;
            b.vy -= (dy / d) * f;
          }
        }
        for (const l of links) {
          const a = byId(l.source);
          const b = byId(l.target);
          if (!a || !b) continue;
          const L = a.type === "pensioner" || b.type === "pensioner" ? 130 : 108;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const f = kSpring * (d - L) * alpha;
          a.vx += (dx / d) * f;
          a.vy += (dy / d) * f;
          b.vx -= (dx / d) * f;
          b.vy -= (dy / d) * f;
        }
        for (const n of nodes) {
          n.vx += (CX - n.x) * gravity * alpha;
          n.vy += (CY - n.y) * gravity * alpha;
          if (n.fx !== null && n.fy !== null) {
            n.x = n.fx;
            n.y = n.fy;
            n.vx = 0;
            n.vy = 0;
          } else {
            n.vx *= damping;
            n.vy *= damping;
            n.x += n.vx;
            n.y += n.vy;
            n.x = Math.max(n.r + 6, Math.min(W - n.r - 6, n.x));
            n.y = Math.max(n.r + 6, Math.min(H - n.r - 6, n.y));
          }
        }
        alpha *= 0.986;
        setFrame((f) => f + 1);
        if (alpha > 0.02 || dragRef.current) rafRef.current = requestAnimationFrame(loop);
        else rafRef.current = null;
      };
      rafRef.current = requestAnimationFrame(loop);
    }
  };

  const toSvg = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = pt.matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const onPointerDown = (id: string) => (e: ReactPointerEvent) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    dragRef.current = id;
    setSelected(id);
    const n = nodesRef.current.find((x) => x.id === id);
    if (n) {
      const p = toSvg(e.clientX, e.clientY);
      n.fx = p.x;
      n.fy = p.y;
    }
    reheat();
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!dragRef.current) return;
    const n = nodesRef.current.find((x) => x.id === dragRef.current);
    if (n) {
      const p = toSvg(e.clientX, e.clientY);
      n.fx = p.x;
      n.fy = p.y;
    }
  };
  const onPointerUp = () => {
    if (dragRef.current) {
      const n = nodesRef.current.find((x) => x.id === dragRef.current);
      if (n) {
        n.fx = null;
        n.fy = null;
      }
    }
    dragRef.current = null;
  };

  const nodes = nodesRef.current;
  const byId = (id: string) => nodes.find((n) => n.id === id);
  const sel = selected ? byId(selected) : null;

  if (voiceprints.length === 0 && sessions.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-slate-500">Enroll a voice and run a verification call to see the match graph.</p>;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-none select-none"
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          onPointerDown={() => setSelected(null)}
        >
          <defs>
            <radialGradient id="vg-pens" cx="35%" cy="30%">
              <stop offset="0%" stopColor="#3C6DB8" />
              <stop offset="100%" stopColor={NAVY_DARK} />
            </radialGradient>
            <radialGradient id="vg-vp" cx="35%" cy="30%">
              <stop offset="0%" stopColor="#6B8DC2" />
              <stop offset="100%" stopColor={VIOLET} />
            </radialGradient>
          </defs>

          {built.links.map((l, i) => {
            const a = byId(l.source);
            const b = byId(l.target);
            if (!a || !b) return null;
            const active = selected && (l.source === selected || l.target === selected);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            return (
              <g key={i}>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={l.color}
                  strokeOpacity={selected && !active ? 0.15 : 0.55}
                  strokeWidth={1 + l.weight * 5}
                  strokeDasharray={l.dashed ? "6 5" : undefined}
                  strokeLinecap="round"
                />
                <rect x={mx - 15} y={my - 10} width={30} height={16} rx={8} fill="#fff" stroke={l.color} strokeOpacity={0.3} opacity={selected && !active ? 0.2 : 0.95} />
                <text x={mx} y={my + 2} textAnchor="middle" fontSize={10} fontWeight={600} fill={l.color} opacity={selected && !active ? 0.3 : 1}>
                  {l.label}
                </text>
              </g>
            );
          })}

          {nodes.map((n) => {
            const isSel = selected === n.id;
            const isHov = hover === n.id;
            const scale = isSel || isHov ? 1.08 : 1;
            const fill = n.type === "pensioner" ? "url(#vg-pens)" : n.type === "voiceprint" ? "url(#vg-vp)" : n.color;
            return (
              <g
                key={n.id}
                transform={`translate(${n.x} ${n.y}) scale(${scale})`}
                style={{ cursor: "grab" }}
                onPointerDown={onPointerDown(n.id)}
                onPointerEnter={() => setHover(n.id)}
                onPointerLeave={() => setHover(null)}
              >
                {n.type === "voiceprint" && n.active && <circle r={n.r + 8} fill="none" stroke={VIOLET} strokeOpacity={0.25} strokeWidth={2}><animate attributeName="r" values={`${n.r + 4};${n.r + 11};${n.r + 4}`} dur="2.4s" repeatCount="indefinite" /><animate attributeName="stroke-opacity" values="0.3;0.05;0.3" dur="2.4s" repeatCount="indefinite" /></circle>}
                {n.type === "pensioner" && <circle r={n.r + 10} fill={NAVY} opacity={0.08} />}
                <circle r={n.r} fill={fill} stroke="#fff" strokeWidth={2.5} />
                <text textAnchor="middle" y={n.type === "call" ? 1 : -1} fontSize={n.type === "pensioner" ? 12 : 11} fontWeight={600} fill="#fff">
                  {n.type === "pensioner" ? initials(n.label) : n.label.length > 11 ? n.label.slice(0, 10) + "…" : n.label}
                </text>
                {n.type !== "pensioner" && (
                  <text textAnchor="middle" y={n.r + 14} fontSize={10} fontWeight={500} fill="#475569">
                    {n.sub.length > 26 ? n.sub.slice(0, 25) + "…" : n.sub}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
          <Legend color={NAVY} label="Pensioner" />
          <Legend color={VIOLET} label="Voiceprint" />
          <Legend color="#059669" label="Verified" />
          <Legend color="#D97706" label="Review" />
          <Legend color="#E11D48" label="Retry / low" />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        {sel && sel.session ? (
          <CallDetail s={sel.session} />
        ) : sel && sel.type === "voiceprint" ? (
          <div>
            <p className="label mb-1">Voiceprint</p>
            <p className="text-sm font-medium text-slate-900">{sel.label}</p>
            <p className="mt-1 text-xs text-slate-500">{sel.sub}</p>
            <p className="mt-3 text-xs text-slate-600">The reference the pensioner&apos;s live voice is compared against. Each call links here with its cosine-similarity score.</p>
          </div>
        ) : sel ? (
          <div>
            <p className="label mb-1">Pensioner</p>
            <p className="text-sm font-medium text-slate-900">{sel.label}</p>
            <p className="mt-3 text-xs text-slate-600">Every verification call becomes a node, linked to the enrolled voiceprint by how closely the voice matched.</p>
          </div>
        ) : (
          <div className="text-xs text-slate-500">
            <p className="label mb-2 text-slate-600">Voice match graph</p>
            <p>Each call is linked to the enrolled voiceprint. Thicker, greener edges are stronger matches; a thin dashed red edge is a weak or suspicious match.</p>
            <p className="mt-3">Tap a node for details. Drag to rearrange.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function CallDetail({ s }: { s: VerificationSession }) {
  const rows: { k: string; v: number | null }[] = [
    { k: "Voice match", v: s.scores.voice },
    { k: "Liveness", v: s.scores.liveness },
    { k: "Anti-spoof / deepfake", v: s.scores.antispoof },
    { k: "Knowledge", v: s.scores.knowledge },
    { k: "Combined", v: s.scores.combined },
  ];
  return (
    <div>
      <p className="label mb-1">Verification</p>
      <p className={cn("text-sm font-semibold capitalize", s.decision === "verified" ? "text-emerald-700" : s.decision === "review" ? "text-amber-700" : s.decision ? "text-rose-700" : "text-slate-700")}>{s.decision ?? "In progress"}</p>
      <p className="mt-0.5 text-xs text-slate-500">{fmtDateTime(s.started_at)}</p>
      <div className="mt-3 space-y-2">
        {rows.map((r) => (
          <div key={r.k}>
            <div className="mb-0.5 flex justify-between text-[11px]">
              <span className="text-slate-600">{r.k}</span>
              <span className="num text-slate-900">{r.v === null ? "—" : r.v.toFixed(2)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${(r.v ?? 0) * 100}%`, background: r.v === null ? "transparent" : "linear-gradient(135deg,#123368,#1F4E9A)" }} />
            </div>
          </div>
        ))}
      </div>
      {s.reason_codes.length > 0 && <p className="mt-3 text-[11px] text-slate-500">{s.reason_codes.join(" · ")}</p>}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-slate-600 shadow-sm">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
