// داده‌های انیمیشن «تحلیل سیستم گره‌ای».
// همهٔ زمان‌ها بر حسب ثانیهٔ واقعیِ چرخهٔ ریتم هستند؛ سرعت نمایش در صفحه کندتر می‌شود.

export type Region = "RA" | "LA" | "RV" | "LV";
export type SegTone = "norm" | "ect" | "acc" | "block" | "re" | "pace";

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
  tone?: "norm" | "ect" | "re" | "acc" | "pace";
}

export interface EcgEv {
  t: number;
  type: "P" | "Pe" | "Pr" | "QRS";
  kind?: "narrow" | "pvc" | "rbbb" | "lbbb" | "wpw" | "lafb" | "paced" | "fusion";
  /** ریخت‌شناسی متمایز موج P اکتوپیک در کانون‌های متعدد دهلیزی (WAP / MAT) */
  pVariant?: 1 | 2 | 3;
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
  /** سناریوی ویژهٔ پس از اعمال درمان (مثل پیس‌میکر) که در فهرست ریتم‌های خام نمایش داده نمی‌شود */
  treatmentOnly?: boolean;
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
  { id: "ventricular", fa: "بطنی و ایست قلبی" },
  { id: "avblock", fa: "بلوک AV" },
  { id: "bbb", fa: "بلوک شاخه‌ای (RBBB / LBBB)" },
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

  if (o.stop === "his") {
    segs.push({
      k: "his",
      t0: avEnd,
      d: 0.032,
      frac: 0.72,
      block: true,
      tone: "block",
      cap: "بلوک ناگهانی زیر گره AV (در دسته هیس / سیستم هیس–پورکنژ) و افت QRS",
    });
    return { segs, acts, ecg };
  }

