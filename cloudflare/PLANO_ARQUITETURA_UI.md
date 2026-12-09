# Plano de Arquitetura — Melhorias de Interface Jamal Studio

**Projeto**: Jamal Studio (C:/Users/dogma/HermesWorkspace/jamal-controle-alcance/cloudflare)
**Data**: 2026-12-09
**Perfil**: Arquiteto (Hermes)

---

## 1. Objetivo

Estruturar a camada de UI para:
- **Componentes reutilizáveis** consistentes, acessíveis e testáveis
- **Sistema de design** baseado em tokens CSS (já existentes em `globals.css`)
- **Arquitetura escalável** para crescer sem duplicação
- **DX excelente** — imports limpos, tipos TypeScript estritos, documentação viva

---

## 2. Arquitetura de Alto Nível

```
app/
├── components/
│   ├── ui/                    # Primitivas atômicas (Button, Input, Badge, etc.)
│   │   ├── index.ts           # Barrel export único
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── ...
│   ├── composite/             # Compostos de domínio (Card, Table, Modal, etc.)
│   │   ├── index.ts
│   │   ├── DataTable.tsx
│   │   ├── Modal.tsx
│   │   ├── ...
│   ├── layout/                # Layout shells (Sidebar, Header, Grid, Container)
│   │   ├── index.ts
│   │   ├── DashboardShell.tsx
│   │   ├── MobileSheet.tsx
│   │   ├── ...
│   ├── feedback/              # Toast, Tooltip, Skeleton, Progress
│   │   ├── index.ts
│   │   ├── Toast.tsx
│   │   ├── Tooltip.tsx
│   │   ├── Skeleton.tsx
│   │   ├── Progress.tsx
│   ├── navigation/            # Tabs, Breadcrumbs, Pagination, Command Palette
│   │   ├── index.ts
│   │   ├── TabNavigation.tsx
│   │   ├── CommandPalette.tsx
│   │   ├── ...
│   ├── data-display/          # StatCard, ChartCard, Avatar, Badge, Tag
│   │   ├── index.ts
│   │   ├── StatCard.tsx
│   │   ├── ChartCard.tsx
│   │   ├── ...
│   ├── forms/                 # FormField, Select, Checkbox, Radio, Switch
│   │   ├── index.ts
│   │   ├── FormField.tsx
│   │   ├── Select.tsx
│   │   ├── ...
│   ├── index.ts               # Barrel export principal (reexporta tudo)
│   └── README.md              # Documentação de uso (atualizar)
├── styles/
│   ├── tokens.css             # Design tokens extraídos (cores, espaçamento, tipografia)
│   ├── components.css         # Estilos de componentes (classes utilitárias)
│   ├── utilities.css          # Utilitários customizados (@layer utilities)
│   ├── animations.css         # Keyframes e transições
│   ├── themes.css             # Variantes de tema (indigo, midnight, ember, emerald)
│   └── index.css              # Importa tudo na ordem correta
├── hooks/
│   ├── ui/                    # Hooks de UI (useToast, useModal, useMediaQuery)
│   │   ├── index.ts
│   │   ├── useToast.ts
│   │   ├── useModal.ts
│   │   ├── useMediaQuery.ts
│   │   ├── useClickOutside.ts
│   │   ├── useFocusTrap.ts
│   ├── domain/                # Hooks de domínio (useDevice, useChannels, etc.)
│   │   ├── index.ts
│   │   ├── useDevice.ts
│   │   ├── ...
│   └── index.ts
├── lib/
│   ├── utils.ts               # Utilitários compartilhados (cn, formatters, etc.)
│   └── ...
└── providers/
    ├── ThemeProvider.tsx      # Contexto de tema
    ├── ToastProvider.tsx      # Contexto de toasts globais
    └── ModalProvider.tsx      # Contexto de modais globais
```

---

## 3. Princípios de Design

| Princípio | Aplicação |
|-----------|-----------|
| **Single Source of Truth** | Tokens em `tokens.css` → consumidos via `var(--token)` em componentes |
| **Composição > Herança** | `Button` + `Icon` + `Loading` = `Button` flexível, não `PrimaryButton` |
| **Acessibilidade nativa** | `forwardRef`, `aria-*`, `focus-visible`, `role` em todos os componentes |
| **TypeScript first** | Props tipadas, discriminated unions para variantes, `React.ComponentPropsWithoutRef` |
| **Zero runtime CSS-in-JS** | Tailwind v4 + CSS custom properties apenas |
| **Tree-shaking friendly** | Barrel exports granulares (`ui`, `composite`, `layout`, etc.) |

