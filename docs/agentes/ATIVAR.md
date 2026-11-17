# Ativar manutenção autônoma — Jamal

## Estado
Preparado para OpenHands Agent Canvas; ainda não importado, autenticado nem executado. Commit destes arquivos não liga um agente.

## Conectar e testar
1. Abra https://app.all-hands.dev/ e conecte o GitHub com acesso somente ao repositório Erivan011/jamal-controle-alcance. Se preferir instalação própria, use um backend persistente suportado pelo Agent Canvas; uma sessão temporária de desenvolvimento não é hospedagem contínua.
2. Configure um perfil de modelo disponível na sua conta. Confira cobrança, saldo e limites reais antes de ativar. Este pacote não inclui chave nem autoriza contratar plano ou consumir API paga.
3. Em Automate, importe manutencao.automation.json desta pasta. O modelo foi omitido deliberadamente: selecione o perfil configurado no formulário e confirme a compatibilidade com a versão instalada. O backend pode exigir campos adicionais.
4. Confira o repositório e a agenda: dias úteis às 9h, America/Sao_Paulo. A importação deve ficar desativada até o teste. Configure timeout e concorrência de uma execução onde o backend oferecer suporte; instruções no prompt não são limites técnicos.
5. Execute um teste manual com uma tarefa pequena e reproduzível. Confira branch, diff, verificações, PR, memória e histórico. Só então habilite a agenda. Se exigir saldo ou contratação, interrompa para definir orçamento com o proprietário.

## Como comprovar
- Histórico mostra início/fim e estado de cada execução.
- PR mostra causa, diff, testes e evidências visuais quando pertinentes.
- Memória registra apenas soluções verificadas; não representa treinamento do modelo.
- Consumo só pode ser declarado quando informado pelo backend; custo ausente não significa grátis.
- Compare falhas recorrentes, tempo até correção e regressões para avaliar melhora real.

## Escopo inicial
Um ciclo por projeto em dias úteis, um problema por ciclo, correções propostas em PR. Não fazer merge ou deploy automático. A frequência é uma configuração inicial, ajustável após medir consumo e resultado. A inspeção visual depende de navegador e de acesso à aplicação configurados no executor.

## Referências oficiais
- https://docs.openhands.dev/openhands/usage/agent-canvas/managing-automations
- https://docs.openhands.dev/openhands/usage/agent-canvas/customize-and-settings

Formato JSON conferido contra o exemplo público version=1, kind=automation. Importação e execução ainda precisam ser validadas no backend real.
