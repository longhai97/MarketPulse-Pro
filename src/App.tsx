/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Search, TrendingUp, TrendingDown, Info, Loader2, BarChart3, Twitter, RefreshCw, Clock } from 'lucide-react';
import { 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
  XAxis,
  YAxis
} from 'recharts';
import Markdown from 'react-markdown';
import { getAssetInsights, AssetInsight } from './services/geminiService';
import { cn } from './lib/utils';
import { translations, Language } from './constants';

type TabType = 'market' | 'social';

const TradingViewWidget = React.memo(({ symbol }: { symbol: string }) => {
  // Encode symbol for URL
  const encodedSymbol = encodeURIComponent(symbol);
  // Using the standard TradingView embed URL which is more stable in iframes
  const url = `https://www.tradingview.com/widgetembed/?symbol=${encodedSymbol}&interval=D&hidesidetoolbar=1&hidetoptoolbar=1&symboledit=1&saveimage=1&toolbarbg=f1f3f6&studies=%5B%5D&theme=dark&style=1&timezone=Etc/UTC&studies_overrides=%7B%7D&overrides=%7B%7D&enabled_features=%5B%5D&disabled_features=%5B%5D&locale=en`;

  return (
    <iframe
      title={`TradingView Chart for ${symbol}`}
      src={url}
      className="w-full h-full border-none"
      allowFullScreen
      referrerPolicy="no-referrer"
    />
  );
});

TradingViewWidget.displayName = 'TradingViewWidget';