---

## 4. Estrutura de Pastas — Detalhamento

### 4.1 `app/components/ui/` — Primitivas Atômicas

Componentes **sem lógica de negócio**, puramente visuais.

| Componente | Status | Props Principais |
|------------|--------|------------------|
| `Button` | ✅ Existe | `variant`, `size`, `loading`, `asChild` |
| `Input` | 🆕 Novo | `type`, `error`, `label`, `hint`, `icon` |
| `Textarea` | 🆕 Novo | `rows`, `resize`, `error`, `label`, `hint` |
| `Label` | 🆕 Novo | `required`, `htmlFor` |
| `Select` | 🆕 Novo | `options`, `placeholder`, `searchable`, `multi` |
| `Checkbox` | 🆕 Novo | `indeterminate`, `label` |
| `RadioGroup` / `Radio` | 🆕 Novo | `options`, `orientation` |
| `Switch` | 🆕 Novo | `size`, `label` |
| `Badge` / `StatusBadge` | ✅ Existe | `variant`, `dot` |
| `Avatar` / `AvatarGroup` | 🆕 Novo | `src`, `fallback`, `size`, `shape` |
| `Separator` | 🆕 Novo | `orientation`, `decorative` |
| `Icon` | 🆕 Novo | `name` (lucide), `size`, `strokeWidth` |
| `Spinner` | 🆕 Novo | `size`, `variant` |
| `Kbd` | 🆕 Novo | `keys[]` |

### 4.2 `app/components/composite/` — Compostos de Domínio

Componentes que **combinam primitivas** e têm lógica de apresentação.

| Componente | Descrição |
|------------|-----------|
| `Card` | ✅ Existe — header, content, footer, collapsible |
| `DataTable` | 🆕 — sorting, filtering, pagination, row selection, virtualized |
| `Modal` / `Dialog` | 🆕 — portal, focus trap, escape close, backdrop, sizes |
| `Drawer` / `Sheet` | 🆕 — mobile-first, swipe to close, snap points |
| `Popover` / `DropdownMenu` | 🆕 — floating UI, keyboard nav, click outside |
| `Tooltip` | 🆕 — delay, position, arrow |
| `Toast` | ✅ Existe — refatorar para provider + hook |
| `Accordion` | 🆕 — single/multiple, animated |
| `Tabs` | ✅ `TabNavigation` — renomear para `Tabs` |
| `Breadcrumb` | 🆕 — separators, truncation, current page |
| `Pagination` | 🆕 — page numbers, prev/next, page size selector |
| `CommandPalette` | 🆕 — fuzzy search, keyboard nav, sections, actions |
| `EmptyState` | ✅ Existe — icon, title, description, action |
| `StatCard` | ✅ Existe — value, label, trend, sparkline |
| `ChartCard` | ✅ Existe — wrapper para Recharts |

### 4.3 `app/components/layout/` — Shells de Layout

| Componente | Descrição |
|------------|-----------|
| `DashboardShell` | 🆕 — sidebar + topbar + content, mobile mode, container queries |
| `PageContainer` | 🆕 — max-width, padding responsivo, background |
| `Section` | 🆕 — heading + description + actions, divider |
| `Grid` / `Flex` | 🆕 — layout primitives com props responsivas |
| `Container` | 🆕 — widths: sm, md, lg, xl, full |
| `MobileSheet` | ✅ Existe em CSS — criar componente React |
| `Sidebar` | 🆕 — collapsible, groups, badges, mobile drawer |
| `TopBar` | 🆕 — breadcrumbs, actions, user menu, command trigger |

### 4.4 `app/components/feedback/` — Feedback Visual

| Componente | Descrição |
|------------|-----------|
| `Toast` | ✅ Existe — migrar para `useToast` + `ToastProvider` |
| `ToastProvider` | 🆕 — portal, queue, auto-dismiss, action buttons |
| `Tooltip` | 🆕 — hover/focus, delay, arrow, rich content |
| `Skeleton` | 🆕 — variants: text, circular, rectangular, card |
| `Progress` | 🆕 — linear, circular, indeterminate, steps |
| `Spinner` | 🆕 — sizes, colors, label for SR |
| `Alert` / `Callout` | 🆕 — variants: info, success, warning, error, dismissible |