  if (o.stop === "bilateral") {
    segs.push({ k: "his", t0: avEnd, d: 0.025, cap: "تکانه به دسته هیس می‌رسد" });
    segs.push({ k: "rbb", t0: avEnd + 0.025, d: 0.035, frac: 0.35, block: true, tone: "block" });
    segs.push({
      k: "lbb", t0: avEnd + 0.025, d: 0.035, frac: 0.45, block: true, tone: "block",
      cap: "شاخهٔ باقی‌مانده نیز ناگهان بلوکه می‌شود (بلوک زیر گره AV و افت QRS)",
    });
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

/** ضربان فرار اتصالی منفرد (برای ایست سینوسی طولانی) */
function junctionalEscapeSingle(at: number, cap?: string): Built {
  return {
    segs: [
      { k: "av", t0: at, d: 0.06, tone: "ect", cap: cap ?? "پس از توقف طولانی SA، کانون اتصالی AV به‌عنوان ضربان‌ساز پشتیبان شلیک می‌کند" },
      { k: "mid", t0: at + 0.03, d: 0.06, rev: true, tone: "ect" },
      { k: "post", t0: at + 0.03, d: 0.06, rev: true, tone: "ect" },
      { k: "his", t0: at + 0.065, d: 0.025, tone: "ect" },
      { k: "rbb", t0: at + 0.09, d: 0.04 },
      { k: "lbb", t0: at + 0.09, d: 0.022 },
      { k: "septal", t0: at + 0.108, d: 0.022 },
      { k: "laf", t0: at + 0.112, d: 0.035 },
      { k: "lpf", t0: at + 0.112, d: 0.04 },
      { k: "pkrv1", t0: at + 0.13, d: 0.04 },
      { k: "pkrv2", t0: at + 0.12, d: 0.04 },
      { k: "pklv1", t0: at + 0.13, d: 0.04 },
      { k: "pklv2", t0: at + 0.13, d: 0.04 },
    ],
    acts: [
      { r: "RA", ox: 190, oy: 176, t0: at + 0.06, d: 0.07, tone: "ect" },
      { r: "LA", ox: 218, oy: 122, t0: at + 0.09, d: 0.06, tone: "ect" },
      { r: "RV", ox: 222, oy: 378, t0: at + 0.13, d: 0.09 },
      { r: "LV", ox: 256, oy: 372, t0: at + 0.13, d: 0.09 },
    ],
    ecg: [
      { t: at + 0.065, type: "Pr" },
      { t: at + 0.125, type: "QRS", kind: "narrow" },
    ],
  };
}

/** ضربان ادغامی (Fusion Beat): برخورد هم‌زمان تکانهٔ سینوسی و کانون بطنی */
function fusionBeat(at: number, cap?: string): Built {
  const sb = sinusBeat(at, { pr: 0.16 });
  const qrsT = at + 0.18;
  return {
    segs: [
      ...sb.segs,
      { k: "ventFocus", t0: qrsT - 0.015, d: 0.065, tone: "ect", cap: cap ?? "تکانهٔ سینوسی و کانون پاراسیستولی بطنی هم‌زمان به بطن می‌رسند (ضربان ادغامی / Fusion)" },
    ],
    acts: [
      ...sb.acts,
      { r: "LV", ox: 296, oy: 332, t0: qrsT, d: 0.12, tone: "ect" },
    ],
    ecg: [
      ...sb.ecg.filter((e) => e.type !== "QRS"),
      { t: qrsT, type: "QRS", kind: "fusion" },
    ],
  };
}

/** ضربان پیس‌میکر بطنی: ایمپالس مستقیماً از سیم و الکترود پیس‌میکر در آپکس بطن راست شروع می‌شود */
function pacedBeat(at: number, cap?: string): Built {
  return {
    segs: [
      {
        k: "paceLead",
        t0: at,
        d: 0.045,
        tone: "pace",
        cap: cap ?? "ایمپالس الکتریکی از مولد پیس‌میکر و سیم کاتتر به نوک الکترود در بطن راست می‌رسد",
      },
      {
        k: "paceTip",
        t0: at + 0.04,
        d: 0.055,
        tone: "pace",
        cap: "نوک الکترود پیس‌میکر مستقیماً بطن راست را تحریک کرده و موج به بطن چپ منتقل می‌شود",
      },
    ],
    acts: [
      { r: "RV", ox: 204, oy: 368, t0: at + 0.045, d: 0.13, tone: "pace" },
      { r: "LV", ox: 228, oy: 292, t0: at + 0.095, d: 0.15, tone: "pace" },
    ],
    ecg: [{ t: at + 0.045, type: "QRS", kind: "paced" }],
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

const s_sinus_pause = (() => {
  // وقفه سینوسی ~1.85 ثانیه (مضرب صحیحی از ۰٫۸ نیست) و سپس بازگشت طبیعی SA
  const b = merge(sinusBeat(0), sinusBeat(0.8), sinusBeat(2.65));
  return mk(b, {
    id: "sinus_pause",
    fa: "وقفه سینوسی (Sinus Pause)",
    en: "Sinus Pause",
    group: "normal",
    rate: "پایه حدود ۷۵ با مکث گذرای ~۱٫۸۵ ثانیه",
    loop: 3.45,
    slow: 3,
    lead: "II",
    summary: "گره SA به‌صورت گذرا و کوتاه از تولید یک تکانه بازمی‌ماند؛ موج P و QRS ظاهر نمی‌شوند و سپس ریتم طبیعی سینوسی از سر گرفته می‌شود.",
    steps: [
      "دو ضربان اول با هدایت کاملاً طبیعی از گره SA آغاز می‌شوند.",
      "سپس گره SA به‌مدت ~۱٫۸۵ ثانیه دچار وقفه می‌شود؛ در این فاصله هیچ موج P و QRS روی نوار قلب دیده نمی‌شود.",
      "طول مکث مضرب صحیحی از فاصلهٔ P-P پایه نیست (۰٫۸ → ۱٫۸۵ ثانیه)، که آن را از بلوک خروجی سینوسی متمایز می‌کند.",
      "پیش از فعال شدن ضربان‌سازهای فرار، گره SA دوباره شلیک طبیعی را از سر می‌گیرد.",
    ],
    features: ["غیبت ناگهانی و گذرای یک P و QRS", "مکث غیرمضربِ P-P پایه (~۱٫۵ تا ۲٫۵ ثانیه)", "ادامهٔ ریتم سینوسی طبیعی پس از وقفه"],
    clinical: "در مکث‌های کوتاه و بی‌علامت تنها پایش یا تعدیل داروهای مهارکنندهٔ گره SA لازم است؛ در صورت سرگیجه یا تکرار زیاد بررسی SSS توصیه می‌شود.",
  });
})();

const s_sinus_arrest = (() => {
  // ایست سینوسی طولانی (>۳ ثانیه) تا نجات قلب با ضربان فرار اتصالی و سپس بازگشت SA
  const b = merge(
    sinusBeat(0),
    sinusBeat(0.8),
    junctionalEscapeSingle(4.0, "پس از بیش از ۳ ثانیه توقف گره SA، کانون اتصالی AV یک ضربان فرار برای حفظ گردش خون ایجاد می‌کند")
  );
  return mk(b, {
    id: "sinus_arrest",
    fa: "ایست سینوسی (Sinus Arrest)",
    en: "Sinus Arrest",
    group: "normal",
    rate: "توقف طولانی SA (>۳ ثانیه) + ضربان فرار اتصالی",
    loop: 4.9,
    slow: 2.5,
    lead: "II",
    summary: "گره SA برای مدت طولانی (>۲٫۵ تا ۳ ثانیه) از تولید تکانه ناتوان می‌شود؛ خط صاف طولانی ایجاد شده و تا ظهور ضربان فرار اتصالی (یا بازگشت دیرهنگام SA) ادامه می‌یابد.",
    steps: [
      "گره SA پس از دو ضربان طبیعی به‌طور کامل متوقف می‌شود و موج P تولید نمی‌گردد.",
      "طی بیش از ۳ ثانیه هیچ فعالیتی از گره SA ثبت نمی‌شود و پمپاژ قلبی و خون‌رسانی مغز افت می‌کند.",
      "به‌عنوان مکانیسم نجات‌بخش، کانون اتصالی AV یک ضربان فرار (QRS باریک بدون P سینوسی) ایجاد می‌کند تا گردش خون برقرار بماند.",
      "در ادامه گره SA می‌تواند دوباره ریتم را به دست بگیرد یا در صورت تداوم نیازمند پیس‌میکر باشد.",
    ],
    features: ["توقف طولانی گره SA (>۳ ثانیه) با خط صاف بدون P", "مکث مضرب صحیحی از P-P پایه نیست", "ظهور ضربان فرار اتصالی (Junctional Escape Beat) پس از مکث"],
    clinical: "خطر بالای سنکوپ و ایست قلبی! در بیمار علامت‌دار یا ناپایدار: آتروپین وریدی و تعبیهٔ ضربان‌ساز (Pacemaker) اندیکاسیون دارد.",
  });
})();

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
      "هر دور مدار یک تحریک دهلیزی ایجاد می‌کند؛ به‌علت سرعت بسیار بالا (~۳۰۰ در دقیقه) دهلیزها انقباض پمپاژی مؤثر ندارند و فقط دچار لرزش سریع می‌شوند (موج‌های دندانه‌اره‌ای F).",
      "گره AV به‌علت دورهٔ تحریک‌ناپذیری، معمولاً فقط هر دومین (۲:۱) یا چندمین تکانه را عبور می‌دهد.",
      "بطن‌ها از مسیر طبیعی تحریک می‌شوند و در ریتم ثابت منقبض می‌گردند.",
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

const s_pac = (() => {
  // دو ضربان سینوسی (0.0 و 0.8) + یک PAC در 1.28 (CI=0.48s) و مکث غیرجبرانی ناقص (0.96s تا چرخه بعدی 2.24)
  const pacAt = 1.28;
  const pacBuilt: Built = {
    segs: [
      { k: "ectA", t0: pacAt, d: 0.05, tone: "ect", cap: "کانون نابجای دهلیزی (اکستراسیستول دهلیزی) زودتر از گره SA شلیک کرده و گره SA را ریست می‌کند" },
      { k: "ectA_av", t0: pacAt + 0.02, d: 0.065, tone: "ect" },
      { k: "ectA_la", t0: pacAt + 0.02, d: 0.075, tone: "ect" },
      { k: "av", t0: pacAt + 0.085, d: 0.075, tone: "ect" },
      { k: "his", t0: pacAt + 0.16, d: 0.025 },
      { k: "rbb", t0: pacAt + 0.185, d: 0.04 },
      { k: "lbb", t0: pacAt + 0.185, d: 0.022 },
      { k: "septal", t0: pacAt + 0.203, d: 0.022 },
      { k: "laf", t0: pacAt + 0.207, d: 0.035 },
      { k: "lpf", t0: pacAt + 0.207, d: 0.04 },
      { k: "pkrv1", t0: pacAt + 0.225, d: 0.04 },
      { k: "pkrv2", t0: pacAt + 0.215, d: 0.04 },
      { k: "pklv1", t0: pacAt + 0.225, d: 0.04 },
      { k: "pklv2", t0: pacAt + 0.225, d: 0.04 },
    ],
    acts: [
      { r: "RA", ox: 146, oy: 122, t0: pacAt + 0.01, d: 0.085, tone: "ect" },
      { r: "LA", ox: 224, oy: 108, t0: pacAt + 0.055, d: 0.08, tone: "ect" },
      { r: "RV", ox: 222, oy: 378, t0: pacAt + 0.205, d: 0.09 },
      { r: "LV", ox: 256, oy: 372, t0: pacAt + 0.205, d: 0.09 },
    ],
    ecg: [
      { t: pacAt + 0.06, type: "Pe" },
      { t: pacAt + 0.19, type: "QRS", kind: "narrow" },
    ],
  };
  const b = merge(sinusBeat(0), sinusBeat(0.8), pacBuilt);
  return mk(b, {
    id: "pac",
    fa: "انقباض زودرس دهلیزی (PAC)",
    en: "Premature Atrial Contraction",
    group: "atrial",
    rate: "پایه ۷۵؛ ضربان زودرس دهلیزی + مکث غیرجبرانی",
    loop: 2.24,
    slow: 3,
    lead: "II",
    summary: "یک کانون نابجا در دهلیز زودتر از موعد گره SA شلیک می‌کند، موج P′ متفاوت و QRS باریک می‌سازد و گره سینوسی را بازتنظیم (Reset) می‌کند.",
    steps: [
      "پس از ضربان‌های سینوسی طبیعی، یک کانون نابجای دهلیزی با فاصلهٔ جفت‌شدگی ثابت (زودتر از موعد) شلیک می‌کند.",
      "موج دهلیزی شکل متفاوتی از موج P سینوسی دارد (P′) و از گره AV عبور کرده به بطن‌ها می‌رسد (QRS باریک).",
      "هم‌زمان موج اکتوپیک به گره SA می‌رسد و ساعت درونی آن را صفر (Reset) می‌کند.",
      "به همین دلیل مکث پس از PAC کوتاه‌تر از مکث جبرانی کامل است (مکث غیرجبرانی / ناقص).",
    ],
    features: ["موج P′ زودرس با شکل متفاوت از P سینوسی", "QRS باریک و شبیه ریتم پایه", "مکث غیرجبرانی ناقص (فاصلهٔ دو QRS اطراف PAC کمتر از ۲ سیکل سینوسی)"],
    clinical: "در افراد سالم اغلب بی‌خطر است؛ در تکرار زیاد می‌تواند زمینه‌ساز AFib یا SVT باشد (کاهش کافئین/استرس و در صورت نیاز بتابلاکر).",
  });
})();

const s_pac_run = (() => {
  const pacSalvoBeat = (pacAt: number, caption?: string): Built => ({
    segs: [
      { k: "ectA", t0: pacAt, d: 0.042, tone: "ect", cap: caption },
      { k: "ectA_av", t0: pacAt + 0.018, d: 0.055, tone: "ect" },
      { k: "ectA_la", t0: pacAt + 0.018, d: 0.065, tone: "ect" },
      { k: "av", t0: pacAt + 0.072, d: 0.065, tone: "ect" },
      { k: "his", t0: pacAt + 0.137, d: 0.022 },
      { k: "rbb", t0: pacAt + 0.159, d: 0.036 },
      { k: "lbb", t0: pacAt + 0.159, d: 0.02 },
      { k: "septal", t0: pacAt + 0.175, d: 0.02 },
      { k: "laf", t0: pacAt + 0.179, d: 0.032 },
      { k: "lpf", t0: pacAt + 0.179, d: 0.035 },
      { k: "pkrv1", t0: pacAt + 0.195, d: 0.035 },
      { k: "pkrv2", t0: pacAt + 0.188, d: 0.035 },
      { k: "pklv1", t0: pacAt + 0.195, d: 0.035 },
      { k: "pklv2", t0: pacAt + 0.195, d: 0.035 },
    ],
    acts: [
      { r: "RA", ox: 146, oy: 122, t0: pacAt + 0.01, d: 0.075, tone: "ect" },
      { r: "LA", ox: 224, oy: 108, t0: pacAt + 0.048, d: 0.07, tone: "ect" },
      { r: "RV", ox: 222, oy: 378, t0: pacAt + 0.18, d: 0.08 },
      { r: "LV", ox: 256, oy: 372, t0: pacAt + 0.18, d: 0.08 },
    ],
    ecg: [
      { t: pacAt + 0.055, type: "Pe" },
      { t: pacAt + 0.168, type: "QRS", kind: "narrow" },
    ],
  });

  const b = merge(
    sinusBeat(0.0),
    sinusBeat(0.8),
    pacSalvoBeat(1.24, "کانون نابجای دهلیزی با فاصلهٔ جفت‌شدگی ثابت زودرس وارد می‌شود و یک ران ۶ضربانی دهلیزی (Atrial Salvo) می‌سازد"),
    pacSalvoBeat(1.62, "ادامهٔ شلیک پیاپی کانون دهلیزی: ۶ ضربان متوالی با امواج P′ غیرسینوسی و ریت سریع (~۱۵۸ در دقیقه)"),
    pacSalvoBeat(2.0),
    pacSalvoBeat(2.38),
    pacSalvoBeat(2.76),
    pacSalvoBeat(3.14),
    sinusBeat(3.9)
  );
  return mk(b, {
    id: "pac_run",
    fa: "اکستراسیستول دهلیزی — ران (PAC Run)",
    en: "Atrial Extrasystole Run (6-Beat Salvo)",
    group: "atrial",
    rate: "پایه ۷۵ + ران ۶ضربانی سریع دهلیزی (~۱۵۸/min)",
    loop: 4.7,
    slow: 2.5,
    lead: "II",
    summary: "شش اکستراسیستول دهلیزی پیاپی (PAC Run / Atrial Salvo) از یک کانون تحریک‌پذیر دهلیزی با امواج P′ دوفازی زودرس، QRS باریک و مکث غیرجبرانی ناقص.",
    steps: [
      "دو ضربان سینوسی طبیعی از گره SA آغاز می‌شوند.",
      "بلافاصله پس از دومین سیکل، کانون نابجای دهلیزی زودتر از موعد شلیک کرده و گره SA را ریست می‌کند.",
      "این کانون ۶ ضربان متوالی و تند (~۱۵۸ در دقیقه) تولید می‌کند که هرکدام موج P′ متفاوت و QRS باریک دارند.",
      "پس از مکث غیرجبرانی کوتاه، گره سینوسی دوباره کنترل ریتم را بازپس می‌گیرد.",
    ],
    features: [
      "۶ ضربان پیاپی زودرس دهلیزی با موج P′ متفاوت",
      "QRS باریک (مگر در صورت هدایت ابرانت)",
      "مقدمه و هشدار مهم برای بروز SVT یا AFib",
    ],
    clinical: "برخلاف PAC منفرد خوش‌خیم، ران‌های مکرر دهلیزی (Atrial Runs) پیش‌درآمد فیبریلاسیون دهلیزی یا تاکی‌کاردی فوق‌بطنی بوده و نیازمند اصلاح الکترولیت، حذف محرک‌ها یا بتابلاکر است.",
  });
})();

/** کانون میانی دهلیز راست (P′ دوفازی، PR حدود ۰٫۱۲۵ ثانیه) */
function ectMidRABeat(at: number, caption?: string): Built {
  return {
    segs: [
      { k: "ectA", t0: at, d: 0.042, tone: "ect", cap: caption },
      { k: "ectA_av", t0: at + 0.015, d: 0.05, tone: "ect" },
      { k: "ectA_la", t0: at + 0.015, d: 0.06, tone: "ect" },
      { k: "av", t0: at + 0.065, d: 0.06, tone: "ect" },
      { k: "his", t0: at + 0.125, d: 0.022 },
      { k: "rbb", t0: at + 0.147, d: 0.036 },
      { k: "lbb", t0: at + 0.147, d: 0.02 },
      { k: "septal", t0: at + 0.163, d: 0.02 },
      { k: "laf", t0: at + 0.167, d: 0.032 },
      { k: "lpf", t0: at + 0.167, d: 0.035 },
      { k: "pkrv1", t0: at + 0.183, d: 0.035 },
      { k: "pkrv2", t0: at + 0.176, d: 0.035 },
      { k: "pklv1", t0: at + 0.183, d: 0.035 },
      { k: "pklv2", t0: at + 0.183, d: 0.035 },
    ],
    acts: [
      { r: "RA", ox: 146, oy: 122, t0: at + 0.01, d: 0.07, tone: "ect" },
      { r: "LA", ox: 224, oy: 108, t0: at + 0.045, d: 0.065, tone: "ect" },
      { r: "RV", ox: 222, oy: 378, t0: at + 0.165, d: 0.08 },
      { r: "LV", ox: 256, oy: 372, t0: at + 0.165, d: 0.08 },
    ],
    ecg: [
      { t: at + 0.045, type: "Pe", pVariant: 1 },
      { t: at + 0.17, type: "QRS", kind: "narrow" },
    ],
  };
}

/** کانون تحتانی دهلیز راست / دهانهٔ سینوس کرونری (P″ معکوس، PR کوتاه حدود ۰٫۱۰۵ ثانیه) */
function ectLowRABeat(at: number, caption?: string): Built {
  return {
    segs: [
      { k: "ectLowRA", t0: at, d: 0.042, tone: "acc", cap: caption },
      { k: "ectLow_av", t0: at + 0.012, d: 0.04, tone: "acc" },
      { k: "ectLow_ra", t0: at + 0.012, d: 0.06, tone: "acc" },
      { k: "ectLow_la", t0: at + 0.018, d: 0.062, tone: "acc" },
      { k: "av", t0: at + 0.052, d: 0.058, tone: "acc" },
      { k: "his", t0: at + 0.11, d: 0.022 },
      { k: "rbb", t0: at + 0.132, d: 0.036 },
      { k: "lbb", t0: at + 0.132, d: 0.02 },
      { k: "septal", t0: at + 0.148, d: 0.02 },
      { k: "laf", t0: at + 0.152, d: 0.032 },
      { k: "lpf", t0: at + 0.152, d: 0.035 },
      { k: "pkrv1", t0: at + 0.168, d: 0.035 },
      { k: "pkrv2", t0: at + 0.161, d: 0.035 },
      { k: "pklv1", t0: at + 0.168, d: 0.035 },
      { k: "pklv2", t0: at + 0.168, d: 0.035 },
    ],
    acts: [
      { r: "RA", ox: 166, oy: 158, t0: at + 0.01, d: 0.065, tone: "acc" },
      { r: "LA", ox: 230, oy: 120, t0: at + 0.042, d: 0.06, tone: "acc" },
      { r: "RV", ox: 222, oy: 378, t0: at + 0.15, d: 0.08 },
      { r: "LV", ox: 256, oy: 372, t0: at + 0.15, d: 0.08 },
    ],
    ecg: [
      { t: at + 0.045, type: "Pe", pVariant: 2 },
      { t: at + 0.15, type: "QRS", kind: "narrow" },
    ],
  };
}

/** کانون دهلیز چپ (P‴ پهن و دندانه‌دار، PR بلندتر حدود ۰٫۱۸۵ ثانیه) */
function ectLABeat(at: number, caption?: string): Built {
  return {
    segs: [
      { k: "ectLA", t0: at, d: 0.045, tone: "re", cap: caption },
      { k: "ectLA_av", t0: at + 0.018, d: 0.072, tone: "re" },
      { k: "ectLA_ra", t0: at + 0.018, d: 0.075, tone: "re" },
      { k: "av", t0: at + 0.09, d: 0.085, tone: "re" },
      { k: "his", t0: at + 0.175, d: 0.022 },
      { k: "rbb", t0: at + 0.197, d: 0.036 },
      { k: "lbb", t0: at + 0.197, d: 0.02 },
      { k: "septal", t0: at + 0.213, d: 0.02 },
      { k: "laf", t0: at + 0.217, d: 0.032 },
      { k: "lpf", t0: at + 0.217, d: 0.035 },
      { k: "pkrv1", t0: at + 0.233, d: 0.035 },
      { k: "pkrv2", t0: at + 0.226, d: 0.035 },
      { k: "pklv1", t0: at + 0.233, d: 0.035 },
      { k: "pklv2", t0: at + 0.233, d: 0.035 },
    ],
    acts: [
      { r: "LA", ox: 282, oy: 114, t0: at + 0.01, d: 0.075, tone: "re" },
      { r: "RA", ox: 158, oy: 108, t0: at + 0.048, d: 0.07, tone: "re" },
      { r: "RV", ox: 222, oy: 378, t0: at + 0.215, d: 0.08 },
      { r: "LV", ox: 256, oy: 372, t0: at + 0.215, d: 0.08 },
    ],
    ecg: [
      { t: at + 0.05, type: "Pe", pVariant: 3 },
      { t: at + 0.235, type: "QRS", kind: "narrow" },
    ],
  };
}

const s_wap = (() => {
  // ۶ ضربان در ۵٫۰۰ ثانیه (~۷۲/min): جابه‌جایی ضربان‌ساز بین گره SA و ۳ کانون دهلیزی
  const b = merge(
    sinusBeat(0.06),
    ectMidRABeat(0.83, "ضربان‌ساز به کانون میانی دهلیز راست جابه‌جا می‌شود (موج P′ دوفازی و PR کوتاه‌تر)"),
    ectLowRABeat(1.77, "ضربان‌ساز به کانون تحتانی نزدیک گره AV مهاجرت می‌کند (موج P″ معکوس با PR کوتاه ۰٫۱۰۵s)"),
    ectLABeat(2.465, "این بار کانون دهلیز چپ فرماندهی را می‌گیرد (موج P‴ پهن/دندانه‌دار و PR بلندتر ۰٫۱۸۵s)"),
    ectMidRABeat(3.47, "ادامهٔ سرگردانی ضربان‌ساز بین کانون‌های دهلیزی با فواصل R-R نامنظم خفیف"),
    sinusBeat(4.26)
  );
  return mk(b, {
    id: "wap",
    fa: "ضربان‌ساز سرگردان دهلیزی (WAP)",
    en: "Wandering Atrial Pacemaker",
    group: "atrial",
    rate: "۶۰ تا ۱۰۰ (اینجا حدود ۷۲)",
    loop: 5.0,
    slow: 2.5,
    lead: "II",
    summary:
      "کانون ضربان‌ساز قلب ضربه‌به‌ضربه بین گره SA و چند کانون نابجا در دهلیز راست و چپ (حداقل ۳ شکل موج P متفاوت) جابه‌جا می‌شود، اما ریت قلب همچنان زیر ۱۰۰ ضربه در دقیقه است.",
    steps: [
      "گره SA و کانون‌های نهفتهٔ دهلیز (میانی، تحتانی و دهلیز چپ) هر کدام با آهنگ ذاتی نزدیک به‌هم شلیک می‌کنند و به نوبت فرماندهی دهلیز را می‌گیرند.",
      "با تغییر محل شروع موج در دهلیز، بردار دپلاریزاسیون عوض شده و حداقل ۳ شکل متمایز موج P (مثبت نرمال، دوفازی P′، معکوس P″ و پهن/دندانه‌دار P‴) پدید می‌آید.",
      "فاصلهٔ تا گره AV بسته به دوری یا نزدیکی هر کانون تغییر می‌کند و فواصل PR و R-R به‌طور خفیف نامنظم می‌شوند.",
      "در صورت افزایش تحریک‌پذیری و عبور سرعت همین ریتم از ۱۰۰ ضربه در دقیقه، مستقیماً به «تاکی‌کاردی دهلیزی چندکانونی (MAT)» تبدیل می‌شود.",
    ],
    features: [
      "حداقل ۳ شکل مختلف موج P در یک لید (P، P′، P″، P‴) با خط پایهٔ صاف بین ضربان‌ها",
      "ریتم نامنظم خفیف با ضربان زیر ۱۰۰ در دقیقه (تفاوت کلیدی با MAT)",
      "تغییر پیوستهٔ فاصلهٔ PR و بازگشت هدایت طبیعی به بطن‌ها (QRS باریک)",
    ],
    clinical:
      "در افراد سالم با تون واگ بالا، ورزشکاران یا بیماران تنفسی دیده می‌شود و اغلب خوش‌خیم است؛ اما اگر ریت از ۱۰۰ بالاتر برود وارد فاز MAT می‌شود.",
  });
})();

const s_mat = (() => {
  // ۷ ضربان در ۳٫۲۸ ثانیه (~۱۲۸/min): تاکی‌کاردی دهلیزی چندکانونی با R-R کاملاً نامنظم و ≥۳ شکل موج P
  const b = merge(
    sinusBeat(0.04),
    ectLowRABeat(0.44, "کانون تحتانی دهلیز راست سریع‌تر شلیک می‌کند (P″ معکوس، فاصلهٔ RR کوتاه ۰٫۳۷s)"),
    ectLABeat(0.905, "کانون دهلیز چپ با تأخیر بیشتر و موج P‴ دندانه‌دار وارد می‌شود (فاصلهٔ RR نامنظم ۰٫۵۵s)"),
    ectMidRABeat(1.35, "کانون میانی دهلیز راست موج P′ دوفازی تولید می‌کند؛ هر کانون مسیر متفاوتی به گره AV دارد"),
    sinusBeat(1.93),
    ectLABeat(2.285, "در سرعت‌های بسیار بالا (>۱۵۰–۱۸۰)، امواج P متغیر روی دم موج T می‌افتند و نمایی شبیه فیبریلاسیون دهلیزی (AFib) می‌سازند"),
    ectLowRABeat(2.91)
  );
  return mk(b, {
    id: "mat",
    fa: "تاکی‌کاردی دهلیزی چندکانونی (MAT)",
    en: "Multifocal Atrial Tachycardia",
    group: "atrial",
    rate: "بیش از ۱۰۰ (اینجا ۱۲۸ تا ۲۰۰+)",
    loop: 3.28,
    slow: 3,
    lead: "II",
    summary:
      "همان ضربان‌ساز سرگردان دهلیزی (WAP) است که سرعت آن از ۱۰۰ ضربه در دقیقه فراتر رفته است؛ به‌دلیل R-R کاملاً نامنظم، در ریت‌های بسیار بالا به‌راحتی با AFib اشتباه گرفته می‌شود.",
    steps: [
      "در زمینهٔ هایپوکسی (مانند COPD) یا اختلال الکترولیتی، چند کانون در دهلیز راست و چپ با فرکانس تند و نامنظم رقابت می‌کنند.",
      "حداقل ۳ شکل متمایز موج P (P، P′، P″، P‴) با فواصل PR، PP و RR کاملاً نامنظم (Irregularly Irregular) ایجاد می‌شود.",
      "در سرعت‌های خیلی بالا (۱۶۰ تا ۲۰۰+ در دقیقه)، امواج P گوناگون به دم موج T ضربان قبلی چسبیده و با آن ادغام می‌شوند و خط پایهٔ صاف را محو می‌کنند.",
      "به همین علت در سرعت نوار ۲۵ mm/s بسیار شبیه AFib با پاسخ بطنی سریع دیده می‌شود؛ کاهش سرعت ضربان یا تغییر سرعت کاغذ به ۵۰ mm/s وجود امواج P گسسته و متفاوت را آشکار می‌کند.",
    ],
    features: [
      "سرعت بیش از ۱۰۰ ضربه در دقیقه با ریتم کاملاً نامنظم (Irregularly Irregular)",
      "≥۳ شکل مختلف موج P و فواصل PR و PP متغیر با QRS باریک",
      "شباهت شدید به AFib در سرعت‌های بسیار بالا (برای افتراق، سرعت نمایش ۵۰ mm/s را امتحان کنید)",
    ],
    clinical:
      "کلاسیک در تشدید COPD، نارسایی تنفسی و هیپومنیزیمی/هیپوکالمی. نکتهٔ حیاتی: کاردیوورژن (شوک) و دیگوکسین بی‌اثرند؛ درمان اصلی اکسیژن‌تراپی، اصلاح K+/Mg2+ و کنترل بیماری ریوی (و در صورت نیاز MgSO4 یا وراپامیل) است.",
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

const s_extrasystole_run = (() => {
  // چرخه ۴٫۸ ثانیه: ۲ ضربان سینوسی (0.0 و 0.8) -> فاصلهٔ جفت‌شدگی ثابت کوتاه (0.42s) -> ران ۶ ضربان بطنی پیاپی (167/min) -> مکث جبرانی -> بازگشت سینوسی (4.0)
  const parts: Built[] = [
    sinusBeat(0.0),
    sinusBeat(0.8),
    ventricularFocus(1.40, 296, 332, 0.14, "کانون بطنی با فاصلهٔ جفت‌شدگی ثابت کوتاه (۰٫۴۲ ثانیه) وارد می‌شود و ران ۶ضربانی را آغاز می‌کند"),
    sinusAtriaOnly(1.6, true, "موج سینوسی حین ران بطنی به گره AV تحریک‌ناپذیر می‌رسد و هدایت نمی‌شود"),
    ventricularFocus(1.76, 296, 332, 0.14, "ادامهٔ شلیک پیاپی کانون بطنی: ۶ ضربان متوالی (Salvo / تاکی‌کاردی بطنی ناپایدار) با سرعت ۱۶۷ در دقیقه"),
    ventricularFocus(2.12, 296, 332, 0.14),
    ventricularFocus(2.48, 296, 332, 0.14),
    ventricularFocus(2.84, 296, 332, 0.14),
    ventricularFocus(3.20, 296, 332, 0.14),
    sinusAtriaOnly(3.38, true, "مکث جبرانی پس از پایان ران ۶ضربانی تا ازسرگیری هدایت طبیعی گره سینوسی"),
    sinusBeat(4.0),
  ];
  const b = merge(...parts);
  return mk(b, {
    id: "extrasystole_run",
    fa: "اکستراسیستول بطنی — ران (PVC Run / NSVT)",
    en: "Extrasystole Run (6-Beat Salvo)",
    group: "ventricular",
    rate: "پایه ۷۵ + ران ۶ضربانی سریع بطنی (~۱۶۷/min)",
    loop: 4.8,
    slow: 2.5,
    lead: "II",
    summary: "شش ضربان زودرس بطنی پیاپی (Salvo / NSVT) از یک کانون بطنی تحریک‌پذیر با فاصلهٔ جفت‌شدگی ثابت و کوتاه (۰٫۴۲ ثانیه) و مکث جبرانی کامل.",
    steps: [
      "دو ضربان سینوسی منظم با مسیر هدایتی نرمال انجام می‌شود.",
      "بلافاصله پس از دومین QRS و با فاصلهٔ جفت‌شدگی ثابت و کوتاه (۰٫۴۲ ثانیه)، کانون بطنی شلیک می‌کند.",
      "برخلاف PVC تک‌افتاده، این کانون شش بار پیاپی (هر ۰٫۳۶ ثانیه) بطن را سلول‌به‌سلول دپلاریزه کرده و یک ران پیاپی می‌سازد.",
      "به‌علت تندی حمله، بطن فرصت پرشدگی کامل ندارد و جریان خون موقتاً افت می‌کند تا پس از مکث جبرانی ریتم سینوسی بازگردد.",
    ],
    features: [
      "۶ کمپلکس QRS پهن و پیاپی با سرعت بالا (۱۶۷/min)",
      "فاصلهٔ جفت‌شدگی ثابت و کوتاه (۰٫۴۲ ثانیه) — نشانهٔ اکستراسیستول وابسته",
      "موج T مخالف جهت QRS و مکث جبرانی در پایان ران",
    ],
    clinical: "درجه IVb طبقه‌بندی لاون (Lown)؛ برخلاف PVC منفرد نشانهٔ ناپایداری الکتریکی میوکارد (ایسکمی یا اختلال الکترولیتی) و مستعد تبدیل به VT/VF است.",
  });
})();

const s_parasystole = (() => {
  // چرخهٔ ۷٫۲۰ ثانیه: سینوسی ۷۵/min (0.80s) + کانون پاراسیستولی مستقل با دورهٔ ۱٫۴۴ ثانیه
  const parts: Built[] = [
    sinusBeat(0.0),
    ventricularFocus(0.66, 296, 332, 0.14, "کانون پاراسیستولی مستقل (با بلوک ورودی) شلیک کرده و ران سه‌تایی می‌سازد (CI = 0.48s)"),
    sinusAtriaOnly(0.8, true, "موج سینوسی حین ران پاراسیستولی به بطن تحریک‌ناپذیر می‌رسد"),
    ventricularFocus(1.02, 296, 332, 0.14),
    ventricularFocus(1.38, 296, 332, 0.14),
    sinusBeat(1.6),
    sinusBeat(2.4),
    sinusBeat(3.2),
    sinusBeat(4.0),
    fusionBeat(4.8, "تلاقی هم‌زمان موج سینوسی و شلیک پاراسیستول (۳×۱٫۴۴ ثانیه بعد) ضربان ادغامی (Fusion) می‌سازد"),
    sinusBeat(5.6),
    ventricularFocus(6.42, 296, 332, 0.14, "زوج‌ضربان پاراسیستولی با فاصلهٔ جفت‌شدگی متفاوت (۰٫۶۴s) ولی با مضرب دقیق ۱٫۴۴s از شروع ران قبلی!"),
    sinusAtriaOnly(6.48, true),
    ventricularFocus(6.78, 296, 332, 0.14),
  ];
  const b = merge(...parts);
  return mk(b, {
    id: "parasystole",
    fa: "پاراسیستول بطنی (با ران و فیوژن)",
    en: "Ventricular Parasystole",
    group: "ventricular",
    rate: "سینوسی ۷۵ + ران و زوج‌ضربان از کانون مستقل ۱٫۴۴s",
    loop: 7.2,
    slow: 2.5,
    lead: "II",
    summary: "کانون بطنی مستقل دارای «بلوک ورودی» (Entrance Block) به‌صورت ران پاراسیستولی، زوج‌ضربان و ضربان ادغامی (Fusion Beat) تظاهر می‌یابد.",
    steps: [
      "کانون پاراسیستولی به‌علت بلوک ورودی توسط امواج سینوسی صفر نمی‌شود؛ نخست با فاصلهٔ جفت‌شدگی ۰٫۴۸ ثانیه یک ران ایجاد می‌کند.",
      "در سیکل‌های بعدی شلیک‌های ذاتی کانون درون دورهٔ تحریک‌ناپذیری بطن می‌افتند و پنهان می‌مانند، ولی ساعت درونی کانون تغییر نمی‌کند.",
      "پس از دقیقاً ۳ × ۱٫۴۴ ثانیه، تلاقی هم‌زمان موج سینوسی و پاراسیستول یک ضربان ادغامی (Fusion Beat) می‌سازد.",
      "۱٫۴۴ ثانیه بعد، کانون دوباره بیدار شده و یک زوج‌ضربان (Couplet) با فاصلهٔ جفت‌شدگی متفاوت (۰٫۶۴ ثانیه) تولید می‌کند.",
    ],
    features: [
      "فاصلهٔ جفت‌شدگی متغیر (۰٫۴۸ ثانیه در شروع ران در برابر ۰٫۶۴ ثانیه در زوج‌ضربان)",
      "بروز ران و زوج‌ضربان پاراسیستولی با مضرب زمانی ثابت ۱٫۴۴ ثانیه",
      "وجود ضربان ادغامی (Fusion Beat) با شکل میانی بین سینوسی و بطنی",
    ],
    clinical: "تفاوت کلیدی با ران اکستراسیستول (NSVT): متغیر بودن فاصلهٔ جفت‌شدگی و مضرب مشترک داشتن شروع حملات. در زمینهٔ ایسکمی یا نارسایی قلبی نیازمند کنترل علت زمینه‌ای و بتابلاکر است.",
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

const s_torsades = (() => {
  // تورساد دو پوآنت: منشأ در شبکهٔ پورکنژ ساب‌اندوکاردیال و سلول‌های M میوکارد با کانون‌ها و محورِ پیوسته چرخان
  const segs: Seg[] = [];
  const foci = ["tdp1", "tdp2", "tdp3", "tdp4"] as const;
  const purkinjePaths = ["pklv2", "septal", "pkrv1", "pklv1"] as const;
  const beatCount = 14;
  for (let i = 0; i < beatCount; i++) {
    const at = Number((i * 0.3125).toFixed(4));
    const idx = i % foci.length;
    const tone: SegTone = i % 2 === 0 ? "ect" : "re";
    segs.push({
      k: foci[idx],
      t0: at,
      d: 0.13,
      tone,
    });
    segs.push({
      k: purkinjePaths[idx],
      t0: at + 0.02,
      d: 0.08,
      rev: idx % 2 === 1,
      tone,
    });
  }
  return mk({ segs, acts: [], ecg: [] }, {
    id: "torsades",
    fa: "تورساد دو پوآنت (Torsades de Pointes)",
    en: "Torsades de Pointes (Polymorphic VT)",
    group: "ventricular",
    rate: "۱۵۰ تا ۲۵۰ (اینجا حدود ۱۹۲)",
    loop: 4.5,
    slow: 6,
    lead: "II",
    chaos: "vent",
    silentSA: true,
    summary: "نوعی تاکی‌کاردی بطنی چندریختی در زمینهٔ QT طولانی است؛ پس‌دپلاریزاسیون‌های زودرس (EAD) از شبکهٔ پورکنژ و سلول‌های M میوکارد با کانون‌های چرخان در دو بطن و سپتوم شلیک می‌کنند و بطن‌ها بدون انقباض مؤثر تنها می‌لرزند.",
    steps: [
      "طولانی شدن فاصلهٔ QT باعث ایجاد پس‌دپلاریزاسیون زودرس (EAD) در الیاف پورکنژ ساب‌اندوکاردیال و سلول‌های M لایهٔ میانی میوکارد می‌شود.",
      "برخلاف VT تک‌کانونی، کانون تحریک و موج چرخان پیوسته بین بخش‌های بطن چپ، سپتوم و بطن راست جابه‌جا می‌شود؛ به همین دلیل محور QRS دور خط پایه می‌چرخد.",
      "به‌دلیل فرکانس بسیار بالا و ناهماهنگی شدید، انقباض مؤثر و پمپاژ خون از بین می‌رود و بطن‌ها تنها می‌لرزند (سنکوپ یا ایست قلبی).",
      "در صورت تداوم می‌تواند به فیبریلاسیون بطنی (VF) تبدیل شود.",
    ],
    features: [
      "QRS پهن با تغییر مداوم شکل، دامنه و محور (نمای دوکی‌شکل «پیچش نوک‌ها»)",
      "کانون‌های چرخان و مهاجر در شبکهٔ پورکنژ و هر دو بطن (نه یک کانون ثابت)",
      "فرکانس سریع ۱۵۰ تا ۲۵۰ در دقیقه همراه با QT طولانی در ریتم پایه",
    ],
    clinical: "در بیمار بدون نبض یا ناپایدار: دفیبریلاسیون فوری (غیرهماهنگ). در بیمار هوشیار/پایدار: سولفات منیزیم وریدی (خط اول)، قطع داروهای طولانی‌کنندهٔ QT و اصلاح پتاسیم/منیزیم.",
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

const s_pea = mk(sinusBeat(0, { pr: 0.16 }), {
  id: "pea",
  fa: "فعالیت الکتریکی بدون نبض (PEA)",
  en: "Pulseless Electrical Activity",
  group: "ventricular",
  rate: "معمولاً کند تا طبیعی (اینجا ۴۸ بدون نبض)",
  loop: 1.25,
  slow: 3,
  lead: "II",
  summary: "در PEA تحریک الکتریکی ممکن است از هر کانون یا گره‌ای (گره SA، دهلیز، کانون اتصالی AV یا بطن) شروع شود و روی نوار قلب دیده شود، اما به‌علت گسست الکتریکی-مکانیکی (EMD) هیچ انقباض قلبی و نبضی ایجاد نمی‌کند.",
  steps: [
    "شروع تحریک الکتریکی در PEA محدود به یک نقطه نیست و می‌تواند از هر گره یا ضربان‌سازی (سینوسی SA، دهلیزی، اتصالی AV یا بطنی) آغاز شود (در این نمایش به‌عنوان نمونه، هدایت سینوسی با فرکانس ۴۸ در دقیقه نمایش داده شده است).",
    "موج الکتریکی در مسیر هدایت حرکت می‌کند و روی مانیتور امواج منظم (مثل P، QRS و T یا ریتم‌های کند اتصالی/بطنی) ثبت می‌شود.",
    "به‌دلیل علل برگشت‌پذیر شدید (۵H و ۵T مانند هیپوولمی حاد، تامپوناد قلبی، تنشن پنوموتوراکس یا هیپوکسی)، جفت‌شدن تحریک–انقباض مختل شده و قلب هیچ انقباض مکانیکی و نبضی تولید نمی‌کند.",
  ],
  features: [
    "فعالیت الکتریکی روی نوار قلب از هر منشأ یا گره‌ای (سینوسی، اتصالی یا بطنی) به‌جز VF/VT بدون نبض و آسیستول",
    "توقف کامل انقباض مکانیکی حفرات و نبود کامل نبض مرکزی/محیطی",
  ],
  clinical: "ایست قلبی غیرقابل شوک! دفیبریلاسیون اندیکاسیون ندارد؛ احیای فوری باکیفیت (CPR)، تزریق اپی‌نفرین و درمان سریع علل ۵H و ۵T الزامی است.",
});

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
  // بلوک ناگهانی زیر گره AV (دسته هیس) با نسبت ۳:۲ و PR ثابت (منطبق با نوار قلب موبیتز ۲ در صفحهٔ اصلی)
  const parts: Built[] = [
    sinusBeat(0, { pr: 0.16 }),
    sinusBeat(0.8, { pr: 0.16 }),
    sinusBeat(1.6, { pr: 0.16, stop: "his" }),
  ];
  const b = merge(...parts);
  return mk(b, {
    id: "mobitz2", fa: "بلوک AV درجه دو، موبیتز ۲ (۳:۲)", en: "Second-Degree AV Block Mobitz II", group: "avblock",
    rate: "دهلیز ۷۵؛ بطن ۵۰ (نسبت ۳:۲)", loop: 2.4, slow: 3, lead: "II",
    summary: "تکانه بدون هشدار قبلی و با PR ثابت ناگهان در سطح زیر گره AV (دسته هیس / سیستم هیس–پورکنژ) بلوکه می‌شود.",
    steps: [
      "در دو ضربان اول، تکانه با تأخیر ثابت و طبیعی از گره AV و دسته هیس عبور کرده و هر دو بطن منقبض می‌شوند (PR ثابت و QRS باریک در بلوک داخل هیس، یا QRS پهن در صورت همراهی با بلوک شاخه‌ای).",
      "در ضربان سوم، گره AV مثل قبل هدایت را انجام می‌دهد اما تکانه ناگهان در دسته هیس (زیر گره AV) متوقف می‌شود.",
      "در نتیجه موج P به‌وجود می‌آید ولی QRS بدون هیچ طولانی‌شدن قبلیِ PR حذف می‌گردد (الگوی ۳:۲).",
    ],
    features: ["PR کاملاً ثابت در ضربان‌های هدایت‌شده", "افت ناگهانی QRS بدون طولانی شدن قبلی PR", "محل بلوک زیر گره AV (دسته هیس یا شاخه‌ها) است؛ خطر پیشرفت به بلوک کامل"],
    clinical: "خطر بالای پیشرفت ناگهانی به بلوک کامل قلبی و ایست؛ معمولاً نیاز به ضربان‌ساز دائم دارد و آتروپین اغلب بی‌اثر است.",
  });
})();

const s_av3 = (() => {
  // بلوک کامل AV: دهلیز مستقل ۷۵/min (۰٫۸ ثانیه، بلوک در گره AV) و بطن فرار بطنی ۳۰/min (۲٫۰ ثانیه) با تفکیک واقعی AV
  const parts: Built[] = [];
  for (let i = 0; i < 5; i++) parts.push(sinusAtriaOnly(i * 0.8, true));
  parts.push(
    ventricularFocus(0.35, 296, 332, 0.22, "کانون فرار بطنی ریتم بطن‌ها را مستقل از دهلیز حفظ می‌کند (تفکیک کامل AV)")
  );
  parts.push(ventricularFocus(2.35, 296, 332, 0.22));
  const b = merge(...parts);
  return mk(b, {
    id: "av3", fa: "بلوک کامل AV (درجه سه)", en: "Third-Degree (Complete) AV Block", group: "avblock",
    rate: "دهلیز ۷۵؛ بطن فرار ۳۰ (اینجا مستقل از هم)", loop: 4.0, slow: 3, lead: "II",
    summary: "هیچ تکانه‌ای از گره AV عبور نمی‌کند؛ دهلیز و بطن کاملاً مستقل از هم ریتم دارند (تفکیک AV).",
    steps: [
      "گره SA دهلیزها را با ریتم منظم و مستقل (۷۵ در دقیقه) تحریک می‌کند.",
      "همهٔ تکانه‌های دهلیزی در گره AV متوقف می‌شوند و هیچ پیامی به بطن‌ها نمی‌رسد.",
      "یک ضربان‌ساز پشتیبان در بطن (کانون فرار با ۳۰ در دقیقه) بطن‌ها را به‌طور مستقل تحریک و منقبض می‌کند.",
      "فاصله‌های P-P و R-R هر یک منظم‌اند اما هیچ ارتباطی با هم ندارند (تفکیک کامل AV).",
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

const s_paced_av = (() => {
  // پیس‌میکر بطنی پس از بلوک AV: ایمپالس قلب از نوک الکترود پیس‌میکر در بطن راست شروع می‌شود و بلوک AV همچنان مسدود است
  const b = merge(
    pacedBeat(0, "درمان بلوک AV با پیس‌میکر: ایمپالس مستقیماً از سیم و الکترود پیس‌میکر در بطن راست آغاز می‌شود (نه از گره سینوسی)"),
    sinusAtriaOnly(0.38, true, "مسیر هدایتی AV همچنان مسدود است، اما ضربان‌ساز بطن را به‌طور کامل و منظم فعال نگه می‌دارد")
  );
  return mk(b, {
    id: "paced_av",
    fa: "ریتم پیس‌میکر بطنی (درمان بلوک AV)",
    en: "Ventricular Pacemaker Rhythm (AV Block Paced)",
    group: "avblock",
    treatmentOnly: true,
    rate: "تحریک منظم با پیس‌میکر (۷۲ در دقیقه)",
    loop: 0.8333,
    slow: 4,
    lead: "II",
    summary: "با قرارگیری پیس‌میکر، دیگر گره سینوسی محرک بطن نیست؛ ایمپالس الکتریکی از مولد و سیم پیس‌میکر به نوک الکترود در آپکس بطن راست رسیده و بطن‌ها را تحریک می‌کند.",
    steps: [
      "ایمپالس الکتریکی در مولد پیس‌میکر تولید و از طریق سیم کاتتر به الکترود مستقر در آپکس بطن راست می‌رسد.",
      "در نوار قلب، پیش از هر کمپلکس بطنی یک اسپایک عمودی باریک پیس‌میکر ثبت می‌شود.",
      "موج تحریک از بطن راست به بطن چپ گسترش می‌یابد و پمپاژ قلبی و خون‌رسانی مغز و کلیه کامل بازیابی می‌شود.",
      "گره دهلیزی-بطنی (AV) یا دسته هیس همچنان بلوک دارد، اما پیس‌میکر آن را به‌طور ایمن دور می‌زند.",
    ],
    features: ["اسپایک الکتریکی پیس‌میکر پیش از هر QRS", "منشأ تحریک در آپکس بطن راست (نه گره SA)", "ریتم منظم بطنی و برون‌ده پایدار"],
    clinical: "درمان قطعی بلوک‌های AV پرخطر (موبیتز ۲ و بلوک کامل درجه ۳) برای پیشگیری از ایست قلبی و سنکوپ.",
  });
})();

const s_paced_vvi = mk(
  pacedBeat(0, "با نصب پیس‌میکر، تحریک قلب از نوک الکترود پیس‌میکر در آپکس بطن راست آغاز می‌شود (نه گره سینوسی)"),
  {
    id: "paced_vvi",
    fa: "ریتم پیس‌میکر (ضربان‌ساز VVI)",
    en: "Ventricular Demand Pacemaker (VVI)",
    group: "normal",
    treatmentOnly: true,
    silentSA: true,
    rate: "تحریک منظم با پیس‌میکر (۷۲ در دقیقه)",
    loop: 0.8333,
    slow: 4,
    lead: "II",
    summary: "گره سینوسی ناکارآمد یا خاموش است؛ پیس‌میکر با ارسال ایمپالس از طریق سیم کاتتر به الکترود بطن راست، ضربان قلب و گردش خون را با ریت پایدار برقرار می‌کند.",
    steps: [
      "گره سینوسی متوقف یا بسیار کند است؛ کنترل ریت به‌طور کامل به پیس‌میکر سپرده می‌شود.",
      "ایمپالس از سیم پیس‌میکر به نوک الکترود در بطن راست می‌رسد و بلافاصله بطن راست و سپس چپ را دپلاریزه می‌کند.",
      "روی نوار قلب اسپایک پیس‌میکر و به‌دنبال آن کمپلکس QRS پهن دیده می‌شود.",
    ],
    features: ["اسپایک پیس‌میکر پیش از QRS", "شروع تحریک از الکترود پیس‌میکر در بطن راست", "ضربان منظم ۷۲ در دقیقه و پرفیوژن پایدار"],
    clinical: "درمان استاندارد ایست سینوسی، سندرم سینوس بیمار علامت‌دار و ریتم‌های فرار بسیار کند.",
  }
);

export const SCENARIOS: Scenario[] = [
  s_nsr, s_brady, s_tachy, s_sinus_pause, s_sinus_arrest,
  s_afib, s_flutter, s_atach, s_pac, s_pac_run, s_avnrt, s_wap, s_mat, s_wpw, s_junc,
  s_pvc, s_extrasystole_run, s_parasystole, s_vt, s_torsades, s_vf, s_ivr, s_pea,
  s_av1, s_mob1, s_mob2, s_av3,
  s_rbbb, s_lbbb, s_lafb,
  s_paced_av, s_paced_vvi,
];
