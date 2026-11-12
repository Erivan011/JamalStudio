# Executor de cortes 100% na nuvem

Este serviço recebe tarefas do painel privado, baixa a gravação da Kick, executa o detector RapidOCR/ONNX do HUD do Fortnite, exporta MP4 com FFmpeg e envia os arquivos ao armazenamento privado do painel. Não precisa de computador ou celular ligado depois que a tarefa foi enviada.

## Implantação

Use um serviço de processamento em segundo plano que suporte Docker, FFmpeg, conexões externas HTTPS e espaço temporário suficiente para uma live de várias horas. Não hospede este processo dentro do Worker do painel. O comando do contêiner é `python -u conector.py`; ele não abre portas nem fornece uma página pública.

Configure no ambiente do serviço Docker, usando o campo de segredos da hospedagem:

- `JAMAL_WORKER_TOKEN`: gere a chave em **Gerador de cortes → Motor de cortes → Gerar chave do executor** e copie-a diretamente para a hospedagem. A chave aparece uma vez; se gerar outra, a anterior deixa de funcionar.
- `JAMAL_WORKDIR`: opcional, diretório temporário (padrão `/tmp/jamal`).

O conector fala exclusivamente com `https://jamal-estudio-4904fc.jamalstudio.workers.dev` usando `X-Jamal-Device`. Não é necessário `JAMAL_SITE_ACCESS`, token de CI/CD nem expor credenciais ao painel. Depois de iniciar o contêiner, o painel detecta o executor por heartbeat; não altere `JAMAL_CLOUD_DEPLOYED` manualmente. A fila só libera quando o sinal estiver recente.

Não coloque credenciais no código, imagem Docker, arquivos públicos ou repositório. Nunca envie a chave pelo chat. O executor trabalha por saída HTTPS, sem porta pública; o painel autentica tarefas, acompanha progresso e valida os arquivos. Se o serviço parar, o painel marca a conexão como ausente.

## Limites

O processamento de vídeo NÃO foi ativado em uma hospedagem externa por este pacote. O painel pode estar publicado e continuar mostrando executor pendente até existir um serviço compatível com as duas credenciais configuradas. Não há plano pago contratado por este código.

Não há garantia de plano gratuito contínuo: limites de CPU/RAM, disco, duração, tráfego e cobrança precisam ser conferidos no provedor escolhido antes da ativação. 512 MB pode ser insuficiente para OCR e FFmpeg; medir o pico de RAM antes de escolher o tamanho definitivo.

Os vídeos preservam o formato original e o áudio da gravação. O motor incluído detecta eventos do HUD do Fortnite e pode perder jogadas ou gerar candidatos inadequados; revise antes de publicar. Outros jogos exigem outro detector. Máximo de 30 candidatos por tarefa e 25 MB por MP4. Não são criadas métricas nem publicações automáticas.

## Opção de infraestrutura gratuita a verificar

Oracle Cloud Always Free permite uma VM Ampere A1 dentro dos limites da conta e da região. A documentação consultada em 11/11/2026 indica 2 OCPUs e 12 GB de RAM no total. A disponibilidade não é garantida e instâncias ociosas podem ser retomadas pelo provedor. É necessário ter conta Oracle Cloud, criar uma VM elegível e configurar o serviço com as credenciais; esse pacote não cria nem ativa essa conta. Não usar recursos de teste pagos ou habilitar Pay As You Go sem decisão do proprietário.
