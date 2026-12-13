import React, { useEffect, useMemo, useRef, useState } from "react";
import "./conduction.css";
import { SCENARIOS, GROUPS, Scenario, ScenarioGroup, Region, SegTone } from "../data/conductionScenarios";
import {
  HemodynamicStability,
  TREATMENT_PLANS,
  TreatmentOption,
} from "../data/conductionTreatments";
import CirculationView from "./CirculationView";

/* ------------------------------------------------------------------ */
/*  هندسهٔ تشریحی قلب (نمای روبرو؛ سمت راست بیمار در سمت چپ تصویر)      */
/*  viewBox: 0 0 420 460                                               */
/* ------------------------------------------------------------------ */

// کانتور برون‌شامه‌ای (اپی‌کارد) برای نمایش ضخامت واقعی دیوارهٔ میوکارد
const OUTER_HEART =
  "M 96 76 C 72 94 68 148 76 190 C 70 258 106 364 236 426 C 254 434 268 424 282 410 C 344 352 364 268 344 192 C 350 144 342 86 298 68 C 254 52 214 66 204 72 C 182 60 124 56 96 76 Z";

const CHAMBERS: Record<Region, string> = {
  RA: "M 82 126 C 78 92 104 72 138 74 L 198 82 L 198 188 L 106 188 C 88 176 82 154 82 126 Z",
  LA: "M 214 82 C 254 70 318 82 332 118 C 340 150 326 178 302 188 L 214 188 Z",
  RV: "M 102 204 L 198 202 C 202 270 212 340 230 398 C 148 360 100 284 102 204 Z",
  LV: "M 224 202 L 322 204 C 338 276 312 356 248 402 C 232 342 224 270 224 202 Z",
};

// ناحیهٔ انتشار موج میوکاردی (حفره + بخشی از دیوارهٔ عضلانی)
const WAVE_CLIPS: Record<Region, string> = {
  RA: "M 74 124 C 70 86 100 66 138 68 L 204 78 L 204 192 L 100 192 C 80 178 74 154 74 124 Z",
  LA: "M 208 78 C 254 64 326 76 340 116 C 348 150 334 182 308 192 L 208 192 Z",
  RV: "M 88 198 L 212 196 C 216 270 226 344 242 412 C 142 368 84 286 88 198 Z",
  LV: "M 210 196 L 340 198 C 358 278 326 368 250 416 C 228 348 214 270 210 196 Z",
};

const BBOX: Record<Region, [number, number, number, number]> = {
  RA: [80, 72, 200, 190],
  LA: [212, 72, 336, 190],
  RV: [96, 200, 234, 404],
  LV: [218, 200, 344, 408],
};

// مسیرهای تشریحی سیستم هدایت (ساب‌اندوکاردیال و سپتال)
const PATHS: Record<string, string> = {
  bachmann: "M 118 84 C 152 68 194 72 228 90 C 260 100 288 106 312 118",
  ant: "M 118 92 C 148 96 176 128 190 170",
  mid: "M 115 96 C 134 122 158 148 184 174",
  post: "M 106 96 C 98 134 124 166 182 180",
  his: "M 196 184 C 204 192 208 202 211 216",
  rbb: "M 211 216 C 206 266 212 330 226 384",
  lbb: "M 211 216 C 218 224 222 234 226 246",
  septal: "M 222 238 C 216 250 212 260 207 268",
  laf: "M 226 246 C 254 236 292 228 318 242",
  lpf: "M 226 246 C 228 294 236 344 252 388",
  pkrv1: "M 226 384 C 186 380 140 344 112 274",
  pkrv2: "M 220 356 C 176 342 134 300 108 228",
  pklv1: "M 318 242 C 330 268 326 312 308 352",
  pklv2: "M 252 388 C 284 384 310 354 322 306",
  // مسیر فرعی کنت: پل عضلانی برجسته از دیوارهٔ جانبی دهلیز چپ از روی حلقه فیبری عایق به قاعدهٔ بطن چپ
  kent: "M 318 148 C 344 172 348 206 326 238",
  // مسیرهای اختصاصی کانون نابجای دهلیزی (ATach و PAC و WAP/MAT)
  ectA_av: "M 146 122 C 166 140 180 158 190 174",
  ectA_la: "M 146 122 C 186 102 238 98 286 118",
  // مسیرهای کانون تحتانی دهلیز راست (نزدیک دهانهٔ سینوس کرونری در WAP/MAT)
  ectLow_av: "M 166 158 C 175 166 184 172 190 176",
  ectLow_ra: "M 166 158 C 148 136 130 112 118 96",
  ectLow_la: "M 166 158 C 204 148 254 134 298 128",
  // مسیرهای کانون دهلیز چپ (در WAP/MAT)
  ectLA_av: "M 282 114 C 248 134 218 156 196 174",
  ectLA_ra: "M 282 114 C 232 94 176 86 126 96",
  // سیم کاتتر پیس‌میکر: از مولد پیس‌میکر وارد بزرگ‌سیاهرگ زبرین، دهلیز راست و سپس آپکس بطن راست می‌شود
  paceLead: "M 74 30 C 90 26 98 18 105 10 C 109 46 114 94 128 136 C 140 168 148 182 152 195 C 162 242 178 310 204 368",
  // مسیرهای ورود موجک‌های اکتوپیک در فیبریلاسیون دهلیزی (AFib) به گره AV
  af_la: "M 318 118 C 282 132 236 154 196 174",
  af_ra: "M 136 132 C 156 148 172 162 188 175",
  // ورود موج فلاتر از بخش تحتانی-سپتال مدار به گره AV
  flutterToAV: "M 168 176 C 176 177 184 177 190 178",
  // مدار فلاتر تیپیکال پادساعتگرد (صعود از سپتوم، عبور از سقف، فرود از دیوارهٔ جانبی و عبور از تنگهٔ CTI)
  flutterLoop: "M 142 178 C 172 178 184 156 178 126 C 172 102 138 96 112 108 C 90 122 92 158 118 174 C 126 178 134 178 142 178 Z",
  // مدار بازورودی دو مسیره داخل گره AV (مسیر کند آلفا + مسیر سریع بتا)
  avnrtLoop: "M 192 154 C 212 154 214 202 192 202 C 170 202 170 154 192 154 Z",
};

interface NodeDef {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot?: number;
  color: string;
}

const NODES: Record<string, NodeDef> = {
  sa: { cx: 112, cy: 90, rx: 11, ry: 6.5, rot: -32, color: "#4ade80" },
  av: { cx: 192, cy: 178, rx: 11.5, ry: 7.5, rot: -10, color: "#fb923c" },
  ectA: { cx: 146, cy: 122, rx: 6.5, ry: 6.5, color: "#ff6bb0" },
  ectLowRA: { cx: 166, cy: 158, rx: 6.5, ry: 6.5, color: "#a78bfa" },
  ectLA: { cx: 282, cy: 114, rx: 6.5, ry: 6.5, color: "#38bdf8" },
  ventFocus: { cx: 296, cy: 332, rx: 7.5, ry: 7.5, color: "#ff6bb0" },
  paceTip: { cx: 204, cy: 368, rx: 7, ry: 7, color: "#22d3ee" },
  tdp1: { cx: 266, cy: 354, rx: 6.8, ry: 6.8, color: "#ff6bb0" },
  tdp2: { cx: 234, cy: 374, rx: 6.8, ry: 6.8, color: "#38bdf8" },
  tdp3: { cx: 176, cy: 334, rx: 6.8, ry: 6.8, color: "#ff6bb0" },
  tdp4: { cx: 304, cy: 274, rx: 6.8, ry: 6.8, color: "#38bdf8" },
};

const TONE: Record<SegTone, string> = {
  norm: "#ffd23f",
  ect: "#ff6bb0",
  acc: "#c084fc",
  block: "#ff4d4d",
  re: "#38bdf8",
  pace: "#22d3ee",
};

const FADE = 0.16;
const FADE_BLOCK = 0.5;

/* ------------------------------------------------------------------ */
/*  موتور ساخت موج نوار قلب (هماهنگ و هم‌شکل با مانیتور صفحهٔ اصلی)    */
/* ------------------------------------------------------------------ */

const linearInterpolate = (y1: number, y2: number, mu: number): number => y1 * (1 - mu) + y2 * mu;

const cosineInterpolate = (y1: number, y2: number, mu: number): number => {
  const mu2 = (1 - Math.cos(mu * Math.PI)) / 2;
  return y1 * (1 - mu2) + y2 * mu2;
};

const CONDUCTION_LUT_STEPS = 48;

const samplePathLUT = (el: SVGPathElement, len: number, steps = CONDUCTION_LUT_STEPS): Float32Array => {
  const lut = new Float32Array((steps + 1) * 2);
  if (len <= 0) return lut;
  for (let i = 0; i <= steps; i++) {
    const pt = el.getPointAtLength((i / steps) * len);
    lut[i * 2] = pt.x;
    lut[i * 2 + 1] = pt.y;
  }
  return lut;
};

const lookupLUT = (lut: Float32Array, frac: number, steps = CONDUCTION_LUT_STEPS): { x: number; y: number } => {
  const clamped = frac <= 0 ? 0 : frac >= 1 ? 1 : frac;
  const f = clamped * steps;
  const idx = Math.min(steps - 1, f | 0);
  const t = f - idx;
  const i0 = idx * 2;
  return {
    x: lut[i0] + (lut[i0 + 2] - lut[i0]) * t,
    y: lut[i0 + 1] + (lut[i0 + 3] - lut[i0 + 1]) * t,
  };
};

const VT_KNOTS: ReadonlyArray<{ p: number; y: number; m: number }> = [
  { p: 0.0, y: 0.4, m: 0.0 },
  { p: 0.03, y: 0.48, m: 4.5 },
  { p: 0.085, y: 0.76, m: 0.0 },
  { p: 0.13, y: 0.22, m: -14.0 },
  { p: 0.22, y: -0.96, m: -12.0 },
  { p: 0.25, y: -1.25, m: 0.0 },
  { p: 0.28, y: -0.96, m: 12.0 },
  { p: 0.39, y: 0.22, m: 6.2 },
  { p: 0.52, y: 0.64, m: 2.6 },
  { p: 0.72, y: 1.0, m: 0.0 },
  { p: 0.88, y: 0.74, m: -3.0 },
  { p: 0.97, y: 0.46, m: -2.8 },
  { p: 1.0, y: 0.4, m: 0.0 },
];

const evalMonomorphicVT = (phase: number): number => {
  const p = ((phase % 1) + 1) % 1;
  for (let i = 0; i < VT_KNOTS.length - 1; i++) {
    const k0 = VT_KNOTS[i];
    const k1 = VT_KNOTS[i + 1];
    if (p >= k0.p && p <= k1.p) {
      const h = k1.p - k0.p;
      const u = (p - k0.p) / h;
      const u2 = u * u;
      const u3 = u2 * u;
      return (
        (2 * u3 - 3 * u2 + 1) * k0.y +
        (u3 - 2 * u2 + u) * h * k0.m +
        (-2 * u3 + 3 * u2) * k1.y +
        (u3 - u2) * h * k1.m
      );
    }
  }
  return VT_KNOTS[0].y;
};

function getLocalRR(sc: Scenario, qrsTime: number): number {
  const qrsTimes = sc.ecg
    .filter((e) => e.type === "QRS")
    .map((e) => e.t)
    .sort((a, b) => a - b);
  if (qrsTimes.length <= 1) return sc.loop;
  const idx = qrsTimes.findIndex((t) => Math.abs(t - qrsTime) < 0.001);
  if (idx === -1) return sc.loop;
  const next = idx < qrsTimes.length - 1 ? qrsTimes[idx + 1] : qrsTimes[0] + sc.loop;
  return Math.max(0.25, next - qrsTimes[idx]);
}

interface BpmMeta {
  base: number;
  min: number;
  max: number;
}

const BPM_META: Record<string, BpmMeta> = {
  nsr: { base: 75, min: 45, max: 190 },
  sinus_brady: { base: 48, min: 25, max: 59 },
  sinus_tachy: { base: 125, min: 101, max: 210 },
  sinus_pause: { base: 75, min: 45, max: 110 },
  sinus_arrest: { base: 75, min: 45, max: 110 },
  afib: { base: 114, min: 50, max: 200 },
  aflutter: { base: 150, min: 60, max: 200 },
  atach: { base: 150, min: 100, max: 220 },
  pac: { base: 75, min: 45, max: 120 },
  pac_run: { base: 75, min: 45, max: 115 },
  avnrt: { base: 167, min: 120, max: 240 },
  wap: { base: 72, min: 45, max: 99 },
  mat: { base: 128, min: 101, max: 210 },
  wpw: { base: 75, min: 45, max: 140 },
  junctional: { base: 45, min: 30, max: 70 },
  pvc: { base: 75, min: 45, max: 120 },
  extrasystole_run: { base: 75, min: 45, max: 115 },
  parasystole: { base: 75, min: 45, max: 110 },
  vtach: { base: 200, min: 120, max: 250 },
  torsades: { base: 192, min: 150, max: 250 },
  vfib: { base: 0, min: 0, max: 0 },
  ivr: { base: 30, min: 20, max: 50 },
  pea: { base: 48, min: 25, max: 110 },
  av1: { base: 75, min: 45, max: 115 },
  mobitz1: { base: 56, min: 35, max: 90 },
  mobitz2: { base: 50, min: 30, max: 85 },
  av3: { base: 30, min: 20, max: 55 },
  rbbb: { base: 75, min: 45, max: 120 },
  lbbb: { base: 75, min: 45, max: 120 },
  lafb: { base: 75, min: 45, max: 120 },
  paced_av: { base: 72, min: 45, max: 120 },
  paced_vvi: { base: 72, min: 45, max: 120 },
};

const SINGLE_BEAT_IDS = new Set([
  "nsr",
  "sinus_brady",
  "sinus_tachy",
  "atach",
  "wpw",
  "junctional",
  "ivr",
  "pea",
  "av1",
  "rbbb",
  "lbbb",
  "lafb",
  "paced_vvi",
]);

