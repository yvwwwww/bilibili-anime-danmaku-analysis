"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// =============== Types ===============
interface VideoInfo {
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

interface DanmakuItem {
  id: number;
  time: number;
  content: string;
  color: number;
  mode: number;
  weight: number;
}

interface AnimeData {
  videoInfo: VideoInfo;
  danmakuList: DanmakuItem[];
}

interface SentimentResult {
  positive: number;
  negative: number;
  neutral: number;
  total: number;
  details: { positive: string[]; negative: string[] };
}

interface WordFrequencyItem {
  word: string;
  count: number;
}

interface AnalysisData {
  animeData: AnimeData[];
  sentiment: Record<string, SentimentResult>;
  wordFrequency: Record<string, WordFrequencyItem[]>;
  globalWordFrequency: WordFrequencyItem[];
  danmakuFrequency: Record<
    string,
    { timeBin: number; timeLabel: string; count: number }[]
  >;
  heatmap: {
    timeLabels: string[];
    videoLabels: string[];
    matrix: number[][];
  };
}

// =============== Constants ===============
const ANIME_COLORS = ["#22D3EE", "#F59E0B", "#34D399", "#A78BFA", "#FB7299"];
const SENTIMENT_COLORS = ["#34D399", "#F87171", "#60A5FA"];

function formatNumber(num: number): string {
  if (num >= 100000000) return (num / 100000000).toFixed(1) + "亿";
  if (num >= 10000) return (num / 10000).toFixed(1) + "万";
  return num.toLocaleString();
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// =============== Component: Video Card ===============
function VideoCard({
  videoInfo,
  danmakuCount,
  color,
  index,
}: {
  videoInfo: VideoInfo;
  danmakuCount: number;
  color: string;
  index: number;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className="animate-fade-in-up glass-card rounded-xl overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-opacity-30 group"
      style={{
        animationDelay: `${index * 100}ms`,
        borderColor: color,
        borderWidth: "1px",
      }}
    >
      <div className="relative h-32 overflow-hidden">
        {!imgError ? (
          <img
            src={videoInfo.pic}
            alt={videoInfo.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${color}33, ${color}11)` }}
          >
            <span className="text-3xl opacity-50" style={{ color }}>
              {index + 1}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-transparent to-transparent" />
        <Badge
          className="absolute top-2 right-2 text-xs"
          style={{ backgroundColor: color, color: "#fff" }}
        >
          {formatDuration(videoInfo.duration)}
        </Badge>
      </div>
      <div className="p-3 space-y-2">
        <h3
          className="text-sm font-semibold line-clamp-2 leading-tight"
          title={videoInfo.title}
        >
          {videoInfo.title}
        </h3>
        <p className="text-xs text-muted-foreground">{videoInfo.owner.name}</p>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="flex flex-col items-center">
            <span className="text-muted-foreground">播放</span>
            <span className="font-mono font-semibold" style={{ color }}>
              {formatNumber(videoInfo.stat.view)}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-muted-foreground">点赞</span>
            <span className="font-mono font-semibold" style={{ color }}>
              {formatNumber(videoInfo.stat.like)}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-muted-foreground">弹幕</span>
            <span className="font-mono font-semibold" style={{ color }}>
              {formatNumber(danmakuCount)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============== Component: Frequency Chart ===============
function FrequencyChart({
  data,
  animeData,
}: {
  data: Record<string, { timeBin: number; timeLabel: string; count: number }[]>;
  animeData: AnimeData[];
}) {
  // Merge all frequency data for multi-line chart
  const allTimeBins = new Set<number>();
  Object.values(data).forEach((freq) =>
    freq.forEach((f) => allTimeBins.add(f.timeBin))
  );
  const sortedBins = Array.from(allTimeBins).sort((a, b) => a - b);

  // Sample time labels (show every nth label to avoid crowding)
  const sampleRate = Math.max(1, Math.floor(sortedBins.length / 20));

  const chartData = sortedBins.map((bin) => {
    const entry: Record<string, number | string> = {
      time: bin,
      timeLabel:
        sortedBins.indexOf(bin) % sampleRate === 0
          ? formatDuration(bin)
          : "",
    };
    animeData.forEach((anime, i) => {
      const freq = data[anime.videoInfo.bvid];
      const match = freq?.find((f) => f.timeBin === bin);
      entry[`anime${i}`] = match?.count || 0;
    });
    return entry;
  });

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#22D3EE]" />
          弹幕频率曲线（按视频时间轴）
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis
              dataKey="timeLabel"
              tick={{ fill: "#94A3B8", fontSize: 11 }}
              interval="preserveStartEnd"
            />
            <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(17,24,39,0.95)",
                border: "1px solid rgba(148,163,184,0.2)",
                borderRadius: "8px",
                color: "#F1F5F9",
              }}
              labelFormatter={(label: string) => `时间: ${label}`}
            />
            <Legend />
            {animeData.map((anime, i) => (
              <Line
                key={anime.videoInfo.bvid}
                type="monotone"
                dataKey={`anime${i}`}
                name={
                  anime.videoInfo.title.length > 10
                    ? anime.videoInfo.title.substring(0, 10) + "..."
                    : anime.videoInfo.title
                }
                stroke={ANIME_COLORS[i % ANIME_COLORS.length]}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// =============== Component: Heatmap ===============
function Heatmap({
  data,
}: {
  data: {
    timeLabels: string[];
    videoLabels: string[];
    matrix: number[][];
  };
}) {
  const { timeLabels, videoLabels, matrix } = data;

  // Find max value for color scaling
  const maxVal = Math.max(...matrix.flat(), 1);

  // Sample time labels to show (every nth)
  const timeSampleRate = Math.max(1, Math.floor(timeLabels.length / 30));
  const sampledTimeLabels = timeLabels.filter(
    (_, i) => i % timeSampleRate === 0
  );
  const sampledIndices = timeLabels
    .map((_, i) => (i % timeSampleRate === 0 ? i : -1))
    .filter((i) => i >= 0);

  function getColor(value: number): string {
    const ratio = value / maxVal;
    if (ratio === 0) return "rgba(148,163,184,0.05)";
    if (ratio < 0.2) return "rgba(34,211,238,0.2)";
    if (ratio < 0.4) return "rgba(34,211,238,0.4)";
    if (ratio < 0.6) return "rgba(251,114,153,0.5)";
    if (ratio < 0.8) return "rgba(251,114,153,0.7)";
    return "rgba(251,114,153,0.9)";
  }

  const cellWidth = Math.max(12, Math.min(24, 600 / sampledIndices.length));
  const cellHeight = 32;

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#FB7299]" />
          弹幕密度热力图（时间 x 视频）
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <div className="flex">
            {/* Video labels column */}
            <div className="flex flex-col shrink-0" style={{ width: "100px" }}>
              <div style={{ height: "24px" }} />
              {videoLabels.map((label, i) => (
                <div
                  key={i}
                  className="text-xs text-muted-foreground truncate pr-2 flex items-center"
                  style={{ height: `${cellHeight}px` }}
                  title={label}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Heatmap grid */}
            <div>
              {/* Time labels row */}
              <div className="flex" style={{ height: "24px" }}>
                {sampledIndices.map((idx) => (
                  <div
                    key={idx}
                    className="text-[10px] text-muted-foreground text-center overflow-hidden"
                    style={{ width: `${cellWidth}px` }}
                  >
                    {timeLabels[idx]}
                  </div>
                ))}
              </div>

              {/* Data cells */}
              {matrix.map((row, vIdx) => (
                <div key={vIdx} className="flex">
                  {sampledIndices.map((tIdx) => (
                    <div
                      key={tIdx}
                      className="rounded-sm m-[1px]"
                      style={{
                        width: `${cellWidth - 2}px`,
                        height: `${cellHeight - 4}px`,
                        backgroundColor: getColor(row[tIdx] || 0),
                      }}
                      title={`${videoLabels[vIdx]} @ ${timeLabels[tIdx]}: ${row[tIdx] || 0}条弹幕`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
            <span>低密度</span>
            {[0, 0.2, 0.4, 0.6, 0.8, 1].map((ratio) => (
              <div
                key={ratio}
                className="w-6 h-3 rounded-sm"
                style={{ backgroundColor: getColor(ratio * maxVal) }}
              />
            ))}
            <span>高密度</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// =============== Component: Word Frequency Chart ===============
function WordFrequencyChart({
  data,
  title,
}: {
  data: WordFrequencyItem[];
  title: string;
}) {
  const top15 = data.slice(0, 15);

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart
            data={top15}
            layout="vertical"
            margin={{ left: 60, right: 20 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(148,163,184,0.1)"
              horizontal={false}
            />
            <XAxis
              type="number"
              tick={{ fill: "#94A3B8", fontSize: 11 }}
            />
            <YAxis
              dataKey="word"
              type="category"
              tick={{ fill: "#F1F5F9", fontSize: 12 }}
              width={55}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(17,24,39,0.95)",
                border: "1px solid rgba(148,163,184,0.2)",
                borderRadius: "8px",
                color: "#F1F5F9",
              }}
            />
            <Bar dataKey="count" name="出现次数" radius={[0, 4, 4, 0]}>
              {top15.map((_, index) => (
                <Cell
                  key={index}
                  fill={
                    ANIME_COLORS[index % ANIME_COLORS.length] + "CC"
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// =============== Component: Sentiment Chart ===============
function SentimentChart({
  sentiment,
  animeData,
}: {
  sentiment: Record<string, SentimentResult>;
  animeData: AnimeData[];
}) {
  // Aggregate sentiment across all videos
  const totals = animeData.reduce(
    (acc, anime) => {
      const s = sentiment[anime.videoInfo.bvid];
      if (s) {
        acc.positive += s.positive;
        acc.negative += s.negative;
        acc.neutral += s.neutral;
      }
      return acc;
    },
    { positive: 0, negative: 0, neutral: 0 }
  );

  const pieData = [
    { name: "正面", value: totals.positive, color: SENTIMENT_COLORS[0] },
    { name: "负面", value: totals.negative, color: SENTIMENT_COLORS[1] },
    { name: "中性", value: totals.neutral, color: SENTIMENT_COLORS[2] },
  ];

  const totalAll = totals.positive + totals.negative + totals.neutral;

  return (
    <Card className="glass-card border-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34D399]" />
          情感分析
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(17,24,39,0.95)",
                  border: "1px solid rgba(148,163,184,0.2)",
                  borderRadius: "8px",
                  color: "#F1F5F9",
                }}
                formatter={(value: number) => [
                  `${value}条 (${((value / totalAll) * 100).toFixed(1)}%)`,
                  "",
                ]}
              />
              <Legend
                formatter={(value: string) => (
                  <span style={{ color: "#94A3B8" }}>{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>

          {/* Per-video sentiment breakdown */}
          <div className="w-full mt-4 space-y-2">
            {animeData.map((anime, i) => {
              const s = sentiment[anime.videoInfo.bvid];
              if (!s) return null;
              const total = s.positive + s.negative + s.neutral;
              const posPct = total > 0 ? (s.positive / total) * 100 : 0;
              const negPct = total > 0 ? (s.negative / total) * 100 : 0;
              const neuPct = total > 0 ? (s.neutral / total) * 100 : 0;

              return (
                <div key={anime.videoInfo.bvid} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground truncate max-w-[60%]">
                      {anime.videoInfo.title.length > 20
                        ? anime.videoInfo.title.substring(0, 20) + "..."
                        : anime.videoInfo.title}
                    </span>
                    <span
                      className="font-mono font-semibold"
                      style={{ color: ANIME_COLORS[i] }}
                    >
                      {total}条弹幕
                    </span>
                  </div>
                  <div className="flex h-2 rounded-full overflow-hidden bg-[#1E293B]">
                    <div
                      className="transition-all duration-500"
                      style={{
                        width: `${posPct}%`,
                        backgroundColor: SENTIMENT_COLORS[0],
                      }}
                    />
                    <div
                      className="transition-all duration-500"
                      style={{
                        width: `${negPct}%`,
                        backgroundColor: SENTIMENT_COLORS[1],
                      }}
                    />
                    <div
                      className="transition-all duration-500"
                      style={{
                        width: `${neuPct}%`,
                        backgroundColor: SENTIMENT_COLORS[2],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// =============== Component: AI Analysis Panel ===============
function AIAnalysisPanel({
  animeData,
  sentiment,
  globalWordFrequency,
  danmakuFrequency,
}: {
  animeData: AnimeData[];
  sentiment: Record<string, SentimentResult>;
  globalWordFrequency: WordFrequencyItem[];
  danmakuFrequency: Record<
    string,
    { timeBin: number; timeLabel: string; count: number }[]
  >;
}) {
  const [analysis, setAnalysis] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const analysisRef = useRef<HTMLDivElement>(null);

  const buildSummary = useCallback(() => {
    const videoSummaries = animeData.map((anime) => {
      const s = sentiment[anime.videoInfo.bvid];
      const freq = danmakuFrequency[anime.videoInfo.bvid];
      const peakTime =
        freq && freq.length > 0
          ? freq.reduce((max, f) => (f.count > max.count ? f : max), freq[0])
          : null;

      return `【${anime.videoInfo.title}】
- 播放量: ${formatNumber(anime.videoInfo.stat.view)}, 点赞: ${formatNumber(anime.videoInfo.stat.like)}, 弹幕数: ${anime.danmakuList.length}
- 情感分布: 正面${s?.positive || 0}条, 负面${s?.negative || 0}条, 中性${s?.neutral || 0}条
- 弹幕高峰: ${peakTime ? `${peakTime.timeLabel} (${peakTime.count}条)` : "无数据"}`;
    });

    const topWords = globalWordFrequency
      .slice(0, 20)
      .map((w) => `${w.word}(${w.count})`)
      .join(", ");

    return `## 各动漫弹幕数据概览
${videoSummaries.join("\n\n")}

## 全局高频词汇
${topWords}`;
  }, [animeData, sentiment, globalWordFrequency, danmakuFrequency]);

  const runAnalysis = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setAnalysis("");

    try {
      const summary = buildSummary();
      const videoTitles = animeData.map((a) => a.videoInfo.title);

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          danmakuSummary: summary,
          videoTitles,
          sentiment,
          globalWordFrequency,
          danmakuFrequency,
          animeData: animeData.map((a) => ({
            videoInfo: {
              title: a.videoInfo.title,
              bvid: a.videoInfo.bvid,
              stat: a.videoInfo.stat,
              duration: a.videoInfo.duration,
            },
            danmakuList: a.danmakuList.map((d) => ({
              time: d.time,
              content: d.content,
            })),
          })),
        }),
      });

      if (!res.ok) {
        throw new Error(`分析请求失败: ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("无法读取响应流");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(line.slice(6)) as {
                content?: string;
                done?: boolean;
                error?: string;
              };
              if (parsed.content) {
                setAnalysis((prev) => prev + parsed.content);
              }
              if (parsed.error) {
                setError(parsed.error);
              }
              if (parsed.done) {
                setIsLoading(false);
              }
            } catch {
              // ignore parse errors
            }
          }
        }
      }
    } catch (err) {
      setError(String(err));
      setIsLoading(false);
    }
  }, [animeData, buildSummary]);

  // Auto-scroll analysis content
  useEffect(() => {
    if (analysisRef.current) {
      analysisRef.current.scrollTop = analysisRef.current.scrollHeight;
    }
  }, [analysis]);

  return (
    <Card className="glass-card border-0 glow-pink">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#FB7299]" />
            AI 兴趣焦点分析
          </CardTitle>
          <Button
            onClick={runAnalysis}
            disabled={isLoading}
            size="sm"
            className="bg-[#FB7299] hover:bg-[#e55f85] text-white"
          >
            {isLoading ? "分析中..." : analysis ? "重新分析" : "开始分析"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div
          ref={analysisRef}
          className="min-h-[200px] max-h-[500px] overflow-y-auto text-sm leading-relaxed text-slate-300 whitespace-pre-wrap"
        >
          {analysis ? (
            <span className={isLoading ? "typing-cursor" : ""}>{analysis}</span>
          ) : isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <div className="animate-spin w-4 h-4 border-2 border-[#FB7299] border-t-transparent rounded-full" />
              AI正在分析弹幕数据...
            </div>
          ) : (
            <div className="text-muted-foreground text-center py-12">
              点击「开始分析」按钮，AI 将深度解读弹幕数据中的用户兴趣焦点
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// =============== Main Page ===============
export default function DashboardPage() {
  const [data, setData] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchProgress, setFetchProgress] = useState("正在从B站获取动漫数据...");

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        setFetchProgress("正在从B站搜索动漫视频...");
        const res = await fetch("/api/fetch-data");
        if (!res.ok) {
          const errData = await res.json().catch(() => ({})) as { error?: string };
          throw new Error(errData.error || `请求失败 (${res.status})`);
        }
        const json = (await res.json()) as AnalysisData;
        if (json.animeData?.length === 0) {
          throw new Error("未获取到任何动漫数据");
        }
        setData(json);
        setFetchProgress("数据分析完成");
      } catch (err) {
        setError(String(err));
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-[#FB7299]/20 border-t-[#FB7299] animate-spin" />
        </div>
        <div className="text-center">
          <h2 className="text-lg font-semibold text-slate-200">
            弹幕文化研究所
          </h2>
          <p className="text-sm text-muted-foreground mt-1">{fetchProgress}</p>
          <p className="text-xs text-muted-foreground mt-1">
            正在爬取5部动漫视频信息及弹幕数据，请稍候...
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center">
          <span className="text-2xl text-red-400">!</span>
        </div>
        <div className="text-center max-w-md">
          <h2 className="text-lg font-semibold text-red-400">数据加载失败</h2>
          <p className="text-sm text-muted-foreground mt-2">{error}</p>
          <Button
            className="mt-4 bg-[#FB7299] hover:bg-[#e55f85] text-white"
            onClick={() => window.location.reload()}
          >
            重新加载
          </Button>
        </div>
      </div>
    );
  }

  const { animeData, sentiment, wordFrequency, globalWordFrequency, danmakuFrequency, heatmap } = data;
  const totalDanmaku = animeData.reduce(
    (sum, a) => sum + a.danmakuList.length,
    0
  );

  return (
    <div className="min-h-screen bg-[#0B1120]">
      {/* Header */}
      <header className="border-b border-white/5 bg-[#0B1120]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">
              <span className="text-[#FB7299]">B站</span>动漫弹幕分析
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              弹幕文化研究所 - 深度洞察用户兴趣与情感
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              已分析 {animeData.length} 部动漫
            </div>
            <div className="font-mono">
              共 {formatNumber(totalDanmaku)} 条弹幕
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Video Cards */}
        <section>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {animeData.map((anime, i) => (
              <VideoCard
                key={anime.videoInfo.bvid}
                videoInfo={anime.videoInfo}
                danmakuCount={anime.danmakuList.length}
                color={ANIME_COLORS[i % ANIME_COLORS.length]}
                index={i}
              />
            ))}
          </div>
        </section>

        {/* Charts Row 1: Frequency + Heatmap */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <FrequencyChart data={danmakuFrequency} animeData={animeData} />
          <Heatmap data={heatmap} />
        </section>

        {/* Charts Row 2: Word Frequency + Sentiment */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <WordFrequencyChart
            data={globalWordFrequency}
            title="全局高频词汇 TOP15"
          />
          <SentimentChart sentiment={sentiment} animeData={animeData} />
        </section>

        {/* Per-video word frequency tabs */}
        <section>
          <Card className="glass-card border-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#A78BFA]" />
                各动漫高频词汇对比
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                {animeData.map((anime, i) => {
                  const wf = wordFrequency[anime.videoInfo.bvid] || [];
                  return (
                    <div key={anime.videoInfo.bvid} className="space-y-2">
                      <h4
                        className="text-sm font-semibold truncate"
                        style={{ color: ANIME_COLORS[i] }}
                        title={anime.videoInfo.title}
                      >
                        {anime.videoInfo.title.length > 12
                          ? anime.videoInfo.title.substring(0, 12) + "..."
                          : anime.videoInfo.title}
                      </h4>
                      <div className="space-y-1">
                        {wf.slice(0, 10).map((item, j) => (
                          <div
                            key={j}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="text-slate-300">{item.word}</span>
                            <div className="flex items-center gap-2">
                              <div
                                className="h-1.5 rounded-full"
                                style={{
                                  width: `${Math.min(60, (item.count / (wf[0]?.count || 1)) * 60)}px`,
                                  backgroundColor:
                                    ANIME_COLORS[i] + "80",
                                }}
                              />
                              <span className="font-mono text-muted-foreground w-8 text-right">
                                {item.count}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* AI Analysis */}
        <section>
          <AIAnalysisPanel
            animeData={animeData}
            sentiment={sentiment}
            globalWordFrequency={globalWordFrequency}
            danmakuFrequency={danmakuFrequency}
          />
        </section>

        {/* Footer */}
        <footer className="text-center text-xs text-muted-foreground py-6 border-t border-white/5">
          B站动漫弹幕分析 | 数据来源: Bilibili API | AI 分析: 豆包大模型
        </footer>
      </main>
    </div>
  );
}
