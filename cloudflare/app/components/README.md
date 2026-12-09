# Componentes UI - Guia de Uso

## Componentes Criados

### Button (`<Button>`)
Botão reutilizável com variantes e tamanhos.

```tsx
import { Button } from '@/components/ui/Button';

// Variantes
<Button variant="primary">Primário</Button>
<Button variant="secondary">Secundário</Button>
<Button variant="outline">Contorno</Button>
<Button variant="destructive">Destrutivo</Button>
<Button variant="ghost">Fantasma</Button>

// Tamanhos
<Button size="sm">Pequeno</Button>
<Button size="lg">Grande</Button>
<Button size="icon">Ícone</Button>

// Com loading
<Button loading>Carregando...</Button>

// Com onClick
<Button onClick={() => console.log('clicado')}>Clique aqui</Button>
```

### StatusBadge (`<StatusBadge>`)
Badge de status com cores automáticas.

```tsx
<StatusBadge status="success">Sucesso</StatusBadge>
<StatusBadge status="error">Erro</StatusBadge>
<StatusBadge status="warning">Aviso</StatusBadge>
<StatusBadge status="processing">Processando</StatusBadge>
<StatusBadge status="pending">Pendente</StatusBadge>
<StatusBadge status="idle">Inativo</StatusBadge>
```

### Card (`<Card>`)
Card reutilizável com título, subtítulo e conteúdo.

```tsx
<Card 
  title="Título do Card" 
  subtitle="Subtítulo"
  collapsible
>
  <p>Conteúdo do card</p>
</Card>
```

### TabNavigation (`<TabNavigation>`)
Navegação de abas com suporte a ícones.

```tsx
import { TabNavigation } from '@/components/TabNavigation';

<TabNavigation
  tabs={[
    { id: 'tab1', label: 'AbA', icon: HomeIcon },
    { id: 'tab2', label: 'AbB', icon: SettingsIcon },
  ]}
  activeTab={activeTab}
  onTabChange={setActiveTab}
/>
```

### NavigationBar (`<NavigationBar>`)
Barra de navegação horizontal.

```tsx
import { NavigationBar } from '@/components/NavigationBar';

<NavigationBar
  items={[
    { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { href: '/studio', label: 'Estúdio', Icon: Clapperboard },
  ]}
  onNavigate={(href) => router.push(href)}
/>
```

### EmptyState (`<EmptyState>`)
Estado vazio com ícone e ação opcional.

```tsx
<EmptyState
  icon={<Search size={48} />}
  title="Nenhum conteúdo encontrado"
  description="Tente ajustar os filtros ou buscar outro conteúdo."
  action={{
    label: "Limpar filtros",
    onClick: () => setFilters(initialFilters)
  }}
/>
```

### MobileComposeButton (`<MobileComposeButton>`)
Botão flutuante de criação para mobile.

```tsx
<MobileComposeButton 
  label="Criar" 
  onClick={() => setOpenDialog(true)}
/>
```

### useDevice (`<useDevice>`)
Hook para detecção de dispositivo e breakpoint.

```tsx
import { useDevice, useIsMobile } from '@/hooks/useDevice';

const device = useDevice();
// device: { isMobile, isTablet, isDesktop, breakpoint, width, height }

const isMobile = useIsMobile(); // boolean
```

## Variáveis CSS Disponíveis

| Variável | Valor | Uso |
|----------|-------|-----|
| `--bg` | #090d14 | Fundo principal |
| `--bg-elevated` | #101621 | Fundo elevado |
| `--panel` | #121925 | Painel/conteúdo |
| `--accent` | #6366f1 | Cor primária |
| `--accent-light` | #818cf8 | Cor accent clara |
| `--emerald` | #10b981 | Cor de sucesso |
| `--radius` | 16px | Raio de bordas |

## Temas Disponíveis

- `[data-theme="indigo"]` - Tema padrão
- `[data-theme="midnight"]` - Tema mais escuro
- `[data-theme="ember"]` - Tema âmbar
- `[data-theme="emerald"]` - Tema verde

## Melhorias de Acessibilidade

- Aria labels em português
- Navegação por teclado completa
- Skip to content links
- Contraste WCAG AA
- Focus visible states

## Responsividade

Breakpoints configurados:
- `xs` (640px): Mobile
- `sm` (768px): Tablet vertical
- `md` (1024px): Tablet/Desktop pequeno
- `lg` (1280px): Desktop
- `xl` (1536px): Desktop grande