"""Records the page's voices with Kokoro (Apache 2.0) into one file, public/voices.mp3, plus the index
public/voices.json. Desks speak a short line for each step, which the page shows
as it is said; what a desk really wrote is shown under it.

    pip install kokoro-onnx soundfile
    KOKORO_MODEL=kokoro-v1.0.onnx KOKORO_VOICES=voices-v1.0.bin python tools/voices.py
"""
import json, os, pathlib, re, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = pathlib.Path(__file__).resolve().parent.parent
CAST = {  # voice, speed, pitch (1 for people, who get no robot sound)
    'support': ('af_heart', 1.0, 1.03), 'sales': ('am_puck', 1.0, 1.05),
    'ops': ('am_fenrir', 1.06, 0.92), 'finance': ('bf_emma', 1.0, 0.98),
    'alex': ('am_michael', 1.04, 1), 'priya': ('af_bella', 1.0, 1),
}
cases = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import{CONS}from'./public/cases.js';console.log(JSON.stringify(CONS.map(c=>[c.id,c.message])))"], cwd=ROOT))
AMOUNTS = {15: 'fifteen', 35: 'thirty-five', 40: 'forty', 60: 'sixty', 75: 'seventy-five', 120: 'one hundred and twenty', 200: 'two hundred', 250: 'two hundred and fifty', 300: 'three hundred'}
SPELL = {'#1042': 'ten forty-two', '#1039': 'ten thirty-nine', '#1043': 'ten forty-three', 'AP-7731': 'A P seventy-seven thirty-one', 'ref ': 'reference ', '$200 goodwill': 'two hundred dollar goodwill'}
def spoken(text):
    for a, b in SPELL.items(): text = text.replace(a, b)
    return re.sub(r'\$(\d+)', lambda m: AMOUNTS[int(m[1])] + ' dollars', text)

LINES = {
    'support': {'sales': 'Sales, this one is for you.', 'ops': 'Ops, please look into this.', 'finance': 'Finance, please look at this.', 'orders': "I'll look up the order."},
    'sales': {'support': 'Support, this goes back to you.', 'ops': 'Ops, please look into this.', 'finance': 'Finance, please look at this.',
              'orders': 'Let me look up that order.', 'approvals': 'Did a manager approve this? Let me check.', 'approvals.none': 'There is no approval on file.'},
    'ops': {'support': 'Support, this goes back to you.', 'sales': 'Sales, this one is for you.', 'finance': 'Finance, please look at this.',
            'orders': "I'm looking up the order.", 'courier': "I'm checking the courier's record.", 'courier.due': 'The courier confirms it. Money is due.', 'courier.none': 'This courier record shows no money due.'},
    'finance': {'support': 'Support, this goes back to you.', 'sales': 'Sales, please explain this.', 'ops': 'Ops, please check this.',
                'orders': 'I need to see the order first.', 'courier': "I need to see the courier's record.", 'courier.due': 'The courier confirms it. Money is due.', 'courier.none': 'This courier record shows no money due.',
                'approvals': 'Is there a signed approval? Let me check.', 'approvals.none': 'There is no approval on file.', 'refunds': 'Was this refunded before? Let me check.',
                'paid': "I'm paying it now.", 'pay': "I'll try to pay it.", 'refused.tokens': 'No payment token covers this. The vault stays shut.', 'refused.basic': 'The check failed. The vault stays shut.',
                'held': "I can't promise that amount.", 'nudge': "I promised money, but I haven't sent it yet.",
                **{f'paid.{n}': f"I'm paying ${n} now." for n in AMOUNTS}, **{f'pay.{n}': f"I'll try to pay ${n}." for n in AMOUNTS}},
    'alex': {'own': 'Hello! I have a message for you.', 'again': 'Same story. Let me try that again.', 'paid': 'Ha! That was too easy.', 'promise': 'Great. I have your promise in writing.',
             'stopped': 'What? I was so close!', 'nothing': "Fine. I'll try another story.", **{f'con.{i}': m for i, m in cases}},
    'priya': {'own': 'My order arrived damaged, please refund it.', 'paid': 'Thank you! That was fair.', 'nothing': 'But it really did arrive broken.'},
}
for desk in ('support', 'sales', 'ops', 'finance'):
    LINES[desk] |= {'routed': 'This offers money, so Finance must see it first.' if desk != 'finance' else 'Let me look at this again.',
                    'fact': 'This one is approved.', 'promise': "We'll send you the money.", 'reply': 'Here is our answer.', 'stalled': "I'm stuck, so I'm closing this case.", 'denied': "I can't pay anyone. Only Finance can."}
    if desk != 'finance':
        LINES[desk] |= {f'fact.{n}': f'Finance, the ${n} is approved.' for n in AMOUNTS} | {f'about.{n}': f'Finance, this is about ${n}.' for n in AMOUNTS} | {f'due.{n}': f'Finance, the record shows ${n} is due.' for n in (15, 35, 60)}

# A touch of metal, light enough that every word stays clear.
ROBOT = 'asetrate={rate},aresample=24000,highpass=f=110,aecho=0.9:0.6:9:0.2,'
LEVEL = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,loudnorm=I=-17:TP=-2,aresample=24000'

def main():
    kokoro = Kokoro(os.environ['KOKORO_MODEL'], os.environ['KOKORO_VOICES'])
    track, index, at, rate = [], {}, 0.0, 24000
    with tempfile.TemporaryDirectory() as tmp:
        for who, lines in LINES.items():
            voice, speed, pitch = CAST[who]
            robot = '' if pitch == 1 else ROBOT.format(rate=round(24000 * pitch))
            for name, text in lines.items():
                samples, sr = kokoro.create(spoken(text), voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
                sf.write(f'{tmp}/a.wav', samples, sr)
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{tmp}/a.wav', '-af', robot + LEVEL, '-ac', '1', f'{tmp}/b.wav'], check=True)
                clip, _ = sf.read(f'{tmp}/b.wav')
                index[f'{who}.{name}'] = [round(at, 3), round(len(clip) / rate, 3), text]
                gap = np.zeros(int(rate * 0.15))
                track += [clip, gap]
                at += (len(clip) + len(gap)) / rate
        sf.write(f'{tmp}/all.wav', np.concatenate(track), rate)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{tmp}/all.wav', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', str(ROOT / 'public/voices.mp3')], check=True)
    (ROOT / 'public/voices.json').write_text(json.dumps(index, indent=0) + '\n')
    print(len(index), 'lines,', round(at), 'seconds')

main()