### 4.5 `app/components/navigation/` — Navegação

| Componente | Descrição |
|------------|-----------|
| `Tabs` | ✅ `TabNavigation` — renomear, adicionar `TabsList`, `TabsTrigger`, `TabsContent` |
| `NavigationMenu` | 🆕 — mega menu, indicators, keyboard nav |
| `Breadcrumb` | 🆕 — auto-generate from router, separators |
| `Pagination` | 🆕 — como acima |
| `CommandPalette` | 🆕 — Cmd+K, sections, groups, shortcuts |
| `Stepper` | 🆕 — horizontal/vertical, clickable, completed states |

### 4.6 `app/components/data-display/` — Exibição de Dados

| Componente | Descrição |
|------------|-----------|
| `StatCard` | ✅ Existe |
| `ChartCard` | ✅ Existe |
| `DataList` / `List` | 🆕 — sections, dividers, actions, loading |
| `Table` | 🆕 — head, body, row, cell, sorting, hover, striped |
| `Avatar` / `AvatarGroup` | 🆕 — como em ui/ |
| `Badge` / `Tag` | 🆕 — variant, size, removable, icon |
| `Timeline` | 🆕 — vertical, alternating, icons, dates |
| `Calendar` / `DatePicker` | 🆕 — range, multiple, disabled dates |

### 4.7 `app/components/forms/` — Formulários

| Componente | Descrição |
|------------|-----------|
| `FormField` | 🆕 — label, error, hint, required asterisk, description |
| `Input` | 🆕 — como em ui/ |
| `Textarea` | 🆕 — como em ui/ |
| `Select` | 🆕 — como em ui/ |
| `Checkbox` | 🆕 — como em ui/ |
| `RadioGroup` | 🆕 — como em ui/ |
| `Switch` | 🆕 — como em ui/ |
| `Slider` / `RangeSlider` | 🆕 — steps, marks, tooltips |
| `DatePicker` | 🆕 — single, range, presets |
| `FileUpload` / `DropZone` | 🆕 — drag-drop, preview, progress, multiple |
| `ColorPicker` | 🆕 — swatches, custom, opacity |
| `Editor` / `RichText` | 🆕 — toolbar, markdown, mentions |

---

## 5. Sistema de Estilos (CSS)

### 5.1 Nova Estrutura `app/styles/`

```
app/styles/
├── tokens.css           # Design tokens (cores, spacing, typography, shadows, radius, z-index)
├── components.css       # Classes de componentes (.btn, .card, .input, .badge, etc.)
├── utilities.css        # @layer utilities (custom utilities não cobertas pelo Tailwind)
├── animations.css       # @keyframes, transitions, motion utilities
├── themes.css           # [data-theme="..."] overrides
├── globals.css          # Importa: tokens → components → utilities → animations → themes
└── index.css            # Entry point (importa globals.css)
```

### 5.2 `tokens.css` — Design Tokens (Extraídos de `globals.css`)

