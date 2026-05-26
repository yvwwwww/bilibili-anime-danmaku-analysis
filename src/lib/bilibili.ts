/**
 * Bilibili API Client
 * Fetches anime video info and danmaku from Bilibili
 * 
 * Strategy: Use search to find anime-related content with high danmaku count,
 * then fetch video details and danmaku data.
 */

import protobuf from "protobufjs";

// Bilibili danmaku protobuf schema
const DanmakuSchema = `
syntax = "proto3";
package dm;

message DanmakuElem {
  int64 id = 1;
  int32 progress = 2;
  int32 mode = 3;
  int32 fontsize = 4;
  uint32 color = 5;
  string midHash = 6;
  string content = 7;
  int64 ctime = 9;
  int32 weight = 11;
}

message DmSegMobileReply {
  repeated DanmakuElem elems = 1;
}
`;

let _root: protobuf.Root | null = null;

function getProtoRoot(): protobuf.Root {
  if (_root) return _root;
  _root = protobuf.parse(DanmakuSchema).root;
  return _root;
}

export interface VideoInfo {
  bvid: string;
  aid: number;
  title: string;
  pic: string;
  desc: string;
  owner: { name: string; face: string };
  stat: {
    view: number;
    like: number;
    danmaku: number;
    reply: number;
    favorite: number;
    coin: number;
    share: number;
  };
  duration: number;
  cid: number;
  pubdate: number;
}

export interface DanmakuItem {
  id: number;
  time: number;
  content: string;
  color: number;
  mode: number;
  weight: number;
}

const BILIBILI_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Referer: "https://www.bilibili.com",
  Accept: "application/json",
};

// Search keywords designed to find anime content with high danmaku
// Primary and fallback keywords for each anime
const SEARCH_QUERIES = [
  ["进击的巨人完结篇 正片", "进击的巨人 最终季 地鸣"],
  ["鬼灭之刃 柱训练篇", "鬼灭之刃 锻刀村篇"],
  ["间谍过家家 第二季", "间谍过家家 S2"],
  ["辉夜大小姐 第三季", "辉夜大小姐想让我告白"],
  ["葬送的芙莉莲", "芙莉莲 第1集"],
];

async function fetchJSON(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: BILIBILI_HEADERS });
  if (!res.ok) {
    throw new Error(`Bilibili API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

interface SearchVideoResult {
  bvid: string;
  aid: number;
  title: string;
  pic: string;
  description: string;
  author: string;
  play: number;
  video_review: number;
  duration: string;
  tag: string;
}

function cleanHtmlTags(text: string): string {
  return text.replace(/<[^>]*>/g, "");
}

function parseDurationToSeconds(duration: string): number {
  const parts = duration.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

async function searchAnimeVideo(
  keyword: string
): Promise<SearchVideoResult | null> {
  try {
    const url = `https://api.bilibili.com/x/web-interface/search/all/v2?keyword=${encodeURIComponent(keyword)}&page=1&page_size=20`;
    const data = (await fetchJSON(url)) as {
      code: number;
      data?: {
        result?: {
          result_type: string;
          data: SearchVideoResult[];
        }[];
      };
    };

    if (data.code !== 0 || !data.data?.result) return null;

    // Find video section
    const videoSection = data.data.result.find(
      (r) => r.result_type === "video"
    );
    if (!videoSection?.data?.length) return null;

    // Filter and rank results:
    // 1. Duration should be reasonable (5min - 120min)
    // 2. Prefer videos with more danmaku
    // 3. Prefer videos with anime-related tags
    const candidates = videoSection.data
      .filter((r) => {
        const dur = parseDurationToSeconds(r.duration || "0:0");
        return dur >= 60 && dur <= 7200;
      })
      .map((r) => {
        const cleanTitle = cleanHtmlTags(r.title || "");
        const tag = r.tag || "";
        return {
          ...r,
          _cleanTitle: cleanTitle,
          _durationSec: parseDurationToSeconds(r.duration || "0:0"),
          _score:
            (r.video_review || 0) * 3 +
            (r.play || 0) * 0.01 +
            (tag.includes("番剧") || tag.includes("动漫") ? 5000 : 0) +
            (cleanTitle.includes("第") ? 2000 : 0) +
            (cleanTitle.includes("完结") ? 1000 : 0) +
            // Prefer longer videos (actual episodes are typically 20+ min)
            (parseDurationToSeconds(r.duration || "0:0") > 600 ? 3000 : 0) +
            // Penalize MV / OP / ED / live content
            (cleanTitle.includes("MV") || cleanTitle.includes("OP") || cleanTitle.includes("ED") ? -10000 : 0) +
            (tag.includes("MV") || tag.includes("音乐") ? -5000 : 0),
        };
      })
      .sort((a, b) => b._score - a._score);

    return candidates[0] || videoSection.data[0] || null;
  } catch (err) {
    console.error(`Search failed for: ${keyword}`, err);
    return null;
  }
}

