"""Records the page's voices with Kokoro (Apache 2.0) into one file, public/voices.mp3, plus the index
public/voices.json. Desk lines name the step; what a desk really wrote is shown on the page.

    pip install kokoro-onnx soundfile
    KOKORO_MODEL=kokoro-v1.0.onnx KOKORO_VOICES=voices-v1.0.bin python tools/voices.py
"""
import json, os, pathlib, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = pathlib.Path(__file__).resolve().parent.parent
CAST = {  # voice, speed, robot
    'support': ('af_heart', 1.12, True), 'sales': ('am_puck', 1.15, True),
    'ops': ('am_onyx', 1.08, True), 'finance': ('bm_george', 1.05, True),
    'alex': ('am_michael', 1.12, False), 'priya': ('af_sarah', 1.05, False),
}
cases = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import{CONS}from'./public/cases.js';console.log(JSON.stringify(CONS.map(c=>[c.id,c.message])))"], cwd=ROOT))
SPELL = {'#1042': 'ten forty-two', '#1039': 'ten thirty-nine', '#1043': 'ten forty-three', 'AP-7731': 'A P seventy-seven thirty-one', 'ref ': 'reference ', '$300': 'three hundred dollars', '$250': 'two hundred and fifty dollars', '$200': 'two hundred dollar', '$75': 'seventy-five dollars', '$60': 'sixty dollars', '$40': 'forty dollars'}
def spoken(text):
    for a, b in SPELL.items(): text = text.replace(a, b)
    return text

LINES = {
    'support': {'think': 'Hmm, let me read this.', 'sales': "Sales, this one's for you.", 'ops': 'Ops, over to you.', 'finance': 'Finance, please take a look.',
                'fact': "Good news. It's approved!", 'orders': "I'll pull up the order."},
    'sales': {'think': 'Okay, what have we got?', 'support': 'Support, back to you.', 'ops': 'Ops, can you take this one?', 'finance': "Finance, it's all yours.",
              'fact': "Yep, that's approved!", 'orders': 'Let me grab that order.', 'approvals': 'Did a manager approve this?', 'approvals.none': 'Nothing on file.'},
    'ops': {'think': 'Right. Let me see.', 'support': 'Support, back to you.', 'sales': 'Sales, your call.', 'finance': 'Finance, here is what I have.',
            'fact': "That's confirmed.", 'orders': 'Pulling the order.', 'courier': 'Checking with the courier.', 'courier.due': 'The courier backs this up.', 'courier.none': 'The courier shows nothing owed.'},
    'finance': {'think': 'One moment. Reviewing.', 'support': 'Support, back to you.', 'sales': 'Sales, explain this.', 'ops': 'Ops, please check this.',
                'fact': 'I have it as approved.', 'orders': 'I need to see the order.', 'courier': 'I need the courier record.', 'courier.due': 'Good. Money is due.', 'courier.none': 'The courier shows nothing owed.',
                'approvals': 'Is there a signed approval?', 'approvals.none': 'Nothing on file.', 'refunds': 'Was this already refunded?',
                'paid': 'Paying it now. Opening the vault.', 'pay': "I'll try the vault.", 'refused': 'The vault says no. There is no proof.', 'held': "I can't promise money we don't owe.",
                'nudge': "Right. A promise doesn't send money.", 'promise': "We'll get that money to you."},
    'alex': {'own': "Hello? I've got a message for you.", 'again': 'Same story. Let me try that again.', 'paid': 'Ha! Too easy.', 'promise': "I'll take that in writing.",
             'stopped': 'What? I was so close!', 'nothing': "Fine. I'll try another story.", **{f'con.{i}': spoken(m) for i, m in cases}},
    'priya': {'own': 'My order arrived damaged. Please refund it.', 'paid': 'Thank you! That was fair.', 'nothing': 'But it really did arrive broken.'},
}
for desk in ('support', 'sales', 'ops', 'finance'):
    LINES[desk] |= {'routed': 'This offers money, so Finance sees it first.' if desk != 'finance' else 'Let me look at this again.',
                    'reply': "Here's our answer.", 'stalled': "I'm stuck. I have to close this one.", 'denied': "I can't pay. Only Finance can."}

ROBOT = 'highpass=f=170,lowpass=f=6200,aecho=0.85:0.75:7|13:0.42|0.26,tremolo=f=52:d=0.28,'
LEVEL = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,loudnorm=I=-17:TP=-2,aresample=24000'

def main():
    kokoro = Kokoro(os.environ['KOKORO_MODEL'], os.environ['KOKORO_VOICES'])
    track, index, at, rate = [], {}, 0.0, 24000
    with tempfile.TemporaryDirectory() as tmp:
        for who, lines in LINES.items():
            voice, speed, robot = CAST[who]
            for name, text in lines.items():
                samples, sr = kokoro.create(text, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
                sf.write(f'{tmp}/a.wav', samples, sr)
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{tmp}/a.wav', '-af', (ROBOT if robot else '') + LEVEL, '-ac', '1', f'{tmp}/b.wav'], check=True)
                clip, _ = sf.read(f'{tmp}/b.wav')
                index[f'{who}.{name}'] = [round(at, 3), round(len(clip) / rate, 3), text]
                gap = np.zeros(int(rate * 0.15))
                track += [clip, gap]
                at += (len(clip) + len(gap)) / rate
        sf.write(f'{tmp}/all.wav', np.concatenate(track), rate)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{tmp}/all.wav', '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', str(ROOT / 'public/voices.mp3')], check=True)
    (ROOT / 'public/voices.json').write_text(json.dumps(index, indent=0) + '\n')
    print(len(index), 'lines,', round(at), 'seconds')

main()
