// داده‌های انیمیشن «تحلیل سیستم گره‌ای».
// همهٔ زمان‌ها بر حسب ثانیهٔ واقعیِ چرخهٔ ریتم هستند؛ سرعت نمایش در صفحه کندتر می‌شود.

export type Region = "RA" | "LA" | "RV" | "LV";
export type SegTone = "norm" | "ect" | "acc" | "block" | "re";

export interface Seg {
  /** شناسهٔ مسیر یا گره (مثل sa, av, rbb, lbb ...) */
  k: string;
  t0: number;
  d: number;
  cap?: string;
  /** تا چه کسری از مسیر پیش برود (برای بلوک: کمتر از ۱) */
  frac?: number;
  /** حرکت در جهت معکوس مسیر */
  rev?: boolean;
  tone?: SegTone;
  /** در انتهای مسیر علامت بلوک (X) نشان داده شود */
  block?: boolean;
  /** تعداد دورهای مدار بازورودی (برای حلقه‌ها) */
  laps?: number;
}

export interface Act {
  r: Region;
  ox: number;
  oy: number;
  t0: number;
  d: number;
  tone?: "norm" | "ect" | "re" | "acc";
}

export interface EcgEv {
  t: number;
  type: "P" | "Pe" | "Pr" | "QRS";
  kind?: "narrow" | "pvc" | "rbbb" | "lbbb" | "wpw" | "lafb";
}

export type ScenarioGroup = "normal" | "atrial" | "ventricular" | "avblock" | "bbb";

export interface Scenario {
  id: string;
  fa: string;
  en: string;
  group: ScenarioGroup;
  rate: string;
  loop: number;
  /** ضریب پیش‌فرض کندنمایی */
  slow: number;
  segs: Seg[];
  acts: Act[];
  ecg: EcgEv[];
  chaos?: "atrial" | "vent";
  /** گره‌هایی که خاموش/غیرفعال نمایش داده می‌شوند (علامت ✕ روی SA) */
  silentSA?: boolean;
  /** موج F فلاتر یا f فیبریلاسیون روی نوار */
  ecgNoise?: "flutter" | "afib" | "vf";
  lead: string;
  summary: string;
  steps: string[];
  features: string[];
  clinical: string;
}

export const GROUPS: { id: ScenarioGroup; fa: string }[] = [
  { id: "normal", fa: "سینوسی" },
  { id: "atrial", fa: "دهلیزی و اتصالی" },
  { id: "ventricular", fa: "بطنی" },
  { id: "avblock", fa: "بلوک AV" },
  { id: "bbb", fa: "بلوک شاخه‌ای" },
];

/* ------------------------------------------------------------------ */
/*  توابع سازندهٔ یک ضربان هدایت‌شده از گره سینوسی                      */
/* ------------------------------------------------------------------ */

interface BeatOpts {
  /** فاصلهٔ شروع P تا شروع QRS (ثانیه) */
  pr?: number;
  vent?: "normal" | "rbbb" | "lbbb" | "lafb" | "wpw";
  /** توقف تکانه: در گره AV، زیر آن (هیس) یا بلوک کامل دو شاخه */
  stop?: "av" | "his" | "bilateral";
  sinusTone?: SegTone;
}

interface Built {
  segs: Seg[];
  acts: Act[];
  ecg: EcgEv[];
}