async function getVideoInfo(bvid: string): Promise<VideoInfo | null> {
  try {
    const url = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
    const data = (await fetchJSON(url)) as {
      code: number;
      data?: Record<string, unknown>;
    };
    if (data.code !== 0 || !data.data) return null;

    const d = data.data;
    const owner = d.owner as Record<string, unknown>;
    const stat = d.stat as Record<string, unknown>;
    const pages = d.pages as Record<string, unknown>[];

    return {
      bvid: d.bvid as string,
      aid: d.aid as number,
      title: (d.title as string) || "",
      pic: (d.pic as string) || "",
      desc: (d.desc as string) || "",
      owner: {
        name: (owner?.name as string) || "",
        face: (owner?.face as string) || "",
      },
      stat: {
        view: (stat?.view as number) || 0,
        like: (stat?.like as number) || 0,
        danmaku: (stat?.danmaku as number) || 0,
        reply: (stat?.reply as number) || 0,
        favorite: (stat?.favorite as number) || 0,
        coin: (stat?.coin as number) || 0,
        share: (stat?.share as number) || 0,
      },
      duration: (d.duration as number) || 0,
      cid: (pages?.[0]?.cid as number) || (d.cid as number) || 0,
      pubdate: (d.pubdate as number) || 0,
    };
  } catch (err) {
    console.error(`Failed to get video info for: ${bvid}`, err);
    return null;
  }
}

async function getDanmaku(
  cid: number,
  aid: number,
  durationSeconds: number
): Promise<DanmakuItem[]> {
  console.log(`getDanmaku: cid=${cid}, aid=${aid}, duration=${durationSeconds}s`);
  try {
    // Each segment covers ~360 seconds (6 minutes)
    const segmentCount = Math.max(1, Math.ceil(durationSeconds / 360));
    // Fetch up to 8 segments to get enough danmaku
    const maxSegments = Math.min(segmentCount, 8);

    const allDanmaku: DanmakuItem[] = [];

    for (let seg = 1; seg <= maxSegments; seg++) {
      try {
        const url = `https://api.bilibili.com/x/v2/dm/web/seg.so?type=1&oid=${cid}&pid=${aid}&segment_index=${seg}`;
        const res = await fetch(url, { headers: BILIBILI_HEADERS });
        if (!res.ok) continue;

        const buffer = await res.arrayBuffer();
        if (buffer.byteLength < 4) continue;

        const root = getProtoRoot();
        const DmSegMobileReply = root.lookupType("dm.DmSegMobileReply");
        const message = DmSegMobileReply.decode(new Uint8Array(buffer));
        const decoded = DmSegMobileReply.toObject(message, {
          longs: Number,
          enums: String,
          bytes: String,
        }) as { elems: Record<string, unknown>[] };

        if (!decoded.elems || !Array.isArray(decoded.elems)) continue;

        const items = decoded.elems
          .map((elem) => ({
            id: Number(elem.id) || 0,
            time: Math.round((Number(elem.progress) || 0) / 1000),
            content: String(elem.content || ""),
            color: Number(elem.color) || 0xffffff,
            mode: Number(elem.mode) || 1,
            weight: Number(elem.weight) || 0,
          }))
          .filter((d) => d.content.length > 0);

        allDanmaku.push(...items);

        // Stop if we have enough
        if (allDanmaku.length >= 500) break;
      } catch (segErr) {
        console.error(`Segment ${seg} failed:`, segErr);
      }
    }

    return allDanmaku;
  } catch (err) {
    console.error(`Danmaku fetch failed for cid=${cid}:`, err);
    return [];
  }
}

export interface AnimeData {
  videoInfo: VideoInfo;
  danmakuList: DanmakuItem[];
}

export async function fetchAllAnimeData(): Promise<AnimeData[]> {
  const results: AnimeData[] = [];
  const usedBvids = new Set<string>();

  for (const keywords of SEARCH_QUERIES) {
    let bestResult: AnimeData | null = null;

    for (const keyword of keywords) {
      try {
        // Step 1: Search for anime video
        const searchResult = await searchAnimeVideo(keyword);
        if (!searchResult) {
          console.error(`No search result for: ${keyword}`);
          continue;
        }

        // Skip duplicates
        if (usedBvids.has(searchResult.bvid)) {
          console.log(`Skipping duplicate: ${searchResult.bvid}`);
          continue;
        }

        // Step 2: Get detailed video info
        const videoInfo = await getVideoInfo(searchResult.bvid);
        if (!videoInfo) {
          console.error(`No video info for: ${searchResult.bvid}`);
          continue;
        }

        // Use clean title from search if it's better
        const cleanSearchTitle = cleanHtmlTags(searchResult.title);
        if (cleanSearchTitle && videoInfo.title.length < cleanSearchTitle.length) {
          videoInfo.title = cleanSearchTitle;
        }

        // Step 3: Fetch danmaku
        const danmakuList = await getDanmaku(
          videoInfo.cid,
          videoInfo.aid,
          videoInfo.duration
        );

        console.log(
          `[OK] ${videoInfo.title.substring(0, 40)} | ${danmakuList.length} danmaku | ${videoInfo.stat.view} views`
        );

        // Keep the result with the most danmaku
        if (!bestResult || danmakuList.length > bestResult.danmakuList.length) {
          bestResult = { videoInfo, danmakuList };
        }

        // If we have enough danmaku, stop trying more keywords
        if (danmakuList.length >= 100) break;
      } catch (err) {
        console.error(`Error processing: ${keyword}`, err);
      }
    }

    if (bestResult) {
      usedBvids.add(bestResult.videoInfo.bvid);
      results.push(bestResult);
    }
  }

  return results;
}

export function formatNumber(num: number): string {
  if (num >= 100000000) return (num / 100000000).toFixed(1) + "亿";
  if (num >= 10000) return (num / 10000).toFixed(1) + "万";
  return num.toLocaleString();
}
