import { useState, useRef, useEffect, useCallback } from "react";

const DEFAULT_NAMES = [];

function getSegColor(i, total) {
  if (total <= 12) {
    const base = ["#E8864A","#2C2C2C","#C96B30","#383838","#F0984E","#303030","#D4793C","#3E3E3E","#F5A672","#282828","#B85E28","#424242"];
    return base[i % base.length];
  }
  if (i % 2 === 0) {
    const darks = ["#252525","#2E2E2E","#1E1E1E","#333333","#2A2A2A"];
    return darks[(Math.floor(i / 2)) % darks.length];
  } else {
    const hue = 20 + ((i * 7) % 30);
    const sat = 70 + (i % 3) * 8;
    const light = 48 + (i % 4) * 4;
    return `hsl(${hue},${sat}%,${light}%)`;
  }
}

function getLabel(name, segAngleDeg, ctx, maxPx) {
  if (segAngleDeg < 1.5) return "";
  if (segAngleDeg < 3) return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
  let label = name;
  while (ctx.measureText(label).width > maxPx && label.length > 1) label = label.slice(0, -1);
  if (label !== name && label.length > 0) label = label.slice(0, -1) + "…";
  return label;
}

const SZ = 680;

export default function SpinWheel() {
  const [names, setNames] = useState(DEFAULT_NAMES);
  const [winners, setWinners] = useState([]);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [newName, setNewName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [search, setSearch] = useState("");
  const [tooltip, setTooltip] = useState(null);

  const canvasRef = useRef(null);
  const rotationRef = useRef(0);
  const animFrameRef = useRef(null);
  const namesRef = useRef(names);
  const tooltipRef = useRef(null);

  useEffect(() => { namesRef.current = names; }, [names]);

  const drawWheel = useCallback((rot, namesList) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SZ * dpr;
    canvas.height = SZ * dpr;
    canvas.style.width = SZ + "px";
    canvas.style.height = SZ + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const cx = SZ / 2, cy = SZ / 2;
    const outerR = SZ / 2 - 10;
    const wheelR = outerR - 26;

    ctx.clearRect(0, 0, SZ, SZ);

    if (namesList.length === 0) {
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerR);
      bg.addColorStop(0, "#1E1E1E");
      bg.addColorStop(1, "#141414");
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, 2 * Math.PI);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = "#E8864A";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#E8864A";
      ctx.font = "bold 18px 'Arial', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Add names to begin", cx, cy);
      return;
    }

    const n = namesList.length;
    const segAngle = (2 * Math.PI) / n;
    const segAngleDeg = 360 / n;

    // Outer glow
    const glow = ctx.createRadialGradient(cx, cy, outerR - 30, cx, cy, outerR + 16);
    glow.addColorStop(0, "rgba(232,134,74,0)");
    glow.addColorStop(0.6, "rgba(232,134,74,0.13)");
    glow.addColorStop(1, "rgba(232,134,74,0)");
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + 16, 0, 2 * Math.PI);
    ctx.fillStyle = glow;
    ctx.fill();

    // Bezel
    const bezel = ctx.createLinearGradient(0, 0, SZ, SZ);
    bezel.addColorStop(0, "#4A4A4A");
    bezel.addColorStop(0.5, "#252525");
    bezel.addColorStop(1, "#111111");
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, 2 * Math.PI);
    ctx.fillStyle = bezel;
    ctx.fill();
    ctx.strokeStyle = "#E8864A";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Segments
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (let i = 0; i < n; i++) {
      const start = i * segAngle;
      const end = start + segAngle;
      const color = getSegColor(i, n);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, wheelR, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.2)";
      ctx.lineWidth = 0.6;
      ctx.stroke();

      if (segAngleDeg >= 1.5) {
        const mid = start + segAngle / 2;
        ctx.save();
        ctx.rotate(mid);
        const isDark = i % 2 === 0;
        ctx.fillStyle = isDark ? "#FFFFFF" : "#111111";
        ctx.shadowColor = isDark ? "rgba(0,0,0,0.7)" : "rgba(255,255,255,0.2)";
        ctx.shadowBlur = 2;
        const fs = segAngleDeg >= 10 ? 13 : segAngleDeg >= 6 ? 10 : segAngleDeg >= 3 ? 8 : 6;
        ctx.font = `700 ${fs}px 'Arial Narrow','Arial',sans-serif`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        const lbl = getLabel(namesList[i], segAngleDeg, ctx, wheelR - 54);
        if (lbl) ctx.fillText(lbl, wheelR - 15, 0);
        ctx.restore();
      }
    }
    ctx.restore();

    // Bolts
    const bc = 20;
    for (let i = 0; i < bc; i++) {
      const a = (i / bc) * 2 * Math.PI;
      const bx = cx + Math.cos(a) * (outerR - 12);
      const by = cy + Math.sin(a) * (outerR - 12);
      ctx.beginPath();
      ctx.arc(bx, by, 5.5, 0, 2 * Math.PI);
      ctx.fillStyle = "#1A1A1A";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by, 3.5, 0, 2 * Math.PI);
      const bg2 = ctx.createRadialGradient(bx - 1, by - 1, 0, bx, by, 3.5);
      bg2.addColorStop(0, "#F5A672");
      bg2.addColorStop(1, "#B85E28");
      ctx.fillStyle = bg2;
      ctx.fill();
    }

    // Rim
    ctx.beginPath();
    ctx.arc(cx, cy, wheelR + 3, 0, 2 * Math.PI);
    ctx.strokeStyle = "rgba(232,134,74,0.3)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Center hub
    const hub = ctx.createRadialGradient(cx - 9, cy - 9, 0, cx, cy, 44);
    hub.addColorStop(0, "#F5A672");
    hub.addColorStop(0.5, "#E8864A");
    hub.addColorStop(1, "#9A4D1E");
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, 2 * Math.PI);
    ctx.fillStyle = hub;
    ctx.fill();
    ctx.strokeStyle = "#0D0D0D";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, 2 * Math.PI);
    ctx.fillStyle = "#1C1C1C";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 3, 4, 0, 2 * Math.PI);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fill();

    // Pointer
    const py = cy - outerR + 2;
    ctx.beginPath();
    ctx.moveTo(cx, py + 38);
    ctx.lineTo(cx - 16, py);
    ctx.lineTo(cx + 16, py);
    ctx.closePath();
    const ag = ctx.createLinearGradient(cx - 16, py, cx + 16, py + 38);
    ag.addColorStop(0, "#F5A672");
    ag.addColorStop(1, "#C96B30");
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.strokeStyle = "#0D0D0D";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, py + 12);
    ctx.lineTo(cx - 6, py + 4);
    ctx.lineTo(cx + 2, py + 4);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fill();
  }, []);

  useEffect(() => { drawWheel(rotationRef.current, names); }, [drawWheel, names]);

  const handleCanvasMove = useCallback((e) => {
    const n = namesRef.current;
    if (!n.length || n.length <= 25) { setTooltip(null); return; }
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = SZ / rect.width;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleX;
    const cx = SZ / 2, cy = SZ / 2;
    const dx = mx - cx, dy = my - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const outerR = SZ / 2 - 10, wheelR = outerR - 26;
    if (dist < 44 || dist > wheelR) { setTooltip(null); return; }
    const ang = (Math.atan2(dy, dx) - rotationRef.current + 20 * Math.PI) % (2 * Math.PI);
    const idx = Math.floor(ang / ((2 * Math.PI) / n.length)) % n.length;
    setTooltip({ name: n[idx], x: e.clientX, y: e.clientY });
  }, []);

  const spin = () => {
    if (spinning || !names.length) return;
    const cur = namesRef.current;
    const n = cur.length;
    const seg = (2 * Math.PI) / n;
    const winIdx = Math.floor(Math.random() * n);
    const jitter = (Math.random() - 0.5) * seg * 0.55;
    let target = -Math.PI / 2 - winIdx * seg - seg / 2 + jitter;
    const startRot = rotationRef.current;
    const minSpins = (7 + Math.random() * 5) * 2 * Math.PI;
    while (target < startRot + minSpins) target += 2 * Math.PI;

    setSpinning(true);
    setTooltip(null);
    const t0 = performance.now();
    const dur = 4800 + Math.random() * 2000;
    const total = target - startRot;

    const animate = (now) => {
      const t = Math.min((now - t0) / dur, 1);
      const e = 1 - Math.pow(1 - t, 4);
      const cur2 = startRot + total * e;
      rotationRef.current = cur2;
      drawWheel(cur2, namesRef.current);
      if (t < 1) { animFrameRef.current = requestAnimationFrame(animate); return; }
      rotationRef.current = target;
      drawWheel(target, namesRef.current);
      const nn = namesRef.current;
      const seg2 = (2 * Math.PI) / nn.length;
      const ptr = ((-Math.PI / 2 - target) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const idx = Math.floor(ptr / seg2) % nn.length;
      setTimeout(() => {
        const w = nn[idx];
        setWinner(w);
        setWinners(p => [w, ...p]);
        setShowConfetti(true);
        setSpinning(false);
      }, 200);
    };
    animFrameRef.current = requestAnimationFrame(animate);
  };

  const dismissWinner = () => { if (winner) { setNames(p => p.filter(n => n !== winner)); setWinner(null); setShowConfetti(false); } };
  const keepWinner = () => { setWinner(null); setShowConfetti(false); };

  const addName = () => {
    const t = newName.trim();
    if (t && names.length < 130 && !names.includes(t)) { setNames(p => [...p, t]); setNewName(""); }
  };

  const addBulk = () => {
    const lines = bulkText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const unique = [...new Set(lines)].filter(n => !names.includes(n));
    const slots = 130 - names.length;
    setNames(p => [...p, ...unique.slice(0, slots)]);
    setBulkText(""); setShowBulk(false);
  };

  const filtered = names.filter(n => n.toLowerCase().includes(search.toLowerCase()));
  const pct = Math.round((names.length / 130) * 100);

  const Confetti = () => {
    const ps = Array.from({ length: 40 }, (_, i) => ({
      id: i, x: Math.random() * 100, delay: Math.random() * 0.7,
      dur: 1.4 + Math.random() * 1.2,
      color: i % 3 === 0 ? "#E8864A" : i % 3 === 1 ? "#fff" : "#C96B30",
      sz: 5 + Math.random() * 9,
    }));
    return (
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", borderRadius: 24 }}>
        {ps.map(p => (
          <div key={p.id} style={{ position: "absolute", left: `${p.x}%`, top: -12, width: p.sz, height: p.sz, background: p.color, borderRadius: p.id % 4 === 0 ? "50%" : 2, animation: `cf ${p.dur}s ${p.delay}s ease-in forwards` }} />
        ))}
        <style>{`@keyframes cf{0%{transform:translateY(0) rotate(0);opacity:1}100%{transform:translateY(460px) rotate(720deg);opacity:0}}`}</style>
      </div>
    );
  };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#111 0%,#1C1C1C 50%,#151515 100%)", fontFamily: "'Georgia',serif", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", padding: "22px 16px 48px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;600&display=swap');
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:#1a1a1a}::-webkit-scrollbar-thumb{background:#E8864A;border-radius:4px}
        @keyframes fadeInUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
        @keyframes scaleIn{from{opacity:0;transform:scale(0.7)}to{opacity:1;transform:scale(1)}}
        @keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(232,134,74,0.45)}50%{box-shadow:0 0 0 15px rgba(232,134,74,0)}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
        .spin-btn{transition:transform .15s,box-shadow .15s !important}
        .spin-btn:hover:not(:disabled){transform:scale(1.04) !important}
        .spin-btn:active:not(:disabled){transform:scale(0.97) !important}
        .tag:hover{background:#2E2E2E !important}
        .rmv{opacity:0;transition:opacity .15s}
        .tag:hover .rmv{opacity:1}
        input,textarea{outline:none}
        input::placeholder,textarea::placeholder{color:#555}
      `}</style>

      <div style={{ textAlign: "center", marginBottom: 24, animation: "fadeInUp .6s ease" }}>
        <h1 style={{ fontFamily: "'Bebas Neue',serif", fontSize: "clamp(2rem,5vw,3rem)", letterSpacing: ".1em", margin: 0, background: "linear-gradient(90deg,#E8864A,#F5A672,#E8864A)", backgroundSize: "200%", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", animation: "shimmer 3s linear infinite" }}>APEX WHEEL OF FORTUNE</h1>
        <p style={{ color: "#666", fontSize: 12, letterSpacing: ".22em", margin: "4px 0 0", textTransform: "uppercase", fontFamily: "'DM Sans',sans-serif" }}>Spin · Win · Repeat &nbsp;&nbsp;</p>
      </div>

      <div style={{ display: "flex", gap: 28, width: "100%", maxWidth: 1100, alignItems: "flex-start", flexWrap: "wrap", justifyContent: "center" }}>

        {/* Wheel */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, animation: "fadeInUp .7s ease .1s both" }}>
          <div style={{ position: "relative" }}>
            <canvas ref={canvasRef} onMouseMove={handleCanvasMove} onMouseLeave={() => setTooltip(null)}
              style={{ display: "block", width: SZ + "px", height: SZ + "px", maxWidth: "min(680px,94vw)", maxHeight: "min(680px,94vw)", cursor: names.length > 25 ? "crosshair" : "default", filter: "drop-shadow(0 8px 52px rgba(232,134,74,0.2))" }}
            />
            {tooltip && (
              <div style={{ position: "fixed", left: tooltip.x + 14, top: tooltip.y - 16, background: "#1A1A1A", border: "1px solid #E8864A", borderRadius: 8, padding: "5px 13px", fontSize: 13, fontFamily: "'DM Sans',sans-serif", color: "#F5A672", pointerEvents: "none", zIndex: 999, whiteSpace: "nowrap", boxShadow: "0 4px 20px rgba(0,0,0,0.7)" }}>
                {tooltip.name}
              </div>
            )}
          </div>

          {names.length > 25 && <div style={{ fontSize: 11, color: "#4A4A4A", fontFamily: "'DM Sans',sans-serif", letterSpacing: ".05em" }}>Hover the wheel to identify segments</div>}

          {names.length === 0 ? (
            <div style={{ background: "#1E1E1E", border: "1px solid #2A2A2A", borderRadius: 12, padding: "14px 32px", textAlign: "center" }}>
              <div style={{ color: "#E8864A", fontFamily: "'Bebas Neue',serif", fontSize: 20, letterSpacing: ".1em" }}>ADD NAMES TO BEGIN</div>
            </div>
          ) : (
            <button className="spin-btn" onClick={spin} disabled={spinning} style={{ padding: "15px 64px", fontSize: 19, fontFamily: "'Bebas Neue',serif", letterSpacing: ".18em", background: spinning ? "linear-gradient(135deg,#555,#444)" : "linear-gradient(135deg,#E8864A 0%,#C96B30 60%,#B85E28 100%)", color: spinning ? "#888" : "#111", border: "none", borderRadius: 40, cursor: spinning ? "not-allowed" : "pointer", animation: !spinning ? "pulse 2.5s ease infinite" : "none", boxShadow: spinning ? "none" : "0 4px 28px rgba(232,134,74,0.38)" }}>
              {spinning ? "SPINNING…" : "SPIN THE WHEEL"}
            </button>
          )}

          <div style={{ display: "flex", gap: 12, fontFamily: "'DM Sans',sans-serif" }}>
            {[["Remaining", names.length], ["Winners", winners.length], ["Capacity", `${names.length}/130`]].map(([lbl, val]) => (
              <div key={lbl} style={{ textAlign: "center", background: "#1A1A1A", border: "1px solid #272727", borderRadius: 10, padding: "8px 16px" }}>
                <div style={{ fontSize: 20, fontFamily: "'Bebas Neue',serif", color: "#E8864A" }}>{val}</div>
                <div style={{ fontSize: 10, color: "#4A4A4A", letterSpacing: ".1em", textTransform: "uppercase" }}>{lbl}</div>
              </div>
            ))}
          </div>

          <div style={{ width: "100%", maxWidth: 440 }}>
            <div style={{ height: 5, background: "#1A1A1A", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ height: "100%", width: pct + "%", background: pct >= 90 ? "#C96B30" : "#E8864A", borderRadius: 4, transition: "width .4s ease" }} />
            </div>
            <div style={{ textAlign: "right", fontSize: 10, color: "#3A3A3A", fontFamily: "'DM Sans',sans-serif", marginTop: 3 }}>{pct}% capacity used</div>
          </div>
        </div>

        {/* Sidebar */}
        <div style={{ flex: "1 1 300px", maxWidth: 340, display: "flex", flexDirection: "column", gap: 14, animation: "fadeInUp .7s ease .2s both" }}>

          {/* Add */}
          <div style={{ background: "linear-gradient(135deg,#1E1E1E,#222)", border: "1px solid #282828", borderRadius: 16, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: "#E8864A", letterSpacing: ".18em", textTransform: "uppercase", fontFamily: "'DM Sans',sans-serif", fontWeight: 600 }}>Add Participant</div>
              <button onClick={() => setShowBulk(!showBulk)} style={{ background: "none", border: "1px solid #333", borderRadius: 6, color: "#777", fontSize: 11, cursor: "pointer", fontFamily: "'DM Sans',sans-serif", padding: "3px 10px" }}>
                {showBulk ? "Single" : "Bulk Add"}
              </button>
            </div>
            {!showBulk ? (
              <div style={{ display: "flex", gap: 8 }}>
                <input value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => e.key === "Enter" && addName()} onFocus={() => setInputFocused(true)} onBlur={() => setInputFocused(false)}
                  placeholder={names.length >= 130 ? "Wheel is full (130/130)" : "Enter name…"} disabled={names.length >= 130}
                  style={{ flex: 1, background: "#141414", border: `1px solid ${inputFocused ? "#E8864A" : "#282828"}`, borderRadius: 8, padding: "9px 12px", color: "#fff", fontSize: 14, fontFamily: "'DM Sans',sans-serif", transition: "border-color .2s", opacity: names.length >= 130 ? 0.5 : 1 }} />
                <button onClick={addName} disabled={names.length >= 130} style={{ background: names.length >= 130 ? "#2A2A2A" : "linear-gradient(135deg,#E8864A,#C96B30)", border: "none", borderRadius: 8, padding: "9px 16px", color: names.length >= 130 ? "#555" : "#111", fontWeight: 700, fontSize: 18, cursor: names.length >= 130 ? "not-allowed" : "pointer" }}>+</button>
              </div>
            ) : (
              <>
                <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder={"Paste up to 130 names\nOne per line, or comma-separated"} rows={7}
                  style={{ width: "100%", background: "#141414", border: "1px solid #282828", borderRadius: 8, padding: "10px 12px", color: "#fff", fontSize: 13, fontFamily: "'DM Sans',sans-serif", resize: "vertical", lineHeight: 1.65 }} />
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button onClick={addBulk} style={{ flex: 1, background: "linear-gradient(135deg,#E8864A,#C96B30)", border: "none", borderRadius: 8, padding: 10, color: "#111", fontFamily: "'Bebas Neue',serif", fontSize: 15, letterSpacing: ".08em", cursor: "pointer" }}>ADD ALL</button>
                  <button onClick={() => { setBulkText(""); setShowBulk(false); }} style={{ background: "none", border: "1px solid #333", borderRadius: 8, padding: "10px 14px", color: "#666", cursor: "pointer", fontSize: 14 }}>✕</button>
                </div>
                <div style={{ fontSize: 11, color: "#4A4A4A", fontFamily: "'DM Sans',sans-serif", marginTop: 6 }}>
                  {bulkText ? `${bulkText.split(/[\n,]+/).filter(s => s.trim()).length} names detected · ` : ""}
                  {130 - names.length} slots remaining
                </div>
              </>
            )}
          </div>

          {/* List */}
          <div style={{ background: "linear-gradient(135deg,#1E1E1E,#222)", border: "1px solid #282828", borderRadius: 16, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: "#E8864A", letterSpacing: ".18em", textTransform: "uppercase", fontFamily: "'DM Sans',sans-serif", fontWeight: 600 }}>Participants ({names.length})</div>
              {names.length > 0 && <button onClick={() => setNames([])} style={{ background: "none", border: "none", color: "#4A4A4A", fontSize: 11, cursor: "pointer", fontFamily: "'DM Sans',sans-serif", padding: 0 }}>Clear all</button>}
            </div>
            {names.length > 8 && (
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…"
                style={{ width: "100%", background: "#141414", border: "1px solid #282828", borderRadius: 7, padding: "7px 12px", color: "#fff", fontSize: 13, fontFamily: "'DM Sans',sans-serif", marginBottom: 10 }} />
            )}
            <div style={{ maxHeight: 250, overflowY: "auto", display: "flex", flexWrap: "wrap", gap: 5 }}>
              {names.length === 0 ? (
                <div style={{ color: "#3A3A3A", fontSize: 13, fontFamily: "'DM Sans',sans-serif", width: "100%", textAlign: "center", padding: "22px 0" }}>No participants yet</div>
              ) : filtered.length === 0 ? (
                <div style={{ color: "#3A3A3A", fontSize: 13, fontFamily: "'DM Sans',sans-serif", width: "100%", textAlign: "center", padding: "12px 0" }}>No matches</div>
              ) : filtered.map(name => {
                const ri = names.indexOf(name);
                return (
                  <div key={name} className="tag" style={{ display: "flex", alignItems: "center", gap: 5, background: "#232323", border: `1px solid ${ri % 2 === 1 ? "rgba(232,134,74,0.2)" : "#2A2A2A"}`, borderRadius: 20, padding: "3px 10px 3px 10px", fontSize: 12, fontFamily: "'DM Sans',sans-serif", color: "#bbb", cursor: "default" }}>
                    <span style={{ width: 5, height: 5, borderRadius: "50%", background: getSegColor(ri, names.length), flexShrink: 0 }} />
                    <span style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                    <button className="rmv" onClick={() => setNames(p => p.filter(n => n !== name))} style={{ background: "none", border: "none", color: "#555", cursor: "pointer", padding: "0 0 0 2px", fontSize: 14, lineHeight: 1 }}>×</button>
                  </div>
                );
              })}
            </div>
            {filtered.length > 0 && names.length > 8 && <div style={{ fontSize: 11, color: "#3A3A3A", fontFamily: "'DM Sans',sans-serif", marginTop: 8, textAlign: "right" }}>Showing {filtered.length} of {names.length}</div>}
          </div>

          {/* Winners */}
          {winners.length > 0 && (
            <div style={{ background: "linear-gradient(135deg,#1E1E1E,#222)", border: "1px solid #282828", borderRadius: 16, padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: "#E8864A", letterSpacing: ".18em", textTransform: "uppercase", fontFamily: "'DM Sans',sans-serif", fontWeight: 600 }}>🏆 Winners</div>
                <button onClick={() => setWinners([])} style={{ background: "none", border: "none", color: "#4A4A4A", fontSize: 11, cursor: "pointer", fontFamily: "'DM Sans',sans-serif", padding: 0 }}>Clear</button>
              </div>
              <div style={{ maxHeight: 190, overflowY: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
                {winners.map((w, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 10px", background: "#141414", borderRadius: 8, fontFamily: "'DM Sans',sans-serif", fontSize: 13 }}>
                    <span style={{ background: "linear-gradient(135deg,#E8864A,#C96B30)", color: "#111", fontWeight: 700, fontSize: 10, borderRadius: 4, padding: "2px 6px", minWidth: 26, textAlign: "center" }}>#{winners.length - i}</span>
                    <span style={{ color: "#ccc", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {winner && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, backdropFilter: "blur(8px)" }}>
          <div style={{ background: "linear-gradient(145deg,#1E1E1E,#252525)", border: "1.5px solid rgba(232,134,74,0.5)", borderRadius: 24, padding: "44px 52px", textAlign: "center", maxWidth: 420, width: "90%", animation: "scaleIn .35s cubic-bezier(0.175,0.885,0.32,1.275)", boxShadow: "0 0 60px rgba(232,134,74,0.25),0 24px 48px rgba(0,0,0,0.6)", position: "relative", overflow: "hidden" }}>
            {showConfetti && <Confetti />}
            <div style={{ fontSize: 52, marginBottom: 8 }}>🎉</div>
            <div style={{ fontFamily: "'Bebas Neue',serif", fontSize: 12, letterSpacing: ".28em", color: "#E8864A", textTransform: "uppercase", marginBottom: 10 }}>We have a winner!</div>
            <div style={{ fontFamily: "'Bebas Neue',serif", fontSize: "clamp(1.8rem,8vw,3rem)", letterSpacing: ".05em", background: "linear-gradient(135deg,#F5A672,#E8864A,#C96B30)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", lineHeight: 1.1, marginBottom: 6, wordBreak: "break-word" }}>{winner}</div>
            <div style={{ color: "#4A4A4A", fontSize: 13, fontFamily: "'DM Sans',sans-serif", marginBottom: 28 }}>Winner #{winners.length}</div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <button onClick={dismissWinner} style={{ background: "linear-gradient(135deg,#E8864A,#C96B30)", border: "none", borderRadius: 40, padding: "12px 28px", color: "#111", fontFamily: "'Bebas Neue',serif", fontSize: 15, letterSpacing: ".1em", cursor: "pointer", boxShadow: "0 4px 16px rgba(232,134,74,0.35)" }}>REMOVE &amp; CONTINUE</button>
              <button onClick={keepWinner} style={{ background: "transparent", border: "1px solid #333", borderRadius: 40, padding: "12px 28px", color: "#777", fontFamily: "'Bebas Neue',serif", fontSize: 15, letterSpacing: ".1em", cursor: "pointer" }}>KEEP ON WHEEL</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
