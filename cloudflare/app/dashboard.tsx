'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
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
  Eye,
  Flame,
  FlaskConical,
  Heart,
  Kanban,
  LayoutDashboard,
  MessageCircle,
  Minus,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Table2,
  Target,
  Trash2,
  TrendingUp,
  Users,
  Video,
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
import {watchAverage, durationSummary, weekBounds} from '@/lib/insights';

type Tab = 'overview' | 'generator' | 'content' | 'calendar' | 'tests';
type ContentView = 'table' | 'kanban';
type ChartMode = 'views' | 'retention';
type EditorTab = 'plan' | 'metrics';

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
      ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
      : name === 'Pronto'
      ? 'bg-teal-500/15 text-teal-300 border-teal-500/30'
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
      ? 'bg-[#38f2d7]/15 text-[#38f2d7] border-[#38f2d7]/35'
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
            ? 'bg-[#38f2d7]'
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
  const [contentView, setContentView] = useState<ContentView>('table');
  const [chartMode, setChartMode] = useState<ChartMode>('views');
  const [loading, setLoading] = useState(!preview);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [syncStatus,setSyncStatus]=useState<'connecting'|'live'|'retrying'>('connecting');
  const [pageActive,setPageActive]=useState(true);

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

  useEffect(()=>{const visibility=()=>setPageActive(!document.hidden);visibility();document.addEventListener('visibilitychange',visibility);return()=>document.removeEventListener('visibilitychange',visibility)},[]);
  useEffect(() => {
    if(preview||loading||busy||editing||imported||!pageActive)return;
    const controller=new AbortController();let source:EventSource|null=null,running=false;
    function accept(data:{state:unknown;revision:number;updatedAt:string|null}){
      const parsed=stateSchema.safeParse(data.state);
      if(!controller.signal.aborted&&parsed.success&&data.revision>revision){setState(parsed.data);setRevision(data.revision);setSavedAt(data.updatedAt);}
    }
    async function fallback(){if(running||!navigator.onLine||source?.readyState===EventSource.OPEN)return;running=true;try{
      const r=await fetch('/api/state',{cache:'no-store',signal:controller.signal});
      if(r.ok)accept(await r.json() as {state:unknown;revision:number;updatedAt:string|null});
    }catch{}finally{running=false;}}
    function connect(){
      source?.close();source=null;if(!navigator.onLine){setSyncStatus('retrying');return;}
      if(!('EventSource' in window)){setSyncStatus('retrying');void fallback();return;}
      setSyncStatus('connecting');source=new EventSource('/api/live');
      source.addEventListener('state',event=>{try{accept(JSON.parse((event as MessageEvent).data));setSyncStatus('live')}catch{setSyncStatus('retrying')}});
      source.addEventListener('unavailable',()=>{source?.close();source=null;setSyncStatus('retrying');void fallback()});
      source.onerror=()=>setSyncStatus('retrying');
    }
    const offline=()=>{source?.close();source=null;setSyncStatus('retrying')};
    connect();const timer=setInterval(()=>{if(!source&&navigator.onLine)connect();void fallback()},10000);
    window.addEventListener('online',connect);window.addEventListener('offline',offline);
    return()=>{controller.abort();source?.close();clearInterval(timer);window.removeEventListener('online',connect);window.removeEventListener('offline',offline)};
  },[preview,loading,busy,editing,imported,revision,pageActive]);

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
        customNotice ||
          'Alteração aplicada na prévia. Na versão publicada, salva na sua conta.'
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
    setTab('content');setOrigin('Não separado');setStatus('Publicado');setSearch('');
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
          (origin === 'Todas' || c.origin === origin) &&
          (status === 'Todos' || c.status === status) &&
          (!search ||
            `${c.title} ${c.hook} ${c.notes}`
              .toLocaleLowerCase()
              .includes(search.toLocaleLowerCase()))
      ),
    [state, network, origin, status, search]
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
  const unknownCount = filtered.filter(c=>c.status==='Publicado'&&c.origin==='Não separado').length;
  const currentWeek = weekBounds(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'}));
  const networkScheduled=scheduled.filter(c=>network==='Todas'||c.platform===network);
  const weeklyScheduled=networkScheduled.filter(c=>c.date>=currentWeek.start&&c.date<=currentWeek.end);
  const weeklyCount=new Set(weeklyScheduled.map(c=>c.date+c.time+c.title)).size;
  const plannedCount=new Set(networkScheduled.map(c=>c.date+c.time+c.title)).size;
  const plannedDurations=durationSummary(networkScheduled);
  const publishedDurations=durationSummary(filtered.filter(c=>c.status==='Publicado'));
  const durationText=(summary:ReturnType<typeof durationSummary>)=>summary?`${fmt(summary.min,2)}s a ${fmt(summary.max,2)}s (média ${fmt(summary.average,2)}s)`:'duração não informada';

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
        name:
          c.title.length > 22 ? c.title.slice(0, 22) + '…' : c.title,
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
      label: 'Visão geral',
      icon: LayoutDashboard,
      badge: null,
    },
    {id: 'generator',label:'Gerador de cortes',icon:Clapperboard,badge:null},
    {
      id: 'content',
      label: 'Biblioteca & Kanban',
      icon: Clapperboard,
      badge: state.clips.length,
    },
    {
      id: 'calendar',
      label: 'Agenda da semana',
      icon: CalendarDays,
      badge: groups.length,
    },
    {
      id: 'tests',
      label: 'Testes A/B & Plano',
      icon: FlaskConical,
      badge: '2',
    },
  ] as const;

  return (
    <div className="dashboard-shell min-h-screen flex flex-col lg:flex-row bg-[#09090b] text-[#f0f6fc]">
      {/* SIDEBAR */}
      <aside className="dashboard-sidebar w-full lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#0d0e11] border-b lg:border-b-0 lg:border-r border-[#1e2d3d] flex flex-col z-20">
        <div className="p-5 flex items-center justify-between lg:justify-start gap-3.5 border-b border-[#1e2d3d]/70">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setTab('overview');
            }}
            className="flex items-center gap-3 group"
            aria-label="Jamal controle"
          >
            <span className="w-10 h-11 rounded-xl bg-gradient-to-br from-[#38f2d7] to-[#14b8a6] text-[#04231e] grid place-items-center text-2xl font-black italic shadow-[0_0_25px_rgba(56,242,215,0.28)] group-hover:scale-105 transition-transform">
              J
            </span>
            <div>
              <span className="text-lg font-extrabold tracking-wider block leading-none">
                JAMAL
              </span>
              <small className="text-[10px] font-semibold tracking-widest text-[#7e95ab] block mt-1">
                CONTROLE DE ALCANCE
              </small>
            </div>
          </a>

          <button
            onClick={() => newClip()}
            disabled={loading || busy}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#38f2d7] text-[#04231e] font-bold text-xs"
          >
            <Plus size={15} /> Novo corte
          </button>
        </div>

        {/* Workspace Pill */}
        <div className="hidden lg:flex mx-4 mt-4 px-3 py-2 rounded-lg bg-[#111b27] border border-[#1e2d3d] items-center gap-2 text-xs text-[#b6c6d6]">
          <span className="w-2 h-2 rounded-full bg-[#38f2d7] animate-pulse" />
          <span>Estúdio de Criação</span>
          <ShieldCheck size={14} className="ml-auto text-[#38f2d7]" />
        </div>

        {/* Navigation */}
        <div className="px-3 py-3 lg:py-5">
          <p className="hidden lg:block text-[10px] font-bold tracking-widest text-[#7e95ab] uppercase px-3 mb-2">
            Painel de Controle
          </p>
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
            {nav.map((n) => {
              const Icon = n.icon;
              const active = tab === n.id;
              return (
                <button
                  key={n.id}
                  onClick={() => setTab(n.id)}
                  className={cx(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap',
                    active
                      ? 'bg-gradient-to-r from-[#38f2d7]/20 to-[#38f2d7]/5 text-[#38f2d7] border border-[#38f2d7]/35 shadow-sm'
                      : 'text-[#9fb3c8] hover:bg-[#131e2d] hover:text-white border border-transparent'
                  )}
                >
                  <Icon size={17} />
                  <span>{n.label}</span>
                  {n.badge !== null && (
                    <span
                      className={cx(
                        'ml-auto px-2 py-0.5 rounded-full text-[11px] tabular-nums',
                        active
                          ? 'bg-[#38f2d7]/20 text-[#38f2d7]'
                          : 'bg-[#152232] text-[#7e95ab]'
                      )}
                    >
                      {n.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Weekly Goal Widget in Sidebar */}
        <div className="hidden lg:block mx-4 my-2 p-4 rounded-xl bg-gradient-to-br from-[#122629] to-[#0f1823] border border-[#254648]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#38f2d7] flex items-center gap-1.5">
              <Target size={15} /> Meta da Semana
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void adjustWeeklyGoal(-1)}
                aria-label="Diminuir meta semanal"
                className="w-6 h-6 rounded bg-[#0b131c] border border-[#2b4056] grid place-items-center text-xs hover:border-[#38f2d7]"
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
                className="w-6 h-6 rounded bg-[#0b131c] border border-[#2b4056] grid place-items-center text-xs hover:border-[#38f2d7]"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
          <div className="flex items-baseline justify-between text-xs mb-1.5">
            <span className="text-[#b6c6d6]">
              <b>{weeklyCount}</b> de <b>{state.weeklyGoal}</b> cortes nesta semana
            </span>
            <span className="text-[#38f2d7] font-bold tabular-nums">
              {weeklyProgressPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#091017] overflow-hidden border border-[#1e3538]">
            <div
              className="h-full bg-gradient-to-r from-[#14b8a6] to-[#38f2d7] transition-all duration-300"
              style={{ width: `${weeklyProgressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[#8ca3b8] mt-2.5 leading-relaxed">
            Crescimento com dados conferidos. Crescer com cortes fortes da live.
          </p>
        </div>

        {/* Official Channels */}
        <div className="hidden lg:block mt-auto px-4 pt-3 pb-2">
          <p className="text-[10px] font-bold tracking-widest text-[#7e95ab] uppercase px-2 mb-2">
            Canais Oficiais
          </p>
          <div className="space-y-1">
            <a
              href="https://kick.com/jama1bieber"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#b6c6d6] hover:bg-[#131e2d] hover:text-white transition-colors"
            >
              <span className="w-6 h-6 rounded-md bg-[#53fc18]/15 text-[#53fc18] grid place-items-center">
                <PlatformIcon name="Kick" size={13} />
              </span>
              <span className="font-medium">Kick · jama1bieber</span>
              <ArrowUpRight size={14} className="ml-auto text-[#7e95ab]" />
            </a>
            <a
              href="https://www.tiktok.com/@canaljamal01"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#b6c6d6] hover:bg-[#131e2d] hover:text-white transition-colors"
            >
              <span className="w-6 h-6 rounded-md bg-[#ff2c55]/15 text-[#ff7a95] grid place-items-center">
                <PlatformIcon name="TikTok" size={13} />
              </span>
              <span className="font-medium">TikTok · @canaljamal01</span>
              <ArrowUpRight size={14} className="ml-auto text-[#7e95ab]" />
            </a>
            <a
              href="https://www.instagram.com/canaljamal01/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#b6c6d6] hover:bg-[#131e2d] hover:text-white transition-colors"
            >
              <span className="w-6 h-6 rounded-md bg-[#e1306c]/15 text-[#f472b6] grid place-items-center">
                <PlatformIcon name="Instagram" size={13} />
              </span>
              <span className="font-medium">Instagram · @canaljamal01</span>
              <ArrowUpRight size={14} className="ml-auto text-[#7e95ab]" />
            </a>
          </div>
        </div>

        {/* Owner Footer */}
        <div className="hidden lg:flex items-center gap-3 p-4 mt-2 border-t border-[#1e2d3d] bg-[#070b10]/50">
          <div className="w-9 h-9 rounded-full bg-[#152c30] border border-[#38f2d7]/40 text-[#38f2d7] font-bold grid place-items-center text-sm">
            J
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">Jamal</div>
            <div className="text-[11px] text-[#7e95ab]">Painel privado sincronizado</div>
          </div>
          <ShieldCheck size={16} className="ml-auto text-[#38f2d7]" />
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main id="top" className="dashboard-main flex-1 lg:ml-64 min-w-0">
        {/* Topbar */}
        <header className="dashboard-topbar h-16 border-b border-[#1e2d3d] bg-[#090e15]/80 backdrop-blur-md sticky top-0 z-10 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#7e95ab]">
            <span>Jamal Controle</span>
            <ChevronRight size={14} />
            <strong className="text-white font-semibold">
              {nav.find((n) => n.id === tab)?.label}
            </strong>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#9fb3c8] bg-[#111b27] border border-[#1e2d3d] px-3 py-1.5 rounded-full">
              <Clock3 size={13} className="text-[#38f2d7]" />
              {savedAt
                ? 'Salvo ' +
                  new Date(savedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Registros salvos na sua conta'}
            </span>
            <button
              onClick={() => newClip()}
              disabled={loading || busy}
              className="hidden lg:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#38f2d7] to-[#14b8a6] text-[#04231e] font-bold text-xs shadow-[0_4px_16px_rgba(56,242,215,0.22)] hover:brightness-110 transition-all"
            >
              <Plus size={16} /> Novo conteúdo
            </button>
          </div>
        </header>

        <div className="dashboard-content max-w-[1440px] mx-auto p-4 sm:p-8 space-y-6">
          {/* Hero Row */}
          <div className="dashboard-hero flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#38f2d7]/10 border border-[#38f2d7]/25 text-[#38f2d7] text-[11px] font-bold tracking-wider uppercase mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38f2d7]" />
                Crescimento Orgânico & Métricas Reais
              </div>
              <h1 className="dashboard-title text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {tab === 'overview'
                  ? 'Cada corte, um próximo passo.'
                  : tab === 'content'
                  ? 'Biblioteca e Fluxo de Produção.'
                  : tab === 'calendar'
                  ? 'Constância sem correria.'
                  : tab==='generator'?'Da live ao próximo corte.':'Teste. Compare. Aprenda.'}
              </h1>
              <p className="dashboard-subtitle text-sm text-[#9fb3c8] mt-1.5 max-w-2xl">
                {tab === 'overview'
                  ? 'Transforme as lives da Kick em cortes magnéticos no TikTok e Instagram — separando com clareza o que veio no orgânico.'
                  : tab === 'content'
                  ? 'Filtre seus vídeos, edite status e origem na tabela ou avance as etapas no quadro Kanban.'
                  : tab === 'calendar'
                  ? 'Agenda em horário de Brasília (BRT), com os registros salvos na sua conta.'
                  : tab==='generator'?'Envie a gravação para a fila na nuvem e acompanhe os resultados no celular ou no computador.':'Experimentos práticos com uma mudança por vez e resultados registrados.'}
              </p>
            </div>

            {/* Global Network Segmented Filter */}
            {tab!=='generator'&&<div
              className="inline-flex p-1 rounded-xl bg-[#0e1621] border border-[#1e2d3d] self-start"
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
                        ? 'bg-[#1c2c3e] text-white shadow-sm border border-[#2e4560]'
                        : 'text-[#7e95ab] hover:text-white'
                    )}
                  >
                    {n !== 'Todas' && <PlatformIcon name={n} size={12} />}
                    {n === 'Todas' ? 'Todas as redes' : n}
                  </button>
                );
              })}
            </div>}
          </div>

          {/* Banners & Toasts */}
          {preview && (
            <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-200 text-xs">
              <span>
                <strong>Modo de Prévia Interativa:</strong> você pode testar filtros, classificar origens, criar cortes e alternar visões livremente.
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
              className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#112d29] border border-[#38f2d7]/50 text-[#d2fff7] text-xs font-medium shadow-2xl"
            >
              <Check size={16} className="text-[#38f2d7]" />
              <span>{notice}</span>
            </div>
          )}

          {tab==='generator'&&<Generator preview={preview} onAdd={async clip=>{const next={...state,clips:state.clips.some(c=>c.id===clip.id)?state.clips.map(c=>c.id===clip.id?clip:c):[clip,...state.clips]};return persist(next,'Corte aprovado e salvo no catálogo.');}}/>}

          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <MetricoolLink/>
              <Channels preview={preview} clips={state.clips} onCuts={()=>setTab('generator')}/>
              <p className="text-xs text-amber-200/80">Os indicadores abaixo resumem o catálogo salvo. Veja a data de coleta por rede acima; registros manuais antigos podem divergir dos aplicativos.</p>
              {/* 4 KPI CARDS */}
              <div className="dashboard-kpi-grid grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                {/* KPI 1: Confirmed Organic Views */}
                <section className="dashboard-kpi p-5 rounded-2xl bg-gradient-to-br from-[#122829] via-[#0e1822] to-[#0e1621] border border-[#2b5451] flex flex-col justify-between relative overflow-hidden">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#9fb3c8]">
                    <span>Views orgânicas confirmadas</span>
                    <span className="w-8 h-8 rounded-lg bg-[#38f2d7]/15 text-[#38f2d7] grid place-items-center">
                      <Activity size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <strong className="text-3xl font-extrabold text-[#38f2d7] tabular-nums tracking-tight block">
                      {measure.organicCount ? fmt(measure.organic) : '—'}
                    </strong>
                    <span className="text-xs text-[#9fb3c8] mt-1 block">
                      {measure.organicCount
                        ? `${measure.organicCount} publicações classificadas como orgânicas (${organicPct}% do total)`
                        : `${unknownCount} publicações com origem ainda não separada`}
                    </span>
                  </div>
                  {measure.organicCount === 0 ? (
                    <button
                      onClick={reviewOrigins}
                      className="w-full mt-1 py-2 px-3 rounded-lg bg-[#38f2d7]/15 hover:bg-[#38f2d7]/25 border border-[#38f2d7]/35 text-[#38f2d7] text-xs font-semibold flex items-center justify-between transition-colors"
                    >
                      <span>Revisar origem das publicações</span>
                      <Zap size={13} />
                    </button>
                  ) : (
                    <div className="h-1.5 rounded-full bg-[#091219] overflow-hidden">
                      <div
                        className="h-full bg-[#38f2d7]"
                        style={{ width: `${organicPct}%` }}
                      />
                    </div>
                  )}
                </section>

                {/* KPI 2: Unseparated / Paid Views */}
                <section className="dashboard-kpi p-5 rounded-2xl bg-[#0e1621] border border-[#1e2d3d] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#9fb3c8]">
                    <span>Views sem divisão / Misto</span>
                    <span className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-300 grid place-items-center">
                      <CircleHelp size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <strong className="text-3xl font-extrabold text-white tabular-nums tracking-tight block">
                      {fmt(measure.unseparated + measure.paid)}
                    </strong>
                    <span className="text-xs text-[#7e95ab] mt-1 block">
                      Isoladas para não inflar o cálculo orgânico
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#9fb3c8] pt-2 border-t border-[#1e2d3d]">
                    <span>Referência: {fmt(reference?.views)} views</span>
                    {reference && (
                      <button
                        onClick={() => setEditing(reference)}
                        className="text-[#38f2d7] hover:underline font-medium inline-flex items-center gap-1"
                      >
                        Revisar <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                </section>

                {/* KPI 3: Average Watch & Retention */}
                <section className="dashboard-kpi p-5 rounded-2xl bg-[#0e1621] border border-[#1e2d3d] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#9fb3c8]">
                    <span>Tempo médio assistido</span>
                    <span className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-300 grid place-items-center">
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
                        Ponderado pelas views disponíveis
                      </span>
                    </div>
                    <span className="text-xs text-[#7e95ab] mt-1 block">
                      Seguidores atribuídos: <b className="text-white">{fmt(measure.followers)}</b>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#9fb3c8] pt-2 border-t border-[#1e2d3d]">
                    <span>Compare vídeos de duração semelhante</span>
                    <button
                      onClick={() => setTab('tests')}
                      className="text-[#38f2d7] hover:underline font-medium inline-flex items-center gap-1"
                    >
                      Ver teste <ArrowUpRight size={12} />
                    </button>
                  </div>
                </section>

                {/* KPI 4: Weekly Schedule Progress */}
                <section className="dashboard-kpi p-5 rounded-2xl bg-[#0e1621] border border-[#1e2d3d] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#9fb3c8]">
                    <span>Cortes na agenda vs. Meta</span>
                    <span className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-300 grid place-items-center">
                      <CalendarDays size={16} />
                    </span>
                  </div>
                  <div className="my-3">
                    <div className="flex items-baseline gap-2">
                      <strong className="text-3xl font-extrabold text-white tabular-nums tracking-tight">
                        {weeklyCount}{' '}
                        <span className="text-lg font-semibold text-[#7e95ab]">
                          / {state.weeklyGoal}
                        </span>
                      </strong>
                      <span className="text-xs text-[#38f2d7] font-semibold">
                        {weeklyScheduled.length} postagens nesta semana
                      </span>
                    </div>
                    <span className="text-xs text-[#7e95ab] mt-1 block">
                      Semana de {day(currentWeek.start)} a {day(currentWeek.end)} · meta de planejamento
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#091017] overflow-hidden border border-[#1e2d3d]">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-[#38f2d7]"
                      style={{ width: `${weeklyProgressPct}%` }}
                    />
                  </div>
                </section>
              </div>

              {/* SMART TRAFFIC SEPARATION BANNER */}
              {reference && reference.origin === 'Não separado' && (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#132331] via-[#111d2a] to-[#15202b] border border-[#2a4359] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 grid place-items-center shrink-0 mt-0.5">
                      <ShieldCheck size={20} />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        Alcance pago e orgânico ficam separados aqui
                      </h2>
                      <p className="text-xs text-[#9fb3c8] mt-1 leading-relaxed">
                        Há {unknownCount} publicações com origem ainda <b>“Não separado”</b> no filtro atual. Você informou uso do Promover no canal; revise cada publicação com base nos dados da rede. A revisão não altera os números automaticamente.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      onClick={reviewOrigins}
                      className="px-3.5 py-2 rounded-xl bg-[#38f2d7] text-[#04231e] font-bold text-xs hover:brightness-110 transition-all flex items-center gap-1.5"
                    >
                      <Check size={14} /> Revisar publicações sem classificação
                    </button>
                    <button
                      onClick={() => setEditing(reference)}
                      className="px-3.5 py-2 rounded-xl bg-[#172636] hover:bg-[#1f3247] border border-[#2e4560] text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      Abrir publicação de referência <ArrowUpRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* TWO-COLUMN ANALYTICS & NEXT TEST */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column (7 cols): Interactive Performance & Chart */}
                <section className="lg:col-span-7 rounded-2xl bg-[#0e1621] border border-[#1e2d3d] flex flex-col justify-between overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-[#1e2d3d] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <BarChart3 size={18} className="text-[#38f2d7]" />
                        O que já chegou às pessoas
                      </h2>
                      <p className="text-xs text-[#7e95ab] mt-1">
                        Clique em qualquer corte para editar métricas ou trocar a origem
                      </p>
                    </div>

                    <div className="inline-flex p-1 rounded-xl bg-[#090e15] border border-[#1e2d3d] self-start">
                      <button
                        onClick={() => setChartMode('views')}
                        className={cx(
                          'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                          chartMode === 'views'
                            ? 'bg-[#1c2c3e] text-white'
                            : 'text-[#7e95ab] hover:text-white'
                        )}
                      >
                        Ranking de Views
                      </button>
                      <button
                        onClick={() => setChartMode('retention')}
                        className={cx(
                          'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                          chartMode === 'retention'
                            ? 'bg-[#1c2c3e] text-white'
                            : 'text-[#7e95ab] hover:text-white'
                        )}
                      >
                        Gráfico Duração × Retenção
                      </button>
                    </div>
                  </div>

                  {chartMode === 'views' ? (
                    <div className="p-5 sm:p-6 space-y-3.5">
                      {measured.slice(0, 5).map((c, i) => {
                        const maxViews = Math.max(
                          1, ...measured.map((x) => x.views ?? 1)
                        );
                        const pct = Math.max(
                          0,
                          Math.round(((c.views ?? 0) / maxViews) * 100)
                        );
                        return (
                          <div
                            key={c.id}
                            className="p-3.5 rounded-xl bg-[#111b27] hover:bg-[#152231] border border-[#1e2d3d] transition-all"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <button
                                onClick={() => setEditing(c)}
                                className="flex items-center gap-2.5 text-left min-w-0 flex-1 group"
                              >
                                <span className="w-6 h-6 rounded-md bg-[#192838] text-[#7e95ab] text-xs font-bold grid place-items-center shrink-0 tabular-nums">
                                  0{i + 1}
                                </span>
                                <span className="text-sm font-semibold text-white group-hover:text-[#38f2d7] truncate transition-colors">
                                  {c.title}
                                </span>
                              </button>

                              <div className="flex items-center gap-2.5 shrink-0">
                                {c.assetId&&<a className="text-teal-300 underline" target="_blank" rel="noreferrer" href={`/api/generator/file?id=${c.assetId}`}>Assistir ao arquivo privado do corte</a>}
              {c.url && (
                                  <a
                                    href={c.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Abrir vídeo na rede"
                                    className="p-1.5 rounded-lg bg-[#192838] text-[#9fb3c8] hover:text-[#38f2d7] transition-colors"
                                  >
                                    <ExternalLink size={13} />
                                  </a>
                                )}
                                <strong className="text-base font-extrabold text-white tabular-nums">
                                  {fmt(c.views)}{' '}
                                  <span className="text-[11px] font-normal text-[#7e95ab]">
                                    views
                                  </span>
                                </strong>
                              </div>
                            </div>

                            <p className="mt-2 text-[10px] text-amber-200/70">Registro: {c.metricsAt?new Date(c.metricsAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'data não informada'} · conferir coleta da rede</p>
                            {/* Progress Bar */}
                            <div className="h-2 rounded-full bg-[#090e15] overflow-hidden my-2.5">
                              <div
                                className={cx(
                                  'h-full rounded-full transition-all duration-500',
                                  c.platform === 'Instagram'
                                    ? 'bg-gradient-to-r from-pink-500 to-purple-400'
                                    : i === 0
                                    ? 'bg-gradient-to-r from-[#14b8a6] to-[#38f2d7]'
                                    : 'bg-gradient-to-r from-sky-500 to-indigo-400'
                                )}
                                style={{ width: `${pct}%` }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8ca3b8]">
                              <div className="flex flex-wrap items-center gap-2">
                                <NetworkBadge name={c.platform} />
                                <OriginBadge name={c.origin} />
                                <span>{day(c.date)}</span>
                                {c.duration !== null && (
                                  <span>· Duração: {fmt(c.duration, 1)}s</span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 tabular-nums">
                                {c.avgWatch !== null && (
                                  <span className="text-[#38f2d7] font-semibold">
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
                      <p className="text-xs text-[#9fb3c8] mb-4">
                        Comparação direta entre a <b>duração total do vídeo (s)</b> e o{' '}
                        <b className="text-[#38f2d7]">tempo médio assistido (s)</b>. Dados ausentes ficam sem barra. A origem e a duração precisam ser consideradas antes de comparar redes.
                      </p>
                      <div className="relative h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={chartData}
                            margin={{ top: 10, right: 16, left: 0, bottom: 20 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#1e2d3d"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="name"
                              stroke="#7e95ab"
                              fontSize={11}
                              tickLine={false}
                            />
                            <YAxis
                              stroke="#7e95ab"
                              fontSize={11}
                              tickLine={false}
                              unit="s"
                            />
                            <RechartsTooltip
                              contentStyle={{
                                backgroundColor: '#090e15',
                                borderColor: '#2b4056',
                                borderRadius: '12px',
                                fontSize: '12px',
                                color: '#f0f6fc',
                              }}
                            />
                            <Bar
                              dataKey="duration"
                              name="Duração do Vídeo (s)"
                              fill="#26384d"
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
                                      : '#38f2d7'
                                  }
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="px-6 py-3.5 bg-[#090e15]/60 border-t border-[#1e2d3d] text-xs text-[#7e95ab] flex items-center justify-between">
                    <span>
                      Volumes de redes diferentes não equivalem a pessoas únicas.
                    </span>
                    <button
                      onClick={() => setTab('content')}
                      className="text-[#38f2d7] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      Ver biblioteca completa <ArrowUpRight size={13} />
                    </button>
                  </div>
                </section>

                {/* Right Column (5 cols): Next Step / 1st Second Retention Lab */}
                <section className="lg:col-span-5 rounded-2xl bg-gradient-to-b from-[#13282b] via-[#0e1822] to-[#0e1621] border border-[#284d4b] p-5 sm:p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[11px] font-bold tracking-widest uppercase text-[#38f2d7] block mb-1">
                          SEU PRÓXIMO TESTE
                        </span>
                        <h2 className="text-xl font-extrabold text-white">
                          Ganhar o primeiro segundo.
                        </h2>
                      </div>
                      <span className="w-11 h-11 rounded-2xl bg-[#38f2d7]/15 border border-[#38f2d7]/30 text-[#38f2d7] grid place-items-center shrink-0">
                        <Sparkles size={20} />
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#b6c6d6] mt-3 leading-relaxed">
                      Comece os próximos vídeos na ação, mantendo contexto e desfecho. A referência do TikTok tem {fmt(reference?.duration,2)}s e origem {reference?.origin ?? 'não informada'}. Teste uma abertura <b className="text-[#38f2d7]">direto no confronto</b>.
                    </p>

                    {/* Retention Comparison Box */}
                    <div className="grid grid-cols-2 gap-3 my-5 p-4 rounded-xl bg-[#091118]/90 border border-[#1e3538]">
                      <div>
                        <span className="text-xs text-[#7e95ab] block">
                          Tempo médio da referência
                        </span>
                        <strong className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums mt-1 block">
                          {fmt(reference?.avgWatch,2)}<span className="text-sm text-[#7e95ab] ml-1">s</span>
                        </strong>
                        <span className="text-[11px] text-amber-300 mt-1 block">
                          Origem: {reference?.origin ?? 'não informada'}
                        </span>
                      </div>
                      <div className="border-l border-[#1e3538] pl-4">
                        <span className="text-xs text-[#7e95ab] block">
                          Assistiram até o fim
                        </span>
                        <strong className="text-2xl sm:text-3xl font-extrabold text-[#38f2d7] tabular-nums mt-1 block">
                          {fmt(reference?.completion,2)}<span className="text-sm text-[#7e95ab] ml-1">%</span>
                        </strong>
                        <span className="text-[11px] text-[#38f2d7] mt-1 block">
                          Compare após 24h e 72h
                        </span>
                      </div>
                    </div>

                    {/* Interactive Pre-Post Checklist */}
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#7e95ab]">
                        Checklist desta sessão (não é salvo):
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
                          className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-[#111c27] hover:bg-[#162433] border border-[#1e2d3d] text-left text-xs text-[#d0e0ec] transition-colors"
                        >
                          <span
                            className={cx(
                              'w-5 h-5 rounded-md grid place-items-center shrink-0 transition-colors',
                              checklist[item.key]
                                ? 'bg-[#38f2d7] text-[#04231e]'
                                : 'bg-[#090e15] border border-[#2b4056]'
                            )}
                          >
                            {checklist[item.key] && <Check size={13} />}
                          </span>
                          <span
                            className={cx(
                              checklist[item.key] && 'text-white font-medium'
                            )}
                          >
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => setTab('tests')}
                    className="mt-6 w-full py-3 px-4 rounded-xl bg-[#18293a] hover:bg-[#20364c] border border-[#2f4963] text-xs font-bold text-white flex items-center justify-between transition-colors"
                  >
                    <span>Abrir laboratório de testes e aprendizados</span>
                    <ArrowUpRight size={15} className="text-[#38f2d7]" />
                  </button>
                </section>
              </div>

              {/* UPCOMING SCHEDULED CLIPS */}
              <section className="rounded-2xl bg-[#0e1621] border border-[#1e2d3d] p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <CalendarDays size={18} className="text-[#38f2d7]" />
                      Próximos cortes na fila
                    </h2>
                    <p className="text-xs text-[#7e95ab] mt-1">
                      {plannedCount} cortes agendados · {durationText(plannedDurations)}
                    </p>
                  </div>
                  <button
                    onClick={() => setTab('calendar')}
                    className="text-xs font-bold text-[#38f2d7] hover:underline inline-flex items-center gap-1"
                  >
                    Ver agenda completa ({new Set(networkScheduled.map(c=>c.date)).size} dias) <ArrowUpRight size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {groups.slice(0, 3).map((g) => (
                    <div
                      key={g[0].id}
                      className="p-4 rounded-xl bg-[#111b27] hover:bg-[#152232] border border-[#1e2d3d] hover:border-[#38f2d7]/40 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-[#9fb3c8] mb-3">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                            <CalendarDays size={14} className="text-[#38f2d7]" />
                            {day(g[0].date)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#192838] text-[#38f2d7] font-bold tabular-nums">
                            {g[0].time} BRT
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white leading-snug">
                          {g[0].title}
                        </h3>
                        <p className="text-xs text-[#8ca3b8] mt-1.5">
                          Gancho: <b className="text-[#b6c6d6]">{g[0].hook || 'Direto na ação'}</b>
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#1e2d3d] flex items-center justify-between gap-2">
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
                        <span className="text-xs font-bold text-[#9fb3c8] tabular-nums">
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
            </div>
          )}

          {/* TAB 2: CONTENT LIBRARY (TABLE + KANBAN) */}
          {tab === 'content' && (
            <section className="rounded-2xl bg-[#0e1621] border border-[#1e2d3d] overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#1e2d3d] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    Biblioteca de Cortes
                    <span className="px-2.5 py-0.5 rounded-full text-xs bg-[#192838] text-[#38f2d7] tabular-nums">
                      {filtered.length}
                    </span>
                  </h2>
                  <p className="text-xs text-[#7e95ab] mt-1">
                    Altere o Status ou a Origem diretamente na linha, ou alterne para o Quadro Kanban.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* View Switcher: Table vs Kanban */}
                  <div className="inline-flex p-1 rounded-xl bg-[#090e15] border border-[#1e2d3d]">
                    <button
                      onClick={() => setContentView('table')}
                      className={cx(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        contentView === 'table'
                          ? 'bg-[#1c2c3e] text-white'
                          : 'text-[#7e95ab] hover:text-white'
                      )}
                    >
                      <Table2 size={14} /> Tabela
                    </button>
                    <button
                      onClick={() => setContentView('kanban')}
                      className={cx(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                        contentView === 'kanban'
                          ? 'bg-[#1c2c3e] text-white'
                          : 'text-[#7e95ab] hover:text-white'
                      )}
                    >
                      <Kanban size={14} /> Kanban
                    </button>
                  </div>

                  <button
                    onClick={exportCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#152232] hover:bg-[#1c2d42] border border-[#2b4056] text-xs font-semibold text-white transition-colors"
                  >
                    <ArrowDownToLine size={14} /> Exportar CSV
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="p-4 sm:px-6 bg-[#0b1119] border-b border-[#1e2d3d] grid grid-cols-1 md:grid-cols-12 gap-3">
                <label className="md:col-span-6 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0e1621] border border-[#26384d] focus-within:border-[#38f2d7]">
                  <Search size={15} className="text-[#7e95ab]" />
                  <input
                    aria-label="Pesquisar conteúdo"
                    placeholder="Buscar por título, gancho de abertura ou observação…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="bg-transparent border-0 outline-none w-full text-xs text-white placeholder:text-[#667d94]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Limpar busca"
                      className="text-[#7e95ab] hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>

                <div className="md:col-span-3">
                  <select
                    aria-label="Filtrar origem"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full h-full px-3.5 py-2 rounded-xl bg-[#0e1621] border border-[#26384d] text-xs text-white"
                  >
                    <option value="Todas">Todas as origens</option>
                    {origins.map((o) => (
                      <option key={o} value={o}>
                        Origem: {o}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    aria-label="Filtrar status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full h-full px-3.5 py-2 rounded-xl bg-[#0e1621] border border-[#26384d] text-xs text-white"
                  >
                    <option value="Todos">Todos os status</option>
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        Status: {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* TABLE VIEW */}
              {contentView === 'table' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0d0e11] border-b border-[#1e2d3d] text-[11px] font-bold uppercase tracking-wider text-[#7e95ab]">
                        <th className="py-3.5 pl-6 pr-4">Conteúdo & Gancho</th>
                        <th className="py-3.5 px-3">Rede & Data</th>
                        <th className="py-3.5 px-3">Origem (Edição Rápida)</th>
                        <th className="py-3.5 px-3">Status</th>
                        <th className="py-3.5 px-3 text-right">Views</th>
                        <th className="py-3.5 px-3 text-right">Retenção</th>
                        <th className="py-3.5 pl-3 pr-6 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1e2d3d] text-xs">
                      {filtered.map((c) => (
                        <tr
                          key={c.id}
                          className="hover:bg-[#131e2d]/70 transition-colors"
                        >
                          <td className="py-4 pl-6 pr-4 max-w-xs">
                            <button
                              onClick={() => setEditing(c)}
                              className="font-bold text-white hover:text-[#38f2d7] text-left block truncate max-w-full transition-colors"
                            >
                              {c.title}
                            </button>
                            <div className="text-[11px] text-[#7e95ab] mt-1 truncate">
                              {c.hook ? `⚡ ${c.hook}` : c.notes || 'Sem gancho registrado'}
                            </div>
                          </td>

                          <td className="py-4 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <NetworkBadge name={c.platform} />
                              <span className="text-[#9fb3c8] tabular-nums">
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
                                'px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-[#090e15] cursor-pointer',
                                c.origin === 'Orgânico'
                                  ? 'border-[#38f2d7]/40 text-[#38f2d7]'
                                  : c.origin === 'Misto'
                                  ? 'border-amber-500/40 text-amber-300'
                                  : c.origin === 'Pago'
                                  ? 'border-purple-500/40 text-purple-300'
                                  : 'border-[#2b4056] text-[#b6c6d6]'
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
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#2b4056] bg-[#090e15] text-white cursor-pointer"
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
                              <span className="block text-[11px] font-normal text-[#7e95ab]">
                                {fmt(c.likes)} curtidas
                              </span>
                            )}
                          </td>

                          <td className="py-4 px-3 text-right tabular-nums whitespace-nowrap">
                            <span className="font-semibold text-[#38f2d7]">
                              {c.avgWatch === null ? '—' : `${fmt(c.avgWatch, 2)}s`}
                            </span>
                            <span className="block text-[11px] text-[#7e95ab]">
                              {c.completion !== null
                                ? `${fmt(c.completion, 1)}% concl.`
                                : c.duration !== null
                                ? `Dur: ${fmt(c.duration, 1)}s`
                                : '—'}
                            </span>
                          </td>

                          <td className="py-4 pl-3 pr-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {c.assetId&&<a className="text-teal-300 underline" target="_blank" rel="noreferrer" href={`/api/generator/file?id=${c.assetId}`}>Assistir ao arquivo privado do corte</a>}
              {c.url && (
                                <a
                                  href={c.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Abrir publicação"
                                  className="p-2 rounded-lg bg-[#152232] hover:bg-[#1e3148] text-[#9fb3c8] hover:text-[#38f2d7] transition-colors"
                                >
                                  <ExternalLink size={14} />
                                </a>
                              )}
                              <button
                                onClick={() => setEditing(c)}
                                aria-label={`Editar ${c.title} no ${c.platform}`}
                                className="px-3 py-1.5 rounded-lg bg-[#152232] hover:bg-[#1e3148] border border-[#2b4056] text-xs font-semibold text-white transition-colors"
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
              ) : (
                /* KANBAN VIEW */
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
                          className="rounded-xl bg-[#090e15] border border-[#1e2d3d] p-3.5 flex flex-col gap-3"
                        >
                          <div className="flex items-center justify-between pb-2 border-b border-[#1e2d3d]">
                            <StatusBadge name={st} />
                            <span className="text-xs font-bold text-[#7e95ab] tabular-nums">
                              {colClips.length} {colClips.length === 1 ? 'item' : 'itens'}
                            </span>
                          </div>
                          {colViews > 0 && (
                            <div className="text-[11px] text-[#9fb3c8] bg-[#111b27] px-2.5 py-1 rounded-md tabular-nums">
                              Total na etapa: <b className="text-white">{fmt(colViews)} views</b>
                            </div>
                          )}

                          <div className="space-y-2.5 flex-1">
                            {colClips.map((c) => {
                              const idx = statuses.indexOf(c.status);
                              const nextStatus =
                                idx < statuses.length - 1
                                  ? statuses[idx + 1]
                                  : null;
                              return (
                                <div
                                  key={c.id}
                                  className="p-3 rounded-xl bg-[#111b27] hover:bg-[#152232] border border-[#1e2d3d] space-y-2 transition-all"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <NetworkBadge name={c.platform} />
                                    <span className="text-[11px] text-[#7e95ab] tabular-nums">
                                      {day(c.date)}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => setEditing(c)}
                                    className="text-xs font-bold text-white hover:text-[#38f2d7] text-left block leading-snug"
                                  >
                                    {c.title}
                                  </button>
                                  {c.hook && (
                                    <p className="text-[11px] text-[#8ca3b8] line-clamp-2">
                                      ⚡ {c.hook}
                                    </p>
                                  )}
                                  <div className="flex items-center justify-between pt-2 border-t border-[#1e2d3d]/80 text-[11px]">
                                    <OriginBadge name={c.origin} />
                                    {c.views !== null ? (
                                      <b className="text-white tabular-nums">
                                        {fmt(c.views)} views
                                      </b>
                                    ) : (
                                      <span className="text-[#7e95ab] tabular-nums">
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
                                      className="w-full mt-1 py-1.5 px-2 rounded-lg bg-[#192838] hover:bg-[#22364b] text-[11px] font-semibold text-[#38f2d7] flex items-center justify-center gap-1 transition-colors"
                                    >
                                      Mover para {nextStatus} <ChevronRight size={12} />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                            {!colClips.length && (
                              <div className="py-8 text-center text-xs text-[#667d94]">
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
            <div className="space-y-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#0e1621] border border-[#1e2d3d] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-[#38f2d7]/15 text-[#38f2d7] grid place-items-center">
                    <CalendarDays size={20} />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      {groups.length} cortes únicos · {scheduled.length} publicações agendadas (TikTok + Instagram)
                    </h2>
                    <p className="text-xs text-[#7e95ab] mt-0.5">
                      Todos os horários estão no fuso de Brasília (BRT). Confirme a publicação após postar na rede.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => newClip('Confronto no primeiro segundo')}
                  className="px-4 py-2.5 rounded-xl bg-[#38f2d7] text-[#04231e] font-bold text-xs inline-flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Plus size={15} /> Agendar novo corte
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {groups
                  .filter(
                    (g) =>
                      network === 'Todas' ||
                      g.some((c) => c.platform === network)
                  )
                  .map((g, idx) => (
                    <section
                      key={g[0].id}
                      className="rounded-2xl bg-[#0e1621] border border-[#1e2d3d] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="px-5 py-4 bg-gradient-to-r from-[#14292e] to-[#101c28] border-b border-[#1e2d3d] flex items-center justify-between">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#38f2d7] block capitalize">
                              {when(g[0].date)}
                            </span>
                            <strong className="text-lg font-extrabold text-white">
                              {day(g[0].date)}
                            </strong>
                          </div>
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#090e15]/80 border border-[#2b4056] text-xs font-bold text-[#38f2d7] tabular-nums">
                              <Clock3 size={13} /> {g[0].time} BRT
                            </span>
                            <span className="block text-[11px] text-[#9fb3c8] mt-1 tabular-nums">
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
                          <div className="p-3 rounded-xl bg-[#090e15] border border-[#1e2d3d] text-xs text-[#b6c6d6]">
                            <span className="text-[#7e95ab] block text-[11px] uppercase font-bold mb-0.5">
                              Gancho de abertura (0:00 - 0:02):
                            </span>
                            ⚡ {g[0].hook || 'Ação imediata'}
                          </div>
                        </div>
                      </div>

                      <div className="px-5 pb-5 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7e95ab]">
                          Canais desta publicação:
                        </p>
                        {g
                          .filter(
                            (c) =>
                              network === 'Todas' || c.platform === network
                          )
                          .map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#111b27] border border-[#1e2d3d]"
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
                                  className="px-2.5 py-1 rounded-lg bg-[#192838] hover:bg-[#23384e] text-xs font-semibold text-white transition-colors"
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
                <Empty text="Registre um conteúdo agendado para preencher o calendário da semana." />
              )}

              <p className="text-xs text-[#7e95ab]">
                Esta agenda acompanha os registros salvos no painel; alterações aqui não criam nem atualizam publicações nas redes.
              </p>
            </div>
          )}

          {/* TAB 4: TESTS & LEARNINGS */}
          {tab === 'tests' && (
            <div className="space-y-6">
              {/* Experiment Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-2xl bg-gradient-to-br from-[#13272b] via-[#0e1621] to-[#0e1621] border border-[#284d4b] p-6 relative overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2.5 py-1 rounded-full bg-[#38f2d7]/15 text-[#38f2d7] text-xs font-bold uppercase tracking-wider">
                        Experimento 01 · Plano de teste
                      </span>
                      <span className="text-3xl font-black text-[#38f2d7]/25 tabular-nums">
                        01
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-white">
                      Confronto no primeiro segundo
                    </h2>
                    <p className="text-xs sm:text-sm text-[#9fb3c8] mt-2 leading-relaxed">
                      Publicados no filtro: {durationText(publishedDurations)}. Agendados no filtro: {durationText(plannedDurations)}. Verifique o começo de cada corte antes de publicar; duração menor, sozinha, não comprova melhora.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5 p-4 rounded-xl bg-[#090e15]/80 border border-[#1e2d3d] text-xs">
                      <div>
                        <span className="text-[#7e95ab] block">Hipótese</span>
                        <b className="text-white mt-1 block">
                          Abrir na ação pode melhorar a retenção
                        </b>
                      </div>
                      <div>
                        <span className="text-[#7e95ab] block">Métrica-chave</span>
                        <b className="text-[#38f2d7] mt-1 block">
                          Conclusão (%) + Seguidores / 1k views
                        </b>
                      </div>
                      <div>
                        <span className="text-[#7e95ab] block">Amostra atual</span>
                        <b className="text-white mt-1 block">
                          {plannedCount} cortes · {networkScheduled.length} postagens agendadas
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
                      className="px-4 py-2.5 rounded-xl bg-[#38f2d7] text-[#04231e] font-bold text-xs inline-flex items-center gap-1.5"
                    >
                      Ver postagens do teste <ArrowUpRight size={14} />
                    </button>
                    <button
                      onClick={() => setTab('calendar')}
                      className="px-4 py-2.5 rounded-xl bg-[#152232] hover:bg-[#1c2d42] border border-[#2b4056] text-xs font-semibold text-white"
                    >
                      Acompanhar cronograma
                    </button>
                  </div>
                </section>

                <section className="rounded-2xl bg-[#0e1621] border border-[#1e2d3d] p-6 relative overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-300 text-xs font-bold uppercase tracking-wider">
                        Experimento 02 · Próxima Safra
                      </span>
                      <span className="text-3xl font-black text-slate-700 tabular-nums">
                        02
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-white">
                      Personalidade: A jogada + reação do Jamal
                    </h2>
                    <p className="text-xs sm:text-sm text-[#9fb3c8] mt-2 leading-relaxed">
                      Alternar clipes puramente mecânicos de mira/abate com momentos de resenha e reação espontânea para converter espectadores em seguidores fiéis na Kick.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-5 p-4 rounded-xl bg-[#090e15]/80 border border-[#1e2d3d] text-xs">
                      <div>
                        <span className="text-[#7e95ab] block">Hipótese</span>
                        <b className="text-white mt-1 block">
                          Mais conexão humana e vontade de ver a live
                        </b>
                      </div>
                      <div>
                        <span className="text-[#7e95ab] block">Métrica-chave</span>
                        <b className="text-purple-300 mt-1 block">
                          Comentários + Seguidores ganhos
                        </b>
                      </div>
                      <div>
                        <span className="text-[#7e95ab] block">Próximo passo</span>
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
                      className="px-4 py-2.5 rounded-xl bg-[#152232] hover:bg-[#1e3148] border border-[#2b4056] text-xs font-bold text-white inline-flex items-center gap-1.5"
                    >
                      <Plus size={15} className="text-[#38f2d7]" /> Registrar ideia para o Teste 02
                    </button>
                  </div>
                </section>
              </div>

              {/* Honest Comparison Table */}
              <section className="rounded-2xl bg-[#0e1621] border border-[#1e2d3d] overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-[#1e2d3d]">
                  <h2 className="text-base font-bold text-white">
                    Comparação honesta de eficiência
                  </h2>
                  <p className="text-xs text-[#7e95ab] mt-1">
                    Taxas calculadas apenas quando todas as métricas necessárias foram informadas. Não misture tráfego pago com orgânico.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#0d0e11] border-b border-[#1e2d3d] text-[11px] font-bold uppercase tracking-wider text-[#7e95ab]">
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
                    <tbody className="divide-y divide-[#1e2d3d] text-xs">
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
                            className="hover:bg-[#131e2d]/60 transition-colors"
                          >
                            <td className="py-4 pl-6 pr-4">
                              <button
                                onClick={() => setEditing(c)}
                                className="font-bold text-white hover:text-[#38f2d7] text-left block"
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
                            <td className="py-4 pl-3 pr-6 text-right tabular-nums font-semibold text-[#38f2d7]">
                              {ratio === null ? '—' : `${fmt(ratio, 1)}%`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="px-6 py-3.5 bg-[#090e15]/60 border-t border-[#1e2d3d] text-xs text-[#7e95ab]">
                  Engajamento = (curtidas + comentários + compartilhamentos) ÷ views.
                </div>
              </section>

              {/* Playbook */}
              <section className="rounded-2xl bg-[#0e1621] border border-[#1e2d3d] p-5 sm:p-6">
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-10 h-10 rounded-xl bg-[#38f2d7]/15 text-[#38f2d7] grid place-items-center">
                    <Target size={20} />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Seu ritual de crescimento sem tráfego pago
                    </h2>
                    <p className="text-xs text-[#7e95ab]">
                      4 passos simples para executar toda semana
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    {
                      step: '01',
                      title: 'Corte no impacto',
                      desc: 'Escolher um momento forte da live na Kick, sem introdução parada.',
                    },
                    {
                      step: '02',
                      title: 'Chamada autêntica',
                      desc: 'Publicar no TikTok e Reels com convite real para acompanhar ao vivo.',
                    },
                    {
                      step: '03',
                      title: 'Check de 24h e 72h',
                      desc: 'Registrar views, retenção e conclusão após 24h e revisar após 72h.',
                    },
                    {
                      step: '04',
                      title: 'Escalar o vencedor',
                      desc: 'Repetir o formato que trouxer maior tempo assistido e seguidores.',
                    },
                  ].map((p) => (
                    <div
                      key={p.step}
                      className="p-4 rounded-xl bg-[#111b27] border border-[#1e2d3d]"
                    >
                      <span className="text-xs font-black text-[#38f2d7] tabular-nums">
                        PASSO {p.step}
                      </span>
                      <h3 className="text-sm font-bold text-white mt-1">
                        {p.title}
                      </h3>
                      <p className="text-xs text-[#8ca3b8] mt-1.5 leading-relaxed">
                        {p.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* FOOTER */}
          <footer className="pt-4 pb-8 border-t border-[#1e2d3d] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#7e95ab]">
            <div>
              <div className="flex items-center gap-2 text-[#b6c6d6] font-medium">
                <span className="w-2 h-2 rounded-full bg-[#38f2d7]" />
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
                  : 'Dados iniciais conferidos · pronto para registrar'}
              </div>
              <small className="block text-[11px] text-[#667d94] mt-1">
                {preview?'Prévia sem conexão aos dados salvos.':busy||editing||imported?'Sincronização pausada durante a edição.':!pageActive?'Sincronização pausada em segundo plano.':syncStatus==='live'?'PC e celular sincronizados • base conferida a cada 2s.':syncStatus==='connecting'?'Conectando à base do painel…':'Reconectando • consulta alternativa a cada 10s.'} Coleta das redes é separada; confira a fonte e o horário na central dos canais.
              </small>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void reload()}
                disabled={loading || busy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111b27] hover:bg-[#172636] border border-[#1e2d3d] text-xs font-medium text-[#b6c6d6] hover:text-white transition-colors"
              >
                <RefreshCw size={13} /> Recarregar
              </button>
              <button
                onClick={() => upload.current?.click()}
                disabled={busy || loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111b27] hover:bg-[#172636] border border-[#1e2d3d] text-xs font-medium text-[#b6c6d6] hover:text-white transition-colors"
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#111b27] hover:bg-[#172636] border border-[#1e2d3d] text-xs font-medium text-[#b6c6d6] hover:text-white transition-colors"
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
            className="w-full max-w-md rounded-2xl bg-[#0e1621] border border-[#2b4056] p-6 shadow-2xl space-y-4"
          >
            <div className="w-11 h-11 rounded-xl bg-[#38f2d7]/15 text-[#38f2d7] grid place-items-center">
              <ArrowUpFromLine size={22} />
            </div>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <h2 id="import-title" className="text-lg font-extrabold text-white">
              Revisar importação de backup
            </h2>
            <p className="text-xs text-[#b6c6d6] leading-relaxed">
              Foram encontrados <b>{imported.clips.length} registros válidos</b>. IDs existentes serão atualizados e novos cortes serão adicionados sem apagar seus dados atuais.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setImported(null)}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#152232] border border-[#2b4056] text-xs font-semibold text-white"
              >
                Cancelar
              </button>
              <button
                onClick={() => void confirmImport()}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-[#38f2d7] text-[#04231e] text-xs font-bold"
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
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center gap-2.5 text-[#7e95ab]">
      <Clapperboard size={28} className="text-[#38f2d7]/60" />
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

  useEffect(() => {
    first.current?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = old;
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <form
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
        className="w-full max-w-xl bg-[#0b121b] border-l border-[#26384d] h-full flex flex-col shadow-2xl"
      >
        <header className="px-6 py-5 border-b border-[#1e2d3d] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#38f2d7] block">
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
            className="w-9 h-9 rounded-xl bg-[#152232] hover:bg-[#1e3148] grid place-items-center text-[#9fb3c8] hover:text-white"
          >
            <X size={18} />
          </button>
        </header>

        {/* Internal Tabs inside Drawer */}
        <div className="px-6 pt-3 bg-[#0d0e11] border-b border-[#1e2d3d] flex gap-2">
          <button
            type="button"
            onClick={() => setEditorTab('plan')}
            className={cx(
              'px-4 py-2.5 text-xs font-bold border-b-2 transition-colors',
              editorTab === 'plan'
                ? 'border-[#38f2d7] text-[#38f2d7]'
                : 'border-transparent text-[#7e95ab] hover:text-white'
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
                ? 'border-[#38f2d7] text-[#38f2d7]'
                : 'border-transparent text-[#7e95ab] hover:text-white'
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
                <span className="text-xs font-semibold text-[#b6c6d6]">
                  Título do corte *
                </span>
                <input
                  ref={first}
                  required
                  maxLength={180}
                  value={c.title}
                  onChange={(e) => field('title', e.target.value)}
                  placeholder="Ex.: Dois no chão em 5 segundos"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#b6c6d6]">Rede</span>
                  <select
                    value={c.platform}
                    onChange={(e) =>
                      field('platform', e.target.value as Clip['platform'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                  >
                    {platforms.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#b6c6d6]">
                    Status atual
                  </span>
                  <select
                    value={c.status}
                    onChange={(e) =>
                      field('status', e.target.value as Clip['status'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#b6c6d6]">
                    Data programada / publicada
                  </span>
                  <input
                    type="date"
                    required
                    value={c.date}
                    onChange={(e) => field('date', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#b6c6d6]">
                    Horário de Brasília (BRT)
                  </span>
                  <input
                    type="time"
                    value={c.time}
                    onChange={(e) => field('time', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#b6c6d6]">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#b6c6d6]">
                    Origem das visualizações
                  </span>
                  <select
                    value={c.origin}
                    onChange={(e) =>
                      field('origin', e.target.value as Clip['origin'])
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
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
                <span className="text-xs font-semibold text-[#b6c6d6]">
                  Gancho do primeiro segundo (0:00 - 0:02)
                </span>
                <input
                  maxLength={500}
                  value={c.hook}
                  onChange={(e) => field('hook', e.target.value)}
                  placeholder="O que prende a pessoa imediatamente no 1º segundo?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#b6c6d6]">
                  Link direto da publicação (HTTPS)
                </span>
                <input
                  type="url"
                  value={c.url}
                  onChange={(e) => field('url', e.target.value)}
                  placeholder="https://www.tiktok.com/@canaljamal01/video/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                />
              </label>

              {c.assetId&&<a className="text-teal-300 underline" target="_blank" rel="noreferrer" href={`/api/generator/file?id=${c.assetId}`}>Assistir ao arquivo privado do corte</a>}
              {c.url && (
                <a
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38f2d7] hover:underline"
                >
                  Abrir publicação em nova guia <ExternalLink size={13} />
                </a>
              )}
            </>
          ) : (
            <>
              <div className="p-3.5 rounded-xl bg-[#111b27] border border-[#1e2d3d] text-xs text-[#9fb3c8]">
                Deixe em branco o que ainda não tiver sido medido. Só digite <b>0</b> quando a plataforma realmente informar zero.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {nums.map(([key, label]) => (
                  <label key={key} className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#b6c6d6]">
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white tabular-nums"
                    />
                  </label>
                ))}
              </div>

              {c.metricsAt && (
                <p className="text-[11px] text-[#7e95ab]">
                  Última medição registrada:{' '}
                  {new Date(c.metricsAt).toLocaleString('pt-BR', {
                    timeZone: 'America/Sao_Paulo',
                  })}
                </p>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#b6c6d6]">
                  Observações e aprendizados (24h / 72h)
                </span>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={c.notes}
                  onChange={(e) => field('notes', e.target.value)}
                  placeholder="Fonte dos números, segundo exato de maior saída, resultado após 24h/72h…"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0e1621] border border-[#2b4056] text-xs text-white"
                />
              </label>
            </>
          )}
        </div>

        <footer className="px-6 py-4 border-t border-[#1e2d3d] bg-[#090e15] flex items-center justify-between gap-3">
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
                className="text-xs text-[#7e95ab]"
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
              className="px-4 py-2.5 rounded-xl bg-[#152232] hover:bg-[#1c2d42] border border-[#2b4056] text-xs font-semibold text-white"
            >
              Fechar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#38f2d7] to-[#14b8a6] text-[#04231e] text-xs font-bold inline-flex items-center gap-1.5 shadow-lg"
            >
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
    </div>
  );
}
