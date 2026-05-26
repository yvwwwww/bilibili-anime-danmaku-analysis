/**
 * Chinese Text Analyzer
 * Provides sentiment analysis and word frequency extraction for danmaku
 */

// Positive sentiment keywords commonly used in anime danmaku
const POSITIVE_WORDS = new Set([
  "好看",
  "感动",
  "厉害",
  "帅",
  "美",
  "可爱",
  "泪目",
  "燃",
  "精彩",
  "喜欢",
  "爱了",
  "绝了",
  "牛",
  "强",
  "神作",
  "满分",
  "优秀",
  "完美",
  "震撼",
  "惊艳",
  "哭了",
  "笑死",
  "哈哈",
  "好好看",
  "太棒了",
  "太强了",
  "催泪",
  "热血",
  "治愈",
  "温暖",
  "心动",
  "名场面",
  "高潮",
  "巅峰",
  "炸裂",
  "爆燃",
  "太帅了",
  "太好看了",
  "绝美",
  "漂亮",
  "酷",
  "酷炫",
  "真香",
  "舒服",
  "感动哭",
  "yyds",
  "永远的神",
  "落泪",
  "泪奔",
  "泪流满面",
  "好家伙",
  "爷青回",
  "爷青结",
  "破防",
  "暴击",
  "妙啊",
  "惊艳到",
  "卧槽",
  "牛逼",
  "nb",
  "冲",
  "给力",
  "良心",
  "赞",
  "好评",
  "追了",
  "入股不亏",
  "上头",
  "入坑",
  "宝藏",
]);

// Negative sentiment keywords
const NEGATIVE_WORDS = new Set([
  "烂",
  "差",
  "失望",
  "无聊",
  "恶心",
  "垃圾",
  "弃了",
  "恶心",
  "难受",
  "恶心心",
  "劝退",
  "无聊透顶",
  "浪费时间",
  "辣鸡",
  "弃坑",
  "水",
  "注水",
  "拖沓",
  "看不下去",
  "差劲",
  "拉胯",
  "翻车",
  "崩了",
  "作画崩坏",
  "崩坏",
  "离谱",
  "无语",
  "迷惑",
  "降智",
  "不合理",
  "毒点",
  "暴死",
  "惨",
  "可怜",
  "心痛",
  "悲伤",
  "虐",
  "刀",
  "发刀",
  "刀了",
]);

// Chinese stop words
const STOP_WORDS = new Set([
  "的",
  "了",
  "是",
  "在",
  "我",
  "有",
  "和",
  "就",
  "不",
  "人",
  "都",
  "一",
  "一个",
  "上",
  "也",
  "很",
  "到",
  "说",
  "要",
  "去",
  "你",
  "会",
  "着",
  "没有",
  "看",
  "好",
  "自己",
  "这",
  "他",
  "她",
  "它",
  "什么",
  "那",
  "这个",
  "那个",
  "啊",
  "吗",
  "呢",
  "吧",
  "哦",
  "嗯",
  "哈",
  "么",
  "啦",
  "呀",
  "嘛",
  "哪",
  "谁",
  "怎么",
  "为什么",
  "多",
  "少",
  "些",
  "每",
  "各",
  "该",
  "此",
  "其",
  "或",
  "及",
  "等",
  "但",
  "而",
  "与",
  "则",
  "已",
  "于",
  "从",
  "对",
  "被",
  "把",
  "让",
  "给",
  "向",
  "比",
  "以",
  "之",
  "过",
  "来",
  "还",
  "时",
  "后",
  "前",
  "里",
  "中",
  "下",
  "能",
  "可以",
  "得",
  "地",
  "所",
  "所以",
  "因为",
  "如果",
  "虽然",
  "但是",
  "然后",
  "不过",
  "只是",
  "而且",
  "或者",
  "既",
  "又",
  "再",
  "更",
  "最",
  "太",
  "真",
  "真的",
  "是吧",
  "是不是",
  "那种",
  "这种",
  "那种",
  "那种",
  "不是",
  "就是",
  "还是",
  "又",
  "又了",
  "了了",
]);

export interface SentimentResult {
  positive: number;
  negative: number;
  neutral: number;
  total: number;
  details: {
    positive: string[];
    negative: string[];
  };
}

export interface WordFrequencyItem {
  word: string;
  count: number;
}

/**
 * Simple Chinese text segmentation using n-gram and regex approach
 */
