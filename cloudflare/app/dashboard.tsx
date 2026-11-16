'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {createPortal} from 'react-dom';
import {
  Activity,
  Users,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Clapperboard,
  Clock3,
  ExternalLink,
  FlaskConical,
  Heart,
  Kanban,
  LayoutDashboard,
  LogOut,
  Minus,
  Palette,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Monitor,
  Menu,
  Sparkles,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Clip,
  State,
  conversion,
  engagement,
  origins,
  platforms,
  stateSchema,
  statuses,
  totals,
} from '@/lib/model';
import { seed } from '@/lib/seed';
import Generator from './generator';
import Channels from './channels';
import MetricoolLink from './metricool-link';
import StudioCommand from './studio-command';
import StudioHome from './studio-home';
import MobileSheet from './mobile-sheet';
import { watchAverage, durationSummary, weekBounds } from '@/lib/insights';

type Tab = 'overview' | 'generator' | 'content' | 'calendar' | 'audience' | 'tests';
type ContentView = 'cards' | 'table' | 'kanban';
type ChartMode = 'views' | 'retention';
type EditorTab = 'plan' | 'metrics';
type ThemeId = 'indigo' | 'ember' | 'emerald';

const THEMES: { id: ThemeId; label: string; dot: string }[] = [
  { id: 'indigo', label: 'Indigo Studio', dot: '#6366f1' },
  { id: 'ember', label: 'Sunset Ember', dot: '#f97316' },
  { id: 'emerald', label: 'Obsidian Emerald', dot: '#10b981' },
];

const fmt = (v: number | null | undefined, d = 0) =>
  v === null || v === undefined
    ? '—'
    : v.toLocaleString('pt-BR', { maximumFractionDigits: d });

const day = (date: string) =>
  new Date(date + 'T12:00:00-03:00')
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
    .replace('.', '');

const when = (date: string) =>
  new Date(date + 'T12:00:00-03:00').toLocaleDateString('pt-BR', {
    weekday: 'long',
  });

const cx = (...x: (string | false | null | undefined)[]) =>
  x.filter(Boolean).join(' ');

function PlatformIcon({ name, size = 14 }: { name: string; size?: number }) {
  if (name === 'TikTok') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1Z" />
      </svg>
    );
  }
  if (name === 'Instagram') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M4 3h5v6.5L15.5 3H21l-7.2 8.2L21 21h-5.6l-6.4-7.4V21H4V3Z" />
    </svg>
  );
}

function NetworkBadge({ name }: { name: string }) {
  const styles =
    name === 'TikTok'
      ? 'bg-[#ff2c55]/12 text-[#ff7a95] border-[#ff2c55]/30'
      : name === 'Instagram'
      ? 'bg-[#e1306c]/12 text-[#f472b6] border-[#e1306c]/30'
      : 'bg-[#53fc18]/12 text-[#70ff42] border-[#53fc18]/30';
  return (
    <span className={cx('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border', styles)}>
      <PlatformIcon name={name} size={13} />
      {name}
    </span>
  );
}

function StatusBadge({ name }: { name: string }) {
  const styles =
    name === 'Publicado'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : name === 'Agendado'
      ? 'bg-indigo-500/15 text-[var(--accent-light)] border-indigo-500/30'
      : name === 'Pronto'
      ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
      : name === 'Em edição'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  return (
    <span className={cx('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap', styles)}>
      {name === 'Agendado' && <Clock3 size={12} />}
      {name === 'Publicado' && <Check size={12} />}
      {name}
    </span>
  );
}

function OriginBadge({ name }: { name: string }) {
  const styles =
    name === 'Orgânico'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
      : name === 'Pago'
      ? 'bg-purple-500/15 text-purple-300 border-purple-500/35'
      : name === 'Misto'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
      : 'bg-slate-700/40 text-slate-300 border-slate-600/50';
  return (
    <span className={cx('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border whitespace-nowrap', styles)}>
      <span
        className={cx(
          'w-1.5 h-1.5 rounded-full',
          name === 'Orgânico'
            ? 'bg-emerald-400'
            : name === 'Pago'
            ? 'bg-purple-400'
            : name === 'Misto'
            ? 'bg-amber-400'
            : 'bg-slate-400'
        )}
      />
      {name}
    </span>
  );
}

