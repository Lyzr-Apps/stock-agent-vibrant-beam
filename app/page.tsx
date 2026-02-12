'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Loader2 } from 'lucide-react'
import {
  FaChartLine,
  FaSearch,
  FaCog,
  FaBookmark,
  FaTachometerAlt,
  FaCalendar,
  FaEnvelope,
  FaPlay,
  FaPause,
  FaCheckCircle,
  FaTimesCircle,
  FaTrendingUp,
  FaTrendingDown,
  FaShieldAlt,
  FaDollarSign,
  FaIndustry,
  FaChartBar,
  FaExclamationTriangle,
  FaLightbulb,
  FaStar,
  FaClock
} from 'react-icons/fa'
import { getScheduleStatus, pauseSchedule, resumeSchedule, getRunHistory, runScheduleNow, cronToHuman } from '@/lib/scheduler'

const THEME_VARS = {
  '--background': '35 29% 95%',
  '--foreground': '30 22% 14%',
  '--card': '35 29% 92%',
  '--card-foreground': '30 22% 14%',
  '--popover': '35 29% 90%',
  '--popover-foreground': '30 22% 14%',
  '--primary': '27 61% 26%',
  '--primary-foreground': '35 29% 98%',
  '--secondary': '35 20% 88%',
  '--secondary-foreground': '30 22% 18%',
  '--accent': '43 75% 38%',
  '--accent-foreground': '35 29% 98%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '0 0% 98%',
  '--muted': '35 15% 85%',
  '--muted-foreground': '30 20% 45%',
  '--border': '27 61% 26%',
  '--input': '35 15% 75%',
  '--ring': '27 61% 26%',
  '--radius': '0.5rem',
  '--chart-1': '27 61% 26%',
  '--chart-2': '43 75% 38%',
  '--chart-3': '30 55% 25%',
  '--chart-4': '35 45% 42%',
  '--chart-5': '20 65% 35%'
} as React.CSSProperties

const MANAGER_AGENT_ID = '698e143a64e8fd01230bdb60'
const DAILY_REPORT_AGENT_ID = '698e146943d49bda6d7c0365'
const SCHEDULE_ID = '698e1470ebe6fd87d1dcc1c8'

interface StockAnalysis {
  stock_ticker: string
  stock_name: string
  analysis_date: string
  overall_recommendation: string
  confidence_score: number
  overall_score: number
  target_price_range: string
  investment_horizon: string
  key_insights: string[]
  financial_health: {
    summary: string
    score: number
    key_ratios: {
      pe_ratio: number
      pb_ratio: number
      debt_to_equity: number
      roe: number
      current_ratio: number
    }
    cash_flow_assessment: string
    strengths: string[]
    weaknesses: string[]
  }
  growth_outlook: {
    summary: string
    score: number
    revenue_growth_3yr: number
    earnings_growth_3yr: number
    growth_stage: string
    sustainability: string
    margin_trends: string
    growth_drivers: string[]
    growth_risks: string[]
  }
  industry_position: {
    summary: string
    score: number
    competitive_ranking: string
    market_share_trend: string
    management_quality: string
    competitive_advantages: string[]
    competitive_threats: string[]
  }
  dividend_profile: {
    summary: string
    score: number
    yield: number
    payout_ratio: number
    growth_history: string
    sustainability: string
    income_suitability: string
  }
  risk_assessment: {
    overall_risk: string
    financial_risk: string
    business_risk: string
    market_risk: string
    key_risks: string[]
  }
  investment_thesis: string
  comparable_stocks: string[]
  analyst_consensus: string
}

interface WatchlistItem {
  id: string
  analysis: StockAnalysis
  addedDate: string
}

interface ScheduleStatus {
  schedule_id: string
  agent_id: string
  status: string
  cron_expression: string
  next_run_at: string
  timezone: string
}

