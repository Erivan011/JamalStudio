# Agentes — Jamal
## Contexto e caminhos
Painel privado e estúdio de cortes. Código atual em cloudflare/: app/ (interface), worker/ (rotas e autenticação), lib/ (persistência), migrations/ (D1), executor-cortes/ (Python, FFmpeg, OpenCV).
Ler README.md e o guia do componente necessário. archive/legacy/ contém material histórico; não usá-lo como implementação atual.
## Fluxo econômico de agentes
- Este arquivo orienta agentes compatíveis com AGENTS.md quando uma tarefa é iniciada. Não inicia processos, não agenda execução e não configura cobrança ou modelo.
- Um agente principal investiga, implementa e valida. Não delegar tarefas pequenas.
- Usar um revisor separado somente para alterações em autenticação, persistência, regras de negócio ou mudanças amplas. Se delegação estiver disponível e autorizada, passar objetivo, diff e trechos necessários; não copiar todo o histórico. Sem delegação, fazer revisão explícita e informar que não houve revisão independente.
- Pesquisar primeiro nomes e símbolos com rg. Ler apenas arquivos e intervalos relevantes, respeitando instruções aplicáveis. Ampliar a investigação quando a evidência exigir.
- Não carregar logs completos, vídeos, dependências, builds, arquivos históricos ou dados de usuários no contexto por padrão. Selecionar amostras e ocultar segredos.
- Usar scripts e ferramentas determinísticas para processamento repetitivo; reservar IA para análise e decisões.
- Trabalhar até concluir o pedido autorizado. Após duas tentativas sem progresso para a mesma falha, mudar a hipótese com base em evidências; não repetir comandos ou agentes indefinidamente.
- Executar as verificações exigidas pelo projeto e as afetadas pela mudança. Repetir somente após alterações, falhas ou incerteza relevante.
- Não instalar serviços pagos, consumir API paga, publicar conteúdo ou alterar produção sem autorização aplicável do usuário.
- Não afirmar economia medida, troca de modelo, teto de tokens ou limite de gastos sem suporte real do executor. Instruções são preferências, não limites técnicos.
- Ao finalizar, relatar brevemente resultado, validação e pendências. Não declarar resolvido sem evidência do comportamento.

## Validação e operação
- Para alterações da aplicação, executar em cloudflare/: npm ci --include=dev --ignore-scripts, npm run check, npm run build e npm test, conforme as instruções e dependências atuais.
- Para o executor, descobrir e seguir as verificações Python próprias do componente; checks do frontend não validam os cortes.
- Processar mídia com FFmpeg/OpenCV/OCR e selecionar apenas quadros ou trechos candidatos para análise por IA. Não enviar uma live inteira ao modelo por padrão.
- Verificar abates do jogador, modo espectador, início de partida e vitórias. Não contar abates de quem está sendo assistido como abates do dono do canal.
- Dados ausentes de métricas ficam indisponíveis; não inventar contagens nem prometer atualização instantânea.
- Conferir o estado real do executor e da implantação; documentação ou interface não comprovam processamento ativo.
- Push em main com mudanças em cloudflare/ pode acionar publicação automática. Verificar workflows antes de alterar essa área e respeitar autorização de implantação.
- Proteger tokens, sessões e mídias privadas; não incluir seus valores em prompts, logs ou commits. Publicação nas redes exige autorização específica.
