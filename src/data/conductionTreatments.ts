export type HemodynamicStability = "stable" | "unstable";

export type TreatmentCategory = "rate" | "rhythm" | "medication" | "shock" | "device" | "supportive";

export interface TreatmentOption {
  id: string;
  label: string;
  category: TreatmentCategory;
  /** برچسب کوتاه راهبرد (مثلاً کنترل ضربان، کنترل ریتم، شوک الکتریکی) */
  strategyLabel: string;
  /** توضیح کوتاه بالینی روی کارت درمان */
  summary: string;
  /** در وضعیت ناپایدار همودینامیک، این درمان خط اول/اورژانسی محسوب می‌شود */
  priorityWhenUnstable?: boolean;
  /** در وضعیت پایدار همودینامیک، این درمان خط اول است */
  priorityWhenStable?: boolean;
  /** آیا شوک الکتریکی (کاردیوورژن / دفیبریلاسیون) انجام می‌شود؟ */
  isShock?: boolean;
  /** اثر درمان روی ریتم و ضربان */
  effect: {
    targetScenarioId: string;
    targetBpm: number;
    outcomeTitle: string;
    outcomeDesc: string;
  };
}

export interface ScenarioTreatmentPlan {
  /** آیا تغییر وضعیت پایدار / ناپایدار همودینامیک در این ریتم معنای بالینی دارد؟ */
  supportsStabilityToggle: boolean;
  /** آیا این ریتم دارای دو سیاست مجزای ریت‌کنترل و ریتم‌کنترل است؟ (AFib و فلاتر) */
  hasRateVsRhythmStrategy?: boolean;
  /** هشدار مهم دربارهٔ منع مصرف یا نکات شوک/دارو */
  cautionNote?: string;
  options: TreatmentOption[];
}

export interface CirculationSummary {
  status: "normal" | "mild" | "low" | "critical" | "arrest";
  cardiacOutputPct: number;
  coLabel: string;
  brainPerfPct: number;
  brainLabel: string;
  kidneyPerfPct: number;
  kidneyLabel: string;
  pulseLabel: string;
  atrialStasis: boolean;
  flowBase: number;
  pulseStrength: number;
  explanation: string;
}

