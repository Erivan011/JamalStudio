# Executor de cortes 100% na nuvem — Otimizado para Hostless Cloud (1024 MB RAM) em Full HD 1080p

Este serviço recebe tarefas do painel privado, mapeia o HUD da gravação da Kick em 480p com **Frame-Diff Gate**, baixa apenas os segundos aprovados em **Full HD (1080p)** e exporta MP4 vertical (9:16 com `banner_jamal.jpg`) ou horizontal (16:9), com faixa de título e legenda sugerida para revisão no painel. O texto é uma sugestão de postagem, não transcrição de fala. O executor não decodifica o áudio da live inteira: eliminações são confirmadas pelo HUD e contador pessoal. Checkpoints ficam disponíveis por até sete dias para retomar uma tarefa interrompida.

## Implantação na Hostless Cloud (`hostless.cloud`)

Configure no ambiente do serviço Docker, usando o campo de segredos da hospedagem:

- `JAMAL_WORKER_TOKEN`: gere a chave em **Estúdio 1080p → Motor Cloud Full HD → Gerar chave do executor** e copie-a diretamente para a hospedagem.
- `JAMAL_WORKDIR`: opcional, diretório temporário (padrão `/tmp/jamal`; checkpoints de tarefas concluídas ou interrompidas são removidos após sete dias).
- `JAMAL_RENDER_QUALITY`: padrão `1080` (pode ser `1080` ou `720`).
- `JAMAL_RENDER_FORMAT`: padrão `vertical` (`vertical` 9:16 TikTok/Reels com banner ou `horizontal` 16:9).

## Como o Full HD 1080p roda dentro de 1024 MB de RAM

1. **Estágio 1 (Varredura leve em 480p + Frame-Diff Gate):** O detector analisa o HUD em 480p, com amostras a cada 1,5 s e só aciona o ONNX quando os pixels relevantes mudam. A leitura salva checkpoints para que uma interrupção não reinicie o OCR desde o começo.
2. **Estágio 2 (Download cirúrgico 1080p + Render Low-RAM):** Para cada corte aprovado, baixa da Kick somente a janela do abate em `1080p`, remove o vídeo de análise do disco e codifica com `-threads 2 -x264-params rc-lookahead=10:ref=2:bframes=2`, mantendo o pico de RAM em **~420–460 MB** e o tamanho final sempre abaixo de **24 MB**.
