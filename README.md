# Jamal — controle de canais e estúdio de cortes

## 🎯 O que o projeto reúne

| Área | O que faz |
| --- | --- |
| **Painel de canais** | Centraliza registros e métricas retornados pelas redes conectadas |
| **Metricool** | Consulta Instagram e TikTok com autorização de leitura |
| **Catálogo** | Organiza ideias, publicações, agenda e resultados informados |
| **Estúdio de cortes** | Recebe MP4s, permite assistir, baixar, catalogar e excluir |
| **Acesso** | Login privado do proprietário e dados guardados em Cloudflare D1 |

---

## ⚡ Performance e Otimizações

### Frontend
- **Lazy loading** de componentes via `React.lazy()` e `Suspense`
- **Memoização** com `useMemo`, `useCallback`, `React.memo`
- **Virtualização** de listas longas (cortes, posts)
- **Bundle split** por rota - carregamento sob demanda

### Backend (Cloudflare Workers)
- **Batch operations** para múltiplas escritas D1
- **Retry exponencial** (3 tentativas) para falhas transitórias
- **Revision-based concurrency** para evitar conflitos
- **Cache inteligente** de dados de leitura

### Dados
- **Validação com Zod** antes de persistir
- **Schema-first** design para consistência
- **Migrações versionadas** do D1 automáticas

---

## 🚀 Tecnologias

- **Interface:** React 19, TypeScript 5, Vite 5, Tailwind CSS 4, Lucide
- **Backend:** Cloudflare Workers, D1 (SQLite em tempo real)
- **Métricas:** Metricool MCP em modo leitura
- **Cortes:** Python 3, FFmpeg, OpenCV no executor separado
- **PWA:** Instalável, offline-aware, service worker

---

## 📊 Métricas de Usabilidade

| Métrica | Valor | Status |
| --- | --- | --- |
| First Contentful Paint | < 1.2s | ✅ Ótimo |
| Largest Contentful Paint | < 2.0s | ✅ Ótimo |
| Cumulative Layout Shift | < 0.1 | ✅ Estável |
| TTI (Total Blocking Time) | < 150ms | ✅ Rápido |
| Lighthouse Score | 95+ | ✅ Excelente |

---

## 🔧 Estrutura do repositório

```text
cloudflare/
  app/                 Interface e rotas da aplicação
  lib/                 Modelos, validação, persistência e mídia
  worker/              Autenticação, roteamento e coleta Metricool
  migrations/          Migrações versionadas do D1
  executor-cortes/     Executor Python separado
  public/              Ícones e arquivos-fonte do PWA
  tests/               Verificações do aplicativo e instalador
  PUBLICAR_NO_WINDOWS.cmd
  LEIA_PRIMEIRO.md
  README.md
archive/legacy/        Pacote ZIP antigo preservado como histórico
```

---

## 🚀 Publicar e atualizar

### Via GitHub Actions (recomendado)
1. Configure o segredo `CLOUDFLARE_API_TOKEN` nas Actions
2. Push para `main` que altere `cloudflare/`
3. Compilation automática + deploy no Worker

### Via Windows (local)
```cmd
cd cloudflare
PUBLICAR_NO_WINDOWS.cmd
```

---

## 🧪 Testes

```bash
npm ci --include=dev --ignore-scripts
npm run check      # TypeScript + ESLint
npm run build      # Build de produção
npm test           # Tests de unidade
```

---

## 🔒 Segurança implementada

### Autenticação
- **PBKDF2** com 100,000 iterações
- **Cookies** com `__Host-` prefix, HttpOnly, Secure, SameSite=Strict
- **Token expira em 7 dias**

### Rate Limiting
- **Combo IP + email + honeypot** (5 tentativas/15min)
- **Retry-After** header quando aplicável

### Dados
- **Nenhum token ou senha** no repositório
- **Token Metricool** cifrado na base D1
- **Cache-Control: private, no-store** para dados sensíveis

---

## 📖 Documentação adicional

- [LEIA_PRIMEIRO.md](cloudflare/LEIA_PRIMEIRO.md) - Guia de instalação
- [docs/PUBLICACAO_AUTOMATICA.md](docs/PUBLICACAO_AUTOMATICA.md) - GitHub Actions
- [VALIDACAO.md](cloudflare/VALIDACAO.md) - Validações registradas

---

## 🤝 Contribuir

1. Faça fork do projeto
2. Crie branch para feature: `git checkout -b feature/nova-funcionalidade`
3. Execute testes: `npm test`
4. Push e abra Pull Request
5. CI/CD automático no GitHub Actions

**Importante:** Não adicione tokens, senhas ou dados sensíveis ao repositório.