```css
/* app/styles/tokens.css */
@theme {
  /* Colors — Semantic */
  --color-bg: var(--bg);
  --color-bg-elevated: var(--bg-elevated);
  --color-side: var(--side);
  --color-panel: var(--panel);
  --color-panel-hover: var(--panel-hover);
  --color-panel-subtle: var(--panel-subtle);
  --color-line: var(--line);
  --color-line-strong: var(--line-strong);
  --color-text: var(--text);
  --color-text-secondary: var(--text-secondary);
  --color-muted: var(--muted);
  --color-accent: var(--accent);
  --color-accent-strong: var(--accent-strong);
  --color-accent-light: var(--accent-light);
  --color-accent-dim: var(--accent-dim);
  --color-accent-glow: var(--accent-glow);
  --color-secondary-accent: var(--secondary-accent);
  --color-emerald: var(--emerald);
  --color-amber: var(--amber);
  --color-kick: var(--kick);
  --color-tiktok: var(--tiktok);
  --color-instagram: var(--instagram);

  /* Spacing Scale */
  --space-0: 0;
  --space-1: 0.25rem;   /* 4px */
  --space-2: 0.5rem;    /* 8px */
  --space-3: 0.75rem;   /* 12px */
  --space-4: 1rem;      /* 16px */
  --space-5: 1.25rem;   /* 20px */
  --space-6: 1.5rem;    /* 24px */
  --space-8: 2rem;      /* 32px */
  --space-10: 2.5rem;   /* 40px */
  --space-12: 3rem;     /* 48px */
  --space-16: 4rem;     /* 64px */

  /* Typography */
  --font-sans: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
  --text-xs: 0.75rem;    /* 12px */
  --text-sm: 0.875rem;   /* 14px */
  --text-base: 1rem;     /* 16px */
  --text-lg: 1.125rem;   /* 18px */
  --text-xl: 1.25rem;    /* 20px */
  --text-2xl: 1.5rem;    /* 24px */
  --text-3xl: 1.875rem;  /* 30px */
  --text-4xl: 2.25rem;   /* 36px */
  --leading-tight: 1.25;
  --leading-normal: 1.5;
  --leading-relaxed: 1.75;

  /* Border Radius */
  --radius-none: 0;
  --radius-sm: 0.25rem;   /* 4px */
  --radius-md: 0.375rem;  /* 6px */
  --radius-lg: 0.5rem;    /* 8px */
  --radius-xl: 0.75rem;   /* 12px */
  --radius-2xl: 1rem;     /* 16px */
  --radius-full: 9999px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
  --shadow-md: 0 4px 6px rgba(0,0,0,0.07);
  --shadow-lg: 0 10px 15px rgba(0,0,0,0.1);
  --shadow-xl: 0 20px 25px rgba(0,0,0,0.15);
  --shadow-glow: 0 0 20px var(--color-accent-glow);

  /* Z-Index Scale */
  --z-dropdown: 100;
  --z-sticky: 200;
  --z-fixed: 300;
  --z-modal-backdrop: 400;
  --z-modal: 500;
  --z-popover: 600;
  --z-tooltip: 700;
  --z-toast: 800;

  /* Transitions */
  --transition-fast: 150ms ease;
  --transition-base: 200ms ease;
  --transition-slow: 300ms ease;
}
```

### 5.3 `components.css` — Classes de Componentes