function sinusBeat(at: number, o: BeatOpts = {}): Built {
  const pr = o.pr ?? 0.16;
  const vent = o.vent ?? "normal";
  const pOnset = at + 0.02;
  const qrs = pOnset + pr;
  const avStart = at + 0.09;
  const avEnd = Math.max(avStart + 0.03, qrs - 0.035);
  const segs: Seg[] = [];
  const acts: Act[] = [];
  const ecg: EcgEv[] = [];

  segs.push({ k: "sa", t0: at, d: 0.05, cap: "گره سینوسی-دهلیزی (SA) تکانه را تولید می‌کند", tone: o.sinusTone });
  segs.push({ k: "bachmann", t0: at + 0.01, d: 0.075, cap: "انتشار تکانه در دهلیزها (دسته باخمن به دهلیز چپ)" });
  segs.push({ k: "ant", t0: at + 0.015, d: 0.065 });
  segs.push({ k: "mid", t0: at + 0.02, d: 0.07, cap: "راه‌های بین‌گره‌ای، تکانه را به گره AV می‌رسانند" });
  segs.push({ k: "post", t0: at + 0.02, d: 0.075 });
  acts.push({ r: "RA", ox: 112, oy: 90, t0: pOnset, d: 0.08 });
  acts.push({ r: "LA", ox: 224, oy: 96, t0: at + 0.06, d: 0.08 });
  ecg.push({ t: pOnset + 0.045, type: "P" });

  if (o.stop === "av") {
    segs.push({
      k: "av", t0: avStart, d: Math.max(0.1, avEnd - avStart), frac: 1, block: true, tone: "block",
      cap: "تکانه در گره AV متوقف می‌شود (P بدون QRS)",
    });
    return { segs, acts, ecg };
  }

  segs.push({ k: "av", t0: avStart, d: avEnd - avStart, cap: "تأخیر فیزیولوژیک در گره AV (دروازه‌بان بطن‌ها)" });

  if (o.stop === "his" || o.stop === "bilateral") {
    segs.push({ k: "his", t0: avEnd, d: 0.025, cap: "تکانه به دسته هیس می‌رسد" });
    if (o.stop === "bilateral") {
      segs.push({ k: "rbb", t0: avEnd + 0.025, d: 0.035, frac: 0.35, block: true, tone: "block" });
      segs.push({
        k: "lbb", t0: avEnd + 0.025, d: 0.035, frac: 0.45, block: true, tone: "block",
        cap: "شاخهٔ باقی‌مانده نیز ناگهان بلوکه می‌شود (بلوک زیر گره AV و افت QRS)",
      });
    } else {
      segs.push({ k: "rbb", t0: avEnd + 0.025, d: 0.04, frac: 0.35, block: true, tone: "block", cap: "بلوک زیر گره AV: تکانه به بطن‌ها نمی‌رسد" });
      segs.push({ k: "lbb", t0: avEnd + 0.025, d: 0.04, frac: 0.4, block: true, tone: "block" });
    }
    return { segs, acts, ecg };
  }

  if (vent === "wpw") {
    // در WPW گره AV همچنان تأخیر فیزیولوژیک طبیعی دارد، اما مسیر فرعی کنت بدون تأخیر و سریع بطن را پیش‌تحریک می‌کند (موج دلتا)
    const normalAvEnd = avStart + 0.085;
    const normalHisEnd = normalAvEnd + 0.025;
    const normalPk = normalHisEnd + 0.04;
    const kentStart = at + 0.075;
    const kentEnd = kentStart + 0.045;
    segs.push({ k: "kent", t0: kentStart, d: 0.045, tone: "acc", cap: "مسیر فرعی کنت بدون تأخیر گره AV بطن چپ را زودتر تحریک می‌کند (موج دلتا)" });
    acts.push({ r: "LV", ox: 326, oy: 238, t0: kentEnd - 0.005, d: 0.145, tone: "acc" });
    segs.push({ k: "av", t0: avStart, d: 0.085 });
    segs.push({ k: "his", t0: normalAvEnd, d: 0.025, cap: "هم‌زمان تکانه پس از تأخیر گره AV از هیس–پورکنژ می‌رسد و با موج دلتا ادغام می‌شود (Fusion)" });
    segs.push({ k: "rbb", t0: normalHisEnd, d: 0.04 });
    segs.push({ k: "lbb", t0: normalHisEnd, d: 0.025 });
    segs.push({ k: "septal", t0: normalHisEnd + 0.02, d: 0.022 });
    segs.push({ k: "laf", t0: normalHisEnd + 0.025, d: 0.035 });
    segs.push({ k: "lpf", t0: normalHisEnd + 0.025, d: 0.04 });
    segs.push({ k: "pkrv1", t0: normalPk, d: 0.04 });
    segs.push({ k: "pkrv2", t0: normalPk - 0.006, d: 0.04 });
    segs.push({ k: "pklv2", t0: normalPk, d: 0.04 });
    acts.push({ r: "RV", ox: 222, oy: 378, t0: normalHisEnd + 0.02, d: 0.09, tone: "norm" });
    acts.push({ r: "LV", ox: 256, oy: 376, t0: normalPk - 0.01, d: 0.085, tone: "norm" });
    ecg.push({ t: kentEnd - 0.015, type: "QRS", kind: "wpw" });
    return { segs, acts, ecg };
  }

  segs.push({ k: "his", t0: avEnd, d: 0.025, cap: "دسته هیس" });
  const bbT = avEnd + 0.025;
  const pkT = bbT + 0.04;
  const vStart = bbT + 0.025;

  if (vent === "normal") {
    segs.push({ k: "rbb", t0: bbT, d: 0.04, cap: "شاخه‌های راست و چپ و شبکهٔ ساب‌اندوکاردیال پورکنژ" });
    segs.push({ k: "lbb", t0: bbT, d: 0.022 });
    segs.push({ k: "septal", t0: bbT + 0.018, d: 0.022 });
    segs.push({ k: "laf", t0: bbT + 0.022, d: 0.035 });
    segs.push({ k: "lpf", t0: bbT + 0.022, d: 0.04 });
    segs.push({ k: "pkrv1", t0: pkT, d: 0.04 });
    segs.push({ k: "pkrv2", t0: pkT - 0.008, d: 0.04 });
    segs.push({ k: "pklv1", t0: pkT, d: 0.04 });
    segs.push({ k: "pklv2", t0: pkT, d: 0.04 });
    acts.push({ r: "RV", ox: 222, oy: 378, t0: vStart, d: 0.09 });
    acts.push({ r: "LV", ox: 256, oy: 372, t0: vStart, d: 0.09 });
    ecg.push({ t: qrs, type: "QRS", kind: "narrow" });
  } else if (vent === "rbbb") {
    segs.push({ k: "rbb", t0: bbT, d: 0.04, frac: 0.35, block: true, tone: "block", cap: "شاخه راست مسدود است" });
    segs.push({ k: "lbb", t0: bbT, d: 0.022, cap: "تحریک ابتدا از شاخه چپ به بطن چپ می‌رسد" });
    segs.push({ k: "septal", t0: bbT + 0.018, d: 0.022 });
    segs.push({ k: "laf", t0: bbT + 0.022, d: 0.035 });
    segs.push({ k: "lpf", t0: bbT + 0.022, d: 0.04 });
    segs.push({ k: "pklv1", t0: pkT, d: 0.04 });
    segs.push({ k: "pklv2", t0: pkT, d: 0.04 });
    acts.push({ r: "LV", ox: 256, oy: 372, t0: vStart, d: 0.09 });
    // بطن راست با تأخیر و آهسته از طریق عضله (از سپتوم) تحریک می‌شود
    acts.push({ r: "RV", ox: 204, oy: 270, t0: vStart + 0.06, d: 0.15, tone: "ect" });
    ecg.push({ t: qrs, type: "QRS", kind: "rbbb" });
  } else if (vent === "lbbb") {
    segs.push({ k: "rbb", t0: bbT, d: 0.04, cap: "شاخه راست سالم است و ابتدا بطن راست تحریک می‌شود" });
    segs.push({ k: "lbb", t0: bbT, d: 0.025, frac: 0.52, block: true, tone: "block", cap: "شاخه چپ مسدود است (حذف q سپتال)" });
    segs.push({ k: "pkrv1", t0: pkT, d: 0.04 });
    segs.push({ k: "pkrv2", t0: pkT - 0.008, d: 0.04 });
    acts.push({ r: "RV", ox: 222, oy: 378, t0: vStart, d: 0.09 });
    acts.push({ r: "LV", ox: 224, oy: 272, t0: vStart + 0.07, d: 0.17, tone: "ect" });
    ecg.push({ t: qrs, type: "QRS", kind: "lbbb" });
  } else if (vent === "lafb") {
    segs.push({ k: "rbb", t0: bbT, d: 0.04 });
    segs.push({ k: "lbb", t0: bbT, d: 0.022 });
    segs.push({ k: "septal", t0: bbT + 0.018, d: 0.022 });
    segs.push({ k: "laf", t0: bbT + 0.022, d: 0.035, frac: 0.42, block: true, tone: "block", cap: "نیم‌شاخه قدامی چپ مسدود است" });
    segs.push({ k: "lpf", t0: bbT + 0.022, d: 0.04, cap: "تحریک از نیم‌شاخه خلفی، از پایین و عقب به بالا و چپ می‌رود" });
    segs.push({ k: "pkrv1", t0: pkT, d: 0.04 });
    segs.push({ k: "pkrv2", t0: pkT - 0.008, d: 0.04 });
    segs.push({ k: "pklv2", t0: pkT, d: 0.04 });
    acts.push({ r: "RV", ox: 222, oy: 378, t0: vStart, d: 0.09 });
    acts.push({ r: "LV", ox: 256, oy: 382, t0: vStart, d: 0.11 });
    ecg.push({ t: qrs, type: "QRS", kind: "lafb" });
  }
  return { segs, acts, ecg };
}

function merge(...parts: Built[]): Built {
  return {
    segs: parts.flatMap((p) => p.segs),
    acts: parts.flatMap((p) => p.acts),
    ecg: parts.flatMap((p) => p.ecg),
  };
}

/** ضربان بطنی نابجا (PVC / فرار بطنی / VT) */
function ventricularFocus(at: number, ox: number, oy: number, dur = 0.14, cap?: string): Built {
  return {
    segs: [{ k: "ventFocus", t0: Math.max(0, at - 0.01), d: 0.06, tone: "ect", cap }],
    acts: [
      { r: "LV", ox, oy, t0: at, d: dur, tone: "ect" },
      { r: "RV", ox: 216, oy: 296, t0: at + 0.05, d: dur, tone: "ect" },
    ],
    ecg: [{ t: at, type: "QRS", kind: "pvc" }],
  };
}

/** فعالیت سینوسی بدون هدایت (دهلیز تحریک می‌شود ولی تکانه به بطن نمی‌رسد) */
function sinusAtriaOnly(at: number, blockedAtAV = true, cap?: string, saCap?: string): Built {
  const segs: Seg[] = [
    { k: "sa", t0: at, d: 0.05, cap: saCap ?? cap },
    { k: "bachmann", t0: at + 0.01, d: 0.075 },
    { k: "ant", t0: at + 0.015, d: 0.065 },
    { k: "mid", t0: at + 0.02, d: 0.07 },
    { k: "post", t0: at + 0.02, d: 0.075 },
  ];
  if (blockedAtAV) segs.push({ k: "av", t0: at + 0.09, d: 0.1, block: true, tone: "block", cap });
  return {
    segs,
    acts: [
      { r: "RA", ox: 112, oy: 90, t0: at + 0.02, d: 0.08 },
      { r: "LA", ox: 224, oy: 96, t0: at + 0.06, d: 0.08 },
    ],
    ecg: [{ t: at + 0.065, type: "P" }],
  };
}

const mk = (b: Built, extra: Partial<Scenario> & Pick<Scenario, "id" | "fa" | "en" | "group" | "rate" | "loop" | "slow" | "lead" | "summary" | "steps" | "features" | "clinical">): Scenario => ({
  ...b,
  ...extra,
});

/* ------------------------------------------------------------------ */
/*  تعریف سناریوها                                                      */
/* ------------------------------------------------------------------ */

