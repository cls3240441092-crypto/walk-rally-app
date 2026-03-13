#!/usr/bin/env python3
"""
aggregate_csvs.py
複数の評価CSVを集めて「画像ごとの総合評価」を出力します。

使い方例:
  python3 aggregate_csvs.py --dir ./csvs --out aggregate.csv

仕様:
- 指定ディレクトリ内の *.csv をすべて読み込みます（出力ファイル名はデフォルトで除外）。
- 期待する列名（日本語/英語のいずれか）:
    rater, filename, 独創性/composition, 技術/color, 主題/impression
- 各画像について、回答数(count)、合計(sum)、平均(avg)、標準偏差(std) を出力します。
- 全ての生データ行をまとめた `combined_rows.csv` も出力します。
"""

import argparse
import csv
import glob
import math
import os
from collections import defaultdict

DEFAULT_OUT = 'aggregate.csv'
COMBINED_OUT = 'combined_rows.csv'

# 可能なヘッダ名のマッピング
COLUMN_MAPS = {
    'rater': ['rater', '評価者', 'name'],
    'filename': ['filename', 'file', 'file_name', 'ファイル名', 'filename'],
    'composition': ['独創性', 'composition'],
    'color': ['技術', 'color'],
    'impression': ['主題', 'impression']
}


def detect_columns(header):
    """header: list of column names. 戻り値: dict mapping normalized keys -> actual column name or None"""
    h_lower = [c.strip() for c in header]
    res = {}
    for key, candidates in COLUMN_MAPS.items():
        found = None
        for c in h_lower:
            for cand in candidates:
                if c.lower() == cand.lower():
                    found = c
                    break
            if found:
                break
        res[key] = found
    return res