function download(name: string, contents: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contents], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Dashboard({ preview }: { preview: boolean }) {
  const [state, setState] = useState<State>(seed);
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState<Tab>('overview');
  const [contentView, setContentView] = useState<ContentView>('cards');
  const [chartMode, setChartMode] = useState<ChartMode>('views');
  const [theme, setTheme] = useState<ThemeId>('indigo');
  const [mobileMode, setMobileMode] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'connecting' | 'live' | 'retrying'>('connecting');
  const [pageActive, setPageActive] = useState(true);

  const [network, setNetwork] = useState('Todas');
  const [search, setSearch] = useState('');
  const [origin, setOrigin] = useState('Todas');
  const [status, setStatus] = useState('Todos');
  const [editing, setEditing] = useState<Clip | null>(null);
  const [imported, setImported] = useState<State | null>(null);
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    noIntro: true,
    keepVoice: true,
    callToKick: false,
  });

  const upload = useRef<HTMLInputElement>(null);
  const saving = useRef(false);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('jamal_theme') as ThemeId | null;
      if (savedTheme && THEMES.some((t) => t.id === savedTheme)) {
        setTheme(savedTheme);
        document.documentElement.setAttribute('data-theme', savedTheme);
      }
      setMobileMode(localStorage.getItem('jamal_layout') === 'mobile');
      if (window.innerWidth < 768) {
        setContentView('cards');
      }
    } catch {}
  }, []);

  function selectTheme(next: ThemeId) {
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('jamal_theme', next);
    } catch {}
  }

  function selectLayout(compact: boolean) {
    setMobileMode(compact);
    if (compact && contentView === 'table') setContentView('cards');
    try { localStorage.setItem('jamal_layout', compact ? 'mobile' : 'pc'); } catch {}
  }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!editing && !imported && !mobileMenuOpen && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setCommandOpen(open => !open);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [editing, imported, mobileMenuOpen]);

  useEffect(() => {
    window.scrollTo({top:0,left:0,behavior:'instant'});
  }, [tab]);

  async function reload() {
    if (preview) {
      setNotice('Prévia ativa: os dados ficam salvos nesta sessão de teste.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/state', { cache: 'no-store' });
      const data = (await r.json()) as {
        error?: string;
        state: unknown;
        revision: number;
        updatedAt: string | null;
      };
      if (!r.ok) throw Error(data.error || 'Falha ao carregar.');
      const parsed = stateSchema.safeParse(data.state);
      if (!parsed.success) throw Error('Os dados salvos precisam de revisão.');
      setState(parsed.data);
      setRevision(data.revision);
      setSavedAt(data.updatedAt);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!preview) void reload();
  }, []);

  useEffect(() => {
    const visibility = () => setPageActive(!document.hidden);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);

  useEffect(() => {
    if (preview || loading || busy || editing || imported || !pageActive) return;
    const controller = new AbortController();
    let source: EventSource | null = null,
      running = false;
    function accept(data: { state: unknown; revision: number; updatedAt: string | null }) {
      const parsed = stateSchema.safeParse(data.state);
      if (!controller.signal.aborted && parsed.success && data.revision > revision) {
        setState(parsed.data);
        setRevision(data.revision);
        setSavedAt(data.updatedAt);
      }
    }
    async function fallback() {
      if (running || !navigator.onLine || source?.readyState === EventSource.OPEN) return;
      running = true;
      try {
        const r = await fetch('/api/state', { cache: 'no-store', signal: controller.signal });
        if (r.ok) accept((await r.json()) as { state: unknown; revision: number; updatedAt: string | null });
      } catch {} finally {
        running = false;
      }
    }
    function connect() {
      source?.close();
      source = null;
      if (!navigator.onLine) {
        setSyncStatus('retrying');
        return;
      }
      if (!('EventSource' in window)) {
        setSyncStatus('retrying');
        void fallback();
        return;
      }
      setSyncStatus('connecting');
      source = new EventSource('/api/live');
      source.addEventListener('state', (event) => {
        try {
          accept(JSON.parse((event as MessageEvent).data));
          setSyncStatus('live');
        } catch {
          setSyncStatus('retrying');
        }
      });
      source.addEventListener('unavailable', () => {
        source?.close();
        source = null;
        setSyncStatus('retrying');
        void fallback();
      });
      source.onerror = () => setSyncStatus('retrying');
    }
    const offline = () => {
      source?.close();
      source = null;
      setSyncStatus('retrying');
    };
    connect();
    const timer = setInterval(() => {
      if (!source && navigator.onLine) connect();
      void fallback();
    }, 10000);
    window.addEventListener('online', connect);
    window.addEventListener('offline', offline);
    return () => {
      controller.abort();
      source?.close();
      clearInterval(timer);
      window.removeEventListener('online', connect);
      window.removeEventListener('offline', offline);
    };
  }, [preview, loading, busy, editing, imported, revision, pageActive]);

  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(''), 5500);
      return () => clearTimeout(timer);
    }
  }, [notice]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) {
        setEditing(null);
        setImported(null);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [busy]);

  async function persist(next: State, customNotice?: string) {
    if (saving.current) return false;
    const parsed = stateSchema.safeParse(next);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Dados inválidos.');
      return false;
    }
    if (preview) {
      setState(parsed.data);
      setNotice(
        customNotice || 'Alteração aplicada na prévia. Na versão publicada, salva na sua conta.'
      );
      return true;
    }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: parsed.data, revision }),
      });
      const data = (await r.json()) as {
        error?: string;
        state: unknown;
        revision: number;
        updatedAt: string | null;
      };
      if (!r.ok) throw Error(data.error || 'Falha ao salvar.');
      setState(parsed.data);
      setRevision(data.revision);
      setSavedAt(data.updatedAt);
      setNotice(customNotice || 'Dados salvos na sua conta.');
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function newClip(presetHook = '') {
    setEditing({
      id: crypto.randomUUID(),
      title: '',
      platform: network !== 'Todas' ? (network as Clip['platform']) : 'TikTok',
      status: 'Ideia',
      origin: 'Orgânico',
      date: new Date().toLocaleDateString('sv-SE', {
        timeZone: 'America/Sao_Paulo',
      }),
      time: '10:00',
      url: '',
      duration: null,
      views: null,
      likes: null,
      comments: null,
      shares: null,
      followers: null,
      avgWatch: null,
      completion: null,
      spend: null,
      notes: '',
      hook: presetHook,
      metricsAt: '',
    });
  }

  async function saveClip(c: Clip) {
    const has = state.clips.some((x) => x.id === c.id);
    const next = {
      ...state,
      clips: has
        ? state.clips.map((x) => (x.id === c.id ? c : x))
        : [c, ...state.clips],
    };
    if (await persist(next)) setEditing(null);
  }

  async function deleteClip(id: string) {
    const next = {
      ...state,
      clips: state.clips.filter((x) => x.id !== id),
    };
    if (await persist(next, 'Conteúdo removido do painel.')) {
      setEditing(null);
    }
  }

  async function quickUpdateClip(id: string, patch: Partial<Clip>, msg?: string) {
    const next = {
      ...state,
      clips: state.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    };
    await persist(next, msg);
  }

  function reviewOrigins() {
    setTab('content');
    setOrigin('Não separado');
    setStatus('Publicado');
    setSearch('');
  }

  async function adjustWeeklyGoal(delta: number) {
    const nextGoal = Math.min(30, Math.max(1, state.weeklyGoal + delta));
    if (nextGoal === state.weeklyGoal) return;
    await persist(
      { ...state, weeklyGoal: nextGoal },
      `Meta semanal ajustada para ${nextGoal} cortes.`
    );
  }

  const filtered = useMemo(
    () =>
      state.clips.filter(
        (c) =>
          (network === 'Todas' || c.platform === network) &&
          (tab !== 'content' || ((origin === 'Todas' || c.origin === origin) &&
          (status === 'Todos' || c.status === status) &&
          (!search ||
            `${c.title} ${c.hook} ${c.notes}`
              .toLocaleLowerCase()
              .includes(search.toLocaleLowerCase()))))
      ),
    [state, network, origin, status, search, tab]
  );

  const measure = useMemo(() => totals(filtered), [filtered]);

  const measured = useMemo(
    () =>
      filtered
        .filter((c) => c.status === 'Publicado' && c.views !== null)
        .sort((a, b) => (b.views ?? 0) - (a.views ?? 0)),
    [filtered]
  );

  const scheduled = useMemo(
    () =>
      state.clips
        .filter((c) => c.status === 'Agendado')
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [state.clips]
  );

  const groups = useMemo(
    () =>
      Object.values(
        scheduled.reduce<Record<string, Clip[]>>((o, c) => {
          (o[c.date + c.time + c.title] ??= []).push(c);
          return o;
        }, {})
      ),
    [scheduled]
  );

  const avgWatchOverall = watchAverage(measured);
  const unknownCount = filtered.filter(
    (c) => c.status === 'Publicado' && c.origin === 'Não separado'
  ).length;
  const currentWeek = weekBounds(
    new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  );
  const networkScheduled = scheduled.filter(
    (c) => network === 'Todas' || c.platform === network
  );
  const weeklyScheduled = networkScheduled.filter(
    (c) => c.date >= currentWeek.start && c.date <= currentWeek.end
  );
  const weeklyCount = new Set(weeklyScheduled.map((c) => c.date + c.time + c.title)).size;
  const plannedCount = new Set(networkScheduled.map((c) => c.date + c.time + c.title)).size;
  const plannedDurations = durationSummary(networkScheduled);
  const publishedDurations = durationSummary(
    filtered.filter((c) => c.status === 'Publicado')
  );
  const durationText = (summary: ReturnType<typeof durationSummary>) =>
    summary
      ? `${fmt(summary.min, 2)}s a ${fmt(summary.max, 2)}s (média ${fmt(
          summary.average,
          2
        )}s)`
      : 'duração não informada';

  const totalMeasuredViews = measure.organic + measure.paid + measure.unseparated;
  const organicPct =
    totalMeasuredViews > 0
      ? Math.round((measure.organic / totalMeasuredViews) * 100)
      : 0;
  const weeklyProgressPct = Math.min(
    100,
    Math.round((weeklyCount / Math.max(1, state.weeklyGoal)) * 100)
  );

  const reference = state.clips.find((c) => c.id === 'tk-7705566699751345429');

  const chartData = useMemo(
    () =>
      measured.map((c) => ({
        id: c.id,
        name: c.title.length > 22 ? c.title.slice(0, 22) + '…' : c.title,
        fullTitle: c.title,
        platform: c.platform,
        origin: c.origin,
        views: c.views ?? 0,
        avgWatch: c.avgWatch,
        duration: c.duration,
        retentionPct:
          c.duration && c.avgWatch !== null
            ? Number(((c.avgWatch / c.duration) * 100).toFixed(1))
            : null,
      })),
    [measured]
  );

  async function readImport(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > 1_000_000)
        throw Error('Use um arquivo JSON de até 1 MB.');
      const raw = JSON.parse(await file.text());
      const s = stateSchema.safeParse(raw.state ?? raw);
      if (!s.success)
        throw Error('Arquivo inválido: ' + s.error.issues[0]?.message);
      setImported(s.data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (upload.current) upload.current.value = '';
    }
  }

  async function confirmImport() {
    if (!imported) return;
    const map = new Map(state.clips.map((c) => [c.id, c]));
    imported.clips.forEach((c) => map.set(c.id, c));
    if (
      await persist(
        { ...state, clips: [...map.values()] },
        'Importação concluída com sucesso.'
      )
    ) {
      setImported(null);
    }
  }

  function exportCsv() {
    const cols: (keyof Clip)[] = [
      'title',
      'platform',
      'status',
      'origin',
      'date',
      'time',
      'duration',
      'views',
      'avgWatch',
      'completion',
      'likes',
      'comments',
      'shares',
      'followers',
      'spend',
      'url',
      'metricsAt',
      'notes',
    ];
    const cell = (v: unknown) => {
      let s = String(v ?? '');
      if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    download(
      'jamal-resultados.csv',
      '\uFEFF' +
        [
          cols.map(cell).join(';'),
          ...filtered.map((c) => cols.map((k) => cell(c[k])).join(';')),
        ].join('\r\n'),
      'text/csv;charset=utf-8'
    );
  }

  const nav = [
    {
      id: 'overview',
      label: 'Meu estúdio',
      shortLabel: 'Início',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'generator',
      label: 'Estúdio de cortes',
      shortLabel: 'Cortes',
      icon: Clapperboard,
      badge: null,
    },
    {
      id: 'content',
      label: 'Biblioteca',
      shortLabel: 'Vídeos',
      icon: Table2,
      badge: state.clips.length,
    },
    {
      id: 'calendar',
      label: 'Agenda da semana',
      shortLabel: 'Agenda',
      icon: CalendarDays,
      badge: groups.length,
    },
    {id: 'audience', label: 'Audiência e resultados', shortLabel: 'Métricas', icon: Users, badge: null},
    {
      id: 'tests',
      label: 'Experimentos',
      shortLabel: 'Testes',
      icon: FlaskConical,
      badge: null,
    },
  ] as const;

  return (
    <div
      className={cx(
        'dashboard-shell min-h-screen flex flex-col lg:flex-row text-[#f8fafc]',
        mobileMode && 'is-mobile-mode'
      )}
    >
      {/* SIDEBAR / MOBILE HEADER + BOTTOM NAV */}
      <aside className="dashboard-sidebar w-full lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 border-b lg:border-b-0 lg:border-r flex flex-col z-20">
        <div className="p-4 sm:p-5 flex items-center justify-between lg:justify-start gap-3 border-b border-[var(--line)]">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setTab('overview');
            }}
            className="flex items-center gap-3 group"
            aria-label="Jamal Studio Pro"
          >
            <span
              className="w-10 h-10 rounded-xl text-white grid place-items-center text-xl font-black shadow-lg group-hover:scale-105 transition-transform"
              style={{
                background: 'var(--accent)',
                boxShadow: 'none',
              }}
            >
              J
            </span>
            <div>
              <span className="text-base font-extrabold tracking-wide block leading-none text-white">
                JAMAL STUDIO
              </span>
              <small className="text-[10px] font-semibold tracking-widest text-slate-400 block mt-1">
                CREATOR WORKSPACE
              </small>
            </div>
          </a>

          <div className="mobile-header-actions"><button aria-label="Buscar no estúdio" onClick={() => setCommandOpen(true)}><Search size={19}/></button><button aria-label="Criar conteúdo" disabled={loading||busy} onClick={() => newClip()}><Plus size={21}/></button><button aria-label="Opções do estúdio" onClick={() => setMobileMenuOpen(true)}><Menu size={20}/></button></div>
        </div>

        {/* Navigation */}
        <div className="px-3 py-2 lg:py-5">

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
            {nav.map((n) => {
              const Icon = n.icon;
              const active = tab === n.id;
              return (
                <React.Fragment key={n.id}>{n.id==='overview'&&<span className="studio-nav-section">PRODUÇÃO</span>}{n.id==='audience'&&<span className="studio-nav-section">ANÁLISE</span>}<button
                  key={n.id}
                  data-screen={n.id}
                  onClick={() => {setTab(n.id);if(tab===n.id)window.scrollTo({top:0,left:0,behavior:'instant'})}}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap',
                    active
                      ? 'bg-white/10 text-white border border-white/20 shadow-sm'
                      : 'text-slate-400 hover:bg-[var(--panel-hover)] hover:text-white border border-transparent'
                  )}
                  style={
                    active
                      ? {
                          background: 'var(--accent-dim)',
                          borderColor: 'var(--accent)',
                          color: '#ffffff',
                        }
                      : undefined
                  }
                >
                  <Icon size={17} />
                  <span className="studio-nav-full">{n.label}</span><span className="studio-nav-short">{n.shortLabel}</span>
                  {n.badge !== null && (
                    <span
                      className={cx(
                        'ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums',
                        active
                          ? 'bg-white/15 text-white'
                          : 'bg-[var(--panel-hover)] text-slate-400'
                      )}
                    >
                      {n.badge}
                    </span>
                  )}
                </button></React.Fragment>
              );
            })}
            <button className="mobile-more-navigation" aria-label="Mais opções" aria-current={tab==='calendar'||tab==='tests'?'page':undefined} onClick={() => setMobileMenuOpen(true)}><Menu size={19}/><span>Mais</span></button>
          </nav>
        </div>

        <details className="studio-sidebar-goal desktop-only hidden lg:block"><summary><Target size={14}/>Meta semanal<span>{weeklyCount}/{state.weeklyGoal}</span></summary>        {/* Weekly Goal Widget in Sidebar */}
        <div className="desktop-only hidden lg:block mx-4 my-2 p-4 rounded-2xl bg-[var(--panel)] border border-[var(--line)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Target size={15} className="text-[var(--accent-light)]" /> Meta da Semana
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void adjustWeeklyGoal(-1)}
                aria-label="Diminuir meta semanal"
                className="w-6 h-6 rounded-lg bg-[var(--side)] border border-[var(--line-strong)] grid place-items-center text-xs hover:border-indigo-400"
              >
                <Minus size={12} />
              </button>
              <span className="text-xs font-bold px-1.5 tabular-nums">
                {state.weeklyGoal}
              </span>
              <button
                type="button"
                onClick={() => void adjustWeeklyGoal(1)}
                aria-label="Aumentar meta semanal"
                className="w-6 h-6 rounded-lg bg-[var(--side)] border border-[var(--line-strong)] grid place-items-center text-xs hover:border-indigo-400"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
          <div className="flex items-baseline justify-between text-xs mb-1.5">
            <span className="text-slate-300">
              <b>{weeklyCount}</b> de <b>{state.weeklyGoal}</b> cortes nesta semana
            </span>
            <span className="text-[var(--accent-light)] font-bold tabular-nums">
              {weeklyProgressPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#08090e] overflow-hidden border border-[var(--line)]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${weeklyProgressPct}%`,
                background: 'linear-gradient(90deg, var(--accent), var(--secondary-accent))',
              }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
            Constância com cortes em Full HD 1080p extraídos na nuvem.
          </p>
        </div>

        {/* Official Channels */}