export function getCirculationSummary(scenarioId: string, bpm: number): CirculationSummary {
  if (scenarioId === "vfib" || scenarioId === "torsades") {
    return {
      status: "arrest",
      cardiacOutputPct: 0,
      coLabel: "۰٪ (توقف کامل پمپاژ)",
      brainPerfPct: 0,
      brainLabel: "بحرانی (۰٪ — قطع جریان مغز)",
      kidneyPerfPct: 0,
      kidneyLabel: "بحرانی (۰٪ — ایسکمی حاد کلیه)",
      pulseLabel: "بدون نبض (فقط لرزش بطنی)",
      atrialStasis: false,
      flowBase: 0,
      pulseStrength: 0,
      explanation:
        scenarioId === "vfib"
          ? "در فیبریلاسیون بطنی، بطن‌ها به‌جای انقباض فقط می‌لرزند؛ برون‌ده قلبی صفر است و اکسیژن‌رسانی به مغز و کلیه‌ها فوراً متوقف می‌شود."
          : "در تورساد دو پوآنت، به‌علت سرعت بسیار بالا و چرخش مداوم محور الکتریکی، بطن‌ها پمپاژ مؤثر ندارند و جریان خون مغزی و کلیوی متوقف می‌شود.",
    };
  }

  if (scenarioId === "pea") {
    return {
      status: "arrest",
      cardiacOutputPct: 0,
      coLabel: "۰٪ (گسست الکتریکی-مکانیکی)",
      brainPerfPct: 0,
      brainLabel: "بحرانی (۰٪ — بدون اکسیژن‌رسانی)",
      kidneyPerfPct: 0,
      kidneyLabel: "بحرانی (۰٪ — توقف پرفیوژن)",
      pulseLabel: "بدون نبض (با وجود موج در نوار قلب)",
      atrialStasis: false,
      flowBase: 0,
      pulseStrength: 0,
      explanation:
        "با وجود دیده شدن موج الکتریکی روی نوار قلب، عضلهٔ قلب منقبض نمی‌شود؛ بنابراین هیچ خونی وارد آئورت، مغز و کلیه‌ها نمی‌شود.",
    };
  }

  if (scenarioId === "vtach") {
    const co = bpm >= 175 ? 28 : 38;
    return {
      status: "critical",
      cardiacOutputPct: co,
      coLabel: `${co}٪ (افت شدید برون‌ده)`,
      brainPerfPct: co + 4,
      brainLabel: "کاهش شدید (سرگیجه / سنکوپ)",
      kidneyPerfPct: Math.max(18, co - 6),
      kidneyLabel: "کاهش شدید (خطر آسیب حاد کلیه)",
      pulseLabel: "ضعیف، تند و سطحی",
      atrialStasis: false,
      flowBase: 0.22,
      pulseStrength: 0.28,
      explanation:
        "انقباض بسیار سریع و ناهماهنگ بطن‌ها اجازهٔ پر شدن کافی را نمی‌دهد؛ فشار خون افت می‌کند و جریان خون مغز و کلیه‌ها به‌شدت کاهش می‌یابد.",
    };
  }

  if (scenarioId === "ivr" || scenarioId === "av3") {
    const co = Math.min(72, Math.max(36, Math.round((bpm / 68) * 86)));
    return {
      status: "low",
      cardiacOutputPct: co,
      coLabel: `${co}٪ (افت برون‌ده به‌علت کندی شدید)`,
      brainPerfPct: Math.min(78, co + 6),
      brainLabel: "کاهش‌یافته (منگی / استوکس-آدامز)",
      kidneyPerfPct: Math.max(30, co - 4),
      kidneyLabel: "کاهش‌یافته (افت جریان کلیوی)",
      pulseLabel: "بسیار کند با مکث طولانی",
      atrialStasis: false,
      flowBase: 0.32,
      pulseStrength: 0.88,
      explanation:
        scenarioId === "av3"
          ? "قطع کامل ارتباط دهلیز و بطن و ریت کند فرار بطنی باعث فواصل طولانی بدون پمپاژ و افت خون‌رسانی مغز و کلیه‌ها می‌شود."
          : "کانون فرار بطنی بسیار کند است و هماهنگی دهلیزی وجود ندارد؛ در نتیجه جریان خون کل بدن و اندام‌های حیاتی کاهش می‌یابد.",
    };
  }

  if (scenarioId === "afib") {
    const isRapid = bpm > 105;
    const isSlow = bpm < 55;
    const co = isRapid ? Math.max(58, Math.round(92 - (bpm - 90) * 0.35)) : isSlow ? 70 : 86;
    return {
      status: isRapid ? "low" : "mild",
      cardiacOutputPct: co,
      coLabel: isRapid ? `${co}٪ (کاهش‌یافته با RVR)` : `${co}٪ (نزدیک به نرمال پس از کنترل ریت)`,
      brainPerfPct: isRapid ? co + 2 : 90,
      brainLabel: isRapid ? "کاهش نسبی + ریسک آمبولی از دهلیز" : "مطلوب (با نیاز به پیشگیری از لخته)",
      kidneyPerfPct: isRapid ? co - 4 : 84,
      kidneyLabel: isRapid ? "کاهش جریان به‌علت ضربان نامنظم تند" : "مطلوب (بهبود پرشدگی دیاستولیک)",
      pulseLabel: "کاملاً نامنظم (حذف انقباض دهلیزی)",
      atrialStasis: true,
      flowBase: isRapid ? 0.56 : 0.78,
      pulseStrength: isRapid ? 0.65 : 0.86,
      explanation: isRapid
        ? "در AFib به‌دلیل لرزش دهلیز، ۲۰٪ کمک دهلیزی حذف می‌شود، خون در دهلیز چپ مستعد لخته شدن است و سرعت بالای بطن‌ها پرشدگی و خون‌رسانی مغز و کلیه را کم می‌کند."
        : "با کنترل ریت بطنی، فرصت پر شدن بطن بهتر شده و خون‌رسانی مغز و کلیه نزدیک به نرمال می‌ماند؛ اما به‌علت لرزش دهلیز، خطر ایستایی خون و لخته همچنان برقرار است.",
    };
  }

  if (scenarioId === "aflutter") {
    const isRapid = bpm > 110;
    const co = isRapid ? Math.max(66, Math.round(95 - (bpm - 95) * 0.32)) : 88;
    return {
      status: isRapid ? "mild" : "normal",
      cardiacOutputPct: co,
      coLabel: isRapid ? `${co}٪ (کاهش زمان پرشدگی دیاستولیک)` : `${co}٪ (پایدار و کنترل‌شده)`,
      brainPerfPct: isRapid ? co + 4 : 92,
      brainLabel: isRapid ? "کاهش خفیف در ضربان سریع" : "طبیعی",
      kidneyPerfPct: isRapid ? co - 2 : 88,
      kidneyLabel: isRapid ? "کاهش خفیف پرفیوژن" : "طبیعی",
      pulseLabel: isRapid ? "منظم و سریع (فقدان انقباض دهلیزی)" : "منظم و متعادل",
      atrialStasis: true,
      flowBase: isRapid ? 0.64 : 0.84,
      pulseStrength: isRapid ? 0.72 : 0.9,
      explanation: isRapid
        ? "در فلاتر ۲:۱ (۱۵۰ ضربه/دقیقه)، زمان پر شدن بطن کوتاه می‌شود و نبود پمپاژ مؤثر دهلیزی فشار نبض و پرفیوژن اندام‌ها را اندکی کاهش می‌دهد."
        : "با افزایش نسبت بلوک گره AV و کاهش ضربان بطنی، پرشدگی بطن‌ها و خون‌رسانی مغز و کلیه به‌خوبی حفظ می‌شود.",
    };
  }

  if (scenarioId === "wap") {
    return {
      status: "normal",
      cardiacOutputPct: 95,
      coLabel: "۹۵٪ (ضربان زیر ۱۰۰ با هم‌زمانی دهلیز و بطن)",
      brainPerfPct: 96,
      brainLabel: "طبیعی",
      kidneyPerfPct: 94,
      kidneyLabel: "طبیعی",
      pulseLabel: "نامنظم خفیف ولی با حجم ضربه‌ای مطلوب",
      atrialStasis: false,
      flowBase: 0.94,
      pulseStrength: 0.94,
      explanation:
        "در ضربان‌ساز سرگردان دهلیزی (WAP)، اگرچه کانون ضربان‌ساز بین نقاط مختلف دهلیز جابه‌جا می‌شود، اما پیش از هر بطن یک انقباض مؤثر دهلیزی رخ می‌دهد و ریت زیر ۱۰۰ باقی می‌ماند؛ بنابراین پرفیوژن مغز و کلیه‌ها کاملاً مطلوب است.",
    };
  }

  if (scenarioId === "mat") {
    const isVeryFast = bpm >= 150;
    const co = isVeryFast ? Math.max(58, Math.round(92 - (bpm - 130) * 0.45)) : 86;
    return {
      status: isVeryFast ? "low" : "mild",
      cardiacOutputPct: co,
      coLabel: isVeryFast ? `${co}٪ (کاهش پرشدگی در ریت تند و نامنظم)` : `${co}٪ (تاکیکاردی نامنظم با انقباض دهلیزی برقرار)`,
      brainPerfPct: isVeryFast ? co + 2 : 90,
      brainLabel: isVeryFast ? "کاهش نسبی (سبکی سر و تنگی نفس)" : "نزدیک به طبیعی",
      kidneyPerfPct: isVeryFast ? co - 4 : 85,
      kidneyLabel: isVeryFast ? "کاهش جریان در ضربان بسیار سریع" : "کاهش خفیف به‌علت نامنظمی R-R",
      pulseLabel: "کاملاً نامنظم و سریع (شبیه AFib در سرعت بالا)",
      atrialStasis: false,
      flowBase: isVeryFast ? 0.58 : 0.8,
      pulseStrength: isVeryFast ? 0.68 : 0.86,
      explanation: isVeryFast
        ? "در MAT سریع (>۱۵۰/min)، فواصل R-R نامنظم و بسیار کوتاه اجازهٔ پر شدن کامل بطن را نمی‌دهند و از نظر همودینامیک و نبض نامنظم بسیار شبیه AFib تند عمل می‌کند."
        : "در MAT با ریت ۱۰۱ تا ۱۴۵، انقباض دهلیزی همچنان پیش از بطن انجام می‌شود (برخلاف AFib)، اما تند و نامنظم بودن ضربان‌ها اندکی برون‌ده را پایین می‌آورد.",
    };
  }

  if (scenarioId === "avnrt" || scenarioId === "atach" || scenarioId === "sinus_tachy") {
    const isVeryFast = bpm >= 150;
    const co = isVeryFast ? Math.max(62, Math.round(96 - (bpm - 125) * 0.55)) : 94;
    return {
      status: isVeryFast ? "low" : "normal",
      cardiacOutputPct: co,
      coLabel: isVeryFast ? `${co}٪ (کاهش حجم ضربه‌ای در سرعت بالا)` : `${co}٪ (سریع ولی پرفیوژن برقرار)`,
      brainPerfPct: isVeryFast ? co + 5 : 96,
      brainLabel: isVeryFast ? "کاهش‌یافته (سبکی سر و تپش)" : "طبیعی",
      kidneyPerfPct: isVeryFast ? co - 3 : 93,
      kidneyLabel: isVeryFast ? "کاهش نسبی به‌علت کوتاه شدن دیاستول" : "طبیعی",
      pulseLabel: isVeryFast ? "سریع و نسبتاً ضعیف" : "سریع و منظم",
      atrialStasis: false,
      flowBase: isVeryFast ? 0.58 : 0.9,
      pulseStrength: isVeryFast ? 0.65 : 0.92,
      explanation: isVeryFast
        ? "در تاکی‌کاردی بالای ۱۵۰ ضربه در دقیقه (به‌ویژه AVNRT که دهلیز و بطن هم‌زمان منقبض می‌شوند)، زمان پر شدن بطن کم شده و برون‌ده و خون‌رسانی مغز و کلیه افت می‌کند."
        : "با افزایش ضربان، سرعت عبور خون در عروق افزایش می‌یابد و تا زمانی که سرعت بیش از حد بالا نرود، خون‌رسانی مغز و کلیه‌ها کافی می‌ماند.",
    };
  }

  if (scenarioId === "sinus_brady" || scenarioId === "junctional" || scenarioId === "mobitz1" || scenarioId === "mobitz2") {
    const co = bpm < 45 ? 64 : bpm < 60 ? 78 : 94;
    const hasDrops = scenarioId === "mobitz1" || scenarioId === "mobitz2";
    return {
      status: co < 70 ? "low" : "mild",
      cardiacOutputPct: co,
      coLabel: `${co}٪ (${hasDrops ? "مکث‌های افت ضربان" : "کندی ضربان"})`,
      brainPerfPct: Math.min(95, co + 5),
      brainLabel: co < 70 ? "کاهش‌یافته (سرگیجه/ضعف)" : "مرزی تا طبیعی (احتمال سرگیجه در فعالیت)",
      kidneyPerfPct: Math.max(55, co - 3),
      kidneyLabel: co < 70 ? "کاهش‌یافته" : "کاهش خفیف جریان در فواصل مکث",
      pulseLabel: hasDrops ? "حذف دوره‌ای موج نبض هنگام بلوک" : "کند اما پرقدرت",
      atrialStasis: false,
      flowBase: co < 70 ? 0.52 : 0.72,
      pulseStrength: 0.94,
      explanation: hasDrops
        ? "در ضربان‌های بلوکه‌شده، بطن منقبض نمی‌شود و موج نبض در آئورت، مغز و کلیه‌ها یک سیکل قطع می‌گردد تا ضربان بعدی برسد."
        : "فواصل طولانی بین ضربان‌ها سرعت کلی جریان خون در عروق و خون‌رسانی مغز و کلیه را کمتر از حالت نرمال نگه می‌دارد.",
    };
  }

  if (scenarioId === "sinus_arrest") {
    return {
      status: "low",
      cardiacOutputPct: 58,
      coLabel: "۵۸٪ (افت واضح به‌علت مکث طولانی >۳ ثانیه)",
      brainPerfPct: 52,
      brainLabel: "کاهش‌یافته (احتمال سرگیجه، سیاهی چشم یا سنکوپ)",
      kidneyPerfPct: 54,
      kidneyLabel: "کاهش جریان حین توقف گره SA",
      pulseLabel: "مکث طولانی بدون نبض تا ضربان فرار اتصالی",
      atrialStasis: false,
      flowBase: 0.42,
      pulseStrength: 0.9,
      explanation:
        "در ایست سینوسی، گره SA برای چند ثانیه متوقف می‌شود؛ طی این مکث طولانی، جریان خون آئورت، مغز و کلیه‌ها افت شدید پیدا می‌کند تا زمانی که کانون اتصالی ضربان فرار بزند.",
    };
  }

  if (scenarioId === "sinus_pause") {
    return {
      status: "mild",
      cardiacOutputPct: 82,
      coLabel: "۸۲٪ (افت گذرا حین وقفهٔ سینوسی)",
      brainPerfPct: 84,
      brainLabel: "افت خفیف و گذرا هنگام مکث",
      kidneyPerfPct: 82,
      kidneyLabel: "نزدیک به طبیعی (مکث کوتاه)",
      pulseLabel: "منظم با یک مکث کوتاه بدون نبض",
      atrialStasis: false,
      flowBase: 0.78,
      pulseStrength: 0.95,
      explanation:
        "در وقفه سینوسی یک سیکل از دست می‌رود و جریان خون برای ~۱٫۸ ثانیه کند می‌شود، سپس بلافاصله با ازسرگیری گره SA به سطح طبیعی بازمی‌گردد.",
    };
  }

  if (scenarioId === "extrasystole_run") {
    return {
      status: "low",
      cardiacOutputPct: 48,
      coLabel: "۴۸٪ (افت ناگهانی حین ران ۶ضربانی بطنی)",
      brainPerfPct: 44,
      brainLabel: "کاهش گذرا حین حمله (احتمال سرگیجه و سبکی سر)",
      kidneyPerfPct: 46,
      kidneyLabel: "کاهش جریان حین ران ۶ضربانی + مکث جبرانی",
      pulseLabel: "موج نبض ضعیف و تند حین ۶ ضربان + مکث جبرانی",
      atrialStasis: false,
      flowBase: 0.42,
      pulseStrength: 0.62,
      explanation:
        "در ران اکستراسیستول بطنی (NSVT)، شش ضربان متوالی و بسیار سریع (~۱۶۷ در دقیقه) اجازهٔ پرشدگی دیاستولیک کامل را به بطن نمی‌دهند؛ در نتیجه حجم ضربه‌ای، فشار شریانی و خون‌رسانی مغز و کلیه حین حمله به‌شدت افت می‌کند.",
    };
  }

  if (scenarioId === "pac_run") {
    return {
      status: "mild",
      cardiacOutputPct: 74,
      coLabel: "۷۴٪ (افت گذرا حین ران ۶ضربانی دهلیزی)",
      brainPerfPct: 78,
      brainLabel: "افت خفیف و گذرا در حملهٔ تند دهلیزی",
      kidneyPerfPct: 76,
      kidneyLabel: "کاهش خفیف جریان حین ران ۶ضربانی",
      pulseLabel: "۶ ضربان تند پیاپی + مکث کوتاه غیرجبرانی",
      atrialStasis: false,
      flowBase: 0.7,
      pulseStrength: 0.78,
      explanation:
        "در ران اکستراسیستول دهلیزی (PAC Run)، شش ضربان متوالی و تند (~۱۵۸/min) زمان پرشدگی بطنی را کوتاه کرده و باعث افت گذرای برون‌ده قلبی و تپش قلب ناگهانی می‌شوند.",
    };
  }

  if (scenarioId === "pvc" || scenarioId === "parasystole" || scenarioId === "pac") {
    const isPac = scenarioId === "pac";
    const isPara = scenarioId === "parasystole";
    return {
      status: "mild",
      cardiacOutputPct: isPac ? 94 : isPara ? 78 : 90,
      coLabel: isPac ? "۹۴٪ (افت بسیار خفیف در PAC)" : isPara ? "۷۸٪ (افت گذرا در ران و زوج‌ضربان پاراسیستول)" : "۹۰٪ (افت موقت در ضربان زودرس)",
      brainPerfPct: isPac ? 96 : isPara ? 80 : 92,
      brainLabel: isPara ? "افت گذرا حین ران پاراسیستولی" : "طبیعی (افت گذرای نبض در ضربان زودرس)",
      kidneyPerfPct: isPac ? 95 : isPara ? 78 : 90,
      kidneyLabel: isPara ? "کاهش خفیف حین زوج‌ضربان و ران" : "طبیعی",
      pulseLabel: isPac
        ? "ضربان زودرس + مکث ناقص غیرجبرانی"
        : isPara
        ? "نبض نامنظم با ران، ضربان ادغامی و مکث‌های متغیر"
        : "موج ضعیف‌تر در ضربان اکتوپیک + مکث جبرانی",
      atrialStasis: false,
      flowBase: isPac ? 0.88 : isPara ? 0.74 : 0.84,
      pulseStrength: isPara ? 0.82 : 0.92,
      explanation: isPac
        ? "در انقباض زودرس دهلیزی (PAC) بطن تقریباً با مسیر طبیعی منقبض می‌شود و تنها در ضربان زودرس پرشدگی اندکی کمتر بوده و مکث غیرجبرانی کوتاه دیده می‌شود."
        : isPara
        ? "در پاراسیستول بطنی همراه با ران و زوج‌ضربان، شلیک‌های کانون مستقل باعث کاهش گذرای پرشدگی بطن و افت خون‌رسانی مغز و کلیه‌ها حین حملات می‌شوند."
        : "در ضربان زودرس بطنی (PVC) چون بطن هنوز کامل پر نشده، موج نبض کوچک‌تر است و پس از آن یک مکث جبرانی دیده می‌شود؛ ضربان بعدی با پرشدگی بیشتر جبران می‌کند.",
    };
  }

  if (scenarioId === "paced_av" || scenarioId === "paced_vvi") {
    const co = Math.min(96, Math.max(82, Math.round((bpm / 72) * 94)));
    return {
      status: "normal",
      cardiacOutputPct: co,
      coLabel: `${co}٪ (بازسازی پایدار با پیس‌میکر)`,
      brainPerfPct: Math.min(98, co + 2),
      brainLabel: "طبیعی (پرفیوژن مغزی برقرار شد)",
      kidneyPerfPct: co,
      kidneyLabel: "طبیعی (پرفیوژن کلیوی پایدار)",
      pulseLabel: "منظم و مطمئن هم‌گام با تحریک پیس‌میکر",
      atrialStasis: false,
      flowBase: 0.9,
      pulseStrength: 0.96,
      explanation:
        "ایمپالس الکتریکی مستقیماً از سیم و الکترود پیس‌میکر در بطن راست آغاز می‌شود؛ گرچه ترتیب تحریک بطنی مصنوعی است، ریت منظم ۷۲ در دقیقه برقرار شده و خون‌رسانی مغز و کلیه‌ها کاملاً پایدار می‌شود.",
    };
  }

  // NSR، بلوک شاخه‌ای پایدار، بلوک درجه ۱ و WPW پایه
  const baseCo = bpm < 55 ? 78 : bpm > 120 ? 86 : 100;
  return {
    status: baseCo >= 92 ? "normal" : "mild",
    cardiacOutputPct: baseCo,
    coLabel: baseCo >= 95 ? "۱۰۰٪ (نرمال و مؤثر)" : `${baseCo}٪`,
    brainPerfPct: baseCo >= 95 ? 100 : baseCo + 2,
    brainLabel: baseCo >= 95 ? "طبیعی (۱۰۰٪)" : "مطلوب",
    kidneyPerfPct: baseCo >= 95 ? 100 : baseCo,
    kidneyLabel: baseCo >= 95 ? "طبیعی (۱۰۰٪)" : "مطلوب",
    pulseLabel: "منظم، پرقدرت و هم‌گام با بطن",
    atrialStasis: false,
    flowBase: baseCo >= 95 ? 0.95 : 0.8,
    pulseStrength: 1.0,
    explanation:
      "انقباض هماهنگ دهلیز و سپس بطن‌ها خون اکسیژن‌دار را با فشار مناسب از آئورت به مغز، کلیه‌ها و اندام‌ها می‌رساند و خون سیاهرگی به‌طور کامل به قلب راست و ریه‌ها بازمی‌گردد.",
  };
}

