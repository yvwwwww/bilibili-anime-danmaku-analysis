import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils, Message } from "coze-coding-dev-sdk";

export const dynamic = "force-dynamic";

interface SentimentData {
  positive: number;
  negative: number;
  neutral: number;
  total: number;
  details: { positive: string[]; negative: string[] };
}

interface WordFreqItem {
  word: string;
  count: number;
}

interface AnalysisInput {
  danmakuSummary: string;
  videoTitles: string[];
  sentiment: Record<string, SentimentData>;
  globalWordFrequency: WordFreqItem[];
  danmakuFrequency: Record<string, { timeBin: number; timeLabel: string; count: number }[]>;
  animeData: { videoInfo: { title: string; bvid: string; stat: { view: number; like: number; danmaku: number }; duration: number }; danmakuList: { time: number; content: string }[] }[];
}

/**
 * Generate rule-based analysis when LLM is unavailable
 */
function generateRuleBasedAnalysis(input: AnalysisInput): string {
  const { animeData, sentiment, globalWordFrequency } = input;

  let analysis = "";

  // 1. Core Interest Focus
  analysis += "## 一、核心兴趣焦点\n\n";
  const topWords = globalWordFrequency.slice(0, 20);
  const characterWords = topWords.filter(w =>
    ["艾伦", "三笠", "利威尔", "兵长", "炭治郎", "禰豆子", "阿尼亚", "劳埃德", "辉夜", "白银", "芙莉莲", "费伦", "欣美尔"].some(name => w.word.includes(name))
  );
  const emotionWords = topWords.filter(w =>
    ["燃", "泪", "哭", "笑", "感动", "帅", "可爱", "震撼", "心疼"].some(e => w.word.includes(e))
  );
  const actionWords = topWords.filter(w =>
    ["塔塔开", "战斗", "变身", "出击", "斩"].some(a => w.word.includes(a))
  );

  if (characterWords.length > 0) {
    analysis += `角色关注度极高：${characterWords.map(w => `「${w.word}」(${w.count}次)`).join("、")}——用户对特定角色有强烈情感投射，角色魅力是核心驱动力。\n\n`;
  }
  if (actionWords.length > 0) {
    analysis += `战斗场景引发热议：${actionWords.map(w => `「${w.word}」(${w.count}次)`).join("、")}——热血战斗是弹幕讨论的核心触发点，高燃场面引发群体性情绪共鸣。\n\n`;
  }

  // 2. Emotional Resonance Points
  analysis += "## 二、情感共鸣点\n\n";
  const totalPositive = Object.values(sentiment).reduce((s, v) => s + v.positive, 0);
  const totalNegative = Object.values(sentiment).reduce((s, v) => s + v.negative, 0);
  const totalNeutral = Object.values(sentiment).reduce((s, v) => s + v.neutral, 0);
  const totalAll = totalPositive + totalNegative + totalNeutral;

  if (totalAll > 0) {
    const posPct = ((totalPositive / totalAll) * 100).toFixed(1);
    const negPct = ((totalNegative / totalAll) * 100).toFixed(1);
    analysis += `整体情感倾向：正面 ${posPct}%，负面 ${negPct}%，中性 ${(100 - parseFloat(posPct) - parseFloat(negPct)).toFixed(1)}%\n\n`;

    // Per-video analysis
    for (const anime of animeData) {
      const s = sentiment[anime.videoInfo.bvid];
      if (!s) continue;
      const ratio = s.total > 0 ? ((s.positive / s.total) * 100).toFixed(1) : "0";
      const topPositive = getTopKeywords(s.details.positive, 3);
      const topNegative = getTopKeywords(s.details.negative, 3);

      analysis += `**${anime.videoInfo.title.substring(0, 25)}**\n`;
      analysis += `- 正面情绪占比 ${ratio}%，主要关键词：${topPositive.join("、") || "无显著"}\n`;
      if (topNegative.length > 0) {
        analysis += `- 负面情绪关键词：${topNegative.join("、")}\n`;
      }
      analysis += "\n";
    }
  }

  // 3. Interaction Behavior
  analysis += "## 三、互动行为特征\n\n";
  for (const anime of animeData) {
    const freq = input.danmakuFrequency[anime.videoInfo.bvid];
    if (!freq || freq.length === 0) continue;

    const peak = freq.reduce((max, f) => f.count > max.count ? f : max, freq[0]);
    const avgDmPerMin = anime.danmakuList.length / (anime.videoInfo.duration / 60);
    const title = anime.videoInfo.title.substring(0, 25);

    analysis += `**${title}**\n`;
    analysis += `- 弹幕密度：${avgDmPerMin.toFixed(1)}条/分钟\n`;
    analysis += `- 弹幕高峰：${peak.timeLabel}（${peak.count}条）——可能是名场面或高潮桥段\n\n`;
  }

  // 4. Cross-work Comparison
  analysis += "## 四、跨作品对比\n\n";
  const sortedByDanmaku = [...animeData].sort(
    (a, b) => b.danmakuList.length - a.danmakuList.length
  );
  const sortedByViews = [...animeData].sort(
    (a, b) => b.videoInfo.stat.view - a.videoInfo.stat.view
  );
  analysis += `- 弹幕最活跃：${sortedByDanmaku[0].videoInfo.title.substring(0, 25)}（${sortedByDanmaku[0].danmakuList.length}条）\n`;
  analysis += `- 播放量最高：${sortedByViews[0].videoInfo.title.substring(0, 25)}（${formatNum(sortedByViews[0].videoInfo.stat.view)}次）\n\n`;
  analysis += "高播放量不等于高弹幕密度——部分用户选择安静观看，部分则积极互动。弹幕密度反映的是内容的「讨论诱发度」而非单纯的受欢迎程度。\n\n";

  // 5. Cultural Phenomena
  analysis += "## 五、亚文化特征\n\n";
  const memeWords = topWords.filter(w =>
    ["塔塔开", "永远的神", "yyds", "爷青回", "破防", "名场面", "绝了", "卧槽", "牛", "冲"].some(m => w.word.includes(m))
  );
  if (memeWords.length > 0) {
    analysis += `弹幕梗文化显著：${memeWords.map(w => `「${w.word}」(${w.count}次)`).join("、")}——这些流行语是弹幕文化的标志，体现了用户的群体归属感和表达欲。\n\n`;
  }

  const repeatWords = topWords.filter(w => w.word.match(/^(啊|哈|哦|呜|哇){2,}$/));
  if (repeatWords.length > 0) {
    const totalRepeat = repeatWords.reduce((s, w) => s + w.count, 0);
    analysis += `情绪性重复词大量出现：${repeatWords.map(w => `「${w.word}」(${w.count})`).join("、")}——共${totalRepeat}次，表明用户倾向于用重复感叹来表达强烈情绪，这是弹幕「即时共鸣」机制的体现。\n\n`;
  }

  analysis += "## 总结\n\n";
  analysis += "从弹幕数据看，B站动漫观众的兴趣焦点集中在**角色魅力**和**战斗名场面**上。";
  analysis += "弹幕不仅是评论工具，更是一种**集体情绪共振**的社交仪式——用户通过同步发送弹幕来确认「我们在一起看」。";
  analysis += "高频梗词和情绪性重复词的出现，印证了弹幕社区的**亚文化身份认同**。";

  return analysis;
}

