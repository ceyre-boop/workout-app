import type { Gear, Pattern } from "./figure";
import { PATTERNS, withGear, type PatternId } from "./patterns";

/**
 * Picks the drawn move for an exercise name, by keywords. First rule that
 * matches wins, so the specific ones come first. Names nothing matches get no
 * picture (the text still shows). `bun test` lists how many that is.
 */
const RULES: [RegExp, PatternId | ((n: string, gear?: Gear) => PatternId)][] = [
  [/landmine (punch|pull|press)/, "press-forward"],
  [/shadow ?box|punch|jab|footwork|combo/, "punch"],
  [/battle rope|skierg/, "battle-ropes"],
  [/tire flip/, "deadlift"],
  [/slam/, "slam"],
  [/sled|tire chest push/, "sled-push"],
  [/burpee|stand-up ladder/, "burpee"],
  [/mountain climber|knees to elbow|bear crawl|hip flexor switch/, "mountain-climber"],
  [/snatch grip deadlift/, "deadlift"],
  [/snatch/, "snatch"],
  [/clean|high pulls?\b/, "clean"],
  [/thruster|squat-curl-press/, "thruster"],
  [/jerk|push press|log press|atlantis/, "push-press"],
  [/kettlebell swing|kb swing/, "kb-swing"],
  [/push[- ]?ups?|pushup|planche|x-up|wall walk/, (n) => (/pike|handstand/.test(n) ? "pike-push-up" : "push-up")],
  [/pike|handstand/, "pike-push-up"],
  [/med(icine)? ?ball|\bmb\b|throw|toss/, "throw"],
  [/box jump|depth jump|drop jump|bench jump|jump step up|step up jump/, "box-jump"],
  [/pogo|hops?\b|skips?\b(?!.*sprint)|tuck jump|strike jump/, "hop"],
  [/jump|bound|broad/, "jump"],
  [/sprint|\brun\b|block start/, "sprint"],
  [/carry|march|farmer|object/, "carry"],
  [/\bdips?\b/, "dip"],
  [/ab wheel|rollout|ab roller/, "plank"],
  [/plank|copenhagen|side boat|bird dog/, "plank"],
  [/hollow|legs down hold/, "hollow-hold"],
  [/russian twist|trunk rotation|woodchop|hammer rotation/, "russian-twist"],
  [/hanging leg raise|roman chair|hip flexor raise|front lever raise/, "hanging-leg-raise"],
  [/leg raise|flutter|reverse crunch|hip raise|in and out/, "leg-raise"],
  [/crunch|sit[- ]?ups?|v[- ]?ups?|bicycles|\bcore\b|\babs\b/, "crunch"],
  [/pull[- ]?ups?|chin[- ]?ups?|pullups?|muscle ups?|front lever/, "pull-up"],
  [/pull ?downs?|pulldown/, "lat-pulldown"],
  [/inverted row|bodyweight row|trx/, "inverted-row"],
  [/cable rows?|seated row|high row|cable seated/, "cable-row"],
  [/face pull/, "face-pull"],
  [/y-t-w|shoulder [ytw]\b|reach ups|snow angel|angels and devils/, "y-raise"],
  [/pull-apart|rear delt|rear fly|reverse pec deck|bent-over cable fly/, "rear-delt-fly"],
  [/\brows?\b/, "row"],
  [/shrug/, "shrug"],
  [/lateral raise|crucifix|side lateral|laterals|lateral to frontal|w raises/, "lateral-raise"],
  [/front raise/, "front-raise"],
  [/pullover/, "pullover"],
  [/fly|flye|pec deck/, "fly"],
  [/skull|lying .*tricep|french press/, "skullcrusher"],
  [/pushdown/, "triceps-pushdown"],
  [/kick ?backs?/, "kickback"],
  [/tricep/, "overhead-extension"],
  [/nordic|glute-ham/, "nordic"],
  [/leg curl|hamstring curl|bridge curl/, "leg-curl"],
  [/curl|bicep/, "curl"],
  [/one-arm hanging/, "pull-up"],
  [/incline .*(press|bench)/, "incline-press"],
  [/bench press|floor press|horizontal push|pin press/, "bench-press"],
  [/chest press/, "press-forward"],
  [/seated .*press|machine .*shoulder press|machine overhead/, "seated-press"],
  [/overhead press|shoulder press|^press$/, "overhead-press"],
  [/calf/, "calf-raise"],
  [/leg press/, "leg-press"],
  [/leg extension/, "leg-extension"],
  [/wall sit/, "wall-sit"],
  [/pistol|single leg squat|sl box squat|single leg goblet squat/, "pistol"],
  [/bulgarian|rear leg elevated|split squat/, "split-squat"],
  [/lateral lunge|lateral reaching/, "lateral-lunge"],
  [/lunge|a-switch/, "lunge"],
  [/step[- ]?ups?|step offs/, "step-up"],
  [/goblet|kettlebell (front )?squat/, "goblet-squat"],
  [/front squat/, "front-squat"],
  [/hip thrust/, "hip-thrust"],
  [/glute bridge/, "glute-bridge"],
  [/back squat|box squat|safety (squat )?bar/, "back-squat"],
  [/squat/, (n, gear) => (gear === "barbell" || /\bbar\b|pin squat/.test(n) ? "back-squat" : "squat")],
  [/rdl|romanian|stiff[- ]leg|single leg deadlift|\bhinge\b/, (n) => (/single|1-leg|\bsl\b/.test(n) ? "single-leg-rdl" : "rdl")],
  [/deadlift|deads\b/, "deadlift"],
  [/back extension|hyperextension|reverse hyper/, "rdl"],
];

/** The kit the name says, if it says one. Cable, band and machine moves draw with no weight. */
function gearOf(n: string): Gear | undefined {
  if (/\bdbs?\b|dumbbell/.test(n)) return "dumbbell";
  if (/\bkbs?\b|kettlebell/.test(n)) return "kettlebell";
  if (/\bbb\b|barbell|ez bar|trap bar|safety (squat )?bar|t-bar|landmine|\blog\b/.test(n)) return "barbell";
  if (/cable|band|machine|hammer strength|trx|bodyweight|\brings?\b|chain|sling|pec deck|nautilus|smith|bench dip|stability ball|plate[- ]loaded|plate jump/.test(n)) return "none";
  if (/med(icine)? ?ball|\bmb\b/.test(n)) return "ball";
  if (/plate/.test(n)) return "plate";
  return undefined;
}

export function matchName(name: string): { id: PatternId; gear?: Gear } | null {
  const n = name.toLowerCase();
  const gear = gearOf(n);
  for (const [re, pick] of RULES) {
    if (re.test(n)) return { id: typeof pick === "string" ? pick : pick(n, gear), gear };
  }
  return null;
}

/** The pattern to draw for this exercise, or null when we have no picture for it. */
export function modelFor(name: string): Pattern | null {
  const m = matchName(name);
  if (!m) return null;
  // A ball in the hands only fits moves drawn with one (a push-up on a ball is not).
  const gear = m.gear === "ball" && PATTERNS[m.id].gear !== "ball" ? undefined : m.gear;
  return withGear(m.id, gear);
}