```css
/* app/styles/components.css */
@layer components {
  /* Button */
  .btn {
    @apply inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200
           focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50;
  }
  .btn-primary { @apply btn bg-accent text-white hover:bg-accent-strong shadow-lg shadow-accent/30; }
  .btn-secondary { @apply btn bg-panel text-text-secondary border border-line hover:bg-panel-hover hover:border-line-strong; }
  .btn-outline { @apply btn border border-line bg-transparent hover:bg-accent/10 hover:text-accent-light; }
  .btn-ghost { @apply btn bg-transparent hover:bg-accent/10 hover:text-accent-light; }
  .btn-destructive { @apply btn bg-red-600/20 text-red-400 border border-red-500/30 hover:bg-red-600/30; }
  .btn-sm { @apply px-3 py-1.5 text-sm; }
  .btn-md { @apply px-4 py-2 text-sm; }
  .btn-lg { @apply px-6 py-3 text-base; }
  .btn-icon { @apply p-2; }

  /* Input */
  .input {
    @apply w-full rounded-lg border border-line bg-bg-elevated px-3 py-2 text-text placeholder:text-muted
           transition-colors focus:border-accent-light focus:outline-none focus:ring-2 focus:ring-accent/20
           disabled:cursor-not-allowed disabled:opacity-50;
  }
  .input-error { @apply border-red-500 focus:border-red-500 focus:ring-red-500/20; }
  .label { @apply block text-sm font-medium text-text-secondary mb-1.5; }
  .input-hint { @apply text-xs text-muted mt-1; }
  .input-error-text { @apply text-xs text-red-400 mt-1; }

  /* Card */
  .card {
    @apply rounded-xl border border-line bg-panel shadow-sm transition-shadow hover:shadow-md;
  }
  .card-header { @apply px-6 py-4 border-b border-line; }
  .card-title { @apply text-lg font-semibold text-text; }
  .card-subtitle { @apply text-sm text-muted mt-0.5; }
  .card-content { @apply p-6; }
  .card-footer { @apply px-6 py-4 border-t border-line bg-panel-subtle/50 rounded-b-xl; }

  /* Badge */
  .badge {
    @apply inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium;
  }
  .badge-default { @apply badge bg-muted text-muted-foreground; }
  .badge-success { @apply badge bg-emerald/10 text-emerald border border-emerald/20; }
  .badge-warning { @apply badge bg-amber/10 text-amber border border-amber/20; }
  .badge-error { @apply badge bg-red-500/10 text-red-400 border border-red-500/20; }
  .badge-processing { @apply badge bg-accent/10 text-accent-light border border-accent/20 animate-pulse; }

  /* Skeleton */
  .skeleton {
    @apply animate-pulse bg-gradient-to-r from-panel via-panel-hover to-panel bg-[length:200%_100%];
    animation: skeleton-shimmer 1.5s ease-in-out infinite;
  }

  /* Toast */
  .toast {
    @apply fixed bottom-6 right-6 z-[800] max-w-sm rounded-xl border border-line bg-panel p-4 shadow-xl
           animate-toast-enter pointer-events-auto;
  }
  .toast-success { @apply toast border-l-4 border-l-emerald; }
  .toast-error { @apply toast border-l-4 border-l-red-500; }
  .toast-warning { @apply toast border-l-4 border-l-amber; }

  /* Tooltip */
  .tooltip {
    @apply fixed z-[700] px-3 py-1.5 text-xs font-medium text-white bg-gray-900 rounded-lg shadow-lg
           animate-tooltip-enter pointer-events-none;
  }

  /* Modal/Dialog */
  .modal-backdrop {
    @apply fixed inset-0 z-[400] bg-black/50 backdrop-blur-sm animate-fade-in;
  }
  .modal {
    @apply fixed z-[500] w-full max-w-lg rounded-xl border border-line bg-panel shadow-xl animate-modal-enter;
  }

  /* Dropdown/Popover */
  .dropdown {
    @apply absolute z-[600] min-w-[160px] rounded-lg border border-line bg-panel shadow-xl animate-dropdown-enter;
  }
  .dropdown-item {
    @apply flex w-full items-center gap-2 px-3 py-2 text-sm text-text-secondary
           hover:bg-accent/10 hover:text-accent-light focus:outline-none focus:bg-accent/10;
  }

  /* Tabs */
  .tabs-list { @apply inline-flex items-center gap-1 rounded-lg bg-panel-subtle p-1; }
  .tabs-trigger {
    @apply flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-muted
           transition-colors hover:text-text focus:outline-none focus:ring-2 focus:ring-accent
           data-[state=active]:bg-panel data-[state=active]:text-text data-[state=active]:shadow-sm;
  }

  /* Progress */
  .progress { @apply relative h-2 w-full overflow-hidden rounded-full bg-line; }
  .progress-indicator { @apply h-full bg-gradient-to-r from-accent to-accent-light transition-all duration-300; }

  /* Avatar */
  .avatar { @apply relative inline-flex shrink-0 overflow-hidden rounded-full bg-muted; }
  .avatar-image { @apply aspect-square h-full w-full object-cover; }
  .avatar-fallback { @apply flex h-full w-full items-center justify-center rounded-full bg-accent/10 text-accent-light font-medium; }

  /* Separator */
  .separator { @apply shrink-0 bg-line; }
  .separator-horizontal { @apply h-[1px] w-full; }
  .separator-vertical { @apply w-[1px] h-full; }
}
```

### 5.4 `animations.css` — Animações

```css
/* app/styles/animations.css */
@layer utilities {
  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes fade-out {
    from { opacity: 1; }
    to { opacity: 0; }
  }
  @keyframes slide-up {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes slide-down {
    from { opacity: 0; transform: translateY(-10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes slide-in-right {
    from { opacity: 0; transform: translateX(20px); }
    to { opacity: 1; transform: translateX(0); }
  }
  @keyframes scale-in {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }
  @keyframes skeleton-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
  @keyframes toast-enter {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes tooltip-enter {
    from { opacity: 0; transform: scale(0.9); }
    to { opacity: 1; transform: scale(1); }
  }
  @keyframes modal-enter {
    from { opacity: 0; transform: scale(0.95) translateY(10px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  @keyframes dropdown-enter {
    from { opacity: 0; transform: translateY(-8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }

  .animate-fade-in { animation: fade-in 200ms ease-out; }
  .animate-fade-out { animation: fade-out 150ms ease-in; }
  .animate-slide-up { animation: slide-up 200ms ease-out; }
  .animate-slide-down { animation: slide-down 200ms ease-out; }
  .animate-slide-in-right { animation: slide-in-right 200ms ease-out; }
  .animate-scale-in { animation: scale-in 200ms ease-out; }
  .animate-toast-enter { animation: toast-enter 300ms ease-out; }
  .animate-tooltip-enter { animation: tooltip-enter 150ms ease-out; }
  .animate-modal-enter { animation: modal-enter 200ms ease-out; }
  .animate-dropdown-enter { animation: dropdown-enter 150ms ease-out; }
  .animate-spin { animation: spin 1s linear infinite; }
  .animate-pulse { animation: pulse 2s ease-in-out infinite; }
}
```