interface RunHistoryItem {
  run_id: string
  scheduled_time: string
  execution_time: string
  status: string
  error_message?: string
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function ScoreGauge({ score, label }: { score: number; label: string }) {
  const percentage = score * 10
  let colorClass = 'bg-destructive'
  if (score >= 7) colorClass = 'bg-accent'
  else if (score >= 5) colorClass = 'bg-chart-2'

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{score.toFixed(1)}/10</span>
      </div>
      <div className="w-full bg-muted rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-500 ${colorClass}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

function RecommendationBadge({ recommendation }: { recommendation: string }) {
  const rec = recommendation?.toLowerCase() || ''
  let variant: 'default' | 'secondary' | 'destructive' = 'secondary'
  let icon = null

  if (rec.includes('buy') || rec.includes('strong buy')) {
    variant = 'default'
    icon = <FaTrendingUp className="mr-1" />
  } else if (rec.includes('avoid') || rec.includes('sell')) {
    variant = 'destructive'
    icon = <FaTrendingDown className="mr-1" />
  }

  return (
    <Badge variant={variant} className="flex items-center gap-1 text-sm px-3 py-1">
      {icon}
      {recommendation}
    </Badge>
  )
}

function ConfidenceIndicator({ confidence }: { confidence: number }) {
  const percentage = confidence
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-muted rounded-full h-2">
        <div
          className="h-2 rounded-full bg-primary transition-all duration-500"
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span className="text-sm font-semibold min-w-[3rem]">{percentage.toFixed(0)}%</span>
    </div>
  )
}

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [sampleDataMode, setSampleDataMode] = useState(false)
  const [ticker, setTicker] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [currentAnalysis, setCurrentAnalysis] = useState<StockAnalysis | null>(null)
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([])
  const [recentAnalyses, setRecentAnalyses] = useState<WatchlistItem[]>([])
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus | null>(null)
  const [runHistory, setRunHistory] = useState<RunHistoryItem[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [emailSettings, setEmailSettings] = useState({
    recipientEmail: '',
    deliveryTime: '08:00'
  })

  useEffect(() => {
    const saved = localStorage.getItem('stockWatchlist')
    if (saved) {
      setWatchlist(JSON.parse(saved))
    }
    const savedRecent = localStorage.getItem('recentAnalyses')
    if (savedRecent) {
      setRecentAnalyses(JSON.parse(savedRecent))
    }
    const savedEmail = localStorage.getItem('emailSettings')
    if (savedEmail) {
      setEmailSettings(JSON.parse(savedEmail))
    }

    loadScheduleStatus()
  }, [])

  useEffect(() => {
    if (sampleDataMode) {
      loadSampleData()
    } else {
      setCurrentAnalysis(null)
      setError('')
    }
  }, [sampleDataMode])

  const loadSampleData = () => {
    const sampleAnalysis: StockAnalysis = {
      stock_ticker: 'AAPL',
      stock_name: 'Apple Inc.',
      analysis_date: '2026-02-12',
      overall_recommendation: 'Strong Buy',
      confidence_score: 87.5,
      overall_score: 8.7,
      target_price_range: '$185 - $205',
      investment_horizon: 'Long-term (12-24 months)',
      key_insights: [
        'Strong financial position with exceptional cash flow generation',
        'Services segment continues robust growth trajectory, improving margin profile',
        'Trading at reasonable valuation relative to historical premium',
        'Market leadership in ecosystem lock-in provides sustainable competitive advantage',
        'Consistent dividend growth and share buyback program enhance shareholder returns'
      ],
      financial_health: {
        summary: 'Exceptional balance sheet strength with fortress-like cash position. Industry-leading profitability metrics and robust free cash flow generation.',
        score: 9.2,
        key_ratios: {
          pe_ratio: 28.5,
          pb_ratio: 42.3,
          debt_to_equity: 1.73,
          roe: 147.2,
          current_ratio: 0.98
        },
        cash_flow_assessment: 'Outstanding free cash flow generation of $99B annually. Operating cash flow shows consistent growth with strong conversion rates.',
        strengths: [
          'Massive cash reserves exceeding $162B',
          'Best-in-class ROE of 147% demonstrates capital efficiency',
          'Strong operating cash flow provides flexibility for R&D and shareholder returns',
          'Minimal working capital requirements due to superior supply chain management'
        ],
        weaknesses: [
          'Current ratio below 1.0 suggests potential short-term liquidity concerns',
          'High debt-to-equity ratio of 1.73, though manageable given cash position',
          'Premium P/E ratio of 28.5x requires continued execution to justify valuation'
        ]
      },
      growth_outlook: {
        summary: 'Services-driven growth offsetting iPhone revenue maturity. Wearables and emerging products show strong momentum.',
        score: 7.8,
        revenue_growth_3yr: 8.2,
        earnings_growth_3yr: 11.4,
        growth_stage: 'Mature with selective growth pockets',
        sustainability: 'High - diversified revenue streams and expanding services base',
        margin_trends: 'Expanding gross margins driven by services mix, stable operating margins',
        growth_drivers: [
          'Services segment growing 15%+ annually with superior margins',
          'India and emerging markets penetration accelerating',
          'Wearables category maintaining double-digit growth',
          'Vision Pro creating new product category with long-term potential',
          'Growing installed base of 2B+ active devices drives recurring revenue'
        ],
        growth_risks: [
          'iPhone revenue growth slowing in mature markets',
          'Regulatory pressures on App Store business model',
          'Currency headwinds impacting international revenue',
          'Increased competition in services from integrated ecosystems'
        ]
      },
      industry_position: {
        summary: 'Dominant market position in premium smartphone segment. Unmatched ecosystem integration creates high switching costs.',
        score: 9.1,
        competitive_ranking: '#1 in premium smartphones, #2 in global market share',
        market_share_trend: 'Stable to growing in premium segment, selective expansion in emerging markets',
        management_quality: 'Excellent - Tim Cook demonstrates operational excellence and capital allocation discipline',
        competitive_advantages: [
          'iOS ecosystem lock-in with 2B+ active devices',
          'Brand loyalty unmatched in consumer electronics',
          'Vertical integration from silicon to services',
          'Superior customer experience and retail presence',
          'Developer platform with 34M registered developers'
        ],
        competitive_threats: [
          'Chinese manufacturers gaining share in mid-tier segments',
          'Regulatory challenges to ecosystem model in EU and US',
          'Slower innovation pace compared to earlier iPhone generations',
          'Dependence on third-party manufacturers creates supply chain risk'
        ]
      },
      dividend_profile: {
        summary: 'Reliable dividend payer with modest yield. Strong commitment to shareholder returns through both dividends and buybacks.',
        score: 7.5,
        yield: 0.52,
        payout_ratio: 15.2,
        growth_history: '12 consecutive years of dividend increases, CAGR of 8.1%',
        sustainability: 'Highly sustainable - payout ratio of 15% leaves ample room for growth',
        income_suitability: 'Moderate - Low yield suited for total return investors, not primary income seekers'
      },
      risk_assessment: {
        overall_risk: 'Moderate',
        financial_risk: 'Low - strong balance sheet mitigates financial concerns',
        business_risk: 'Moderate - market saturation and competition offset by ecosystem strength',
        market_risk: 'Moderate - high beta stock sensitive to market sentiment and tech sector trends',
        key_risks: [
          'Regulatory risks to App Store and ecosystem model',
          'Geopolitical tensions affecting China operations (18% of revenue)',
          'Technology disruption risk from emerging platforms',
          'Valuation compression risk if growth disappoints',
          'Key person risk with respect to leadership succession'
        ]
      },
      investment_thesis: '## Investment Thesis\n\nApple represents a compelling long-term investment opportunity combining **financial strength**, **competitive positioning**, and **shareholder-friendly capital allocation**.\n\n### Key Pillars:\n\n1. **Services Transformation**: The transition from hardware-centric to services-augmented business model improves margin profile and revenue predictability. Services now represent 22% of revenue with 70%+ gross margins.\n\n2. **Ecosystem Moat**: The integration across devices, services, and platforms creates unprecedented switching costs. Average customer lifetime value continues expanding.\n\n3. **Capital Return Excellence**: With $99B annual free cash flow, Apple returns substantial capital through dividends and buybacks while maintaining innovation investment.\n\n4. **Reasonable Valuation**: Current P/E of 28.5x represents a modest premium to S&P 500, justified by superior returns and growth profile.\n\n### Risks to Monitor:\n- Regulatory developments in EU and US regarding App Store policies\n- China revenue volatility due to geopolitical factors\n- Innovation pipeline execution, particularly Vision Pro adoption\n\n### Conclusion:\nApple merits a **Strong Buy** rating with 87% confidence for long-term investors seeking quality growth with reasonable valuation.',
      comparable_stocks: ['MSFT', 'GOOGL', 'META', 'NVDA', 'AMZN'],
      analyst_consensus: 'Wall Street consensus: 65% Buy, 30% Hold, 5% Sell. Average price target: $195 (8% upside)'
    }

    setCurrentAnalysis(sampleAnalysis)
    setTicker('AAPL')
  }

  const loadScheduleStatus = async () => {
    try {
      const status = await getScheduleStatus(SCHEDULE_ID)
      if (status) {
        setScheduleStatus(status)
      }

      const history = await getRunHistory(SCHEDULE_ID, 5)
      if (Array.isArray(history)) {
        setRunHistory(history)
      }
    } catch (err) {
      console.error('Failed to load schedule status:', err)
    }
  }

  const handleAnalyzeStock = async () => {
    if (!ticker.trim()) {
      setError('Please enter a stock ticker')
      return
    }

    setLoading(true)
    setError('')
    setCurrentAnalysis(null)

    try {
      const result = await callAIAgent(`Analyze stock: ${ticker.toUpperCase()}`, MANAGER_AGENT_ID)

      if (result?.success && result?.response?.result) {
        const analysisData = result.response.result as StockAnalysis
        setCurrentAnalysis(analysisData)

        const newItem: WatchlistItem = {
          id: Date.now().toString(),
          analysis: analysisData,
          addedDate: new Date().toISOString()
        }

        const updatedRecent = [newItem, ...recentAnalyses.filter(r => r.analysis.stock_ticker !== analysisData.stock_ticker).slice(0, 4)]
        setRecentAnalyses(updatedRecent)
        localStorage.setItem('recentAnalyses', JSON.stringify(updatedRecent))
      } else {
        setError('Failed to analyze stock. Please try again.')
      }
    } catch (err) {
      setError('Error analyzing stock. Please check the ticker and try again.')
      console.error('Analysis error:', err)
    } finally {
      setLoading(false)
    }
  }

  const addToWatchlist = () => {
    if (!currentAnalysis) return

    const exists = watchlist.find(item => item.analysis.stock_ticker === currentAnalysis.stock_ticker)
    if (exists) {
      setError('Stock already in watchlist')
      return
    }

    const newItem: WatchlistItem = {
      id: Date.now().toString(),
      analysis: currentAnalysis,
      addedDate: new Date().toISOString()
    }

    const updated = [...watchlist, newItem]
    setWatchlist(updated)
    localStorage.setItem('stockWatchlist', JSON.stringify(updated))
    setError('')
  }

  const removeFromWatchlist = (id: string) => {
    const updated = watchlist.filter(item => item.id !== id)
    setWatchlist(updated)
    localStorage.setItem('stockWatchlist', JSON.stringify(updated))
  }

  const reanalyzeStock = async (stockTicker: string) => {
    setTicker(stockTicker)
    setActiveTab('analysis')
    setTimeout(() => {
      handleAnalyzeStock()
    }, 100)
  }

  const handlePauseResume = async () => {
    if (!scheduleStatus) return

    setScheduleLoading(true)
    try {
      if (scheduleStatus.status === 'active') {
        await pauseSchedule(SCHEDULE_ID)
      } else {
        await resumeSchedule(SCHEDULE_ID)
      }
      await loadScheduleStatus()
    } catch (err) {
      console.error('Failed to toggle schedule:', err)
    } finally {
      setScheduleLoading(false)
    }
  }

  const handleRunNow = async () => {
    setScheduleLoading(true)
    try {
      await runScheduleNow(SCHEDULE_ID)
      setTimeout(() => {
        loadScheduleStatus()
      }, 2000)
    } catch (err) {
      console.error('Failed to run schedule:', err)
    } finally {
      setScheduleLoading(false)
    }
  }

  const saveEmailSettings = () => {
    localStorage.setItem('emailSettings', JSON.stringify(emailSettings))
    setError('Settings saved successfully')
    setTimeout(() => setError(''), 3000)
  }

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-serif">
      <div className="flex h-screen">
        <aside className="w-64 bg-card border-r border-border flex flex-col">
          <div className="p-6 border-b border-border">
            <div className="flex items-center gap-2">
              <FaChartLine className="text-2xl text-primary" />
              <h1 className="text-xl font-bold text-primary">Stock Advisor</h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Fundamental Analysis Platform</p>
          </div>

          <nav className="flex-1 p-4 space-y-2">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-secondary text-foreground'
              }`}
            >
              <FaTachometerAlt />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('analysis')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === 'analysis'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-secondary text-foreground'
              }`}
            >
              <FaSearch />
              <span>Stock Analysis</span>
            </button>

            <button
              onClick={() => setActiveTab('watchlist')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === 'watchlist'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-secondary text-foreground'
              }`}
            >
              <FaBookmark />
              <span>Watchlist</span>
              {watchlist.length > 0 && (
                <Badge variant="secondary" className="ml-auto">{watchlist.length}</Badge>
              )}
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                activeTab === 'settings'
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-secondary text-foreground'
              }`}
            >
              <FaCog />
              <span>Settings</span>
            </button>
          </nav>

          <div className="p-4 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="sample-mode" className="text-sm">Sample Data</Label>
              <Switch
                id="sample-mode"
                checked={sampleDataMode}
                onCheckedChange={setSampleDataMode}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {sampleDataMode ? 'Showing example analysis' : 'Live mode'}
            </p>
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          <header className="bg-card border-b border-border px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">
                  {activeTab === 'dashboard' && 'Investment Dashboard'}
                  {activeTab === 'analysis' && 'Stock Analysis'}
                  {activeTab === 'watchlist' && 'My Watchlist'}
                  {activeTab === 'settings' && 'Settings & Preferences'}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {activeTab === 'dashboard' && 'Your comprehensive market overview and recent analyses'}
                  {activeTab === 'analysis' && 'Deep fundamental analysis powered by AI'}
                  {activeTab === 'watchlist' && 'Track your selected stocks and monitor performance'}
                  {activeTab === 'settings' && 'Configure notifications and analysis preferences'}
                </p>
              </div>

              <div className="flex items-center gap-4">
                {scheduleStatus && (
                  <div className="flex items-center gap-2 text-sm">
                    <FaEnvelope className="text-muted-foreground" />
                    <span className="text-muted-foreground">
                      Next report: {scheduleStatus.next_run_at ? new Date(scheduleStatus.next_run_at).toLocaleString() : 'Not scheduled'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </header>

          <ScrollArea className="flex-1">
            <div className="p-6">
              {activeTab === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <Card>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-medium">Total Analyses</CardTitle>
                          <FaChartBar className="text-muted-foreground" />
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="text-3xl font-bold">{recentAnalyses.length}</div>
                        <p className="text-xs text-muted-foreground mt-1">Recent evaluations</p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-medium">Watchlist</CardTitle>
                          <FaBookmark className="text-muted-foreground" />
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="text-3xl font-bold">{watchlist.length}</div>
                        <p className="text-xs text-muted-foreground mt-1">Tracked stocks</p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-medium">Schedule Status</CardTitle>
                          <FaCalendar className="text-muted-foreground" />
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center gap-2">
                          {scheduleStatus?.status === 'active' ? (
                            <>
                              <FaCheckCircle className="text-accent" />
                              <span className="text-sm font-semibold">Active</span>
                            </>
                          ) : (
                            <>
                              <FaTimesCircle className="text-destructive" />
                              <span className="text-sm font-semibold">Paused</span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {scheduleStatus?.cron_expression ? cronToHuman(scheduleStatus.cron_expression) : 'Daily at 8:00 AM'}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FaClock className="text-primary" />
                          Recent Analyses
                        </CardTitle>
                        <CardDescription>Your latest stock evaluations</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {recentAnalyses.length === 0 ? (
                          <div className="text-center py-8 text-muted-foreground">
                            <FaSearch className="text-4xl mx-auto mb-3 opacity-50" />
                            <p>No analyses yet</p>
                            <p className="text-xs mt-1">Start by analyzing a stock</p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {recentAnalyses.map((item) => (
                              <div
                                key={item.id}
                                className="border border-border rounded-lg p-4 hover:bg-secondary/50 transition-colors cursor-pointer"
                                onClick={() => reanalyzeStock(item.analysis.stock_ticker)}
                              >
                                <div className="flex items-start justify-between mb-2">
                                  <div>
                                    <h4 className="font-semibold">{item.analysis.stock_name}</h4>
                                    <p className="text-xs text-muted-foreground">{item.analysis.stock_ticker}</p>
                                  </div>
                                  <RecommendationBadge recommendation={item.analysis.overall_recommendation} />
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-xs">
                                  <div>
                                    <span className="text-muted-foreground">Score:</span>
                                    <span className="ml-1 font-semibold">{item.analysis.overall_score?.toFixed(1)}/10</span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Confidence:</span>
                                    <span className="ml-1 font-semibold">{item.analysis.confidence_score?.toFixed(0)}%</span>
                                  </div>
                                  <div>
                                    <span className="text-muted-foreground">Date:</span>
                                    <span className="ml-1 font-semibold">{new Date(item.addedDate).toLocaleDateString()}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <FaSearch className="text-primary" />
                          Quick Analysis
                        </CardTitle>
                        <CardDescription>Analyze any stock instantly</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div className="flex gap-2">
                            <Input
                              placeholder="Enter stock ticker (e.g., AAPL)"
                              value={ticker}
                              onChange={(e) => setTicker(e.target.value.toUpperCase())}
                              onKeyPress={(e) => e.key === 'Enter' && handleAnalyzeStock()}
                              disabled={loading}
                              className="flex-1"
                            />
                            <Button
                              onClick={handleAnalyzeStock}
                              disabled={loading || !ticker.trim()}
                              className="gap-2"
                            >
                              {loading ? (
                                <>
                                  <Loader2 className="animate-spin" />
                                  Analyzing...
                                </>
                              ) : (
                                <>
                                  <FaSearch />
                                  Analyze
                                </>
                              )}
                            </Button>
                          </div>

                          {error && (
                            <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-lg">
                              {error}
                            </div>
                          )}

                          <div className="border-t border-border pt-4">
                            <p className="text-sm font-medium mb-2">Popular Stocks:</p>
                            <div className="flex flex-wrap gap-2">
                              {['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'TSLA', 'META', 'JPM'].map(symbol => (
                                <Badge
                                  key={symbol}
                                  variant="outline"
                                  className="cursor-pointer hover:bg-secondary"
                                  onClick={() => { setTicker(symbol); setActiveTab('analysis'); }}
                                >
                                  {symbol}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FaLightbulb className="text-accent" />
                        Market Overview
                      </CardTitle>
                      <CardDescription>Key insights and market snapshot</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <h4 className="font-semibold text-sm">Major Indices</h4>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">S&P 500</span>
                              <span className="text-accent font-semibold">+0.8%</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Nasdaq</span>
                              <span className="text-accent font-semibold">+1.2%</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Dow Jones</span>
                              <span className="text-accent font-semibold">+0.5%</span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <h4 className="font-semibold text-sm">Sector Highlights</h4>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Technology</span>
                              <span className="text-accent font-semibold">Strong</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Healthcare</span>
                              <span className="text-muted-foreground font-semibold">Neutral</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Energy</span>
                              <span className="text-destructive font-semibold">Weak</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeTab === 'analysis' && (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Stock Search</CardTitle>
                      <CardDescription>Enter a ticker symbol to perform comprehensive fundamental analysis</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex gap-3">
                        <Input
                          placeholder="Enter stock ticker (e.g., AAPL, MSFT, TSLA)"
                          value={ticker}
                          onChange={(e) => setTicker(e.target.value.toUpperCase())}
                          onKeyPress={(e) => e.key === 'Enter' && handleAnalyzeStock()}
                          disabled={loading}
                          className="flex-1 text-lg"
                        />
                        <Button
                          onClick={handleAnalyzeStock}
                          disabled={loading || !ticker.trim()}
                          size="lg"
                          className="gap-2 min-w-[140px]"
                        >
                          {loading ? (
                            <>
                              <Loader2 className="animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <FaSearch />
                              Analyze Stock
                            </>
                          )}
                        </Button>
                      </div>

                      {error && !loading && (
                        <div className="mt-4 text-sm text-destructive bg-destructive/10 px-4 py-3 rounded-lg flex items-center gap-2">
                          <FaExclamationTriangle />
                          {error}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {loading && (
                    <div className="space-y-4">
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                            <span className="ml-3 text-lg">Analyzing {ticker}...</span>
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Gathering financial metrics...</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Analyzing growth trends...</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Evaluating competitive position...</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Assessing dividend profile...</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  )}

                  {currentAnalysis && !loading && (
                    <div className="space-y-6">
                      <Card className="border-2 border-primary/20">
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div>
                              <CardTitle className="text-2xl">{currentAnalysis.stock_name}</CardTitle>
                              <CardDescription className="text-lg mt-1">{currentAnalysis.stock_ticker}</CardDescription>
                            </div>
                            <div className="text-right">
                              <RecommendationBadge recommendation={currentAnalysis.overall_recommendation} />
                              <p className="text-xs text-muted-foreground mt-2">
                                Analyzed: {new Date(currentAnalysis.analysis_date).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            <div className="space-y-1">
                              <p className="text-sm text-muted-foreground">Overall Score</p>
                              <p className="text-3xl font-bold">{currentAnalysis.overall_score?.toFixed(1)}/10</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm text-muted-foreground">Confidence Level</p>
                              <div className="mt-2">
                                <ConfidenceIndicator confidence={currentAnalysis.confidence_score} />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm text-muted-foreground">Target Price</p>
                              <p className="text-2xl font-bold">{currentAnalysis.target_price_range}</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.investment_horizon}</p>
                            </div>
                          </div>

                          <div className="border-t border-border pt-4">
                            <h4 className="font-semibold flex items-center gap-2 mb-3">
                              <FaStar className="text-accent" />
                              Key Insights
                            </h4>
                            <ul className="space-y-2">
                              {Array.isArray(currentAnalysis.key_insights) && currentAnalysis.key_insights.map((insight, idx) => (
                                <li key={idx} className="flex gap-2 text-sm">
                                  <span className="text-accent mt-1">•</span>
                                  <span>{insight}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="flex gap-3 mt-6">
                            <Button onClick={addToWatchlist} className="gap-2">
                              <FaBookmark />
                              Add to Watchlist
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() => { setCurrentAnalysis(null); setTicker(''); }}
                              className="gap-2"
                            >
                              <FaSearch />
                              Analyze Another
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <FaDollarSign className="text-primary" />
                              Financial Health
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <ScoreGauge score={currentAnalysis.financial_health?.score || 0} label="Health Score" />

                            <div>
                              <p className="text-sm font-medium mb-2">Summary</p>
                              <p className="text-sm text-muted-foreground">{currentAnalysis.financial_health?.summary}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-2">Key Ratios</p>
                              <div className="grid grid-cols-2 gap-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">P/E Ratio:</span>
                                  <span className="font-semibold">{currentAnalysis.financial_health?.key_ratios?.pe_ratio?.toFixed(1)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">P/B Ratio:</span>
                                  <span className="font-semibold">{currentAnalysis.financial_health?.key_ratios?.pb_ratio?.toFixed(1)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">D/E Ratio:</span>
                                  <span className="font-semibold">{currentAnalysis.financial_health?.key_ratios?.debt_to_equity?.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">ROE:</span>
                                  <span className="font-semibold">{currentAnalysis.financial_health?.key_ratios?.roe?.toFixed(1)}%</span>
                                </div>
                              </div>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Cash Flow</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.financial_health?.cash_flow_assessment}</p>
                            </div>

                            {Array.isArray(currentAnalysis.financial_health?.strengths) && currentAnalysis.financial_health.strengths.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-accent mb-1">Strengths</p>
                                <ul className="space-y-1">
                                  {currentAnalysis.financial_health.strengths.map((s, i) => (
                                    <li key={i} className="text-xs text-muted-foreground flex gap-1">
                                      <span>•</span><span>{s}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {Array.isArray(currentAnalysis.financial_health?.weaknesses) && currentAnalysis.financial_health.weaknesses.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-destructive mb-1">Weaknesses</p>
                                <ul className="space-y-1">
                                  {currentAnalysis.financial_health.weaknesses.map((w, i) => (
                                    <li key={i} className="text-xs text-muted-foreground flex gap-1">
                                      <span>•</span><span>{w}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <FaTrendingUp className="text-primary" />
                              Growth Outlook
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <ScoreGauge score={currentAnalysis.growth_outlook?.score || 0} label="Growth Score" />

                            <div>
                              <p className="text-sm font-medium mb-2">Summary</p>
                              <p className="text-sm text-muted-foreground">{currentAnalysis.growth_outlook?.summary}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div>
                                <p className="text-muted-foreground text-xs">Revenue Growth (3yr)</p>
                                <p className="font-semibold text-lg">{currentAnalysis.growth_outlook?.revenue_growth_3yr?.toFixed(1)}%</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground text-xs">Earnings Growth (3yr)</p>
                                <p className="font-semibold text-lg">{currentAnalysis.growth_outlook?.earnings_growth_3yr?.toFixed(1)}%</p>
                              </div>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Growth Stage</p>
                              <Badge variant="outline">{currentAnalysis.growth_outlook?.growth_stage}</Badge>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Sustainability</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.growth_outlook?.sustainability}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Margin Trends</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.growth_outlook?.margin_trends}</p>
                            </div>

                            {Array.isArray(currentAnalysis.growth_outlook?.growth_drivers) && currentAnalysis.growth_outlook.growth_drivers.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-accent mb-1">Growth Drivers</p>
                                <ul className="space-y-1">
                                  {currentAnalysis.growth_outlook.growth_drivers.map((d, i) => (
                                    <li key={i} className="text-xs text-muted-foreground flex gap-1">
                                      <span>•</span><span>{d}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <FaIndustry className="text-primary" />
                              Industry Position
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <ScoreGauge score={currentAnalysis.industry_position?.score || 0} label="Position Score" />

                            <div>
                              <p className="text-sm font-medium mb-2">Summary</p>
                              <p className="text-sm text-muted-foreground">{currentAnalysis.industry_position?.summary}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Competitive Ranking</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.industry_position?.competitive_ranking}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Market Share Trend</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.industry_position?.market_share_trend}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Management Quality</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.industry_position?.management_quality}</p>
                            </div>

                            {Array.isArray(currentAnalysis.industry_position?.competitive_advantages) && currentAnalysis.industry_position.competitive_advantages.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-accent mb-1">Competitive Advantages</p>
                                <ul className="space-y-1">
                                  {currentAnalysis.industry_position.competitive_advantages.map((a, i) => (
                                    <li key={i} className="text-xs text-muted-foreground flex gap-1">
                                      <span>•</span><span>{a}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {Array.isArray(currentAnalysis.industry_position?.competitive_threats) && currentAnalysis.industry_position.competitive_threats.length > 0 && (
                              <div>
                                <p className="text-sm font-medium text-destructive mb-1">Competitive Threats</p>
                                <ul className="space-y-1">
                                  {currentAnalysis.industry_position.competitive_threats.map((t, i) => (
                                    <li key={i} className="text-xs text-muted-foreground flex gap-1">
                                      <span>•</span><span>{t}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg">
                              <FaChartBar className="text-primary" />
                              Dividend Profile
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <ScoreGauge score={currentAnalysis.dividend_profile?.score || 0} label="Dividend Score" />

                            <div>
                              <p className="text-sm font-medium mb-2">Summary</p>
                              <p className="text-sm text-muted-foreground">{currentAnalysis.dividend_profile?.summary}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div>
                                <p className="text-muted-foreground text-xs">Dividend Yield</p>
                                <p className="font-semibold text-lg">{currentAnalysis.dividend_profile?.yield?.toFixed(2)}%</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground text-xs">Payout Ratio</p>
                                <p className="font-semibold text-lg">{currentAnalysis.dividend_profile?.payout_ratio?.toFixed(1)}%</p>
                              </div>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Growth History</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.dividend_profile?.growth_history}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Sustainability</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.dividend_profile?.sustainability}</p>
                            </div>

                            <div>
                              <p className="text-sm font-medium mb-1">Income Suitability</p>
                              <p className="text-xs text-muted-foreground">{currentAnalysis.dividend_profile?.income_suitability}</p>
                            </div>
                          </CardContent>
                        </Card>
                      </div>

                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <FaShieldAlt className="text-primary" />
                            Risk Assessment
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="text-muted-foreground text-xs mb-1">Overall Risk</p>
                              <Badge variant={currentAnalysis.risk_assessment?.overall_risk?.toLowerCase().includes('low') ? 'default' : 'destructive'}>
                                {currentAnalysis.risk_assessment?.overall_risk}
                              </Badge>
                            </div>
                            <div>
                              <p className="text-muted-foreground text-xs mb-1">Financial Risk</p>
                              <p className="font-semibold">{currentAnalysis.risk_assessment?.financial_risk}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground text-xs mb-1">Business Risk</p>
                              <p className="font-semibold">{currentAnalysis.risk_assessment?.business_risk}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground text-xs mb-1">Market Risk</p>
                              <p className="font-semibold">{currentAnalysis.risk_assessment?.market_risk}</p>
                            </div>
                          </div>

                          {Array.isArray(currentAnalysis.risk_assessment?.key_risks) && currentAnalysis.risk_assessment.key_risks.length > 0 && (
                            <div>
                              <p className="text-sm font-medium mb-2 flex items-center gap-2">
                                <FaExclamationTriangle className="text-destructive" />
                                Key Risks
                              </p>
                              <ul className="space-y-2">
                                {currentAnalysis.risk_assessment.key_risks.map((risk, i) => (
                                  <li key={i} className="text-sm text-muted-foreground flex gap-2">
                                    <span className="text-destructive">•</span>
                                    <span>{risk}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <FaLightbulb className="text-accent" />
                            Investment Thesis
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          {renderMarkdown(currentAnalysis.investment_thesis)}
                        </CardContent>
                      </Card>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg">Comparable Stocks</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="flex flex-wrap gap-2">
                              {Array.isArray(currentAnalysis.comparable_stocks) && currentAnalysis.comparable_stocks.map((stock, i) => (
                                <Badge
                                  key={i}
                                  variant="outline"
                                  className="cursor-pointer hover:bg-secondary"
                                  onClick={() => { setTicker(stock); handleAnalyzeStock(); }}
                                >
                                  {stock}
                                </Badge>
                              ))}
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg">Analyst Consensus</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <p className="text-sm text-muted-foreground">{currentAnalysis.analyst_consensus}</p>
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  )}

                  {!currentAnalysis && !loading && (
                    <Card className="border-dashed">
                      <CardContent className="flex flex-col items-center justify-center py-16">
                        <FaSearch className="text-6xl text-muted-foreground mb-4 opacity-30" />
                        <h3 className="text-xl font-semibold mb-2">Ready to Analyze</h3>
                        <p className="text-muted-foreground text-center max-w-md">
                          Enter a stock ticker above to receive comprehensive fundamental analysis powered by AI agents
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {activeTab === 'watchlist' && (
                <div className="space-y-6">
                  {watchlist.length === 0 ? (
                    <Card className="border-dashed">
                      <CardContent className="flex flex-col items-center justify-center py-16">
                        <FaBookmark className="text-6xl text-muted-foreground mb-4 opacity-30" />
                        <h3 className="text-xl font-semibold mb-2">No Stocks in Watchlist</h3>
                        <p className="text-muted-foreground text-center max-w-md mb-4">
                          Analyze stocks and add them to your watchlist to track performance and monitor updates
                        </p>
                        <Button onClick={() => setActiveTab('analysis')} className="gap-2">
                          <FaSearch />
                          Analyze a Stock
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {watchlist.map((item) => (
                        <Card key={item.id} className="hover:shadow-lg transition-shadow">
                          <CardHeader>
                            <div className="flex items-start justify-between">
                              <div>
                                <CardTitle className="text-xl">{item.analysis.stock_name}</CardTitle>
                                <CardDescription className="text-base mt-1">{item.analysis.stock_ticker}</CardDescription>
                              </div>
                              <RecommendationBadge recommendation={item.analysis.overall_recommendation} />
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                              <div>
                                <p className="text-xs text-muted-foreground">Overall Score</p>
                                <p className="text-xl font-bold">{item.analysis.overall_score?.toFixed(1)}/10</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Confidence</p>
                                <p className="text-xl font-bold">{item.analysis.confidence_score?.toFixed(0)}%</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Target Price</p>
                                <p className="text-lg font-semibold">{item.analysis.target_price_range}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">Added</p>
                                <p className="text-sm font-semibold">{new Date(item.addedDate).toLocaleDateString()}</p>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                              <div className="text-sm">
                                <p className="text-muted-foreground text-xs">Financial Health</p>
                                <p className="font-semibold">{item.analysis.financial_health?.score?.toFixed(1)}/10</p>
                              </div>
                              <div className="text-sm">
                                <p className="text-muted-foreground text-xs">Growth Score</p>
                                <p className="font-semibold">{item.analysis.growth_outlook?.score?.toFixed(1)}/10</p>
                              </div>
                              <div className="text-sm">
                                <p className="text-muted-foreground text-xs">Industry Position</p>
                                <p className="font-semibold">{item.analysis.industry_position?.score?.toFixed(1)}/10</p>
                              </div>
                              <div className="text-sm">
                                <p className="text-muted-foreground text-xs">Dividend Score</p>
                                <p className="font-semibold">{item.analysis.dividend_profile?.score?.toFixed(1)}/10</p>
                              </div>
                            </div>

                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => reanalyzeStock(item.analysis.stock_ticker)}
                                className="gap-2"
                              >
                                <FaSearch />
                                Re-analyze
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => removeFromWatchlist(item.id)}
                                className="gap-2"
                              >
                                <FaTimesCircle />
                                Remove
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FaEnvelope className="text-primary" />
                        Email Configuration
                      </CardTitle>
                      <CardDescription>Configure daily report delivery settings</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="email">Recipient Email</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="your.email@example.com"
                          value={emailSettings.recipientEmail}
                          onChange={(e) => setEmailSettings(prev => ({ ...prev, recipientEmail: e.target.value }))}
                        />
                        <p className="text-xs text-muted-foreground">Daily stock reports will be sent to this address</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="delivery-time">Delivery Time</Label>
                        <Input
                          id="delivery-time"
                          type="time"
                          value={emailSettings.deliveryTime}
                          onChange={(e) => setEmailSettings(prev => ({ ...prev, deliveryTime: e.target.value }))}
                        />
                        <p className="text-xs text-muted-foreground">Time to receive daily reports (Eastern Time)</p>
                      </div>

                      <Button onClick={saveEmailSettings} className="gap-2">
                        <FaCheckCircle />
                        Save Settings
                      </Button>

                      {error && (
                        <div className="text-sm text-accent bg-accent/10 px-3 py-2 rounded-lg">
                          {error}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <FaCalendar className="text-primary" />
                        Schedule Management
                      </CardTitle>
                      <CardDescription>Daily Report Agent - Automated stock analysis delivery</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {scheduleStatus ? (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm text-muted-foreground mb-1">Status</p>
                              <div className="flex items-center gap-2">
                                {scheduleStatus.status === 'active' ? (
                                  <>
                                    <FaCheckCircle className="text-accent" />
                                    <span className="font-semibold text-accent">Active</span>
                                  </>
                                ) : (
                                  <>
                                    <FaPause className="text-destructive" />
                                    <span className="font-semibold text-destructive">Paused</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div>
                              <p className="text-sm text-muted-foreground mb-1">Schedule</p>
                              <p className="font-semibold">
                                {scheduleStatus.cron_expression ? cronToHuman(scheduleStatus.cron_expression) : 'Daily at 8:00 AM'}
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">Timezone: {scheduleStatus.timezone || 'America/New_York'}</p>
                            </div>

                            <div>
                              <p className="text-sm text-muted-foreground mb-1">Next Run</p>
                              <p className="font-semibold">
                                {scheduleStatus.next_run_at ? new Date(scheduleStatus.next_run_at).toLocaleString() : 'Not scheduled'}
                              </p>
                            </div>

                            <div>
                              <p className="text-sm text-muted-foreground mb-1">Schedule ID</p>
                              <p className="text-xs font-mono">{scheduleStatus.schedule_id}</p>
                            </div>
                          </div>

                          <div className="flex gap-3">
                            <Button
                              onClick={handlePauseResume}
                              disabled={scheduleLoading}
                              variant={scheduleStatus.status === 'active' ? 'destructive' : 'default'}
                              className="gap-2"
                            >
                              {scheduleLoading ? (
                                <Loader2 className="animate-spin" />
                              ) : scheduleStatus.status === 'active' ? (
                                <>
                                  <FaPause />
                                  Pause Schedule
                                </>
                              ) : (
                                <>
                                  <FaPlay />
                                  Resume Schedule
                                </>
                              )}
                            </Button>

                            <Button
                              onClick={handleRunNow}
                              disabled={scheduleLoading}
                              variant="outline"
                              className="gap-2"
                            >
                              {scheduleLoading ? (
                                <Loader2 className="animate-spin" />
                              ) : (
                                <>
                                  <FaPlay />
                                  Run Now
                                </>
                              )}
                            </Button>
                          </div>

                          {runHistory.length > 0 && (
                            <div>
                              <h4 className="font-semibold mb-3">Recent Executions</h4>
                              <div className="space-y-2">
                                {runHistory.map((run) => (
                                  <div
                                    key={run.run_id}
                                    className="flex items-center justify-between border border-border rounded-lg p-3"
                                  >
                                    <div className="flex items-center gap-3">
                                      {run.status === 'completed' ? (
                                        <FaCheckCircle className="text-accent" />
                                      ) : run.status === 'failed' ? (
                                        <FaTimesCircle className="text-destructive" />
                                      ) : (
                                        <Loader2 className="animate-spin text-primary" />
                                      )}
                                      <div>
                                        <p className="text-sm font-semibold capitalize">{run.status}</p>
                                        <p className="text-xs text-muted-foreground">
                                          {new Date(run.execution_time || run.scheduled_time).toLocaleString()}
                                        </p>
                                        {run.error_message && (
                                          <p className="text-xs text-destructive mt-1">{run.error_message}</p>
                                        )}
                                      </div>
                                    </div>
                                    <Badge variant="outline" className="text-xs">
                                      {run.run_id.slice(0, 8)}
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-center py-8">
                          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-primary" />
                          <p className="text-muted-foreground">Loading schedule status...</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Analysis Preferences</CardTitle>
                      <CardDescription>Customize your analysis parameters</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="sector-focus">Sector Focus</Label>
                        <Input id="sector-focus" placeholder="e.g., Technology, Healthcare" />
                        <p className="text-xs text-muted-foreground">Leave blank for all sectors</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="min-market-cap">Minimum Market Cap (in billions)</Label>
                        <Input id="min-market-cap" type="number" placeholder="e.g., 10" />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label htmlFor="dividend-required">Require Dividend Paying Stocks</Label>
                          <p className="text-xs text-muted-foreground">Filter to only dividend-paying companies</p>
                        </div>
                        <Switch id="dividend-required" />
                      </div>

                      <Button variant="outline">Save Preferences</Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Active Agents</CardTitle>
                      <CardDescription>AI agents powering your stock analysis</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
                          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                          <div className="flex-1">
                            <p className="font-semibold text-sm">Stock Analysis Coordinator</p>
                            <p className="text-xs text-muted-foreground">Orchestrates comprehensive fundamental analysis</p>
                          </div>
                          <Badge variant="outline">Manager</Badge>
                        </div>

                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
                          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                          <div className="flex-1">
                            <p className="font-semibold text-sm">Financial Metrics Agent</p>
                            <p className="text-xs text-muted-foreground">Analyzes ratios and cash flow</p>
                          </div>
                          <Badge variant="outline">Sub-Agent</Badge>
                        </div>

                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
                          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                          <div className="flex-1">
                            <p className="font-semibold text-sm">Growth Analysis Agent</p>
                            <p className="text-xs text-muted-foreground">Evaluates revenue and earnings trends</p>
                          </div>
                          <Badge variant="outline">Sub-Agent</Badge>
                        </div>

                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
                          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                          <div className="flex-1">
                            <p className="font-semibold text-sm">Industry & Management Agent</p>
                            <p className="text-xs text-muted-foreground">Assesses competitive position</p>
                          </div>
                          <Badge variant="outline">Sub-Agent</Badge>
                        </div>

                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
                          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                          <div className="flex-1">
                            <p className="font-semibold text-sm">Dividend Analysis Agent</p>
                            <p className="text-xs text-muted-foreground">Analyzes dividend sustainability</p>
                          </div>
                          <Badge variant="outline">Sub-Agent</Badge>
                        </div>

                        <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
                          <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                          <div className="flex-1">
                            <p className="font-semibold text-sm">Daily Report Agent</p>
                            <p className="text-xs text-muted-foreground">Compiles and sends daily stock briefs</p>
                          </div>
                          <Badge variant="outline">Scheduled</Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          </ScrollArea>
        </main>
      </div>
    </div>
  )
}
