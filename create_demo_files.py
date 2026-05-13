import wave
import struct
import math
import os

def create_dummy_wav(filename, freq=440.0, duration=2.0, sample_rate=44100):
    if not os.path.exists('demo_files'):
        os.makedirs('demo_files')
        
    filepath = os.path.join('demo_files', filename)
    with wave.open(filepath, 'w') as wav_file:
        nchannels = 1
        sampwidth = 2
        nframes = int(sample_rate * duration)
        comptype = "NONE"
        compname = "not compressed"
        wav_file.setparams((nchannels, sampwidth, sample_rate, nframes, comptype, compname))
        
        for i in range(nframes):
            value = int(32767.0 * math.cos(freq * math.pi * float(i) / float(sample_rate)))
            data = struct.pack('<h', value)
            wav_file.writeframesraw(data)

if __name__ == '__main__':
    create_dummy_wav('normal_heart.wav', freq=200.0, duration=1.0)
    create_dummy_wav('abnormal_lung.wav', freq=400.0, duration=1.0)
    create_dummy_wav('critical_heart.wav', freq=800.0, duration=1.0)
    print("Demo files updated in demo_files/ directory.")