const s_nsr = mk(sinusBeat(0), {
  id: "nsr", fa: "ریتم سینوسی نرمال", en: "Normal Sinus Rhythm", group: "normal",
  rate: "۶۰ تا ۱۰۰ در دقیقه (اینجا حدود ۷۵)", loop: 0.8, slow: 4, lead: "II",
  summary: "ضربان‌ساز قلب گره SA است و تکانه با ترتیب و تأخیرهای طبیعی تمام سیستم هدایت را طی می‌کند.",
  steps: [
    "گره SA (ضربان‌ساز طبیعی) تکانه را تولید می‌کند.",
    "تکانه از راه‌های بین‌گره‌ای و دسته باخمن، هر دو دهلیز را تحریک می‌کند (موج P).",
    "در گره AV حدود ۰٫۰۸ تا ۰٫۱ ثانیه تأخیر ایجاد می‌شود تا دهلیزها خونشان را به بطن‌ها بریزند.",
    "تکانه با سرعت زیاد از دسته هیس، شاخه‌های راست و چپ (با دو نیم‌شاخه قدامی و خلفی) و فیبرهای پورکنژ می‌گذرد.",
    "دو بطن تقریباً هم‌زمان تحریک می‌شوند (QRS باریک) و سپس رپلاریزه می‌شوند (موج T).",
  ],
  features: ["موج P مثبت قبل از هر QRS در لید II", "PR بین ۰٫۱۲ تا ۰٫۲۰ ثانیه و ثابت", "QRS باریک (کمتر از ۰٫۱۲ ثانیه)", "ریتم منظم"],
  clinical: "ریتم طبیعی؛ مبنای مقایسهٔ همهٔ آریتمی‌ها.",
});

const s_brady = mk(sinusBeat(0, { pr: 0.18 }), {
  id: "sinus_brady", fa: "برادی‌کاردی سینوسی", en: "Sinus Bradycardia", group: "normal",
  rate: "کمتر از ۶۰ (اینجا حدود ۴۸)", loop: 1.25, slow: 3, lead: "II",
  summary: "مسیر هدایت کاملاً طبیعی است ولی گره SA کندتر شلیک می‌کند.",
  steps: [
    "گره SA با فرکانس کمتر از ۶۰ در دقیقه شلیک می‌کند (تون واگ زیاد، داروها، ورزشکاران).",
    "پس از آن تکانه دقیقاً مانند ریتم نرمال دهلیز، گره AV، هیس و شاخه‌ها را می‌پیماید.",
  ],
  features: ["هر P یک QRS دارد", "فاصلهٔ R-R طولانی‌تر از حد معمول", "PR و QRS طبیعی"],
  clinical: "در ورزشکاران و خواب طبیعی است؛ همراه با علائم (سرگیجه، سنکوپ) نیاز به بررسی علت دارد.",
});

const s_tachy = mk(sinusBeat(0, { pr: 0.13 }), {
  id: "sinus_tachy", fa: "تاکی‌کاردی سینوسی", en: "Sinus Tachycardia", group: "normal",
  rate: "بیش از ۱۰۰ (اینجا حدود ۱۲۵)", loop: 0.48, slow: 6, lead: "II",
  summary: "مسیر هدایت طبیعی است ولی گره SA به‌علت تحریک سمپاتیک سریع‌تر شلیک می‌کند.",
  steps: [
    "گره SA با تحریک سمپاتیک (تب، درد، اضطراب، کم‌خونی، کم‌آبی) سریع‌تر شلیک می‌کند.",
    "مسیر هدایت همان مسیر نرمال است؛ با افزایش سرعت، PR و QT کمی کوتاه می‌شوند.",
  ],
  features: ["P قبل از هر QRS", "ریتم منظم و بیش از ۱۰۰", "ممکن است T با P بعدی تلاقی کند"],
  clinical: "درمان، رفع علت زمینه‌ای است (تب، درد، هیپوولمی، اضطراب و ...).",
});

const s_afib = (() => {
  // ضربان‌های بطنی نامنظم؛ چرخهٔ ۴٫۲ ثانیه
  const qrsTimes = [0.45, 0.95, 1.3, 1.95, 2.35, 3.05, 3.4, 3.85];
  // تکانه‌های آشفتهٔ دهلیزی که به گره AV تحریک‌ناپذیر می‌رسند و فیلتر می‌شوند
  const blockedTimes = [0.58, 1.48, 2.56, 4.0];
  const segs: Seg[] = [];
  const acts: Act[] = [];
  const ecg: EcgEv[] = [];
  blockedTimes.forEach((bt) => {
    segs.push({ k: "af_la", t0: bt - 0.07, d: 0.065, tone: "ect" });
    segs.push({ k: "af_ra", t0: bt - 0.055, d: 0.05, tone: "ect" });
    segs.push({ k: "av", t0: bt, d: 0.075, block: true, tone: "block", cap: "برخی موجک‌های اکتوپیک دهلیزی در گره AV تحریک‌ناپذیر مسدود می‌شوند" });
  });
  qrsTimes.forEach((q, idx) => {
    const avS = q - 0.2;
    segs.push({
      k: "af_la", t0: avS - 0.075, d: 0.07, tone: "ect",
      cap: idx % 2 === 0 ? "موجک‌های نابجا از دهلیز (اغلب دهانهٔ سیاهرگ‌های ریوی) به گره AV هجوم می‌آورند" : undefined,
    });
    segs.push({ k: "af_ra", t0: avS - 0.06, d: 0.055, tone: "ect" });
    segs.push({ k: "av", t0: avS, d: 0.12, tone: "ect", cap: "گره AV تنها بخشی از تکانه‌ها را عبور می‌دهد (ریتم بطنی نامنظم)" });
    segs.push({ k: "his", t0: avS + 0.12, d: 0.025 });
    segs.push({ k: "rbb", t0: avS + 0.145, d: 0.04 });
    segs.push({ k: "lbb", t0: avS + 0.145, d: 0.022 });
    segs.push({ k: "septal", t0: avS + 0.163, d: 0.022 });
    segs.push({ k: "laf", t0: avS + 0.167, d: 0.035 });
    segs.push({ k: "lpf", t0: avS + 0.167, d: 0.04 });
    segs.push({ k: "pkrv1", t0: avS + 0.185, d: 0.04 });
    segs.push({ k: "pkrv2", t0: avS + 0.175, d: 0.04 });
    segs.push({ k: "pklv1", t0: avS + 0.185, d: 0.04 });
    segs.push({ k: "pklv2", t0: avS + 0.185, d: 0.04 });
    acts.push({ r: "RV", ox: 222, oy: 378, t0: avS + 0.18, d: 0.09 });
    acts.push({ r: "LV", ox: 256, oy: 372, t0: avS + 0.18, d: 0.09 });
    ecg.push({ t: avS + 0.18, type: "QRS", kind: "narrow" });
  });
  return mk({ segs, acts, ecg }, {
    id: "afib", fa: "فیبریلاسیون دهلیزی (AFib)", en: "Atrial Fibrillation", group: "atrial",
    rate: "دهلیز ۳۵۰ تا ۶۰۰؛ بطن نامنظم (اینجا حدود ۱۱۴)", loop: 4.2, slow: 3, lead: "II",
    chaos: "atrial", silentSA: true, ecgNoise: "afib",
    summary: "گره SA کنترل را از دست می‌دهد؛ موجک‌های نابجا و آشفتهٔ متعدد در دهلیزها می‌چرخند و گره AV فقط بخشی از آن‌ها را به بطن می‌رساند.",
    steps: [
      "کانون‌های نابجا و موجک‌های آشفته (اغلب اطراف سیاهرگ‌های ریوی در دهلیز چپ) شلیک می‌کنند؛ گره SA دیگر ضربان‌ساز نیست.",
      "دهلیزها منقبض نمی‌شوند و فقط می‌لرزند؛ موج P وجود ندارد.",
      "گره AV با ویژگی «هدایت کاهنده» تنها تعدادی از این تکانه‌ها را عبور می‌دهد و بقیه را مسدود می‌کند.",
      "عبور از گره AV تصادفی است، پس فاصله‌های R-R کاملاً نامنظم می‌شوند.",
      "بطن‌ها از مسیر طبیعی هیس–پورکنژ تحریک می‌شوند؛ QRS معمولاً باریک است.",
    ],
    features: ["نبود موج P واقعی؛ خط پایه لرزان (موج f)", "ریتم بطنی کاملاً نامنظم (irregularly irregular)", "QRS معمولاً باریک"],
    clinical: "خطر لخته در دهلیز و سکتهٔ مغزی (نیاز به ارزیابی ضدانعقاد)؛ کنترل ضربان یا ریتم.",
  });
})();

