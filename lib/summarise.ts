import { RawPost } from "./types";

export type SeoResult = {
  caption: string;
  seoTitle: string;
  seoKeywords: string[];
};

export type SeoOptions = {
  tone?: "fun" | "serious";
  emojiLevel?: 0 | 1 | 2 | 3;
  maxKeywords?: number; // 3-6 önerilir
};

function extractTopic(t?: string) {
  if (!t) return "EuroLeague gündemi";
  const s = t.split(/[.!?\n]/)[0].trim();
  return (s.length > 60 ? s.slice(0,57) + "…" : s) || "EuroLeague gündemi";
}

function keywordify(text: string, maxKeywords: number): string[] {
  const base = ["EuroLeague", "basketbol"];
  const words = (text || "").toLowerCase()
    .replace(/[^a-zçğıöşü0-9\s]/gi, " ")
    .split(/\s+/)
    .filter(Boolean);
  const common = new Set(["ve","da","de","ile","ama","çok","bir","bu","şu","mi","mu","mü","için","gibi","olan","olarak","en","daha","son"]);
  const freq = new Map<string, number>();
  for (const w of words) {
    if (w.length < 3 || common.has(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const sorted = [...freq.entries()].sort((a,b)=>b[1]-a[1]).map(([w])=>w);
  const picked = sorted.slice(0, Math.max(0, maxKeywords - 2)).map(w => w);
  const uniq = Array.from(new Set([...base, ...picked]));
  return uniq.slice(0, maxKeywords).map(k => k.replace(/(^|\s|\b)([a-zçğıöşü])/g, m => m.toUpperCase()));
}

function makeEmojis(level: number, tone: "fun"|"serious") {
  const funSets = ["🔥","😎","🤯","💥","🏀","✨","🙌"];
  const seriousSets = ["🏀","📊","🎯"];
  const src = tone === "fun" ? funSets : seriousSets;
  return src.slice(0, Math.max(0, Math.min(3, level)));
}

export async function draftCaptionSEO(winner: RawPost, opts: SeoOptions = {}): Promise<SeoResult> {
  const tone = opts.tone || "fun";
  const emojiLevel = (typeof opts.emojiLevel === "number" ? opts.emojiLevel : 2) as 0|1|2|3;
  const maxKeywords = Math.min(6, Math.max(3, opts.maxKeywords || 4));

  const topic = extractTopic(winner.text);
  const kws = keywordify(winner.text || topic, maxKeywords);
  const shortTopic = topic.length > 40 ? topic.slice(0,37) + "…" : topic;
  const emojis = makeEmojis(emojiLevel, tone);

  let line1 = "";
  let cta = tone === "fun" ? "Yorumlara!" : "Görüşünüz nedir?";
  if (tone === "fun") {
    line1 = `${emojis.join(" ")} ${shortTopic} — tempo yüksek! ${cta}`.trim();
  } else {
    line1 = `${shortTopic}: maç gündemi ve öne çıkan detaylar. ${cta}`;
  }

  const longTag = "#" + shortTopic.replace(/\s+/g, "").toLowerCase();
  const caption = `${line1}\n🏀 #basketbol #EuroLeague ${longTag}`;

  const seoTitle = topic;
  const seoKeywords = kws;

  return { caption, seoTitle, seoKeywords };
}

export async function generateImagePrompt(winner: RawPost): Promise<string> {
  const topic = extractTopic(winner.text);
  return `Türkçe sosyal medya görseli, enerjik, basketbol teması.
Metin (kısa): "${topic}" — koyu zemin, parlak vurgu, dinamik tipografi, 1:1 oran.`;
}

export async function createImageBase64(_: string): Promise<string | null> {
  return null; // OpenAI yok
}
