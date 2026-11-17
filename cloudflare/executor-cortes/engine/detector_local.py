"""Motor local gratuito para nuvem — V13: leitura HUD2 do pacote Live5.
Filtros conservadores de partida, morte e modo espectador:
1. Máquina de Estados da Partida (PRE_MATCH -> ALIVE -> DEAD_SPECTATING):
   - Avisos explícitos de morte ou espectador ativam DEAD_SPECTATING. Saltos do contador ativam COUNTER_UNCERTAIN e não comprovam morte nem abates.
   - Enquanto estiver em DEAD_SPECTATING, NENHUMA kill ou vitória da pessoa que você está telando é aceita. A trava só é liberada quando uma NOVA partida começa (contador volta para 0 após passar pelo lobby/ônibus).
2. Corte de Pré-Partida (Lobby / Ilha de Aquecimento / Ônibus de Batalha):
   - Detecta textos de Lobby, Ilha de Espera ("AGUARDANDO JOGADORES", "ÔNIBUS DE BATALHA", "PARTIDA COMEÇA EM", "JOGAR", "PRONTO") e registra o segundo exato em que a partida realmente começou (match_start_sec).
   - Se uma kill acontecer logo no começo da queda, o início do corte (start) é travado em match_start_sec para NUNCA incluir lobby, tela de carregamento ou ilha de espera no começo do vídeo.
"""
import os
os.environ["ORT_DISABLE_TELEMETRY"]="1"
import gc,hashlib,json,time,difflib,re
from pathlib import Path
import cv2
import numpy as np
import onnxruntime
onnxruntime.disable_telemetry_events()
from rapidocr import RapidOCR
from detector_v8 import classify,clips as base_clips

# Palavras-chave que indicam que a partida ainda NÃO começou (Lobby / Ilha de Aquecimento / Ônibus)
PRE_MATCH_KEYWORDS=(
    'AGUARDANDO JOGADORES','WAITING FOR PLAYERS','ONIBUS DE BATALHA','BATTLE BUS',
    'PARTIDA COMECA EM','MATCH STARTS IN','LOJA DE ITENS','ITEM SHOP',
    'PASSE DE BATALHA','BATTLE PASS','VESTIARIO','LOCKER','SELECIONAR MODO',
    'CARREGANDO','LOADING','CONECTANDO'
)

# Palavras-chave que indicam que o jogador MORREU ou está TELANDO outra pessoa (Modo Espectador)
SPECTATOR_OR_DEAD_KEYWORDS=(
    'MODO ESPECTADOR','ESPECTADOR','SPECTATING','ASSISTINDO','OBSERVANDO','WATCHING',
    'VOCE FOI ELIMINADO','FOI ELIMINADO','YOU WERE ELIMINATED','ELIMINATED BY',
    'ELIMINOU VOCE','COLOCACAO','YOU PLACED','VOLTAR AO LOBBY','RETURN TO LOBBY',
    'PROXIMO JOGADOR','NEXT PLAYER','JOGADOR ANTERIOR','PREVIOUS PLAYER',
    'DENUNCIAR JOGADOR','REPORT PLAYER','SAIR DA PARTIDA','LEAVE MATCH',
    'PREPARAR SE','READY UP','JOGAR NOVAMENTE','PLAY AGAIN'
)


def skull_matches(mask, template):
    """Tolera o arredondamento do HUD reduzido sem relaxar os dois limiares."""
    height,width=template.shape
    for dy in range(-3,4):
        for dx in range(-3,4):
            shifted=cv2.warpAffine(mask.astype(np.uint8),
                np.float32([[1,0,dx],[0,1,dy]]),(width,height),
                flags=cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT,borderValue=0)>0
            overlap=float(np.logical_and(shifted,template).sum())
            if (overlap/max(1,float(template.sum()))>=.68
                    and overlap/max(1,float(shifted.sum()))>=.42
                    and overlap/max(1,float(np.logical_or(shifted,template).sum()))>=.65):
                return True
    return False