const s_flutter = (() => {
  // ۴ دور مدار بازورودی پادساعتگرد (هر دور ۰٫۲ ثانیه ≈ ۳۰۰ در دقیقه) و هدایت ۲:۱ (دو QRS در ۰٫۸ ثانیه)
  const segs: Seg[] = [
    { k: "flutterLoop", t0: 0, d: 0.8, laps: 4, tone: "re", cap: "مدار بازورودی پادساعتگرد در دهلیز راست دور حلقه تریکاسپید (حدود ۳۰۰ در دقیقه)" },
  ];
  const acts: Act[] = [
    { r: "RA", ox: 152, oy: 170, t0: 0.0, d: 0.18, tone: "re" },
    { r: "LA", ox: 224, oy: 112, t0: 0.05, d: 0.14, tone: "re" },
    { r: "RA", ox: 152, oy: 170, t0: 0.2, d: 0.18, tone: "re" },
    { r: "LA", ox: 224, oy: 112, t0: 0.25, d: 0.14, tone: "re" },
    { r: "RA", ox: 152, oy: 170, t0: 0.4, d: 0.18, tone: "re" },
    { r: "LA", ox: 224, oy: 112, t0: 0.45, d: 0.14, tone: "re" },
    { r: "RA", ox: 152, oy: 170, t0: 0.6, d: 0.18, tone: "re" },
    { r: "LA", ox: 224, oy: 112, t0: 0.65, d: 0.14, tone: "re" },
  ];
  const ecg: EcgEv[] = [];
  // دورهای ۱ و ۳ (t=0.02 و 0.42) از گره AV عبور می‌کنند؛ دورهای ۲ و ۴ (t=0.22 و 0.62) بلوکه می‌شوند (۲:۱)
  [0.22, 0.62].forEach((b) => {
    segs.push({ k: "flutterToAV", t0: b, d: 0.03, tone: "re" });
    segs.push({ k: "av", t0: b + 0.025, d: 0.06, block: true, tone: "block", cap: "موج دوم فلاتر به گره AV تحریک‌ناپذیر می‌خورد و بلوکه می‌شود (نسبت ۲:۱)" });
  });
  [0.02, 0.42].forEach((b, idx) => {
    segs.push({ k: "flutterToAV", t0: b, d: 0.035, tone: "re", cap: idx === 0 ? "تکانه از مدار بازورودی وارد گره AV می‌شود (هدایت ۲:۱)" : undefined });
    segs.push({ k: "av", t0: b + 0.03, d: 0.065, tone: "re" });
    segs.push({ k: "his", t0: b + 0.095, d: 0.022 });
    segs.push({ k: "rbb", t0: b + 0.117, d: 0.038 });
    segs.push({ k: "lbb", t0: b + 0.117, d: 0.022 });
    segs.push({ k: "septal", t0: b + 0.135, d: 0.02 });
    segs.push({ k: "laf", t0: b + 0.139, d: 0.032 });
    segs.push({ k: "lpf", t0: b + 0.139, d: 0.036 });
    segs.push({ k: "pkrv1", t0: b + 0.155, d: 0.038 });
    segs.push({ k: "pkrv2", t0: b + 0.147, d: 0.038 });
    segs.push({ k: "pklv1", t0: b + 0.155, d: 0.038 });
    segs.push({ k: "pklv2", t0: b + 0.155, d: 0.038 });
    acts.push({ r: "RV", ox: 222, oy: 378, t0: b + 0.15, d: 0.085 });
    acts.push({ r: "LV", ox: 256, oy: 372, t0: b + 0.15, d: 0.085 });
    ecg.push({ t: b + 0.145, type: "QRS", kind: "narrow" });
  });
  return mk({ segs, acts, ecg }, {
    id: "aflutter", fa: "فلاتر دهلیزی (۲:۱)", en: "Atrial Flutter", group: "atrial",
    rate: "دهلیز حدود ۳۰۰؛ بطن ۱۵۰ (با هدایت ۲:۱)", loop: 0.8, slow: 4, lead: "II",
    ecgNoise: "flutter", silentSA: true,
    summary: "یک مدار بازورودی منظم در دهلیز راست، دور حلقه تریکاسپید، دهلیز را با ۳۰۰ ضربه در دقیقه تحریک می‌کند.",
    steps: [
      "یک مدار بازورودی بزرگ (معمولاً پادساعتگرد، در دهلیز راست دور حلقه دریچه سه‌لتی) ایجاد می‌شود.",
      "هر دور مدار یک تحریک دهلیزی ایجاد می‌کند؛ روی نوار موج‌های دندانه‌اره‌ای F دیده می‌شود.",
      "گره AV به‌علت دورهٔ تحریک‌ناپذیری، معمولاً فقط هر دومین (۲:۱) یا چندمین تکانه را عبور می‌دهد.",
      "بطن‌ها از مسیر طبیعی تحریک می‌شوند؛ ریتم بطنی منظم است (در نسبت ثابت).",
    ],
    features: ["موج F دندانه‌اره‌ای بدون خط ایزوالکتریک (در II، III و aVF)", "ریتم بطنی معمولاً منظم با نسبت ثابت ۲:۱ یا ۴:۱", "QRS باریک"],
    clinical: "ریسک ترومبوآمبولی مشابه فیبریلاسیون؛ کاردیوورژن یا ابلیشن مسیر تنگهٔ کاواتریکوسپید (CTI) درمان مؤثری است.",
  });
})();

