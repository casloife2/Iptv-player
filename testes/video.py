# vídeo de teste (H.264 + AAC) em MP4 e MPEG-TS, sem depender de ffmpeg instalado
import av, numpy as np
from fractions import Fraction
W, H, FPS, SEG = 640, 360, 25, 120
for nome, fmt in (("srv/v.mp4", "mp4"), ("srv/1", "mpegts")):
    o = av.open(nome, "w", format=fmt)
    v = o.add_stream("libx264", rate=FPS); v.width, v.height, v.pix_fmt = W, H, "yuv420p"; v.options = {"preset": "ultrafast", "g": "25"}
    a = o.add_stream("aac", rate=48000)
    n = 0
    for i in range(FPS * SEG):
        q = np.full((H, W, 3), (30, 90, 160), np.uint8); x = i * 4 % (W - 60); q[150:210, x:x + 60] = (250, 200, 60)
        f = av.VideoFrame.from_ndarray(q, format="rgb24"); f.pts = i; f.time_base = Fraction(1, FPS)
        for p in v.encode(f): o.mux(p)
        while n / 48000 < i / FPS:
            t = (np.arange(1024) + n) / 48000
            s = av.AudioFrame.from_ndarray((np.sin(t * 2764) * .1).astype(np.float32).reshape(1, -1), format="fltp", layout="mono")
            s.sample_rate = 48000; s.pts = n; s.time_base = Fraction(1, 48000); n += 1024
            for p in a.encode(s): o.mux(p)
    for st in (v, a):
        for p in st.encode(None): o.mux(p)
    o.close()
