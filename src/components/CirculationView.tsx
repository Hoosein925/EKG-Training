import React, { useEffect, useMemo, useRef } from "react";
import { Scenario } from "../data/conductionScenarios";
import { CirculationSummary, getCirculationSummary } from "../data/conductionTreatments";

interface CirculationViewProps {
  scenario: Scenario;
  bpm: number;
  playing: boolean;
  playbackSpeed: number;
  labels: boolean;
  simTimeRef: React.MutableRefObject<number>;
  quiverTimeRef: React.MutableRefObject<number>;
  onBackToHeart: () => void;
}

interface FlowPathSpec {
  id: string;
  kind: "artery" | "vein" | "pulm_art" | "pulm_vein";
  d: string;
  dots: number;
  width: number;
  dotSize?: number;
}

// شبکهٔ تشریحی کامل عروق سرخرگی و سیاهرگی کل بدن (بدون پوست، عضله، عصب یا لنف)
const FLOW_PATHS: FlowPathSpec[] = [
  // قوس آئورت و آئورت سینه‌ای-شکمی
  { id: "aorta_trunk", kind: "artery", d: "M 222 168 C 224 134 214 122 212 132 L 214 326", dots: 8, width: 6.4, dotSize: 2.9 },

  // سرخرگ‌های کاروتید مشترک و داخلی + شاخه‌های مغزی (حلقه ویلیس و شریان مغزی میانی)
  { id: "carotid_r", kind: "artery", d: "M 213 130 C 204 112 200 88 199 58 C 197 46 190 40 185 37", dots: 5, width: 3.1, dotSize: 2.1 },
  { id: "carotid_l", kind: "artery", d: "M 218 130 C 220 110 220 88 221 58 C 223 46 230 40 235 37", dots: 5, width: 3.1, dotSize: 2.1 },

  // شریان‌های اندام فوقانی (ساب‌کلاوین -> بازویی -> رادیال و اولنار)
  { id: "arm_brachial_r", kind: "artery", d: "M 212 133 C 172 130 138 136 126 154 L 106 230", dots: 4, width: 3.0, dotSize: 2.1 },
  { id: "arm_radial_r", kind: "artery", d: "M 106 230 L 85 318 L 76 352", dots: 3, width: 1.9, dotSize: 1.6 },
  { id: "arm_ulnar_r", kind: "artery", d: "M 106 230 L 96 318 L 86 352", dots: 3, width: 1.8, dotSize: 1.5 },

  { id: "arm_brachial_l", kind: "artery", d: "M 220 133 C 252 130 282 136 294 154 L 314 230", dots: 4, width: 3.0, dotSize: 2.1 },
  { id: "arm_radial_l", kind: "artery", d: "M 314 230 L 335 318 L 344 352", dots: 3, width: 1.9, dotSize: 1.6 },
  { id: "arm_ulnar_l", kind: "artery", d: "M 314 230 L 324 318 L 334 352", dots: 3, width: 1.8, dotSize: 1.5 },

  // شریان‌های کلیوی راست و چپ (تغذیهٔ مستقیم کلیه‌ها)
  { id: "renal_art_r", kind: "artery", d: "M 214 278 C 196 278 184 280 172 282", dots: 2, width: 3.2, dotSize: 2.1 },
  { id: "renal_art_l", kind: "artery", d: "M 214 269 C 228 269 238 270 248 272", dots: 2, width: 3.2, dotSize: 2.1 },

  // شریان‌های ایلیاک، فمورال، پوپلیتئال و درشت‌نی (اندام تحتانی)
  { id: "leg_femoral_r", kind: "artery", d: "M 214 326 C 198 346 180 378 172 454 L 166 576 L 158 594", dots: 7, width: 3.6, dotSize: 2.2 },
  { id: "leg_profunda_r", kind: "artery", d: "M 184 362 C 172 384 166 410 163 438", dots: 2, width: 2.0, dotSize: 1.5 },
  { id: "leg_femoral_l", kind: "artery", d: "M 214 326 C 228 346 242 378 248 454 L 254 576 L 262 594", dots: 7, width: 3.6, dotSize: 2.2 },
  { id: "leg_profunda_l", kind: "artery", d: "M 240 362 C 250 384 256 410 258 438", dots: 2, width: 2.0, dotSize: 1.5 },

  // سیاهرگ‌های مغزی و ژوگولار (تخلیهٔ خون از مغز به بزرگ‌سیاهرگ زبرین)
  { id: "jugular_r", kind: "vein", d: "M 190 44 C 191 66 193 92 197 122 L 201 158", dots: 5, width: 3.0, dotSize: 2.0 },
  { id: "jugular_l", kind: "vein", d: "M 230 44 C 228 66 220 92 205 124 L 201 158", dots: 5, width: 3.0, dotSize: 2.0 },

  // سیاهرگ‌های اندام فوقانی (بازگشت به SVC)
  { id: "arm_vein_r", kind: "vein", d: "M 79 350 L 94 232 L 118 150 C 136 130 168 126 199 134", dots: 5, width: 2.8, dotSize: 1.9 },
  { id: "arm_vein_l", kind: "vein", d: "M 341 350 L 326 232 L 302 150 C 282 128 240 126 203 134", dots: 5, width: 2.8, dotSize: 1.9 },

  // سیاهرگ‌های کلیوی راست و چپ (به IVC)
  { id: "renal_vein_r", kind: "vein", d: "M 173 290 C 184 289 191 288 198 287", dots: 2, width: 3.0, dotSize: 2.0 },
  { id: "renal_vein_l", kind: "vein", d: "M 247 280 C 232 279 216 279 198 279", dots: 2, width: 3.0, dotSize: 2.0 },

  // سیاهرگ‌های فمورال/صافن اندام تحتانی و بزرگ‌سیاهرگ زیرین (IVC)
  { id: "leg_vein_r", kind: "vein", d: "M 166 592 L 158 510 L 162 448 C 166 382 182 346 198 326", dots: 6, width: 3.4, dotSize: 2.1 },
  { id: "leg_vein_l", kind: "vein", d: "M 254 592 L 262 510 L 258 448 C 252 382 224 346 198 326", dots: 6, width: 3.4, dotSize: 2.1 },
  { id: "ivc_trunk", kind: "vein", d: "M 198 326 L 200 174", dots: 6, width: 5.8, dotSize: 2.6 },

  // گردش ریوی (بطن راست -> ریه‌ها -> دهلیز چپ)
  { id: "pulm_art_r", kind: "pulm_art", d: "M 207 172 C 198 150 184 146 168 154", dots: 2, width: 3.2, dotSize: 2.0 },
  { id: "pulm_art_l", kind: "pulm_art", d: "M 209 172 C 220 148 238 144 252 154", dots: 2, width: 3.2, dotSize: 2.0 },
  { id: "pulm_vein_r", kind: "pulm_vein", d: "M 168 172 C 186 172 204 166 220 162", dots: 2, width: 2.9, dotSize: 1.9 },
  { id: "pulm_vein_l", kind: "pulm_vein", d: "M 252 172 C 240 168 230 164 222 162", dots: 2, width: 2.9, dotSize: 1.9 },
];

