import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Check, CreditCard, ImagePlus, LogIn, Lock, MonitorSmartphone, Rocket, ShieldCheck, Sparkles, UploadCloud, Zap } from "lucide-react";
// Optional OCR fallback: run `npm i tesseract.js` if you enable it
// import Tesseract from "tesseract.js";

/**
 * Single-file React page for Next.js App Router (app/page.tsx)
 * Features:
 * - Landing + benefits (non-revealing)
 * - Pricing (Free 5 trials vs Premium unlimited)
 * - Auth/Payments stubs (localStorage)
 * - Analyze flow: upload image -> mock signal output
 * - Auto-detect pair/timeframe from filename + URL params (OCR toggle scaffolded)
 */

const LS_KEYS = {
  user: "ivishx_user",
  tier: "ivishx_tier",
  trials: "ivishx_trials",
};

const DEFAULT_TRIALS = 5; // free tier allowance

function useLocalState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}

function GradientText({ children }) {
  return (
    <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400 bg-clip-text text-transparent">
      {children}
    </span>
  );
}

function Section({ id, className = "", children }) {
  return (
    <section id={id} className={`mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 ${className}`}>{children}</section>
  );
}

// --- Auth & Billing stubs ---
function useAuth() {
  const [user, setUser] = useLocalState(LS_KEYS.user, null);
  const [tier, setTier] = useLocalState(LS_KEYS.tier, user ? (user.tier || "free") : "guest");
  const [trials, setTrials] = useLocalState(LS_KEYS.trials, DEFAULT_TRIALS);

  useEffect(() => {
    if (!user) setTier("guest");
    else setTier(user.tier || "free");
  }, [user]);

  const login = async (email) => {
    const mockUser = { id: "demo-" + Math.random().toString(36).slice(2), email, tier: "free" };
    setUser(mockUser);
    setTier("free");
    setTrials((prev) => (typeof prev === "number" ? prev : DEFAULT_TRIALS));
  };

  const logout = () => {
    setUser(null);
    setTier("guest");
    setTrials(DEFAULT_TRIALS);
  };

  const upgradeToPremium = async () => {
    if (!user) return false;
    const upgraded = { ...user, tier: "premium" };
    setUser(upgraded);
    setTier("premium");
    return true;
  };

  return { user, tier, trials, setTrials, login, logout, upgradeToPremium };
}

