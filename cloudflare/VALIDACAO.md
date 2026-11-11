# Verificações da versão independente

## Concluído localmente

- Verificação TypeScript sem erros e compilação da interface e do Worker.
- Validação de implantação por `wrangler deploy --dry-run --no-bundle`, sem enviar à conta do usuário.
- Vinte e um cenários de integração executados em Miniflare/workerd, com D1 real do runtime local e um provedor OAuth/MCP controlado.

Os cenários cobrem bloqueio de leitura anônima, rejeição de cabeçalhos de identidade falsificados, origem de requisições, login e cookie seguro, leitura persistente, permissão OAuth somente de leitura, PKCE, rejeição e uso único de state, tokens cifrados em D1, negociação MCP, atualização de contagens no catálogo, TikTok vazio sem zeros inventados, limite de consultas, proteção de arquivos, autenticação do coletor, desconexão, encerramento da sessão e limitação de tentativas de login e renovação da autorização expirada sem outro login do usuário.

Os testes de coleta usam respostas controladas para validar o protocolo. Não são métricas publicadas nem comprovam uma autorização real do novo cliente OAuth. Os valores de teste não são incluídos nos dados iniciais da publicação.

## Dados realmente consultados antes do pacote

A conexão autorizada desta conversa retornou duas publicações do Instagram, com 307 e 1.134 visualizações, e a consulta dos vídeos do TikTok retornou uma lista vazia. O horário da consulta está gravado nas migrações iniciais. Essas observações não garantem que a plataforma fornecerá os mesmos números depois.

Também foram consultados os metadados públicos OAuth da Metricool, que anunciam autorização, registro dinâmico, PKCE S256 e os escopos mcp:read/mcp:write. O aplicativo pede somente mcp:read.

## Dependências de validação externa

- Autorizar a publicação na conta Cloudflare que funciona no PC do usuário.
- Concluir o OAuth do novo site na Metricool e conferir a primeira coleta real.
- Conferir se o TikTok passa a disponibilizar os vídeos após essa autorização.
- Hospedar e testar o executor real de clipes e o armazenamento de MP4 antes de ativar a fila.

Não houve promessa de contagens instantâneas, criação de plano pago ou simulação de geração de cortes.

## Revalidação 1.0.1 — instalador e dependências

- Instalação independente, com lockfile sem links locais ou referências ao ambiente original.
- Dependências de validação e publicação atualizadas; auditoria npm registrada nesta revisão sem vulnerabilidades conhecidas. Isso não é uma garantia permanente de ausência de falhas.
- TypeScript e compilação passaram.
- 21 cenários de integração e 4 testes do instalador passaram (26 itens no relatório do node:test, contando a suíte).
- O Wrangler local iniciou sem scripts de instalação, inclusive ao ser localizado por metadados do pacote.
- Teste de resolução em caminho com espaços e acentos e rejeição de lockfiles com links locais.
- Dry-run de publicação com Wrangler 4.160.0 passou; nenhuma implantação real foi realizada nesta correção.

A validação do instalador foi feita em Linux, incluindo caminhos com espaços e acentos. A execução do .cmd no Windows e a publicação na conta do usuário continuam como verificação externa.

## Atualização 1.0.2

Autorização por código, sem callback localhost; seleção explícita de Chrome no Windows. Testes locais adicionais verificam caminhos com espaços/acentos e restrição à URL oficial. Não foi executado login real no Windows do proprietário; a sessão da Cloudflare ainda precisa ser aprovada por ele.

## Retomar após erro Unknown argument: yes — 1.0.3

A opção --yes foi removida do comando de migrações, pois não é aceita pelo Wrangler 4.160.0. Quando o terminal pedir confirmação das migrações, confirme para continuar. O instalador também reconhece o endereço de autorização /oauth2/device/verify.

Para corrigir uma instalação que já criou a base, substitua SOMENTE publicar.mjs e login-chrome.mjs pelos arquivos desta versão e execute novamente PUBLICAR_NO_WINDOWS.cmd na pasta anterior. Preserve wrangler.json e a pasta .deploy para reutilizar a base. Não extraia wrangler.json novo sobre a instalação existente.

Nesta correção, as sete migrações foram aplicadas com sucesso em D1 local pelo Wrangler 4.160.0. Os sete testes de instalação e abertura do Chrome passaram. A implantação remota ainda não foi executada nesta conta.

## Atualização 1.0.4 — senha

Mínimo de 10 caracteres, entrada oculta por readline e interface única para confirmação. Diferenças e tamanho inválido permitem nova tentativa. Seis casos passaram em pseudoterminal local: mínimo aceito, mínimo rejeitado, Enter CRLF, colagem, confirmação errada seguida de acerto e Backspace. O teste está em tests/password-pty.py (Linux/Python, opcional). Não equivale a teste no terminal Windows real do proprietário.

Na instalação anterior, substitua apenas publicar.mjs e adicione senha-terminal.mjs; preserve wrangler.json e .deploy.