const STATUS_META: Record<
  CirculationSummary["status"],
  { badge: string; cls: string; brainColor: string; brainRim: string; kidneyColor: string; kidneyRim: string; lungColor: string }
> = {
  normal: {
    badge: "گردش خون طبیعی و پایدار",
    cls: "is-normal",
    brainColor: "#fb7185",
    brainRim: "#fecdd3",
    kidneyColor: "#dc2626",
    kidneyRim: "#fca5a5",
    lungColor: "#f472b6",
  },
  mild: {
    badge: "کاهش خفیف یا ناپایداری نسبی پرفیوژن",
    cls: "is-mild",
    brainColor: "#f472b6",
    brainRim: "#fbcfe8",
    kidneyColor: "#ea580c",
    kidneyRim: "#fdba74",
    lungColor: "#e879f9",
  },
  low: {
    badge: "افت واضح خون‌رسانی مغز و کلیه‌ها",
    cls: "is-low",
    brainColor: "#c084fc",
    brainRim: "#d8b4fe",
    kidneyColor: "#b45309",
    kidneyRim: "#fcd34d",
    lungColor: "#a855f7",
  },
  critical: {
    badge: "خطر شوک قلبی — افت شدید پرفیوژن اندام‌ها",
    cls: "is-critical",
    brainColor: "#94a3b8",
    brainRim: "#cbd5e1",
    kidneyColor: "#7c2d12",
    kidneyRim: "#fca5a5",
    lungColor: "#64748b",
  },
  arrest: {
    badge: "توقف گردش خون (ایست قلبی — بدون نبض)",
    cls: "is-arrest",
    brainColor: "#64748b",
    brainRim: "#94a3b8",
    kidneyColor: "#475569",
    kidneyRim: "#94a3b8",
    lungColor: "#475569",
  },
};