function segmentText(text: string): string[] {
  const words: string[] = [];

  // Extract emoji-like patterns and special terms first
  const emojiPattern = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
  const emojis = text.match(emojiPattern);
  if (emojis) words.push(...emojis);

  // Remove emojis and special chars for further processing
  let cleanText = text.replace(emojiPattern, " ");
  cleanText = cleanText.replace(/[^\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ffa-zA-Z0-9]/g, " ");

  // Extract 2-4 character Chinese word groups
  const segments = cleanText.split(/\s+/).filter(Boolean);
  for (const segment of segments) {
    // For Chinese text, extract 2-4 character combinations
    const chineseChars = segment.match(/[\u4e00-\u9fff]+/g);
    if (chineseChars) {
      for (const chunk of chineseChars) {
        if (chunk.length <= 4 && chunk.length >= 2) {
          words.push(chunk);
        } else if (chunk.length > 4) {
          // Sliding window for longer text
          for (let len = 2; len <= 4; len++) {
            for (let i = 0; i <= chunk.length - len; i++) {
              words.push(chunk.substring(i, i + len));
            }
          }
        }
      }
    }

    // For alphanumeric terms
    const alphaNum = segment.match(/[a-zA-Z0-9]+/g);
    if (alphaNum) {
      words.push(...alphaNum.filter((w) => w.length >= 2));
    }
  }

  return words;
}

/**
 * Analyze sentiment of danmaku text
 */
export function analyzeSentiment(
  danmakuList: { content: string }[]
): SentimentResult {
  let positive = 0;
  let negative = 0;
  let neutral = 0;
  const positiveWords: string[] = [];
  const negativeWords: string[] = [];

  for (const dm of danmakuList) {
    const text = dm.content;
    let hasPositive = false;
    let hasNegative = false;

    // Check for positive keywords
    for (const word of POSITIVE_WORDS) {
      if (text.includes(word)) {
        hasPositive = true;
        positiveWords.push(word);
      }
    }

    // Check for negative keywords
    for (const word of NEGATIVE_WORDS) {
      if (text.includes(word)) {
        hasNegative = true;
        negativeWords.push(word);
      }
    }

    if (hasPositive && !hasNegative) {
      positive++;
    } else if (hasNegative && !hasPositive) {
      negative++;
    } else if (hasPositive && hasNegative) {
      neutral++; // mixed sentiment counts as neutral
    } else {
      neutral++;
    }
  }

  return {
    positive,
    negative,
    neutral,
    total: danmakuList.length,
    details: {
      positive: positiveWords,
      negative: negativeWords,
    },
  };
}

/**
 * Extract word frequency from danmaku
 */
export function extractWordFrequency(
  danmakuList: { content: string }[],
  topN: number = 50
): WordFrequencyItem[] {
  const freqMap = new Map<string, number>();

  for (const dm of danmakuList) {
    const words = segmentText(dm.content);
    for (const word of words) {
      if (STOP_WORDS.has(word)) continue;
      if (word.length < 2) continue;
      freqMap.set(word, (freqMap.get(word) || 0) + 1);
    }
  }

  return Array.from(freqMap.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, topN);
}

/**
 * Compute danmaku frequency distribution along video timeline
 * Returns array of { timeBin, count } for charting
 */
export function computeDanmakuFrequency(
  danmakuList: { time: number }[],
  videoDuration: number,
  binSize: number = 10 // seconds per bin
): { timeBin: number; timeLabel: string; count: number }[] {
  const bins = Math.ceil(videoDuration / binSize);
  const result: { timeBin: number; timeLabel: string; count: number }[] = [];

  for (let i = 0; i < bins; i++) {
    const startSec = i * binSize;
    result.push({
      timeBin: startSec,
      timeLabel: formatTime(startSec),
      count: 0,
    });
  }

  for (const dm of danmakuList) {
    const binIndex = Math.min(Math.floor(dm.time / binSize), bins - 1);
    if (binIndex >= 0 && binIndex < result.length) {
      result[binIndex].count++;
    }
  }

  return result;
}

/**
 * Compute heatmap data: danmaku density by time segment and video
 */
export function computeHeatmapData(
  animeDataList: {
    videoInfo: { title: string; duration: number };
    danmakuList: { time: number }[];
  }[],
  binSize: number = 30 // 30 second bins for heatmap
): {
  timeLabels: string[];
  videoLabels: string[];
  matrix: number[][];
} {
  // Find max duration across all videos
  const maxDuration = Math.max(
    ...animeDataList.map((a) => a.videoInfo.duration)
  );
  const bins = Math.ceil(maxDuration / binSize);

  const timeLabels: string[] = [];
  for (let i = 0; i < bins; i++) {
    timeLabels.push(formatTime(i * binSize));
  }

  const videoLabels = animeDataList.map((a) =>
    a.videoInfo.title.length > 15
      ? a.videoInfo.title.substring(0, 15) + "..."
      : a.videoInfo.title
  );

  const matrix: number[][] = [];
  for (let v = 0; v < animeDataList.length; v++) {
    const row: number[] = new Array(bins).fill(0);
    for (const dm of animeDataList[v].danmakuList) {
      const binIndex = Math.min(Math.floor(dm.time / binSize), bins - 1);
      if (binIndex >= 0 && binIndex < bins) {
        row[binIndex]++;
      }
    }
    matrix.push(row);
  }

  return { timeLabels, videoLabels, matrix };
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