function adaptScenarioToBpm(sc: Scenario, targetBpm: number): Scenario {
  const meta = BPM_META[sc.id];
  if (!meta || meta.base === 0 || targetBpm <= 0 || targetBpm === meta.base) {
    return sc;
  }
  const factor = meta.base / targetBpm;
  const newLoop = Number((sc.loop * factor).toFixed(4));

  // در بلوک کامل AV، ریتم دهلیزی سینوسی (۷۵ در دقیقه) مستقل از ریت کانون فرار بطنی است
  if (sc.id === "av3") {
    const vPeriod = 60 / targetBpm;
    const av3Loop = Number((vPeriod * 2).toFixed(4));
    const isAtrialSeg = (k: string) => k === "sa" || k === "bachmann" || k === "ant" || k === "mid" || k === "post" || k === "av";
    const shiftVentTime = (t: number) => (t < 1.5 ? t : t - 2.0 + vPeriod);

    return {
      ...sc,
      loop: av3Loop,
      segs: [
        ...sc.segs.filter((s) => isAtrialSeg(s.k) && s.t0 + 0.22 <= av3Loop),
        ...sc.segs.filter((s) => !isAtrialSeg(s.k)).map((s) => ({ ...s, t0: shiftVentTime(s.t0) })),
      ],
      acts: [
        ...sc.acts.filter((a) => (a.r === "RA" || a.r === "LA") && a.t0 + 0.16 <= av3Loop),
        ...sc.acts.filter((a) => a.r === "RV" || a.r === "LV").map((a) => ({ ...a, t0: shiftVentTime(a.t0) })),
      ],
      ecg: [
        ...sc.ecg.filter((e) => e.type === "P" && e.t + 0.12 <= av3Loop),
        ...sc.ecg.filter((e) => e.type === "QRS").map((e) => ({ ...e, t: shiftVentTime(e.t) })),
      ],
    };
  }

  // در AFib با ریت بسیار بالا (RVR)، گره AV بیشتر موجک‌ها را عبور داده و فواصل R-R به هم فشرده و شبه‌منظم می‌شوند
  if (sc.id === "afib" && targetBpm > 120) {
    const baseQrsTimes = [0.45, 0.95, 1.3, 1.95, 2.35, 3.05, 3.4, 3.85];
    const compress = Math.min(0.82, ((targetBpm - 120) / 80) * 0.82);
    const compactK = Math.min(1, factor * 1.15);
    const meanRR = newLoop / baseQrsTimes.length;
    const segs: Scenario["segs"] = [];
    const acts: Scenario["acts"] = [];
    const ecg: Scenario["ecg"] = [];

    if (targetBpm < 160) {
      [0.58, 2.56].forEach((bt) => {
        const t = bt * factor;
        segs.push({ k: "af_la", t0: Math.max(0.01, t - 0.07 * compactK), d: 0.065 * compactK, tone: "ect" });
        segs.push({ k: "af_ra", t0: Math.max(0.01, t - 0.055 * compactK), d: 0.05 * compactK, tone: "ect" });
        segs.push({
          k: "av",
          t0: t,
          d: 0.075 * compactK,
          block: true,
          tone: "block",
          cap: "تنها بخش کمی از موجک‌ها در گره AV مسدود می‌شوند (کاهش فیلتر گره AV در ریت بالا)",
        });
      });
    }

    baseQrsTimes.forEach((orig, idx) => {
      const origQ = orig * factor;
      const regQ = 0.24 * factor + idx * meanRR;
      const q = origQ * (1 - compress) + regQ * compress;
      const avS = Math.max(0.055, q - 0.2 * compactK);
      segs.push({
        k: "af_la",
        t0: Math.max(0.01, avS - 0.075 * compactK),
        d: 0.07 * compactK,
        tone: "ect",
        cap: idx === 0 ? "هجوم سریع موجک‌های دهلیزی با عبور مکرر از گره AV (فشرده‌شدن R-R در RVR)" : undefined,
      });
      segs.push({ k: "af_ra", t0: Math.max(0.01, avS - 0.06 * compactK), d: 0.055 * compactK, tone: "ect" });
      segs.push({ k: "av", t0: avS, d: 0.12 * compactK, tone: "ect" });
      segs.push({ k: "his", t0: avS + 0.12 * compactK, d: 0.025 * compactK });
      segs.push({ k: "rbb", t0: avS + 0.145 * compactK, d: 0.04 * compactK });
      segs.push({ k: "lbb", t0: avS + 0.145 * compactK, d: 0.022 * compactK });
      segs.push({ k: "septal", t0: avS + 0.163 * compactK, d: 0.022 * compactK });
      segs.push({ k: "laf", t0: avS + 0.167 * compactK, d: 0.035 * compactK });
      segs.push({ k: "lpf", t0: avS + 0.167 * compactK, d: 0.04 * compactK });
      segs.push({ k: "pkrv1", t0: avS + 0.185 * compactK, d: 0.04 * compactK });
      segs.push({ k: "pkrv2", t0: avS + 0.175 * compactK, d: 0.04 * compactK });
      segs.push({ k: "pklv1", t0: avS + 0.185 * compactK, d: 0.04 * compactK });
      segs.push({ k: "pklv2", t0: avS + 0.185 * compactK, d: 0.04 * compactK });
      acts.push({ r: "RV", ox: 222, oy: 378, t0: avS + 0.18 * compactK, d: 0.09 * compactK });
      acts.push({ r: "LV", ox: 256, oy: 372, t0: avS + 0.18 * compactK, d: 0.09 * compactK });
      ecg.push({ t: avS + 0.18 * compactK, type: "QRS", kind: "narrow" });
    });

    return { ...sc, loop: newLoop, segs, acts, ecg };
  }

  if (SINGLE_BEAT_IDS.has(sc.id)) {
    const activeMax = Math.max(
      ...sc.segs.map((s) => s.t0 + s.d),
      ...sc.acts.map((a) => a.t0 + a.d),
      0.25
    );
    if (newLoop >= activeMax + 0.03) {
      return { ...sc, loop: newLoop };
    }
    const k = Math.max(0.45, (newLoop - 0.02) / activeMax);
    return {
      ...sc,
      loop: newLoop,
      segs: sc.segs.map((s) => ({ ...s, t0: s.t0 * k, d: s.d * k })),
      acts: sc.acts.map((a) => ({ ...a, t0: a.t0 * k, d: a.d * k })),
      ecg: sc.ecg.map((e) => ({ ...e, t: e.t * k })),
    };
  }

  return {
    ...sc,
    loop: newLoop,
    segs: sc.segs.map((s) => ({ ...s, t0: s.t0 * factor, d: s.d * factor })),
    acts: sc.acts.map((a) => ({ ...a, t0: a.t0 * factor, d: a.d * factor })),
    ecg: sc.ecg.map((e) => ({ ...e, t: e.t * factor })),
  };
}