export default function CirculationView({
  scenario,
  bpm,
  playing,
  playbackSpeed,
  labels,
  simTimeRef,
  quiverTimeRef,
  onBackToHeart,
}: CirculationViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const summary = useMemo(() => getCirculationSummary(scenario.id, bpm), [scenario.id, bpm]);
  const meta = STATUS_META[summary.status];

  const scenarioRef = useRef(scenario);
  const bpmRef = useRef(bpm);
  const playingRef = useRef(playing);
  const speedRef = useRef(playbackSpeed);
  const summaryRef = useRef(summary);

  scenarioRef.current = scenario;
  bpmRef.current = bpm;
  playingRef.current = playing;
  speedRef.current = playbackSpeed;
  summaryRef.current = summary;

  const flowPhaseRef = useRef<number>(0);
  const velocityRef = useRef<number>(summary.flowBase);
  const needsCircDrawRef = useRef<boolean>(true);
  needsCircDrawRef.current = true;

  const dotCounts = useMemo(
    () =>
      FLOW_PATHS.map((fp) => ({
        spec: fp,
        indices: Array.from({ length: fp.dots }, (_, i) => i),
      })),
    []
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const LUT_STEPS = 80;
    const pathCache = FLOW_PATHS.map((fp) => {
      const pathEl = svg.querySelector<SVGPathElement>(`[data-circ-path="${fp.id}"]`);
      const len = pathEl ? pathEl.getTotalLength() : 0;
      const lut = new Float32Array((LUT_STEPS + 1) * 2);
      if (pathEl && len > 0) {
        for (let i = 0; i <= LUT_STEPS; i++) {
          const pt = pathEl.getPointAtLength((i / LUT_STEPS) * len);
          lut[i * 2] = pt.x;
          lut[i * 2 + 1] = pt.y;
        }
      }
      const dots = Array.from({ length: fp.dots }, (_, i) =>
        svg.querySelector<SVGCircleElement>(`[data-circ-dot="${fp.id}-${i}"]`)
      );
      return { spec: fp, len, lut, dots };
    });

    const miniAtria = svg.querySelector<SVGGElement>('[data-mini="atria"]');
    const miniVent = svg.querySelector<SVGGElement>('[data-mini="vent"]');
    const miniSpark = svg.querySelector<SVGCircleElement>('[data-mini="pea-spark"]');
    const stasisSwirl = svg.querySelector<SVGGElement>('[data-mini="stasis"]');
    const pulseRing = svg.querySelector<SVGCircleElement>('[data-mini="pulse-ring"]');
    const pulseWaveAorta = svg.querySelector<SVGPathElement>('[data-mini="aorta-wave"]');

    const getVentPulse = (sc: Scenario, tau: number): number => {
      if (sc.id === "vfib" || sc.id === "torsades" || sc.id === "pea") return 0;
      const vActs = sc.acts.filter((a) => a.r === "LV" || a.r === "RV");
      const loop = sc.loop;
      let best = 0;
      for (const a of vActs) {
        let u = tau - (a.t0 + 0.02);
        if (u < 0) u += loop;
        if (u < 0 || u >= 0.3) continue;
        const p = u / 0.3;
        const shape = p < 0.32 ? Math.sin((p / 0.32) * Math.PI * 0.5) : 0.5 * (1 + Math.cos(((p - 0.32) / 0.68) * Math.PI));
        if (shape > best) best = shape;
      }
      return best;
    };

    const getAtrialPulse = (sc: Scenario, tau: number): number => {
      if (sc.id === "afib" || sc.id === "aflutter" || sc.id === "pea") return 0;
      const aActs = sc.acts.filter((a) => a.r === "RA" || a.r === "LA");
      const loop = sc.loop;
      let best = 0;
      for (const a of aActs) {
        let u = tau - (a.t0 + 0.015);
        if (u < 0) u += loop;
        if (u < 0 || u >= 0.2) continue;
        const p = u / 0.2;
        const shape = Math.sin(p * Math.PI);
        if (shape > best) best = shape;
      }
      return best;
    };

    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;

      if (!playingRef.current && !needsCircDrawRef.current) {
        raf = requestAnimationFrame(frame);
        return;
      }
      needsCircDrawRef.current = false;

      const scLive = scenarioRef.current;
      const sumLive = summaryRef.current;
      const speedLive = speedRef.current;
      const tQuiv = quiverTimeRef.current;
      const tau = ((simTimeRef.current % scLive.loop) + scLive.loop) % scLive.loop;

      const vPulse = getVentPulse(scLive, tau);
      const aPulse = getAtrialPulse(scLive, tau);

      // انیمیشن قلب مینیاتوری مرکز قفسه سینه هم‌گام با ریتم
      if (miniAtria) {
        if (scLive.id === "afib" || scLive.id === "aflutter") {
          const jx = 0.7 * Math.sin(tQuiv * 58);
          const jy = 0.6 * Math.cos(tQuiv * 64);
          miniAtria.setAttribute("transform", `translate(${jx.toFixed(2)} ${jy.toFixed(2)})`);
        } else if (aPulse > 0.02) {
          const s = 1 - 0.14 * aPulse;
          miniAtria.setAttribute("transform", `translate(212 162) scale(${s.toFixed(3)}) translate(-212 -162)`);
        } else {
          miniAtria.removeAttribute("transform");
        }
      }

      if (miniVent) {
        if (scLive.id === "vfib" || scLive.id === "torsades") {
          const jx = 0.9 * Math.sin(tQuiv * 64);
          const jy = 0.75 * Math.cos(tQuiv * 71);
          miniVent.setAttribute("transform", `translate(${jx.toFixed(2)} ${jy.toFixed(2)})`);
        } else if (vPulse > 0.02) {
          const s = 1 - (scLive.id === "vtach" ? 0.07 : 0.2) * vPulse;
          miniVent.setAttribute("transform", `translate(215 180) scale(${s.toFixed(3)}) translate(-215 -180)`);
        } else {
          miniVent.removeAttribute("transform");
        }
      }

      // جرقهٔ الکتریکی بدون انقباض در PEA
      if (miniSpark) {
        if (scLive.id === "pea") {
          const elecHit = scLive.acts.some((a) => {
            if (a.r !== "LV") return false;
            let u = tau - a.t0;
            if (u < 0) u += scLive.loop;
            return u >= 0 && u < 0.22;
          });
          miniSpark.setAttribute("opacity", elecHit ? "0.95" : "0.14");
        } else {
          miniSpark.setAttribute("opacity", "0");
        }
      }

      // گرداب ایستایی خون و ریسک لخته در دهلیز چپ (AFib / فلاتر)
      if (stasisSwirl) {
        if (sumLive.atrialStasis) {
          const deg = (tQuiv * 145) % 360;
          stasisSwirl.setAttribute("opacity", "0.92");
          stasisSwirl.setAttribute("transform", `rotate(${deg.toFixed(1)} 223 160)`);
        } else {
          stasisSwirl.setAttribute("opacity", "0");
        }
      }

      // موج فشار سیستولیک در ریشه و تنهٔ آئورت
      if (pulseRing) {
        if (sumLive.flowBase > 0 && vPulse > 0.08) {
          const r = 7 + vPulse * 16 * sumLive.pulseStrength;
          pulseRing.setAttribute("r", r.toFixed(1));
          pulseRing.setAttribute("opacity", ((1 - vPulse * 0.45) * 0.65 * sumLive.pulseStrength).toFixed(2));
        } else {
          pulseRing.setAttribute("opacity", "0");
        }
      }

      if (pulseWaveAorta) {
        if (sumLive.flowBase > 0 && vPulse > 0.05) {
          pulseWaveAorta.setAttribute("stroke-opacity", (0.28 + 0.52 * vPulse * sumLive.pulseStrength).toFixed(2));
        } else {
          pulseWaveAorta.setAttribute("stroke-opacity", "0");
        }
      }

      // انتگرال‌گیر سرعت جریان خون هم‌گام با پمپاژ قلب
      if (playingRef.current) {
        if (sumLive.flowBase === 0) {
          velocityRef.current = 0;
        } else {
          const systolicBoost = vPulse * 0.96 * sumLive.pulseStrength;
          const targetVel = sumLive.flowBase * 0.46 + systolicBoost * (0.45 + Math.min(1.3, bpmRef.current / 90) * 0.45);
          velocityRef.current += (targetVel - velocityRef.current) * Math.min(1, dt * 10);
          flowPhaseRef.current = (flowPhaseRef.current + velocityRef.current * dt * Math.max(0.35, speedLive)) % 1;
        }
      }

      const phase = flowPhaseRef.current;
      const isArrest = sumLive.flowBase === 0;
      const dotOpacity = isArrest ? "0.26" : sumLive.status === "critical" ? "0.7" : "0.96";
      const isVFibLike = scLive.id === "vfib" || scLive.id === "torsades";

      for (const item of pathCache) {
        if (item.len <= 0) continue;
        const count = item.dots.length;
        const lut = item.lut;
        for (let i = 0; i < count; i++) {
          const dot = item.dots[i];
          if (!dot) continue;
          const u = (phase + i / count) % 1;
          const f = u * LUT_STEPS;
          const idx = Math.min(LUT_STEPS - 1, f | 0);
          const frac = f - idx;
          const i0 = idx * 2;
          const ptx = lut[i0] + (lut[i0 + 2] - lut[i0]) * frac;
          const pty = lut[i0 + 1] + (lut[i0 + 3] - lut[i0 + 1]) * frac;
          const jitter = isVFibLike ? Math.sin(tQuiv * 42 + i * 1.9) * 0.85 : 0;
          dot.setAttribute("cx", (ptx + jitter).toFixed(1));
          dot.setAttribute("cy", (pty + jitter).toFixed(1));
          dot.setAttribute("opacity", dotOpacity);
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [dotCounts, quiverTimeRef, simTimeRef]);

  return (
    <div className="cs-circ-container">
      <div className="cs-circ-top-bar">
        <span className={`cs-circ-status ${meta.cls}`}>
          <span className="cs-circ-status-mark" aria-hidden="true" />
          {meta.badge}
        </span>
        <button type="button" className="cs-circ-back-btn" onClick={onBackToHeart}>
          بازگشت به نمای قلب
        </button>
      </div>

      <div className="cs-heart-wrap cs-circ-wrap" dir="ltr">
        <svg
          ref={svgRef}
          className="cs-heart cs-circ-svg"
          viewBox="0 0 420 620"
          role="img"
          aria-label={`گردش خون کل بدن در ریتم ${scenario.fa}`}
        >
          <defs>
            <radialGradient id="circ-bg" cx="50%" cy="38%" r="68%">
              <stop offset="0%" stopColor="#14264a" />
              <stop offset="55%" stopColor="#0b152b" />
              <stop offset="100%" stopColor="#050a14" />
            </radialGradient>

            {/* هالهٔ حجمی شفاف بدن بدون پوست یا عضله */}
            <radialGradient id="circ-body-vol" cx="50%" cy="34%" r="62%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.11" />
              <stop offset="60%" stopColor="#1e293b" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.44" />
            </radialGradient>

            <linearGradient id="circ-body-rim" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
              <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.48" />
            </linearGradient>

            <radialGradient id="circ-brain-grad" cx="50%" cy="42%" r="58%">
              <stop offset="0%" stopColor={meta.brainRim} stopOpacity="0.88" />
              <stop offset="65%" stopColor={meta.brainColor} stopOpacity="0.72" />
              <stop offset="100%" stopColor={meta.brainColor} stopOpacity="0.38" />
            </radialGradient>

            <radialGradient id="circ-kidney-grad" cx="45%" cy="45%" r="62%">
              <stop offset="0%" stopColor={meta.kidneyRim} stopOpacity="0.85" />
              <stop offset="58%" stopColor={meta.kidneyColor} stopOpacity="0.85" />
              <stop offset="100%" stopColor="#450a0a" stopOpacity="0.85" />
            </radialGradient>

            <radialGradient id="circ-lung-grad" cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor={meta.lungColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={meta.lungColor} stopOpacity="0.08" />
            </radialGradient>

            <pattern id="circ-scan-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#38bdf8" strokeOpacity="0.065" strokeWidth="0.7" />
            </pattern>

            <filter id="circ-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.9" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="circ-soft-aura" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

          <rect x="0" y="0" width="420" height="620" fill="url(#circ-bg)" />
          <rect x="0" y="0" width="420" height="620" fill="url(#circ-scan-grid)" />

          {/* هالهٔ عمقی پشت آدمک پزشکی */}
          <ellipse cx="210" cy="240" rx="120" ry="200" fill="#1e3a8a" fillOpacity="0.16" filter="url(#circ-soft-aura)" />

          {/* سیلوئت گرافیکی و خوش‌فرم بدن انسان (صرفاً قاب هندسی شفاف؛ بدون پوست، عضله، عصب یا لنف) */}
          <g>
            {/* لایه بیرونی نورانی کانتور بدن */}
            <path
              d="M 210 15
                 C 234 15 247 32 246 56
                 C 245 72 238 86 229 94
                 C 227 103 227 110 232 114
                 C 256 121 288 128 302 146
                 C 309 156 314 176 320 202
                 L 334 268 L 350 332
                 C 355 347 356 362 348 369
                 C 343 374 336 370 334 358
                 L 330 340 L 314 276 L 296 206 L 284 176
                 C 281 198 279 224 274 248
                 C 268 272 269 292 276 316
                 C 282 338 282 360 276 388
                 L 270 446 C 272 478 270 512 264 548
                 L 262 586 C 266 594 274 600 264 605
                 C 254 609 242 606 240 594
                 L 240 550 C 236 516 235 480 237 450
                 L 228 386 C 223 368 216 364 210 364
                 C 204 364 197 368 192 386
                 L 183 450 C 185 480 184 516 180 550
                 L 180 594 C 178 606 166 609 156 605
                 C 146 600 154 594 158 586
                 L 156 548 C 150 512 148 478 150 446
                 L 144 388 C 138 360 138 338 144 316
                 C 151 292 152 272 146 248
                 C 141 224 139 198 136 176
                 L 124 206 L 106 276 L 90 340
                 L 86 358 C 84 370 77 374 72 369
                 C 64 362 65 347 70 332
                 L 86 268 L 100 202
                 C 106 176 111 156 118 146
                 C 132 128 164 121 188 114
                 C 193 110 193 103 191 94
                 C 182 86 175 72 174 56
                 C 173 32 186 15 210 15 Z"
              fill="url(#circ-body-vol)"
              stroke="url(#circ-body-rim)"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* خطوط راهنمای ظریف شانه و لگن برای تناسب گرافیکی */}
            <path
              d="M 184 124 Q 210 132 236 124 M 154 328 Q 210 346 266 328"
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.16"
              strokeWidth="1.1"
              strokeDasharray="3 4"
            />
          </g>

          {/* ۱) مغز (جزئیات دو نیم‌کره، مخچه، چین‌های قشری و شبکهٔ عروقی مغز) */}
          <g>
            <ellipse
              cx="210"
              cy="49"
              rx="34"
              ry="28"
              fill={meta.brainColor}
              fillOpacity={summary.status === "arrest" ? 0.14 : 0.25}
              filter="url(#circ-soft-aura)"
            />
            {/* ساقهٔ مغز و مخچه */}
            <path
              d="M 196 68 C 198 78 205 83 210 83 C 215 83 222 78 224 68 Z"
              fill={meta.brainColor}
              fillOpacity={summary.status === "arrest" ? 0.28 : 0.48}
              stroke={meta.brainRim}
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            {/* نیم‌کره راست مغز */}
            <path
              d="M 209 23 C 190 23 178 35 178 51 C 178 64 188 73 203 73 C 207 73 209 70 209 67 Z"
              fill="url(#circ-brain-grad)"
              stroke={meta.brainRim}
              strokeOpacity="0.78"
              strokeWidth="1.25"
            />
            {/* نیم‌کره چپ مغز */}
            <path
              d="M 211 23 C 230 23 242 35 242 51 C 242 64 232 73 217 73 C 213 73 211 70 211 67 Z"
              fill="url(#circ-brain-grad)"
              stroke={meta.brainRim}
              strokeOpacity="0.78"
              strokeWidth="1.25"
            />
            {/* شیارهای تشریحی قشر مغز */}
            <g fill="none" stroke="#fff1f2" strokeOpacity="0.46" strokeWidth="1.15" strokeLinecap="round">
              <path d="M 185 40 Q 194 33 203 40" />
              <path d="M 183 52 Q 193 47 204 54" />
              <path d="M 187 63 Q 196 59 204 64" />
              <path d="M 235 40 Q 226 33 217 40" />
              <path d="M 237 52 Q 227 47 216 54" />
              <path d="M 233 63 Q 224 59 216 64" />
            </g>
            {/* مویرگ‌های سرخرگی مغز */}
            <g fill="none" stroke="#fecdd3" strokeOpacity={summary.status === "arrest" ? 0.25 : 0.65} strokeWidth="1.1" strokeLinecap="round">
              <path d="M 199 58 C 194 48 188 45 184 48" />
              <path d="M 199 54 C 200 42 197 34 193 30" />
              <path d="M 221 58 C 226 48 232 45 236 48" />
              <path d="M 221 54 C 220 42 223 34 227 30" />
            </g>
          </g>

          {/* ۲) ریه‌ها (تفکیک لب‌ها + درخت عروقی ریوی برای تبادل گاز) */}
          <g>
            {/* ریه راست (سه لبه) */}
            <path
              d="M 195 132 C 170 132 152 150 148 184 C 145 204 156 216 177 212 C 189 209 196 196 195 174 Z"
              fill="url(#circ-lung-grad)"
              stroke={meta.lungColor}
              strokeOpacity="0.58"
              strokeWidth="1.35"
            />
            <path
              d="M 155 174 Q 174 179 192 172 M 151 193 Q 170 198 189 194"
              fill="none"
              stroke={meta.lungColor}
              strokeOpacity="0.32"
              strokeWidth="1"
            />
            {/* ریه چپ (بریدگی قلبی + دو لبه) */}
            <path
              d="M 225 132 C 250 132 268 150 272 184 C 275 204 264 216 243 212 C 234 209 229 202 227 190 C 231 178 228 166 225 156 Z"
              fill="url(#circ-lung-grad)"
              stroke={meta.lungColor}
              strokeOpacity="0.58"
              strokeWidth="1.35"
            />
            <path
              d="M 266 178 Q 248 183 230 176"
              fill="none"
              stroke={meta.lungColor}
              strokeOpacity="0.32"
              strokeWidth="1"
            />
            {/* انشعابات ریز مویرگی داخل ریه‌ها */}
            <g fill="none" strokeWidth="1.15" strokeLinecap="round" opacity="0.65">
              <path d="M 168 154 L 158 148 M 168 154 L 156 164 M 168 172 L 155 186 M 168 172 L 164 198" stroke="#c084fc" />
              <path d="M 252 154 L 262 148 M 252 154 L 264 164 M 252 172 L 265 186 M 252 172 L 256 198" stroke="#c084fc" />
            </g>
          </g>

          {/* ۳) کلیه‌ها (برجسته، با قشر، هرم‌های کلیوی، لگنچه و مویرگ‌های داخل کلیه) */}
          <g>
            {/* هاله پرفیوژن دو کلیه */}
            <ellipse
              cx="162"
              cy="284"
              rx="20"
              ry="28"
              fill={meta.kidneyColor}
              fillOpacity={summary.status === "arrest" ? 0.14 : 0.25}
              filter="url(#circ-glow)"
            />
            <ellipse
              cx="258"
              cy="274"
              rx="20"
              ry="28"
              fill={meta.kidneyColor}
              fillOpacity={summary.status === "arrest" ? 0.14 : 0.25}
              filter="url(#circ-glow)"
            />

            {/* کلیه راست (کمی پایین‌تر در سمت چپ تصویر) */}
            <path
              d="M 173 272 C 170 258 152 258 147 276 C 143 292 150 308 165 309 C 174 309 177 299 172 292 C 167 286 168 280 173 277 Z"
              fill="url(#circ-kidney-grad)"
              stroke={meta.kidneyRim}
              strokeOpacity="0.88"
              strokeWidth="1.5"
            />
            {/* قشر و هرم‌های داخل کلیه راست + شبکه شریانی کلیوی */}
            <g fill="none" strokeLinecap="round" opacity={summary.status === "arrest" ? 0.3 : 0.78}>
              <path d="M 172 282 L 158 273 M 172 282 L 154 284 M 172 282 L 159 297" stroke="#fecdd3" strokeWidth="1.25" />
              <path d="M 173 290 L 160 288 M 173 290 L 163 301" stroke="#93c5fd" strokeWidth="1.15" />
            </g>

            {/* کلیه چپ (کمی بالاتر در سمت راست تصویر) */}
            <path
              d="M 247 262 C 250 248 268 248 273 266 C 277 282 270 298 255 299 C 246 299 243 289 248 282 C 253 276 252 270 247 267 Z"
              fill="url(#circ-kidney-grad)"
              stroke={meta.kidneyRim}
              strokeOpacity="0.88"
              strokeWidth="1.5"
            />
            {/* شبکه عروقی داخل کلیه چپ */}
            <g fill="none" strokeLinecap="round" opacity={summary.status === "arrest" ? 0.3 : 0.78}>
              <path d="M 248 272 L 262 263 M 248 272 L 266 274 M 248 272 L 261 287" stroke="#fecdd3" strokeWidth="1.25" />
              <path d="M 247 280 L 260 278 M 247 280 L 257 291" stroke="#93c5fd" strokeWidth="1.15" />
            </g>
          </g>

          {/* ۴) انشعابات ظریف انتهایی دست‌ها، پاها و مزانتریک */}
          <g fill="none" strokeLinecap="round" opacity={summary.status === "arrest" ? 0.32 : 0.65}>
            {/* قوس کف دستی (Palmar Arch) */}
            <path d="M 76 352 Q 81 360 86 352" stroke="#ef4444" strokeWidth="1.4" />
            <path d="M 344 352 Q 339 360 334 352" stroke="#ef4444" strokeWidth="1.4" />
            {/* انشعابات قوس کف پایی (Plantar Arch) */}
            <path d="M 158 594 Q 162 600 168 594" stroke="#ef4444" strokeWidth="1.6" />
            <path d="M 262 594 Q 258 600 252 594" stroke="#ef4444" strokeWidth="1.6" />
            {/* شاخهٔ ظریف تنهٔ سلیاک / مزانتریک روی آئورت شکمی */}
            <path d="M 214 238 C 224 238 232 242 236 248" stroke="#ef4444" strokeWidth="1.7" />
            <path d="M 214 246 C 204 248 198 252 195 256" stroke="#ef4444" strokeWidth="1.5" />
          </g>

          {/* ۵) درخت کامل عروق اصلی سرخرگی و سیاهرگی */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {FLOW_PATHS.map((fp) => {
              const baseStroke =
                fp.kind === "artery"
                  ? "#991b1b"
                  : fp.kind === "vein"
                  ? "#1e40af"
                  : fp.kind === "pulm_art"
                  ? "#3730a3"
                  : "#9f1239";
              const coreStroke =
                fp.kind === "artery"
                  ? "#ef4444"
                  : fp.kind === "vein"
                  ? "#3b82f6"
                  : fp.kind === "pulm_art"
                  ? "#6366f1"
                  : "#fb7185";
              const sheenStroke =
                fp.kind === "artery"
                  ? "#fca5a5"
                  : fp.kind === "vein"
                  ? "#93c5fd"
                  : fp.kind === "pulm_art"
                  ? "#a5b4fc"
                  : "#fecdd3";
              return (
                <React.Fragment key={fp.id}>
                  <path
                    d={fp.d}
                    stroke={baseStroke}
                    strokeOpacity={summary.status === "arrest" ? 0.45 : 0.72}
                    strokeWidth={fp.width + 2.4}
                  />
                  <path
                    data-circ-path={fp.id}
                    d={fp.d}
                    stroke={coreStroke}
                    strokeOpacity={summary.status === "arrest" ? 0.38 : 0.9}
                    strokeWidth={fp.width}
                  />
                  <path
                    d={fp.d}
                    stroke={sheenStroke}
                    strokeOpacity={summary.status === "arrest" ? 0.1 : 0.28}
                    strokeWidth={Math.max(0.7, fp.width * 0.26)}
                  />
                </React.Fragment>
              );
            })}

            {/* درخشش موج فشار سیستولیک در امتداد آئورت */}
            <path
              data-mini="aorta-wave"
              d="M 222 168 C 224 134 214 122 212 132 L 214 326"
              stroke="#fecdd3"
              strokeWidth="3.2"
              strokeOpacity="0"
              filter="url(#circ-glow)"
            />
          </g>

          {/* ۶) قلب تشریحی چهارحفره‌ای در مرکز قفسه سینه */}
          <g>
            <circle
              data-mini="pulse-ring"
              cx="216"
              cy="146"
              r="8"
              fill="none"
              stroke="#fecdd3"
              strokeWidth="2.4"
              opacity="0"
            />
            <g data-mini="atria">
              <path
                d="M 192 164 C 192 153 200 148 210 150 L 211 169 L 195 170 Z"
                fill="#2563eb"
                stroke="#93c5fd"
                strokeWidth="1.25"
              />
              <path
                d="M 213 150 C 224 148 234 154 234 164 L 231 170 L 213 169 Z"
                fill="#dc2626"
                stroke="#fda4af"
                strokeWidth="1.25"
              />
            </g>
            <g data-mini="vent">
              <path
                d="M 194 170 L 213 170 L 216 202 C 201 195 193 182 194 170 Z"
                fill="#1d4ed8"
                stroke="#93c5fd"
                strokeWidth="1.25"
              />
              <path
                d="M 214 170 L 234 170 C 236 184 230 198 218 204 Z"
                fill="#b91c1c"
                stroke="#fda4af"
                strokeWidth="1.25"
              />
              {/* عروق کرونری سطح قلب */}
              <path
                d="M 214 172 C 216 184 218 194 218 201 M 215 178 C 224 182 229 188 230 193"
                fill="none"
                stroke="#fecdd3"
                strokeOpacity="0.55"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
            </g>

            {/* گرداب ایستایی خون و خطر لخته در دهلیز چپ (AFib / فلاتر) */}
            <g data-mini="stasis" opacity="0">
              <circle cx="223" cy="160" r="7" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="5 3" />
              <circle cx="223" cy="160" r="2.4" fill="#fde047" />
            </g>

            {/* جرقهٔ الکتریکی بدون انقباض در PEA */}
            <circle data-mini="pea-spark" cx="215" cy="176" r="11" fill="#facc15" opacity="0" filter="url(#circ-glow)" />
          </g>

          {/* ۷) گلبول‌های متحرک خون هم‌گام با سیستول بطن */}
          <g filter="url(#circ-glow)">
            {dotCounts.map(({ spec, indices }) => {
              const fill =
                spec.kind === "artery" || spec.kind === "pulm_vein"
                  ? "#ffe4e6"
                  : spec.kind === "pulm_art"
                  ? "#c7d2fe"
                  : "#bae6fd";
              const r = spec.dotSize ?? 2.1;
              return indices.map((i) => (
                <circle
                  key={`${spec.id}-${i}`}
                  data-circ-dot={`${spec.id}-${i}`}
                  cx="0"
                  cy="0"
                  r={r}
                  fill={fill}
                  opacity="0"
                />
              ));
            })}
          </g>

          {/* ۸) برچسب‌های تشریحی با خطوط راهنمای تمیز */}
          {labels && (
            <g className="cs-labels">
              <g stroke="#94a3b8" strokeOpacity="0.65" strokeWidth="1">
                <line x1="242" y1="45" x2="274" y2="41" />
                <line x1="196" y1="104" x2="152" y2="104" />
                <line x1="266" y1="168" x2="306" y2="162" />
                <line x1="154" y1="168" x2="114" y2="162" />
                <line x1="234" y1="194" x2="286" y2="210" />
                <line x1="215" y1="226" x2="286" y2="232" />
                <line x1="197" y1="226" x2="132" y2="232" />
                <line x1="146" y1="286" x2="114" y2="294" />
                <line x1="274" y1="276" x2="308" y2="280" />
                <line x1="329" y1="284" x2="356" y2="284" />
                <line x1="252" y1="472" x2="292" y2="472" />
                <line x1="160" y1="472" x2="122" y2="472" />
              </g>
              <text x="280" y="44" textAnchor="start">مغز</text>
              <text x="146" y="107" textAnchor="end">کاروتید</text>
              <text x="312" y="165" textAnchor="start">ریه چپ</text>
              <text x="108" y="165" textAnchor="end">ریه راست</text>
              <text x="292" y="213" textAnchor="start">قلب</text>
              <text x="292" y="235" textAnchor="start">آئورت</text>
              <text x="126" y="235" textAnchor="end">بزرگ‌سیاهرگ</text>
              <text x="108" y="297" textAnchor="end">کلیه راست</text>
              <text x="314" y="283" textAnchor="start">کلیه چپ</text>
              <text x="362" y="287" textAnchor="start">رادیال</text>
              <text x="298" y="475" textAnchor="start">شریان فمورال</text>
              <text x="116" y="475" textAnchor="end">ورید فمورال</text>
            </g>
          )}
        </svg>
      </div>

      {/* راهنمای رنگی سرخرگ و سیاهرگ */}
      <div className="cs-circ-legend">
        <span><i style={{ background: "#ef4444" }} /> سرخرگ (خون اکسیژن‌دار به مغز، کلیه‌ها و بدن)</span>
        <span><i style={{ background: "#3b82f6" }} /> سیاهرگ (بازگشت به قلب و ریه‌ها)</span>
        {summary.atrialStasis && (
          <span><i style={{ background: "#fbbf24" }} /> ایستایی خون دهلیزی (ریسک لخته)</span>
        )}
      </div>

      {/* شاخص‌های همودینامیک هم‌زمان */}
      <div className="cs-circ-metrics" aria-label="اثر ریتم بر خون‌رسانی اندام‌ها">
        <div className="cs-circ-metric">
          <span className="cs-circ-metric-k">برون‌ده مؤثر قلب</span>
          <strong className={`cs-circ-metric-v ${meta.cls}`}>{summary.coLabel}</strong>
        </div>
        <div className="cs-circ-metric">
          <span className="cs-circ-metric-k">خون‌رسانی مغز</span>
          <strong className={`cs-circ-metric-v ${meta.cls}`}>{summary.brainLabel}</strong>
        </div>
        <div className="cs-circ-metric">
          <span className="cs-circ-metric-k">خون‌رسانی کلیه‌ها</span>
          <strong className={`cs-circ-metric-v ${meta.cls}`}>{summary.kidneyLabel}</strong>
        </div>
        <div className="cs-circ-metric">
          <span className="cs-circ-metric-k">وضعیت موج نبض</span>
          <strong className="cs-circ-metric-v">{summary.pulseLabel}</strong>
        </div>
      </div>

      <p className="cs-circ-explain">{summary.explanation}</p>
    </div>
  );
}
