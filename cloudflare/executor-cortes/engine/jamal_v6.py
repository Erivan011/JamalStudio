# -*- coding: utf-8 -*-
"""Jamal V6 - detector conservador de clipes Fortnite para Kick ou videos locais.
Som e movimento NUNCA confirmam vitoria/eliminacao. OCR confirma o evento;
heuristicas de audio servem para contexto e priorizacao.
"""
from __future__ import annotations

import os
os.environ["ORT_DISABLE_TELEMETRY"]="1"

import argparse
import csv
from concurrent.futures import ThreadPoolExecutor
import difflib
import html
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata
from dataclasses import asdict, dataclass
from pathlib import Path
from urllib.parse import quote

import cv2
import numpy as np
import pytesseract

# Evita que o Tesseract crie dezenas de threads em um PC gamer.
os.environ.setdefault('OMP_THREAD_LIMIT', '1')

VERSION = '9.0-local'
ROOT = Path(__file__).resolve().parent
VODS = {
    'Live_03': 'https://kick.com/jama1bieber/videos/01a1a403-ec78-788f-a68e-d31ccf2a9fc7',
    'Live_01': 'https://kick.com/jama1bieber/videos/01a19e66-e590-7acd-805d-83b7ed4b7ace',
    'Live_02': 'https://kick.com/jama1bieber/videos/01a19d20-fbf8-759b-80c6-c36e0e7db680',
}
BANNER = ROOT / 'banner_jamal.jpg'
DEFAULTS = {
    'max_clipes_por_live': 8,
    'max_candidatos_audio': 35,
    'scan_intervalo_vitoria_seg': 3.0,
    'scan_intervalo_eliminacao_seg': 1.25,
    'limite_combate_para_kill_unica': 42,
    'qualidade_analise': 720,
    'qualidade_render': 1080,
    'largura_scan': 960,
    'fps_saida': 30,
    'crf_saida': 21,
    'preset_saida': 'veryfast',
    'banner_segundos': 3.0,
    'webcam_canto_superior_esquerdo': [0.0, 0.0, 0.26, 0.30],
    'pular_primeiros_segundos_audio': 90,
    'manter_trechos_baixados': False,
    'salvar_arquivo_analise': True,
}


def say(msg, level='INFO'):
    print(f'[{level}] {msg}', flush=True)


def run(args, *, capture=False, log_path=None, check=True):
    cmd = [str(v) for v in args]
    if log_path is not None:
        with open(log_path, 'w', encoding='utf-8', errors='replace') as f:
            p = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=f, check=False)
        if check and p.returncode:
            raise RuntimeError(f'Falha ({p.returncode}) em {Path(cmd[0]).name}. Log: {log_path}')
        return p
    p = subprocess.run(cmd, capture_output=capture, text=capture, encoding='utf-8' if capture else None,
                       errors='replace' if capture else None, check=False)
    if check and p.returncode:
        msg = (p.stderr or '')[-950:] if capture else ''
        raise RuntimeError(f'Comando falhou ({p.returncode}): {cmd[0]} {msg}')
    return p


def tools_ok(need_ytdlp):
    for tool in ('ffmpeg', 'ffprobe'):
        if not shutil.which(tool):
            raise RuntimeError(f'Falta {tool} no PATH. Veja LEIA_PRIMEIRO.txt.')
    if need_ytdlp and not shutil.which('yt-dlp'):
        # yt-dlp esta no venv mesmo que nao haja um executavel no PATH
        try:
            import yt_dlp  # noqa: F401
        except ImportError as e:
            raise RuntimeError('Falta yt-dlp: execute o iniciador da V6.') from e
    try:
        import rapidocr, onnxruntime
    except ImportError as e:
        raise RuntimeError('Falta o motor local: abra INICIAR_JAMAL_LOCAL.bat para instalar as dependencias gratuitas.') from e
    say('Motor local RapidOCR/ONNX disponivel. Nenhuma API paga.')


def probe(path):
    data = json.loads(run(['ffprobe','-v','error','-show_entries',
                           'format=duration:stream=index,codec_type,width,height',
                           '-of','json',str(path)], capture=True).stdout)
    video = next((s for s in data.get('streams', []) if s.get('codec_type') == 'video'), None)
    if not video:
        raise RuntimeError(f'Arquivo sem video: {path}')
    dur = float(data.get('format', {}).get('duration') or 0)
    if dur <= 0:
        raise RuntimeError(f'Duracao invalida: {path}')
    audio = any(s.get('codec_type') == 'audio' for s in data.get('streams', []))
    return dur, int(video['width']), int(video['height']), audio


def read_config():
    p = ROOT / 'config.json'
    cfg = DEFAULTS.copy()
    if p.exists():
        cfg.update(json.loads(p.read_text(encoding='utf-8-sig')))
    return cfg


def seconds(s):
    s = max(0, int(s))
    return f'{s//3600:02d}:{s//60%60:02d}:{s%60:02d}'


def normalize(s):
    s = unicodedata.normalize('NFKD', s.upper())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^A-Z0-9#]+', ' ', s).strip()


