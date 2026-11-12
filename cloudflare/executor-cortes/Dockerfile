FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OMP_NUM_THREADS=1 \
    OMP_THREAD_LIMIT=1 \
    OPENBLAS_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    NUMEXPR_NUM_THREADS=1 \
    ORT_DISABLE_TELEMETRY=1 \
    MALLOC_TRIM_THRESHOLD_=65536 \
    JAMAL_WORKDIR=/tmp/jamal \
    JAMAL_MAX_RAM_MB=1024 \
    JAMAL_RENDER_QUALITY=1080 \
    JAMAL_RENDER_FORMAT=vertical \
    JAMAL_MAX_FILE_MB=24
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libglib2.0-0 libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY engine/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY . /app
RUN useradd --create-home --uid 10001 jamal && mkdir -p /tmp/jamal /app/.cache/jamal && chown -R jamal:jamal /app /tmp/jamal
USER jamal
CMD ["python","-u","conector.py"]
