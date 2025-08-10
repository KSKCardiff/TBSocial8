export type SourcePlatform = "instagram";

export interface RawPost {
  id: string;
  platform: SourcePlatform;
  author: string;
  url: string;
  text?: string;
  createdAt: string; // ISO
  metrics: { likes: number; comments: number };
}