function getTopKeywords(words: string[], topN: number): string[] {
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([w]) => w);
}

function formatNum(num: number): string {
  if (num >= 10000) return (num / 10000).toFixed(1) + "万";
  return num.toString();
}

export async function POST(request: NextRequest) {
  try {
    const input = (await request.json()) as AnalysisInput;

    // Try LLM first, fallback to rule-based analysis
    try {
      const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
      const config = new Config();
      const client = new LLMClient(config, customHeaders);

      const systemPrompt = `你是一位专业的动漫文化分析师，擅长从B站弹幕数据中洞察用户行为和兴趣偏好。你的分析应该：
1. 基于数据事实，避免主观臆断
2. 使用生动的语言，但保持专业性
3. 指出具体的兴趣焦点和情感倾向
4. 对比不同动漫间的差异
5. 给出有洞察力的结论`;

      const userPrompt = `请对以下5部B站动漫的弹幕数据进行深度分析，解释用户兴趣焦点：

## 分析的动漫作品
${input.videoTitles.map((t, i) => `${i + 1}. ${t}`).join("\n")}

## 弹幕数据摘要
${input.danmakuSummary}

请从以下维度分析用户兴趣焦点：
1. **核心兴趣焦点**：用户最关注的内容主题是什么？
2. **情感共鸣点**：哪些内容引发了最强烈的情感反应？
3. **互动行为特征**：弹幕的发送节奏和密度说明了什么？
4. **跨作品对比**：不同动漫间用户关注点的差异反映了什么偏好？
5. **文化现象**：从弹幕中能看到哪些亚文化特征？`;

      const messages: Message[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ];

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            const llmStream = client.stream(messages, {
              model: "doubao-seed-2-0-mini-260215",
              temperature: 0.7,
            });

            for await (const chunk of llmStream) {
              if (chunk.content) {
                const text = chunk.content.toString();
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ content: text })}\n\n`)
                );
              }
            }

            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`)
            );
            controller.close();
          } catch (llmErr) {
            console.error("LLM failed, using fallback:", llmErr);
            // Fallback: send rule-based analysis as a single chunk
            const fallbackAnalysis = generateRuleBasedAnalysis(input);
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content: fallbackAnalysis, fallback: true })}\n\n`)
            );
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`)
            );
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    } catch {
      // LLM setup failed, use rule-based analysis directly
      const fallbackAnalysis = generateRuleBasedAnalysis(input);

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ content: fallbackAnalysis, fallback: true })}\n\n`)
          );
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`)
          );
          controller.close();
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }
  } catch (error) {
    console.error("Analyze API error:", error);
    return NextResponse.json(
      { error: "分析失败", detail: String(error) },
      { status: 500 }
    );
  }
}