def text_is_victory(raw):
    # Exige a expressao adjacente, sem comparar palavras soltas do menu.
    t = normalize(raw)
    if any(x in t for x in ('NIVEL DA CONTA', 'ACCOUNT LEVEL', 'RANQUEADAS', 'BATTLE PASS')):
        return False
    return bool(re.search(r'\b(?:VITORIA|VICTORY)\s+ROYALE\b', t))


def text_is_elimination(raw):
    t = normalize(raw)
    words = t.split()
    if any(s in t for s in ('VOCE FOI ELIMINADO','FOI ELIMINADO','ELIMINATED BY','YOU WERE ELIMINATED',
                             'SPECTATING', 'ASSISTIU ELIMINACAO')):
        return False
    return any(difflib.SequenceMatcher(None, x, target).ratio() >= .82
               for x in words for target in ('ELIMINADO', 'ELIMINATED', 'ELIMINOU', 'ELIMINATION')
               if len(x) >= 7)


def ocr_crop(img, region, psm=11, zoom=2):
    h, w = img.shape[:2]
    x0, y0, x1, y1 = region
    cropped = img[int(h*y0):int(h*y1), int(w*x0):int(w*x1)]
    if not cropped.size:
        return ''
    gray = cv2.cvtColor(cropped, cv2.COLOR_BGR2GRAY)
    gray = cv2.resize(gray, None, fx=zoom, fy=zoom, interpolation=cv2.INTER_CUBIC)
    gray = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8)).apply(gray)
    # PSM11: textos esparsos. Nao pede OCR em toda a tela com chat cheio.
    return pytesseract.image_to_string(gray, lang='eng', config=f'--psm {psm}', timeout=8)


def victory_text(img):
    return ocr_crop(img, (0.18, 0.04, 0.85, 0.40), 11)


def elimination_text(img):
    # Eventos de eliminacao costumam aparecer no meio inferior. Evita feed/chat lateral.
    return ocr_crop(img, (0.28, 0.62, 0.80, 0.87), 11)


def audio_measures(src, cache_file, limit=None):
    stamp = {'size': src.stat().st_size, 'mtime': int(src.stat().st_mtime)}
    if cache_file.exists():
        try:
            d = np.load(cache_file, allow_pickle=False)
            if int(d['size']) == stamp['size'] and int(d['mtime']) == stamp['mtime']:
                say('Audio: usando resultados em cache')
                return d['db'], d['flux']
        except Exception:
            pass
    say('Analisando o audio da live (atividade + transientes)...')
    command = ['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-i',str(src),
               *(['-t',str(limit)] if limit else []),
               '-vn','-ac','1','-ar','16000','-f','s16le','-acodec','pcm_s16le','pipe:1']
    proc = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    db, flux = [], []
    assert proc.stdout is not None
    try:
        while True:
            raw = proc.stdout.read(32000)  # 1 segundo * 16k * 2 bytes
            if not raw:
                break
            n = len(raw)//2
            if n < 4000:
                break
            arr = np.frombuffer(raw[:n*2], dtype='<i2').astype(np.float32)/32768
            db.append(float(20*np.log10(max(1e-7, float(np.sqrt(np.mean(arr*arr)))))))
            chunk_count = 8
            size = len(arr)//chunk_count
            pieces = arr[:chunk_count*size].reshape(chunk_count, size)
            spectra = np.abs(np.fft.rfft(pieces*np.hanning(size), axis=1))
            bands = np.maximum(0, np.diff(spectra, axis=0))
            mean_mag = float(np.mean(spectra)) + 1e-5
            flux.append(float(np.mean(bands) / mean_mag))
    finally:
        proc.stdout.close()
        proc.wait()
    if not db or proc.returncode != 0:
        raise RuntimeError('Falha na leitura do audio; confira o arquivo da live.')
    arrdb, arrflux = np.asarray(db, np.float32), np.asarray(flux, np.float32)
    np.savez_compressed(cache_file, db=arrdb, flux=arrflux,
                        size=stamp['size'], mtime=stamp['mtime'])
    return arrdb, arrflux


def activity_at(t, db, flux):
    """Score 0..100 para atividade; NUNCA e evidencia de eliminacao."""
    if len(db) < 10:
        return 0.0
    t = int(round(t))
    lo, hi = max(0,t-15), min(len(db),t+7)
    active = db[lo:hi]
    if len(active) < 7:
        return 0.0
    before = db[max(0,t-75):max(0,t-25)]
    after = db[min(len(db),t+25):min(len(db),t+60)]
    neighbor = np.concatenate((before, after))
    baseline = float(np.percentile(neighbor, 55)) if len(neighbor) > 15 else float(np.percentile(db, 55))
    delta = active - baseline
    secs_active = int(np.sum(delta >= 3.0))
    secs_loud = int(np.sum(delta >= 7.0))
    if secs_active < 5:
        return 0.0
    local_flux = flux[lo:hi]
    f_base = max(.001, float(np.percentile(flux, 55)))
    pulses = int(np.sum(local_flux > 1.3*f_base))
    # Mais pontos se varios segundos ativos, nao um pico isolado.
    score = 2.1*secs_active + 2.0*secs_loud + 1.9*pulses + min(14, max(0, float(np.max(delta))))
    return round(float(min(100.0, score)), 1)