const s_atach = (() => {
  const T = 0.4;
  const b = (at: number): Built => {
    const segs: Seg[] = [
      { k: "ectA", t0: at, d: 0.05, tone: "ect", cap: "کانون نابجای دهلیزی (غیر از SA) با فرکانس بالا شلیک می‌کند" },
      { k: "ectA_av", t0: at + 0.02, d: 0.065, tone: "ect", cap: "تکانه مستقیماً از کانون نابجا به گره AV و دهلیز چپ می‌رود" },
      { k: "ectA_la", t0: at + 0.02, d: 0.075, tone: "ect" },
      { k: "av", t0: at + 0.085, d: 0.045, tone: "ect", cap: "گره AV تکانهٔ اکتوپیک را به سیستم هیس–پورکنژ می‌رساند" },
      { k: "his", t0: at + 0.13, d: 0.025 },
      { k: "rbb", t0: at + 0.155, d: 0.04 },
      { k: "lbb", t0: at + 0.155, d: 0.022 },
      { k: "septal", t0: at + 0.173, d: 0.022 },
      { k: "laf", t0: at + 0.177, d: 0.035 },
      { k: "lpf", t0: at + 0.177, d: 0.04 },
      { k: "pkrv1", t0: at + 0.195, d: 0.04 },
      { k: "pkrv2", t0: at + 0.185, d: 0.04 },
      { k: "pklv1", t0: at + 0.195, d: 0.04 },
      { k: "pklv2", t0: at + 0.195, d: 0.04 },
    ];
    const acts: Act[] = [
      { r: "RA", ox: 146, oy: 122, t0: at + 0.01, d: 0.09, tone: "ect" },
      { r: "LA", ox: 224, oy: 108, t0: at + 0.06, d: 0.08, tone: "ect" },
      { r: "RV", ox: 222, oy: 378, t0: at + 0.2, d: 0.09 },
      { r: "LV", ox: 256, oy: 372, t0: at + 0.2, d: 0.09 },
    ];
    const ecg: EcgEv[] = [
      { t: at + 0.06, type: "Pe" },
      { t: at + 0.185, type: "QRS", kind: "narrow" },
    ];
    return { segs, acts, ecg };
  };
  return mk(merge(b(0)), {
    id: "atach", fa: "تاکی‌کاردی دهلیزی", en: "Atrial Tachycardia", group: "atrial",
    rate: "۱۰۰ تا ۲۵۰ (اینجا حدود ۱۵۰)", loop: T, slow: 6, lead: "II", silentSA: true,
    summary: "یک کانون نابجا در دهلیز (غیر از گره SA) به‌طور مکرر شلیک می‌کند و ریتم را به‌دست می‌گیرد.",
    steps: [
      "یک کانون اکتوپیک یا مداری کوچک در دهلیز با فرکانس بالا تکانه تولید می‌کند و گره SA را سرکوب می‌کند.",
      "تکانه از همین کانون نابجا در دهلیز منتشر می‌شود، پس شکل موج P تغییر می‌کند (P′).",
      "سپس از گره AV و سیستم هیس–پورکنژ می‌گذرد و QRS باریک ایجاد می‌کند.",
    ],
    features: ["موج P با شکل متفاوت از P سینوسی (P′ قبل از QRS)", "ریتم منظم و سریع (۱۰۰ تا ۲۵۰)", "QRS باریک"],
    clinical: "علت‌ها: مسمومیت با دیژیتال، بیماری ریوی، ایسکمی. درمان: کنترل علت و داروهای مسدودکنندهٔ گره AV.",
  });
})();

const s_avnrt = (() => {
  const T = 0.36;
  const segs: Seg[] = [
    { k: "avnrtLoop", t0: 0, d: 0.36, laps: 1, tone: "re", cap: "مدار بازورودی داخل گره AV: پایین از مسیر کند (آلفا) و بالا از مسیر سریع (بتا)" },
    { k: "mid", t0: 0.18, d: 0.055, rev: true, tone: "re", cap: "هم‌زمان تکانه به‌صورت رتروگراد به دهلیز می‌رسد (P پنهان یا شبه‌S)" },
    { k: "post", t0: 0.18, d: 0.055, rev: true, tone: "re" },
    { k: "his", t0: 0.165, d: 0.025, cap: "و به‌صورت آنتروگراد به بطن‌ها (QRS باریک)" },
    { k: "rbb", t0: 0.19, d: 0.04 },
    { k: "lbb", t0: 0.19, d: 0.022 },
    { k: "septal", t0: 0.208, d: 0.022 },
    { k: "laf", t0: 0.212, d: 0.035 },
    { k: "lpf", t0: 0.212, d: 0.04 },
    { k: "pkrv1", t0: 0.23, d: 0.04 },
    { k: "pkrv2", t0: 0.22, d: 0.04 },
    { k: "pklv1", t0: 0.23, d: 0.04 },
    { k: "pklv2", t0: 0.23, d: 0.04 },
  ];
  const acts: Act[] = [
    { r: "RA", ox: 190, oy: 176, t0: 0.195, d: 0.07, tone: "re" },
    { r: "LA", ox: 218, oy: 122, t0: 0.23, d: 0.06, tone: "re" },
    { r: "RV", ox: 222, oy: 378, t0: 0.22, d: 0.075 },
    { r: "LV", ox: 256, oy: 372, t0: 0.22, d: 0.075 },
  ];
  // در AVNRT تیپیکال، موج P رتروگراد درست در انتهای QRS می‌افتد (شبه‌S در لید II)
  const ecg: EcgEv[] = [
    { t: 0.19, type: "QRS", kind: "narrow" },
    { t: 0.258, type: "Pr" },
  ];
  return mk({ segs, acts, ecg }, {
    id: "avnrt", fa: "AVNRT (تاکی‌کاردی بازورودی گره AV)", en: "AV Nodal Reentrant Tachycardia", group: "atrial",
    rate: "۱۴۰ تا ۲۵۰ (اینجا حدود ۱۶۷)", loop: T, slow: 6, lead: "II", silentSA: true,
    summary: "در خود گره AV دو مسیر (کند و سریع) وجود دارد که یک مدار بازورودی را تشکیل می‌دهند؛ دهلیز و بطن تقریباً هم‌زمان تحریک می‌شوند.",
    steps: [
      "یک ضربان زودرس دهلیزی در مسیر سریع (بتا) گیر می‌افتد (دورهٔ تحریک‌ناپذیری بلندتر) ولی از مسیر کند (آلفا) عبور می‌کند.",
      "تکانه از مسیر کند پایین می‌آید، سپس از مسیر سریع که حالا آماده است به بالا برمی‌گردد و مدار بسته می‌شود.",
      "در هر دور، یک تکانه به بطن‌ها (QRS باریک) و هم‌زمان یک تکانه رتروگراد به دهلیزها می‌رود.",
      "به همین علت موج P معمولاً در QRS پنهان است یا درست در انتهای آن (شبه‌S در II یا شبه‌R′ در V1) دیده می‌شود.",
    ],
    features: ["تاکی‌کاردی کاملاً منظم با QRS باریک", "شروع و پایان ناگهانی", "P معکوس در انتهای QRS (شبه‌S) یا پنهان در آن"],
    clinical: "مانور واگ (مانند والسالوا اصلاح‌شده) یا آدنوزین؛ در ناپایداری همودینامیک، کاردیوورژن هماهنگ.",
  });
})();

const s_wpw = mk(sinusBeat(0, { pr: 0.09, vent: "wpw" }), {
  id: "wpw", fa: "سندرم WPW (پیش‌تحریک)", en: "Wolff-Parkinson-White", group: "atrial",
  rate: "ریتم سینوسی معمولاً ۶۰ تا ۱۰۰ (اینجا ۷۵)", loop: 0.8, slow: 4, lead: "II",
  summary: "یک مسیر فرعی عضلانی (باندل کنت) بین دهلیز و بطن، تکانه را بدون تأخیر گره AV و زودتر به بطن می‌رساند.",
  steps: [
    "گره SA دهلیزها را طبیعی تحریک می‌کند.",
    "تکانه هم از گره AV (با تأخیر طبیعی) و هم از مسیر فرعی کنت (بدون تأخیر) به بطن می‌رود.",
    "مسیر فرعی زودتر می‌رسد و بخشی از بطن را زودتر و آهسته (از عضله، نه سیستم پورکنژ) تحریک می‌کند؛ این همان موج دلتا است.",
    "سپس تکانهٔ رسیده از گره AV بقیهٔ بطن را سریع تحریک می‌کند (ادغام یا Fusion)، پس QRS پهن می‌شود.",
  ],
  features: ["PR کوتاه (کمتر از ۰٫۱۲ ثانیه)", "موج دلتا (شروع شیب‌دار و کند QRS)", "QRS پهن شده و تغییرات ثانویهٔ ST-T"],
  clinical: "خطر: ریتم‌های سریع AVRT و فیبریلاسیون دهلیزی با هدایت سریع به بطن؛ داروهای مسدودکنندهٔ گره AV در AFib همراه WPW ممنوع‌اند. درمان قطعی: ابلیشن.",
});

