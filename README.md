# Jamal — controle de canais e estúdio de cortes

Painel privado para organizar conteúdo de lives, acompanhar métricas e preparar cortes para revisão. O projeto foi estruturado para o canal Jamal e pode ser aberto no computador ou no celular.

## O que o projeto reúne

| Área | O que faz |
| --- | --- |
| Painel de canais | Centraliza registros e métricas retornadas pelas redes conectadas |
| Metricool | Consulta Instagram e TikTok com autorização de leitura |
| Catálogo | Organiza ideias, publicações, agenda e resultados informados pela fonte |
| Estúdio de cortes | Recebe MP4s, permite assistir, baixar, catalogar e excluir |
| Acesso | Login privado do proprietário e dados guardados em Cloudflare D1 |

O painel não publica nas redes. Campos que a fonte não fornece ficam indisponíveis; o sistema não os estima.

## Demonstração e estado atual

O painel publicado é privado e exige o login do proprietário. O repositório contém o código-fonte, não uma demonstração pública.

A interface do gerador e o armazenamento privado dos vídeos estão implementados no código. A geração dos cortes ainda depende de hospedar o executor FFmpeg/OCR fora do Worker. O painel não inicia esse processamento até o executor ser configurado. Os MP4s enviados usam D1 com limite de 300 MB para vídeos, sem ativar R2.

O repositório inclui publicação automática por GitHub Actions e token da Cloudflare. O fluxo só executa após configurar o segredo e a variável de ativação; sua presença no GitHub não confirma uma implantação. Veja [PUBLICACAO_AUTOMATICA.md](docs/PUBLICACAO_AUTOMATICA.md).

## Tecnologias

- **Interface:** React, TypeScript, Vite, Tailwind CSS e Lucide.
- **Aplicação:** Cloudflare Workers.
- **Dados:** Cloudflare D1.
- **Métricas:** Metricool MCP em modo de leitura.
- **Cortes:** Python, FFmpeg e OpenCV no executor separado.

## Estrutura do repositório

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
  README.md            Guia técnico e operacional
archive/legacy/        Pacote ZIP antigo preservado como histórico
```

Arquivos de build, como `dist/`, `dist-worker/` e `integridade.json`, são gerados pela compilação e ficam fora do Git.

## Atualizar e publicar

Para atualizar pela nuvem, siga o [guia de ativação do GitHub Actions](docs/PUBLICACAO_AUTOMATICA.md). Depois de ativado, cada push para `main` que altere `cloudflare/` compila e publica no Worker existente. Confira o resultado em **Actions**. O fluxo preserva os segredos existentes e aplica as migrações pendentes do D1.


No Windows, use a mesma pasta da instalação publicada para preservar a identificação da conta e do banco. Execute `cloudflare/PUBLICAR_NO_WINDOWS.cmd`. O instalador aplica as migrações pendentes, compila os arquivos e envia a versão à sua conta Cloudflare.

Para conferir o código antes da publicação, na pasta `cloudflare/`:

```bash
npm ci --include=dev --ignore-scripts
npm run check
npm run build
npm test
```

Consulte o [guia de publicação](cloudflare/LEIA_PRIMEIRO.md), o [README técnico](cloudflare/README.md) e a [validação registrada](cloudflare/VALIDACAO.md).

## Privacidade e limites

O repositório não deve guardar senhas de painel, tokens de sessão, tokens do Metricool ou arquivos locais de configuração. O fluxo de publicação armazena credenciais como segredos na Cloudflare; tokens do Metricool são cifrados na base.

A coleta de métricas pode chegar com atraso e depende dos dados que Metricool e as redes disponibilizam. A agenda de consulta não garante contagens instantâneas. O executor de cortes não garante detectar todas as jogadas e requer revisão antes de qualquer publicação.

## Arquivo histórico

O ZIP em [archive/legacy](archive/legacy/) é uma cópia antiga. Para trabalhar na versão atual, use o código em `cloudflare/`.