def audio_candidates(db, flux, cfg):
    min_sec = int(cfg['pular_primeiros_segundos_audio'])
    duration = len(db)
    candidates = []
    for t in range(min_sec+25, duration-25, 7):
        val = activity_at(t, db, flux)
        if val < 31:  # revisão, NÃO exportação direta
            continue
        candidates.append((val, t))
    candidates.sort(reverse=True)
    picked = []
    for score, t in candidates:
        if any(abs(t - q[1]) < 65 for q in picked):
            continue
        picked.append((score,t))
        if len(picked) >= int(cfg['max_candidatos_audio']):
            break
    return picked


@dataclass
class Event:
    sec: float
    kind: str
    ocr: str
    combat: float = 0.0
    evidence: str = ''


def capture_stream_frames(src, fps_interval, width, limit=None):
    """Decodifica sequencialmente com FFmpeg: menos seeks em VODs longos."""
    duration, srcw, srch, _ = probe(src)
    outw = int(width)
    outh = max(2, 2*round((srch / srcw) * outw / 2))
    # fps=1/interval usa as marcas de tempo de entrada; 1o frame cai perto de zero.
    cmd = ['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-threads','1','-filter_threads','1','-i',str(src),
           *(['-t',str(limit)] if limit else []),
           '-vf',f'fps=1/{fps_interval},scale={outw}:{outh}', '-an',
           '-pix_fmt','bgr24','-f','rawvideo','pipe:1']
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    expected = outw*outh*3
    assert proc.stdout is not None
    index = 0
    try:
        while True:
            buf = bytearray()
            while len(buf) < expected:
                b = proc.stdout.read(expected-len(buf))
                if not b:
                    break
                buf.extend(b)
            if len(buf) < expected:
                break
            frame = np.frombuffer(buf, dtype=np.uint8).reshape((outh,outw,3))
            # ffmpeg fps padrao: n-esima saida na marca aproximada n*intervalo
            t = index*float(fps_interval)
            yield (t, frame)
            index += 1
    finally:
        proc.stdout.close()
        proc.wait()
        if proc.returncode != 0:
            raise RuntimeError('Decodificacao incompleta. Checkpoint salvo; execute novamente.')