// --- Image Upload + Analysis ---
function useImageAnalyzer({ tier, trials, setTrials }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const onFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResult(null);
    setError("");
  };

  const analyze = async (meta) => {
    setError("");
    if (!file) return setError("Please attach a chart image first.");
    if (tier === "guest") return setError("Please log in to analyze charts.");
    if (tier === "free" && trials <= 0) return setError("Trials exhausted. Upgrade to Premium for unlimited analyses.");

    try {
      setLoading(true);
      const buffer = await file.arrayBuffer();
      const hash = Array.from(new Uint8Array(buffer)).slice(0, 32).reduce((acc, n) => (acc + n) % 9973, 0);
      const dir = hash % 2 === 0 ? "LONG" : "SHORT";
      const base = 100 + (hash % 300);
      const entry = +(base + (dir === "LONG" ? 0.5 : -0.5)).toFixed(2);
      const sl = +(dir === "LONG" ? entry * 0.985 : entry * 1.015).toFixed(2);
      const tp1 = +(dir === "LONG" ? entry + (entry - sl) * 1.5 : entry - (sl - entry) * 1.5).toFixed(2);
      const tp2 = +(dir === "LONG" ? entry + (entry - sl) * 2.5 : entry - (sl - entry) * 2.5).toFixed(2);
      const conf = 6 + (hash % 41) / 10;

      const signal = formatTelegramSignal({
        pair: meta.pair || "BTCUSDT",
        tf: meta.tf || "1H",
        trend: dir === "LONG" ? "Bullish (trend‑aligned)" : "Bearish (trend‑aligned)",
        direction: dir,
        entry,
        sl,
        tp1,
        tp2,
        confidence: conf.toFixed(1),
        rationale:
          dir === "LONG"
            ? "Confluence around a key zone. Momentum supportive with bullish candle confirmation."
            : "Pullback into a key zone. Momentum supportive for sellers with bearish candle confirmation.",
      });

      setResult(signal);
      if (tier === "free") setTrials((t) => Math.max(0, (t || 0) - 1));
    } catch (e) {
      console.error(e);
      setError("Analysis failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return { file, preview, result, error, loading, onFileChange, analyze, setResult };
}

function formatTelegramSignal({ pair, tf, trend, direction, entry, sl, tp1, tp2, confidence, rationale }) {
  return [
    `$${pair} - ${tf} Chart (${direction} Setup)`,
    `> Trend: ${trend}`,
    `> Entry: $${entry}`,
    `> Stop Loss: $${sl}`,
    `> TP1: $${tp1}`,
    `> TP2: $${tp2}`,
    `> Confidence: ${confidence}/10`,
    "",
    rationale,
  ].join("\n");
}

function copy(text) {
  navigator.clipboard.writeText(text);
}

function Header({ tier, user, onLoginClick, onLogoutClick, onUpgradeClick }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/70 backdrop-blur">
      <Section className="flex h-16 items-center justify-between">
        <div className="flex items-center gap-2 font-semibold">
          <Sparkles className="h-5 w-5 text-sky-400" />
          <span>ivishX</span>
          <Badge variant="secondary" className="ml-2">AI Trading Assistant</Badge>
        </div>
        <nav className="flex items-center gap-2">
          <a href="#benefits" className="text-sm text-muted-foreground hover:text-foreground">Benefits</a>
          <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground">Pricing</a>
          <a href="#analyze" className="text-sm text-muted-foreground hover:text-foreground">Analyze</a>
          <Separator orientation="vertical" className="mx-2 h-4" />
          {user ? (
            <div className="flex items-center gap-2">
              <Badge variant={tier === "premium" ? "default" : "outline"} className="capitalize">{tier}</Badge>
              {tier !== "premium" && (
                <Button size="sm" variant="default" onClick={onUpgradeClick}>
                  <CreditCard className="mr-2 h-4 w-4" /> Upgrade
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={onLogoutClick}>
                Sign out
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={onLoginClick}>
              <LogIn className="mr-2 h-4 w-4" /> Sign in
            </Button>
          )}
        </nav>
      </Section>
    </header>
  );
}

function Hero({ onAnalyzeClick }) {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(56,189,248,0.15),transparent_60%)]" />
      <Section className="grid grid-cols-1 items-center gap-8 py-16 md:grid-cols-2">
        <div>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="text-4xl font-bold leading-tight md:text-5xl">
            Turn <GradientText>charts</GradientText> into <GradientText>signals</GradientText>.
          </motion.h1>
          <p className="mt-4 text-muted-foreground">
            Upload a TradingView screenshot and get a clean, Telegram-ready setup: bias, entry zone, SL/TPs, and confidence—without exposing your method.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <Button size="lg" onClick={onAnalyzeClick}>
              <UploadCloud className="mr-2 h-5 w-5" /> Attach & Analyze
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <a href="#benefits">Learn more</a>
            </Button>
          </div>
          <div className="mt-6 flex items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Privacy-first</div>
            <div className="flex items-center gap-2"><Zap className="h-4 w-4 text-yellow-500" /> Fast results</div>
            <div className="flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-indigo-500" /> Web-based</div>
          </div>
        </div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }} className="relative">
          <DemoCard />
        </motion.div>
      </Section>
    </div>
  );
}

function DemoCard() {
  return (
    <Card className="border-0 bg-gradient-to-br from-background to-muted shadow-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Rocket className="h-5 w-5 text-sky-400" /> How it benefits</CardTitle>
        <CardDescription>AI-drafted signals from your screenshots — your method stays private.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <Bullet title="Trend context first" desc="Bias before signals for clearer decisions." />
        <Bullet title="High‑probability zones" desc="Focus on quality pullbacks without exposing rules." />
        <Bullet title="Noise filtering" desc="Momentum & candles considered to reduce false starts." />
        <Bullet title="Risk tools built‑in" desc="Clear SL/TP suggestions and confidence scoring." />
      </CardContent>
    </Card>
  );
}

function Bullet({ title, desc }) {
  return (
    <div className="flex items-start gap-3">
      <Check className="mt-1 h-4 w-4 text-emerald-500" />
      <div>
        <div className="font-medium">{title}</div>
        <div className="text-sm text-muted-foreground">{desc}</div>
      </div>
    </div>
  );
}