export const TREATMENT_PLANS: Record<string, ScenarioTreatmentPlan> = {
  nsr: {
    supportsStabilityToggle: false,
    options: [
      {
        id: "nsr_observe",
        label: "پایش و حفظ وضعیت نرمال",
        category: "supportive",
        strategyLabel: "طبیعی",
        summary: "ریتم و گردش خون کاملاً طبیعی است؛ نیازی به دارو یا شوک الکتریکی نیست.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "ریتم طبیعی برقرار است",
          outcomeDesc: "گره SA، گره AV و سیستم هیس–پورکنژ با هماهنگی کامل کار می‌کنند و پرفیوژن مغز و کلیه‌ها ۱۰۰٪ است.",
        },
      },
    ],
  },

  sinus_brady: {
    supportsStabilityToggle: true,
    cautionNote: "در برادی‌کاردی بدون علامت (مثل ورزشکاران) درمان لازم نیست؛ در ناپایداری همودینامیک، آتروپین و سپس ضربان‌ساز موقت خط اول است (شوک اندیکاسیون ندارد).",
    options: [
      {
        id: "sb_atropine",
        label: "آتروپین وریدی (۰٫۵ تا ۱ mg)",
        category: "medication",
        strategyLabel: "دارودرمانی",
        priorityWhenUnstable: true,
        summary: "مهار عصب واگ روی گره SA و افزایش ضربان به محدودهٔ طبیعی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 76,
          outcomeTitle: "افزایش ریت سینوسی با آتروپین",
          outcomeDesc: "آتروپین تون پاراسمپاتیک را مهار کرد؛ گره SA با سرعت ۷۶ ضربه در دقیقه شلیک می‌کند و خون‌رسانی مغز و کلیه طبیعی شد.",
        },
      },
      {
        id: "sb_pacing",
        label: "ضربان‌ساز موقت (Pacemaker)",
        category: "device",
        strategyLabel: "حمایت اورژانسی (پیس‌میکر)",
        priorityWhenUnstable: true,
        summary: "در صورت عدم پاسخ به آتروپین در بیمار ناپایدار؛ تحریک قلب از الکترود پیس‌میکر شروع می‌شود.",
        effect: {
          targetScenarioId: "paced_vvi",
          targetBpm: 72,
          outcomeTitle: "برقراری ریت پایدار با پیس‌میکر",
          outcomeDesc: "ایمپالس الکتریکی از مولد و سیم پیس‌میکر به بطن راست منتقل می‌شود (نه از گره SA) و برون‌ده قلبی بازیابی شد.",
        },
      },
      {
        id: "sb_cause",
        label: "اصلاح علت زمینه‌ای (دارو / هیپوترمی)",
        category: "supportive",
        strategyLabel: "درمان علت",
        priorityWhenStable: true,
        summary: "تنظیم بتابلاکرها، اصلاح الکترولیت یا تیروئید در بیمار پایدار.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 68,
          outcomeTitle: "بازگشت گره SA به ریت پایهٔ نرمال",
          outcomeDesc: "با رفع عامل سرکوب‌کنندهٔ گره سینوسی، ضربان به محدودهٔ طبیعی بازگشت.",
        },
      },
    ],
  },

  sinus_tachy: {
    supportsStabilityToggle: false,
    cautionNote: "در تاکی‌کاردی سینوسی شوک الکتریکی ممنوع است؛ باید علت زمینه‌ای (تب، کم‌آبی، درد، اضطراب، هیپوکسی) درمان شود.",
    options: [
      {
        id: "st_cause",
        label: "درمان علت (مایع‌درمانی، کنترل تب و درد)",
        category: "supportive",
        strategyLabel: "درمان علت",
        priorityWhenStable: true,
        summary: "کاهش تحریک سمپاتیک روی گره SA با رفع تب، هیپوولمی یا درد.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 78,
          outcomeTitle: "کاهش تدریجی ضربان به ریت سینوسی نرمال",
          outcomeDesc: "با رفع محرک سمپاتیک، شلیک گره SA آرام شد و زمان پرشدگی بطن‌ها به حالت ایده‌آل برگشت.",
        },
      },
      {
        id: "st_bb",
        label: "بتابلاکر (در نوع نامتناسب و علامت‌دار)",
        category: "medication",
        strategyLabel: "دارودرمانی",
        summary: "کند کردن شلیک گره SA پس از رد علل جبرانی مثل خونریزی یا شوک.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 80,
          outcomeTitle: "کنترل سرعت گره SA با بتابلاکر",
          outcomeDesc: "ضربان قلب به ۸۰ ضربه در دقیقه کاهش یافت و فشار کار قلب کم شد.",
        },
      },
    ],
  },

  sinus_pause: {
    supportsStabilityToggle: true,
    cautionNote: "در وقفهٔ سینوسی گذرا و بی‌علامت معمولاً قطع/تنظیم داروهای مهارکنندهٔ گره SA کافی است؛ در صورت سرگیجه، سنکوپ یا مکث‌های مکرر (سندرم سینوس بیمار)، پیس‌میکر اندیکاسیون دارد.",
    options: [
      {
        id: "sp_cause",
        label: "قطع یا تعدیل داروی مسبب (بتابلاکر / دیگوکسین)",
        category: "supportive",
        strategyLabel: "اصلاح علت در پایداری",
        priorityWhenStable: true,
        summary: "رفع مهار واگ یا دارویی روی گره SA تا وقفه‌های سینوسی برطرف شوند.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "رفع وقفهٔ سینوسی و بازگشت به NSR",
          outcomeDesc: "گره SA بدون مکث به‌طور منظم شلیک می‌کند و جریان خون پایدار است.",
        },
      },
      {
        id: "sp_pace",
        label: "تعبیهٔ ضربان‌ساز (Pacemaker) در موارد علامت‌دار",
        category: "device",
        strategyLabel: "درمان با پیس‌میکر",
        priorityWhenUnstable: true,
        summary: "در سندرم سینوس بیمار و وقفه‌های تکرارشونده؛ ایمپالس پیس‌میکر از مکث خطرناک جلوگیری می‌کند.",
        effect: {
          targetScenarioId: "paced_vvi",
          targetBpm: 72,
          outcomeTitle: "محافظت کامل ریت با پیس‌میکر",
          outcomeDesc: "تحریک منظم از الکترود پیس‌میکر در بطن راست آغاز می‌شود و دیگر هیچ وقفه‌ای در پمپاژ رخ نمی‌دهد.",
        },
      },
    ],
  },

  sinus_arrest: {
    supportsStabilityToggle: true,
    cautionNote: "ایست سینوسی بالای ۳ ثانیه خطر سنکوپ و آسیستول دارد! شوک الکتریکی اندیکاسیون ندارد؛ آتروپین (یا اپی‌نفرین موقت) و سپس پیس‌میکر درمان قطعی است.",
    options: [
      {
        id: "sa_atropine",
        label: "آتروپین وریدی (۰٫۵ تا ۱ mg) + رفع علت",
        category: "medication",
        strategyLabel: "داروی خط اول اورژانسی",
        priorityWhenUnstable: true,
        summary: "کاهش تون واگ و تحریک موقت گره SA تا آماده‌سازی ضربان‌ساز.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 72,
          outcomeTitle: "بازگشت فعالیت گره SA با آتروپین",
          outcomeDesc: "شلیک گره SA از سر گرفته شد و خون‌رسانی مغز و کلیه‌ها به حالت نرمال برگشت.",
        },
      },
      {
        id: "sa_pace",
        label: "تعبیهٔ ضربان‌ساز موقت / دائم (Pacemaker)",
        category: "device",
        strategyLabel: "درمان قطعی با پیس‌میکر",
        priorityWhenUnstable: true,
        priorityWhenStable: true,
        summary: "جایگزینی مستقیم گره SA خاموش با ایمپالس مطمئن از الکترود پیس‌میکر در بطن راست.",
        effect: {
          targetScenarioId: "paced_vvi",
          targetBpm: 72,
          outcomeTitle: "پمپاژ منظم با ایمپالس پیس‌میکر",
          outcomeDesc: "تحریک الکتریکی قلب مستقیماً از سیم و الکترود پیس‌میکر در بطن راست شروع می‌شود (نه گره سینوسی) و پرفیوژن مغز و کلیه‌ها ۱۰۰٪ حفظ می‌گردد.",
        },
      },
    ],
  },

  afib: {
    supportsStabilityToggle: true,
    hasRateVsRhythmStrategy: true,
    cautionNote: "در AFib دو راهبرد اصلی «کنترل ضربان (Rate Control)» و «کنترل ریتم (Rhythm Control)» وجود دارد. در ناپایداری همودینامیک، کاردیوورژن الکتریکی هماهنگ فوری انجام می‌شود و ارزیابی ضدانعقاد ضروری است.",
    options: [
      {
        id: "af_rate_bb",
        label: "بتابلاکر / دیلتیازم (افزایش فیلتر گره AV)",
        category: "rate",
        strategyLabel: "کنترل ضربان (Rate Control)",
        priorityWhenStable: true,
        summary: "دهلیز در AFib می‌ماند اما گره AV موجک‌های کمتری عبور می‌دهد تا ریت بطن زیر ۱۰۰ بماند.",
        effect: {
          targetScenarioId: "afib",
          targetBpm: 78,
          outcomeTitle: "کنترل ضربان بطنی موفق (Rate Control)",
          outcomeDesc: "لرزش دهلیز ادامه دارد، اما گره AV سرعت بطن را به ۷۸ در دقیقه محدود کرد؛ پرشدگی بطن و خون‌رسانی مغز و کلیه بهبود یافت.",
        },
      },
      {
        id: "af_rhythm_drug",
        label: "ضدآریتمی (آمیودارون / فلکاینید)",
        category: "rhythm",
        strategyLabel: "کنترل ریتم دارویی (Rhythm Control)",
        priorityWhenStable: true,
        summary: "تبدیل دارویی موجک‌های آشفتهٔ دهلیزی به ریتم منظم سینوسی (پس از بررسی ضدانعقاد).",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت به ریتم سینوسی نرمال (Rhythm Control)",
          outcomeDesc: "موجک‌های فیبریلاسیون مهار شدند، گره SA کنترل را پس گرفت، انقباض دهلیزی برگشت و خطر ایستایی خون برطرف شد.",
        },
      },
      {
        id: "af_shock",
        label: "کاردیوورژن الکتریکی هماهنگ (شوک ۱۲۰–۲۰۰ J)",
        category: "shock",
        strategyLabel: "کنترل ریتم با شوک الکتریکی",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "انتخاب اول در بیمار ناپایدار همودینامیک (یا الکتیو پس از ضدانعقاد) برای بازگردانی فوری به NSR.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "کاردیوورژن موفق و بازگشت به ریتم سینوسی",
          outcomeDesc: "تخلیهٔ شوک هماهنگ با R همهٔ کانون‌های آشفتهٔ دهلیزی را هم‌زمان دپلاریزه کرد و گره SA دوباره ضربان‌ساز شد.",
        },
      },
    ],
  },

  aflutter: {
    supportsStabilityToggle: true,
    hasRateVsRhythmStrategy: true,
    cautionNote: "فلاتر نیز همانند AFib سیاست‌های ریت‌کنترل و ریتم‌کنترل (و ضدانعقاد) دارد؛ در بیمار ناپایدار کاردیوورژن هماهنگ با انرژی پایین (۵۰–۱۰۰ ژول) بسیار مؤثر است.",
    options: [
      {
        id: "afl_rate",
        label: "بتابلاکر / دیلتیازم (تبدیل هدایت ۲:۱ به ۴:۱)",
        category: "rate",
        strategyLabel: "کنترل ضربان (Rate Control)",
        priorityWhenStable: true,
        summary: "مدار فلاتر در دهلیز می‌چرخد ولی گره AV تنها هر ۴ موج F را عبور می‌دهد (~۷۵ در دقیقه).",
        effect: {
          targetScenarioId: "aflutter",
          targetBpm: 75,
          outcomeTitle: "کاهش ریت بطنی فلاتر با بلوک ۴:۱",
          outcomeDesc: "مدار دهلیزی همچنان فعال است اما ضربان بطن از ۱۵۰ به ۷۵ کاهش یافت و پرشدگی دیاستولیک و خون‌رسانی اندام‌ها طبیعی شد.",
        },
      },
      {
        id: "afl_rhythm_ablation",
        label: "ایبوتیلاید / ابلیشن تنگه CTI",
        category: "rhythm",
        strategyLabel: "کنترل ریتم (دارو / ابلیشن)",
        priorityWhenStable: true,
        summary: "قطع مدار بازورودی دهلیز راست و بازگردانی دائمی به ریتم سینوسی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "قطع مدار فلاتر و بازگشت به NSR",
          outcomeDesc: "مدار بازورودی حلقهٔ تریکاسپید متوقف شد و هدایت سینوسی نرمال از گره SA برقرار گردید.",
        },
      },
      {
        id: "afl_shock",
        label: "کاردیوورژن الکتریکی هماهنگ (شوک ۵۰–۱۰۰ J)",
        category: "shock",
        strategyLabel: "کنترل ریتم با شوک الکتریکی",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "اولویت اول در بیمار ناپایدار؛ مدار فلاتر با انرژی کم به سرعت متوقف می‌شود.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "کاردیوورژن موفق فلاتر به ریتم سینوسی",
          outcomeDesc: "شوک هماهنگ مدار بازورودی را قطع کرد و پمپاژ دهلیزی و بطنی به حالت ۱۰۰٪ نرمال برگشت.",
        },
      },
    ],
  },

  atach: {
    supportsStabilityToggle: true,
    options: [
      {
        id: "at_drug",
        label: "بتابلاکر / دیلتیازم یا آمیودارون",
        category: "medication",
        strategyLabel: "دارودرمانی",
        priorityWhenStable: true,
        summary: "سرکوب کانون نابجای دهلیزی و بازگردانی ریتم به گره SA.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 76,
          outcomeTitle: "مهار کانون نابجا و بازگشت به NSR",
          outcomeDesc: "شلیک کانون اکتوپیک دهلیزی متوقف شد و گره SA با ریت طبیعی کنترل را به دست گرفت.",
        },
      },
      {
        id: "at_shock",
        label: "کاردیوورژن الکتریکی هماهنگ (شوک)",
        category: "shock",
        strategyLabel: "شوک در ناپایداری",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "در ناپایداری همودینامیک (افت فشار یا ایسکمی حاد) برای ختم فوری آریتمی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت فوری به ریتم سینوسی با شوک",
          outcomeDesc: "کاردیوورژن هماهنگ ریتم منظم سینوسی را بازگرداند.",
        },
      },
    ],
  },

  pac: {
    supportsStabilityToggle: false,
    cautionNote: "اکستراسیستول دهلیزی (PAC) اغلب خوش‌خیم است و نیاز به شوک ندارد؛ کاهش محرک‌ها (کافئین، استرس، بی‌خوابی) و در موارد علامت‌دار بتابلاکر تجویز می‌شود.",
    options: [
      {
        id: "pac_trigger",
        label: "کاهش محرک‌ها (کافئین/استرس) یا بتابلاکر",
        category: "supportive",
        strategyLabel: "درمان محافظه‌کارانه / دارو",
        priorityWhenStable: true,
        summary: "آرام کردن کانون نابجای دهلیزی و بازگشت ریتم کاملاً منظم از گره SA.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "حذف اکستراسیستول‌های دهلیزی",
          outcomeDesc: "تحریک‌پذیری کانون دهلیزی برطرف شد و ریتم سینوسی منظم بدون ضربان زودرس برقرار گردید.",
        },
      },
    ],
  },

  pac_run: {
    supportsStabilityToggle: true,
    cautionNote:
      "ران‌های مکرر اکستراسیستول دهلیزی (Atrial Salvo) ریسک تبدیل‌شدن به AFib یا SVT پایدار را بالا می‌برند؛ بررسی K+/Mg2+ و تیروئید ضروری است.",
    options: [
      {
        id: "pac_run_bb",
        label: "بتابلاکر / CCB + حذف محرک‌ها و اصلاح الکترولیت",
        category: "medication",
        strategyLabel: "کنترل کانون دهلیزی",
        priorityWhenStable: true,
        summary: "کاهش تحریک‌پذیری کانون نابجای دهلیزی و پیشگیری از تبدیل ران به SVT/AFib.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 74,
          outcomeTitle: "سرکوب ران دهلیزی و تثبیت NSR",
          outcomeDesc: "شلیک‌های پیاپی کانون دهلیزی مهار شد و ریتم منظم سینوسی بدون وقفه برقرار گردید.",
        },
      },
      {
        id: "pac_run_antiarrhythmic",
        label: "آمیودارون یا فلکاینید (در عود مکرر علامت‌دار)",
        category: "medication",
        strategyLabel: "داروی ضدآریتمی",
        priorityWhenStable: true,
        summary: "تثبیت پتانسیل غشای دهلیز در حملات مکرر مقاوم به بتابلاکر.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 72,
          outcomeTitle: "بازگشت کامل ریتم سینوسی",
          outcomeDesc: "کانون تحریک‌پذیر دهلیزی خاموش شد و هدایت طبیعی از گره SA بازگشت.",
        },
      },
      {
        id: "pac_run_shock",
        label: "کاردیوورژن هماهنگ (در صورت تبدیل به SVT ناپایدار)",
        category: "shock",
        strategyLabel: "شوک در ناپایداری",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "تنها در صورت پیشرفت ران به تاکی‌آریتمی فوق‌بطنی پایدار همراه با ناپایداری همودینامیک.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت فوری به NSR با شوک هماهنگ",
          outcomeDesc: "ریتم منظم سینوسی با پرفیوژن کامل بازگردانده شد.",
        },
      },
    ],
  },

  avnrt: {
    supportsStabilityToggle: true,
    options: [
      {
        id: "avnrt_vagal",
        label: "مانور واگ (والسالوای اصلاح‌شده)",
        category: "supportive",
        strategyLabel: "گام اول در بیمار پایدار",
        priorityWhenStable: true,
        summary: "افزایش تون واگ برای طولانی کردن دورهٔ تحریک‌ناپذیری گره AV و شکستن مدار بازورودی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "قطع مدار AVNRT با مانور واگ",
          outcomeDesc: "هدایت در مسیر آهستهٔ گره AV متوقف شد، مدار بازورودی شکست و ریتم سینوسی نرمال برقرار گردید.",
        },
      },
      {
        id: "avnrt_adenosine",
        label: "آدنوزین وریدی سریع (۶ تا ۱۲ mg)",
        category: "medication",
        strategyLabel: "دارودرمانی خط اول",
        priorityWhenStable: true,
        summary: "ایجاد بلوک لحظه‌ای در گره AV و قطع فوری چرخهٔ بازورودی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "تبدیل فوری به NSR با آدنوزین",
          outcomeDesc: "آدنوزین مدار بازورودی داخل گره AV را قطع کرد و هم‌زمانی دهلیز و بطن به حالت طبیعی برگشت.",
        },
      },
      {
        id: "avnrt_shock",
        label: "کاردیوورژن الکتریکی هماهنگ (شوک ۵۰–۱۰۰ J)",
        category: "shock",
        strategyLabel: "شوک در ناپایداری",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "در صورت افت فشار، درد قفسه سینه یا اختلال هوشیاری.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "ختم فوری SVT با کاردیوورژن هماهنگ",
          outcomeDesc: "مدار بازورودی متوقف شد و برون‌ده قلبی و خون‌رسانی مغز فوراً به ۱۰۰٪ بازگشت.",
        },
      },
    ],
  },

  wap: {
    supportsStabilityToggle: false,
    cautionNote:
      "ضربان‌ساز سرگردان دهلیزی (WAP) ریتمی خوش‌خیم است و به شوک الکتریکی یا داروی تهاجمی نیاز ندارد؛ تنها در صورت علامت یا زمینهٔ ریوی، اصلاح اکسیژن/الکترولیت انجام می‌شود و در صورت عبور ریت از ۱۰۰ وارد MAT می‌گردد.",
    options: [
      {
        id: "wap_cause",
        label: "اصلاح هایپوکسی، کاهش تون واگ یا بررسی دیژیتال",
        category: "supportive",
        strategyLabel: "درمان علل زمینه‌ای",
        priorityWhenStable: true,
        summary: "تثبیت گره سینوسی و کاهش تحریک‌پذیری کانون‌های فرعی دهلیزی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 74,
          outcomeTitle: "تثبیت فرماندهی گره SA (بازگشت به NSR)",
          outcomeDesc: "کانون‌های سرگردان آرام شدند و تمام ضربان‌ها با موج P یکنواخت از گره سینوسی هدایت می‌شوند.",
        },
      },
    ],
  },

  mat: {
    supportsStabilityToggle: true,
    cautionNote:
      "نکتهٔ کلیدی علمی: برخلاف AFib، کاردیوورژن الکتریکی (شوک) و دیگوکسین در MAT بی‌اثرند (و دیگوکسین ریسک مسمومیت دارد) چون ریتم ناشی از اتوماتیسیتهٔ چندکانونی غیربازورودی است. درمان اصلی اصلاح هایپوکسی/COPD و الکترولیت‌ها (K+/Mg2+) است.",
    options: [
      {
        id: "mat_underlying",
        label: "اکسیژن‌تراپی، درمان COPD و اصلاح پتاسیم/منیزیم",
        category: "supportive",
        strategyLabel: "درمان ریشه‌ای خط اول",
        priorityWhenStable: true,
        summary: "رفع هیپوکسی و اسیدوز ریوی که محرک اصلی شلیک کانون‌های متعدد دهلیزی هستند.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 80,
          outcomeTitle: "خاموشی کانون‌های چندگانه و بازگشت به NSR",
          outcomeDesc: "با بهبود اکسیژن‌رسانی و الکترولیت‌ها، اتوماتیسیتهٔ نابجا فروکش کرد و گره سینوسی کنترل را پس گرفت.",
        },
      },
      {
        id: "mat_mg_ccb",
        label: "سولفات منیزیم وریدی (MgSO4) / وراپامیل یا دیلتیازم",
        category: "rate",
        strategyLabel: "کنترل سرعت و تبدیل به WAP",
        priorityWhenUnstable: true,
        summary: "کاهش سرعت کانون‌های دهلیزی و عبور گره AV؛ با افت ریت به زیر ۱۰۰، MAT دوباره به WAP تبدیل می‌شود.",
        effect: {
          targetScenarioId: "wap",
          targetBpm: 78,
          outcomeTitle: "کاهش سرعت MAT به زیر ۱۰۰ و تبدیل به WAP",
          outcomeDesc: "سرعت ضربان از ۱۲۸ به ۷۸ کاهش یافت؛ کانون‌های دهلیزی هنوز سرگردان هستند اما ریتم به شکل کنترل‌شدهٔ WAP درآمد و پرفیوژن اندام‌ها پایدار شد.",
        },
      },
      {
        id: "mat_metoprolol",
        label: "بتابلاکر انتخابی با دوز کنترل‌شده (متوپرولول — در نبود برونکواسپاسم)",
        category: "rate",
        strategyLabel: "کنترل ضربان (محدود در آسم/COPD شدید)",
        summary: "سرکوب فعالیت سمپاتیکی کانون‌های چندگانه دهلیزی و تثبیت همودینامیک.",
        effect: {
          targetScenarioId: "wap",
          targetBpm: 74,
          outcomeTitle: "کاهش ریت بطنی و بازگشت به ریتم آرام‌تر WAP",
          outcomeDesc: "سرعت شلیک دهلیزی کنترل شد، زمان پرشدگی دیاستولیک افزایش یافت و جریان خون مغز و کلیه‌ها بهبود پیدا کرد.",
        },
      },
    ],
  },

  wpw: {
    supportsStabilityToggle: true,
    cautionNote: "هشدار حیاتی: در AFib همراه با WPW داروهای مسدودکنندهٔ گره AV (آدنوزین، دیلتیازم، وراپامیل، بتابلاکر، دیگوکسین) ممنوع‌اند چون هدایت را به مسیر کنت هدایت کرده و خطر VF دارند.",
    options: [
      {
        id: "wpw_ablation",
        label: "ابلیشن کاتتری مسیر فرعی کنت / پروکائین‌آمید",
        category: "rhythm",
        strategyLabel: "درمان قطعی / دارویی ایمن",
        priorityWhenStable: true,
        summary: "حذف یا کند کردن مسیر فرعی کنت تا تحریک فقط از گره AV عبور کند.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "حذف مسیر فرعی و ناپدید شدن موج دلتا",
          outcomeDesc: "مسیر فرعی کنت غیرفعال شد؛ همهٔ تکانه‌ها از گره AV با تأخیر فیزیولوژیک می‌گذرند و QRS باریک شد.",
        },
      },
      {
        id: "wpw_shock",
        label: "کاردیوورژن الکتریکی هماهنگ (در ناپایداری)",
        category: "shock",
        strategyLabel: "شوک در ناپایداری",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "در تاکی‌آریتمی ناپایدار همراه با پیش‌تحریک WPW.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "کنترل اورژانسی با شوک هماهنگ",
          outcomeDesc: "آریتمی ناپایدار مهار و ریتم سینوسی برقرار شد.",
        },
      },
    ],
  },

  junctional: {
    supportsStabilityToggle: true,
    options: [
      {
        id: "junc_atropine",
        label: "آتروپین وریدی / رفع علت (قطع دیگوکسین)",
        category: "medication",
        strategyLabel: "دارودرمانی",
        priorityWhenUnstable: true,
        summary: "بیدار کردن گره SA و بازگرداندن هدایت سینوسی در صورت علامت‌دار بودن.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت فرماندهی به گره SA",
          outcomeDesc: "با بهبود فعالیت گره SA، دهلیزها پیش از بطن منقبض می‌شوند و برون‌ده قلبی به ۱۰۰٪ می‌رسد.",
        },
      },
    ],
  },

  pvc: {
    supportsStabilityToggle: false,
    options: [
      {
        id: "pvc_elec",
        label: "اصلاح پتاسیم و منیزیم / بتابلاکر",
        category: "medication",
        strategyLabel: "دارودرمانی و اصلاح علت",
        priorityWhenStable: true,
        summary: "کاهش تحریک‌پذیری کانون نابجای بطنی با اصلاح الکترولیت‌ها یا بتابلاکر.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "حذف ضربان‌های زودرس بطنی",
          outcomeDesc: "کانون اکتوپیک بطنی آرام شد و تمام ضربان‌ها از گره سینوسی با موج نبض کامل و یکنواخت انجام می‌شوند.",
        },
      },
    ],
  },

  extrasystole_run: {
    supportsStabilityToggle: true,
    cautionNote: "ران اکستراسیستول بطنی (Lown IVb / NSVT) خطر گذار به VT پایدار یا فیبریلاسیون بطنی دارد؛ اصلاح فوری پتاسیم و منیزیم، رفع ایسکمی و سرکوب کانون ضروری است.",
    options: [
      {
        id: "exrun_bb_elec",
        label: "بتابلاکر وریدی (متوپرولول) + اصلاح پتاسیم و منیزیم",
        category: "medication",
        strategyLabel: "دارودرمانی خط اول",
        priorityWhenStable: true,
        summary: "کاهش اتوماتیسیته و تحریک‌پذیری کانون بطنی و پیشگیری از تکرار ران‌ها.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "حذف ران‌های اکستراسیستول بطنی",
          outcomeDesc: "تحریک‌پذیری کانون بطنی مهار شد، ران‌های ۶ضربانی متوقف گردید و ریتم سینوسی پایدار بازگشت.",
        },
      },
      {
        id: "exrun_amio",
        label: "آمیودارون وریدی (در حملات مکرر / بیماری ساختاری قلب)",
        category: "medication",
        strategyLabel: "ضدآریتمی قوی",
        priorityWhenStable: true,
        summary: "مهار کانون نابجا و تثبیت الکتریکی میوکارد در بیماران ایسکمیک یا نارسایی قلبی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "کنترل الکتریکی میوکارد با آمیودارون",
          outcomeDesc: "حملات پیاپی اکستراسیستول متوقف شد و برون‌ده قلبی و پرفیوژن مغز به ۱۰۰٪ برگشت.",
        },
      },
      {
        id: "exrun_shock",
        label: "کاردیوورژن هماهنگ (در صورت تداوم به VT ناپایدار)",
        category: "shock",
        strategyLabel: "شوک در ناپایداری",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "اگر حملات طولانی شده و افت فشار یا کاهش هوشیاری ایجاد شود.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگرداندن فوری ریتم سینوسی با شوک هماهنگ",
          outcomeDesc: "ران ناپایدار بطنی قطع و خون‌رسانی حیاتی فوراً برقرار شد.",
        },
      },
    ],
  },

  parasystole: {
    supportsStabilityToggle: false,
    cautionNote: "در پاراسیستول همراه با ران و زوج‌ضربان، پایش دقیق، اصلاح ایسکمی و الکترولیت‌ها و در موارد علامت‌دار بتابلاکر توصیه می‌شود.",
    options: [
      {
        id: "para_cause",
        label: "اصلاح ایسکمی و الکترولیت + بتابلاکر (در ران/علامت‌دار)",
        category: "medication",
        strategyLabel: "مهار کانون پاراسیستولی",
        priorityWhenStable: true,
        summary: "سرکوب کانون پاراسیستولی مستقل بطنی و حذف ران‌ها، زوج‌ضربان و ضربان‌های ادغامی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "مهار کانون و ران‌های پاراسیستولی",
          outcomeDesc: "کانون مستقل بطنی خاموش شد، ران‌ها و ضربان‌های ادغامی حذف شدند و ریتم سینوسی منظم برقرار شد.",
        },
      },
    ],
  },

  vtach: {
    supportsStabilityToggle: true,
    cautionNote: "تفکیک کلیدی: VT پایدار ← داروی ضدآریتمی؛ VT ناپایدار با نبض ← کاردیوورژن هماهنگ؛ VT بدون نبض ← دفیبریلاسیون فوری (غیرهماهنگ) + CPR.",
    options: [
      {
        id: "vt_amio",
        label: "آمیودارون وریدی (۱۵۰ mg در ۱۰ دقیقه)",
        category: "medication",
        strategyLabel: "دارودرمانی (VT پایدار با نبض)",
        priorityWhenStable: true,
        summary: "مهار کانون/مدار بازورودی بطنی در بیمار هوشیار با فشار خون پایدار.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "تبدیل VT به ریتم سینوسی با آمیودارون",
          outcomeDesc: "مدار بازورودی بطنی متوقف شد، گره SA ریتم را پس گرفت و خون‌رسانی مغز و کلیه‌ها از ۳۰٪ به ۱۰۰٪ برگشت.",
        },
      },
      {
        id: "vt_cardiovert",
        label: "کاردیوورژن الکتریکی هماهنگ (شوک ۱۰۰ J)",
        category: "shock",
        strategyLabel: "شوک هماهنگ (VT ناپایدار با نبض)",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "درمان انتخابی در افت فشار، درد قفسه سینه، تنگی نفس شدید یا کاهش هوشیاری.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "کاردیوورژن موفق VT به ریتم سینوسی",
          outcomeDesc: "شوک هماهنگ مدار بطنی را خاموش کرد و نبض قوی و فشار خون طبیعی بازگشت.",
        },
      },
      {
        id: "vt_defib",
        label: "دفیبریلاسیون غیرهماهنگ (۲۰۰ J) + CPR (بدون نبض)",
        category: "shock",
        strategyLabel: "شوک دفیبریلاسیون (ایست قلبی)",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "اگر VT بدون نبض باشد، بلافاصله مثل VF دفیبریلاسیون غیرهماهنگ و CPR انجام می‌شود.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت گردش خون خودبه‌خودی (ROSC)",
          outcomeDesc: "دفیبریلاسیون فوری و احیا، کانون بطنی را مهار و ریتم سینوسی را برقرار کرد.",
        },
      },
    ],
  },

  torsades: {
    supportsStabilityToggle: true,
    cautionNote: "داروی خط اول در تورساد دو پوآنت، سولفات منیزیم وریدی است (حتی اگر منیزیم سرم نرمال باشد). در بیمار بدون نبض یا ناپایدار، دفیبریلاسیون فوری انجام می‌شود.",
    options: [
      {
        id: "tdp_mg",
        label: "سولفات منیزیم وریدی (۲ g) + قطع عامل QT طولانی",
        category: "medication",
        strategyLabel: "داروی خط اول (پایدار / کمکی)",
        priorityWhenStable: true,
        summary: "تثبیت غشای میوکارد و مهار پس‌دپلاریزاسیون‌های زودرس (EAD) در پورکنژ و سلول‌های M.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "توقف تورساد با سولفات منیزیم",
          outcomeDesc: "پس‌دپلاریزاسیون‌های زودرس (EAD) مهار شدند، لرزش بطن متوقف شد و انقباض مؤثر و خون‌رسانی مغز و کلیه‌ها بازگشت.",
        },
      },
      {
        id: "tdp_defib",
        label: "دفیبریلاسیون فوری غیرهماهنگ (۲۰۰ J) + منیزیم",
        category: "shock",
        strategyLabel: "شوک فوری در ناپایداری / بی‌نبضی",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "به‌علت شکل متغیر QRS، دستگاه روی حالت هماهنگ قفل نمی‌شود؛ دفیبریلاسیون غیرهماهنگ لازم است.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت ریتم سینوسی و گردش خون",
          outcomeDesc: "دفیبریلاسیون فوری همراه با منیزیم وریدی تورساد را قطع کرد و پرفیوژن بدن برقرار شد.",
        },
      },
    ],
  },

  vfib: {
    supportsStabilityToggle: false,
    cautionNote: "فیبریلاسیون بطنی همیشه یک ایست قلبی شوک‌پذیر است؛ هر دقیقه تأخیر در دفیبریلاسیون شانس بقا را ۷ تا ۱۰ درصد کاهش می‌دهد.",
    options: [
      {
        id: "vf_defib",
        label: "دفیبریلاسیون فوری (۲۰۰ J) + CPR باکیفیت",
        category: "shock",
        strategyLabel: "شوک اورژانسی خط اول",
        priorityWhenUnstable: true,
        isShock: true,
        summary: "تخلیهٔ شوک غیرهماهنگ برای هم‌زمان‌سازی میوکارد و شروع بلافاصلهٔ ماساژ قلبی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت ریتم سینوسی و جریان خون (ROSC)",
          outcomeDesc: "دفیبریلاسیون موجک‌های آشفتهٔ بطنی را خاموش کرد؛ پمپاژ قلب دوباره آغاز شد و خون‌رسانی مغز و کلیه از ۰٪ به ۱۰۰٪ بازگشت.",
        },
      },
      {
        id: "vf_drugs",
        label: "اپی‌نفرین (۱ mg) + آمیودارون (۳۰۰ mg) حین CPR",
        category: "medication",
        strategyLabel: "دارودرمانی در VF مقاوم به شوک",
        summary: "افزایش فشار پرفیوژن کرونری و کمک به موفقیت شوک بعدی.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "موفقیت احیا پس از دارو و شوک",
          outcomeDesc: "با کمک اپی‌نفرین و آمیودارون حین CPR، ریتم منظم سینوسی و نبض بازگشت.",
        },
      },
    ],
  },

  ivr: {
    supportsStabilityToggle: true,
    cautionNote: "هشدار مهم: داروهای ضدآریتمی مثل لیدوکائین در ریتم فرار بطنی ممنوع‌اند چون آخرین ضربان‌ساز قلب را خاموش کرده و منجر به آسیستول می‌شوند!",
    options: [
      {
        id: "ivr_pace",
        label: "ضربان‌ساز موقت (Pacemaker) + اپی‌نفرین/اصلاح علت",
        category: "device",
        strategyLabel: "حمایت ضربان و پیس‌میکر",
        priorityWhenUnstable: true,
        summary: "انتقال ایمپالس منظم از الکترود پیس‌میکر در بطن راست تا اصلاح علت (ایسکمی، هیپرکالمی، هیپوکسی).",
        effect: {
          targetScenarioId: "paced_vvi",
          targetBpm: 72,
          outcomeTitle: "برقراری ضربان منظم از پیس‌میکر",
          outcomeDesc: "ایمپالس الکتریکی از سیم و الکترود پیس‌میکر در بطن راست آغاز می‌شود (نه گره SA) و خون‌رسانی مغز و کلیه‌ها طبیعی گردید.",
        },
      },
    ],
  },

  pea: {
    supportsStabilityToggle: false,
    cautionNote: "ریتم غیرقابل شوک! در PEA شوک الکتریکی اندیکاسیون ندارد چون موج الکتریکی از قبل وجود دارد؛ تنها CPR + اپی‌نفرین + رفع سریع علل ۵H و ۵T (مثل هیپوولمی، تامپوناد، تنشن پنوموتوراکس، هیپوکسی) بیمار را نجات می‌دهد.",
    options: [
      {
        id: "pea_cpr_5h5t",
        label: "CPR فوری + اپی‌نفرین (۱ mg) + رفع علل ۵H و ۵T",
        category: "medication",
        strategyLabel: "احیا و درمان علت (بدون شوک)",
        priorityWhenUnstable: true,
        summary: "تأمین گردش خون مصنوعی با ماساژ قلبی و رفع علت مکانیکی/متابولیک (مایع‌درمانی، تخلیه تامپوناد/هوا، اکسیژن).",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بازگشت انقباض مکانیکی و نبض (ROSC)",
          outcomeDesc: "با رفع علت زمینه‌ای (۵H/۵T) و احیا، پیوند تحریک–انقباض بازگشت و خون‌رسانی در سراسر عروق بدن و مغز و کلیه جریان یافت.",
        },
      },
    ],
  },

  av1: {
    supportsStabilityToggle: false,
    options: [
      {
        id: "av1_meds",
        label: "پایش و بازبینی داروهای کندکنندهٔ گره AV",
        category: "supportive",
        strategyLabel: "پایش / تعدیل دارو",
        priorityWhenStable: true,
        summary: "کاهش دوز یا بررسی داروهای بتابلاکر، دیلتیازم یا دیگوکسین در صورت نیاز.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "نرمال شدن زمان هدایت PR",
          outcomeDesc: "تأخیر اضافه در گره AV برطرف شد و فاصلهٔ PR به محدودهٔ طبیعی (۰٫۱۶ ثانیه) بازگشت.",
        },
      },
    ],
  },

  mobitz1: {
    supportsStabilityToggle: true,
    options: [
      {
        id: "m1_atropine",
        label: "آتروپین وریدی (در صورت علامت‌دار یا ناپایدار)",
        category: "medication",
        strategyLabel: "دارودرمانی",
        priorityWhenUnstable: true,
        summary: "چون بلوک داخل گره AV است، آتروپین هدایت را به خوبی اصلاح می‌کند.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بهبود هدایت گره AV و رفع افت QRS",
          outcomeDesc: "آتروپین هدایت گره AV را تسهیل کرد؛ دیگر هیچ موج P بلوکه نمی‌شود و گردش خون پیوسته و منظم شد.",
        },
      },
      {
        id: "m1_watch",
        label: "پایش و قطع داروی مسبب (در حالت پایدار)",
        category: "supportive",
        strategyLabel: "پایش در پایداری",
        priorityWhenStable: true,
        summary: "موبیتز ۱ معمولاً خوش‌خیم است و در بیمار پایدار تنها پایش و اصلاح علت نیاز دارد.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "برطرف شدن تدریجی بلوک گره AV",
          outcomeDesc: "با کاهش تون واگ و تعدیل داروها، هدایت ۱:۱ به بطن برقرار شد.",
        },
      },
    ],
  },

  mobitz2: {
    supportsStabilityToggle: true,
    cautionNote: "بلوک زیر گره AV (دسته هیس) است و خطر پیشرفت ناگهانی به بلوک کامل دارد؛ آتروپین اغلب بی‌اثر است و شوک الکتریکی اندیکاسیون ندارد.",
    options: [
      {
        id: "m2_pace",
        label: "ضربان‌ساز موقت / دائم (Pacemaker)",
        category: "device",
        strategyLabel: "درمان قطعی (پیس‌میکر)",
        priorityWhenUnstable: true,
        priorityWhenStable: true,
        summary: "دور زدن ناحیهٔ بلوک در دسته هیس؛ ایمپالس مستقیماً از الکترود پیس‌میکر در بطن راست صادر می‌شود.",
        effect: {
          targetScenarioId: "paced_av",
          targetBpm: 72,
          outcomeTitle: "تحریک بطنی منظم با ایمپالس پیس‌میکر",
          outcomeDesc: "پیس‌میکر مسیر بلوکه‌شدهٔ هیس را دور زد؛ اکنون ایمپالس قلب از نوک الکترود پیس‌میکر در بطن راست شروع می‌شود (نه گره سینوسی) و خون‌رسانی پایدار است.",
        },
      },
    ],
  },

  av3: {
    supportsStabilityToggle: true,
    cautionNote: "در بلوک کامل زیر گره AV، آتروپین معمولاً بی‌اثر است؛ اقدام اصلی برقراری ضربان‌ساز موقت (پوستی/وریدی) و کاشت پیس‌میکر دائم است.",
    options: [
      {
        id: "av3_pace",
        label: "ضربان‌ساز فوری (TCP / وریدی ← دائم)",
        category: "device",
        strategyLabel: "درمان قطعی و اورژانسی",
        priorityWhenUnstable: true,
        priorityWhenStable: true,
        summary: "تحریک مستقیم بطن از طریق سیم و الکترود پیس‌میکر در آپکس بطن راست.",
        effect: {
          targetScenarioId: "paced_av",
          targetBpm: 72,
          outcomeTitle: "بازگشت ضربان مطمئن با ایمپالس پیس‌میکر",
          outcomeDesc: "ایمپالس الکتریکی از مولد و الکترود پیس‌میکر در بطن راست شروع می‌شود (نه گره سینوسی)؛ پرفیوژن مغز و کلیه‌ها کاملاً بازیابی شد.",
        },
      },
      {
        id: "av3_epi",
        label: "انفوزیون اپی‌نفرین / دوپامین (پل تا پیس‌میکر)",
        category: "medication",
        strategyLabel: "حمایت دارویی موقت",
        priorityWhenUnstable: true,
        summary: "افزایش موقت اتوماتیسیتهٔ کانون فرار و فشار خون تا زمان آماده‌سازی ضربان‌ساز.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 68,
          outcomeTitle: "بهبود موقت ریت و فشار خون",
          outcomeDesc: "حمایت دارویی ریت قلب را موقتاً بالا برد تا ضربان‌ساز موقت متصل شود.",
        },
      },
    ],
  },

  rbbb: {
    supportsStabilityToggle: false,
    options: [
      {
        id: "rbbb_eval",
        label: "بررسی علت زمینه‌ای (آمبولی ریه / ایسکمی)",
        category: "supportive",
        strategyLabel: "ارزیابی بالینی",
        priorityWhenStable: true,
        summary: "RBBB منفرد نیاز به شوک یا دارو ندارد؛ در نوع جدید، آمبولی ریه و ایسکمی بررسی و علت درمان می‌شود.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "برطرف شدن علت گذرای RBBB",
          outcomeDesc: "در صورت گذرا بودن (مثل کاهش فشار حاد ریوی)، هدایت شاخه راست بازیابی شده و QRS باریک می‌گردد.",
        },
      },
    ],
  },

  lbbb: {
    supportsStabilityToggle: false,
    options: [
      {
        id: "lbbb_eval",
        label: "بررسی ایسکمی (Sgarbossa) و درمان علت زمینه‌ای",
        category: "supportive",
        strategyLabel: "ارزیابی و درمان علت",
        priorityWhenStable: true,
        summary: "LBBB جدید همراه درد قفسه سینه نیازمند بررسی فوری انفارکتوس (معیارهای Sgarbossa) و خون‌رسانی مجدد است.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "بهبود هدایت پس از رفع ایسکمی",
          outcomeDesc: "در صورت برقراری جریان کرونری یا رفع فشار بطنی در LBBB گذرا، شاخه چپ هدایت طبیعی خود را بازیابی می‌کند.",
        },
      },
    ],
  },

  lafb: {
    supportsStabilityToggle: false,
    options: [
      {
        id: "lafb_eval",
        label: "پایش قلبی و بررسی بلوک دوشاخه‌ای",
        category: "supportive",
        strategyLabel: "پایش بالینی",
        priorityWhenStable: true,
        summary: "LAFB به‌تنهایی نیاز به شوک یا پیس‌میکر ندارد و تنها از نظر همراهی با RBBB و علت زمینه‌ای پایش می‌شود.",
        effect: {
          targetScenarioId: "nsr",
          targetBpm: 75,
          outcomeTitle: "رفع اختلال گذرای نیم‌شاخه قدامی",
          outcomeDesc: "محور الکتریکی QRS به محدودهٔ طبیعی بازگشت.",
        },
      },
    ],
  },
};
