# Jamal — Estúdio privado e controle dos canais

Painel para acompanhar publicações, organizar cortes das lives e consultar resultados do Instagram e TikTok. Esta versão pode ser publicada na sua própria conta Cloudflare, com login independente do ChatGPT.

## Começar

No Windows, extraia o pacote e abra **PUBLICAR_NO_WINDOWS.cmd**. O assistente abre a autorização oficial da Cloudflare no navegador do seu PC, cria a base, aplica as migrações, envia o aplicativo e configura seu acesso privado.

Você escolhe o e-mail e a senha do painel durante a publicação. Não existe senha padrão ou cadastro público. Ao terminar, a Cloudflare mostra o endereço real `workers.dev`. Abra esse mesmo link no celular e PC.

Depois de entrar, clique em **Conectar Metricool**, autorize a leitura e use **Buscar métricas agora** para conferir a primeira coleta. Essa autorização pertence ao novo site; a conexão existente dentro do ChatGPT não é copiada para a sua hospedagem.

**Guia completo:** [LEIA_PRIMEIRO.md](LEIA_PRIMEIRO.md).

## O que cada parte faz

| Parte | Comportamento |
| --- | --- |
| Painel | Biblioteca, agenda, indicadores, filtros, testes e edição de registros |
| Acesso | Conta única do proprietário, sessões privadas e bloqueio de tentativas excessivas |
| Dados | Persistência em Cloudflare D1; alterações compartilhadas entre PC e celular |
| Metricool | OAuth com PKCE e permissão `mcp:read`; consultas sem publicar ou editar nas redes |
| Coletor | Cron da Cloudflare a cada cinco minutos, também com o painel fechado |
| Atualização manual | Botão para consultar a integração; uma consulta por minuto |
| Visualizações e comunidade | Valores fornecidos pela fonte, com data de consulta e estado da coleta |
| Cortes | Fila, acompanhamento, reprodução e download privados dos MP4 recebidos; cortes podem incluir título visual e legenda sugerida para revisão; armazenamento em blocos na base D1, com teto de 300 MB para os vídeos |
| Executor de vídeo | Código incluído; precisa de hospedagem própria com FFmpeg/OCR para gerar novos cortes |

## O que significa atualização automática

Há três frequências diferentes:

1. **Dados entre aparelhos:** a conexão do painel confere mudanças na base a cada dois segundos, com alternativa de consulta caso a conexão seja interrompida.
2. **Coleta externa:** o cron consulta a Metricool a cada cinco minutos. Não exige o seu PC ligado nem uma conversa aberta no ChatGPT.
3. **Disponibilidade na rede:** TikTok, Instagram e Metricool podem atualizar contagens com atraso ou não entregar determinadas métricas. O coletor não transforma esses dados em contagens instantâneas.

O painel informa ausência e falha sem substituir números desconhecidos por zero. Não estima visualizações. Também não classifica automaticamente todo resultado como orgânico, pois o canal já utilizou promoção paga.

O pacote inclui uma coleta inicial datada: dois Reels do Instagram foram retornados; a consulta ao TikTok retornou a lista vazia. Essa coleta inicial serve para a migração e deve ser substituída pelas consultas após autorizar o novo site. Não significa que os vídeos continuam com os mesmos valores hoje.

A consulta usa o histórico recente de 30 dias, respeitando o limite do plano Free da Metricool. Seguidores por nome e eventos individuais de inscrição ainda não estão conectados.

## Autorização e segurança

- O login do painel usa senha derivada por PBKDF2-SHA256, salt aleatório, sessão validada no servidor e cookie `HttpOnly`, `Secure` e `SameSite=Lax`.
- Solicitações que alteram dados exigem origem correspondente à do próprio painel. A rotina de coleta usa autenticação separada.
- O fluxo OAuth usa PKCE, estado de uso único, expiração e vínculo com a sessão que iniciou a autorização.
- Tokens da Metricool são cifrados com AES-GCM antes de serem armazenados em D1. A chave fica nos segredos da Cloudflare.
- A senha, as chaves e os tokens não ficam no GitHub, no ZIP, nos arquivos públicos ou nos logs do assistente de publicação.
- Informar cabeçalhos de identidade do ChatGPT não autentica ninguém nesta versão independente.
- Redefinir o acesso invalida as sessões antigas; desconectar a coleta remove os tokens locais usados nas consultas.

As permissões da conta Cloudflare continuam sob seu controle. A publicação usa Workers e D1 e não ativa um servidor pago ou R2 automaticamente.

## Publicar novamente

Guarde a pasta usada na primeira publicação, especialmente `wrangler.json` e o registro local `.deploy/instalado.json`. Eles identificam sua base e seu aplicativo. Execute novamente **PUBLICAR_NO_WINDOWS.cmd** para atualizar a mesma instalação.

Se você alterar o código, execute:

```bash
npm ci --include=dev --ignore-scripts
npm run check
npm run build
npm test
```

A compilação atualiza também o manifesto de integridade dos arquivos publicados. Depois, execute `npm run publicar`.

Para redefinir o login:

```bash
node publicar.mjs --reset-login
```

A redefinição altera o acesso do painel e invalida as sessões anteriores. Não apaga o catálogo.

Para transferir as edições do site anterior, faça **Backup JSON** nele e **Importar JSON** nesta versão. Confira a data antes de importar um arquivo antigo sobre alterações novas.

