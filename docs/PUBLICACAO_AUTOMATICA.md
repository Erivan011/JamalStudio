# Publicação automática do Jamal com GitHub Actions

O fluxo em [.github/workflows/cloudflare.yml](../.github/workflows/cloudflare.yml) publica a pasta `cloudflare/` no Worker existente `jamal-estudio-4904fc`. Ele funciona com um token da API da Cloudflare, sem usar o seletor de repositórios da Cloudflare.

## Ativar uma vez

1. Na conta GitHub **Erivan011**, abra **Settings > Billing & licensing > Budgets and alerts**. Confira o orçamento aplicável ao GitHub Actions e o bloqueio de uso pago ao atingir o limite. Para manter gasto adicional em zero, deixe o limite de gastos pagos em zero e habilite o bloqueio. A franquia e os limites dependem do plano da conta. O YAML não consegue verificar ou impor o orçamento da conta.
2. Crie um token de API na sua Cloudflare com permissão para editar o Worker e aplicar migrações do D1. Use o modelo **Edit Cloudflare Workers** e confira **D1 > Edit**. Restrinja à conta do Jamal; quando a interface oferecer restrição por recurso, use o Worker e o banco existentes. O token limitado apenas ao Worker pode não autorizar as migrações do D1. Não use a Global API Key.
3. No repositório, abra **Settings > Secrets and variables > Actions > Secrets > New repository secret**. Nome: `CLOUDFLARE_API_TOKEN`. Cole o valor somente no campo secreto do GitHub. Não o coloque no código, em mensagens ou no README.
4. Na aba **Variables** dessa mesma página, crie **New repository variable**: nome `JAMAL_AUTO_DEPLOY`, valor `true`. Essa variável libera os jobs; antes disso, o fluxo fica ignorado, sem iniciar um runner.
5. Abra **Actions > Publicar Jamal na Cloudflare > Run workflow**, selecione `main` e execute a primeira publicação. Salvar o segredo ou a variável não inicia uma publicação por si só.

Segredos: https://github.com/Erivan011/jamal-controle-alcance/settings/secrets/actions
Variáveis: https://github.com/Erivan011/jamal-controle-alcance/settings/variables/actions
Execuções: https://github.com/Erivan011/jamal-controle-alcance/actions/workflows/cloudflare.yml

O token autoriza implantação e migrações; as credenciais de login do painel e da Metricool continuam nos segredos já existentes do Worker. A integração não gera novamente a senha nem a chave de criptografia. Revogue o token na Cloudflare e substitua o segredo caso ele seja exposto ou expire.

## Uso diário

Depois da primeira execução bem-sucedida, faça commit e push para `main`. Alterações em `cloudflare/**` ou no próprio YAML iniciam a publicação. Alterações somente na documentação da raiz não iniciam jobs; nesse caso use **Run workflow** se precisar publicar.

A execução instala as versões do lockfile, confere TypeScript, compila a interface e o Worker, valida o destino, aplica apenas as migrações pendentes e publica. Se uma etapa falhar, as seguintes não são executadas. Migrações bem-sucedidas podem permanecer aplicadas caso a implantação seguinte falhe; mudanças de esquema devem continuar compatíveis com a versão anterior.

O fluxo não cria banco, R2, executor de vídeo ou outro Worker. Não executa o assistente interativo `publicar.mjs`. Ele reutiliza `cloudflare/wrangler.json`; preserve a identificação da conta e do banco. O executor de cortes ainda precisa de hospedagem própria.

## Conferir se subiu

Na página **Actions**, abra a execução do commit enviado. Todas as etapas precisam estar verdes, incluindo **Publicar no Worker existente**. O resumo da execução informa o commit e o endereço. Na Cloudflare, em **Implantações**, confira a nova versão ativa.

- **Ignored/Skipped:** falta a variável `JAMAL_AUTO_DEPLOY=true`.
- **Token não configurado:** falta o segredo `CLOUDFLARE_API_TOKEN`.
- **Autenticação/403:** token inválido, expirado ou sem permissões para o Worker ou D1.
- **Limite de minutos/orçamento:** a conta não tem franquia disponível e o uso pago está bloqueado; não habilite cobrança para resolver.
- **Erro de compilação:** abra o log da etapa que falhou; nenhum deploy ocorre depois dela.

Para pausar, altere `JAMAL_AUTO_DEPLOY` para `false`. Uma execução que já começou precisa ser cancelada em **Actions**. Use apenas um publicador automático por Worker: se a integração nativa Workers Builds também for conectada, desative um dos dois para evitar implantações duplicadas.

## Referências

- https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/
- https://developers.cloudflare.com/d1/reference/migrations/
