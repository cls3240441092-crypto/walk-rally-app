# 画像評価アプリ（3項目 × 星5）

シンプルな静的ウェブアプリです。`画像/`フォルダ内の画像を1枚ずつ表示し、3つの項目（構図 / 色合い / 印象）を星5段階で評価できます。評価はブラウザの `localStorage` に保存され、CSVでエクスポートできます。

## 使い方

1. このワークスペースのルートにある `画像/` フォルダに評価したい画像（jpg/png/gif 等）を入れてください。
2. `images.json` を更新して画像の一覧を配列で記述します。例:

```json
[
  "画像/sample1.jpg",
  "画像/sample2.jpg"
]
```

簡単に自動生成するコマンド（Mac / Linux / Python がある環境）:

```bash
python3 - <<PY > images.json
import json,os
imgs = [os.path.join('画像',f) for f in os.listdir('画像') if f.lower().endswith(('.png','.jpg','.jpeg','.gif'))]
print(json.dumps(imgs, ensure_ascii=False, indent=2))
PY
```

3. ローカルで簡易サーバを立てます（ポートは例として8000）:

```bash
python3 -m http.server 8000
```

4. ブラウザで `http://localhost:8000/` を開きます。

## 操作

- 画像の切り替えは「前へ / 次へ」ボタン、または左右矢印キー。
- 星をクリックして評価（即時 localStorage に保存）。
- `保存` ボタンで明示的に保存（localStorage）。
- `CSVエクスポート` で評価結果をCSVダウンロード。

## 備考

- `images.json` を更新した場合、ブラウザでリロードしてください。
- データはブラウザに保存されるため、別端末と共有するにはCSVをエクスポートしてください。

---

必要なら、サーバ側で自動的に `images.json` を生成する簡易スクリプトや、画像をアップロードするUIを追加します。どの機能を次に追加しますか？