function Benefits() {
  return (
    <Section id="benefits" className="py-16">
      <div className="mb-8">
        <h2 className="text-3xl font-semibold">What & how the indicator helps</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          ivishX turns your chart screenshots into clean, ready‑to‑use trade checklists and posts—without revealing the underlying method.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Faster decisions</CardTitle>
            <CardDescription>Cut analysis time from minutes to seconds.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            • Upload a chart and get an instant, structured read.<br/>
            • Clear bias, entry zone, SL/TP suggestions, and confidence score.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Consistent outputs</CardTitle>
            <CardDescription>Standardized, repeatable signal formatting.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            • Telegram-ready text with the same layout every time.<br/>
            • Helpful for journals, teams, and social sharing.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Private methodology</CardTitle>
            <CardDescription>We keep the internals abstracted.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            • No step‑by‑step rules or levels are exposed in the UI.<br/>
            • Your edge stays your edge.
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}

function Pricing({ tier, trials, onLoginClick, onUpgradeClick }) {
  return (
    <Section id="pricing" className="py-16">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-semibold">Choose your plan</h2>
        <p className="mt-2 text-muted-foreground">Start free, upgrade anytime. Free tier includes 5 analysis trials.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Free</CardTitle>
            <CardDescription>Login required • 5 analyses included</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Attach & Analyze (limited)</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Telegram-ready signal output</li>
              <li className="flex items-center gap-2"><Lock className="h-4 w-4 text-muted-foreground" /> API access (premium)</li>
            </ul>
            <div className="mt-4 text-sm"><Badge variant="outline">Trials left: {typeof trials === "number" ? trials : 0}</Badge></div>
          </CardContent>
          <CardFooter className="mt-auto">
            <Button className="w-full" onClick={onLoginClick}><LogIn className="mr-2 h-4 w-4" /> {tier === "guest" ? "Sign in to start" : "Switch to Free"}</Button>
          </CardFooter>
        </Card>
        <Card className="relative flex flex-col border-sky-300/50 ring-1 ring-sky-300/40">
          <Badge className="absolute right-4 top-4" variant="secondary">Recommended</Badge>
          <CardHeader>
            <CardTitle>Premium</CardTitle>
            <CardDescription>Unlimited analyses • Priority features</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Unlimited attach & analyze</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Export & sharing tools</li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-500" /> Priority roadmap access</li>
            </ul>
            <div className="mt-4">
              <div className="text-3xl font-bold">$15<span className="text-base font-normal text-muted-foreground">/mo</span></div>
            </div>
          </CardContent>
          <CardFooter className="mt-auto">
            <Button className="w-full" onClick={onUpgradeClick}><CreditCard className="mr-2 h-4 w-4" /> Upgrade to Premium</Button>
          </CardFooter>
        </Card>
      </div>
    </Section>
  );
}

function AnalyzePanel({ auth, analyzer }) {
  // Auto-filled defaults with smart detection + manual override
  const [allowManual, setAllowManual] = useState(false);
  const [pair, setPair] = useState("BTCUSDT");
  const [tf, setTf] = useState("1H");
  const [ocrEnabled, setOcrEnabled] = useState(false); // requires tesseract.js if set true
  const [detectedBy, setDetectedBy] = useState(null); // "filename" | "ocr" | "link"

  const FX = useMemo(
    () => new Set(["USD","EUR","JPY","GBP","AUD","CAD","CHF","NZD","INR","CNY","HKD","SGD","RUB","TRY","ZAR"]),
    []
  );

  const trialsBadge =
    auth.tier === "free" ? (
      <Badge variant="outline">Trials left: {typeof auth.trials === "number" ? auth.trials : 0}</Badge>
    ) : auth.tier === "premium" ? (
      <Badge>Unlimited</Badge>
    ) : null;

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const p = sp.get("pair");
      const t = sp.get("tf");
      if (p) { setPair(p.toUpperCase()); setDetectedBy("link"); }
      if (t) { setTf(normalizeTf(t)); setDetectedBy("link"); }
    } catch {}
  }, []);

  function normalizeTf(raw) {
    const u = String(raw || "").trim().toUpperCase();
    let m;
    if ((m = u.match(/^(\d+)\s*(M|MIN|MINUTE|MINUTES)$/))) return m[1] + "M";
    if ((m = u.match(/^(\d+)\s*(H|HR|HRS|HOUR|HOURS)$/))) return m[1] + "H";
    if ((m = u.match(/^(\d+)\s*(D|DAY|DAYS)$/))) return m[1] + "D";
    if ((m = u.match(/^(\d+)\s*W$/))) return m[1] + "W";
    if ((m = u.match(/^(\d+)\s*(MO|MON|MONTH|MONTHS)$/))) return m[1] + "MO";
    if (u === "D") return "1D";
    if (u === "W") return "1W";
    return u;
  }

  function detectFromName(name) {
    const base = name.replace(/\.[^.]+$/, "");
    const u = base.toUpperCase().replace(/[^A-Z0-9_\-]/g, " ");
    const tfMatch = u.match(/\b((?:[1-9]|[12][0-9]|30|45)(?:M|MIN)|(?:[1-9]|1[0-2])(?:H|HR|HRS)|(?:1|2|3)D|1W|1MO)\b/);
    const tf = tfMatch ? normalizeTf(tfMatch[1]) : null;

    const candidates = [];
    let m;
    if ((m = u.match(/\b[A-Z0-9]{2,10}(?:USDT|USD|USDC|BTC|ETH|PERP)\b/))) candidates.push(m[0]);
    if ((m = u.match(/\b(NAS100|US100|SPX|SP500|NDX|DJI|XAUUSD|XAGUSD|XAU|XAG|GOLD|SILVER|WTI|BRENT|OIL|NIFTY|NIFTY50|BANKNIFTY)\b/))) candidates.push(m[0]);
    if ((m = u.match(/\b[A-Z]{6}\b/))) {
      const s = m[0];
      const a = s.slice(0,3), b = s.slice(3,6);
      if (FX.has(a) && FX.has(b)) candidates.push(s);
    }

    const pair = candidates[0] || null;
    const source = pair || tf ? "filename" : null;
    return { pair, tf, source };
  }

  async function detectFromOCR(file) {
    try {
      // const res = await Tesseract.recognize(file, "eng");
      // const text = (res && res.data && res.data.text ? res.data.text : "").toUpperCase();
      const text = ""; // OCR disabled by default to keep bundle light
      const candidates = [];
      let m;
      if ((m = text.match(/\b[A-Z0-9]{2,10}(?:USDT|USD|USDC|BTC|ETH|PERP)\b/))) candidates.push(m[0]);
      if ((m = text.match(/\b(NAS100|US100|SPX|SP500|NDX|DJI|XAUUSD|XAGUSD|NIFTY|NIFTY50|BANKNIFTY)\b/))) candidates.push(m[0]);
      if ((m = text.match(/\b[A-Z]{6}\b/))) {
        const s = m[0];
        const a = s.slice(0,3), b = s.slice(3,6);
        if (FX.has(a) && FX.has(b)) candidates.push(s);
      }
      const pair = candidates[0] || null;
      const tfMatch = text.match(/\b((?:[1-9]|[12][0-9]|30|45)(?:M|MIN)|(?:[1-9]|1[0-2])(?:H|HR|HRS)|(?:1|2|3)D|1W|1MO)\b/);
      const tf = tfMatch ? normalizeTf(tfMatch[1]) : null;
      return { pair, tf, source: "ocr" };
    } catch {
      return { pair: null, tf: null, source: null };
    }
  }

  const onFileChangeIntercept = async (e) => {
    onFileChange(e);
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const n = detectFromName(f.name);
    let applied = false;
    if (n.pair && !allowManual) { setPair(n.pair); setDetectedBy(n.source); applied = true; }
    if (n.tf && !allowManual) { setTf(n.tf); setDetectedBy(n.source); applied = true; }
    if (!applied && ocrEnabled) {
      const o = await detectFromOCR(f);
      if (o.pair && !allowManual) { setPair(o.pair); setDetectedBy(o.source); applied = true; }
      if (o.tf && !allowManual) { setTf(o.tf); setDetectedBy(o.source); applied = true; }
    }
  };

  const { onFileChange, ...restAnalyzer } = analyzer;

  const handleAnalyze = () => {
    analyzer.analyze({ pair, tf });
  };

  return (
    <Section id="analyze" className="py-16">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold">Attach image & analyze</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">Upload a TradingView screenshot. We parse structure, zones, momentum and candle context to draft a signal — without revealing your rules.</p>
        </div>
        {trialsBadge}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Upload chart</CardTitle>
            <CardDescription>PNG or JPG works best</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Label htmlFor="pair">Pair</Label>
            <Input id="pair" value={pair} onChange={(e) => setPair(e.target.value.toUpperCase())} placeholder="e.g., BTCUSDT" disabled={!allowManual} />

            <Label htmlFor="tf" className="mt-2">Timeframe</Label>
            <Input id="tf" value={tf} onChange={(e) => setTf(normalizeTf(e.target.value))} placeholder="e.g., 1H" disabled={!allowManual} />

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {!allowManual ? (
                <>
                  <span>Auto-filled.</span>
                  {detectedBy && <Badge variant="outline">Detected from {detectedBy}</Badge>}
                </>
              ) : (
                <span>Manual mode enabled.</span>
              )}
            </div>

            <div className="rounded-2xl border border-dashed p-6 text-center">
              {restAnalyzer.preview ? (
                <img src={restAnalyzer.preview} alt="preview" className="mx-auto max-h-64 rounded-xl object-contain" />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                  <ImagePlus className="h-10 w-10 text-sky-400" />
                  Drop your chart here or click to upload
                </div>
              )}
              <Input id="file" type="file" accept="image/*" onChange={onFileChangeIntercept} className="mt-4" />
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Switch id="manual" checked={allowManual} onCheckedChange={setAllowManual} />
                <Label htmlFor="manual">Enter manually</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch id="ocr" checked={ocrEnabled} onCheckedChange={setOcrEnabled} />
                <Label htmlFor="ocr">Try OCR (beta)</Label>
              </div>
            </div>
            <Button size="lg" onClick={handleAnalyze} disabled={restAnalyzer.loading}>
              {restAnalyzer.loading ? "Analyzing…" : "Analyze"}
            </Button>
          </CardFooter>
        </Card>

        <Card className="h-full">
          <CardHeader>
            <CardTitle>Result</CardTitle>
            <CardDescription>Telegram-ready signal</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {restAnalyzer.error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{restAnalyzer.error}</div>
            )}
            {restAnalyzer.result ? (
              <Textarea value={restAnalyzer.result} className="min-h-[280px] font-mono" readOnly />
            ) : (
              <div className="min-h-[280px] rounded-xl border p-6 text-sm text-muted-foreground">Your signal will appear here after analysis.</div>
            )}
          </CardContent>
          <CardFooter className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">Copy & share to Telegram, Discord, or X.</div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => restAnalyzer.result && copy(restAnalyzer.result)}>Copy</Button>
              <Button variant="ghost" asChild>
                <a href="#pricing">Upgrade</a>
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </Section>
  );
}

