"""Makes the pattern voices for record.py: made-up British voices from Kokoro, then the same men excited.
A man who shouts speaks higher, swings more and sounds harder, so the pattern does too. Chatterbox takes over how it is said, not only who says it.
  python patterns.py VOICES_FOLDER [lead voice] [co voice]"""
import sys, numpy as np, pyworld as pw, soundfile as sf
from scipy.signal import butter, sosfilt
SR = 24000
def excite(x, high, swing, hard, fast=1.0):
    x = x.astype(np.float64); f, t = pw.harvest(x, SR, f0_floor=65, f0_ceil=420); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); on = f > 0; mid = np.exp(np.log(f[on]).mean())
    g = np.where(on, mid * high * (np.maximum(f, 1) / mid) ** swing, 0); y = pw.synthesize(np.minimum(g, 480), sp * 1.0, ap, SR, 5.0 / fast)
    y = y + hard * sosfilt(butter(2, [1200, 4500], 'bandpass', fs=SR, output='sos'), y); y = np.tanh(y / np.abs(y).max() * (1 + hard)); return (y / np.abs(y).max() * .85).astype(np.float32)
LEAD = "Lovely ball out to the left, and he's got time here. He cuts inside, looks up, and hits it! Oh, that is a wonderful goal! What a way to win a football match!"
CALM = "Good evening to you. It's a dry night here, a good crowd in, and both sides have started well. It's still nil nil. Back to the halfway line, and they'll build again from there."
CO = "Well, you look at that again, and the defender has to be closer. He gives him a yard, and at this level, that's all you need. It's a good finish, mind you."
def make(out, lead='bm_daniel', co='bm_george'):
    from kokoro import KPipeline
    p = KPipeline(lang_code='b', repo_id='hexgrad/Kokoro-82M'); say = lambda t, v, s: np.concatenate([x.audio.numpy() for x in p(t, voice=v, speed=s)])
    a, b, c = say(LEAD, lead, 1.12), say(CALM, lead, 1.05), say(CO, co, 1.02); put = lambda n, x: sf.write(f'{out}/{n}.wav', x, SR)
    put('lead', b); put('lead-up', excite(a, 1.35, 1.3, .8, 1.05)); put('lead-shout', excite(a, 1.8, 1.35, 1.6)); put('co', c); put('co-warm', excite(c, 1.12, 1.3, .3))
if __name__ == '__main__': make(*sys.argv[1:])