## Cortes das lives

O código do executor está em [executor-cortes](executor-cortes/README.md). Ele trabalha com a fila privada, baixa a gravação autorizada da Kick, analisa os quadros e devolve os MP4 para revisão.

O detector incluído usa o HUD do Fortnite. Os candidatos mantêm o formato original e precisam ser revisados; não existe garantia de encontrar todas as eliminações ou escolher automaticamente todas as melhores jogadas. Outros jogos precisam de um detector adequado.

A publicação do painel não hospeda o processo pesado dentro do Workers. O envio de vídeos usa D1, sem ativar R2, com limite rígido de 300 MB para MP4s e exclusão manual dos clipes antigos. Isso resolve o armazenamento, mas não hospeda o executor: a análise permanece desativada até a implantação do processo FFmpeg/OCR.

## Estrutura

```text
app/                  Interface e operações do painel
lib/                  Modelos, validação, persistência e processamento dos registros
worker/auth.ts        Login e sessões independentes
worker/metricool.ts   OAuth, protocolo MCP e coleta periódica
worker/index.ts       Rotas privadas e entrada do cron
migrations/           Estrutura da base e coleta inicial datada
executor-cortes/      Executor de vídeo separado
publicar.mjs          Assistente de implantação na sua conta
PUBLICAR_NO_WINDOWS.cmd
wrangler.json         Configuração da Cloudflare, sem credenciais
tests/               Verificações locais do fluxo privado
```

## Verificações e estado da implantação

Veja [VALIDACAO.md](VALIDACAO.md) para os testes realizados e seus limites. O fluxo de autenticação, persistência e coleta foi exercitado em um runtime local compatível com Workers, com um provedor OAuth/MCP controlado para testar os casos. Isso não equivale a autorizar o novo cliente na sua conta real.

**Ainda precisam ser confirmados na sua conta:** publicação, autorização OAuth da Metricool, primeira coleta real do novo site e disponibilidade dos dados do TikTok. A hospedagem do executor dos cortes também permanece pendente. Não há publicação automática nas redes.

## Referências oficiais

- [Metricool MCP: conexão e OAuth](https://help.metricool.com/how-to-connect-metricools-mcp-eqp9h)
- [Limites do MCP e planos da Metricool](https://help.metricool.com/mcp-limits-and-plan-requirements-h72jg)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)

## Correção do instalador 1.0.1

O lockfile foi regenerado a partir de uma instalação independente, sem links para o ambiente de desenvolvimento. A ferramenta de publicação é localizada pelo manifesto do pacote, sem caminho fixo. O instalador inclui explicitamente as dependências de desenvolvimento necessárias à publicação e não executa scripts de instalação. Há verificações contra referências locais no lockfile e testes para caminhos com espaços e acentos.

## Autorização no Chrome — versão 1.0.2

No Windows, o assistente procura o Google Chrome instalado e abre nele a autorização por código da Cloudflare. Copie o código curto do terminal, confirme na página e mantenha o terminal aberto. O fluxo não usa localhost. Cada nova tentativa gera outro código; não reutilize o link antigo. O navegador padrão do Windows não é alterado.

Se a Cloudflare continuar informando ausência de CSRF, entre primeiro em sua conta em uma janela normal do Chrome e gere outro código pelo instalador. A autorização real depende da sessão da Cloudflare; essa mensagem não é uma falha de instalação das dependências.

## Retomar após erro Unknown argument: yes — 1.0.3

A opção --yes foi removida do comando de migrações, pois não é aceita pelo Wrangler 4.160.0. Quando o terminal pedir confirmação das migrações, confirme para continuar. O instalador também reconhece o endereço de autorização /oauth2/device/verify.

Para corrigir uma instalação que já criou a base, substitua SOMENTE publicar.mjs e login-chrome.mjs pelos arquivos desta versão e execute novamente PUBLICAR_NO_WINDOWS.cmd na pasta anterior. Preserve wrangler.json e a pasta .deploy para reutilizar a base. Não extraia wrangler.json novo sobre a instalação existente.

## Senha no terminal — versão 1.0.4

Mínimo de 10 caracteres. A leitura oculta usa a edição padrão do terminal e mostra apenas a quantidade de caracteres recebida. Uma confirmação diferente pode ser repetida sem fechar o assistente. Para atualizar a instalação existente, copie apenas publicar.mjs, login-chrome.mjs e senha-terminal.mjs desta versão para a pasta anterior. Preserve wrangler.json e .deploy.


## Métricas da Kick

A integração lê o endpoint oficial `GET /public/v1/channels` com OAuth e escopo mínimo `channel:read`. No Kick Dev, habilite 2FA, crie um app e cadastre como Redirect URL:

`https://jamal-estudio-4904fc.jamalstudio.workers.dev/api/kick/callback`

Cadastre `KICK_CLIENT_ID` e `KICK_CLIENT_SECRET` como secrets no Worker Cloudflare; não os adicione ao GitHub, arquivos do projeto ou chat. Os tokens OAuth do canal ficam criptografados no D1 usando `JAMAL_ENCRYPTION_KEY`. A API oficial atual informa dados do canal, inscritos ativos e espectadores quando há live; este endpoint não fornece seguidores nem lista de VODs. Esses valores permanecem vazios no painel e não são estimados.