function evalECGPoint(sc: Scenario, t: number, currentBpm: number): { yVal: number; label: string; isBeatPeak: boolean } {
  // فیبریلاسیون بطنی خشن (Coarse V-Fib دقیقاً مشابه صفحهٔ اصلی)
  if (sc.id === "vfib") {
    const phaseWalk = Math.sin(t * 2.45) * 1.4;
    let wave =
      Math.sin(t * 4.4 * Math.PI * 2 + phaseWalk) * 0.52 +
      Math.sin(t * 6.3 * Math.PI * 2 + 0.8) * 0.36 +
      Math.cos(t * 3.1 * Math.PI * 2 - 0.4) * 0.24 +
      Math.sin(t * 11.5 * Math.PI * 2) * 0.07;
    wave = Math.max(-1.4, Math.min(1.4, wave));
    const env = 0.88 + 0.38 * Math.sin(t * 1.12) * Math.cos(t * 0.42);
    const wander = Math.sin(t * 0.85) * 0.11;
    return { yVal: (wave * env + wander) * 1.25 * 75, label: "", isBeatPeak: false };
  }

  // تورساد دو پوآنت (Polymorphic VT با الگوی دوکی‌شکل، دقیقاً مشابه صفحهٔ اصلی)
  if (sc.id === "torsades") {
    const freq = Math.max(120, currentBpm || 192) / 60;
    const baseWave = Math.sin(t * Math.PI * 2 * freq) * 0.8 + Math.sin(t * Math.PI * 4 * freq) * 0.25;
    const modulation = 0.15 + 0.85 * Math.sin((t * Math.PI * 2) / 4.5);
    const qrsPhase = (((t * freq) % 1) + 1) % 1;
    const peakHit = Math.abs(modulation) > 0.45 && qrsPhase > 0.2 && qrsPhase < 0.34;
    return { yVal: baseWave * modulation * 75, label: peakHit ? "TdP" : "", isBeatPeak: peakHit };
  }

  let yVal = 0;
  let label = "";
  let isBeatPeak = false;

  // تاکی‌کاردی بطنی مونومورفیک (VT مطابق تصویر مرجع علمی) + P مستقل سینوسی
  if (sc.id === "vtach") {
    const cycleLen = 60 / Math.max(40, currentBpm || 200);
    const p = (((t % cycleLen) + cycleLen) % cycleLen) / cycleLen;
    const rawWave = evalMonomorphicVT(p);
    if (p >= 0.02 && p < 0.36) {
      label = "QRS";
      if (p > 0.06 && p < 0.11) isBeatPeak = true;
    } else if (p >= 0.56 && p < 0.84) {
      label = "T";
    }
    const wander = Math.sin(t * 0.72) * 0.08 + Math.cos(t * 0.31) * 0.04;
    yVal = (rawWave + wander) * 70;

    // افزودن امواج P مستقل سینوسی (تفکیک AV) به‌صورت ظریف
    const cyc = Math.floor(t / sc.loop);
    for (let c = cyc - 1; c <= cyc + 1; c++) {
      const baseT = c * sc.loop;
      for (const ev of sc.ecg) {
        if (ev.type !== "P") continue;
        const uP = t - (baseT + ev.t - 0.04);
        if (uP >= 0 && uP < 0.08) {
          yVal += 0.1 * Math.pow(Math.sin(Math.PI * (uP / 0.08)), 1.25) * 70;
        }
      }
    }
    return { yVal, label, isBeatPeak };
  }

  // امواج پس‌زمینهٔ فلاتر یا فیبریلاسیون دهلیزی (دقیقاً مشابه صفحهٔ اصلی)
  if (sc.ecgNoise === "flutter") {
    const safeBpm = Math.max(40, currentBpm || 150);
    const ratio = safeBpm >= 130 ? 2 : Math.max(2, Math.round(280 / safeBpm));
    const fFreq = (safeBpm * ratio) / 60; // در ۲:۱ سریع بدون خط پایه ایزوالکتریک
    const phase = t * Math.PI * 2 * fFreq;
    const sawVal =
      Math.sin(phase) +
      0.42 * Math.sin(2 * phase) +
      0.2 * Math.sin(3 * phase) +
      0.08 * Math.sin(4 * phase);
    yVal += sawVal * 0.65 * -1.0 * 1.8 * 0.18 * 70;
    const cyclePos = (((t * fFreq) % 1) + 1) % 1;
    if (Math.abs(cyclePos - 0.19) < 0.03) label = "F";
  } else if (sc.ecgNoise === "afib") {
    const f1 = 14.5 + 4.5 * Math.sin(t * 2.2);
    const f2 = 21.0 + 6.2 * Math.cos(t * 3.4);
    const rawQuiver =
      Math.sin(t * Math.PI * 2 * f1) * 0.42 +
      Math.sin(t * Math.PI * 2 * f2 + 1.5) * 0.32 +
      Math.cos(t * Math.PI * 2 * 28.5) * 0.18 +
      Math.sin(t * Math.PI * 2 * 37.0) * 0.1;
    const env = 0.85 + 0.3 * Math.sin(t * 1.5) * Math.cos(t * 0.6);
    yVal += rawQuiver * env * 0.22 * 25;
  } else if (sc.id === "mat" && currentBpm >= 145) {
    // در MAT بسیار سریع، تلاقی امواج P متنوع با دم T و نوسان خفیف پایه، در سرعت ۲۵ mm/s نمایی شبیه امواج f در AFib می‌سازد
    const afibLook = Math.min(1, (currentBpm - 145) / 55);
    const ripple =
      Math.sin(t * Math.PI * 2 * 13.5 + 0.4) * 0.35 +
      Math.cos(t * Math.PI * 2 * 19.2) * 0.25 +
      Math.sin(t * Math.PI * 2 * 25.0) * 0.12;
    yVal += ripple * afibLook * 0.14 * 25;
  }

  // امواج گسسته (P / Pe / Pr / QRS / ST / T)
  const cyc = Math.floor(t / sc.loop);
  const pLeadMult = sc.lead === "V1" ? -0.2 : sc.lead === "V6" ? 0.8 : 1.1;

  for (let c = cyc - 1; c <= cyc + 1; c++) {
    const baseT = c * sc.loop;
    for (const ev of sc.ecg) {
      if (ev.type === "P" || ev.type === "Pe" || ev.type === "Pr") {
        const pWidth = ev.pVariant === 3 ? 0.095 : 0.08;
        const uP = t - (baseT + ev.t - pWidth * 0.5);
        if (uP >= 0 && uP < pWidth) {
          const ratio = uP / pWidth;
          if (ev.type === "P") {
            const pAmp = sc.id === "sinus_tachy" ? 1.2 : sc.id === "av3" ? 1.1 : sc.id === "pea" ? 0.9 : 1.0;
            yVal += 0.18 * pAmp * pLeadMult * Math.pow(Math.sin(Math.PI * ratio), 1.25) * 70;
            if (!label) label = "P";
          } else if (ev.type === "Pe") {
            if (ev.pVariant === 2) {
              // کانون تحتانی دهلیز راست (نزدیک سینوس کرونری): موج P″ معکوس/منفی
              yVal += 0.18 * 1.1 * -0.92 * Math.pow(Math.sin(Math.PI * ratio), 1.2) * 70;
              if (!label) label = "P''";
            } else if (ev.pVariant === 3) {
              // کانون دهلیز چپ: موج P‴ پهن، کم‌ارتفاع‌تر و دوکوهانه/دندانه‌دار
              yVal +=
                0.18 *
                0.95 *
                (0.62 * Math.sin(Math.PI * ratio) + 0.45 * Math.sin(3 * Math.PI * ratio) - 0.25 * Math.sin(2 * Math.PI * ratio)) *
                70;
              if (!label) label = "P'''";
            } else {
              // موج P' اکتوپیک کانون میانی دهلیز راست با ریخت‌شناسی دوفازی متفاوت
              yVal += 0.18 * 1.3 * (0.75 * Math.sin(Math.PI * ratio) - 0.65 * Math.sin(2 * Math.PI * ratio)) * 70;
              if (!label) label = sc.id === "pac_run" ? "P' (Run)" : "P'";
            }
          } else {
            const prMorph = sc.id === "avnrt" ? -0.85 : -0.6;
            yVal += 0.18 * pLeadMult * prMorph * Math.pow(Math.sin(Math.PI * ratio), 1.25) * 70;
            if (!label) label = "P⁻";
          }
        }
        continue;
      }

      const u = t - (baseT + ev.t);
      if (u < 0 || u >= 0.75) continue;

      const rr = getLocalRR(sc, ev.t);
      const rt = Math.sqrt(Math.min(1.6, Math.max(0.28, rr)));

      const L =
        ev.kind === "paced"
          ? 0.175
          : ev.kind === "fusion"
          ? 0.12
          : ev.kind === "wpw"
          ? 0.14
          : ev.kind === "rbbb"
          ? 0.15
          : ev.kind === "lbbb"
          ? 0.17
          : ev.kind === "pvc"
          ? sc.id === "ivr"
            ? 0.18
            : 0.16
          : sc.id === "sinus_tachy" || currentBpm >= 115
          ? 0.07
          : 0.08;

      let customStLevel = 0.0;
      let stModifier = 1.0;
      let customTVolume = 1.0;

      if (ev.kind === "paced") {
        customStLevel = -0.5;
        customTVolume = -1.2;
      } else if (ev.kind === "fusion") {
        customTVolume = -0.45;
      } else if (ev.kind === "pvc") {
        customTVolume = -1.5;
      } else if (ev.kind === "rbbb") {
        if (sc.lead === "V1") {
          customStLevel = -0.5;
          customTVolume = -0.8;
        } else {
          customStLevel = 0.0;
          customTVolume = 0.8;
        }
      } else if (ev.kind === "lbbb") {
        customStLevel = -1.3;
        stModifier = 0.8;
        customTVolume = -1.2;
      } else if (ev.kind === "wpw") {
        customStLevel = -0.2;
        customTVolume = -0.55;
      } else if (sc.id === "avnrt") {
        customStLevel = -0.5;
        customTVolume = 0.8;
      } else if (sc.id === "sinus_tachy") {
        customTVolume = 1.4;
      } else if (sc.id === "nsr") {
        customTVolume = 1.2;
      } else if (sc.id === "afib") {
        customTVolume = 0.8;
      } else if (sc.id === "aflutter") {
        customTVolume = 0.9;
      } else if (sc.id === "av1") {
        customTVolume = 1.1;
      }

      const jVal = customStLevel * 0.08 * stModifier;
      const stDur = Math.max(0.032, 0.08 * Math.pow(rt, 0.65));
      const tStart = L + stDur;
      const tDur = Math.max(0.115, 0.18 * Math.pow(rt, 0.58));
      const tEnd = tStart + tDur;

      if (u < L) {
        const d = u;
        let qrsWave = 0;

        if (ev.kind === "paced") {
          if (d < 0.015) {
            qrsWave = d < 0.008 ? linearInterpolate(0, 1.9, d / 0.008) : linearInterpolate(1.9, 0, (d - 0.008) / 0.007);
            label = "Pace";
          } else {
            const qD = (d - 0.015) / (L - 0.015);
            if (qD < 0.35) qrsWave = linearInterpolate(0, 1.48, qD / 0.35);
            else if (qD < 0.72) qrsWave = linearInterpolate(1.48, -0.52, (qD - 0.35) / 0.37);
            else qrsWave = linearInterpolate(-0.52, jVal, (qD - 0.72) / 0.28);
            label = "QRS";
            if (qD > 0.25 && qD < 0.5) isBeatPeak = true;
          }
        } else if (ev.kind === "fusion") {
          if (d < L * 0.28) qrsWave = linearInterpolate(0, 1.08, d / (L * 0.28));
          else if (d < L * 0.45) qrsWave = linearInterpolate(1.08, 0.74, (d - L * 0.28) / (L * 0.17));
          else if (d < L * 0.68) qrsWave = linearInterpolate(0.74, 1.4, (d - L * 0.45) / (L * 0.23));
          else qrsWave = linearInterpolate(1.4, jVal, (d - L * 0.68) / (L * 0.32));
          label = "Fusion";
          if (d > L * 0.5 && d < L * 0.74) isBeatPeak = true;
        } else if (ev.kind === "pvc") {
          const r1 = 1.8;
          const r2 = -0.4;
          if (d < L * 0.5) qrsWave = linearInterpolate(0, r1, d / (L * 0.5));
          else if (d < L * 0.8) qrsWave = linearInterpolate(r1, r2, (d - L * 0.5) / (L * 0.3));
          else qrsWave = linearInterpolate(r2, jVal, (d - L * 0.8) / (L * 0.2));
          label = sc.id === "pvc" ? "PVC" : sc.id === "extrasystole_run" ? "PVC (Run)" : sc.id === "parasystole" ? "Para" : "QRS";
          if (d > L * 0.35 && d < L * 0.65) isBeatPeak = true;
        } else if (ev.kind === "rbbb" && sc.lead === "V1") {
          const r1 = 0.45 * 1.1;
          const s1 = -0.25 * 1.1;
          const r2 = 1.15 * 1.1;
          if (d < L * 0.25) qrsWave = linearInterpolate(0, r1, d / (L * 0.25));
          else if (d < L * 0.45) qrsWave = linearInterpolate(r1, s1, (d - L * 0.25) / (L * 0.2));
          else if (d < L * 0.75) qrsWave = linearInterpolate(s1, r2, (d - L * 0.45) / (L * 0.3));
          else qrsWave = linearInterpolate(r2, jVal, (d - L * 0.75) / (L * 0.25));
          label = "QRS";
          if (d > L * 0.6 && d < L * 0.82) isBeatPeak = true;
        } else if (ev.kind === "rbbb") {
          const qVal = -0.1;
          const rVal = 1.45;
          const sVal = -0.6;
          if (d < L * 0.12) qrsWave = linearInterpolate(0, qVal, d / (L * 0.12));
          else if (d < L * 0.38) qrsWave = linearInterpolate(qVal, rVal, (d - L * 0.12) / (L * 0.26));
          else if (d < L * 0.65) qrsWave = linearInterpolate(rVal, sVal, (d - L * 0.38) / (L * 0.27));
          else qrsWave = linearInterpolate(sVal, jVal, (d - L * 0.65) / (L * 0.35));
          label = "QRS";
          if (d > L * 0.28 && d < L * 0.48) isBeatPeak = true;
        } else if (ev.kind === "lbbb") {
          const r1 = 1.3 * 1.2;
          const r2 = 1.5 * 1.2;
          if (d < L * 0.32) qrsWave = cosineInterpolate(0, r1, d / (L * 0.32));
          else if (d < L * 0.65) qrsWave = cosineInterpolate(r1, r2, (d - L * 0.32) / (L * 0.33));
          else qrsWave = cosineInterpolate(r2, jVal, (d - L * 0.65) / (L * 0.35));
          label = "QRS";
          if (d > L * 0.5 && d < L * 0.75) isBeatPeak = true;
        } else if (ev.kind === "lafb") {
          const rVal = 0.25;
          const sVal = -1.2;
          if (d < L * 0.15) qrsWave = linearInterpolate(0, rVal, d / (L * 0.15));
          else if (d < L * 0.65) qrsWave = linearInterpolate(rVal, sVal, (d - L * 0.15) / (L * 0.5));
          else qrsWave = linearInterpolate(sVal, jVal, (d - L * 0.65) / (L * 0.35));
          label = "QRS";
          if (d > L * 0.5 && d < L * 0.75) isBeatPeak = true;
        } else if (ev.kind === "wpw") {
          const dVal = 0.45;
          const rVal = 1.45;
          const sVal = -0.35;
          if (d < L * 0.38) {
            qrsWave = linearInterpolate(0, dVal, d / (L * 0.38));
            label = "Delta";
          } else if (d < L * 0.62) {
            qrsWave = linearInterpolate(dVal, rVal, (d - L * 0.38) / (L * 0.24));
            label = "QRS";
            isBeatPeak = true;
          } else if (d < L * 0.82) {
            qrsWave = linearInterpolate(rVal, sVal, (d - L * 0.62) / (L * 0.2));
            label = "QRS";
          } else {
            qrsWave = linearInterpolate(sVal, jVal, (d - L * 0.82) / (L * 0.18));
            label = "QRS";
          }
        } else {
          const qVal = -0.15;
          const rVal = 1.8;
          const sVal = -0.45;
          if (d < L * 0.12) qrsWave = linearInterpolate(0, qVal, d / (L * 0.12));
          else if (d < L * 0.42) qrsWave = linearInterpolate(qVal, rVal, (d - L * 0.12) / (L * 0.3));
          else if (d < L * 0.75) qrsWave = linearInterpolate(rVal, sVal, (d - L * 0.42) / (L * 0.33));
          else qrsWave = linearInterpolate(sVal, jVal, (d - L * 0.75) / (L * 0.25));
          label = "QRS";
          if (d > L * 0.3 && d < L * 0.55) isBeatPeak = true;
        }

        yVal += qrsWave * 70;
      } else if (u < tStart) {
        yVal += jVal * 70;
      } else if (u < tEnd) {
        const ratio = (u - tStart) / tDur;
        const tPeak = customTVolume * 0.25;
        yVal += (jVal + (tPeak - jVal) * Math.pow(Math.sin(Math.PI * ratio), 1.5)) * 70;
        if (!label) label = "T";
      }
    }
  }

  return { yVal, label, isBeatPeak };
}

/* ------------------------------------------------------------------ */
/*  کامپوننت صفحه                                                      */
/* ------------------------------------------------------------------ */

interface Props {
  onBack: () => void;
}

const SPEEDS = [
  { v: 0.125, label: "۰٫۱۲۵×" },
  { v: 0.25, label: "۰٫۲۵×" },
  { v: 0.5, label: "۰٫۵×" },
  { v: 1, label: "۱× واقعی" },
  { v: 2, label: "۲× تند" },
];

const ECG_PAPER_SPEEDS: readonly (12.5 | 25 | 50)[] = [12.5, 25, 50];

