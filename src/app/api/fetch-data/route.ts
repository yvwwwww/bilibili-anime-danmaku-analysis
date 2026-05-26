import { NextRequest, NextResponse } from "next/server";
import { fetchAllAnimeData, type AnimeData } from "@/lib/bilibili";
import {
  analyzeSentiment,
  extractWordFrequency,
  computeDanmakuFrequency,
  computeHeatmapData,
} from "@/lib/analyzer";

export const dynamic = "force-dynamic";

export interface AnalysisResponse {
  animeData: AnimeData[];
  sentiment: Record<string, ReturnType<typeof analyzeSentiment>>;
  wordFrequency: Record<string, ReturnType<typeof extractWordFrequency>>;
  globalWordFrequency: ReturnType<typeof extractWordFrequency>;
  danmakuFrequency: Record<
    string,
    ReturnType<typeof computeDanmakuFrequency>
  >;
  heatmap: ReturnType<typeof computeHeatmapData>;
}

export async function GET(request: NextRequest) {
  try {
    // Fetch all anime data from Bilibili
    const animeData = await fetchAllAnimeData();

    if (animeData.length === 0) {
      return NextResponse.json(
        { error: "无法从B站获取动漫数据，请稍后重试" },
        { status: 503 }
      );
    }

    // Perform analysis
    const sentiment: Record<string, ReturnType<typeof analyzeSentiment>> = {};
    const wordFrequency: Record<
      string,
      ReturnType<typeof extractWordFrequency>
    > = {};
    const danmakuFrequency: Record<
      string,
      ReturnType<typeof computeDanmakuFrequency>
    > = {};

    const allDanmaku: { content: string }[] = [];

    for (const anime of animeData) {
      const key = anime.videoInfo.bvid;

      // Sentiment analysis per video
      sentiment[key] = analyzeSentiment(anime.danmakuList);

      // Word frequency per video
      wordFrequency[key] = extractWordFrequency(anime.danmakuList, 30);

      // Danmaku frequency along timeline
      danmakuFrequency[key] = computeDanmakuFrequency(
        anime.danmakuList,
        anime.videoInfo.duration,
        10
      );

      allDanmaku.push(...anime.danmakuList.map((d) => ({ content: d.content })));
    }

    // Global word frequency across all videos
    const globalWordFrequency = extractWordFrequency(allDanmaku, 50);

    // Heatmap data
    const heatmap = computeHeatmapData(animeData, 30);

    const result: AnalysisResponse = {
      animeData,
      sentiment,
      wordFrequency,
      globalWordFrequency,
      danmakuFrequency,
      heatmap,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Fetch data error:", error);
    return NextResponse.json(
      { error: "数据获取失败", detail: String(error) },
      { status: 500 }
    );
  }
}