### 5.5 `themes.css` — Variantes de Tema

```css
/* app/styles/themes.css */
:root,
[data-theme="indigo"] {
  /* Já definido em globals.css — manter como fonte da verdade */
}

[data-theme="midnight"] {
  /* Sobrescritas já em globals.css */
}

[data-theme="ember"] {
  /* Sobrescritas já em globals.css */
}

[data-theme="emerald"] {
  /* Sobrescritas já em globals.css */
}

/* High contrast mode */
@media (prefers-contrast: high) {
  :root {
    --color-line: var(--color-text);
    --color-line-strong: var(--color-text);
  }
  .btn-primary { @apply border-2 border-text; }
  .input { @apply border-2; }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

## 6. Hooks de UI (`app/hooks/ui/`)

| Hook | Responsabilidade |
|------|------------------|
| `useToast()` | Adicionar/remover toasts globais via provider |
| `useModal()` | Abrir/fechar modais, stack de modais |
| `useDrawer()` / `useSheet()` | Mobile sheets com snap points |
| `useTooltip()` | Posicionamento, delay, auto-flip |
| `useMediaQuery(query)` | Reactive media query boolean |
| `useBreakpoint()` | Retorna breakpoint atual (xs, sm, md, lg, xl) |
| `useClickOutside(ref, handler)` | Detectar clique fora |
| `useFocusTrap(ref)` | Trap focus em modais/drawers |
| `useKeyboardShortcut(keys, handler)` | Atalhos globais (Cmd+K, etc.) |
| `useIntersectionObserver(ref, options)` | Lazy load, infinite scroll |
| `useResizeObserver(ref)` | Dimensões de elemento |
| `useLocalStorage(key, initial)` | Persistência reativa |
| `useSessionStorage(key, initial)` | Persistência de sessão |

---

## 7. Providers (`app/providers/`)

### 7.1 `ThemeProvider.tsx`
```tsx
// Contexto de tema com persistência localStorage
// Expose: theme, setTheme, themes[], resolvedTheme
```

### 7.2 `ToastProvider.tsx`
```tsx
// Portal para toasts, queue management, auto-dismiss
// Expose: toast(), dismiss(), dismissAll()
```

### 7.3 `ModalProvider.tsx`
```tsx
// Stack de modais, focus management, escape handling
// Expose: openModal(), closeModal(), closeAll()
```

---

## 8. Utilitários (`app/lib/utils.ts`)

```ts
// app/lib/utils.ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Formatters
export function formatNumber(n: number, locale = 'pt-BR'): string { ... }
export function formatDate(d: Date | string, options?: Intl.DateTimeFormatOptions): string { ... }
export function formatRelativeTime(d: Date | string): string { ... }
export function formatBytes(bytes: number): string { ... }
export function formatDuration(ms: number): string { ... }

// Validation
export function isValidEmail(email: string): boolean { ... }
export function isValidUrl(url: string): boolean { ... }

