# 音楽（オリジナル曲）の作り方

1分酒場の曲は このフォルダの Python で 作曲・合成した オリジナル（サンプル音源・既存曲の素材なし）。
synth.py・tracks.py は KYUPPO WORKS 共通（/home/claude/ui-refresh/audio-src/ の 写し）。

```
pip install numpy scipy
python3 ippun_tracks.py title play        # out/ippun-*.wav（各 60.0 秒）
ffmpeg -i out/ippun-play.wav -ac 1 -c:a aac -b:a 56k -movflags +faststart ../../audio/play.m4a   # title も 同じ
```

- play ＝「カウンター越しの スウィング」F 128BPM 32小節 AABA：ピアノ・ウッドベース・ブラシ・サックス風
- title ＝「のれんの 奥の 夜」Db 80BPM 20小節：ピアノの アルペジオ・ベース・ブラシの スウィープ・ミュートの サックス
- 再生は js/kyu-music.js（m4a の elst を読んで AAC の 先頭の 余白を除き、切れ目なく ループ）