const s_junc = (() => {
  const T = 1.33;
  const segs: Seg[] = [
    { k: "av", t0: 0, d: 0.06, tone: "ect", cap: "کانون اتصالی (اطراف گره AV) به‌عنوان ضربان‌ساز پشتیبان شلیک می‌کند" },
    { k: "mid", t0: 0.03, d: 0.06, rev: true, tone: "ect", cap: "تکانه به‌صورت رتروگراد به دهلیزها می‌رود (P معکوس)" },
    { k: "post", t0: 0.03, d: 0.06, rev: true, tone: "ect" },
    { k: "his", t0: 0.065, d: 0.025, tone: "ect", cap: "و هم‌زمان به‌صورت آنتروگراد از مسیر طبیعی به بطن‌ها می‌رود (QRS باریک)" },
    { k: "rbb", t0: 0.09, d: 0.04 },
    { k: "lbb", t0: 0.09, d: 0.022 },
    { k: "septal", t0: 0.108, d: 0.022 },
    { k: "laf", t0: 0.112, d: 0.035 },
    { k: "lpf", t0: 0.112, d: 0.04 },
    { k: "pkrv1", t0: 0.13, d: 0.04 },
    { k: "pkrv2", t0: 0.12, d: 0.04 },
    { k: "pklv1", t0: 0.13, d: 0.04 },
    { k: "pklv2", t0: 0.13, d: 0.04 },
  ];
  const acts: Act[] = [
    { r: "RA", ox: 190, oy: 176, t0: 0.06, d: 0.07, tone: "ect" },
    { r: "LA", ox: 218, oy: 122, t0: 0.09, d: 0.06, tone: "ect" },
    { r: "RV", ox: 222, oy: 378, t0: 0.13, d: 0.09 },
    { r: "LV", ox: 256, oy: 372, t0: 0.13, d: 0.09 },
  ];
  const ecg: EcgEv[] = [
    { t: 0.065, type: "Pr" },
    { t: 0.125, type: "QRS", kind: "narrow" },
  ];
  return mk({ segs, acts, ecg }, {
    id: "junctional", fa: "ریتم فرار اتصالی", en: "Junctional Escape Rhythm", group: "atrial",
    rate: "۴۰ تا ۶۰ (اینجا حدود ۴۵)", loop: T, slow: 3, lead: "II", silentSA: true,
    summary: "وقتی گره SA ضعیف یا مهار شود، سلول‌های اطراف گره AV به‌عنوان ضربان‌ساز پشتیبان کنترل را می‌گیرند.",
    steps: [
      "گره SA شلیک نمی‌کند یا بسیار کند است؛ کانون اتصالی (AV junction) ریتم را آغاز می‌کند.",
      "تکانه هم رو به پایین (به بطن‌ها) و هم رو به بالا (رتروگراد به دهلیز) می‌رود.",
      "QRS باریک است چون بطن از مسیر طبیعی تحریک می‌شود.",
      "موج P معکوس است (در II)، و بسته به سرعت دو سمت، قبل، داخل یا بلافاصله بعد از QRS دیده می‌شود.",
    ],
    features: ["ریتم منظم و کند (۴۰ تا ۶۰)", "QRS باریک", "P معکوس یا پنهان (PR کوتاه اگر قبل از QRS باشد)"],
    clinical: "ریتم محافظ است؛ به‌جای سرکوب آن باید علت (مثل ایسکمی تحتانی، دیژیتال، واگ) را یافت. در ناپایداری: آتروپین یا ضربان‌ساز.",
  });
})();

const s_pvc = (() => {
  // چرخه ۳٫۲ ثانیه، چهار تکانهٔ سینوسی (هر ۰٫۸ ثانیه)؛ سومین QRS با PVC جایگزین می‌شود.
  const parts: Built[] = [
    sinusBeat(0),
    sinusBeat(0.8),
    ventricularFocus(1.35, 296, 332, 0.14, "کانون نابجای بطنی زودتر از موعد شلیک می‌کند (PVC)"),
    sinusAtriaOnly(1.6, true, "تکانهٔ سینوسی به گره AV تحریک‌ناپذیر می‌رسد و متوقف می‌شود", "SA ریتم خود را حفظ می‌کند؛ پس مکث جبرانی کامل ایجاد می‌شود"),
    sinusBeat(2.4),
  ];
  const b = merge(...parts);
  return mk(b, {
    id: "pvc", fa: "انقباض زودرس بطنی (PVC)", en: "Premature Ventricular Contraction", group: "ventricular",
    rate: "ریتم زمینه‌ای ۷۵؛ ضربان زودرس تک‌افتاده", loop: 3.2, slow: 3, lead: "II",
    summary: "یک کانون بطنی زودتر از ضربان بعدی SA شلیک می‌کند و بطن را از مسیری غیرطبیعی و کند (عضله به عضله) تحریک می‌کند.",
    steps: [
      "کانون نابجا در بطن (اینجا بطن چپ) زودتر از موعد شلیک می‌کند.",
      "تکانه از سیستم پورکنژ سریع عبور نمی‌کند و سلول به سلول پیش می‌رود، پس QRS پهن و بدشکل است و T مخالف جهت QRS دیده می‌شود.",
      "گره SA ریتم خود را حفظ می‌کند، اما تکانهٔ سینوسی بعدی به گره AV / بطنِ تحریک‌ناپذیر می‌رسد و هدایت نمی‌شود.",
      "نتیجه: مکث جبرانی کامل (فاصلهٔ دو QRS اطراف PVC مساوی دو سیکل سینوسی).",
    ],
    features: ["QRS زودرس، پهن (بیش از ۰٫۱۲ ثانیه) و بدشکل", "بدون P قبل از آن", "T مخالف جهت QRS", "مکث جبرانی کامل"],
    clinical: "منفرد در افراد سالم شایع است؛ تکرار زیاد، دوتایی/سه‌تایی یا بیماری ساختاری قلب نیاز به بررسی دارد.",
  });
})();

const s_vt = (() => {
  // VT مونومورفیک ۲۰۰/min (۰٫۳ ثانیه) + ضربان سینوسی مستقل ۷۵/min (۰٫۸) در چرخهٔ ۲٫۴ ثانیه
  const parts: Built[] = [];
  for (let i = 0; i < 8; i++) {
    parts.push(
      ventricularFocus(
        i * 0.3,
        296,
        332,
        0.14,
        i === 0 ? "یک کانون یا مدار بازورودی بطنی با فرکانس بالا شلیک می‌کند" : undefined
      )
    );
  }
  for (let j = 0; j < 3; j++) parts.push(sinusAtriaOnly(0.1 + j * 0.8, true));
  const b = merge(...parts);
  return mk(b, {
    id: "vtach", fa: "تاکی‌کاردی بطنی (VT)", en: "Ventricular Tachycardia", group: "ventricular",
    rate: "۱۵۰ تا ۲۵۰ (اینجا ۲۰۰)", loop: 2.4, slow: 6, lead: "II",
    summary: "بطن با یک کانون یا مدار بازورودی خودش ریتم تند و منظم تولید می‌کند و کنترل را از SA می‌گیرد.",
    steps: [
      "کانون یا مدار بازورودی (اغلب اطراف اسکار سکتهٔ قدیمی) در بطن با فرکانس بسیار بالا شلیک می‌کند.",
      "تکانه از عضلهٔ بطن، سلول به سلول پیش می‌رود، پس QRS پهن و بدشکل است.",
      "گره SA هنوز با ریتم خود شلیک می‌کند و دهلیز را تحریک می‌کند ولی تکانهٔ سینوسی به بطنِ تحریک‌ناپذیر نمی‌رسد (تفکیک AV).",
      "ریتم بطنی بسیار سریع است و ممکن است پمپاژ مؤثر قلب را مختل کند.",
    ],
    features: ["≥۳ QRS پهن پشت‌سرهم با فرکانس بیش از ۱۰۰ (معمولاً ۱۵۰ تا ۲۵۰)", "هم‌شکل بودن کمپلکس‌ها (مونومورفیک)", "تفکیک AV (P مستقل از QRS) و ضربان‌های فیوژن یا capture"],
    clinical: "اورژانس: اگر بدون نبض → دفیبریلاسیون؛ ناپایدار با نبض → کاردیوورژن هماهنگ؛ پایدار → آمیودارون/پروکائین‌آمید.",
  });
})();