export default function ConductionSystem({ onBack }: Props) {
  const [group, setGroup] = useState<ScenarioGroup>("normal");
  const [selectedId, setSelectedId] = useState<string>("nsr");
  const [playing, setPlaying] = useState<boolean>(() => {
    try {
      return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  });
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [bpm, setBpm] = useState<number>(BPM_META.nsr.base);
  const [paperSpeed, setPaperSpeed] = useState<12.5 | 25 | 50>(25);
  const [labels, setLabels] = useState<boolean>(true);
  const [oscilloscopeTheme, setOscilloscopeTheme] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"heart" | "circulation">("heart");
  const [showTreatment, setShowTreatment] = useState<boolean>(false);
  const [stability, setStability] = useState<HemodynamicStability>("stable");
  const [appliedTreatment, setAppliedTreatment] = useState<TreatmentOption | null>(null);
  const [shockFlash, setShockFlash] = useState<boolean>(false);

  const sc = useMemo(() => SCENARIOS.find((s) => s.id === selectedId) || SCENARIOS[0], [selectedId]);
  const effectiveSc = useMemo(() => {
    if (!appliedTreatment) return sc;
    return SCENARIOS.find((s) => s.id === appliedTreatment.effect.targetScenarioId) || sc;
  }, [sc, appliedTreatment]);
  const treatmentPlan = TREATMENT_PLANS[sc.id] ?? TREATMENT_PLANS.nsr;
  const bpmMeta = BPM_META[effectiveSc.id] ?? { base: 75, min: 40, max: 150 };
  const adaptedSc = useMemo(() => adaptScenarioToBpm(effectiveSc, bpm), [effectiveSc, bpm]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const ecgWrapRef = useRef<HTMLDivElement | null>(null);
  const ecgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ecgGridCacheRef = useRef<{ canvas: HTMLCanvasElement; key: string } | null>(null);
  const needsDrawRef = useRef<boolean>(true);
  const simTimeRef = useRef<number>(0);
  const quiverTimeRef = useRef<number>(0);
  const shockTimerRef = useRef<number | null>(null);
  const playingRef = useRef<boolean>(playing);
  const speedRef = useRef<number>(playbackSpeed);
  const bpmRef = useRef<number>(bpm);
  const paperSpeedRef = useRef<12.5 | 25 | 50>(paperSpeed);
  const adaptedScRef = useRef<Scenario>(adaptedSc);
  const labelsRef = useRef<boolean>(labels);
  const oscRef = useRef<boolean>(oscilloscopeTheme);

  playingRef.current = playing;
  speedRef.current = playbackSpeed;
  bpmRef.current = bpm;
  paperSpeedRef.current = paperSpeed;
  adaptedScRef.current = adaptedSc;
  labelsRef.current = labels;
  oscRef.current = oscilloscopeTheme;
  needsDrawRef.current = true;

  const selectScenario = (s: Scenario) => {
    setSelectedId(s.id);
    setGroup(s.group);
    setAppliedTreatment(null);
    setStability("stable");
    setShockFlash(false);
    const meta = BPM_META[s.id] ?? { base: 75, min: 40, max: 150 };
    setBpm(meta.base);
    simTimeRef.current = 0;
  };

  const applyTreatment = (opt: TreatmentOption) => {
    setAppliedTreatment(opt);
    setBpm(opt.effect.targetBpm);
    simTimeRef.current = 0;
    if (opt.isShock) {
      if (shockTimerRef.current) window.clearTimeout(shockTimerRef.current);
      setShockFlash(true);
      shockTimerRef.current = window.setTimeout(() => {
        setShockFlash(false);
      }, 650);
    }
  };

  const resetTreatment = () => {
    setAppliedTreatment(null);
    setShockFlash(false);
    const meta = BPM_META[sc.id] ?? { base: 75, min: 40, max: 150 };
    setBpm(meta.base);
    simTimeRef.current = 0;
  };

  useEffect(() => {
    return () => {
      if (shockTimerRef.current) window.clearTimeout(shockTimerRef.current);
    };
  }, []);

  // موتور انیمیشن
  useEffect(() => {
    const svg = viewMode === "heart" ? svgRef.current : null;

    const pathEls: Record<
      string,
      {
        ov: SVGPathElement;
        glow: SVGPathElement | null;
        len: number;
        lut: Float32Array;
        head: SVGCircleElement | null;
        halo: SVGCircleElement | null;
        hidden: boolean;
      }
    > = {};
    const nodeEls: Record<string, { core: SVGEllipseElement | null; ring: SVGEllipseElement | null; hidden: boolean }> = {};
    const blockEls: Record<string, { el: SVGGElement | null; lastVal: string }> = {};
    let actEls: { fill: SVGCircleElement | null; ring: SVGCircleElement | null; hidden: boolean }[] = [];
    let wavelets: SVGPathElement[] = [];
    let waveletPhase: { a: number; b: number; p: number; q: number; rotSpeed: number }[] = [];
    let quiverEls: {
      atriaWall: SVGGElement | null;
      ventWall: SVGGElement | null;
      ra: SVGGElement | null;
      la: SVGGElement | null;
      rv: SVGGElement | null;
      lv: SVGGElement | null;
    } = { atriaWall: null, ventWall: null, ra: null, la: null, rv: null, lv: null };
    let shimmerEls: {
      ra: SVGPathElement | null;
      la: SVGPathElement | null;
      rv: SVGPathElement | null;
      lv: SVGPathElement | null;
    } = { ra: null, la: null, rv: null, lv: null };

    if (svg) {
      Object.keys(PATHS).forEach((k) => {
        const ov = svg.querySelector<SVGPathElement>(`[data-ov="${k}"]`);
        const glow = svg.querySelector<SVGPathElement>(`[data-glow="${k}"]`);
        const head = svg.querySelector<SVGCircleElement>(`[data-head="${k}"]`);
        const halo = svg.querySelector<SVGCircleElement>(`[data-halo="${k}"]`);
        if (ov) {
          const len = ov.getTotalLength();
          pathEls[k] = { ov, glow, len, lut: samplePathLUT(ov, len), head, halo, hidden: false };
        }
      });

      Object.keys(NODES).forEach((k) => {
        nodeEls[k] = {
          core: svg.querySelector<SVGEllipseElement>(`[data-node-ov="${k}"]`),
          ring: svg.querySelector<SVGEllipseElement>(`[data-node-ring="${k}"]`),
          hidden: false,
        };
      });

      const blockKeysNow: string[] = Array.from<string>(
        new Set<string>(effectiveSc.segs.filter((s) => s.block).map((s) => s.k))
      );
      blockKeysNow.forEach((k) => {
        const el = svg.querySelector<SVGGElement>(`[data-block="${k}"]`);
        blockEls[k] = { el, lastVal: "" };
        const seg = effectiveSc.segs.find((s) => s.k === k && s.block)!;
        let x = 0,
          y = 0;
        if (NODES[k]) {
          x = NODES[k].cx;
          y = NODES[k].cy;
        } else if (pathEls[k]) {
          const pt = lookupLUT(pathEls[k].lut, seg.frac ?? 1);
          x = pt.x;
          y = pt.y;
        }
        el?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      });

      actEls = effectiveSc.acts.map((_, i) => ({
        fill: svg.querySelector<SVGCircleElement>(`[data-act="${i}"]`),
        ring: svg.querySelector<SVGCircleElement>(`[data-actring="${i}"]`),
        hidden: false,
      }));

      wavelets = Array.from<SVGPathElement>(svg.querySelectorAll<SVGPathElement>("[data-wavelet]"));
      waveletPhase = wavelets.map((_, i) => ({
        a: 0.6 + ((i * 37) % 11) / 5,
        b: 0.5 + ((i * 53) % 13) / 6,
        p: i * 1.7,
        q: i * 2.3 + 1,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (80 + (i % 5) * 28),
      }));

      quiverEls = {
        atriaWall: svg.querySelector<SVGGElement>('[data-quiver="atria-wall"]'),
        ventWall: svg.querySelector<SVGGElement>('[data-quiver="vent-wall"]'),
        ra: svg.querySelector<SVGGElement>('[data-quiver="ra"]'),
        la: svg.querySelector<SVGGElement>('[data-quiver="la"]'),
        rv: svg.querySelector<SVGGElement>('[data-quiver="rv"]'),
        lv: svg.querySelector<SVGGElement>('[data-quiver="lv"]'),
      };
      shimmerEls = {
        ra: svg.querySelector<SVGPathElement>('[data-shimmer="ra"]'),
        la: svg.querySelector<SVGPathElement>('[data-shimmer="la"]'),
        rv: svg.querySelector<SVGPathElement>('[data-shimmer="rv"]'),
        lv: svg.querySelector<SVGPathElement>('[data-shimmer="lv"]'),
      };
    }

    const setQuiver = (el: SVGGElement | null, tx: number, ty: number, sx: number, sy: number, cx: number, cy: number) => {
      if (!el) return;
      el.setAttribute(
        "transform",
        `translate(${(cx + tx).toFixed(2)} ${(cy + ty).toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-cx} ${-cy})`
      );
    };

    const getRegionMechDur = (acts: Scenario["acts"], region: Region, loop: number): number => {
      const times = acts
        .filter((a) => a.r === region)
        .map((a) => a.t0)
        .sort((a, b) => a - b);
      let minGap = loop;
      if (times.length > 1) {
        for (let i = 0; i < times.length; i++) {
          const next = i < times.length - 1 ? times[i + 1] : times[0] + loop;
          const gap = next - times[i];
          if (gap > 0.05 && gap < minGap) minGap = gap;
        }
      }
      const maxCap = region === "RA" || region === "LA" ? 0.22 : 0.32;
      const ratio = region === "RA" || region === "LA" ? 0.62 : 0.72;
      return Math.min(maxCap, Math.max(0.12, minGap * ratio));
    };

    const getChamberContraction = (
      acts: Scenario["acts"],
      region: Region,
      tau: number,
      loop: number,
      mechDur: number,
      useStarlingFill = false
    ): number => {
      const regActs = acts.filter((a) => a.r === region).sort((a, b) => a.t0 - b.t0);
      let best = 0;
      const delay = 0.02;
      for (let i = 0; i < regActs.length; i++) {
        const a = regActs[i];
        const start = (a.t0 + delay) % loop;
        let u = tau - start;
        if (u < 0) u += loop;
        if (u < 0 || u >= mechDur) continue;
        const p = u / mechDur;
        const shape =
          p < 0.32
            ? Math.sin((p / 0.32) * Math.PI * 0.5)
            : 0.5 * (1 + Math.cos(((p - 0.32) / 0.68) * Math.PI));
        let fillScale = 1.0;
        if (useStarlingFill && regActs.length > 1) {
          const prevT = i > 0 ? regActs[i - 1].t0 : regActs[regActs.length - 1].t0 - loop;
          const prevGap = a.t0 - prevT;
          if (prevGap < 0.65) {
            fillScale = Math.min(1.0, Math.max(0.62, prevGap / 0.65));
          }
        }
        const val = Math.pow(Math.max(0, shape), 0.85) * fillScale;
        if (val > best) best = val;
      }
      return best;
    };

    let raf = 0;
    let last = performance.now();

    const draw = (tau: number) => {
      const liveSc = adaptedScRef.current;
      const loop = liveSc.loop;

      if (svg) {
        type Best = { alpha: number; p: number; tone: SegTone; rev: boolean; laps: number; u: number; block: boolean; frac: number };
        const best: Record<string, Best> = {};

      for (const seg of liveSc.segs) {
        let u = tau - seg.t0;
        if (u < 0) u += loop;
        if (u < 0) continue;
        const fade = seg.block ? FADE_BLOCK : FADE;
        let alpha = 1;
        let p = 1;
        if (u < seg.d) {
          p = u / seg.d;
        } else if (u < seg.d + fade) {
          alpha = 1 - (u - seg.d) / fade;
        } else {
          continue;
        }
        const cur = best[seg.k];
        if (!cur || alpha > cur.alpha || (alpha === cur.alpha && u < cur.u)) {
          best[seg.k] = {
            alpha,
            p,
            tone: seg.tone ?? "norm",
            rev: !!seg.rev,
            laps: seg.laps ?? 0,
            u,
            block: !!seg.block,
            frac: seg.frac ?? 1,
          };
        }
      }

      for (const k of Object.keys(pathEls)) {
        const item = pathEls[k];
        const { ov, glow, lut, head, halo } = item;
        const b = best[k];
        if (!b) {
          if (!item.hidden) {
            ov.setAttribute("stroke-opacity", "0");
            glow?.setAttribute("stroke-opacity", "0");
            head?.setAttribute("opacity", "0");
            halo?.setAttribute("opacity", "0");
            item.hidden = true;
          }
          continue;
        }
        item.hidden = false;
        const color = TONE[b.tone];
        ov.setAttribute("stroke", color);
        ov.setAttribute("stroke-opacity", String(b.alpha));
        if (glow) {
          glow.setAttribute("stroke", color);
          glow.setAttribute("stroke-opacity", String(b.alpha * 0.42));
        }

        if (b.laps > 0) {
          const pos = ((b.p * b.laps) % 1) * 100;
          const tail = 32;
          const dash = `${tail} ${100 - tail}`;
          const offset = String((((tail - pos) % 100) + 100) % 100);
          ov.setAttribute("stroke-dasharray", dash);
          ov.setAttribute("stroke-dashoffset", offset);
          glow?.setAttribute("stroke-dasharray", dash);
          glow?.setAttribute("stroke-dashoffset", offset);
          const pt = lookupLUT(lut, pos / 100);
          if (head) {
            head.setAttribute("cx", pt.x.toFixed(1));
            head.setAttribute("cy", pt.y.toFixed(1));
            head.setAttribute("fill", "#ffffff");
            head.setAttribute("opacity", String(b.alpha));
          }
          if (halo) {
            halo.setAttribute("cx", pt.x.toFixed(1));
            halo.setAttribute("cy", pt.y.toFixed(1));
            halo.setAttribute("fill", color);
            halo.setAttribute("opacity", String(b.alpha * 0.55));
          }
        } else {
          const pp = b.p * b.frac;
          const L = pp * 100;
          const dash = b.rev ? `0 ${100 - L} ${L} 100` : `${L} 200`;
          ov.setAttribute("stroke-dasharray", dash);
          ov.setAttribute("stroke-dashoffset", "0");
          glow?.setAttribute("stroke-dasharray", dash);
          glow?.setAttribute("stroke-dashoffset", "0");
          if (b.p < 1) {
            const frac = b.rev ? 1 - pp : pp;
            const pt = lookupLUT(lut, frac);
            if (head) {
              head.setAttribute("cx", pt.x.toFixed(1));
              head.setAttribute("cy", pt.y.toFixed(1));
              head.setAttribute("fill", "#ffffff");
              head.setAttribute("opacity", String(b.alpha));
            }
            if (halo) {
              halo.setAttribute("cx", pt.x.toFixed(1));
              halo.setAttribute("cy", pt.y.toFixed(1));
              halo.setAttribute("fill", color);
              halo.setAttribute("opacity", String(b.alpha * 0.6));
            }
          } else {
            head?.setAttribute("opacity", "0");
            halo?.setAttribute("opacity", "0");
          }
        }
      }

      for (const k of Object.keys(nodeEls)) {
        const node = nodeEls[k];
        const { core, ring } = node;
        const b = best[k];
        const def = NODES[k];
        if (!core) continue;
        if (!b) {
          if (!node.hidden) {
            core.setAttribute("opacity", "0");
            ring?.setAttribute("opacity", "0");
            node.hidden = true;
          }
          continue;
        }
        node.hidden = false;
        const grow = 1 + 0.7 * Math.sin(Math.min(1, b.p) * Math.PI * 0.5) * b.alpha;
        const fillCol = b.tone === "norm" ? def.color : TONE[b.tone];
        core.setAttribute("rx", (def.rx * grow).toFixed(2));
        core.setAttribute("ry", (def.ry * grow).toFixed(2));
        core.setAttribute("fill", fillCol);
        core.setAttribute("opacity", String(0.4 + 0.6 * b.alpha));

        if (ring) {
          const ringScale = 1.25 + b.p * 1.4;
          ring.setAttribute("rx", (def.rx * ringScale).toFixed(2));
          ring.setAttribute("ry", (def.ry * ringScale).toFixed(2));
          ring.setAttribute("stroke", fillCol);
          ring.setAttribute("opacity", String(Math.max(0, (1 - b.p) * b.alpha * 0.85)));
        }
      }

      for (const k of Object.keys(blockEls)) {
        const item = blockEls[k];
        if (!item?.el) continue;
        const b = best[k];
        const show = b && b.block && b.p >= 0.96 ? b.alpha : b && b.block ? 0.35 * b.p : 0;
        const val = show === 0 ? "0" : show.toFixed(2);
        if (item.lastVal !== val) {
          item.el.setAttribute("opacity", val);
          item.lastVal = val;
        }
      }

      // موج تحریک میوکارد (با گرادیان نرم + حلقه موج پیش‌رونده)
      liveSc.acts.forEach((a, i) => {
        const els = actEls[i];
        if (!els?.fill || !els.ring) return;
        let u = tau - a.t0;
        if (u < 0) u += loop;
        const hold = a.r === "RA" || a.r === "LA" ? 0.05 : 0.1;
        const fade = a.r === "RA" || a.r === "LA" ? 0.18 : 0.3;
        if (u < 0 || u > a.d + hold + fade) {
          if (!els.hidden) {
            els.fill.setAttribute("opacity", "0");
            els.ring.setAttribute("opacity", "0");
            els.hidden = true;
          }
          return;
        }
        els.hidden = false;
        const bb = BBOX[a.r];
        const rmax =
          Math.max(
            Math.hypot(a.ox - bb[0], a.oy - bb[1]),
            Math.hypot(a.ox - bb[2], a.oy - bb[1]),
            Math.hypot(a.ox - bb[0], a.oy - bb[3]),
            Math.hypot(a.ox - bb[2], a.oy - bb[3])
          ) + 12;
        const prog = Math.min(1, u / a.d);
        const eased = 1 - (1 - prog) * (1 - prog);
        const r = rmax * eased;
        let alpha = 0.72;
        if (u > a.d + hold) alpha = 0.72 * (1 - (u - a.d - hold) / fade);
        els.fill.setAttribute("r", r.toFixed(1));
        els.fill.setAttribute("opacity", String(Math.max(0, alpha)));
        els.ring.setAttribute("r", r.toFixed(1));
        els.ring.setAttribute("opacity", prog < 1 ? String(0.85 * (1 - prog * 0.4)) : "0");
      });

      // موجک‌های بازورودی آشفته در فیبریلاسیون (قوس‌های چرخان به‌جای نقطه ساده)
      if (liveSc.chaos) {
        const isAtrial = liveSc.chaos === "atrial";
        const tt = tau * 7.2 + 3;
        wavelets.forEach((wl, i) => {
          const ph = waveletPhase[i];
          // در AFib تمرکز بیشتر روی دهلیز چپ (اطراف سیاهرگ‌های ریوی) و دهلیز راست
          const regionIdx = isAtrial ? (i % 3 === 0 ? 0 : 1) : i % 2;
          const bb = isAtrial ? (regionIdx === 0 ? BBOX.RA : BBOX.LA) : regionIdx === 0 ? BBOX.RV : BBOX.LV;
          const w = bb[2] - bb[0] - 24;
          const h = bb[3] - bb[1] - 28;
          const spd = isAtrial ? 1.05 : 1.55;
          const x = bb[0] + 12 + w * (0.5 + 0.5 * Math.sin(tt * spd * ph.a + ph.p));
          const y = bb[1] + 14 + h * (0.5 + 0.5 * Math.sin(tt * spd * ph.b * 1.28 + ph.q));
          const deg = (tt * ph.rotSpeed + i * 45) % 360;
          wl.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(0)})`);
          wl.setAttribute("stroke-opacity", String(0.45 + 0.55 * Math.abs(Math.sin(tt * 1.6 * ph.a + i))));
        });
      }

      // مکانیک دیواره و حفره‌های قلب منطبق بر فیزیولوژی و منابع علمی:
      // - در ریتم‌های صرفاً لرزشی (دهلیز AFib و فلاتر؛ بطن VF و تورساد): تغییر حجم/جمع‌شدن حفره (scale = 1) وجود ندارد و فقط لرزش ریز و سریع دیده می‌شود
      // - در ریتم‌های دارای انقباض مؤثر: انقباض واضح و قوی با حفظ تکیه‌گاه دریچه‌های AV بدون درز و بدون اختلال در نمایش سیستم گره‌ای
      const tQuiv = quiverTimeRef.current;

      // ۱) وضعیت مکانیکی دهلیزها
      if (liveSc.id === "pea") {
        // در PEA فعالیت الکتریکی برقرار است ولی هیچ پاسخ مکانیکی (انقباض یا لرزش) وجود ندارد
        quiverEls.ra?.removeAttribute("transform");
        quiverEls.la?.removeAttribute("transform");
        quiverEls.atriaWall?.removeAttribute("transform");
        shimmerEls.ra?.setAttribute("opacity", "0");
        shimmerEls.la?.setAttribute("opacity", "0");
      } else if (liveSc.id === "afib") {
        // فیبریلاسیون دهلیزی: بدون تغییر حجم و بدون انقباض (sx=1, sy=1) — فقط لرزش ریز، سریع و نامنظم
        const rax = 0.72 * Math.sin(tQuiv * 68) + 0.44 * Math.cos(tQuiv * 97 + 0.7);
        const ray = 0.68 * Math.cos(tQuiv * 74 + 1.1) + 0.42 * Math.sin(tQuiv * 105);
        const lax = 0.76 * Math.sin(tQuiv * 71 + 2.1) + 0.46 * Math.cos(tQuiv * 101);
        const lay = 0.7 * Math.sin(tQuiv * 79 + 0.4) + 0.44 * Math.cos(tQuiv * 109 + 1.8);

        setQuiver(quiverEls.ra, rax, ray, 1, 1, 140, 132);
        setQuiver(quiverEls.la, lax, lay, 1, 1, 276, 132);
        setQuiver(quiverEls.atriaWall, (rax + lax) * 0.45, (ray + lay) * 0.4, 1, 1, 210, 178);

        shimmerEls.ra?.setAttribute("fill", "#ff6bb0");
        shimmerEls.la?.setAttribute("fill", "#ff6bb0");
        shimmerEls.ra?.setAttribute("opacity", (0.13 + 0.05 * Math.sin(tQuiv * 62)).toFixed(3));
        shimmerEls.la?.setAttribute("opacity", (0.14 + 0.05 * Math.cos(tQuiv * 67 + 0.8)).toFixed(3));
      } else if (liveSc.id === "aflutter") {
        // فلاتر دهلیزی: بدون انقباض پمپاژی و تغییر حجم (sx=1, sy=1) — فقط لرزش ریز و سریع موج فلاتر
        const ph = tQuiv * 38;
        const rax = 0.65 * Math.sin(ph) + 0.25 * Math.sin(ph * 2.1);
        const ray = 0.6 * Math.cos(ph * 1.1);
        const lax = 0.6 * Math.sin(ph - 0.8) + 0.22 * Math.sin((ph - 0.8) * 2.1);
        const lay = 0.55 * Math.cos((ph - 0.8) * 1.1);

        setQuiver(quiverEls.ra, rax, ray, 1, 1, 140, 132);
        setQuiver(quiverEls.la, lax, lay, 1, 1, 276, 132);
        setQuiver(quiverEls.atriaWall, (rax + lax) * 0.4, (ray + lay) * 0.4, 1, 1, 210, 178);

        shimmerEls.ra?.setAttribute("fill", "#38bdf8");
        shimmerEls.la?.setAttribute("fill", "#38bdf8");
        shimmerEls.ra?.setAttribute("opacity", (0.12 + 0.05 * Math.sin(ph)).toFixed(3));
        shimmerEls.la?.setAttribute("opacity", (0.12 + 0.05 * Math.sin(ph - 0.8)).toFixed(3));
      } else {
        const durRA = getRegionMechDur(liveSc.acts, "RA", loop);
        const durLA = getRegionMechDur(liveSc.acts, "LA", loop);
        // در AVNRT و اتصالی دهلیز مقابل دریچهٔ بستهٔ AV منقبض می‌شود (دامنه تخلیه محدودتر است)
        const atrialScale =
          liveSc.id === "avnrt" ? 0.36 : liveSc.id === "junctional" ? 0.55 : liveSc.id === "vtach" ? 0.48 : 1.0;
        const cRA = getChamberContraction(liveSc.acts, "RA", tau, loop, durRA) * atrialScale;
        const cLA = getChamberContraction(liveSc.acts, "LA", tau, loop, durLA) * atrialScale;
        const cAtria = Math.max(cRA, cLA);

        if (cRA > 0.002) {
          setQuiver(quiverEls.ra, 0, 0, 1 - 0.24 * cRA, 1 - 0.21 * cRA, 186, 178);
        } else {
          quiverEls.ra?.removeAttribute("transform");
        }
        if (cLA > 0.002) {
          setQuiver(quiverEls.la, 0, 0, 1 - 0.24 * cLA, 1 - 0.21 * cLA, 228, 178);
        } else {
          quiverEls.la?.removeAttribute("transform");
        }
        if (cAtria > 0.002) {
          setQuiver(quiverEls.atriaWall, 0, 0, 1 - 0.11 * cAtria, 1 - 0.1 * cAtria, 210, 195);
        } else {
          quiverEls.atriaWall?.removeAttribute("transform");
        }
        shimmerEls.ra?.setAttribute("opacity", "0");
        shimmerEls.la?.setAttribute("opacity", "0");
      }

      // ۲) وضعیت مکانیکی بطن‌ها
      if (liveSc.id === "pea") {
        // در PEA هیچ انقباض بطنی و نبضی رخ نمی‌دهد (گسست الکتریکی-مکانیکی)
        quiverEls.rv?.removeAttribute("transform");
        quiverEls.lv?.removeAttribute("transform");
        quiverEls.ventWall?.removeAttribute("transform");
        shimmerEls.rv?.setAttribute("opacity", "0");
        shimmerEls.lv?.setAttribute("opacity", "0");
      } else if (liveSc.id === "vfib" || liveSc.id === "torsades") {
        // در VF و تورساد دو پوآنت: هیچ تغییر حجم یا انقباض هماهنگی وجود ندارد (sx=1, sy=1) — فقط لرزش ریز و سریع میوکارد
        const isTdP = liveSc.id === "torsades";
        const twistPhase = isTdP ? Math.sin((simTimeRef.current * Math.PI * 2) / 4.5) : 0;

        const rvx = 0.85 * Math.sin(tQuiv * 62) + 0.5 * Math.cos(tQuiv * 91 + 0.9);
        const rvy = 0.78 * Math.cos(tQuiv * 69 + 1.4) + 0.45 * Math.sin(tQuiv * 99);
        const lvx = 0.88 * Math.sin(tQuiv * 66 + 2.2) + 0.52 * Math.cos(tQuiv * 95);
        const lvy = 0.8 * Math.sin(tQuiv * 73 + 0.6) + 0.48 * Math.cos(tQuiv * 103 + 1.7);

        setQuiver(quiverEls.rv, rvx, rvy, 1, 1, 160, 295);
        setQuiver(quiverEls.lv, lvx, lvy, 1, 1, 282, 295);
        setQuiver(quiverEls.ventWall, (rvx + lvx) * 0.45, (rvy + lvy) * 0.4, 1, 1, 215, 212);

        shimmerEls.rv?.setAttribute("fill", isTdP && twistPhase > 0 ? "#38bdf8" : "#ff6bb0");
        shimmerEls.lv?.setAttribute("fill", isTdP && twistPhase < 0 ? "#38bdf8" : "#ff6bb0");
        shimmerEls.rv?.setAttribute("opacity", (0.14 + 0.06 * Math.sin(tQuiv * 58)).toFixed(3));
        shimmerEls.lv?.setAttribute("opacity", (0.15 + 0.06 * Math.cos(tQuiv * 63 + 1.1)).toFixed(3));
      } else {
        const durRV = getRegionMechDur(liveSc.acts, "RV", loop);
        const durLV = getRegionMechDur(liveSc.acts, "LV", loop);
        // در VT مونومورفیک پمپاژ بسیار ضعیف و سطحی است؛ در سایر ریتم‌های دارای انقباض، سیستول پرقدرت و واضح دیده می‌شود
        const activeRate = bpmRef.current || 75;
        const rateStrokeScale =
          liveSc.id === "vtach"
            ? 0.28
            : activeRate > 110
            ? Math.max(0.75, Math.min(1.0, 1.15 - activeRate / 420))
            : 1.0;
        const useStarling = liveSc.id === "afib" || liveSc.id === "pvc" || liveSc.id === "mat";
        const cRV = getChamberContraction(liveSc.acts, "RV", tau, loop, durRV, useStarling) * rateStrokeScale;
        const cLV = getChamberContraction(liveSc.acts, "LV", tau, loop, durLV, useStarling) * rateStrokeScale;
        const cVent = Math.max(cRV, cLV);

        if (cRV > 0.002) {
          setQuiver(quiverEls.rv, 0, 0, 1 - 0.26 * cRV, 1 - 0.19 * cRV, 196, 206);
        } else {
          quiverEls.rv?.removeAttribute("transform");
        }
        if (cLV > 0.002) {
          setQuiver(quiverEls.lv, 0, 0, 1 - 0.28 * cLV, 1 - 0.2 * cLV, 232, 206);
        } else {
          quiverEls.lv?.removeAttribute("transform");
        }
        if (cVent > 0.002) {
          setQuiver(quiverEls.ventWall, 0, 0, 1 - 0.125 * cVent, 1 - 0.115 * cVent, 215, 195);
        } else {
          quiverEls.ventWall?.removeAttribute("transform");
        }
        shimmerEls.rv?.setAttribute("opacity", "0");
        shimmerEls.lv?.setAttribute("opacity", "0");
      }
      }

      // رسم هم‌زمان نوار قلب با کالیبراسیون استاندارد (۲۵ میلی‌متر بر ثانیه، ۱۰ میلی‌متر بر میلی‌ولت)
      const canvas = ecgCanvasRef.current;
      const wrap = ecgWrapRef.current;
      if (canvas && wrap) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = wrap.clientWidth;
        const height = wrap.clientHeight > 0 ? wrap.clientHeight : 225;
        if (width > 0 && (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr))) {
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
          canvas.style.width = `${width}px`;
          canvas.style.height = `${height}px`;
        }
        const ctx = canvas.getContext("2d");
        if (ctx && width > 0) {
          ctx.save();
          ctx.scale(dpr, dpr);

          const isOsc = oscRef.current;
          const theme = isOsc
            ? {
                bg: "#08140c",
                majorGrid: "#1b3320",
                minorGrid: "#0e2013",
                glow: "#39ff14",
                wave: "#4eff24",
                labelText: "#6ee7b7",
                hudText: "#34d399",
              }
            : {
                bg: "#fff8f5",
                majorGrid: "#ffcbc4",
                minorGrid: "#ffe8e6",
                glow: "transparent",
                wave: "#dd1c24",
                labelText: "#ea580c",
                hudText: "#1e293b",
              };

          const pixelsPerSecond = paperSpeedRef.current * 5; // ۱۲٫۵، ۲۵ یا ۵۰ میلی‌متر بر ثانیه
          const centerY = Math.round(height * 0.56);

          // کش کردن پس‌زمینه و شبکهٔ ثابت برای جلوگیری از رسم ده‌ها خط در هر فریم
          const gridKey = `${width}|${height}|${dpr}|${centerY}|${isOsc ? 1 : 0}`;
          let gridEntry = ecgGridCacheRef.current;
          if (!gridEntry || gridEntry.key !== gridKey) {
            const off = gridEntry?.canvas ?? document.createElement("canvas");
            off.width = Math.round(width * dpr);
            off.height = Math.round(height * dpr);
            const gctx = off.getContext("2d");
            if (gctx) {
              gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              gctx.fillStyle = theme.bg;
              gctx.fillRect(0, 0, width, height);

              // شبکهٔ کوچک ۱ میلی‌متری (۵ پیکسل = ۰٫۰۴ ثانیه)
              gctx.lineWidth = 0.5;
              gctx.strokeStyle = theme.minorGrid;
              gctx.beginPath();
              for (let x = 0; x < width; x += 5) {
                gctx.moveTo(x, 0);
                gctx.lineTo(x, height);
              }
              for (let y = centerY; y < height; y += 5) {
                gctx.moveTo(0, y);
                gctx.lineTo(width, y);
              }
              for (let y = centerY; y >= 0; y -= 5) {
                gctx.moveTo(0, y);
                gctx.lineTo(width, y);
              }
              gctx.stroke();

              // شبکهٔ بزرگ ۵ میلی‌متری (۲۵ پیکسل = ۰٫۲ ثانیه، ۱۰ پیکسل × ۵ = ۵۰ پیکسل بر میلی‌ولت)
              gctx.lineWidth = 1;
              gctx.strokeStyle = theme.majorGrid;
              gctx.beginPath();
              for (let x = 0; x < width; x += 25) {
                gctx.moveTo(x, 0);
                gctx.lineTo(x, height);
              }
              for (let y = centerY; y < height; y += 25) {
                gctx.moveTo(0, y);
                gctx.lineTo(width, y);
              }
              for (let y = centerY; y >= 0; y -= 25) {
                gctx.moveTo(0, y);
                gctx.lineTo(width, y);
              }
              gctx.stroke();
            }
            gridEntry = { canvas: off, key: gridKey };
            ecgGridCacheRef.current = gridEntry;
          }
          ctx.drawImage(gridEntry.canvas, 0, 0, width, height);

          const rightPad = 16;
          const simNow = simTimeRef.current;
          const usableWidth = Math.max(60, width - rightPad);
          const windowSec = usableWidth / pixelsPerSecond;
          const stepSec = Math.min(0.004, 1 / pixelsPerSecond);
          const sampleCount = Math.ceil(windowSec / stepSec);
          const activeBpm = bpmRef.current;

          const sampled: { x: number; y: number; t: number; label: string; isBeatPeak: boolean }[] = [];
          ctx.save();
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          ctx.beginPath();
          for (let i = 0; i <= sampleCount; i++) {
            const sampleT = simNow - windowSec + (i / sampleCount) * windowSec;
            const pt = evalECGPoint(liveSc, sampleT, activeBpm);
            const sx = width - rightPad - (simNow - sampleT) * pixelsPerSecond;
            const sy = centerY - pt.yVal * (50.0 / 70.0);
            sampled.push({ x: sx, y: sy, t: sampleT, label: pt.label, isBeatPeak: pt.isBeatPeak });
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }

          if (isOsc) {
            // هالهٔ نئونی سبک چندلایه بدون shadowBlur سنگین در موبایل
            ctx.save();
            ctx.globalAlpha = 0.24;
            ctx.lineWidth = 6.0;
            ctx.strokeStyle = theme.glow;
            ctx.stroke();
            ctx.restore();
          }

          ctx.lineWidth = 2.3;
          ctx.strokeStyle = theme.wave;
          ctx.stroke();

          // نقطهٔ قلم زنده در لبهٔ راست مانیتور
          const lastSample = sampled[sampled.length - 1];
          if (lastSample) {
            ctx.fillStyle = isOsc ? "#ffffff" : theme.wave;
            ctx.beginPath();
            ctx.arc(lastSample.x, lastSample.y, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // برچسب امواج هنگام توقف حرکت (دقیقاً مشابه صفحهٔ اصلی)
          if (!playingRef.current && labelsRef.current && liveSc.id !== "vfib") {
            ctx.font = "bold 11px system-ui, Vazirmatn, sans-serif";
            ctx.textAlign = "center";
            const lastLabelTime: Record<string, number> = {};
            const lastLabelX: Record<string, number> = {};
            for (let i = 4; i < sampled.length - 4; i++) {
              const p = sampled[i];
              if (!p.label) continue;
              const prevSame = sampled[i - 1]?.label === p.label;
              if (prevSame && !p.isBeatPeak && p.label !== "F") continue;
              const keyGroup =
                p.label === "Delta" || p.label === "PVC" || p.label === "PVC (Run)" || p.label === "Para" || p.label === "Fusion"
                  ? "QRS"
                  : p.label === "P'" || p.label === "P''" || p.label === "P'''" || p.label === "P' (Run)" || p.label === "P⁻"
                  ? "P"
                  : p.label;
              const minGap = p.label === "F" ? 0.16 : p.label === "TdP" ? 0.55 : 0.25;
              if (lastLabelTime[keyGroup] !== undefined && p.t - lastLabelTime[keyGroup] < minGap) continue;
              if (lastLabelX[keyGroup] !== undefined && p.x - lastLabelX[keyGroup] < 20) continue;
              if (p.x < 32 || p.x > width - 32) continue;

              const isBelow =
                p.label === "P" || p.label === "P'" || p.label === "P''" || p.label === "P'''" || p.label === "P' (Run)" || p.label === "P⁻";
              const textY = isBelow ? Math.min(height - 10, p.y + 22) : Math.max(16, p.y - 14);
              const lineY = isBelow ? textY - 11 : textY + 3;
              const rectY = textY - 10;

              ctx.strokeStyle = isOsc ? "rgba(57, 255, 20, 0.3)" : "rgba(221, 28, 36, 0.25)";
              ctx.setLineDash([2, 3]);
              ctx.beginPath();
              ctx.moveTo(p.x, lineY);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
              ctx.setLineDash([]);

              const tw = ctx.measureText(p.label).width;
              ctx.fillStyle = theme.bg;
              ctx.fillRect(p.x - tw / 2 - 4, rectY, tw + 8, 12);

              ctx.fillStyle = theme.labelText;
              ctx.fillText(p.label, p.x, textY);
              lastLabelTime[keyGroup] = p.t;
              lastLabelX[keyGroup] = p.x;
            }
          }

          // کادر نمایش لید و ضربان قلب (مشابه مانیتور صفحهٔ اصلی)
          ctx.fillStyle = isOsc ? "rgba(16, 185, 129, 0.16)" : "rgba(255, 255, 255, 0.85)";
          ctx.fillRect(10, 10, 152, 46);
          ctx.strokeStyle = theme.majorGrid;
          ctx.lineWidth = 1;
          ctx.strokeRect(10, 10, 152, 46);

          ctx.fillStyle = theme.hudText;
          ctx.font = "bold 11px system-ui, Vazirmatn, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(`Lead ${liveSc.lead}  •  پایش قلبی`, 18, 25);

          const bpmNum = liveSc.id === "vfib" ? 0 : activeBpm;
          const hrText = liveSc.id === "vfib" ? "--- HR (VF)" : `${bpmNum} HR`;
          ctx.fillStyle = theme.wave;
          ctx.font = "bold 16px monospace";
          ctx.fillText(hrText, 18, 46);

          if (lastSample && bpmNum > 0) {
            ctx.fillStyle = theme.wave;
            ctx.beginPath();
            ctx.arc(144, 38, lastSample.isBeatPeak ? 5.5 : 3, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
      }
    };

    const onResize = () => {
      needsDrawRef.current = true;
    };
    window.addEventListener("resize", onResize);

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        simTimeRef.current += dt * speedRef.current;
        quiverTimeRef.current += dt;
        const loopNow = adaptedScRef.current.loop;
        const tau = ((simTimeRef.current % loopNow) + loopNow) % loopNow;
        draw(tau);
        needsDrawRef.current = false;
      } else if (needsDrawRef.current) {
        const loopNow = adaptedScRef.current.loop;
        const tau = ((simTimeRef.current % loopNow) + loopNow) % loopNow;
        draw(tau);
        needsDrawRef.current = false;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(raf);
    };
  }, [effectiveSc, viewMode]);

  const visibleScenarios = SCENARIOS.filter((s) => s.group === group && !s.treatmentOnly);
  const hasPacemaker = effectiveSc.segs.some((s) => s.k === "paceLead");
  const hasEctA = effectiveSc.segs.some((s) => s.k === "ectA");
  const hasEctLowRA = effectiveSc.segs.some((s) => s.k === "ectLowRA");
  const hasEctLA = effectiveSc.segs.some((s) => s.k === "ectLA");
  const waveletCount = effectiveSc.chaos === "atrial" ? 12 : effectiveSc.chaos === "vent" ? 18 : 0;
  const blockKeys: string[] = Array.from<string>(
    new Set<string>(effectiveSc.segs.filter((s) => s.block).map((s) => s.k))
  );

  return (
    <div className="cs-page" dir="rtl">
      <header className="cs-header">
        <button type="button" className="cs-back" onClick={onBack} aria-label="بازگشت به صفحه اصلی">
          <span aria-hidden="true">›</span> بازگشت
        </button>
        <div className="cs-header-text">
          <h1>تحلیل سیستم گره‌ای و هدایت الکتریکی قلب</h1>
          <p>شبیه‌سازی تشریحی مسیر تکانه، تأخیر گره AV، بلوک‌ها و آریتمی‌ها هم‌زمان با نوار قلب</p>
        </div>
      </header>

      <main className="cs-main">
        {/* انتخاب ریتم */}
        <section className="cs-card cs-selector" aria-label="انتخاب ریتم">
          <div className="cs-tabs" role="tablist" aria-label="دستهٔ ریتم">
            {GROUPS.map((gp) => (
              <button
                key={gp.id}
                type="button"
                role="tab"
                aria-selected={group === gp.id}
                className={"cs-tab" + (group === gp.id ? " is-active" : "")}
                onClick={() => {
                  setGroup(gp.id);
                  const first = SCENARIOS.find((s) => s.group === gp.id && !s.treatmentOnly);
                  if (first && first.group !== sc.group) selectScenario(first);
                }}
              >
                {gp.fa}
              </button>
            ))}
          </div>
          <div className="cs-chips" role="group" aria-label="ریتم‌ها">
            {visibleScenarios.map((s) => (
              <button
                key={s.id}
                type="button"
                className={"cs-chip" + (s.id === sc.id ? " is-active" : "")}
                aria-pressed={s.id === sc.id}
                onClick={() => selectScenario(s)}
              >
                {s.fa}
              </button>
            ))}
          </div>
        </section>

        {/* صحنهٔ انیمیشن */}
        <section className="cs-stage" aria-label="انیمیشن سیستم هدایت">
          <div className="cs-stage-title">
            <strong>{effectiveSc.fa}</strong>
            <span dir="ltr">{effectiveSc.en}</span>
          </div>

          {/* دو دکمهٔ بالای باکس نمایش قلب: درمان و نمایش گردش خون */}
          <div className="cs-stage-actions" role="toolbar" aria-label="ابزارهای بالای نمایشگر">
            <button
              type="button"
              className={"cs-stage-action-btn is-treat" + (showTreatment ? " is-active" : "")}
              aria-expanded={showTreatment}
              onClick={() => setShowTreatment((v) => !v)}
            >
              درمان
            </button>
            <button
              type="button"
              className={"cs-stage-action-btn is-circ" + (viewMode === "circulation" ? " is-active" : "")}
              aria-pressed={viewMode === "circulation"}
              onClick={() => setViewMode((m) => (m === "heart" ? "circulation" : "heart"))}
            >
              نمایش گردش خون
            </button>
          </div>

          {/* پنل روش‌های درمان */}
          {showTreatment && (
            <div className="cs-treat-panel" aria-label={`روش‌های درمان ${sc.fa}`}>
              <div className="cs-treat-head">
                <div>
                  <h3>روش‌های درمان: {sc.fa}</h3>
                  <p>با انتخاب هر روش، اثر اصلاحی آن به‌صورت زنده روی قلب، گردش خون و نوار قلب اعمال می‌شود.</p>
                </div>
                {treatmentPlan.supportsStabilityToggle && (
                  <div className="cs-stability-seg" role="group" aria-label="وضعیت همودینامیک بیمار">
                    <button
                      type="button"
                      className={"cs-stability-btn" + (stability === "stable" ? " is-active" : "")}
                      onClick={() => setStability("stable")}
                      aria-pressed={stability === "stable"}
                    >
                      پایدار همودینامیک
                    </button>
                    <button
                      type="button"
                      className={"cs-stability-btn is-unstable" + (stability === "unstable" ? " is-active" : "")}
                      onClick={() => setStability("unstable")}
                      aria-pressed={stability === "unstable"}
                    >
                      ناپایدار (شوک / افت فشار)
                    </button>
                  </div>
                )}
              </div>

              {treatmentPlan.cautionNote && (
                <p className="cs-treat-caution">{treatmentPlan.cautionNote}</p>
              )}

              {treatmentPlan.hasRateVsRhythmStrategy ? (
                <div className="cs-treat-strategies">
                  <div className="cs-treat-group">
                    <h4 className="cs-treat-group-title">سیاست ۱: کنترل ضربان (Rate Control)</h4>
                    <div className="cs-treat-grid">
                      {treatmentPlan.options
                        .filter((o) => o.category === "rate")
                        .map((opt) => {
                          const isSelected = appliedTreatment?.id === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className={"cs-treat-card" + (isSelected ? " is-applied" : "")}
                              onClick={() => applyTreatment(opt)}
                            >
                              <div className="cs-treat-card-top">
                                <span className="cs-treat-kind">{opt.strategyLabel}</span>
                                {stability === "stable" && <span className="cs-treat-rec">انتخاب رایج در پایداری</span>}
                              </div>
                              <strong>{opt.label}</strong>
                              <span>{opt.summary}</span>
                            </button>
                          );
                        })}
                    </div>
                  </div>

                  <div className="cs-treat-group">
                    <h4 className="cs-treat-group-title">سیاست ۲: کنترل ریتم (Rhythm Control — دارویی / شوک)</h4>
                    <div className="cs-treat-grid">
                      {treatmentPlan.options
                        .filter((o) => o.category !== "rate")
                        .map((opt) => {
                          const isSelected = appliedTreatment?.id === opt.id;
                          const highlightUrgent = stability === "unstable" && opt.priorityWhenUnstable;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className={
                                "cs-treat-card" +
                                (opt.isShock ? " is-shock" : "") +
                                (highlightUrgent ? " is-urgent" : "") +
                                (isSelected ? " is-applied" : "")
                              }
                              onClick={() => applyTreatment(opt)}
                            >
                              <div className="cs-treat-card-top">
                                <span className="cs-treat-kind">{opt.strategyLabel}</span>
                                {highlightUrgent && <span className="cs-treat-rec is-urgent">خط اول در ناپایداری</span>}
                              </div>
                              <strong>{opt.label}</strong>
                              <span>{opt.summary}</span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="cs-treat-grid">
                  {treatmentPlan.options.map((opt) => {
                    const isSelected = appliedTreatment?.id === opt.id;
                    const highlightUrgent = stability === "unstable" && opt.priorityWhenUnstable;
                    const highlightStable = stability === "stable" && opt.priorityWhenStable;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={
                          "cs-treat-card" +
                          (opt.isShock ? " is-shock" : "") +
                          (highlightUrgent ? " is-urgent" : "") +
                          (isSelected ? " is-applied" : "")
                        }
                        onClick={() => applyTreatment(opt)}
                      >
                        <div className="cs-treat-card-top">
                          <span className="cs-treat-kind">{opt.strategyLabel}</span>
                          {highlightUrgent && <span className="cs-treat-rec is-urgent">اولویت در ناپایداری</span>}
                          {!highlightUrgent && highlightStable && (
                            <span className="cs-treat-rec">مناسب وضعیت پایدار</span>
                          )}
                        </div>
                        <strong>{opt.label}</strong>
                        <span>{opt.summary}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* نتیجهٔ درمان اعمال‌شده */}
          {appliedTreatment && (
            <div className="cs-treat-outcome" role="status">
              <div className="cs-treat-outcome-text">
                <strong>{appliedTreatment.effect.outcomeTitle}</strong>
                <span>{appliedTreatment.effect.outcomeDesc}</span>
              </div>
              <button type="button" className="cs-treat-reset-btn" onClick={resetTreatment}>
                بازگشت به ریتم اولیه ({sc.fa})
              </button>
            </div>
          )}

          <div className="cs-stage-split">
            <div className="cs-stage-visual">
              {viewMode === "circulation" ? (
                <div className={"cs-stage-viewport" + (shockFlash ? " is-shock-flash" : "")}>
                  <CirculationView
                    scenario={effectiveSc}
                    bpm={bpm}
                    playing={playing}
                    playbackSpeed={playbackSpeed}
                    labels={labels}
                    simTimeRef={simTimeRef}
                    quiverTimeRef={quiverTimeRef}
                    onBackToHeart={() => setViewMode("heart")}
                  />
                </div>
              ) : (
                <div className={"cs-heart-wrap" + (shockFlash ? " is-shock-flash" : "")} dir="ltr">
                  <svg ref={svgRef} className="cs-heart" viewBox="0 0 420 460" role="img" aria-label={`قلب و سیستم هدایت؛ ${effectiveSc.fa}`}>
                    <defs>
                      <filter id="cs-glow" x="-40%" y="-40%" width="180%" height="180%">
                        <feGaussianBlur stdDeviation="3.2" result="b" />
                        <feMerge>
                          <feMergeNode in="b" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>

                      <radialGradient id="cs-bg" cx="50%" cy="44%" r="68%">
                        <stop offset="0%" stopColor="#162444" />
                        <stop offset="55%" stopColor="#0d172e" />
                        <stop offset="100%" stopColor="#070d1a" />
                      </radialGradient>

                      <linearGradient id="cs-myo" x1="15%" y1="10%" x2="85%" y2="95%">
                        <stop offset="0%" stopColor="#5e2437" />
                        <stop offset="50%" stopColor="#4a1a2b" />
                        <stop offset="100%" stopColor="#32101d" />
                      </linearGradient>

                      <radialGradient id="cs-ra-fill" cx="45%" cy="45%" r="65%">
                        <stop offset="0%" stopColor="#2f5287" />
                        <stop offset="100%" stopColor="#1a2f56" />
                      </radialGradient>
                      <radialGradient id="cs-rv-fill" cx="45%" cy="40%" r="68%">
                        <stop offset="0%" stopColor="#264373" />
                        <stop offset="100%" stopColor="#162849" />
                      </radialGradient>
                      <radialGradient id="cs-la-fill" cx="55%" cy="45%" r="65%">
                        <stop offset="0%" stopColor="#7a2d40" />
                        <stop offset="100%" stopColor="#481826" />
                      </radialGradient>
                      <radialGradient id="cs-lv-fill" cx="55%" cy="42%" r="68%">
                        <stop offset="0%" stopColor="#6c2536" />
                        <stop offset="100%" stopColor="#3e131f" />
                      </radialGradient>

                      <linearGradient id="cs-aorta" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#b04358" />
                        <stop offset="55%" stopColor="#872a3e" />
                        <stop offset="100%" stopColor="#5b1a29" />
                      </linearGradient>
                      <linearGradient id="cs-pa" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#6658ad" />
                        <stop offset="60%" stopColor="#463c82" />
                        <stop offset="100%" stopColor="#2f275c" />
                      </linearGradient>
                      <linearGradient id="cs-vc" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#2d4c7c" />
                        <stop offset="50%" stopColor="#436ca8" />
                        <stop offset="100%" stopColor="#264069" />
                      </linearGradient>

                      <radialGradient id="cs-wave-norm" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#fff7bf" stopOpacity="0.82" />
                        <stop offset="55%" stopColor="#ffd23f" stopOpacity="0.48" />
                        <stop offset="100%" stopColor="#ffd23f" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="cs-wave-ect" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#ffd6ec" stopOpacity="0.86" />
                        <stop offset="55%" stopColor="#ff6bb0" stopOpacity="0.5" />
                        <stop offset="100%" stopColor="#ff6bb0" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="cs-wave-re" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#ccf0ff" stopOpacity="0.84" />
                        <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.48" />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="cs-wave-acc" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#f0d9ff" stopOpacity="0.88" />
                        <stop offset="55%" stopColor="#c084fc" stopOpacity="0.55" />
                        <stop offset="100%" stopColor="#c084fc" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="cs-wave-pace" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#cffafe" stopOpacity="0.9" />
                        <stop offset="55%" stopColor="#22d3ee" stopOpacity="0.54" />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                      </radialGradient>

                      {(Object.keys(WAVE_CLIPS) as Region[]).map((r) => (
                        <clipPath id={`cs-clip-${r}`} key={r}>
                          <path d={WAVE_CLIPS[r]} />
                        </clipPath>
                      ))}
                      <clipPath id="cs-clip-atria-wall">
                        <rect x="40" y="30" width="340" height="167" />
                      </clipPath>
                      <clipPath id="cs-clip-vent-wall">
                        <rect x="40" y="193" width="340" height="260" />
                      </clipPath>
                    </defs>

                    <rect x="0" y="0" width="420" height="460" fill="url(#cs-bg)" rx="14" />

                    {/* هالهٔ پس‌زمینه قلب */}
                    <ellipse cx="215" cy="245" rx="158" ry="188" fill="#1b2c52" opacity="0.28" />

                    {/* رگ‌های بزرگ (قوس آئورت + شاخه‌ها، تنهٔ ریوی، بزرگ‌سیاهرگ‌های زبرین و زیرین، سیاهرگ‌های ریوی) */}
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                      {/* سیاهرگ‌های ریوی چپ (خروجی به دهلیز چپ) */}
                      <path d="M 326 106 C 348 98 364 90 382 86" stroke="#7d2e41" strokeWidth="11" />
                      <path d="M 328 136 C 350 138 366 142 384 146" stroke="#7d2e41" strokeWidth="11" />
                      {/* سیاهرگ‌های ریوی راست (پشت دهلیز راست به سمت دهلیز چپ) */}
                      <path d="M 308 112 L 326 106" stroke="#993b52" strokeWidth="9" opacity="0.65" />

                      {/* بزرگ‌سیاهرگ زبرین (SVC) و زیرین (IVC) */}
                      <path d="M 104 6 C 106 38 108 62 112 86" stroke="url(#cs-vc)" strokeWidth="25" />
                      <path d="M 104 6 C 106 38 108 62 112 86" stroke="#7ea8e6" strokeOpacity="0.28" strokeWidth="2" />
                      <path d="M 96 180 C 90 206 86 226 84 248" stroke="url(#cs-vc)" strokeWidth="21" />

                      {/* قوس آئورت و سه انشعاب فوقانی */}
                      <path d="M 244 46 L 238 12" stroke="url(#cs-aorta)" strokeWidth="10" />
                      <path d="M 268 40 L 268 8" stroke="url(#cs-aorta)" strokeWidth="9" />
                      <path d="M 292 46 L 298 14" stroke="url(#cs-aorta)" strokeWidth="9" />
                      <path d="M 222 198 C 212 128 214 66 244 46 C 276 26 314 48 318 92" stroke="url(#cs-aorta)" strokeWidth="28" />
                      <path d="M 222 198 C 212 128 214 66 244 46 C 276 26 314 48 318 92" stroke="#e58ca0" strokeOpacity="0.22" strokeWidth="2.5" />

                      {/* تنهٔ سرخرگ ریوی و دو انشعاب */}
                      <path d="M 184 82 C 160 66 134 58 108 58" stroke="url(#cs-pa)" strokeWidth="14" />
                      <path d="M 190 76 C 216 58 242 56 264 62" stroke="url(#cs-pa)" strokeWidth="13" opacity="0.85" />
                      <path d="M 166 202 C 154 148 162 96 190 74" stroke="url(#cs-pa)" strokeWidth="23" />
                      <path d="M 166 202 C 154 148 162 96 190 74" stroke="#a69be0" strokeOpacity="0.24" strokeWidth="2" />
                    </g>

                    {/* لایهٔ بیرونی میوکارد (تفکیک دهلیز و بطن برای نمایش لرزش فیبریلاسیون و فلاتر بدون درز) */}
                    <g clipPath="url(#cs-clip-atria-wall)">
                      <g data-quiver="atria-wall">
                        <path
                          d={OUTER_HEART}
                          fill="url(#cs-myo)"
                          stroke="#d68b9f"
                          strokeOpacity="0.45"
                          strokeWidth="2"
                        />
                      </g>
                    </g>
                    <g clipPath="url(#cs-clip-vent-wall)">
                      <g data-quiver="vent-wall">
                        <path
                          d={OUTER_HEART}
                          fill="url(#cs-myo)"
                          stroke="#d68b9f"
                          strokeOpacity="0.45"
                          strokeWidth="2"
                        />
                      </g>
                    </g>

                    {/* حفره‌های قلب */}
                    <g data-quiver="ra">
                      <path d={CHAMBERS.RA} fill="url(#cs-ra-fill)" stroke="#7fa6db" strokeOpacity="0.55" strokeWidth="1.5" />
                      <path data-shimmer="ra" d={CHAMBERS.RA} fill="#ff6bb0" opacity="0" />
                    </g>
                    <g data-quiver="la">
                      <path d={CHAMBERS.LA} fill="url(#cs-la-fill)" stroke="#d9899d" strokeOpacity="0.55" strokeWidth="1.5" />
                      <path data-shimmer="la" d={CHAMBERS.LA} fill="#ff6bb0" opacity="0" />
                    </g>
                    <g data-quiver="rv">
                      <path d={CHAMBERS.RV} fill="url(#cs-rv-fill)" stroke="#7fa6db" strokeOpacity="0.55" strokeWidth="1.5" />
                      <path data-shimmer="rv" d={CHAMBERS.RV} fill="#ff6bb0" opacity="0" />
                    </g>
                    <g data-quiver="lv">
                      <path d={CHAMBERS.LV} fill="url(#cs-lv-fill)" stroke="#d9899d" strokeOpacity="0.55" strokeWidth="1.5" />
                      <path data-shimmer="lv" d={CHAMBERS.LV} fill="#ff6bb0" opacity="0" />
                    </g>

                    {/* اسکلت فیبری دهلیزی-بطنی (عایق الکتریکی) و اشاره‌گر دریچه‌ها */}
                    <path d="M 80 195 Q 146 189 208 195 Q 272 189 340 196" fill="none" stroke="#dbe7ff" strokeOpacity="0.42" strokeWidth="5.5" strokeLinecap="round" />
                    <path d="M 122 193 L 138 212 M 176 193 L 160 212" stroke="#cbd5e1" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
                    <path d="M 244 193 L 260 214 M 302 194 L 284 214" stroke="#f5c2cf" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />

                    {/* عنوان حفره‌ها */}
                    <text className="cs-chamber" x="92" y="168">دهلیز راست</text>
                    <text className="cs-chamber" x="274" y="164">دهلیز چپ</text>
                    <text className="cs-chamber" x="122" y="324">بطن راست</text>
                    <text className="cs-chamber" x="274" y="380">بطن چپ</text>

                    {/* موج تحریک میوکاردی */}
                    {effectiveSc.acts.map((a, i) => {
                      const waveUrl =
                        a.tone === "ect"
                          ? "url(#cs-wave-ect)"
                          : a.tone === "re"
                          ? "url(#cs-wave-re)"
                          : a.tone === "acc"
                          ? "url(#cs-wave-acc)"
                          : a.tone === "pace"
                          ? "url(#cs-wave-pace)"
                          : "url(#cs-wave-norm)";
                      const ringCol =
                        a.tone === "ect"
                          ? "#ffd1e8"
                          : a.tone === "re"
                          ? "#bae6fd"
                          : a.tone === "acc"
                          ? "#e9d5ff"
                          : a.tone === "pace"
                          ? "#a5f3fc"
                          : "#fff4b3";
                      return (
                        <g key={i} clipPath={`url(#cs-clip-${a.r})`}>
                          <circle data-act={i} cx={a.ox} cy={a.oy} r="0" fill={waveUrl} opacity="0" />
                          <circle
                            data-actring={i}
                            cx={a.ox}
                            cy={a.oy}
                            r="0"
                            fill="none"
                            stroke={ringCol}
                            strokeWidth="2.6"
                            opacity="0"
                          />
                        </g>
                      );
                    })}

                    {/* کانون‌های دهانه سیاهرگ‌های ریوی در AFib */}
                    {effectiveSc.id === "afib" && (
                      <g opacity="0.9">
                        <circle cx="324" cy="108" r="6" fill="#ff6bb0" fillOpacity="0.42" stroke="#ff6bb0" strokeWidth="1.5" filter="url(#cs-glow)" />
                        <circle cx="326" cy="136" r="6" fill="#ff6bb0" fillOpacity="0.42" stroke="#ff6bb0" strokeWidth="1.5" filter="url(#cs-glow)" />
                      </g>
                    )}

                    {/* پل عضلانی برجستهٔ مسیر فرعی کنت در WPW */}
                    {effectiveSc.id === "wpw" && (
                      <g>
                        <path
                          d={PATHS.kent}
                          fill="none"
                          stroke="#c084fc"
                          strokeOpacity="0.26"
                          strokeWidth="10"
                          strokeLinecap="round"
                        />
                        <circle cx="318" cy="148" r="4.5" fill="#c084fc" stroke="#ffffff" strokeWidth="1.2" />
                        <circle cx="326" cy="238" r="4.5" fill="#c084fc" stroke="#ffffff" strokeWidth="1.2" />
                      </g>
                    )}

                    {/* مولد پیس‌میکر هنگام فعال‌سازی ضربان‌ساز */}
                    {hasPacemaker && (
                      <g>
                        <rect
                          x="18"
                          y="14"
                          width="56"
                          height="32"
                          rx="9"
                          fill="#1e293b"
                          stroke="#22d3ee"
                          strokeWidth="1.8"
                          filter="url(#cs-glow)"
                        />
                        <circle cx="29" cy="24" r="3" fill="#22d3ee" />
                        <text
                          x="51"
                          y="34"
                          textAnchor="middle"
                          fill="#a5f3fc"
                          style={{ fontSize: "9.5px", fontWeight: 700, fontFamily: "monospace" }}
                        >
                          PACE
                        </text>
                      </g>
                    )}

                    {/* مسیرهای تشریحی ساکن سیستم هدایت */}
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                      {Object.keys(PATHS).map((k) => {
                        const isEctMidPath = k === "ectA_av" || k === "ectA_la";
                        const isEctLowPath = k === "ectLow_av" || k === "ectLow_ra" || k === "ectLow_la";
                        const isEctLAPath = k === "ectLA_av" || k === "ectLA_ra";
                        const isEctPath = isEctMidPath || isEctLowPath || isEctLAPath;
                        const isDynamicOnly = k === "af_la" || k === "af_ra" || k === "flutterToAV";
                        const opacity =
                          k === "paceLead"
                            ? hasPacemaker
                              ? 0.9
                              : 0
                            : k === "kent"
                            ? effectiveSc.id === "wpw"
                              ? 0.95
                              : 0
                            : k === "flutterLoop"
                            ? effectiveSc.id === "aflutter"
                              ? 0.36
                              : 0
                            : k === "avnrtLoop"
                            ? effectiveSc.id === "avnrt"
                              ? 0.4
                              : 0
                            : isEctMidPath
                            ? hasEctA
                              ? 0.48
                              : 0
                            : isEctLowPath
                            ? hasEctLowRA
                              ? 0.48
                              : 0
                            : isEctLAPath
                            ? hasEctLA
                              ? 0.48
                              : 0
                            : isDynamicOnly
                            ? 0
                            : 0.45;
                        return (
                          <path
                            key={k}
                            d={PATHS[k]}
                            stroke={
                              k === "paceLead"
                                ? "#94a3b8"
                                : k === "kent"
                                ? "#c084fc"
                                : isEctMidPath
                                ? "#ff6bb0"
                                : isEctLowPath
                                ? "#a78bfa"
                                : isEctLAPath || k.endsWith("Loop")
                                ? "#38bdf8"
                                : "#b8cbe8"
                            }
                            strokeOpacity={opacity}
                            strokeWidth={
                              k === "kent"
                                ? 3.2
                                : k === "paceLead"
                                ? 2.8
                                : k.startsWith("pk") || k === "septal"
                                ? 1.7
                                : 2.5
                            }
                            strokeDasharray={k === "kent" ? "5 3.5" : isEctPath || k.endsWith("Loop") ? "3 4" : undefined}
                          />
                        );
                      })}
                    </g>

                    {/* گره‌ها (حالت پایه) */}
                    {Object.keys(NODES).map((k) => {
                      const n = NODES[k];
                      if (k === "ectA" && !hasEctA) return null;
                      if (k === "ectLowRA" && !hasEctLowRA) return null;
                      if (k === "ectLA" && !hasEctLA) return null;
                      if (k === "ventFocus" && !effectiveSc.segs.some((s) => s.k === "ventFocus")) return null;
                      if (k === "paceTip" && !hasPacemaker) return null;
                      if ((k === "tdp1" || k === "tdp2" || k === "tdp3" || k === "tdp4") && effectiveSc.id !== "torsades") return null;
                      return (
                        <ellipse
                          key={k}
                          cx={n.cx}
                          cy={n.cy}
                          rx={n.rx}
                          ry={n.ry}
                          transform={n.rot ? `rotate(${n.rot} ${n.cx} ${n.cy})` : undefined}
                          fill={n.color}
                          fillOpacity={effectiveSc.silentSA && k === "sa" ? 0.22 : 0.88}
                          stroke="#ffffff"
                          strokeOpacity={effectiveSc.silentSA && k === "sa" ? 0.35 : 0.85}
                          strokeWidth="1.3"
                        />
                      );
                    })}

                    {effectiveSc.silentSA && (
                      <g transform="translate(112 90)" stroke="#ff4d4d" strokeWidth="2.6" strokeLinecap="round">
                        <path d="M-8 -8 L8 8 M8 -8 L-8 8" />
                      </g>
                    )}

                    {/* لایهٔ درخشان انیمیشن هدایت تکانه */}
                    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                      {Object.keys(PATHS).map((k) => (
                        <React.Fragment key={k}>
                          {/* هالهٔ نرم مسیر */}
                          <path
                            data-glow={k}
                            d={PATHS[k]}
                            pathLength={100}
                            stroke="#ffd23f"
                            strokeWidth={k === "kent" ? 11.5 : k.startsWith("pk") || k === "septal" ? 7 : 8.5}
                            strokeOpacity="0"
                            strokeDasharray="0 200"
                            filter="url(#cs-glow)"
                          />
                          {/* هستهٔ پرنور ایمپالس */}
                          <path
                            data-ov={k}
                            d={PATHS[k]}
                            pathLength={100}
                            stroke="#ffd23f"
                            strokeWidth={k === "kent" ? 4.8 : k.startsWith("pk") || k === "septal" ? 3.2 : 4}
                            strokeOpacity="0"
                            strokeDasharray="0 200"
                          />
                          {/* سر درخشان ایمپالس */}
                          <circle data-halo={k} r={k === "kent" ? 10 : 8} fill="#ffd23f" opacity="0" filter="url(#cs-glow)" />
                          <circle data-head={k} r={k === "kent" ? 4.3 : 3.6} fill="#ffffff" opacity="0" />
                        </React.Fragment>
                      ))}

                      {Object.keys(NODES).map((k) => {
                        const n = NODES[k];
                        return (
                          <React.Fragment key={k}>
                            <ellipse
                              data-node-ring={k}
                              cx={n.cx}
                              cy={n.cy}
                              rx={n.rx}
                              ry={n.ry}
                              transform={n.rot ? `rotate(${n.rot} ${n.cx} ${n.cy})` : undefined}
                              fill="none"
                              stroke={n.color}
                              strokeWidth="2.2"
                              opacity="0"
                            />
                            <ellipse
                              data-node-ov={k}
                              cx={n.cx}
                              cy={n.cy}
                              rx={n.rx}
                              ry={n.ry}
                              transform={n.rot ? `rotate(${n.rot} ${n.cx} ${n.cy})` : undefined}
                              fill={n.color}
                              opacity="0"
                              filter="url(#cs-glow)"
                            />
                          </React.Fragment>
                        );
                      })}
                    </g>

                    {/* علامت بلوک */}
                    {blockKeys.map((k) => (
                      <g key={k} data-block={k} opacity="0">
                        <circle r="11" fill="#3a0808" stroke="#ff4d4d" strokeWidth="2.2" filter="url(#cs-glow)" />
                        <path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
                      </g>
                    ))}

                    {/* موجک‌های بازورودی آشفته در فیبریلاسیون */}
                    {waveletCount > 0 && (
                      <g filter="url(#cs-glow)">
                        {Array.from({ length: waveletCount }).map((_, i) => (
                          <g
                            key={i}
                            clipPath={`url(#cs-clip-${
                              effectiveSc.chaos === "atrial" ? (i % 3 === 0 ? "RA" : "LA") : i % 2 === 0 ? "RV" : "LV"
                            })`}
                          >
                            <path
                              data-wavelet={i}
                              d="M -8 2 Q 0 -9 8 2"
                              fill="none"
                              stroke="#ff6bb0"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              strokeOpacity="0.88"
                            />
                          </g>
                        ))}
                      </g>
                    )}

                    {/* برچسب‌های تشریحی */}
                    {labels && (
                      <g className="cs-labels">
                        <text x="94" y="74" textAnchor="end">SA</text>
                        <text x="208" y="164" textAnchor="start">AV</text>
                        <text x="196" y="218" textAnchor="end">هیس</text>
                        <text x="198" y="302" textAnchor="end">شاخه راست</text>
                        <text x="242" y="264" textAnchor="start">شاخه چپ</text>
                        <text x="310" y="228" textAnchor="start">LAF</text>
                        <text x="262" y="334" textAnchor="start">LPF</text>
                        <text x="256" y="72" textAnchor="middle">دسته باخمن</text>
                        <text x="132" y="392" textAnchor="middle">پورکنژ</text>
                        {effectiveSc.id === "wpw" && (
                          <g>
                            <line x1="344" y1="190" x2="362" y2="184" stroke="#c084fc" strokeWidth="1.6" />
                            <text x="412" y="180" textAnchor="end" fill="#e9d5ff">مسیر کنت</text>
                            <text x="412" y="195" textAnchor="end" fill="#c084fc" style={{ fontSize: "9.5px" }}>(بی‌گذر از AV)</text>
                          </g>
                        )}
                        {effectiveSc.id === "aflutter" && <text x="142" y="206" textAnchor="middle">مدار فلاتر</text>}
                        {effectiveSc.id === "avnrt" && <text x="152" y="206" textAnchor="middle">مدار AVNRT</text>}
                        {hasPacemaker && (
                          <g>
                            <text x="46" y="59" textAnchor="middle" fill="#67e8f9" style={{ fontSize: "9.5px", fontWeight: 700 }}>
                              پیس‌میکر
                            </text>
                            <text x="190" y="384" textAnchor="end" fill="#67e8f9" style={{ fontSize: "9.5px", fontWeight: 700 }}>
                              الکترود RV
                            </text>
                          </g>
                        )}
                      </g>
                    )}
                  </svg>
                </div>
              )}

              {viewMode === "heart" && (
                <div className="cs-legend" aria-label="راهنمای رنگ‌ها">
                  <span><i style={{ background: TONE.norm }} /> هدایت طبیعی</span>
                  <span><i style={{ background: TONE.ect }} /> کانون نابجا / هدایت عضلانی</span>
                  <span><i style={{ background: TONE.re }} /> مدار بازورودی</span>
                  <span><i style={{ background: TONE.acc }} /> مسیر فرعی</span>
                  <span><i style={{ background: TONE.block }} /> بلوک هدایت</span>
                  {hasPacemaker && <span><i style={{ background: TONE.pace }} /> ایمپالس پیس‌میکر</span>}
                </div>
              )}
            </div>

            <div className="cs-stage-rhythm">
              <div className={"cs-ecg" + (oscilloscopeTheme ? " is-osc" : "")}>
                <div className="cs-ecg-head">
                  <div>
                    <span>نوار قلب هم‌زمان (لید {effectiveSc.lead})</span>
                    <span className="cs-ecg-meta">
                      {" · "}
                      {effectiveSc.id === "vfib" ? "بی‌نظم (VF)" : `${bpm} ضربه/دقیقه`}
                    </span>
                  </div>
                  <div className="cs-ecg-actions">
                    <div className="cs-ecg-speed-seg" role="group" aria-label="سرعت نمایش نوار قلب">
                      {ECG_PAPER_SPEEDS.map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          className={"cs-ecg-speed-btn" + (paperSpeed === spd ? " is-active" : "")}
                          onClick={() => setPaperSpeed(spd)}
                          aria-pressed={paperSpeed === spd}
                        >
                          <span dir="ltr">{spd} mm/s</span>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className={"cs-ecg-theme-btn" + (oscilloscopeTheme ? " is-osc" : "")}
                      onClick={() => setOscilloscopeTheme((v) => !v)}
                    >
                      {oscilloscopeTheme ? "تم کاغذ صورتی" : "تم مانیتور سبز"}
                    </button>
                  </div>
                </div>
                <div ref={ecgWrapRef} className="cs-ecg-screen" dir="ltr">
                  <canvas
                    ref={ecgCanvasRef}
                    className="cs-ecg-canvas"
                    aria-label={`نوار قلب استاندارد برای ${effectiveSc.fa}`}
                  />
                  <div className="cs-ecg-cal">
                    <span>{paperSpeed} mm/s</span>
                    <span>10 mm/mV</span>
                  </div>
                </div>
              </div>

              <div className="cs-controls">
                <button type="button" className="cs-btn cs-btn-main" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
                  {playing ? "⏸ توقف" : "▶ پخش"}
                </button>
                <div className="cs-seg" role="group" aria-label="سرعت حرکت ایمپالس">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.v}
                      type="button"
                      className={"cs-seg-btn" + (playbackSpeed === s.v ? " is-active" : "")}
                      onClick={() => setPlaybackSpeed(s.v)}
                      aria-pressed={playbackSpeed === s.v}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <button type="button" className={"cs-btn" + (labels ? " is-on" : "")} onClick={() => setLabels((v) => !v)} aria-pressed={labels}>
                  برچسب‌ها
                </button>
              </div>

              <div className="cs-rate-bar" aria-label="تنظیم ریت قلب">
                <span className="cs-rate-label">ریت (ضربان):</span>
                {bpmMeta.base > 0 ? (
                  <div className="cs-rate-ctrl">
                    <button
                      type="button"
                      className="cs-rate-step"
                      onClick={() => setBpm((v) => Math.max(bpmMeta.min, v - 5))}
                      disabled={bpm <= bpmMeta.min}
                      aria-label="کاهش ریت"
                    >
                      −
                    </button>
                    <input
                      type="range"
                      dir="ltr"
                      className="cs-rate-slider"
                      min={bpmMeta.min}
                      max={bpmMeta.max}
                      step={1}
                      value={bpm}
                      onChange={(e) => setBpm(Number(e.target.value))}
                      aria-label="تنظیم ضربان قلب بر دقیقه"
                    />
                    <button
                      type="button"
                      className="cs-rate-step"
                      onClick={() => setBpm((v) => Math.min(bpmMeta.max, v + 5))}
                      disabled={bpm >= bpmMeta.max}
                      aria-label="افزایش ریت"
                    >
                      +
                    </button>
                    <span className="cs-rate-val" dir="ltr">
                      {bpm} BPM
                    </span>
                    {bpm !== bpmMeta.base && (
                      <button type="button" className="cs-rate-reset" onClick={() => setBpm(bpmMeta.base)}>
                        پیش‌فرض ({bpmMeta.base})
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="cs-rate-disabled">بی‌نظم (بدون ضربان منظم در VF)</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* توضیحات */}
        <section className="cs-info" aria-label="توضیحات ریتم">
          <article className="cs-card">
            <h2>{sc.fa}</h2>
            <p className="cs-rate"><b>فرکانس:</b> {sc.rate}</p>
            <p className="cs-summary">{sc.summary}</p>
          </article>

          <article className="cs-card">
            <h3>مسیر هدایت گام‌به‌گام</h3>
            <ol className="cs-steps">
              {sc.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </article>

          <article className="cs-card">
            <h3>نشانه‌های مهم در نوار قلب</h3>
            <ul className="cs-feat">
              {sc.features.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </article>

          <article className="cs-card cs-clinical">
            <h3>نکتهٔ بالینی</h3>
            <p>{sc.clinical}</p>
          </article>

          <article className="cs-card cs-abbr">
            <h3>راهنمای اختصارها</h3>
            <p>
              <b>SA:</b> گره سینوسی-دهلیزی (ضربان‌ساز طبیعی) · <b>AV:</b> گره دهلیزی-بطنی (تأخیر فیزیولوژیک) · <b>هیس:</b> دسته هیس ·
              <b> LAF / LPF:</b> نیم‌شاخه‌های قدامی و خلفی شاخه چپ · <b>پورکنژ:</b> شبکهٔ ساب‌اندوکاردیال هدایت سریع بطنی.
            </p>
            <p className="cs-note">نمای روبرو: سمت راست بیمار در سمت چپ تصویر است. زمان‌ها برای مشاهده کندتر نمایش داده می‌شوند و این صفحه فقط برای آموزش است.</p>
          </article>
        </section>
      </main>
    </div>
  );
}