def safe_float(v):
    try:
        return float(v)
    except Exception:
        return None


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--dir', '-d', default='.', help='CSV ファイルがあるディレクトリ（デフォルト: .）')
    p.add_argument('--out', '-o', default=DEFAULT_OUT, help='出力集計CSVファイル名')
    p.add_argument('--combined', '-c', default=COMBINED_OUT, help='結合生データ出力ファイル名')
    args = p.parse_args()

    csv_dir = os.path.abspath(args.dir)
    out_path = os.path.abspath(args.out)
    combined_path = os.path.abspath(args.combined)

    # 集計対象: *.csv ただし出力ファイルは除外
    pattern = os.path.join(csv_dir, '*.csv')
    files = [f for f in glob.glob(pattern) if os.path.abspath(f) not in (out_path, combined_path)]
    if not files:
        print('エラー: 対象のCSVファイルが見つかりません。ディレクトリ:', csv_dir)
        return

    # 実行確認: 誤操作防止のため、対象ファイル数を表示してユーザーに確認をとる
    print(f'集計対象ファイル数: {len(files)}')
    proceed = input('このディレクトリの CSV を集計してもよいですか？ (y/N): ').strip().lower()
    if proceed != 'y' and proceed != 'yes':
        print('中止しました。')
        return

    per_image = defaultdict(lambda: {'composition_vals': [], 'color_vals': [], 'impression_vals': [], 'raters': set()})
    combined_rows = []

    for fp in files:
        print('読み込み:', fp)
        with open(fp, 'r', encoding='utf-8-sig', newline='') as f:
            reader = csv.DictReader(f)
            header = reader.fieldnames or []
            colmap = detect_columns(header)
            # column names in CSV may have different casing; find actual key names
            # Normalize map: map normalized key -> actual header name (or None)
            normalized = {}
            for k, v in colmap.items():
                if v is None:
                    normalized[k] = None
                else:
                    # find the actual header name matching v (case-insensitive)
                    for h in header:
                        if h.strip().lower() == v.strip().lower():
                            normalized[k] = h
                            break
            # If filename or any of the 3 rating cols are missing, try to infer common names
            if not normalized.get('filename'):
                # try common fallback 'filename'
                for h in header:
                    if 'file' in h.lower():
                        normalized['filename'] = h
                        break
            # iterate rows
            for row in reader:
                # get filename
                fname = None
                if normalized.get('filename'):
                    fname = row.get(normalized['filename'], '').strip()
                if not fname:
                    # skip invalid rows
                    continue
                rater = ''
                if normalized.get('rater'):
                    rater = row.get(normalized['rater'], '').strip()
                # ratings
                c_val = None
                col_val = None
                imp_val = None
                if normalized.get('composition'):
                    c_val = safe_float(row.get(normalized['composition'], '').strip())
                if normalized.get('color'):
                    col_val = safe_float(row.get(normalized['color'], '').strip())
                if normalized.get('impression'):
                    imp_val = safe_float(row.get(normalized['impression'], '').strip())

                # store per-image and record rater if they provided any rating
                provided_any = False
                if c_val is not None:
                    per_image[fname]['composition_vals'].append(c_val)
                    provided_any = True
                if col_val is not None:
                    per_image[fname]['color_vals'].append(col_val)
                    provided_any = True
                if imp_val is not None:
                    per_image[fname]['impression_vals'].append(imp_val)
                    provided_any = True
                if provided_any and rater:
                    per_image[fname]['raters'].add(rater)

                # push combined row (keep rater and raw values)
                combined_rows.append({'rater': rater, 'filename': fname,
                                      'composition': c_val, 'color': col_val, 'impression': imp_val,
                                      'source': os.path.basename(fp)})

    # compute aggregate
    def median(vals):
        if not vals:
            return ''
        svals = sorted(vals)
        n = len(svals)
        mid = n // 2
        if n % 2 == 1:
            return svals[mid]
        else:
            return (svals[mid-1] + svals[mid]) / 2.0

    def stats(vals):
        if not vals:
            return {'count': 0, 'sum': 0.0, 'avg': '', 'median': ''}
        n = len(vals)
        s = sum(vals)
        avg = s / n
        med = median(vals)
        return {'count': n, 'sum': s, 'avg': avg, 'median': med}

    # write aggregate CSV
    with open(out_path, 'w', encoding='utf-8', newline='') as outf:
        fieldnames = ['filename', 'raters', 'count',
                      'sum_独創性', 'avg_独創性', 'median_独創性',
                      'sum_技術', 'avg_技術', 'median_技術',
                      'sum_主題', 'avg_主題', 'median_主題']
        writer = csv.DictWriter(outf, fieldnames=fieldnames)
        writer.writeheader()
        for fname, d in sorted(per_image.items()):
            s1 = stats(d['composition_vals'])
            s2 = stats(d['color_vals'])
            s3 = stats(d['impression_vals'])
            writer.writerow({
                'filename': fname,
                'raters': ';'.join(sorted(d['raters'])),
                'count': max(s1['count'], s2['count'], s3['count']),
                'sum_独創性': s1['sum'], 'avg_独創性': ('' if s1['count']==0 else round(s1['avg'],3)), 'median_独創性': ('' if s1['count']==0 else round(s1['median'],3)),
                'sum_技術': s2['sum'], 'avg_技術': ('' if s2['count']==0 else round(s2['avg'],3)), 'median_技術': ('' if s2['count']==0 else round(s2['median'],3)),
                'sum_主題': s3['sum'], 'avg_主題': ('' if s3['count']==0 else round(s3['avg'],3)), 'median_主題': ('' if s3['count']==0 else round(s3['median'],3)),
            })

    # write combined rows
    with open(combined_path, 'w', encoding='utf-8', newline='') as combf:
        fieldnames = ['source','rater','filename','composition','color','impression']
        writer = csv.DictWriter(combf, fieldnames=fieldnames)
        writer.writeheader()
        for r in combined_rows:
            writer.writerow({
                'source': r.get('source',''),
                'rater': r.get('rater',''),
                'filename': r.get('filename',''),
                'composition': ('' if r.get('composition') is None else r.get('composition')),
                'color': ('' if r.get('color') is None else r.get('color')),
                'impression': ('' if r.get('impression') is None else r.get('impression'))
            })

    print('\n集計完了')
    print(' 集計出力:', out_path)
    print(' 結合生データ出力:', combined_path)


if __name__ == '__main__':
    main()
