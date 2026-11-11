# Jamal — publicar pela sua própria conta

## Se a versão anterior parou com ENOENT

Baixe o pacote atualizado e extraia em uma pasta nova. A falha ocorreu antes da autorização e da criação de recursos na Cloudflare; não é necessário reutilizar a pasta incompleta. Abra PUBLICAR_NO_WINDOWS.cmd na nova pasta. O pacote corrige as referências locais do arquivo de dependências e verifica a instalação antes de publicar. Não execute npm audit fix --force como tentativa de corrigir esse erro.

## No seu PC Windows

1. Baixe e extraia todo o ZIP. Não execute dentro do ZIP.
2. Se não tiver Node.js 22 ou superior, instale o LTS pelo site oficial https://nodejs.org/ e reabra o terminal.
3. Abra **PUBLICAR_NO_WINDOWS.cmd**. Ele instala as dependências declaradas e abre o login oficial da Cloudflare no navegador do seu PC.
4. Entre na mesma conta Cloudflare que já funciona no seu PC e autorize a publicação. Se o provedor pedir CNPJ, pagamento ou alteração de plano, pare nessa tela; este pacote não exige contratar servidor pago.
5. No terminal, informe seu e-mail e crie uma senha exclusiva do painel, com pelo menos 16 caracteres. A senha não aparece e não é gravada em arquivo.
6. Aguarde **PUBLICAÇÃO CONCLUÍDA**. O link verdadeiro será o endereço **workers.dev** mostrado pela Cloudflare. Este pacote não inventa um link antes da publicação.
7. Entre no painel pelo link, clique em **Conectar Metricool** e autorize somente a leitura da sua conta. Essa autorização é do novo site, independente da conexão no ChatGPT.
8. Clique em **Buscar métricas agora**. Confira a data, o resultado e as eventuais indisponibilidades por rede.

O computador é usado na instalação. O site, a base e o coletor ficam na sua Cloudflare. Não mantenha este terminal aberto depois de concluir. Abra o mesmo link no celular e PC; ambos usam a mesma base. Use "Como instalar o app" para adicionar o atalho instalável.

## O que já está preparado

- Painel responsivo com login privado próprio, sem ChatGPT, senha armazenada somente como derivação criptográfica, cookie seguro e limitação de tentativas.
- Dados persistentes em D1, sincronização das alterações entre aparelhos, biblioteca, agenda, planos, indicadores e importação/backup JSON.
- Conexão oficial Metricool MCP por OAuth + PKCE, solicitando exclusivamente **mcp:read**. Credenciais da integração são cifradas antes de ir para D1.
- Coletor em cron da Cloudflare a cada cinco minutos, mesmo com o painel fechado. Botão para consulta imediata, limitado a uma por minuto.
- Busca de publicações, visualizações, curtidas, comentários, compartilhamentos, duração/tempo assistido e evolução de seguidores quando a fonte fornece.
- Coleta inicial do Instagram e registro explícito de ausência do TikTok incluídos como dados datados. Não são uma promessa de números atuais na hora em que você extrair o ZIP.
- Fila, tela de revisão, aprovação e download de cortes. O executor dos cortes ainda requer uma hospedagem de vídeo própria; ele não é ativado por esta publicação.

## Limites reais

Cinco minutos é a frequência de consulta, não uma garantia de contagens simultâneas aos aplicativos. A Metricool e as redes podem entregar métricas com atraso, campos vazios ou vídeos ausentes. A coleta não inventa nem extrapola valores. A última consulta aqui retornou vídeos no Instagram e uma lista vazia no TikTok; a nova autorização pode ou não mudar essa disponibilidade. Novos seguidores por nome e eventos de inscrições não estão integrados.

Metricool MCP funciona no plano Free, com os limites desse plano, incluindo 30 dias de histórico. Esta implementação não usa a API paga da Metricool e não precisa de chave da OpenAI. A hospedagem não contrata serviços pagos automaticamente. Os limites e condições da Cloudflare continuam aplicáveis.

Os dados da nova conta são separados do site anterior. Para trazer todas as suas edições e a agenda antiga, use **Backup JSON** no site anterior e **Importar JSON** no novo. Não importe versões antigas por cima de edições novas sem conferir.

## Atualizar e recuperar acesso

Guarde esta pasta: ela retém o identificador da base e do aplicativo. Nas próximas publicações, execute novamente PUBLICAR_NO_WINDOWS.cmd. Não extraia uma cópia limpa por cima da configuração já publicada, para não criar outra base sem querer.

Para redefinir o acesso, abra um terminal nesta pasta e execute `node publicar.mjs --reset-login`. Isso troca o acesso do painel e invalida as sessões anteriores. Não apaga os dados nem as credenciais OAuth.

Se alguém tiver somente o link, poderá ver a tela de login, mas não ler o painel ou baixar clipes sem entrar. O cadastro é fechado; o pacote não cria acesso de outras pessoas.

## Validação e pendências

As verificações locais estão em VALIDACAO.md. A publicação na sua conta e a autorização real do novo cliente OAuth só podem ser confirmadas depois dos passos acima. Não se deve apresentar essa autorização como concluída antes de executar e conferir o primeiro resultado.

## Autorização no Chrome — versão 1.0.2

No Windows, o assistente procura o Google Chrome instalado e abre nele a autorização por código da Cloudflare. Copie o código curto do terminal, confirme na página e mantenha o terminal aberto. O fluxo não usa localhost. Cada nova tentativa gera outro código; não reutilize o link antigo. O navegador padrão do Windows não é alterado.

Se a Cloudflare continuar informando ausência de CSRF, entre primeiro em sua conta em uma janela normal do Chrome e gere outro código pelo instalador. A autorização real depende da sessão da Cloudflare; essa mensagem não é uma falha de instalação das dependências.

## Retomar após erro Unknown argument: yes — 1.0.3

A opção --yes foi removida do comando de migrações, pois não é aceita pelo Wrangler 4.160.0. Quando o terminal pedir confirmação das migrações, confirme para continuar. O instalador também reconhece o endereço de autorização /oauth2/device/verify.

Para corrigir uma instalação que já criou a base, substitua SOMENTE publicar.mjs e login-chrome.mjs pelos arquivos desta versão e execute novamente PUBLICAR_NO_WINDOWS.cmd na pasta anterior. Preserve wrangler.json e a pasta .deploy para reutilizar a base. Não extraia wrangler.json novo sobre a instalação existente.

## Senha no terminal — versão 1.0.4

Mínimo de 10 caracteres. A leitura oculta usa a edição padrão do terminal e mostra apenas a quantidade de caracteres recebida. Uma confirmação diferente pode ser repetida sem fechar o assistente. Para atualizar a instalação existente, copie apenas publicar.mjs, login-chrome.mjs e senha-terminal.mjs desta versão para a pasta anterior. Preserve wrangler.json e .deploy.