// ID generation
export function generateId(prefix = ''): string { ... }
```

---

## 9. Etapas de Implementação

### Fase 1 — Fundação (Semana 1)
| # | Tarefa | Critério de Pronto |
|---|--------|-------------------|
| 1.1 | Criar `app/lib/utils.ts` com `cn`, formatters, validators | Imports funcionam, tipos exportados |
| 1.2 | Criar `app/styles/tokens.css` extraindo tokens de `globals.css` | Tokens disponíveis via `var(--token)` |
| 1.3 | Criar `app/styles/components.css` com classes base (btn, input, card, badge, etc.) | Classes usáveis via `@apply` |
| 1.4 | Criar `app/styles/animations.css` com keyframes e utilities | Animações funcionam |
| 1.5 | Criar `app/styles/themes.css` consolidando temas | `[data-theme="..."]` funciona |
| 1.6 | Atualizar `globals.css` → importar novos arquivos na ordem | Build passa, sem regressão visual |
| 1.7 | Criar `app/providers/ThemeProvider.tsx` + integrar no `main.tsx` | Troca de tema persiste no localStorage |
| 1.8 | Criar `app/hooks/ui/index.ts` + `useMediaQuery`, `useBreakpoint` | Hooks reativos, SSR-safe |

### Fase 2 — Primitivas UI (Semana 2)
| # | Tarefa | Critério de Pronto |
|---|--------|-------------------|
| 2.1 | Refatorar `Button.tsx` → usar `cn`, variantes via `class-variance-authority` (CVA) ou objeto | Variantes tipadas, `asChild` funciona |
| 2.2 | Criar `Input.tsx`, `Textarea.tsx`, `Label.tsx` | Acessíveis, `forwardRef`, estados de erro |
| 2.3 | Criar `Select.tsx` (com `cmdk` ou nativo), `Checkbox.tsx`, `RadioGroup.tsx`, `Switch.tsx` | Keyboard nav, controlled/uncontrolled |
| 2.4 | Criar `Badge.tsx`, `Avatar.tsx`, `Separator.tsx`, `Icon.tsx`, `Spinner.tsx`, `Kbd.tsx` | Props tipadas, variantes consistentes |
| 2.4 | Criar `app/components/ui/index.ts` barrel export | `import { Button, Input } from '@/components/ui'` |

### Fase 3 — Compostos & Feedback (Semana 3)
| # | Tarefa | Critério de Pronto |
|---|--------|-------------------|
| 3.1 | Refatorar `Card.tsx` → `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter` | Composição flexível |
| 3.2 | Criar `Modal.tsx`, `Dialog.tsx`, `Drawer.tsx`, `Sheet.tsx` | Portal, focus trap, escape, backdrop |
| 3.3 | Criar `ToastProvider.tsx` + `useToast()` hook | Queue, auto-dismiss, action buttons |
| 3.4 | Criar `Tooltip.tsx`, `Popover.tsx`, `DropdownMenu.tsx` | Floating UI, auto-flip, keyboard |
| 3.5 | Criar `Skeleton.tsx` (text, circular, card variants) | Shimmer animation, acessível |
| 3.6 | Criar `Progress.tsx` (linear, circular, steps) | Controlled, indeterminate |
| 3.7 | Criar `Alert.tsx` / `Callout.tsx` | Variants, dismissible, icon |

### Fase 4 — Navegação & Data Display (Semana 4)
| # | Tarefa | Critério de Pronto |
|---|--------|-------------------|
| 4.1 | Refatorar `TabNavigation.tsx` → `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Compound components pattern |
| 4.2 | Criar `Breadcrumb.tsx`, `Pagination.tsx`, `CommandPalette.tsx` | Keyboard nav, fuzzy search |
| 4.3 | Criar `DataTable.tsx` (sorting, filtering, pagination, virtualized) | TanStack Table ou nativo |
| 4.4 | Criar `Table.tsx` (simples), `List.tsx`, `Timeline.tsx` | Acessíveis, responsivos |
| 4.5 | Criar `Calendar.tsx` / `DatePicker.tsx` | Range, presets, keyboard |
| 4.6 | Criar `app/components/composite/index.ts`, `navigation/index.ts`, `data-display/index.ts` | Barrel exports |

