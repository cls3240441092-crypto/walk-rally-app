#!/usr/bin/env python3
# images.json を生成します。実行ディレクトリはプロジェクトルート（index.html がある場所）で。
import json
import os

IMG_DIR = '画像'
EXT = ('.png','.jpg','.jpeg','.gif','.webp')

imgs = []
if os.path.isdir(IMG_DIR):
    for fn in sorted(os.listdir(IMG_DIR)):
        if fn.lower().endswith(EXT):
            imgs.append(os.path.join(IMG_DIR, fn))

with open('images.json','w',encoding='utf-8') as f:
    json.dump(imgs, f, ensure_ascii=False, indent=2)

print(f'images.json を生成しました: {len(imgs)} 件')
