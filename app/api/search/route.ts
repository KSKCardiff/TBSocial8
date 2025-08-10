import { NextRequest, NextResponse } from "next/server";
import { addHours } from "date-fns";
import { rank } from "../../../lib/engagement";
import { draftCaptionSEO, generateImagePrompt, createImageBase64, SeoOptions } from "../../../lib/summarise";
import { RawPost } from "../../../lib/types";

export const runtime = "nodejs";

const INSTAGRAM_PROFILES = [
  "https://www.instagram.com/eurohoops_turkiye",
  "https://www.instagram.com/eurohoops_official",
  "https://www.instagram.com/basketnews"
];

async function fetchInstagramPostsSince(sinceISO: string): Promise<RawPost[]> {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error("APIFY_TOKEN is missing");

  const url = `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${token}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      directUrls: INSTAGRAM_PROFILES,
      resultsType: "posts",
      resultsLimit: 50,
      onlyPostsNewerThan: sinceISO,
      proxy: { useApifyProxy: true }
    }),
    cache: "no-store"
  });

  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Apify error: ${msg}`);
  }

  const items = await res.json();
  const since = new Date(sinceISO).getTime();

  const posts: RawPost[] = (items || []).map((it: any) => {
    const ts = it.timestamp || it.takenAt || Date.now();
    const author = (it.ownerUsername || it.username || "").replace(/^@/, "") || "unknown";
    return {
      id: String(it.id || it.shortCode || it.url),
      platform: "instagram",
      author,
      url: it.url,
      text: it.caption,
      createdAt: new Date(ts).toISOString(),
      metrics: {
        likes: it.likesCount ?? 0,
        comments: it.commentsCount ?? 0
      }
    } as RawPost;
  });

  return posts.filter(p => new Date(p.createdAt).getTime() >= since);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const initialHours = Math.max(1, Math.min(24, Number(body.hours) || 2));

    const opts: SeoOptions = {
      tone: body.tone === "serious" ? "serious" : "fun",
      emojiLevel: [0,1,2,3].includes(body.emojiLevel) ? body.emojiLevel : 2,
      maxKeywords: Math.min(6, Math.max(3, Number(body.maxKeywords) || 4))
    };

    async function collect(hours: number) {
      const sinceISO = addHours(new Date(), -hours).toISOString();
      const posts = await fetchInstagramPostsSince(sinceISO);
      return { posts, sinceISO, hours };
    }

    let pass = await collect(initialHours);
    if (!pass.posts.length) pass = await collect(Math.max(6, initialHours));
    if (!pass.posts.length) pass = await collect(24);

    if (!pass.posts.length) {
      return NextResponse.json({ posts: [], winner: null, note: "Son 24 saatte içerik bulunamadı." }, { status: 200 });
    }

    const ranked = rank(pass.posts);
    const winner = ranked[0];
    const seo = await draftCaptionSEO(winner, opts);
    const imgPrompt = await generateImagePrompt(winner);
    const imgB64 = await createImageBase64(imgPrompt);

    return NextResponse.json({ posts: ranked, winner, caption: seo.caption, seoTitle: seo.seoTitle, seoKeywords: seo.seoKeywords, imgPrompt, imgB64, usedHours: pass.hours, opts }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "unknown" }, { status: 500 });
  }
}