### Fase 5 — Layout & Forms (Semana 5)
| # | Tarefa | Critério de Pronto |
|---|--------|-------------------|
| 5.1 | Criar `DashboardShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `PageContainer.tsx`, `Section.tsx` | Container queries, mobile mode |
| 5.2 | Criar `Grid.tsx`, `Flex.tsx`, `Container.tsx` | Props responsivas (`xs`, `sm`, `md`, `lg`, `xl`) |
| 5.3 | Criar `FormField.tsx` + integrar com `react-hook-form` / `zod` | Label, error, hint, required |
| 5.4 | Criar `FileUpload.tsx` / `DropZone.tsx`, `ColorPicker.tsx`, `Slider.tsx` | Drag-drop, preview, progress |
| 5.5 | Criar `app/components/layout/index.ts`, `forms/index.ts` | Barrel exports |

### Fase 6 — Integração & Documentação (Semana 6)
| # | Tarefa | Critério de Pronto |
|---|--------|-------------------|
| 6.1 | Atualizar `app/components/index.ts` → reexportar tudo por categoria | Import único: `import { Button, Card, Modal } from '@/components'` |
| 6.2 | Atualizar `app/components/README.md` com todos os componentes | Tabela completa, exemplos, props |
| 6.3 | Criar Storybook (opcional) ou página de demo `/demo-ui` | Visual regression, playground |
| 6.4 | Migrar páginas existentes (`dashboard.tsx`, `generator.tsx`, etc.) para novos componentes | Zero regressão visual |
| 6.5 | Adicionar testes unitários (Vitest + Testing Library) para componentes críticos | Coverage > 80% em ui/ |
| 6.6 | Auditoria acessibilidade (axe-core) | Zero violations AA |

---

## 10. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Regressão visual na migração | Alta | Alto | Snapshot tests + visual regression (Chromatic/Playwright) |
| Bundle size increase | Média | Médio | Tree-shaking, code-splitting, lazy load composite components |
| Tailwind v4 migration issues | Baixa | Alto | Testar em branch isolada, comparar build output |
| Acessibilidade quebrada | Média | Alto | axe-core no CI, testes manuais com screen reader |
| Inconsistência de tokens | Média | Médio | Source of truth em `tokens.css`, lint para hardcoded values |
| Dependência `clsx` + `tailwind-merge` | Baixa | Baixo | Já padrão na indústria, bem mantidas |

---

## 11. Critérios de Aceite Globais

1. **Build passa**: `npm run build` sem erros TypeScript ou Vite
2. **TypeScript strict**: `npm run check` passa (noEmit)
3. **Zero regressão visual**: Comparação pixel-a-pixel das páginas principais
4. **Acessibilidade**: `axe-core` zero violations WCAG 2.1 AA
5. **Bundle size**: `< 150kb` gzipped para JS (excluindo vendor)
6. **DX**: Import único `@/components` funciona, autocomplete VS Code completo
7. **Documentação**: `README.md` atualizado com todos os componentes
8. **Themes**: 4 temas funcionando, persistência localStorage
9. **Responsivo**: Breakpoints xs/sm/md/lg/xl testados
10. **Reduced motion**: `@media (prefers-reduced-motion)` desabilita animações

---

## 12. Dependências Novas (package.json)

```json
{
  "dependencies": {
    "clsx": "^2.1.0",
    "tailwind-merge": "^2.2.0",
    "class-variance-authority": "^0.7.0",
    "lucide-react": "^0.300.0",
    "@radix-ui/react-slot": "^1.0.2",
    "@radix-ui/react-dialog": "^1.0.5",
    "@radix-ui/react-dropdown-menu": "^2.0.6",
    "@radix-ui/react-tooltip": "^1.0.7",
    "@radix-ui/react-popover": "^1.0.7",
    "@radix-ui/react-tabs": "^1.0.4",
    "@radix-ui/react-select": "^2.0.0",
    "@radix-ui/react-checkbox": "^1.0.4",
    "@radix-ui/react-radio-group": "^1.1.3",
    "@radix-ui/react-switch": "^1.0.3",
    "@radix-ui/react-avatar": "^1.0.4",
    "@radix-ui/react-separator": "^1.0.3",
    "@radix-ui/react-progress": "^1.0.3",
    "@radix-ui/react-toast": "^1.1.5",
    "@radix-ui/react-alert-dialog": "^1.0.5",
    "@radix-ui/react-navigation-menu": "^1.1.4",
    "@radix-ui/react-breadcrumb": "^1.0.4",
    "@radix-ui/react-pagination": "^1.0.4",
    "cmdk": "^0.2.0",
    "react-hook-form": "^7.50.0",
    "@hookform/resolvers": "^3.3.0",
    "zod": "^3.22.0"
  }
}
```

**Nota**: Usar Radix UI para componentes complexos (Dialog, Dropdown, Tooltip, Select, etc.) — acessibilidade nativa, unstyled, composable. Manter `Button`, `Input`, `Badge`, `Card`, etc. como wrappers próprios sobre tokens CSS.

---

## 13. Próximos Passos Imediatos

1. **Aprovar este plano** → confirmar escopo e priorização
2. **Criar branch** `feat/ui-architecture` 
3. **Iniciar Fase 1.1** — `app/lib/utils.ts`
4. **Revisão semanal** — validar critérios de aceite a cada fase

---

*Documento vivo — atualizar conforme decisões de implementação.*