def capture_frame_at(cap, sec, width):
    cap.set(cv2.CAP_PROP_POS_MSEC, sec*1000)
    ok, frame = cap.read()
    if not ok:
        return None
    h,w = frame.shape[:2]
    return cv2.resize(frame, (width, max(2, int(h*width/w)//2*2)), interpolation=cv2.INTER_AREA)


def scan_events(src, duration, db, flux, folder, cfg):
    """Uma decodificacao, OCR em recortes e checkpoint reutilizavel por amostra."""
    evidence = folder/'evidencias_v7'
    evidence.mkdir(exist_ok=True, parents=True)
    interval = float(cfg.get('intervalo_scan_seg', 1.0))
    if not .25 <= interval <= 3:
        raise ValueError('intervalo_scan_seg deve estar entre .25 e 3')
    stamp = {'version': 7, 'size': src.stat().st_size,
             'mtime': src.stat().st_mtime_ns, 'interval': interval,
             'width': cfg['largura_scan'], 'limit': cfg.get('amostra_minutos'),
             'win_roi': cfg.get('regiao_vitoria'), 'kill_roi': cfg.get('regiao_eliminacao')}
    journal = folder/'ocr_v7_checkpoint.jsonl'
    cached = {}
    if journal.exists():
        with journal.open(encoding='utf-8') as f:
            try:
                same = json.loads(next(f)) == stamp
                if same:
                    for line in f:
                        try:
                            row = json.loads(line); cached[row['index']] = row
                        except (ValueError, KeyError):
                            continue  # ultima linha pode ter sido interrompida
            except (ValueError, StopIteration):
                same = False
        if not same:
            cached = {}
            journal.write_text(json.dumps(stamp)+'\n', encoding='utf-8')
    else:
        journal.write_text(json.dumps(stamp)+'\n', encoding='utf-8')
    say(f'Varredura unica: 1 frame/{interval:g}s; {len(cached)} amostras em cache. '
        'Eliminacoes procuradas em toda a gravacao, sem filtro de volume.')
    workers = max(1, min(4, int(cfg.get('processos_ocr', 2))))
    events, last = [], {'VITORIA': -1000, 'ELIMINACAO': -1000}
    win_pending = None
    scan_duration = min(duration, float(cfg.get('amostra_minutos', duration/60))*60)
    started, last_progress = time.monotonic(), 0
    def inspect(item):
        index, sec, frame = item
        if index in cached:
            return cached[index]
        # Recortes configuraveis: HUDs diferentes exigem ajuste da regiao.
        kill = ocr_crop(frame, tuple(cfg.get('regiao_eliminacao', [.28,.62,.80,.87])), 11)
        win = ''
        if index % max(1, round(3/interval)) == 0:
            win = ocr_crop(frame, tuple(cfg.get('regiao_vitoria', [.18,.04,.85,.40])), 11)
        row = {'index':index, 'sec':sec, 'win':win, 'kill':kill}
        if text_is_victory(win) or text_is_elimination(kill):
            file = evidence/f'frame_{index:07d}.jpg'
            cv2.imwrite(str(file), frame)
            row['evidence'] = str(file.resolve())
        return row
    # Lotes limitam RAM e quantidade de tarefas em voo. Ordem preservada.
    def consume(rows, log):
        nonlocal win_pending, last_progress
        for row in rows:
            index, sec = row['index'], row['sec']
            if index not in cached:
                log.write(json.dumps(row, ensure_ascii=False)+'\n')
            if text_is_victory(row['win']):
                if win_pending is not None and 0 < sec-win_pending['sec'] <= 7:
                    if sec-last['VITORIA'] > 45:
                        first = win_pending
                        events.append(Event(first['sec'], 'VITORIA', normalize(first['win']),
                                            activity_at(first['sec'], db, flux), first.get('evidence','')))
                        last['VITORIA'] = sec
                        say(f"[VITORIA confirmada em 2 amostras] {seconds(first['sec'])}")
                win_pending = row
            elif row['win'] and win_pending and sec-win_pending['sec'] > 7:
                win_pending = None
            if text_is_elimination(row['kill']) and sec-last['ELIMINACAO'] > 7:
                events.append(Event(sec, 'ELIMINACAO', normalize(row['kill']),
                                    activity_at(sec, db, flux), row.get('evidence','')))
                last['ELIMINACAO'] = sec
                say(f'[ELIMINACAO candidata] {seconds(sec)}')
            now = time.monotonic()
            if now-last_progress >= 10:
                elapsed = now-started
                pct = min(100,100*sec/max(1,scan_duration))
                say(f'Analisado {seconds(sec)}/{seconds(scan_duration)} ({pct:.1f}%) | '
                    f'{len(events)} eventos | tempo decorrido {seconds(elapsed)}')
                last_progress = now
        log.flush()
    with ThreadPoolExecutor(max_workers=workers) as pool, journal.open('a', encoding='utf-8') as log:
        batch = []
        for index, (sec, frame) in enumerate(capture_stream_frames(src, interval, cfg['largura_scan'], scan_duration)):
            batch.append((index, sec, frame))
            if len(batch) >= workers*3:
                consume(pool.map(inspect, batch), log); batch.clear()
        if batch:
            consume(pool.map(inspect, batch), log)
    events.sort(key=lambda e:e.sec)
    return events, audio_candidates(db, flux, cfg)


def build_clips(events, duration, cfg):
    """Agrupa multikills e vitoria, rejeita kills de pouca atividade."""
    groups = []
    for e in events:
        if groups and e.sec - groups[-1][-1].sec <= 24:
            groups[-1].append(e)
        else:
            groups.append([e])
    approved, review = [], []
    for group in groups:
        win = any(e.kind == 'VITORIA' for e in group)
        kills = sum(e.kind == 'ELIMINACAO' for e in group)
        score = max(e.combat for e in group)
        mid = max(e.sec for e in group)
        # Detectar uma unica eliminacao nao basta: e preciso haver atividade relevante.
        auto = win or kills >= 2 or (kills == 1 and score >= float(cfg['limite_combate_para_kill_unica']))
        if win:
            kind, start, end = 'VITORIA', max(0, min(e.sec for e in group)-47), min(duration,mid+13)
        elif kills >= 2:
            kind, start, end = 'MULTIKILL', max(0, min(e.sec for e in group)-24), min(duration,mid+14)
        else:
            kind, start, end = 'ELIMINACAO', max(0, mid-30), min(duration,mid+12)
        if end-start < 12:
            continue
        row = {'tipo':kind,'inicio':round(start,2),'fim':round(end,2),
               'instante':round(mid,2),'kills':kills,'combate':round(score,1),
               'ocr': ' | '.join(e.ocr[:100] for e in group),
               'evidencias':[e.evidence for e in group],
               'motivo': ('Vitoria Royale identificada por OCR' if win else
                         'Duas ou mais eliminacoes proximas' if kills>=2 else
                         'Eliminacao com atividade prolongada' if auto else
                         'Eliminacao sem combate forte: conferir manualmente')}
        (approved if auto else review).append(row)
    approved.sort(key=lambda d: (d['tipo']!='VITORIA',d['tipo']!='MULTIKILL',-d['combate']))
    return approved[:int(cfg['max_clipes_por_live'])], review, approved[int(cfg['max_clipes_por_live']):]


def download_low_res(url, folder, height):
    folder.mkdir(exist_ok=True, parents=True)
    marker = folder / 'scan_v6_source_url.txt'
    recorded_url = marker.read_text(encoding='utf-8').strip() if marker.is_file() else ''
    if not recorded_url:
        try:
            recorded_url = json.loads((folder/'job.json').read_text(encoding='utf-8')).get('url', '')
        except (OSError, ValueError, AttributeError):
            recorded_url = ''
    if recorded_url and recorded_url != url:
        say('URL de origem mudou. Limpando somente cache de analise anterior.', 'AVISO')
        for old in folder.glob('scan_v6.*'):
            if old.is_file():
                old.unlink()
        (folder/'audio_v6_cache.npz').unlink(missing_ok=True)
    elif not recorded_url:
        # Sem marcador nem job.json nao e seguro associar um arquivo antigo a esta VOD.
        for old in folder.glob('scan_v6.*'):
            if old.is_file():
                old.unlink()
        (folder/'audio_v6_cache.npz').unlink(missing_ok=True)
    # Grave a identidade da VOD antes de iniciar o pós-processamento do HLS.
    # Se o processo for reiniciado depois do download mas durante o FixupM3u8,
    # a próxima tentativa pode reaproveitar o MP4 finalizado sem baixar 1.8 GiB de novo.
    marker.write_text(url, encoding='utf-8')
    found = sorted(folder.glob('scan_v6.*'))
    found = [f for f in found if f.suffix.lower() in ('.mp4','.mkv','.webm') and f.stat().st_size>100000]
    for candidate in found:
        try:
            duration, *_ = probe(candidate)
            if duration >= 15:
                say(f'Usando live validada em cache: {candidate} ({seconds(duration)}).')
                return candidate
        except Exception as error:
            say(f'Cache de video incompleto; sera baixado novamente: {type(error).__name__}.', 'AVISO')
            candidate.unlink(missing_ok=True)
    template = str(folder/'scan_v6.%(ext)s')
    say(f'Baixando live de analise (ate {height}p). A live pode ocupar espaco em disco.')
    # yt-dlp Python library: evita dependencia de yt-dlp.exe no PATH.
    import yt_dlp
    # Nao use "worst" em fallback: em alguns streams um formato so de audio e confundido.
    formats = f'bestvideo[height<={height}]+bestaudio/best[height<={height}]/best'
    opts = {'format':formats, 'outtmpl':template, 'noplaylist':True,
            'quiet':False, 'no_warnings':False, 'merge_output_format':'mp4',
            'concurrent_fragment_downloads':2, 'retries':3,'fragment_retries':3, 'noprogress':False}
    with yt_dlp.YoutubeDL(opts) as dlp:
        dlp.download([url])
    found = [p for p in folder.glob('scan_v6.*')
             if p.suffix.lower() in ('.mp4','.mkv','.webm') and p.stat().st_size>100000]
    valid = []
    for candidate in found:
        try:
            duration, *_ = probe(candidate)
            if duration >= 15:
                valid.append((duration, candidate))
        except Exception:
            continue
    if not valid:
        raise RuntimeError('Falha: arquivo de analise nao foi baixado.')
    return sorted(valid, key=lambda item: item[1].name)[0][1]


def download_section(url, folder, start, end, quality, tag):
    prefix = folder/f'fonte_{tag}'
    for file in folder.glob(prefix.name+'.*'):
        if file.suffix.lower() in ('.mp4','.mkv','.webm') and file.stat().st_size > 100000:
            return file
    from yt_dlp import YoutubeDL
    # Download remoto por tempo. O corte corresponde a segundos inteiros;
    section = f'*{seconds(math.floor(start))}-{seconds(math.ceil(end))}'
    # O comando usa a opcao oficial --download-sections; falhas geram fallback.
    command = [sys.executable,'-m','yt_dlp','--no-playlist','--no-progress',
               '--force-keyframes-at-cuts','--download-sections',section,
               '-f',f'bestvideo[height<={quality}]+bestaudio/best[height<={quality}]/best',
               '--merge-output-format','mp4','-o',str(prefix)+'.%(ext)s',url]
    log = folder/f'yt_dlp_{tag}.log'
    res = run(command,log_path=log,check=False)
    files = [f for f in folder.glob(prefix.name+'.*')
             if f.suffix.lower() in ('.mp4','.mkv','.webm') and f.stat().st_size>100000]
    if res.returncode or not files:
        say(f'Download alta qualidade falhou para {tag}; usando video de analise. Log: {log}','AVISO')
        return None
    return sorted(files)[0]


def prepare_local_section(src, start, end, output):
    # Para arquivo local, corte preciso durante decodificacao sem limitar stream-copy ao keyframe.
    duration = max(1.0,end-start)
    args = ['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',
            '-ss',str(start),'-i',str(src),'-t',str(duration),
            '-map','0:v:0','-map','0:a:0?', '-c:v','libx264','-preset','ultrafast','-crf','19',
            '-c:a','aac','-b:a','128k',str(output)]
    run(args)
    return output


def render_clip(raw_src, out_path, cfg):
    dur,w,h,audio = probe(raw_src)
    if dur < 8:
        raise RuntimeError('Trecho curto/incompleto, confira download.')
    wc = cfg['webcam_canto_superior_esquerdo']
    x,y,ww,hh = map(float,wc)
    if not (0 <= x < 1 and 0 <= y < 1 and .08 <= ww <= 1-x and .08 <= hh <= 1-y):
        raise ValueError('webcam_canto_superior_esquerdo invalido no config.json')
    fps = int(cfg['fps_saida']); crf = int(cfg['crf_saida'])
    banner_len = float(cfg['banner_segundos'])
    fade = .35
    offset = max(.1,dur-fade)
    length = dur+banner_len
    # Crop passa por truncamento a pixels pares, evitando erro de chroma 4:2:0.
    vw = max(2,2*int(w*ww/2)); vh = max(2,2*int(h*hh/2))
    vx = min(w-vw,2*int(w*x/2)); vy = min(h-vh,2*int(h*y/2))
    if not (vw>10 and vh>10):
        raise RuntimeError('ROI webcam muito pequena')
    # Gameplay central: preserva altura, recorta laterais para preencher vertical.
    if w / h >= 1080 / 1340:
        crop_w, crop_h = max(2,2*int(h*(1080/1340)/2)),h
    else:
        crop_w,crop_h=w,max(2,2*int(w*(1340/1080)/2))
    gx = max(0,2*int((w-crop_w)/4)); gy = max(0,2*int((h-crop_h)/4))
    game_v = (f'[0:v]split=2[bgsrc][fgsrc];'
              f'[bgsrc]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,'
              f'boxblur=20:2[bg];'
              f'[fgsrc]scale=1080:1920:force_original_aspect_ratio=decrease[fg];'
              f'[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps={fps},format=yuv420p,'
              f'settb=expr=1/{fps},setpts=N,fade=t=out:st={offset:.3f}:d={fade}[game];'
              f'[1:v]scale=1080:1920:force_original_aspect_ratio=decrease,'
              f'pad=1080:1920:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps},'
              f'trim=duration={banner_len:.3f},format=yuv420p,'
              f'settb=expr=1/{fps},setpts=N,fade=t=in:st=0:d={fade}[outro];'
              '[game][outro]concat=n=2:v=1:a=0[v];')
    if audio:
        audio_filter = (f'[0:a]aresample=async=1:first_pts=0,'
                        f'afade=t=out:st={offset:.3f}:d={fade},apad=whole_dur={length:.3f}[a]')
        inputs = ['-i',str(raw_src)]
    else:
        # Criar silencio como fonte separada para videos sem faixa de audio.
        audio_filter = f'[2:a]atrim=duration={length:.3f},asetpts=PTS-STARTPTS[a]'
        inputs = ['-i',str(raw_src)]
    command = ['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',*inputs,
               '-loop','1','-framerate',str(fps),'-t',str(banner_len+.7),'-i',str(BANNER)]
    if not audio:
        command += ['-f','lavfi','-t',str(length),'-i','anullsrc=r=48000:cl=stereo']
    command += ['-filter_complex',game_v+audio_filter,
                '-map','[v]','-map','[a]','-t',f'{length:.3f}',
                '-c:v','libx264','-preset',str(cfg['preset_saida']),'-crf',str(crf),
                '-pix_fmt','yuv420p','-r',str(fps),'-c:a','aac','-b:a','160k',
                '-movflags','+faststart','-threads','4',str(out_path)]
    log = out_path.with_suffix('.render.log')
    res = run(command,log_path=log,check=False)
    if res.returncode or not out_path.exists() or out_path.stat().st_size<30000:
        raise RuntimeError(f'Erro renderizando; consulte {log}')
    out_dur,_,_,_ = probe(out_path)
    if abs(out_dur-length) > 2.0:
        raise RuntimeError(f'Render incompleto: esperado {length:.1f}s, obtido {out_dur:.1f}s; log: {log}')
    return out_dur


def thumbnail(src, dst):
    dur,*_ = probe(src)
    t = max(0,min(10,dur/3))
    run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y',
         '-ss',str(t),'-i',str(src),'-frames:v','1','-q:v','3',str(dst)],check=False)


def html_report(folder, approved, review, backlog, rejected, audio_candidates_list, note):
    def card(row, is_review=False):
        f = row.get('arquivo','')
        path = Path(f) if f else None
        anchor = f'<a href="{path.as_uri()}">Abrir MP4</a>' if path and path.exists() else ''
        picture = Path(row.get('thumb','')) if row.get('thumb') else None
        image = f'<img src="{picture.as_uri()}"/>' if picture and picture.exists() else ''
        return (f'<article>{image}<div><h3>{html.escape(row["tipo"])} - {seconds(row["instante"])}</h3>'
                f'<p>{html.escape(row["motivo"])} · Combate {row["combate"]}/100</p>'
                f'<p>Fonte {seconds(row["inicio"])} → {seconds(row["fim"])} · Kills {row["kills"]}</p>'
                f'<small>OCR: {html.escape(row["ocr"][:150])}</small><p>{anchor}</p></div></article>')
    blocks = ''.join(card(x) for x in approved) or '<p>Nenhum clipe validado. Veja a revisao e evidencias.</p>'
    other = ''.join(card(x,True) for x in review+backlog) or '<p>Nenhum evento pendente.</p>'
    audios = ''.join(f'<li>{seconds(t)} - atividade {s:.0f}/100 (NAO confirmado como kill)</li>'
                     for s,t in audio_candidates_list[:35])
    page = '''<!doctype html><html lang="pt-br"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Jamal V6 - Revisao de clipes</title><style>body{font:16px system-ui;background:#090e1a;color:#e5e9f3;max-width:1100px;margin:auto;padding:24px}
    h1,h2{color:#3cf6fa}article{display:flex;gap:22px;margin:12px 0;background:#17213a;border:1px solid #354d6a;border-radius:14px;padding:14px}
    article img{width:105px;height:185px;object-fit:cover;border-radius:8px}article div{min-width:0}p{line-height:1.5}
    a{color:#71f8e7;font-weight:bold}small{color:#b7c1d7}details{margin:24px 0}li{padding:3px}</style>
    <h1>⚡ JAMAL V6 · Clipes com eventos identificados</h1><p>O robô <b>não</b> confirma kills apenas com áudio.
    Confirme manualmente os resultados: o OCR pode falhar em HUDs diferentes.</p>'''
    page += '<p>'+html.escape(note)+'</p>'
    page += '<h2>Clipes exportados</h2>'+blocks
    page += '<h2>Eventos para revisão / limite atingido</h2>'+other
    page += '<details><summary>Momentos de áudio intenso não confirmados ('+str(len(audio_candidates_list))+')</summary><ul>'+audios+'</ul></details>'
    page += '<p>As capturas usadas como evidência estão na pasta <b>evidencias</b>. A falta de eventos pode ser causada por texto em idioma/posição diferente.</p></html>'
    (folder/'Catalogo_Jamal_V6.html').write_text(page,encoding='utf-8')
    say(f'Catalogo: {folder/"Catalogo_Jamal_V6.html"}')


def process_one(name, url_or_file, base, cfg, review_only=False):
    folder = base/name
    folder.mkdir(parents=True,exist_ok=True)
    is_url = re.match(r'^https?://',str(url_or_file),re.I) is not None
    say(f'=== Processando {name} ===')
    tools_ok(need_ytdlp=is_url)
    if not BANNER.is_file():
        raise RuntimeError(f'Banner original nao encontrado: {BANNER} (extraia o ZIP inteiro)')
    if is_url:
        src = download_low_res(str(url_or_file),folder,int(cfg['qualidade_analise']))
    else:
        src = Path(url_or_file).resolve()
        if not src.is_file():
            raise FileNotFoundError(f'Video local nao localizado: {src}')
    dur,_,_,has_audio = probe(src)
    say(f'Arquivo para analise: {src} | {seconds(dur)}')
    # O som fica preservado no MP4; nao precisa ser analisado para confirmar eventos.
    db=np.zeros(math.ceil(dur),dtype=np.float32)
    flux=np.zeros(math.ceil(dur),dtype=np.float32)
    events, audio_top = scan_events(src,dur,db,flux,folder,cfg)
    auto, review, backlog = build_clips(events,dur,cfg)
    say(f'Resultado OCR: {len(events)} eventos · {len(auto)} aprovados · {len(review)} para revisao')
    (folder/'eventos_detectados.json').write_text(json.dumps({
        'versao':VERSION,'arquivo_fonte':str(src),'duracao':dur,'eventos':[asdict(e) for e in events],
        'aprovados':auto,'revisao':review,'excedentes':backlog,
        'audio_so_para_revisao':[{'score':s,'segundo':t} for s,t in audio_top],
    },ensure_ascii=False,indent=2),encoding='utf-8')
    if not review_only:
        for idx,row in enumerate(auto,1):
            base_name = f'LOCAL9_{name}_{idx:02d}_{row["tipo"]}_{int(row["instante"]):06d}'
            raw = folder/f'{base_name}_raw.mp4'
            out = folder/f'{base_name}_TikTok.mp4'
            if out.exists() and out.stat().st_size>50000:
                say(f'Ja renderizado, pulando: {out.name}')
            else:
                try:
                    start,end = row['inicio'],row['fim']
                    if is_url:
                        secfile = download_section(str(url_or_file),folder,start,end,
                                                   cfg['qualidade_render'],base_name)
                        if secfile is not None:
                            raw = secfile
                        else:
                            say('Fallback: render usando copia de analise; a qualidade pode ser inferior.','AVISO')
                            prepare_local_section(src,start,end,raw)
                    else:
                        prepare_local_section(src,start,end,raw)
                    say(f'Renderizando {row["tipo"]} {seconds(row["instante"])}...')
                    render_clip(raw,out,cfg)
                    if not cfg['manter_trechos_baixados'] and raw.is_file():
                        raw.unlink()
                except Exception as e:
                    say(f'Falha no clipe {base_name}: {e}','ERRO')
                    row['erro'] = str(e)
                    continue
            row['arquivo'] = str(out.resolve())
            row['thumb'] = str((folder/f'{base_name}_thumb.jpg').resolve())
            if not Path(row['thumb']).exists():
                thumbnail(out,Path(row['thumb']))
    with (folder/'relatorio_clipes.csv').open('w',encoding='utf-8-sig',newline='') as f:
        fieldnames = ['tipo','instante','inicio','fim','kills','combate','motivo','ocr','arquivo','erro']
        writer = csv.DictWriter(f,fieldnames=fieldnames,extrasaction='ignore',delimiter=';')
        writer.writeheader()
        for row in auto+review+backlog:
            writer.writerow(row)
    html_report(folder,auto,review,backlog,[],audio_top,
                f'Fonte: {src.name} · Duracao: {seconds(dur)} · {len(events)} eventos de texto encontrados')
    return sum(bool(row.get('arquivo')) for row in auto) if not review_only else len(auto)


import detector_v8
import detector_local

def scan_events(src, duration, db, flux, folder, cfg):
    return detector_local.scan(sys.modules[__name__],src,duration,db,flux,folder,cfg)

def build_clips(events,duration,cfg):
    return detector_local.clips(sys.modules[__name__],events,duration,cfg)

def manual_cuts(name, source, base, cfg):
    folder=base/name;folder.mkdir(parents=True,exist_ok=True)
    remote=bool(re.match(r'^https?://',str(source),re.I))
    for tool in ('ffmpeg','ffprobe'):
        if not shutil.which(tool):raise RuntimeError(f'Falta {tool}')
    if not BANNER.is_file():raise RuntimeError('Banner original ausente; extraia o ZIP inteiro.')
    count=0
    for start,end in detector_v8.parse_ranges(cfg['cortes']):
        tag='MANUAL_'+hashlib.sha256(f'{source}|{start}|{end}'.encode()).hexdigest()[:12]
        if remote:
            raw=download_section(source,folder,start,end,cfg['qualidade_render'],tag)
            if raw is None:raise RuntimeError('Download do corte falhou. Consulte o log; nenhum download integral sera iniciado.')
        else:
            src=Path(source).expanduser().resolve()
            duration,*_=probe(src)
            if end>duration:raise ValueError('Fim do corte ultrapassa o video')
            raw=prepare_local_section(src,start,end,folder/f'{tag}_raw.mp4')
        out=folder/f'{tag}_TikTok.mp4'
        say(f'Exportando horario escolhido {seconds(start)} a {seconds(end)} com banner...')
        render_clip(raw,out,cfg)
        count+=1
    return count


def cli(argv=None):
    ap = argparse.ArgumentParser(description='Jamal Local - detector gratuito por contador pessoal e cortes automaticos')
    selection = ap.add_mutually_exclusive_group()
    selection.add_argument('--live',choices=['1','2','3','ambas','todas'])
    selection.add_argument('--arquivo',help='MP4/MKV/WebM local para analise')
    selection.add_argument('--url',help='URL publica de outra VOD do Kick')
    ap.add_argument('--cortes',help='Horarios exatos: 00:10:00-00:10:35,00:20:00-00:20:40; ignora OCR e baixa so os cortes')
    ap.add_argument('--amostra-minutos',type=float,help='Limita a varredura para testar o detector sem percorrer a live inteira')
    ap.add_argument('--revisar',action='store_true',help='Somente analise: sem download de trechos finais')
    ap.add_argument('--saida',help='Pasta de saida. Padrao: Area de Trabalho/Clipes_Jamal_TikTok')
    ap.add_argument('--max-clipes',type=int,help='Sobrescreve limite de clipes por live')
    args = ap.parse_args(argv)
    cfg = read_config()
    if args.cortes:
        try: detector_v8.parse_ranges(args.cortes)
        except ValueError as e: ap.error(str(e))
        if args.revisar: ap.error('--cortes nao pode ser combinado com --revisar')
        cfg['cortes']=args.cortes
    if args.amostra_minutos is not None:
        if not 0 < args.amostra_minutos <= 600:
            ap.error('--amostra-minutos deve estar entre 0 e 600')
        cfg['amostra_minutos'] = args.amostra_minutos
    if args.max_clipes is not None:
        if not 1 <= args.max_clipes <= 30:
            ap.error('--max-clipes deve estar entre 1 e 30')
        cfg['max_clipes_por_live'] = args.max_clipes
    default_base = Path.home()/'Desktop'/'Clipes_Jamal_TikTok'
    base = Path(args.saida).expanduser().resolve() if args.saida else default_base
    base.mkdir(parents=True,exist_ok=True)
    if args.arquivo:
        work = [('Video_Local',args.arquivo)]
    elif args.url:
        work = [('Live_URL_'+hashlib.sha256(args.url.encode()).hexdigest()[:8],args.url)]
    else:
        choice = args.live
        if choice is None:
            print('\nJAMAL LOCAL - SELECAO E EDICAO AUTOMATICAS')
            print('[1] Live 1  [2] Live 2  [3] Live 3 (nova)  [4] Video local  [5] Outra URL  [6] Todas')
            choice = input('Escolha [1]: ').strip() or '1'
        if choice in ('todas','6'):
            work = sorted(VODS.items())
        elif choice == 'ambas':
            work = [(k,v) for k,v in sorted(VODS.items()) if k != 'Live_03']
        elif choice == '4':
            work = [('Video_Local',input('Caminho do MP4/MKV: ').strip(' \"'))]
        elif choice == '5':
            custom_url = input('URL completa: ').strip()
            work = [('Live_URL_'+hashlib.sha256(custom_url.encode()).hexdigest()[:8],custom_url)]
        elif choice in ('1','2','3'):
            work = [(f'Live_0{choice}',VODS[f'Live_0{choice}'])]
        else:
            ap.error('Opcao nao reconhecida.')
    failures = 0
    for name, source in work:
        try:
            count = manual_cuts(name,source,base,cfg) if cfg.get('cortes') else process_one(name,source,base,cfg,args.revisar)
            say(f'{name}: {count} ' + ('clipes identificados para revisao.' if args.revisar else 'MP4 exportados.'))
        except KeyboardInterrupt:
            say('Interrompido pelo usuario. Arquivos salvos permanecem.','AVISO')
            return 130
        except Exception as exc:
            say(f'{name}: {exc}','ERRO')
            failures += 1
    say(f'Finalizado. Pasta: {base}')
    return 1 if failures else 0

if __name__ == '__main__':
    sys.exit(cli())