export default function App() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AssetInsight | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<TabType>('market');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState(60);
  const [isTranslating, setIsTranslating] = useState(false);
  const langRef = React.useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const t = translations[lang];

  const fetchData = useCallback(async (isAuto = false, langOverride?: Language) => {
    if (!query.trim()) return;
    if (!isAuto) setLoading(true);
    
    const currentLang = langOverride || langRef.current;
    const currentT = translations[currentLang];
    
    setError(null);
    try {
      const insights = await getAssetInsights(query, currentLang);
      setData(insights);
      setLastUpdated(new Date());
      setCountdown(60);
    } catch (err) {
      console.error(err);
      if (!isAuto) setError(currentT.error);
    } finally {
      if (!isAuto) setLoading(false);
    }
  }, [query]); // Removed lang dependency to prevent re-creation on lang change

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  // Real-time updates simulation
  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (autoRefresh && query && data) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            fetchData(true);
            return 60;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      setCountdown(60);
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [autoRefresh, query, data, fetchData]);

  const toggleLanguage = async (newLang: Language) => {
    if (newLang === lang) return;
    setLang(newLang);
    if (data && query) {
      // Use background fetch (isAuto = true) to avoid showing the full-page loading spinner
      // This prevents the UI from "reloading" to a blank loading state
      setIsTranslating(true);
      await fetchData(true, newLang);
      setIsTranslating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-orange-500/30">
      {/* Header / Search */}
      <header className="border-b border-white/10 bg-black/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-black" />
              </div>
              <h1 className="text-xl font-bold tracking-tight">{t.appName}</h1>
            </div>

            {/* Language Switcher */}
            <div className="flex items-center bg-white/5 rounded-full p-1 border border-white/10">
              {(['en', 'vi', 'zh'] as Language[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => toggleLanguage(l)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-medium transition-all",
                    lang === l ? "bg-orange-500 text-black" : "text-white/50 hover:text-white"
                  )}
                >
                  {l === 'en' ? 'EN' : l === 'vi' ? 'VI' : 'ZH'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 w-full max-w-xl">
            <form onSubmit={handleSearch} className="relative flex-1">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-white/5 border border-white/10 rounded-full py-2.5 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all placeholder:text-white/30"
              />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/30" />
              <button 
                type="submit"
                disabled={loading}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-orange-500 hover:bg-orange-400 text-black font-semibold px-4 py-1 rounded-full text-sm transition-colors disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t.analyze}
              </button>
            </form>

            {/* Auto Refresh Toggle */}
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-full border transition-all text-xs font-bold uppercase tracking-wider",
                autoRefresh 
                  ? "bg-orange-500/10 border-orange-500 text-orange-500" 
                  : "bg-white/5 border-white/10 text-white/30 hover:text-white/60"
              )}
            >
              <RefreshCw className={cn("w-4 h-4", autoRefresh && "animate-spin")} />
              <span className="hidden sm:inline">{t.autoRefresh}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {!data && !loading && !error && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mb-6 border border-white/10">
              <Search className="w-10 h-10 text-white/20" />
            </div>
            <h2 className="text-3xl font-bold mb-2">{t.emptyTitle}</h2>
            <p className="text-white/50 max-w-md">
              {t.emptyDesc}
            </p>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-12 h-12 text-orange-500 animate-spin mb-4" />
            <p className="text-white/50 animate-pulse">{t.loading}</p>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-xl text-center">
            {error}
          </div>
        )}

        {data && !loading && (
          <div className="relative">
            {isTranslating && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0a0a0a]/60 backdrop-blur-sm rounded-2xl border border-orange-500/20">
                <div className="flex flex-col items-center bg-black/80 p-6 rounded-2xl border border-white/10 shadow-2xl">
                  <Loader2 className="w-8 h-8 text-orange-500 animate-spin mb-3" />
                  <p className="text-sm font-medium text-white/70 animate-pulse">
                    {t.loading}
                  </p>
                </div>
              </div>
            )}
            <div className={cn("space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700", isTranslating && "opacity-50 pointer-events-none")}>
              {/* Status Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between bg-white/5 border border-white/10 rounded-2xl p-4 gap-4">
              <div className="flex flex-wrap items-center gap-4 md:gap-6">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
                  <Clock className="w-4 h-4" />
                  {t.lastUpdated}: {lastUpdated?.toLocaleTimeString()}
                </div>
                {autoRefresh && (
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-orange-500">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    {t.nextRefresh}: {countdown}{t.seconds}
                  </div>
                )}
              </div>
              
              {/* Tabs */}
              <div className="flex items-center bg-black/40 rounded-xl p-1 border border-white/5">
                <button
                  onClick={() => setActiveTab('market')}
                  className={cn(
                    "px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2",
                    activeTab === 'market' ? "bg-white/10 text-orange-500" : "text-white/40 hover:text-white"
                  )}
                >
                  <BarChart3 className="w-4 h-4" />
                  {t.marketTab}
                </button>
                <button
                  onClick={() => setActiveTab('social')}
                  className={cn(
                    "px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2",
                    activeTab === 'social' ? "bg-white/10 text-blue-400" : "text-white/40 hover:text-white"
                  )}
                >
                  <Twitter className="w-4 h-4" />
                  {t.socialTab}
                </button>
              </div>
            </div>

            {activeTab === 'market' ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column: Summary & Stats */}
                <div className="lg:col-span-2 space-y-6">
                  {/* Sentiment Card */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider">{t.sentimentScore}</h3>
                        <Info className="w-4 h-4 text-white/30" />
                      </div>
                      <div className="flex items-end gap-3">
                        <span className={cn(
                          "text-5xl font-bold",
                          data.sentimentScore > 0 ? "text-green-400" : data.sentimentScore < 0 ? "text-red-400" : "text-white"
                        )}>
                          {(data.sentimentScore * 100).toFixed(0)}%
                        </span>
                        <div className="mb-2">
                          {data.sentimentScore > 0 ? (
                            <TrendingUp className="w-6 h-6 text-green-400" />
                          ) : (
                            <TrendingDown className="w-6 h-6 text-red-400" />
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-white/40 mt-2">
                        {t.sentimentDesc}
                      </p>
                    </div>

                    <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                      <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider mb-4">{t.marketOutlook}</h3>
                      <div className="text-lg font-medium">
                        {data.sentimentScore > 0.3 ? t.outlookStrongBull : 
                         data.sentimentScore > 0 ? t.outlookBull :
                         data.sentimentScore > -0.3 ? t.outlookNeutral : t.outlookBear}
                      </div>
                      <div className="w-full bg-white/10 h-2 rounded-full mt-4 overflow-hidden">
                        <div 
                          className={cn(
                            "h-full transition-all duration-1000",
                            data.sentimentScore > 0 ? "bg-green-500" : "bg-red-500"
                          )}
                          style={{ width: `${Math.abs(data.sentimentScore) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Chart Card */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                      <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider">{t.trendTitle}</h3>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-orange-500 bg-orange-500/10 px-2 py-1 rounded">
                        Real-time TradingView
                      </div>
                    </div>

                    <div className="h-[450px] w-full rounded-xl overflow-hidden border border-white/5">
                      <TradingViewWidget symbol={data.tradingViewSymbol} />
                    </div>
                  </div>

                  {/* Summary Section */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-8 relative overflow-hidden group hover:border-orange-500/30 transition-colors duration-500">
                    <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-orange-500 to-orange-500/0 opacity-50" />
                    <div className="absolute -right-24 -top-24 w-48 h-48 bg-orange-500/5 blur-[100px] rounded-full group-hover:bg-orange-500/10 transition-colors duration-500" />
                    
                    <h3 className="text-xl font-bold mb-6 flex items-center gap-2 relative z-10">
                      <Info className="w-5 h-5 text-orange-500" />
                      {t.summaryTitle}
                    </h3>
                    <div className="prose prose-invert max-w-none prose-p:text-white/80 prose-p:leading-relaxed prose-strong:text-orange-400 prose-headings:text-white relative z-10">
                      <Markdown>{data.summary}</Markdown>
                    </div>
                    
                    {/* Sources List (Names only) */}
                    <div className="mt-8 pt-6 border-t border-white/5 relative z-10">
                      <h4 className="text-xs font-bold uppercase tracking-widest text-white/30 mb-4">{t.sourcesTitle}</h4>
                      <div className="flex flex-wrap gap-x-4 gap-y-2">
                        {data.sources.map((s, i) => (
                          <span key={i} className="text-xs text-white/40 hover:text-white/70 transition-colors cursor-default">{s.title}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Volume Chart Card */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider flex items-center gap-2">
                        <BarChart3 className="w-4 h-4" />
                        {t.volumeTitle}
                      </h3>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                        {t.volumeSource}: <span className="text-orange-500">{data.volumeSource}</span>
                      </div>
                    </div>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.volumeData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                          <XAxis dataKey="timeframe" stroke="#ffffff40" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis stroke="#ffffff40" fontSize={12} tickLine={false} axisLine={false} />
                          <Tooltip cursor={{ fill: '#ffffff05' }} contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #ffffff20', borderRadius: '8px' }} />
                          <Legend verticalAlign="top" align="right" height={36} />
                          <Bar dataKey="buy" name={t.buy} fill="#22c55e" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="sell" name={t.sell} fill="#ef4444" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Right Column: Events */}
                <div className="space-y-6">
                  {/* Key Events */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider mb-6 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4" />
                        {t.eventsTitle}
                      </div>
                      <span className="text-[10px] text-white/20 font-bold uppercase tracking-widest">Max 5</span>
                    </h3>
                    <div className="space-y-6">
                      {data.keyEvents.slice(0, 5).map((event, i) => (
                        <div key={i} className="relative pl-6 border-l border-white/10 group">
                          <div className="absolute left-[-5px] top-0 w-2.5 h-2.5 rounded-full bg-orange-500 group-hover:scale-125 transition-transform" />
                          <div className="flex items-center justify-between mb-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-white/30">{event.time}</div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-500/60 bg-orange-500/5 px-1.5 py-0.5 rounded border border-orange-500/10">
                              {event.source}
                            </div>
                          </div>
                          <div className="font-medium text-sm mb-1 leading-snug">{event.event}</div>
                          <div className="text-xs text-white/50 italic leading-relaxed">{event.impact}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Social Tab Content */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="lg:col-span-2 space-y-6">
                  {/* X Sentiment Card */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
                        <Twitter className="w-6 h-6 text-blue-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold uppercase tracking-widest text-white/40">{t.xSentiment}</h3>
                        <p className="text-xl font-bold">{data.xInsights.sentiment}</p>
                      </div>
                    </div>
                    
                    <div className="space-y-8">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-white/30 mb-4 flex items-center gap-2">
                          <Info className="w-4 h-4" />
                          {t.topDiscussions}
                        </h4>
                        <div className="grid grid-cols-1 gap-3">
                          {data.xInsights.topDiscussions.map((disc, i) => (
                            <div key={i} className="bg-white/5 border border-white/5 p-4 rounded-xl text-sm text-white/70 leading-relaxed">
                              {disc}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Trending Hashtags */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider mb-6 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4" />
                      {t.trendingHashtags}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {data.xInsights.trendingHashtags.map((tag, i) => (
                        <span key={i} className="bg-blue-500/10 text-blue-400 px-3 py-1.5 rounded-lg text-xs font-bold border border-blue-500/20">
                          #{tag.replace('#', '')}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          </div>
        )}
      </main>

      <footer className="border-t border-white/5 py-12 mt-12">
        <div className="max-w-7xl mx-auto px-4 text-center text-white/20 text-sm">
          <p>{t.footer}</p>
          <p className="mt-2 text-[10px] uppercase tracking-widest">{t.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