function Footer() {
  return (
    <footer className="border-t py-10">
      <Section className="flex flex-col items-center justify-between gap-4 md:flex-row">
        <div className="text-sm text-muted-foreground">© {new Date().getFullYear()} ivishX. All rights reserved.</div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <a href="#benefits" className="hover:text-foreground">Benefits</a>
          <a href="#pricing" className="hover:text-foreground">Pricing</a>
          <a href="#analyze" className="hover:text-foreground">Analyze</a>
        </div>
      </Section>
    </footer>
  );
}

function AuthDialog({ open, onOpenChange, onLogin }) {
  const [email, setEmail] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <p className="text-xs text-muted-foreground">Free tier gets 5 trial analyses. Upgrade anytime.</p>
        </div>
        <DialogFooter>
          <Button className="w-full" onClick={() => onLogin(email)} disabled={!email}>
            <LogIn className="mr-2 h-4 w-4" /> Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UpgradeDialog({ open, onOpenChange, onUpgrade, locked = false }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upgrade to Premium</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p>Unlock unlimited analyses, priority features, and pro export tools.</p>
          <div className="rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-lg font-semibold">Premium</div>
                <div className="text-muted-foreground">Unlimited analyses</div>
              </div>
              <div className="text-3xl font-bold">$15<span className="text-base font-normal text-muted-foreground">/mo</span></div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Demo checkout is simulated. Replace with Stripe Checkout for production.</p>
        </div>
        <DialogFooter>
          <Button className="w-full" onClick={onUpgrade}>
            <CreditCard className="mr-2 h-4 w-4" /> Proceed to Checkout
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function IvishXApp() {
  const auth = useAuth();
  const analyzer = useImageAnalyzer({ tier: auth.tier, trials: auth.trials, setTrials: auth.setTrials });

  const [authOpen, setAuthOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const onLoginClick = () => setAuthOpen(true);
  const onLogoutClick = () => auth.logout();
  const onUpgradeClick = () => setUpgradeOpen(true);

  const handleLogin = async (email) => {
    await auth.login(email);
    setAuthOpen(false);
  };

  const handleUpgrade = async () => {
    const ok = await auth.upgradeToPremium();
    if (ok) setUpgradeOpen(false);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header tier={auth.tier} user={auth.user} onLoginClick={onLoginClick} onLogoutClick={onLogoutClick} onUpgradeClick={onUpgradeClick} />
      <main>
        <Hero onAnalyzeClick={() => document.getElementById("analyze")?.scrollIntoView({ behavior: "smooth" })} />
        <Benefits />
        <Pricing tier={auth.tier} trials={auth.trials} onLoginClick={onLoginClick} onUpgradeClick={onUpgradeClick} />
        <AnalyzePanel auth={auth} analyzer={analyzer} />
      </main>
      <Footer />
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onLogin={handleLogin} />
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} onUpgrade={handleUpgrade} />
    </div>
  );
}