class Reader:
    def __init__(self):
        threads=max(1,min(2,int(os.environ.get('JAMAL_OCR_THREADS','1'))))
        self.engine=RapidOCR(params={
            'EngineConfig.onnxruntime.intra_op_num_threads':threads,
            'EngineConfig.onnxruntime.inter_op_num_threads':1,
            'Global.use_cls':False,'Global.log_level':'error',
            'Det.limit_type':'max','Det.limit_side_len':640})
        self.skull=np.load(Path(__file__).with_name('hud_skull_mask.npy'),allow_pickle=False)
        self.templates=[np.asarray(t,dtype=np.uint8) for t in [[[0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 0], [0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0], [255, 0, 0, 255, 255, 255, 255, 255, 255, 255, 0, 255, 255], [255, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 255, 255], [255, 0, 0, 0, 0, 255, 255, 0, 0, 0, 0, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0], [0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0], [0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0], [0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0], [0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], [[0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0, 0], [0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0], [0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0], [0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0], [0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0], [0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 0], [0, 0, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 255, 255, 255, 0, 0, 0, 0, 0], [0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], [255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0], [0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 0, 0]]]]
        self._prev_counter_crop=None
        self._prev_counter_val=None
        self._prev_win_crop=None
        self._prev_win_res=[]
        self._diff_threshold=float(os.environ.get('JAMAL_OCR_DIFF_THRESHOLD','2.0'))

    def read(self,frame,roi,cache_key=None):
        h,w=frame.shape[:2];x,y,r,b=roi
        crop=frame[int(y*h):int(b*h),int(x*w):int(r*w)]
        if crop.size==0:return []
        if cache_key=='win' and self._prev_win_crop is not None and crop.shape==self._prev_win_crop.shape:
            diff=float(np.mean(np.abs(crop.astype(np.int16)-self._prev_win_crop.astype(np.int16))))
            if diff<self._diff_threshold:
                return self._prev_win_res
        out=self.engine(crop)
        res=[(str(t),float(s)) for t,s in zip(out.txts or (),out.scores or ()) if float(s)>=.68]
        if cache_key=='win':
            self._prev_win_crop=crop.copy()
            self._prev_win_res=res
        return res

    def line(self, crop):
        if not crop.size:
            return '', 0.
        out = self.engine(crop, use_det=False, use_cls=False)
        if not out.txts:
            return '', 0.
        return str(out.txts[0]), float(out.scores[0])

    def icon_scores(self, frame):
        # Todas as coordenadas pertencem a um HUD normalizado de 1280x720.
        im = cv2.resize(frame, (1280, 720)) if frame.shape[:2] != (720, 1280) else frame
        hsv = cv2.cvtColor(im[20:48, 1057:1081], cv2.COLOR_BGR2HSV)
        mask = cv2.inRange(hsv, (0, 0, 150), (180, 115, 255))
        return tuple(float(cv2.matchTemplate(mask, t, cv2.TM_CCOEFF_NORMED).max()) for t in self.templates)

    def state(self, frame, scores, check_text=True):
        skull, person = scores
        if person >= .62 and person - skull >= .1:
            return 'ESPECTADOR_ICONE'
        if not check_text:
            return ''
        h, w = frame.shape[:2]
        for roi in ((.42, 0, .59, .045), (.4, .12, .62, .18)):
            x, y, r, b = roi
            text, confidence = self.line(frame[int(y*h):int(b*h), int(x*w):int(r*w)])
            text = text.upper()
            if confidence >= .7 and any(term in text for term in (
                'ESPECTADOR', 'SPECTATING', 'AGUARDANDO JOGADORES',
                'WAITING FOR PLAYERS', 'ELIMINADO POR', 'ELIMINATED BY')):
                return text
        return ''

    def counter(self, frame, roi, scores=None):
        skull, person = self.icon_scores(frame) if scores is None else scores
        if skull < .55 or skull - person < .1:
            return None
        h, w = frame.shape[:2]
        x, y, r, b = roi
        crop = frame[int(y*h):int(b*h), int(x*w):int(r*w)]
        if not crop.size:
            return None
        enlarged = cv2.resize(crop, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
        text, confidence = self.line(enlarged)
        text = text.strip()
        # O/o sao a grafia visual do zero neste recorte numerico junto a caveira.
        if text in ('O', 'o'):
            text = '0'
        if re.fullmatch(r'[0-9]{1,2}', text) and confidence >= .78 and int(text) <= 50:
            return int(text)
        gray = cv2.cvtColor(enlarged, cv2.COLOR_BGR2GRAY)
        mask = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
        text, confidence = self.line(cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR))
        text = text.strip()
        if text in ('O', 'o'):
            text = '0'
        if re.fullmatch(r'[0-9]{1,2}', text) and confidence >= .86 and int(text) <= 50:
            return int(text)
        return None


def smart_combat_start(instant, default_start, db, flux, match_floor=0.0):
    """Preserve requested context unless audio provides an earlier action cue."""
    safe_floor=max(0.0,float(match_floor))
    base_start=max(safe_floor,float(default_start))
    if db is None or len(db)<20:
        return round(base_start,2)
    # The cloud runner intentionally supplies zero arrays (audio disabled).
    # That is no evidence to shorten the user's requested pre-roll to 14 s.
    if not np.any(db):
        return round(base_start,2)
    lo=max(int(round(safe_floor)),int(round(base_start)))
    hi=max(lo+1,min(len(db)-1,int(round(instant))-2))
    if hi<=lo+4:
        return round(base_start,2)
    window_db=db[lo:hi]
    baseline=float(np.percentile(db[max(0,lo-40):min(len(db),hi+20)],50))
    active_indices=np.where(window_db>=baseline+3.2)[0]
    if len(active_indices)>=2:
        first_active_sec=lo+int(active_indices[0])
        return round(max(safe_floor,base_start,min(instant-8.0,first_active_sec-2.5)),2)
    return round(max(safe_floor,base_start,instant-14.0),2)


def clips(j,events,duration,cfg):
    min_single_combat=float(cfg.get('limite_combate_para_kill_unica',32.0))
    filtered_events=[]
    sorted_ev=sorted(events,key=lambda e:e.sec)
    for ev in sorted_ev:
        if ev.kind in ('VITORIA','DERRUBADA'):
            filtered_events.append(ev)
            continue
        has_neighbor=any(
            other is not ev and other.kind=='ELIMINACAO' and abs(other.sec-ev.sec)<=28.0
            for other in sorted_ev
        )
        has_hud_text='CONTADOR PESSOAL' not in ev.ocr
        # Uma subida do contador pessoal confirmada em três quadros só é
        # registrada quando a máquina de estados já confirmou partida ativa.
        # Não descarte esse evento por score de áudio: no worker o áudio foi
        # removido para reduzir CPU e não serve como prova do abate.
        counter_confirmed='CONTADOR PESSOAL' in ev.ocr
        if has_neighbor or has_hud_text or counter_confirmed or ev.combat>=min_single_combat:
            filtered_events.append(ev)
        else:
            j.say(f'[DESCARTADO POR BAIXA AÇÃO] {j.seconds(ev.sec)} | kill isolada sem combate ({ev.combat:.1f} < {min_single_combat:.0f})')

    source_events=filtered_events
    auto,review,extra=base_clips(j,source_events,duration,cfg)
    # Mapa de limites de partida (match_start_sec e death_sec) embutidos no texto OCR ou metadados
    match_floors={}
    for ev in source_ev_with_meta(source_events):
        match_floors[round(ev['sec'],2)]=ev.get('match_floor',0.0)

    for row in auto+review+extra:
        lead=28.0 if row['tipo']=='VITORIA' else 18.0 if row['kills']>=2 else 14.0
        tail=10.0 if row['tipo']=='VITORIA' else 7.0 if row['kills']>=2 else 5.5
        first_event_sec=max(0.0,float(row['inicio'])+(25.0 if row['tipo']=='VITORIA' else 14.0))
        last_event_sec=float(row['instante'])
        floor=match_floors.get(round(last_event_sec,2),0.0)
        row['match_floor']=floor
        row['inicio']=round(max(floor,first_event_sec-lead),2)
        row['fim']=round(min(duration,last_event_sec+tail),2)
        row['motivo']=(
            'Vitória Royale confirmada (jogador vivo)'
            if row['tipo']=='VITORIA'
            else f"Derrubada confirmada em partida ativa ({row.get('derrubadas',1)}); eliminações: {row['kills']}"
            if row['tipo']=='DERRUBADA'
            else f"Multikill ({row['kills']} abates rápidos em partida ativa)"
            if row['kills']>=2
            else f"Abate confirmado em partida ativa ({row['combate']:.0f}/100)"
        )
    return auto,review,extra


def source_ev_with_meta(events):
    out=[]
    for e in events:
        m=re.search(r'\[FLOOR:(\d+(?:\.\d+)?)\]',e.ocr or '')
        floor=float(m.group(1)) if m else 0.0
        out.append({'sec':e.sec,'match_floor':floor})
    return out


def scan(j,src,duration,db,flux,folder,cfg):
    interval=float(cfg.get('intervalo_local_seg',1))
    if not .25<=interval<=3:raise ValueError('intervalo_local_seg deve estar entre .25 e 3')
    limit=min(duration,float(cfg.get('amostra_minutos',duration/60))*60)
    skip_initial=float(cfg.get('pular_primeiros_segundos_audio',60)) if duration>300 else 0.0
    rois={
        'status_top':[.26,0,.86,.19],
        'status_bottom':[.01,.70,.96,.98],
        'kill':[.24,.56,.82,.87],
        'win':[.18,.06,.86,.42],
        'counter':cfg.get('contador_pessoal',[.802,.025,.825,.065])
    }
    stamp={'v':'13.1-hud2-confirm-spectator-icon','path':str(src.resolve()),'size':src.stat().st_size,'mtime':src.stat().st_mtime_ns,'interval':interval,'limit':limit,'rois':rois,'width':cfg['largura_scan']}
    signature=hashlib.sha256(json.dumps(stamp,sort_keys=True).encode()).hexdigest()[:12]
    journal=folder/f'local_{signature}.jsonl';donefile=folder/f'local_{signature}_concluido.json'
    evidence=folder/'evidencias_local';evidence.mkdir(exist_ok=True)
    cache={}
    if journal.exists():
        for line in journal.read_text(encoding='utf-8').splitlines():
            try:r=json.loads(line);cache[r['i']]=r
            except (ValueError,KeyError):pass

    events=[];pending=[];confirmed=[];last_log=0;state_samples=[]
    # Máquina de estados da partida:
    # 'PRE_MATCH' (Lobby/Ilha/Ônibus) -> 'ALIVE' (Jogando vivo) -> 'DEAD_SPECTATING' (Morto/Telando alguém)
    match_state='PRE_MATCH'
    match_start_sec=skip_initial
    spectating_since=-1.0
    pre_match_until=skip_initial
    base=None;candidate=None;candidate_sec=None;streak=0;last_count_sec=-1
    zero_streak=0;missing_since=-1;last_kill_confirmed_sec=-999
    icon_spectator_votes=[]

    def consume_event(row):
        nonlocal match_state,match_start_sec,spectating_since,pre_match_until
        nonlocal pending,base,candidate,candidate_sec,streak,last_count_sec,zero_streak,missing_since,last_kill_confirmed_sec
        sec=row['sec']
        if sec<skip_initial:
            return

        is_pre_match=row.get('pre_match',False)
        is_spectating=row.get('spectating',False)
        value=row.get('counter')

        # 1. Se detectou Lobby / Ilha de Aquecimento / Ônibus de Batalha:
        if is_pre_match:
            match_state='PRE_MATCH'
            pre_match_until=sec+12.0
            match_start_sec=sec+12.0
            pending=[];base=None;candidate=None;streak=0;zero_streak=0
            return

        # 2. Se detectou Morte ou Modo Espectador ("ASSISTINDO", "FOI ELIMINADO", "PROXIMO JOGADOR", etc.):
        if is_spectating and row.get('status')=='ESPECTADOR_ICONE':
            # A lone template match must not latch DEAD_SPECTATING for a match.
            # Block this frame immediately; require independent nearby samples
            # before making the spectator state persistent.
            icon_spectator_votes[:]=[t for t in icon_spectator_votes if 0<sec-t<=6.0]
            icon_spectator_votes.append(sec)
            if len(icon_spectator_votes)<3:
                pending=[];candidate=None;streak=0;zero_streak=0
                return
        else:
            icon_spectator_votes.clear()
        if is_spectating:
            if match_state!='DEAD_SPECTATING':
                j.say(f'[MODO ESPECTADOR / MORTE DETECTADO] {j.seconds(sec)} — Travando leituras até a próxima partida.')
            match_state='DEAD_SPECTATING'
            spectating_since=sec
            pending=[];candidate=None;streak=0;zero_streak=0
            # Pending notices are cleared above. Already confirmed own results
            # remain valid even if the player dies immediately afterwards.
            return

        # A counter jump is uncertainty, not proof of death. Recover only the
        # previous baseline after three matching readings, even after a long OCR gap.
        # An expired recovery window must not become a permanent lock. Explicit
        # death/spectator evidence is handled first and never uses this path.
        if match_state=='COUNTER_UNCERTAIN':
            if value==base:
                streak+=1
                if streak<3:return
                match_state='ALIVE';candidate=base;candidate_sec=sec;streak=0
                j.say(f'[CONTADOR RECUPERADO] {j.seconds(sec)} — Base anterior confirmada; salto ignorado.')
            elif value==0 and sec-spectating_since>=15.0:
                zero_streak+=1
                if zero_streak<max(8,int(round(12.0/interval))):return
                match_state='ALIVE';match_start_sec=sec;base=0;candidate=0
                streak=0;zero_streak=0;missing_since=-1
            else:
                streak=0;zero_streak=0
                return

        # 3. Se estava MORTO / TELANDO (DEAD_SPECTATING), NUNCA aceita kills de quem está sendo telado!
        # Só sai do estado DEAD_SPECTATING quando uma NOVA partida começa:
        # (a) HUD sumiu na tela de loading por >= 15s e depois o contador voltou para 0, OU
        # (b) Contador ficou cravado em 0 por >= 12 amostras seguidas sem texto de espectador.
        if match_state=='DEAD_SPECTATING':
            if value is None:
                if missing_since<0:missing_since=sec
            elif value==0 and sec-spectating_since>=15.0:
                zero_streak+=1
                if zero_streak>=max(8,int(round(12.0/interval))):
                    match_state='ALIVE'
                    match_start_sec=sec
                    base=0;candidate=0;streak=0;zero_streak=0;missing_since=-1
                    j.say(f'[NOVA PARTIDA INICIADA] {j.seconds(sec)} — Destravando detector (contador 0 confirmado).')
            else:
                zero_streak=0
            return

        # 4. Se ainda está na janela de segurança pós-Lobby/Ônibus:
        if sec<=pre_match_until:
            if value==0:
                base=0
                match_state='ALIVE'
            return

        # 5. Processamento do Contador Pessoal durante partida ativa:
        if value is None:
            if missing_since<0:missing_since=sec
            # Se o HUD sumiu por >= 22s (tela de loading entre partidas), volta para PRE_MATCH
            if sec-missing_since>=22.0:
                match_state='PRE_MATCH'
                match_start_sec=sec
                base=None;candidate=None;streak=0;zero_streak=0
            elif last_count_sec>=0 and sec-last_count_sec>6.0:
                candidate=None;candidate_sec=None;streak=0
        else:
            missing_since=-1
            if last_count_sec>=0 and sec-last_count_sec>6.0:
                candidate=None;streak=0
            last_count_sec=sec

            if base is not None and value<base:
                if value==0:
                    zero_streak+=1
                    # Se o contador voltou para 0 de forma contínua, uma nova partida começou!
                    if zero_streak>=max(8,int(round(12.0/interval))):
                        match_state='ALIVE'
                        match_start_sec=sec-(zero_streak*interval)
                        base=0;candidate=0;streak=0;zero_streak=0
                        j.say(f'[NOVA PARTIDA DETECTADA] {j.seconds(sec)} — Início da partida cravado em {j.seconds(match_start_sec)}.')
                else:
                    # Leitura menor que a base no meio da partida = erro momentâneo de OCR; ignora!
                    candidate=None;streak=0
            else:
                zero_streak=0
                if candidate_sec is not None and sec-candidate_sec>6.0:
                    candidate=None;streak=0
                if value==candidate:
                    streak+=1
                else:
                    candidate=value;streak=1;candidate_sec=sec

                if streak>=3:
                    if base is None:
                        base=value
                        match_state='ALIVE'
                        if value==0:
                            match_start_sec=max(match_start_sec,candidate_sec)
                    else:
                        delta=value-base
                        combat=j.activity_at(candidate_sec,db,flux)
                        if delta in (1,2) and candidate_sec-last_kill_confirmed_sec>=4.0:
                            floor_tag=f' [FLOOR:{match_start_sec:.1f}]'
                            if delta==1:
                                events.append(j.Event(candidate_sec,'ELIMINACAO',f'CONTADOR PESSOAL {base} -> {value}{floor_tag}',combat,row.get('evidence','')))
                                j.say(f'[ABATE CONFIRMADO] {j.seconds(candidate_sec)} | contador {base} -> {value} | ação {combat:.0f}/100')
                            elif delta==2:
                                for kill in range(1,3):
                                    events.append(j.Event(candidate_sec,'ELIMINACAO',f'CONTADOR PESSOAL {base} -> {value} ({kill}/2){floor_tag}',combat,row.get('evidence','')))
                                j.say(f'[MULTIKILL CONFIRMADO] {j.seconds(candidate_sec)} | contador {base} -> {value} | ação {combat:.0f}/100')
                            last_kill_confirmed_sec=candidate_sec
                            base=value
                        elif delta>2:
                            j.say(f'[CONTADOR INCERTO {base} -> {value}] {j.seconds(candidate_sec)} — Aguardando confirmação; sem contar abates.')
                            match_state='COUNTER_UNCERTAIN'
                            spectating_since=candidate_sec
                            pending=[];candidate=None;streak=0
                            return
                        elif delta==0:
                            base=value

        # 6. Confirmação de avisos centrais (Vitória Royale / Eliminação) — somente se o jogador estiver VIVO (ALIVE):
        if match_state=='ALIVE':
            for found in row['found']:
                found={**found,'sec':sec,'evidence':row.get('evidence','')}
                def same(other):
                    return found['kind']==other['kind'] and (found['kind']=='VITORIA' or difflib.SequenceMatcher(None,found['key'],other['key']).ratio()>=.82)
                if any(same(e) and sec-e['sec']<(60 if found['kind']=='VITORIA' else 10) for e in confirmed):continue
                prev=next((e for e in reversed(pending) if same(e) and 0<sec-e['sec']<=3.1),None)
                if prev:
                    combat=j.activity_at(prev['sec'],db,flux)
                    floor_tag=f' [FLOOR:{match_start_sec:.1f}]'
                    events.append(j.Event(prev['sec'],found['kind'],prev['raw']+floor_tag,combat,prev['evidence']))
                    confirmed.append(found)
                    j.say(f"[{found['kind']} HUD] {j.seconds(prev['sec'])} | ação {combat:.0f}/100")
                pending.append(found)
            pending[:]=[e for e in pending if sec-e['sec']<=3.1]

    def consume(row):
        consume_event(row)
        state_samples.append({'sec':row['sec'],'floor':match_start_sec,
            'alive':bool(match_state=='ALIVE' and not row.get('blocked',False)
                         and last_count_sec>=0 and 0<=row['sec']-last_count_sec<=interval*2.5)})

    def save_timeline():
        (folder/'gameplay_timeline.json').write_text(json.dumps({
            'signature':signature,'samples':sorted(state_samples,key=lambda x:x['sec'])}),encoding='utf-8')

    if donefile.exists():
        complete=json.loads(donefile.read_text())
        if complete.get('stamp')==stamp:
            j.say('Analise local completa em cache: pulando video e OCR.')
            for row in sorted(cache.values(),key=lambda r:r["sec"]):consume(row)
            save_timeline()
            return sorted(events,key=lambda e:e.sec),[]
    reader=None;started=time.monotonic();blocked_samples=0;new_samples=0
    cap=None
    def read_frame(sec):
        nonlocal cap
        if cap is None:
            cap=cv2.VideoCapture(str(src))
            if not cap.isOpened():raise RuntimeError('Nao abriu video para confirmar evento')
        cap.set(cv2.CAP_PROP_POS_MSEC,sec*1000);ok,frame=cap.read()
        return frame if ok else None
    def inspect(i,sec,frame,verify=False):
        nonlocal reader,blocked_samples
        if sec<skip_initial:
            return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':True,'spectating':False,'status':'INITIAL_SKIP'}
        if reader is None:reader=Reader()
        found=[];raw_status=[]
        # Verifica topo (bússola/avisos de ônibus) e rodapé completo (onde fica o painel de Modo Espectador / Assistindo)
        if verify or i%max(1,round(2.5/interval))==0:
            raw_status=reader.read(frame,rois['status_top'])+reader.read(frame,rois['status_bottom'])
        status=j.normalize(' '.join(t for t,s in raw_status))
        is_pre_match=any(x in status for x in PRE_MATCH_KEYWORDS)
        is_spectating=any(x in status for x in SPECTATOR_OR_DEAD_KEYWORDS)
        if is_pre_match or is_spectating:
            blocked_samples+=1
            return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':is_pre_match,'spectating':is_spectating,'status':status}

        scores=reader.icon_scores(frame)
        hud_state=reader.state(frame,scores,check_text=verify or i%max(1,round(2.5/interval))==0)
        if hud_state:
            blocked_samples+=1
            pre=any(x in j.normalize(hud_state) for x in PRE_MATCH_KEYWORDS)
            return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':pre,
                    'spectating':not pre,'status':hud_state}
        counter=reader.counter(frame,rois['counter'],scores)
        # O aviso de eliminação é uma evidência independente. Não dependa de
        # uma leitura bem-sucedida do contador para procurar esse aviso.
        if verify or i%max(1,round(1.5/interval))==0:
            kill_readings=reader.read(frame,rois['kill'])+reader.read(frame,rois['status_bottom'])
            kill_text='\n'.join(t for t,s in kill_readings)
            norm_kill=j.normalize(kill_text)
            if any(x in norm_kill for x in SPECTATOR_OR_DEAD_KEYWORDS):
                blocked_samples+=1
                return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':False,'spectating':True,'status':'SPECTATOR_CONFIRMED'}
            if any(x in norm_kill for x in PRE_MATCH_KEYWORDS):
                blocked_samples+=1
                return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':True,'spectating':False,'status':'PRE_MATCH_CONFIRMED'}
            kill_ev=classify(kill_text,j.normalize)
            if kill_ev and kill_ev[0] in ('ELIMINACAO','DERRUBADA'):
                found.append({'kind':kill_ev[0],'key':kill_ev[1],'raw':kill_text,'confidence':0.9})

        if verify or i%max(1,round(3/interval))==0:
            readings=reader.read(frame,rois['win'],cache_key='win')
            text='\n'.join(t for t,s in readings)
            norm_win=j.normalize(text)
            if any(x in norm_win for x in SPECTATOR_OR_DEAD_KEYWORDS):
                return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':False,'spectating':True,'status':'SPECTATOR_ON_WIN_SCREEN'}
            event=classify(text,j.normalize)
            if event and event[0]=='VITORIA':
                # Ao detectar possível Vitória Royale, confirma o rodapé para garantir que não está apenas telando o vencedor!
                bot_check=reader.read(frame,rois['status_bottom'])
                bot_norm=j.normalize(' '.join(t for t,s in bot_check))
                if any(x in bot_norm for x in SPECTATOR_OR_DEAD_KEYWORDS):
                    return {'i':i,'sec':sec,'found':[],'blocked':True,'pre_match':False,'spectating':True,'status':'SPECTATOR_VICTORY_REJECTED'}
                found.append({'kind':event[0],'key':'win','raw':text,'confidence':min(s for t,s in readings)})

        row={'i':i,'sec':sec,'found':found,'blocked':False,'pre_match':False,'spectating':False,'status':status,'counter':counter}
        if found or (counter is not None and counter!=base):
            file=evidence/f'{signature}_{sec:010.2f}.jpg';cv2.imwrite(str(file),frame);row['evidence']=str(file.resolve())
        return row
    try:
        with journal.open('a',encoding='utf-8') as log:
            for i,(sec,frame) in enumerate(j.capture_stream_frames(src,interval,cfg['largura_scan'],limit)):
                if i in cache:
                    consume(cache[i])
                    if -(i+1) in cache:consume(cache[-(i+1)])
                    continue
                row=inspect(i,sec,frame)
                log.write(json.dumps(row,ensure_ascii=False)+'\n');log.flush();cache[i]=row;new_samples+=1
                consume(row)
                if row['found'] and sec+.4<limit:
                    verify_index=-(i+1)
                    second=cache.get(verify_index)
                    if second is None:
                        vf=read_frame(sec+.4)
                        if vf is not None:
                            second=inspect(verify_index,sec+.4,vf,True)
                            log.write(json.dumps(second,ensure_ascii=False)+'\n');log.flush();cache[verify_index]=second
                    if second:consume(second)
                if time.monotonic()-last_log>=10:
                    elapsed=time.monotonic()-started
                    counter_status=str(base) if base is not None else 'ilegivel'
                    j.say(f'Local {100*sec/max(1,limit):.1f}% | {j.seconds(sec)}/{j.seconds(limit)} | {len(events)} eventos reais | estado {match_state} | contador {counter_status} | decorrido {j.seconds(elapsed)}')
                    last_log=time.monotonic()
        save_timeline()
        donefile.write_text(json.dumps({'stamp':stamp,'elapsed':time.monotonic()-started,'new_samples':new_samples,'blocked_samples':blocked_samples}),encoding='utf-8')
    finally:
        if cap is not None:cap.release()
        reader=None
        gc.collect()
    return sorted(events,key=lambda e:e.sec),[]



