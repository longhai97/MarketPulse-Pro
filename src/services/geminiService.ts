import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface AssetInsight {
  summary: string;
  sentimentScore: number; // -1 to 1
  keyEvents: { time: string; event: string; impact: string; source: string }[];
  sources: { title: string; url: string }[];
  priceTrend: { time: string; value: number }[];
  volumeData: { timeframe: string; buy: number; sell: number }[];
  volumeSource: string;
  tradingViewSymbol: string;
  xInsights: {
    sentiment: string;
    topDiscussions: string[];
    trendingHashtags: string[];
  };
}

export async function getAssetInsights(assetName: string, lang: string = 'en'): Promise<AssetInsight> {
  const langMap: Record<string, string> = {
    'en': 'English',
    'vi': 'Vietnamese',
    'zh': 'Chinese'
  };

  const language = langMap[lang] || 'English';

  const prompt = `Analyze the asset "${assetName}" based on global news, market data, and social media (specifically X/Twitter) from the last 24 hours. 
  
  Provide the following in ${language}:
  1. A comprehensive market summary. DO NOT include any URLs or links in the text.
  2. A sentiment score (-1 to 1).
  3. Exactly 5 key events with impact and the specific news source name for each (e.g., Reuters, Bloomberg, CoinDesk). DO NOT include any URLs or links.
  4. Simulated price trend (5-10 points).
  5. Simulated buy/sell volume for "24h", "12h", "4h", "1h" based on current exchange trends.
  6. The likely primary source of this volume data (e.g., Binance, Coinbase, NYSE).
  7. The most accurate TradingView symbol for this asset (e.g., "BINANCE:BTCUSDT" for Bitcoin, "NASDAQ:AAPL" for Apple, "FX:EURUSD" for Euro).
  8. Insights from X (Twitter): overall sentiment on X, top 3 discussion points, and trending hashtags.

  Include the source names for the news found in a separate list.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          sentimentScore: { type: Type.NUMBER },
          keyEvents: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING },
                event: { type: Type.STRING },
                impact: { type: Type.STRING },
                source: { type: Type.STRING },
              },
              required: ["time", "event", "impact", "source"],
            },
          },
          priceTrend: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING },
                value: { type: Type.NUMBER },
              },
              required: ["time", "value"],
            },
          },
          volumeData: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timeframe: { type: Type.STRING },
                buy: { type: Type.NUMBER },
                sell: { type: Type.NUMBER },
              },
              required: ["timeframe", "buy", "sell"],
            },
          },
          volumeSource: { type: Type.STRING },
          tradingViewSymbol: { type: Type.STRING },
          xInsights: {
            type: Type.OBJECT,
            properties: {
              sentiment: { type: Type.STRING },
              topDiscussions: { type: Type.ARRAY, items: { type: Type.STRING } },
              trendingHashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["sentiment", "topDiscussions", "trendingHashtags"],
          },
        },
        required: ["summary", "sentimentScore", "keyEvents", "priceTrend", "volumeData", "volumeSource", "tradingViewSymbol", "xInsights"],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("The AI returned an empty response. Please try again.");
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    console.error("Failed to parse AI response:", text);
    throw new Error("Failed to process the market data. Please try again.");
  }
  
  // Extract sources from grounding metadata
  const sources: { title: string; url: string }[] = [];
  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (groundingChunks) {
    groundingChunks.forEach((chunk: any) => {
      if (chunk.web) {
        sources.push({
          title: chunk.web.title || "Source",
          url: chunk.web.uri,
        });
      }
    });
  }

  return { ...data, sources };
}
