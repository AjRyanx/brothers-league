"""Records what the commentators say (script.txt) with Chatterbox, a free voice model that runs on this computer.
Every recording is listened to by Whisper: when the words are not the right ones it is spoken again.
  python record.py LINES.json OUT [part/parts]     LINES.json comes from `node lines.ts`
  python record.py pack OUT ../../client/public/voice LINES.json
Recordings that are there already are kept, unless their words have changed. Voices are made up: Kokoro's British ones are the pattern."""
import difflib, hashlib, json, os, re, subprocess, sys, time, zlib
import numpy as np, soundfile as sf, torch, torchaudio
SR = 24000
# how it is said: exaggeration, cfg weight (lower is slower and freer), temperature
# the shouting itself comes from the pattern voice: more exaggeration than this only makes the words unclear
MOOD = {'calm': (.45, .5, .7), 'warm': (.6, .45, .75), 'up': (.7, .5, .7), 'shout': (.85, .5, .7), 'low': (.35, .5, .65)}
# loudness of the voice in dB, so that a shout is louder than a remark but not by much
LEVEL = {'calm': -21, 'warm': -20.5, 'up': -19, 'shout': -17, 'low': -22}
REF = os.environ.get('VOICES', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voices'))
_tts = _ear = None
def tts():
    global _tts
    if _tts is None:
        from chatterbox.tts import ChatterboxTTS
        load = torch.load; torch.load = lambda *a, **k: load(*a, **{**k, 'map_location': 'cpu'})
        _tts = ChatterboxTTS.from_pretrained('mps' if torch.backends.mps.is_available() else 'cpu')
    return _tts
def ear():
    global _ear
    if _ear is None:
        import whisper; _ear = whisper.load_model('small.en', device='cpu', download_root=os.environ.get('WHISPER'))
    return _ear
# the ear writes numbers as figures, and spells some names the way they sound
SOUNDS = {'32': 'three two', '21': 'two one', '31': 'three one', '43': 'four three', '0': 'nil', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '10': 'ten', '45': 'forty five', 'quay': 'key', 'zero': 'nil', 'neil': 'nil', 'won': 'one', 'to': 'two', 'too': 'two', 'for': 'four', 'severn': 'seven', 'colour': 'color', 'defence': 'defense'}
def words(s): return ' '.join(SOUNDS.get(w, w) for w in re.sub(r"[^a-z0-9 ]", '', s.lower().replace('-', ' ')).split()).split()
def heard(w):
    x = torchaudio.functional.resample(torch.tensor(w, dtype=torch.float32), SR, 16000).numpy()
    return ear().transcribe(x, language='en', fp16=False, temperature=0, condition_on_previous_text=False)['text'].strip()
def same(want, got):
    a, b = ''.join(words(want)), ''.join(words(got)); return difflib.SequenceMatcher(None, a, b).ratio() if a and b else 0
def trim(w):
    """cuts the silence at both ends, and fades"""
    n = 240; e = np.sqrt(np.convolve(w ** 2, np.ones(n) / n, 'same')); on = np.where(e > max(e.max() * .025, 1e-4))[0]
    if not len(on): return w
    a, b = max(0, on[0] - 360), min(len(w), on[-1] + 1900); w = w[a:b].copy(); f = np.linspace(0, 1, 120); w[:120] *= f; g = np.linspace(1, 0, 1200); w[-1200:] *= g; return w
def level(w, db):
    e = np.sqrt(np.convolve(w ** 2, np.ones(2400) / 2400, 'same')); loud = e[e > e.max() * .3]; w = w * (10 ** (db / 20) / max(1e-5, loud.mean()))
    top = np.abs(w).max(); return np.tanh(w / .95) * .95 if top > .95 else w
def speak(text, who, mood, seed):
    torch.manual_seed(seed); ex, cfg, temp = MOOD[mood]; ref = os.path.join(REF, f'{who}-{mood}.wav')
    if not os.path.exists(ref): ref = os.path.join(REF, f'{who}.wav')
    return tts().generate(text, audio_prompt_path=ref, exaggeration=ex, cfg_weight=cfg, temperature=temp).squeeze().cpu().numpy()
def clear(out, l, seen={}):
    """a line that never came out right stays out: its group has others. Names stay, for a name is often only spelt differently"""
    if not seen:
        for f in sorted(os.listdir(out)):
            if f.startswith('made-'):
                for r in open(os.path.join(out, f)): r = json.loads(r); seen[r['id']] = r['sure']
    return names(l) or seen.get(l['id'], 0) >= .75
def pack(out, to, lines):
    """All of it for the game: small AAC files and index.json, which says how long each one is"""
    from concurrent.futures import ThreadPoolExecutor
    def one(l):
        a, b = os.path.join(out, l['id'] + '.wav'), os.path.join(to, l['id'] + '.m4a'); os.makedirs(os.path.dirname(b), exist_ok=True)
        if not os.path.exists(b) or os.path.getmtime(b) < os.path.getmtime(a): subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', a, b], check=True)
        return l['id'], round(sf.info(a).duration, 2)
    with ThreadPoolExecutor(4) as t: index = dict(t.map(one, [l for l in lines if os.path.exists(os.path.join(out, l['id'] + '.wav')) and clear(out, l)]))
    json.dump(index, open(os.path.join(to, 'index.json'), 'w'), separators=(',', ':')); print(len(index), 'of', len(lines), 'packed')

def pieces(w, n):
    """cuts it into n at its longest pauses"""
    if len(w) < SR * .1: return None
    if n == 1: return [trim(w)]
    k = 240; e = np.sqrt(np.convolve(w ** 2, np.ones(k) / k, 'same')); on = np.where(e > np.percentile(e, 98) * .07)[0]
    if len(on) < 2: return None
    gaps = sorted(((on[i + 1] - on[i], on[i], on[i + 1]) for i in np.where(np.diff(on) > SR * .07)[0]), reverse=True)[:n - 1]
    if len(gaps) < n - 1: return None
    cuts = [0] + sorted((a + b) // 2 for _, a, b in gaps) + [len(w)]; return [trim(w[a:b]) for a, b in zip(cuts, cuts[1:])]
def judge(l, w):
    secs = len(w) / SR; got = heard(w); s = same(l['text'], got); usual = .25 + len(l['text']) * .065; fit = 1 - min(1, abs(np.log(max(.05, secs) / usual)) / 1.6); return s * .75 + fit * .25, got
def names(l): return re.match(r'(name|goal\.name)', l['group']) is not None
def short(l): return names(l) or len(l['text']) <= 16
def set_(l): return l['group'] if names(l) else f"{l['who']} {l['mood']}"
def main():
    if sys.argv[1] == 'pack': return pack(sys.argv[2], sys.argv[3], json.load(open(sys.argv[4])))
    lines, out, part = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else '0/1'
    i, of = map(int, part.split('/')); note = os.path.join(out, f'made-{i}.jsonl'); made = {}; os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(out)):
        if f.startswith('made-'):
            for r in open(os.path.join(out, f)): r = json.loads(r); made[r['id']] = r
    good = lambda l: (r := made.get(l['id'])) is not None and r['key'] == key(l) and (r['sure'] >= NEED[names(l)] or r['tries'] >= 5) and os.path.exists(os.path.join(out, l['id'] + '.wav'))
    # names and short shouts are said four at a time, like a team sheet: one alone is too short to be said well. The rest one by one.
    for round_ in range(5):
        todo = [l for l in lines if not good(l)]; packs = [[l] for l in todo if not short(l)]
        for g in sorted({set_(l) for l in todo if short(l)}):
            x = [l for l in todo if short(l) and set_(l) == g]; x = x[round_:] + x[:round_]; packs += [x[k:k + 4] for k in range(0, len(x), 4)]
            # nobody is spoken alone: the last ones get company from men who are done, who keep the better of the two
            if len(packs[-1]) < 4: more = [l for l in lines if short(l) and set_(l) == g and l not in packs[-1]]; packs[-1] = packs[-1] + more[round_ * 7 % max(1, len(more)):][:4 - len(packs[-1])]
        packs = packs[i::of]; print(f'round {round_}: {len(todo)} to record, {len(packs)} takes', flush=True); t = time.time()
        for n, p in enumerate(packs):
            seed = zlib.crc32((p[0]['id'] + str(round_)).encode()) % 1000000
            cut = pieces(speak(' '.join(l['text'] for l in p), p[0]['who'], p[0]['mood'], seed), len(p))
            for l, w in zip(p, cut or [None] * len(p)):
                was = made.get(l['id']); was = was if was and was['key'] == key(l) else None; tries = (was['tries'] if was else 0) + 1; s, got = judge(l, w) if w is not None and len(w) > SR * .15 else (0, '')
                r = {'id': l['id'], 'key': key(l), 'tries': tries, 'secs': round(len(w) / SR, 2) if w is not None else 0, 'sure': round(float(s), 2), 'text': l['text'], 'heard': got}
                if was and was['sure'] >= s: r = {**was, 'tries': tries}
                elif w is not None: f = os.path.join(out, l['id'] + '.wav'); os.makedirs(os.path.dirname(f), exist_ok=True); sf.write(f, level(w, LEVEL[l['mood']]), SR)
                made[l['id']] = r; open(note, 'a').write(json.dumps(r) + '\n')
            if n % 10 == 0: print(n, f'{(time.time() - t) / (n + 1):.1f} s a take', p[0]['id'], [made[l['id']]['sure'] for l in p], flush=True)
NEED = {True: .8, False: .88}
def key(l): return hashlib.md5(f"{l['who']}|{l['mood']}|{l['text']}".encode()).hexdigest()[:10]
if __name__ == '__main__': main()