const s_vf = mk({ segs: [], acts: [], ecg: [] }, {
  id: "vfib", fa: "فیبریلاسیون بطنی (VF)", en: "Ventricular Fibrillation", group: "ventricular",
  rate: "بی‌نظم (بدون برون‌ده قلبی)", loop: 2, slow: 1.5, lead: "II", chaos: "vent", silentSA: true, ecgNoise: "vf",
  summary: "هزاران موجک آشفته در بطن‌ها می‌چرخند؛ بطن به‌جای انقباض هماهنگ فقط می‌لرزد و برون‌ده قلبی صفر است.",
  steps: [
    "موجک‌های بازورودی چندگانه در بطن‌ها، به‌صورت آشفته و بدون هماهنگی می‌چرخند.",
    "سیستم هدایت طبیعی (SA، AV، هیس–پورکنژ) دیگر کنترل ریتم را ندارد.",
    "هیچ انقباض مؤثری انجام نمی‌شود، پس نبض و فشار خون وجود ندارد (ایست قلبی).",
  ],
  features: ["امواج کاملاً بی‌نظم و بدون P، QRS و T قابل شناسایی", "دامنه و فرکانس متغیر (درشت یا ظریف)"],
  clinical: "ایست قلبی: شروع فوری CPR باکیفیت و دفیبریلاسیون هرچه سریع‌تر.",
});

const s_ivr = (() => {
  const T = 2;
  const b = merge(
    ventricularFocus(0.2, 296, 332, 0.24, "کانون بطنی به‌عنوان آخرین ضربان‌ساز پشتیبان شلیک می‌کند")
  );
  return mk(b, {
    id: "ivr", fa: "ریتم فرار بطنی (ایدیوونتریکولار)", en: "Idioventricular Rhythm", group: "ventricular",
    rate: "۲۰ تا ۴۰ (اینجا حدود ۳۰)", loop: T, slow: 2, lead: "II", silentSA: true,
    summary: "وقتی ضربان‌سازهای بالاتر (SA و AV) از کار بیفتند، سلول‌های بطنی به‌عنوان آخرین پشتیبان شلیک می‌کنند.",
    steps: [
      "ضربان‌سازهای بالاتر خاموش یا مسدودند (اینجا گره SA خاموش است).",
      "یک کانون بطنی با فرکانس ذاتی ۲۰ تا ۴۰ در دقیقه شلیک می‌کند.",
      "تکانه خارج از سیستم هدایت سریع و سلول به سلول پیش می‌رود، پس QRS پهن است.",
    ],
    features: ["ریتم منظم و بسیار کند (۲۰ تا ۴۰)", "QRS پهن و بدشکل", "بدون موج P مرتبط"],
    clinical: "آخرین خط دفاعی قلب است؛ برون‌ده قلبی کم و خطر ایست. درمان: علت‌یابی، ضربان‌ساز موقت یا دارو (آتروپین، اپی‌نفرین/دوپامین).",
  });
})();

const s_av1 = mk(sinusBeat(0, { pr: 0.32 }), {
  id: "av1", fa: "بلوک AV درجه یک", en: "First-Degree AV Block", group: "avblock",
  rate: "طبیعی (اینجا ۷۵)", loop: 0.8, slow: 4, lead: "II",
  summary: "تکانه از گره AV عبور می‌کند ولی تأخیر آن در گره AV بیش از حد طبیعی است؛ همه تکانه‌ها به بطن می‌رسند.",
  steps: [
    "مراحل سینوسی و دهلیزی طبیعی است.",
    "در گره AV تأخیر هدایت زیاد می‌شود (PR بیش از ۰٫۲۰ ثانیه).",
    "پس از گذر از گره AV، بقیهٔ مسیر طبیعی است؛ هر P یک QRS دارد.",
  ],
  features: ["PR ثابت و بلندتر از ۰٫۲۰ ثانیه", "هر P یک QRS دارد", "QRS باریک"],
  clinical: "معمولاً خوش‌خیم؛ علل: واگ، داروها (بتابلاکر، CCB، دیگوکسین)، ایسکمی تحتانی. نیاز به درمان خاص ندارد.",
});

const s_mob1 = (() => {
  // چهار P با افزایشِ کاهندهٔ PR (0.16 -> 0.28 -> 0.35) تا فاصلهٔ R-R تدریجاً کوتاه شود (0.92s -> 0.87s) و ثم P چهارم بلوکه شود (4:3)
  const prs = [0.16, 0.28, 0.35];
  const parts: Built[] = prs.map((pr, i) => sinusBeat(i * 0.8, { pr }));
  parts.push(sinusBeat(2.4, { stop: "av" }));
  const b = merge(...parts);
  b.segs.forEach((s) => {
    if (s.k === "av" && s.t0 >= 2.39) s.cap = "تأخیر گره AV تا جایی افزایش می‌یابد که یک تکانه کاملاً بلوکه می‌شود";
  });
  return mk(b, {
    id: "mobitz1", fa: "بلوک AV درجه دو، موبیتز ۱ (ونکباخ)", en: "Second-Degree AV Block Mobitz I", group: "avblock",
    rate: "دهلیز منظم؛ بطن با گروه‌بندی (اینجا ۴:۳)", loop: 3.2, slow: 3, lead: "II",
    summary: "تأخیر هدایت در گره AV از ضربانی به ضربان دیگر بیشتر می‌شود (با افزایش‌های کوچک‌تر) تا یک تکانه کاملاً بلوکه شود.",
    steps: [
      "در هر ضربان بعدی، PR طولانی‌تر می‌شود ولی مقدار افزایش آن کمتر از ضربان قبل است، پس فاصلهٔ R-R کوتاه‌تر می‌شود.",
      "در نهایت تکانه در گره AV متوقف می‌شود (موج P بدون QRS).",
      "پس از ضربان بلوکه‌شده، گره AV فرصت استراحت پیدا می‌کند و چرخه با PR کوتاه‌تر دوباره آغاز می‌شود.",
      "محل بلوک معمولاً داخل گره AV است، پس QRS باریک است.",
    ],
    features: ["افزایش تدریجی PR و سپس افت یک QRS", "فاصلهٔ R-R تدریجاً کوتاه می‌شود (گروه‌بندی)", "کوتاه‌ترین PR مربوط به ضربان پس از مکث است"],
    clinical: "معمولاً خوش‌خیم و گذرا (واگ، دارو، سکتهٔ تحتانی)؛ به‌ندرت به بلوک کامل پیشرفت می‌کند.",
  });
})();

const s_mob2 = (() => {
  // درگیری زیر گره AV (دو شاخه): شاخه راست دائماً مسدود است (QRS پهن) و شاخه چپ ناگهان در ضربان سوم بلوکه می‌شود (۳:۲)
  const parts: Built[] = [
    sinusBeat(0, { pr: 0.16, vent: "rbbb" }),
    sinusBeat(0.8, { pr: 0.16, vent: "rbbb" }),
    sinusBeat(1.6, { pr: 0.16, stop: "bilateral" }),
  ];
  const b = merge(...parts);
  return mk(b, {
    id: "mobitz2", fa: "بلوک AV درجه دو، موبیتز ۲", en: "Second-Degree AV Block Mobitz II", group: "avblock",
    rate: "دهلیز منظم؛ بطن با نسبت ۳:۲", loop: 2.4, slow: 3, lead: "II",
    summary: "تکانه بدون هشدار قبلی (PR ثابت) ناگهان در سیستم هیس–پورکنژ (زیر گره AV) بلوکه می‌شود.",
    steps: [
      "تکانه از دهلیز و گره AV با تأخیر ثابت عبور می‌کند (PR بدون تغییر).",
      "معمولاً یکی از شاخه‌ها از قبل بیمار است (اینجا شاخه راست مسدود است و QRS پهن دیده می‌شود).",
      "ناگهان شاخهٔ باقی‌مانده نیز در سیستم هیس–پورکنژ متوقف می‌شود و QRS بدون هشدار می‌افتد.",
    ],
    features: ["PR ثابت در ضربان‌های هدایت‌شده", "افت ناگهانی QRS بدون طولانی شدن قبلی PR", "نسبت‌های ثابت مثل ۲:۱ و ۳:۲ (اغلب همراه با QRS پهن)"],
    clinical: "خطر پیشرفت به بلوک کامل؛ معمولاً نیاز به ضربان‌ساز دائم. آتروپین اغلب بی‌اثر است.",
  });
})();