</details>
        <div className="desktop-only hidden lg:block mt-auto px-4 pt-3 pb-2">
          <p className="text-[10px] font-bold tracking-widest text-slate-400 uppercase px-2 mb-2">
            Canais Oficiais
          </p>
          <div className="space-y-1">
            <a
              href="https://kick.com/jama1bieber"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-300 hover:bg-[var(--panel-hover)] hover:text-white transition-colors"
            >
              <span className="w-6 h-6 rounded-md bg-[#53fc18]/15 text-[#53fc18] grid place-items-center">
                <PlatformIcon name="Kick" size={13} />
              </span>
              <span className="font-medium">Kick · jama1bieber</span>
              <ArrowUpRight size={14} className="ml-auto text-slate-500" />
            </a>
            <a
              href="https://www.tiktok.com/@canaljamal01"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-300 hover:bg-[var(--panel-hover)] hover:text-white transition-colors"
            >
              <span className="w-6 h-6 rounded-md bg-[#ff2c55]/15 text-[#ff7a95] grid place-items-center">
                <PlatformIcon name="TikTok" size={13} />
              </span>
              <span className="font-medium">TikTok · @canaljamal01</span>
              <ArrowUpRight size={14} className="ml-auto text-slate-500" />
            </a>
            <a
              href="https://www.instagram.com/canaljamal01/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-300 hover:bg-[var(--panel-hover)] hover:text-white transition-colors"
            >
              <span className="w-6 h-6 rounded-md bg-[#e1306c]/15 text-[#f472b6] grid place-items-center">
                <PlatformIcon name="Instagram" size={13} />
              </span>
              <span className="font-medium">Instagram · @canaljamal01</span>
              <ArrowUpRight size={14} className="ml-auto text-slate-500" />
            </a>
          </div>
        </div>

        {/* Owner Footer */}
        <div className="desktop-only hidden lg:flex items-center gap-3 p-4 mt-2 border-t border-[var(--line)] bg-[#08090e]/60">
          <div className="w-9 h-9 rounded-full bg-indigo-500/15 border border-indigo-500/40 text-[var(--accent-light)] font-bold grid place-items-center text-sm">
            J
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">Jamal</div>
            <div className="text-[11px] text-slate-400">Espaço privado de Jamal</div>
          </div>
          {!preview && (
            <button
              type="button"
              title="Encerrar sessão"
              onClick={async () => {
                try {
                  const r = await fetch('/api/auth/logout', { method: 'POST' });
                  if (!r.ok) throw Error();
                  window.location.assign('/');
                } catch {
                  alert('Não foi possível encerrar a sessão. Tente novamente.');
                }
              }}
              className="ml-auto p-2 rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 transition-colors"
            >
              <LogOut size={15} />
            </button>
          )}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main id="top" className="dashboard-main flex-1 lg:ml-64 min-w-0">
        {/* Topbar */}
        <header className="dashboard-topbar h-16 border-b sticky top-0 z-10 px-3 sm:px-8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
            <span className="hidden sm:inline">Jamal Studio</span>
            <ChevronRight size={14} className="hidden sm:inline" />
            <strong className="text-white font-bold truncate">
              {nav.find((n) => n.id === tab)?.label}
            </strong>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <details className="studio-theme-menu" onKeyDown={event => {if(event.key === 'Escape'){event.currentTarget.open = false;event.currentTarget.querySelector('summary')?.focus()}}}>
              <summary aria-label="Escolher tema" title="Escolher tema"><Palette size={15}/><span>Tema</span></summary>
              <div className="studio-theme-options" role="group" aria-label="Escolher paleta de cores">{THEMES.map(t => <button key={t.id} type="button" title={`Paleta ${t.label}`} aria-pressed={theme === t.id} onClick={() => {selectTheme(t.id);const menu = document.querySelector<HTMLDetailsElement>('.studio-theme-menu');if(menu){menu.open=false;menu.querySelector('summary')?.focus()}}}><span style={{backgroundColor:t.dot}}/>{t.label}{theme === t.id && <Check size={13}/>}</button>)}</div>
            </details>

            <div className="studio-view-modes" role="group" aria-label="Modo de visualização">
              <button type="button" aria-label="Layout PC" aria-pressed={!mobileMode} title="Layout PC" onClick={() => selectLayout(false)}><Monitor size={15}/><span>PC</span></button>
              <button type="button" aria-label="Layout mobile" aria-pressed={mobileMode} title="Layout mobile" onClick={() => selectLayout(true)}><Smartphone size={15}/><span>Mobile</span></button>
            </div>
            <button className="studio-command-trigger" onClick={() => setCommandOpen(true)} aria-label="Buscar no estúdio"><Search size={15}/><span>Buscar</span><kbd>⌘ / Ctrl K</kbd></button>

            <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-300 bg-[var(--panel)] border border-[var(--line)] px-3 py-1.5 rounded-full">
              <Clock3 size={13} className="text-[var(--accent-light)]" />
              {savedAt
                ? 'Salvo ' +
                  new Date(savedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Aguardando sincronização'}
            </span>

            <button
              onClick={() => newClip()}
              disabled={loading || busy}
              className="studio-desktop-create primary"
            >
              <Plus size={15} /> Novo conteúdo
            </button>

            {!preview && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const r = await fetch('/api/auth/logout', { method: 'POST' });
                    if (!r.ok) throw Error();
                    window.location.assign('/');
                  } catch {
                    alert('Não foi possível encerrar a sessão.');
                  }
                }}
                className="studio-mobile-logout secondary !py-1.5 !px-2.5 !text-xs"
              >
                Sair
              </button>
            )}
          </div>
        </header>

        <div className="dashboard-content mx-auto p-4 sm:p-8 space-y-6">
          {/* Hero Row */}
          <div className={cx("dashboard-hero flex flex-col md:flex-row md:items-end justify-between gap-4", tab === "overview" && "studio-home-intro")}>
            <div>
              <div className="studio-eyebrow"><span /> JAMAL / CREATOR STUDIO</div>
              <h1 className="dashboard-title font-extrabold tracking-tight text-white">
                {tab === 'overview'
                  ? 'Seu conteúdo. Próximo nível.'
                  : tab === 'content'
                  ? 'Tudo o que você cria, aqui.'
                  : tab === 'calendar'
                  ? 'Uma agenda. Mais constância.'
                  : tab === 'generator'
                  ? 'Estúdio de cortes'
                  : tab === 'audience'
                  ? 'Audiência e resultados'
                  : 'Descubra o que funciona.'}
              </h1>
              <p className="dashboard-subtitle text-sm mt-1.5">
                {tab === 'overview'
                  ? 'Da sua próxima jogada ao próximo post. Produção, agenda e resultados em um só lugar.'
                  : tab === 'content'
                  ? 'Organize seus vídeos, acompanhe a produção e encontre o próximo a publicar.'
                  : tab === 'calendar'
                  ? 'Agenda em horário de Brasília (BRT), sincronizada entre celular e computador.'
                  : tab === 'generator'
                  ? 'Analise suas lives e acompanhe cada etapa até os cortes aprovados, com áudio original.'
                  : tab === 'audience'
                  ? 'Consulte seguidores, visualizações e a data de cada fonte, sem confundir consulta recente com dado atualizado.'
                  : 'Experimentos práticos com uma mudança por vez e taxas auditadas.'}
              </p>
            </div>

            {tab === 'overview' && <div className="studio-reel" aria-hidden="true"><div className="studio-reel-frame"><span>JAMAL ORIGINALS</span><Clapperboard size={42} strokeWidth={1.2}/><b>PLAY. CREATE.<br/>REPEAT.</b><small>LIVE → CLIP → POST</small></div></div>}
            {tab === 'generator' && <div className="studio-hero-mark" aria-hidden="true"><Clapperboard size={64} strokeWidth={1} /><span>CAPTURE THE MOMENT</span></div>}
            {/* Global Network Segmented Filter */}
            {tab !== 'generator' && (
              <div
                className="studio-network-filter inline-flex p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line)] self-start"
                role="group"
                aria-label="Filtrar rede"
              >
                {(['Todas', ...platforms] as const).map((n) => {
                  const active = network === n;
                  return (
                    <button
                      key={n}
                      onClick={() => setNetwork(n)}
                      className={cx(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        active
                          ? 'bg-[var(--panel-hover)] text-white shadow-sm border border-white/15'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      {n !== 'Todas' && <PlatformIcon name={n} size={12} />}
                      {n === 'Todas' ? 'Todas' : n}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Banners & Toasts */}
          {preview && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 text-xs">
              <span>
                <strong>Modo de Prévia Interativa:</strong> teste filtros, paletas de cores, modo mobile e edição de cortes livremente.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs"
            >
              <span>{error}</span>
              <button
                onClick={() => setError('')}
                aria-label="Fechar erro"
                className="p-1 hover:bg-rose-500/20 rounded"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="studio-toast fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[var(--panel)] border border-indigo-500/50 text-white text-xs font-semibold shadow-2xl"
            >
              <Check size={16} className="text-emerald-400" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'generator' && (
            <Generator
              preview={preview}
              cataloguedIds={state.clips.flatMap(clip => clip.assetId ? [clip.assetId] : [])}
              onAdd={async (clip) => {
                const next = {
                  ...state,
                  clips: state.clips.some((c) => c.id === clip.id)
                    ? state.clips.map((c) => (c.id === clip.id ? clip : c))
                    : [clip, ...state.clips],
                };
                return persist(next, 'Corte Full HD aprovado e salvo no catálogo.');
              }}
            />
          )}

          {tab === 'overview' && <StudioHome state={state} loading={loading} onStage={stage => {setStatus(stage);setSearch('');setOrigin('Todas');setNetwork('Todas');setTab('content')}} onOpen={screen => {setNetwork('Todas');setTab(screen)}} onEdit={setEditing} onNew={() => newClip()}/>}
          {/* AUDIENCE AND ANALYTICS */}
          {tab === 'audience' && (
            <div className="studio-overview space-y-6" key="audience">
              <Channels
                preview={preview}
                clips={state.clips}
                onCuts={() => setTab('generator')}
              />
                            <details className="pro-integrations"><summary>Conexão Instagram e TikTok · configurar ou conferir</summary><MetricoolLink /></details>
<details className="studio-catalogue-insights"><summary><BarChart3 size={17}/><span>Resultados do catálogo e retenção<small>Métricas registradas nos conteúdos, separadas dos totais recebidos das redes.</small></span><ChevronRight size={17}/></summary><div className="space-y-6">              <div id="studio-performance" className="studio-section-heading"><div><span className="studio-eyebrow">PERFORMANCE</span><h2>O que seu conteúdo está gerando</h2></div><span>Resultados registrados no painel</span></div>
              {/* 4 KPI CARDS */}
              <div className="dashboard-kpi-grid grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                {/* KPI 1 */}
                <section className="dashboard-kpi p-5 flex flex-col justify-between relative overflow-hidden">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>Views orgânicas confirmadas</span>
                    <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 grid place-items-center">
                      <Activity size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <strong className="text-3xl font-extrabold text-white tabular-nums tracking-tight block">
                      {measure.organicCount ? fmt(measure.organic) : '—'}
                    </strong>
                    <span className="text-xs text-slate-400 mt-1 block">
                      {measure.organicCount
                        ? `${measure.organicCount} publicações orgânicas (${organicPct}% do total)`
                        : `${unknownCount} publicações aguardando classificação`}
                    </span>
                  </div>
                  {measure.organicCount === 0 ? (
                    <button
                      onClick={reviewOrigins}
                      className="w-full mt-1 py-2 px-3 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-[var(--accent-light)] text-xs font-semibold flex items-center justify-between transition-colors"
                    >
                      <span>Classificar origem</span>
                      <Zap size={13} />
                    </button>
                  ) : (
                    <div className="h-1.5 rounded-full bg-[#08090e] overflow-hidden">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${organicPct}%` }}
                      />
                    </div>
                  )}
                </section>

                {/* KPI 2 */}
                <section className="dashboard-kpi p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>Views sem divisão / Misto</span>
                    <span className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-300 grid place-items-center">
                      <CircleHelp size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <strong className="text-3xl font-extrabold text-white tabular-nums tracking-tight block">
                      {filtered.some(c => c.status === 'Publicado' && c.views !== null && c.origin !== 'Orgânico') ? fmt(measure.unseparated + measure.paid) : '—'}
                    </strong>
                    <span className="text-xs text-slate-400 mt-1 block">
                      Isoladas para não inflar o cálculo orgânico
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-[var(--line)]">
                    <span>Ref.: {fmt(reference?.views)} views</span>
                    {reference && (
                      <button
                        onClick={() => setEditing(reference)}
                        className="text-[var(--accent-light)] hover:underline font-semibold inline-flex items-center gap-1"
                      >
                        Revisar <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                </section>

                {/* KPI 3 */}
                <section className="dashboard-kpi p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>Tempo médio assistido</span>
                    <span className="w-8 h-8 rounded-lg bg-indigo-500/15 text-[var(--accent-light)] grid place-items-center">
                      <TrendingUp size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <div className="flex items-baseline gap-2">
                      <strong className="text-3xl font-extrabold text-white tabular-nums tracking-tight">
                        {avgWatchOverall !== null
                          ? `${fmt(avgWatchOverall, 2)}s`
                          : '—'}
                      </strong>
                      <span className="text-xs text-emerald-400 font-semibold">
                        {avgWatchOverall !== null ? 'Ponderado' : ''}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      Seguidores atribuídos: <b className="text-white">{filtered.some(c => c.status === 'Publicado' && c.views !== null && c.followers !== null) ? fmt(measure.followers) : '—'}</b>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-[var(--line)]">
                    <span>Comparar retenção</span>
                    <button
                      onClick={() => setTab('tests')}
                      className="text-[var(--accent-light)] hover:underline font-semibold inline-flex items-center gap-1"
                    >
                      Ver testes <ArrowUpRight size={12} />
                    </button>
                  </div>
                </section>

                {/* KPI 4 */}
                <section className="dashboard-kpi p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>Cortes na agenda vs. Meta</span>
                    <span className="w-8 h-8 rounded-lg bg-orange-500/15 text-orange-300 grid place-items-center">
                      <CalendarDays size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <div className="flex items-baseline gap-2">
                      <strong className="text-3xl font-extrabold text-white tabular-nums tracking-tight">
                        {weeklyCount}{' '}
                        <span className="text-lg font-semibold text-slate-400">
                          / {state.weeklyGoal}
                        </span>
                      </strong>
                      <span className="text-xs text-[var(--accent-light)] font-semibold">
                        {weeklyScheduled.length} posts
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">
                      Semana de {day(currentWeek.start)} a {day(currentWeek.end)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#08090e] overflow-hidden border border-[var(--line)]">
                    <div
                      className="h-full"
                      style={{
                        width: `${weeklyProgressPct}%`,
                        background: 'linear-gradient(90deg, var(--accent), var(--secondary-accent))',
                      }}
                    />
                  </div>
                </section>
              </div>

              {/* SMART TRAFFIC SEPARATION BANNER */}
              {reference && reference.origin === 'Não separado' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[var(--panel)] border border-[var(--line-strong)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-[var(--accent-light)] grid place-items-center shrink-0 mt-0.5">
                      <ShieldCheck size={20} />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        Alcance pago e orgânico ficam separados aqui
                      </h2>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        Há {unknownCount} publicações com origem ainda <b>“Não separado”</b> no filtro atual. Classifique cada publicação conforme os dados da plataforma.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button onClick={reviewOrigins} className="primary">
                      <Check size={14} /> Revisar publicações
                    </button>
                    <button
                      onClick={() => setEditing(reference)}
                      className="secondary"
                    >
                      Abrir referência <ArrowUpRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* TWO-COLUMN ANALYTICS & NEXT TEST */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 rounded-2xl bg-[var(--panel)] border border-[var(--line)] flex flex-col justify-between overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <BarChart3 size={18} className="text-[var(--accent-light)]" />
                        Desempenho dos Cortes Publicados
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        Toque em qualquer corte para atualizar métricas ou origem
                      </p>
                    </div>

                    <div className="inline-flex p-1 rounded-xl bg-[var(--side)] border border-[var(--line)] self-start">
                      <button
                        onClick={() => setChartMode('views')}
                        className={cx(
                          'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                          chartMode === 'views'
                            ? 'bg-[var(--panel-hover)] text-white'
                            : 'text-slate-400 hover:text-white'
                        )}
                      >
                        Ranking de Views
                      </button>
                      <button
                        onClick={() => setChartMode('retention')}
                        className={cx(
                          'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                          chartMode === 'retention'
                            ? 'bg-[var(--panel-hover)] text-white'
                            : 'text-slate-400 hover:text-white'
                        )}
                      >
                        Duração × Retenção
                      </button>
                    </div>
                  </div>

                  {chartMode === 'views' ? (
                    <div className="p-5 sm:p-6 space-y-3.5">
                      {measured.slice(0, 5).map((c, i) => {
                        const maxViews = Math.max(
                          1,
                          ...measured.map((x) => x.views ?? 1)
                        );
                        const pct = Math.max(
                          0,
                          Math.round(((c.views ?? 0) / maxViews) * 100)
                        );
                        return (
                          <div
                            key={c.id}
                            className="p-3.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--panel-hover)] border border-[var(--line)] transition-all"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <button
                                onClick={() => setEditing(c)}
                                className="flex items-center gap-2.5 text-left min-w-0 flex-1 group"
                              >
                                <span className="w-6 h-6 rounded-md bg-[#1a2033] text-[var(--accent-light)] text-xs font-bold grid place-items-center shrink-0 tabular-nums">
                                  0{i + 1}
                                </span>
                                <span className="text-sm font-semibold text-white group-hover:text-[var(--accent-light)] truncate transition-colors">
                                  {c.title}
                                </span>
                              </button>

                              <div className="flex items-center gap-2.5 shrink-0">
                                {c.assetId && (
                                  <a
                                    className="text-[var(--accent-light)] underline text-xs"
                                    target="_blank"
                                    rel="noreferrer"
                                    href={`/api/generator/file?id=${c.assetId}`}
                                  >
                                    MP4 1080p
                                  </a>
                                )}
                                {c.url && (
                                  <a
                                    href={c.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Abrir vídeo na rede"
                                    className="p-1.5 rounded-lg bg-[#1a2033] text-slate-300 hover:text-white transition-colors"
                                  >
                                    <ExternalLink size={13} />
                                  </a>
                                )}
                                <strong className="text-base font-extrabold text-white tabular-nums">
                                  {fmt(c.views)}{' '}
                                  <span className="text-[11px] font-normal text-slate-400">
                                    views
                                  </span>
                                </strong>
                              </div>
                            </div>

                            <div className="h-2 rounded-full bg-[#08090e] overflow-hidden my-2.5">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${pct}%`,
                                  background:
                                    c.platform === 'Instagram'
                                      ? 'linear-gradient(90deg, #ec4899, #a855f7)'
                                      : 'linear-gradient(90deg, var(--accent), var(--secondary-accent))',
                                }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                              <div className="flex flex-wrap items-center gap-2">
                                <NetworkBadge name={c.platform} />
                                <OriginBadge name={c.origin} />
                                <span>{day(c.date)}</span>
                                {c.duration !== null && (
                                  <span>· {fmt(c.duration, 1)}s</span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 tabular-nums">
                                {c.avgWatch !== null && (
                                  <span className="text-[var(--accent-light)] font-semibold">
                                    Retenção: {fmt(c.avgWatch, 2)}s
                                  </span>
                                )}
                                {c.likes !== null && (
                                  <span className="inline-flex items-center gap-1">
                                    <Heart size={12} className="text-rose-400" />{' '}
                                    {fmt(c.likes)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {!measured.length && (
                        <Empty text="Ainda não há resultados medidos para esta rede." />
                      )}
                    </div>
                  ) : (
                    <div className="p-5 sm:p-6">
                      <p className="text-xs text-slate-300 mb-4">
                        Comparação direta entre a <b>duração total do vídeo (s)</b> e o{' '}
                        <b className="text-[var(--accent-light)]">tempo médio assistido (s)</b>.
                      </p>
                      <div className="relative h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={chartData}
                            margin={{ top: 10, right: 16, left: 0, bottom: 20 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#22283c"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="name"
                              stroke="#8b9bb4"
                              fontSize={11}
                              tickLine={false}
                            />
                            <YAxis
                              stroke="#8b9bb4"
                              fontSize={11}
                              tickLine={false}
                              unit="s"
                            />
                            <RechartsTooltip
                              contentStyle={{
                                backgroundColor: '#0b0d14',
                                borderColor: '#2f3854',
                                borderRadius: '12px',
                                fontSize: '12px',
                                color: '#f8fafc',
                              }}
                            />
                            <Bar
                              dataKey="duration"
                              name="Duração do Vídeo (s)"
                              fill="#23293e"
                              radius={[6, 6, 0, 0]}
                            />
                            <Bar
                              dataKey="avgWatch"
                              name="Tempo Médio Assistido (s)"
                              radius={[6, 6, 0, 0]}
                            >
                              {chartData.map((entry) => (
                                <Cell
                                  key={entry.id}
                                  fill={
                                    entry.platform === 'Instagram'
                                      ? '#f472b6'
                                      : '#6366f1'
                                  }
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="px-6 py-3.5 bg-[var(--side)] border-t border-[var(--line)] text-xs text-slate-400 flex items-center justify-between">
                    <span>Métricas auditadas por rede.</span>
                    <button
                      onClick={() => setTab('content')}
                      className="text-[var(--accent-light)] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      Abrir biblioteca <ArrowUpRight size={13} />
                    </button>
                  </div>
                </section>

                {/* Right Column (5 cols): Next Step / 1st Second Retention Lab */}
                <section className="lg:col-span-5 rounded-2xl bg-[var(--panel)] border border-[var(--line-strong)] p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-bold tracking-widest uppercase text-[var(--accent-light)] block mb-1">
                          LABORATÓRIO DE RETENÇÃO
                        </span>
                        <h2 className="text-xl font-extrabold text-white">
                          Ganhar o primeiro segundo.
                        </h2>
                      </div>
                      <span className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-[var(--accent-light)] grid place-items-center shrink-0">
                        <Sparkles size={20} />
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-300 mt-3 leading-relaxed">
                      Comece os próximos vídeos direto no confronto, mantendo reação e desfecho. A referência do TikTok tem {fmt(reference?.duration, 2)}s.
                    </p>

                    <div className="grid grid-cols-2 gap-3 my-5 p-4 rounded-xl bg-[var(--side)] border border-[var(--line)]">
                      <div>
                        <span className="text-xs text-slate-400 block">
                          Tempo médio da referência
                        </span>
                        <strong className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1 block">
                          {fmt(reference?.avgWatch, 2)}
                          <span className="text-sm text-slate-400 ml-1">s</span>
                        </strong>
                        <span className="text-[11px] text-amber-300 mt-1 block">
                          Origem: {reference?.origin ?? 'não informada'}
                        </span>
                      </div>
                      <div className="border-l border-[var(--line)] pl-4">
                        <span className="text-xs text-slate-400 block">
                          Assistiram até o fim
                        </span>
                        <strong className="text-2xl sm:text-3xl font-extrabold text-[var(--accent-light)] tabular-nums mt-1 block">
                          {fmt(reference?.completion, 2)}
                          <span className="text-sm text-slate-400 ml-1">%</span>
                        </strong>
                        <span className="text-[11px] text-[var(--accent-light)] mt-1 block">
                          Compare após 24h e 72h
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Checklist rápido antes de postar:
                      </p>
                      {[
                        {
                          key: 'noIntro',
                          label: 'Cortar deslocamento e abrir no primeiro tiro/confronto',
                        },
                        {
                          key: 'keepVoice',
                          label: 'Manter áudio original e reação espontânea da live',
                        },
                        {
                          key: 'callToKick',
                          label: 'Fixar comentário convidando para a live na Kick',
                        },
                      ].map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setChecklist((prev) => ({
                              ...prev,
                              [item.key]: !prev[item.key],
                            }))
                          }
                          className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--panel-hover)] border border-[var(--line)] text-left text-xs text-slate-200 transition-colors"
                        >
                          <span
                            className={cx(
                              'w-5 h-5 rounded-md grid place-items-center shrink-0 transition-colors',
                              checklist[item.key]
                                ? 'bg-indigo-500 text-white'
                                : 'bg-[#08090e] border border-[var(--line-strong)]'
                            )}
                          >
                            {checklist[item.key] && <Check size={13} />}
                          </span>
                          <span className={cx(checklist[item.key] && 'text-white font-medium')}>
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => setTab('tests')}
                    className="mt-6 w-full py-3 px-4 rounded-xl bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] border border-[var(--line-strong)] text-xs font-bold text-white flex items-center justify-between transition-colors"
                  >
                    <span>Abrir laboratório de testes A/B</span>
                    <ArrowUpRight size={15} className="text-[var(--accent-light)]" />
                  </button>
                </section>
              </div>

              {/* UPCOMING SCHEDULED CLIPS */}
              <section className="rounded-2xl bg-[var(--panel)] border border-[var(--line)] p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <CalendarDays size={18} className="text-[var(--accent-light)]" />
                      Próximos cortes na fila
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {plannedCount} cortes agendados · {durationText(plannedDurations)}
                    </p>
                  </div>
                  <button
                    onClick={() => setTab('calendar')}
                    className="text-xs font-bold text-[var(--accent-light)] hover:underline inline-flex items-center gap-1"
                  >
                    Ver agenda completa ({new Set(networkScheduled.map((c) => c.date)).size} dias){' '}
                    <ArrowUpRight size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {groups.slice(0, 3).map((g) => (
                    <div
                      key={g[0].id}
                      className="p-4 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--panel-hover)] border border-[var(--line)] transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-300 mb-3">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                            <CalendarDays size={14} className="text-[var(--accent-light)]" />
                            {day(g[0].date)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-[var(--accent-light)] font-bold tabular-nums">
                            {g[0].time} BRT
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white leading-snug">
                          {g[0].title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1.5">
                          Gancho: <b className="text-slate-200">{g[0].hook || 'Direto na ação'}</b>
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {g.map((clipItem) => (
                            <button
                              key={clipItem.id}
                              onClick={() => setEditing(clipItem)}
                              className="hover:scale-105 transition-transform"
                              title={`Editar ${clipItem.platform}`}
                            >
                              <NetworkBadge name={clipItem.platform} />
                            </button>
                          ))}
                        </div>
                        <span className="text-xs font-bold text-slate-300 tabular-nums">
                          {fmt(g[0].duration, 1)}s
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {!groups.length && (
                  <Empty text="Sua agenda está livre. Registre o próximo corte." />
                )}
              </section>
              </div></details>
            </div>
          )}

          {/* TAB 2: CONTENT LIBRARY (MOBILE CARDS + TABLE + KANBAN) */}
          {tab === 'content' && (
            <section className="studio-library rounded-2xl bg-[var(--panel)] border border-[var(--line)] overflow-hidden" aria-busy={loading}>
              <div className="p-5 sm:p-6 border-b border-[var(--line)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    Biblioteca de Cortes
                    <span className="px-2.5 py-0.5 rounded-full text-xs bg-indigo-500/15 text-[var(--accent-light)] tabular-nums">
                      {filtered.length}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Sua produção, do primeiro rascunho ao vídeo publicado.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex p-1 rounded-xl bg-[var(--side)] border border-[var(--line)]">
                    <button
                      onClick={() => setContentView('cards')}
                      className={cx(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        contentView === 'cards'
                          ? 'bg-[var(--panel-hover)] text-white'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      <Smartphone size={14} /> Cartões
                    </button>
                    <button
                      onClick={() => setContentView('table')}
                      className={cx(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        contentView === 'table'
                          ? 'bg-[var(--panel-hover)] text-white'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      <Table2 size={14} /> Tabela
                    </button>
                    <button
                      onClick={() => setContentView('kanban')}
                      className={cx(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        contentView === 'kanban'
                          ? 'bg-[var(--panel-hover)] text-white'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      <Kanban size={14} /> Kanban
                    </button>
                  </div>

                  <button onClick={exportCsv} className="secondary !py-2 !px-3 !text-xs">
                    <ArrowDownToLine size={14} /> Exportar CSV
                  </button>
                </div>
              </div>

              <div className="studio-library-stages" role="group" aria-label="Etapas da produção">
                {(['Todos', ...statuses] as const).map(stage => <button key={stage} aria-pressed={status === stage} onClick={() => setStatus(stage)}><span>{stage === 'Todos' ? 'Todos os vídeos' : stage}</span><b>{loading ? '—' : state.clips.filter(c => (network === 'Todas' || c.platform === network) && (stage === 'Todos' || c.status === stage)).length}</b></button>)}
              </div>
              {(search || origin !== 'Todas' || status !== 'Todos' || network !== 'Todas') && <div className="studio-filter-chips" aria-label="Filtros aplicados"><span role="status">{filtered.length} resultados</span>{search && <button onClick={() => setSearch('')} aria-label="Remover filtro de busca">Busca: {search}<X size={12}/></button>}{origin !== 'Todas' && <button onClick={() => setOrigin('Todas')} aria-label="Remover filtro de origem">{origin}<X size={12}/></button>}{status !== 'Todos' && <button onClick={() => setStatus('Todos')} aria-label="Remover filtro de status">{status}<X size={12}/></button>}{network !== 'Todas' && <button onClick={() => setNetwork('Todas')} aria-label="Remover filtro de rede">{network}<X size={12}/></button>}<button className="studio-filter-reset" onClick={() => {setSearch('');setOrigin('Todas');setStatus('Todos');setNetwork('Todas')}}>Limpar todos</button></div>}
              {/* Filter Bar */}
              <div className="studio-library-filters p-4 sm:px-6 bg-[var(--bg-elevated)] border-b border-[var(--line)] grid grid-cols-1 md:grid-cols-12 gap-3">
                <label className="md:col-span-6 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] focus-within:border-indigo-400">
                  <Search size={15} className="text-slate-400" />
                  <input
                    aria-label="Pesquisar conteúdo"
                    placeholder="Buscar por título, gancho de abertura ou observação…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="bg-transparent border-0 outline-none w-full text-xs text-white placeholder:text-slate-500"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Limpar busca"
                      className="text-slate-400 hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>

                <details className="studio-advanced-filters"><summary>Filtros avançados <span>{Number(origin !== 'Todas') + Number(status !== 'Todos') || ''}</span></summary><div>                <div className="studio-filter-field">
                  <select
                    aria-label="Filtrar origem"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full h-full px-3.5 py-2 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    <option value="Todas">Todas as origens</option>
                    {origins.map((o) => (
                      <option key={o} value={o}>
                        Origem: {o}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="studio-filter-field">
                  <select
                    aria-label="Filtrar status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full h-full px-3.5 py-2 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    <option value="Todos">Todos os status</option>
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        Status: {s}
                      </option>
                    ))}
                  </select>
                </div></div></details>
              </div>

              {!loading && !filtered.length && <div className="studio-empty-state"><span className="studio-empty-art"><Clapperboard size={34} strokeWidth={1.3}/></span><span className="studio-eyebrow">SUA PRÓXIMA CRIAÇÃO COMEÇA AQUI</span><h3>{state.clips.length ? 'Nenhum vídeo com esses filtros' : 'Uma biblioteca cheia de possibilidades'}</h3><p>{state.clips.length ? 'Experimente outra busca ou limpe os filtros para reencontrar seus conteúdos.' : 'Traga uma live para o estúdio ou registre uma ideia. Seus vídeos ficam organizados em cada etapa da produção.'}</p><div>{state.clips.length ? <button className="secondary" onClick={() => {setSearch('');setOrigin('Todas');setStatus('Todos');setNetwork('Todas')}}><RefreshCw size={15}/> Limpar filtros</button> : <><button className="primary" onClick={() => setTab('generator')}><Clapperboard size={16}/> Abrir estúdio</button><button className="secondary" onClick={() => newClip()}><Plus size={16}/> Registrar ideia</button></>}</div></div>}
              {/* MOBILE-FRIENDLY CARDS VIEW */}
              {contentView === 'cards' && (
                <div className="studio-library-cards p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filtered.map((c) => (
                    <article
                      key={c.id}
                      className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--line)] hover:border-[var(--line-strong)] flex flex-col justify-between gap-3 transition-all"
                    >
                      <div className="studio-card-cover" data-status={c.status}><Clapperboard size={32} strokeWidth={1}/><span>{c.platform}</span><b>{c.status}</b></div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <NetworkBadge name={c.platform} />
                          <span className="text-xs text-slate-400 tabular-nums">
                            {day(c.date)}
                            {c.time ? ` · ${c.time}` : ''}
                          </span>
                        </div>
                        <button
                          onClick={() => setEditing(c)}
                          className="text-sm font-bold text-white hover:text-[var(--accent-light)] text-left block leading-snug"
                        >
                          {c.title}
                        </button>
                        <p className="text-xs text-slate-400 line-clamp-2">
                          {c.hook ? `⚡ ${c.hook}` : c.notes || 'Sem gancho registrado'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--line)]">
                        <label className="text-[10px] text-slate-400 font-semibold">
                          Origem
                          <select
                            aria-label={`Origem de ${c.title}`}
                            value={c.origin}
                            onChange={(e) =>
                              void quickUpdateClip(
                                c.id,
                                { origin: e.target.value as Clip['origin'] },
                                `Origem de "${c.title}" atualizada para ${e.target.value}.`
                              )
                            }
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--line-strong)] bg-[var(--panel)] text-white"
                          >
                            {origins.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-[10px] text-slate-400 font-semibold">
                          Status
                          <select
                            aria-label={`Status de ${c.title}`}
                            value={c.status}
                            onChange={(e) =>
                              void quickUpdateClip(
                                c.id,
                                { status: e.target.value as Clip['status'] },
                                `Status de "${c.title}" atualizado para ${e.target.value}.`
                              )
                            }
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--line-strong)] bg-[var(--panel)] text-white"
                          >
                            {statuses.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--line)] text-xs">
                        <div className="tabular-nums">
                          <b className="text-white">{fmt(c.views)}</b>{' '}
                          <span className="text-slate-400">views</span>
                          {c.avgWatch !== null && (
                            <span className="text-[var(--accent-light)] ml-2 font-semibold">
                              · {fmt(c.avgWatch, 1)}s
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {c.assetId && (
                            <a
                              className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-[var(--accent-light)] text-xs font-semibold"
                              target="_blank"
                              rel="noreferrer"
                              href={`/api/generator/file?id=${c.assetId}`}
                            >
                              MP4
                            </a>
                          )}
                          <button
                            onClick={() => setEditing(c)}
                            aria-label={`Editar ${c.title} no ${c.platform}`}
                            className="px-3 py-1 rounded-lg bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] border border-[var(--line-strong)] text-xs font-semibold text-white"
                          >
                            Editar
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* TABLE VIEW */}
              {contentView === 'table' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[var(--side)] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3.5 pl-6 pr-4">Conteúdo & Gancho</th>
                        <th className="py-3.5 px-3">Rede & Data</th>
                        <th className="py-3.5 px-3">Origem (Edição Rápida)</th>
                        <th className="py-3.5 px-3">Status</th>
                        <th className="py-3.5 px-3 text-right">Views</th>
                        <th className="py-3.5 px-3 text-right">Retenção</th>
                        <th className="py-3.5 pl-3 pr-6 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#22283c] text-xs">
                      {filtered.map((c) => (
                        <tr
                          key={c.id}
                          className="hover:bg-[var(--panel-hover)]/70 transition-colors"
                        >
                          <td className="py-4 pl-6 pr-4 max-w-xs">
                            <button
                              onClick={() => setEditing(c)}
                              className="font-bold text-white hover:text-[var(--accent-light)] text-left block truncate max-w-full transition-colors"
                            >
                              {c.title}
                            </button>
                            <div className="text-[11px] text-slate-400 mt-1 truncate">
                              {c.hook ? `⚡ ${c.hook}` : c.notes || 'Sem gancho registrado'}
                            </div>
                          </td>

                          <td className="py-4 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <NetworkBadge name={c.platform} />
                              <span className="text-slate-300 tabular-nums">
                                {day(c.date)}
                                {c.time ? ` · ${c.time}` : ''}
                              </span>
                            </div>
                          </td>

                          <td className="py-4 px-3 whitespace-nowrap">
                            <select
                              aria-label={`Origem de ${c.title}`}
                              value={c.origin}
                              onChange={(e) =>
                                void quickUpdateClip(
                                  c.id,
                                  { origin: e.target.value as Clip['origin'] },
                                  `Origem de "${c.title}" atualizada para ${e.target.value}.`
                                )
                              }
                              className={cx(
                                'px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-[var(--side)] cursor-pointer',
                                c.origin === 'Orgânico'
                                  ? 'border-emerald-500/40 text-emerald-300'
                                  : c.origin === 'Misto'
                                  ? 'border-amber-500/40 text-amber-300'
                                  : c.origin === 'Pago'
                                  ? 'border-purple-500/40 text-purple-300'
                                  : 'border-[var(--line-strong)] text-slate-300'
                              )}
                            >
                              {origins.map((o) => (
                                <option key={o} value={o}>
                                  {o}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-4 px-3 whitespace-nowrap">
                            <select
                              aria-label={`Status de ${c.title}`}
                              value={c.status}
                              onChange={(e) =>
                                void quickUpdateClip(
                                  c.id,
                                  { status: e.target.value as Clip['status'] },
                                  `Status de "${c.title}" atualizado para ${e.target.value}.`
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--line-strong)] bg-[var(--side)] text-white cursor-pointer"
                            >
                              {statuses.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="py-4 px-3 text-right font-bold text-white tabular-nums whitespace-nowrap">
                            {fmt(c.views)}
                            {c.likes !== null && (
                              <span className="block text-[11px] font-normal text-slate-400">
                                {fmt(c.likes)} curtidas
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-3 text-right tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-[var(--accent-light)]">
                              {c.avgWatch === null ? '—' : `${fmt(c.avgWatch, 2)}s`}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              {c.completion !== null
                                ? `${fmt(c.completion, 1)}% concl.`
                                : c.duration !== null
                                ? `Dur: ${fmt(c.duration, 1)}s`
                                : '—'}
                            </span>
                          </td>

                          <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {c.assetId && (
                                <a
                                  className="text-[var(--accent-light)] underline"
                                  target="_blank"
                                  rel="noreferrer"
                                  href={`/api/generator/file?id=${c.assetId}`}
                                >
                                  Assistir ao arquivo privado do corte
                                </a>
                              )}
                              {c.url && (
                                <a
                                  href={c.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Abrir publicação"
                                  className="p-2 rounded-lg bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] text-slate-300 hover:text-white transition-colors"
                                >
                                  <ExternalLink size={14} />
                                </a>
                              )}
                              <button
                                onClick={() => setEditing(c)}
                                aria-label={`Editar ${c.title} no ${c.platform}`}
                                className="px-3 py-1.5 rounded-lg bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] border border-[var(--line-strong)] text-xs font-semibold text-white transition-colors"
                              >
                                Editar
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* KANBAN VIEW */}
              {contentView === 'kanban' && (
                <div className="p-5 sm:p-6 overflow-x-auto">
                  <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 min-w-[900px]">
                    {statuses.map((st) => {
                      const colClips = filtered.filter((c) => c.status === st);
                      const colViews = colClips.reduce(
                        (acc, c) => acc + (c.views ?? 0),
                        0
                      );
                      return (
                        <div
                          key={st}
                          className="rounded-xl bg-[var(--side)] border border-[var(--line)] p-3.5 flex flex-col gap-3"
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
                            <StatusBadge name={st} />
                            <span className="text-xs font-bold text-slate-400 tabular-nums">
                              {colClips.length} {colClips.length === 1 ? 'item' : 'itens'}
                            </span>
                          </div>
                          {colViews > 0 && (
                            <div className="text-[11px] text-slate-300 bg-[var(--panel)] px-2.5 py-1 rounded-md tabular-nums">
                              Total na etapa: <b className="text-white">{fmt(colViews)} views</b>
                            </div>
                          )}

                          <div className="space-y-2.5 flex-1">
                            {colClips.map((c) => {
                              const idx = statuses.indexOf(c.status);
                              const nextStatus =
                                idx < statuses.length - 1 ? statuses[idx + 1] : null;
                              return (
                                <div
                                  key={c.id}
                                  className="p-3 rounded-xl bg-[var(--panel)] hover:bg-[var(--panel-hover)] border border-[var(--line)] space-y-2 transition-all"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <NetworkBadge name={c.platform} />
                                    <span className="text-[11px] text-slate-400 tabular-nums">
                                      {day(c.date)}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => setEditing(c)}
                                    className="text-xs font-bold text-white hover:text-[var(--accent-light)] text-left block leading-snug"
                                  >
                                    {c.title}
                                  </button>
                                  {c.hook && (
                                    <p className="text-[11px] text-slate-400 line-clamp-2">
                                      ⚡ {c.hook}
                                    </p>
                                  )}
                                  <div className="flex items-center justify-between pt-2 border-t border-[var(--line)] text-[11px]">
                                    <OriginBadge name={c.origin} />
                                    {c.views !== null ? (
                                      <b className="text-white tabular-nums">
                                        {fmt(c.views)} views
                                      </b>
                                    ) : (
                                      <span className="text-slate-400 tabular-nums">
                                        {c.duration ? `${fmt(c.duration, 1)}s` : ''}
                                      </span>
                                    )}
                                  </div>
                                  {nextStatus && (
                                    <button
                                      onClick={() =>
                                        void quickUpdateClip(
                                          c.id,
                                          { status: nextStatus },
                                          `"${c.title}" movido para ${nextStatus}.`
                                        )
                                      }
                                      className="w-full mt-1 py-1.5 px-2 rounded-lg bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] text-[11px] font-semibold text-[var(--accent-light)] flex items-center justify-center gap-1 transition-colors"
                                    >
                                      Mover para {nextStatus} <ChevronRight size={12} />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                            {!colClips.length && (
                              <div className="py-8 text-center text-xs text-slate-500">
                                Sem cortes nesta etapa
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!filtered.length && (
                <Empty text="Nenhum conteúdo encontrado com esses filtros." />
              )}
            </section>
          )}

          {/* TAB 3: CALENDAR / WEEKLY TIMELINE */}
          {tab === 'calendar' && (
            <div className="studio-calendar space-y-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--panel)] border border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-indigo-500/15 text-[var(--accent-light)] grid place-items-center">
                    <CalendarDays size={20} />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      {groups.length} cortes únicos · {scheduled.length} publicações agendadas
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Horário de Brasília (BRT). Confirme a publicação após postar na rede.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => newClip('Confronto no primeiro segundo')}
                  className="primary self-start sm:self-auto"
                >
                  <Plus size={15} /> Agendar novo corte
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {groups
                  .filter(
                    (g) =>
                      network === 'Todas' || g.some((c) => c.platform === network)
                  )
                  .map((g, idx) => (
                    <section
                      key={g[0].id}
                      className="rounded-2xl bg-[var(--panel)] border border-[var(--line)] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="px-5 py-4 bg-[var(--bg-elevated)] border-b border-[var(--line)] flex items-center justify-between">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-light)] block capitalize">
                              {when(g[0].date)}
                            </span>
                            <strong className="text-lg font-extrabold text-white">
                              {day(g[0].date)}
                            </strong>
                          </div>
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--panel)] border border-[var(--line-strong)] text-xs font-bold text-[var(--accent-light)] tabular-nums">
                              <Clock3 size={13} /> {g[0].time} BRT
                            </span>
                            <span className="block text-[11px] text-slate-400 mt-1 tabular-nums">
                              Corte #{idx + 1} · {fmt(g[0].duration, 2)}s
                            </span>
                          </div>
                        </div>

                        <div className="p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge name="Agendado" />
                            <OriginBadge name={g[0].origin} />
                          </div>
                          <h3 className="text-base font-bold text-white leading-snug">
                            {g[0].title}
                          </h3>
                          <div className="p-3 rounded-xl bg-[var(--side)] border border-[var(--line)] text-xs text-slate-300">
                            <span className="text-slate-400 block text-[11px] uppercase font-bold mb-0.5">
                              Gancho de abertura (0:00 - 0:02):
                            </span>
                            ⚡ {g[0].hook || 'Ação imediata'}
                          </div>
                        </div>
                      </div>

                      <div className="px-5 pb-5 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Canais desta publicação:
                        </p>
                        {g
                          .filter(
                            (c) => network === 'Todas' || c.platform === network
                          )
                          .map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line)]"
                            >
                              <NetworkBadge name={c.platform} />
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    void quickUpdateClip(
                                      c.id,
                                      { status: 'Publicado' },
                                      `${c.title} (${c.platform}) marcado como Publicado!`
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors"
                                >
                                  Confirmar postagem
                                </button>
                                <button
                                  onClick={() => setEditing(c)}
                                  className="px-2.5 py-1 rounded-lg bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] text-xs font-semibold text-white transition-colors"
                                >
                                  Métricas
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </section>
                  ))}
              </div>

              {!groups.length && (
                <div className="studio-empty-state"><span className="studio-empty-art"><CalendarDays size={34} strokeWidth={1.3}/></span><h3>Espaço para o seu próximo destaque</h3><p>Defina o dia e a hora de um conteúdo para visualizar sua agenda. O painel organiza o planejamento; a publicação é feita por você na rede.</p><button className="primary" onClick={() => newClip('')}><Plus size={16}/> Planejar conteúdo</button></div>
              )}
            </div>
          )}

          {/* TAB 4: TESTS & LEARNINGS */}
          {tab === 'tests' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-2xl bg-[var(--panel)] border border-[var(--line-strong)] p-6 relative overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2.5 py-1 rounded-full bg-indigo-500/15 text-[var(--accent-light)] text-xs font-bold uppercase tracking-wider">
                        Experimento 01 · Plano de teste
                      </span>
                      <span className="text-3xl font-black text-indigo-500/25 tabular-nums">
                        01
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-white">
                      Confronto no primeiro segundo
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                      Publicados no filtro: {durationText(publishedDurations)}. Agendados no filtro: {durationText(plannedDurations)}.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5 p-4 rounded-xl bg-[var(--side)] border border-[var(--line)] text-xs">
                      <div>
                        <span className="text-slate-400 block">Hipótese</span>
                        <b className="text-white mt-1 block">
                          Abrir na ação eleva a retenção inicial
                        </b>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Métrica-chave</span>
                        <b className="text-[var(--accent-light)] mt-1 block">
                          Conclusão (%) + Seguidores / 1k views
                        </b>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Amostra atual</span>
                        <b className="text-white mt-1 block">
                          {plannedCount} cortes · {networkScheduled.length} agendados
                        </b>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => {
                        setTab('content');
                        setStatus('Agendado');
                      }}
                      className="primary"
                    >
                      Ver postagens do teste <ArrowUpRight size={14} />
                    </button>
                    <button
                      onClick={() => setTab('calendar')}
                      className="secondary"
                    >
                      Acompanhar cronograma
                    </button>
                  </div>
                </section>

                <section className="rounded-2xl bg-[var(--panel)] border border-[var(--line)] p-6 relative overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-300 text-xs font-bold uppercase tracking-wider">
                        Experimento 02 · Próxima Safra
                      </span>
                      <span className="text-3xl font-black text-slate-700 tabular-nums">
                        02
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-white">
                      Personalidade: A jogada + reação do Jamal
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                      Alternar clipes mecânicos de abate com momentos de resenha e reação espontânea para converter espectadores em seguidores fiéis na Kick.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5 p-4 rounded-xl bg-[var(--side)] border border-[var(--line)] text-xs">
                      <div>
                        <span className="text-slate-400 block">Hipótese</span>
                        <b className="text-white mt-1 block">
                          Mais conexão humana e conversão para live
                        </b>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Métrica-chave</span>
                        <b className="text-orange-300 mt-1 block">
                          Comentários + Seguidores ganhos
                        </b>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Próximo passo</span>
                        <b className="text-white mt-1 block">
                          Separar 2 clipes com voz e resenha
                        </b>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() =>
                        newClip('Reação imediata + resenha na trocação')
                      }
                      className="secondary"
                    >
                      <Plus size={15} className="text-[var(--accent-light)]" /> Registrar ideia para o Teste 02
                    </button>
                  </div>
                </section>
              </div>

              {/* Honest Comparison Table */}
              <section className="rounded-2xl bg-[var(--panel)] border border-[var(--line)] overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[var(--line)]">
                  <h2 className="text-base font-bold text-white">
                    Comparação honesta de eficiência
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Taxas calculadas apenas quando todas as métricas necessárias foram informadas.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[var(--side)] border-b border-[var(--line)] text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <th className="py-3.5 pl-6 pr-4">Conteúdo</th>
                        <th className="py-3.5 px-3">Origem</th>
                        <th className="py-3.5 px-3 text-right">Views</th>
                        <th className="py-3.5 px-3 text-right">Engajamento</th>
                        <th className="py-3.5 px-3 text-right">
                          Seguidores / 1.000 Views
                        </th>
                        <th className="py-3.5 pl-3 pr-6 text-right">
                          Assistido / Duração
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#22283c] text-xs">
                      {measured.map((c) => {
                        const eng = engagement(c);
                        const conv = conversion(c);
                        const ratio =
                          c.duration && c.avgWatch !== null
                            ? (c.avgWatch / c.duration) * 100
                            : null;
                        return (
                          <tr
                            key={c.id}
                            className="hover:bg-[var(--panel-hover)]/60 transition-colors"
                          >
                            <td className="py-4 pl-6 pr-4">
                              <button
                                onClick={() => setEditing(c)}
                                className="font-bold text-white hover:text-[var(--accent-light)] text-left block"
                              >
                                {c.title}
                              </button>
                              <div className="mt-1">
                                <NetworkBadge name={c.platform} />
                              </div>
                            </td>
                            <td className="py-4 px-3">
                              <OriginBadge name={c.origin} />
                            </td>
                            <td className="py-4 px-3 text-right font-bold text-white tabular-nums">
                              {fmt(c.views)}
                            </td>
                            <td className="py-4 px-3 text-right tabular-nums">
                              {eng === null ? '—' : `${fmt(eng, 2)}%`}
                            </td>
                            <td className="py-4 px-3 text-right tabular-nums">
                              {conv === null ? '—' : fmt(conv * 10, 2)}
                            </td>
                            <td className="py-4 pl-3 pr-6 text-right tabular-nums font-semibold text-[var(--accent-light)]">
                              {ratio === null ? '—' : `${fmt(ratio, 1)}%`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* FOOTER */}
          <footer className="pt-4 pb-8 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-400">
            <div>
              <div className="flex items-center gap-2 text-slate-200 font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {loading
                  ? 'Carregando dados…'
                  : busy
                  ? 'Salvando alterações…'
                  : preview
                  ? 'Prévia interativa ativa'
                  : savedAt
                  ? 'Salvo em ' +
                    new Date(savedAt).toLocaleString('pt-BR', {
                      timeZone: 'America/Sao_Paulo',
                    })
                  : 'Dados sincronizados na nuvem'}
              </div>
              <small className="block text-[11px] text-slate-500 mt-1">
                {preview
                  ? 'Prévia sem conexão aos dados salvos.'
                  : syncStatus === 'live'
                  ? 'PC e celular sincronizados em tempo real.'
                  : 'Sincronização automática ativa.'}
              </small>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void reload()}
                disabled={loading || busy}
                className="secondary !py-1.5 !px-3 !text-xs"
              >
                <RefreshCw size={13} /> Recarregar
              </button>
              <button
                onClick={() => upload.current?.click()}
                disabled={busy || loading}
                className="secondary !py-1.5 !px-3 !text-xs"
              >
                <ArrowUpFromLine size={13} /> Importar JSON
              </button>
              <button
                onClick={() =>
                  download(
                    'jamal-controle.json',
                    JSON.stringify(
                      {
                        schemaVersion: 1,
                        exportedAt: new Date().toISOString(),
                        state,
                      },
                      null,
                      2
                    ),
                    'application/json'
                  )
                }
                disabled={loading}
                className="secondary !py-1.5 !px-3 !text-xs"
              >
                <ArrowDownToLine size={13} /> Backup JSON
              </button>
            </div>
          </footer>

          <input
            type="file"
            ref={upload}
            accept="application/json,.json"
            hidden
            onChange={(e) => void readImport(e.target.files?.[0])}
          />
        </div>
      </main>

      {mobileMenuOpen && <MobileSheet title="Seu estúdio" onClose={() => setMobileMenuOpen(false)}><div className="mobile-studio-menu"><div className="mobile-menu-navigation"><button onClick={() => {setTab('calendar');setMobileMenuOpen(false)}}><CalendarDays size={20}/><span>Agenda<small>Planeje suas publicações</small></span><ChevronRight size={17}/></button><button onClick={() => {setTab('tests');setMobileMenuOpen(false)}}><FlaskConical size={20}/><span>Experimentos<small>Compare ideias e retenção</small></span><ChevronRight size={17}/></button></div><section><h3>Aparência</h3><div className="mobile-menu-themes">{THEMES.map(t => <button key={t.id} aria-pressed={theme===t.id} onClick={() => selectTheme(t.id)}><i style={{background:t.dot}}/>{t.label.split(' ')[0]}{theme===t.id&&<Check size={14}/>}</button>)}</div></section><section><h3>Visualização</h3><div className="mobile-menu-layouts"><button aria-pressed={!mobileMode} onClick={() => selectLayout(false)}><Monitor size={17}/> PC</button><button aria-pressed={mobileMode} onClick={() => selectLayout(true)}><Smartphone size={17}/> Mobile</button></div></section>{!preview&&<button className="mobile-menu-logout" onClick={async () => {try{const r=await fetch('/api/auth/logout',{method:'POST'});if(!r.ok)throw Error();window.location.assign('/')}catch{setError('Não foi possível encerrar a sessão.');setMobileMenuOpen(false)}}}><LogOut size={17}/> Sair da conta</button>}</div></MobileSheet>}
      {commandOpen && <StudioCommand onNew={() => newClip()} onClose={() => setCommandOpen(false)} onNavigate={setTab} onSearch={query => {setSearch(query);setOrigin('Todas');setStatus('Todos');setNetwork('Todas');setTab('content')}}/>}
      {/* SLIDE-OVER EDITOR DRAWER */}
      {editing && (
        <Editor
          clip={editing}
          busy={busy}
          saveError={error}
          onClose={() => setEditing(null)}
          onSave={saveClip}
          onDelete={deleteClip}
        />
      )}

      {/* IMPORT CONFIRMATION MODAL */}
      {imported && (
        <div className="studio-editor-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
            className="w-full max-w-md rounded-2xl bg-[var(--panel)] border border-[var(--line-strong)] p-6 shadow-2xl space-y-4"
          >
            <div className="w-11 h-11 rounded-xl bg-indigo-500/15 text-[var(--accent-light)] grid place-items-center">
              <ArrowUpFromLine size={22} />
            </div>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <h2 id="import-title" className="text-lg font-extrabold text-white">
              Revisar importação de backup
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Foram encontrados <b>{imported.clips.length} registros válidos</b>. IDs existentes serão atualizados e novos cortes serão adicionados.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setImported(null)}
                disabled={busy}
                className="secondary"
              >
                Cancelar
              </button>
              <button
                onClick={() => void confirmImport()}
                disabled={busy}
                className="primary"
              >
                {busy ? 'Salvando…' : 'Confirmar importação'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center gap-2.5 text-slate-400">
      <Clapperboard size={28} className="text-[var(--accent-light)]/70" />
      <p className="text-xs">{text}</p>
    </div>
  );
}

function Editor({
  clip,
  busy,
  saveError,
  onClose,
  onSave,
  onDelete,
}: {
  clip: Clip;
  busy: boolean;
  saveError: string;
  onClose: () => void;
  onSave: (c: Clip) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [c, setC] = useState(clip);
  const [err, setErr] = useState('');
  const [editorTab, setEditorTab] = useState<EditorTab>(
    clip.status === 'Publicado' ? 'metrics' : 'plan'
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    (first.current || form.current?.querySelector<HTMLButtonElement>('button'))?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) { event.preventDefault(); onClose(); }
      if (event.key === 'Tab') {
        const nodes = form.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]');
        if (!nodes?.length) return;
        const start = nodes[0], end = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === start) { event.preventDefault(); end.focus(); }
        else if (!event.shiftKey && document.activeElement === end) { event.preventDefault(); start.focus(); }
      }
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('keydown', keyboard);
      document.body.style.overflow = old;
      previous?.focus();
    };
  }, []);

  function field<K extends keyof Clip>(key: K, v: Clip[K]) {
    setC({ ...c, [key]: v });
  }

  const nums: [keyof Clip, string][] = [
    ['views', 'Visualizações (Views)'],
    ['avgWatch', 'Tempo médio assistido (s)'],
    ['completion', 'Assistiram até o fim (%)'],
    ['likes', 'Curtidas'],
    ['comments', 'Comentários'],
    ['shares', 'Compartilhamentos'],
    ['followers', 'Seguidores ganhos'],
    ['spend', 'Valor promovido (R$)'],
  ];

  return createPortal(
    <div
      className="studio-editor-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
        ref={form}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr('');
          const p = stateSchema.safeParse({ clips: [c], weeklyGoal: 5 });
          if (!p.success) {
            setErr(p.error.issues[0]?.message || 'Revise os campos.');
            return;
          }
          await onSave(c);
        }}
        className="w-full max-w-xl bg-[var(--bg-elevated)] border-l border-[var(--line-strong)] h-full flex flex-col shadow-2xl"
      >
        <header className="px-6 py-5 border-b border-[var(--line)] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--accent-light)] block">
              CONTROLE DE CONTEÚDO
            </span>
            <h2 id="edit-title" className="text-lg font-extrabold text-white mt-0.5">
              {clip.title ? 'Editar corte' : 'Novo corte'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar edição"
            className="w-9 h-9 rounded-xl bg-[var(--panel-hover)] hover:bg-[var(--panel-hover)] grid place-items-center text-slate-300 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>

        <div className="px-6 pt-3 bg-[var(--bg-elevated)] border-b border-[var(--line)] flex gap-2">
          <button
            type="button"
            onClick={() => setEditorTab('plan')}
            className={cx(
              'px-4 py-2.5 text-xs font-bold border-b-2 transition-colors',
              editorTab === 'plan'
                ? 'border-indigo-400 text-[var(--accent-light)]'
                : 'border-transparent text-slate-400 hover:text-white'
            )}
          >
            1. Planejamento & Gancho
          </button>
          <button
            type="button"
            onClick={() => setEditorTab('metrics')}
            className={cx(
              'px-4 py-2.5 text-xs font-bold border-b-2 transition-colors',
              editorTab === 'metrics'
                ? 'border-indigo-400 text-[var(--accent-light)]'
                : 'border-transparent text-slate-400 hover:text-white'
            )}
          >
            2. Resultados & Métricas (24h/72h)
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {(err || saveError) && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs"
            >
              {err || saveError}
            </div>
          )}

          {editorTab === 'plan' ? (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Título do corte *
                </span>
                <input
                  ref={first}
                  required
                  maxLength={180}
                  value={c.title}
                  onChange={(e) => field('title', e.target.value)}
                  placeholder="Ex.: Dois no chão em 5 segundos"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">Rede</span>
                  <select
                    value={c.platform}
                    onChange={(e) =>
                      field('platform', e.target.value as Clip['platform'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    {platforms.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Status atual
                  </span>
                  <select
                    value={c.status}
                    onChange={(e) =>
                      field('status', e.target.value as Clip['status'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Data programada / publicada
                  </span>
                  <input
                    type="date"
                    required
                    value={c.date}
                    onChange={(e) => field('date', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Horário de Brasília (BRT)
                  </span>
                  <input
                    type="time"
                    value={c.time}
                    onChange={(e) => field('time', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Duração (segundos)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={c.duration ?? ''}
                    onChange={(e) =>
                      field(
                        'duration',
                        e.target.value === '' ? null : Number(e.target.value)
                      )
                    }
                    placeholder="Ex.: 7.67"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-300">
                    Origem das visualizações
                  </span>
                  <select
                    value={c.origin}
                    onChange={(e) =>
                      field('origin', e.target.value as Clip['origin'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                  >
                    {origins.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Gancho do primeiro segundo (0:00 - 0:02)
                </span>
                <input
                  maxLength={500}
                  value={c.hook}
                  onChange={(e) => field('hook', e.target.value)}
                  placeholder="O que prende a pessoa imediatamente no 1º segundo?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Link direto da publicação (HTTPS)
                </span>
                <input
                  type="url"
                  value={c.url}
                  onChange={(e) => field('url', e.target.value)}
                  placeholder="https://www.tiktok.com/@canaljamal01/video/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                />
              </label>

              {c.assetId && (
                <a
                  className="text-[var(--accent-light)] underline text-xs block"
                  target="_blank"
                  rel="noreferrer"
                  href={`/api/generator/file?id=${c.assetId}`}
                >
                  Assistir ao arquivo privado do corte
                </a>
              )}
              {c.url && (
                <a
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-light)] hover:underline"
                >
                  Abrir publicação em nova guia <ExternalLink size={13} />
                </a>
              )}
            </>
          ) : (
            <>
              <div className="p-3.5 rounded-xl bg-[var(--panel)] border border-[var(--line)] text-xs text-slate-300">
                Deixe em branco o que ainda não tiver sido medido. Só digite <b>0</b> quando a plataforma realmente informar zero.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {nums.map(([key, label]) => (
                  <label key={key} className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-300">
                      {label}
                    </span>
                    <input
                      type="number"
                      min="0"
                      max={key === 'completion' ? 100 : undefined}
                      step="any"
                      placeholder="Não informado"
                      value={c[key] ?? ''}
                      onChange={(e) => {
                        setC((old) => ({
                          ...old,
                          [key]:
                            e.target.value === ''
                              ? null
                              : Number(e.target.value),
                          metricsAt: new Date().toISOString(),
                        }));
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white tabular-nums"
                    />
                  </label>
                ))}
              </div>

              {c.metricsAt && (
                <p className="text-[11px] text-slate-400">
                  Última medição registrada:{' '}
                  {new Date(c.metricsAt).toLocaleString('pt-BR', {
                    timeZone: 'America/Sao_Paulo',
                  })}
                </p>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">
                  Observações e aprendizados (24h / 72h)
                </span>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={c.notes}
                  onChange={(e) => field('notes', e.target.value)}
                  placeholder="Fonte dos números, segundo exato de maior saída, resultado após 24h/72h…"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--panel)] border border-[var(--line-strong)] text-xs text-white"
                />
              </label>
            </>
          )}
        </div>

        <footer className="px-6 py-4 border-t border-[var(--line)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <Trash2 size={14} /> Excluir
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onDelete(c.id)}
                disabled={busy}
                className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-xs text-slate-400"
              >
                Cancelar
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="secondary"
            >
              Fechar
            </button>
            <button type="submit" disabled={busy} className="primary">
              {busy ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> Salvando…
                </>
              ) : (
                <>
                  <Check size={15} /> Salvar alterações
                </>
              )}
            </button>
          </div>
        </footer>
      </form>
    </div>, document.body
  );
}