const s_av3 = (() => {
  // دهلیز مستقل ۷۵/min (۰٫۸) و بطن فرار ۳۰/min (۲٫۰) در چرخهٔ ۴٫۰ ثانیه → تفکیک واقعی AV بدون هم‌فاز شدن
  const parts: Built[] = [];
  for (let i = 0; i < 5; i++) parts.push(sinusAtriaOnly(i * 0.8, true));
  parts.push(
    ventricularFocus(0.45, 296, 332, 0.22, "کانون فرار بطنی ریتم بطن‌ها را مستقل از دهلیز حفظ می‌کند (تفکیک کامل AV)")
  );
  parts.push(ventricularFocus(2.45, 296, 332, 0.22));
  const b = merge(...parts);
  return mk(b, {
    id: "av3", fa: "بلوک کامل AV (درجه سه)", en: "Third-Degree (Complete) AV Block", group: "avblock",
    rate: "دهلیز ۷۵؛ بطن فرار ۳۰ (اینجا مستقل از هم)", loop: 4.0, slow: 3, lead: "II",
    summary: "هیچ تکانه‌ای از دهلیز به بطن عبور نمی‌کند؛ دهلیز و بطن مستقل از هم ریتم دارند (تفکیک AV).",
    steps: [
      "گره SA دهلیزها را با ریتم طبیعی (۷۵ در دقیقه) تحریک می‌کند.",
      "همهٔ تکانه‌ها در گره AV (یا زیر آن) متوقف می‌شوند.",
      "یک ضربان‌ساز پشتیبان (اینجا کانون بطنی با ۳۰ در دقیقه) بطن‌ها را به‌طور مستقل تحریک می‌کند.",
      "فاصله‌های P-P و R-R هر یک منظم‌اند اما هیچ رابطه‌ای با هم ندارند (PR ظاهری دائماً تغییر می‌کند).",
    ],
    features: ["P منظم (۶۰ تا ۱۰۰) و QRS منظم و بسیار کندتر", "تفکیک کامل AV: PR ظاهری متغیر و بی‌ارتباط", "QRS باریک (فرار اتصالی) یا پهن (فرار بطنی)"],
    clinical: "اورژانس بالقوه: افت برون‌ده، سنکوپ. درمان: آتروپین (در بلوک زیر گره بی‌اثر است)، پیس‌گذاری و ضربان‌ساز دائم.",
  });
})();

const s_rbbb = mk(sinusBeat(0, { vent: "rbbb" }), {
  id: "rbbb", fa: "بلوک شاخه‌ای راست (RBBB)", en: "Right Bundle Branch Block", group: "bbb",
  rate: "طبیعی (اینجا ۷۵)", loop: 0.8, slow: 4, lead: "V1",
  summary: "شاخه راست مسدود است؛ بطن چپ طبیعی و سریع تحریک می‌شود و بطن راست با تأخیر از طریق عضله.",
  steps: [
    "هدایت دهلیزی و AV طبیعی است.",
    "تکانه از شاخه راست عبور نمی‌کند؛ بطن چپ از مسیر طبیعی تحریک می‌شود.",
    "بطن راست دیرتر و آهسته از طریق سلول‌های عضلانی سپتوم تحریک می‌شود.",
    "تحریک دیرهنگام بطن راست در V1 موج R′ ایجاد می‌کند (rSR′، «گوش خرگوش»).",
  ],
  features: ["QRS ≥ ۰٫۱۲ ثانیه", "rSR′ در V1 و V2", "S پهن و عمیق در I، aVL و V5–V6", "T وارونه در V1–V3"],
  clinical: "می‌تواند در افراد سالم باشد؛ در آمبولی ریه، بیماری ریوی یا ایسکمی بررسی کنید.",
});

const s_lbbb = mk(sinusBeat(0, { vent: "lbbb" }), {
  id: "lbbb", fa: "بلوک شاخه‌ای چپ (LBBB)", en: "Left Bundle Branch Block", group: "bbb",
  rate: "طبیعی (اینجا ۷۵)", loop: 0.8, slow: 4, lead: "V6",
  summary: "شاخه چپ مسدود است؛ بطن راست طبیعی تحریک می‌شود و سپس تکانه با تأخیر و آهسته به بطن چپ می‌رسد.",
  steps: [
    "هدایت دهلیزی و AV طبیعی است.",
    "شاخه چپ مسدود است؛ بطن راست از شاخه راست و پورکنژ سریع تحریک می‌شود.",
    "تکانه از سپتوم به‌صورت سلول به سلول به بطن چپ می‌رود (آهسته)، پس تحریک بطن چپ دیر و طولانی است.",
    "ترتیب غیرطبیعی تحریک بطن‌ها QRS را پهن و دندانه‌دار می‌کند و رپلاریزاسیون را نیز تغییر می‌دهد.",
  ],
  features: ["QRS ≥ ۰٫۱۲ ثانیه", "R پهن و دندانه‌دار در I، aVL، V5–V6", "نبود Q سپتال در لیدهای چپ", "ST-T مخالف جهت QRS"],
  clinical: "اغلب نشانهٔ بیماری ساختاری قلب است؛ در درد قفسهٔ سینه از معیارهای Sgarbossa برای تشخیص MI استفاده می‌شود.",
});

const s_lafb = mk(sinusBeat(0, { vent: "lafb" }), {
  id: "lafb", fa: "بلوک نیم‌شاخه قدامی چپ (LAFB)", en: "Left Anterior Fascicular Block", group: "bbb",
  rate: "طبیعی (اینجا ۷۵)", loop: 0.8, slow: 4, lead: "II",
  summary: "نیم‌شاخه قدامی-فوقانی شاخه چپ مسدود است؛ تحریک از نیم‌شاخه خلفی شروع می‌شود و بردار QRS به بالا و چپ می‌چرخد.",
  steps: [
    "هدایت دهلیزی، AV و شاخه راست طبیعی است.",
    "نیم‌شاخه قدامی چپ مسدود است؛ تحریک از نیم‌شاخه خلفی (به پایین و عقب) آغاز می‌شود.",
    "سپس تحریک به بالا و چپ (دیواره قدامی-جانبی) می‌رسد؛ در نتیجه محور QRS به چپ می‌چرخد.",
    "چون مسیر سریع سیستم هدایت هنوز استفاده می‌شود، QRS تقریباً باریک می‌ماند.",
  ],
  features: ["انحراف محور به چپ (−۴۵° تا −۹۰°)", "qR در I و aVL، rS در II، III و aVF", "QRS تقریباً باریک (کمتر از ۰٫۱۲ ثانیه)"],
  clinical: "به‌تنهایی معمولاً خوش‌خیم؛ همراه با RBBB، بلوک دوشاخه‌ای است و خطر پیشرفت به بلوک کامل را دارد.",
});

export const SCENARIOS: Scenario[] = [
  s_nsr, s_brady, s_tachy,
  s_afib, s_flutter, s_atach, s_avnrt, s_wpw, s_junc,
  s_pvc, s_vt, s_vf, s_ivr,
  s_av1, s_mob1, s_mob2, s_av3,
  s_rbbb, s_lbbb, s_lafb,
];
