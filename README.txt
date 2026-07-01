Chunk Flashcards

概要
英文をチャンクに区切り、英語→日本語、日本語→英語の両方向でフラッシュカード練習できるアプリです。
チャンク分類ごとの練習、英文全体の練習、単語・熟語の練習、音声読み上げに対応しています。

GitHub Pagesでの使い方
1. zipを解凍します。
2. 中身の index.html, style.css, app.js, manifest.json, service-worker.js などをGitHubリポジトリにアップロードします。
3. GitHub Pagesを有効化します。
4. 公開URLをiPhoneで開きます。

主な機能
・CSV読み込み
・サンプル読み込み
・テンプレートCSVダウンロード
・英語→日本語 / 日本語→英語の切り替え
・チャンク / 英文全体 / 単語・熟語の切り替え
・チャンク分類ごとの絞り込み
・カテゴリごとの絞り込み
・順番 / ランダム / 苦手のみ
・答え表示
・前へ / 次へ
・苦手 / 覚えた の記録
・英語と日本語の読み上げ
・分類タブでチャンク一覧と検索

CSV形式
1行が1つの英文です。
基本列は以下です。
id
category
sentence_en
sentence_ja
sentence_note
audio_url

チャンクは最大30個まで使えます。
chunk1_en
chunk1_ja
chunk1_type
chunk1_note
chunk1_audio_url
...
chunk30_en
chunk30_ja
chunk30_type
chunk30_note
chunk30_audio_url

単語・熟語は以下の形です。
vocab_en
vocab_ja
vocab_note

vocab_enには次のように複数入れられます。
monitor|観察する|術後管理でよく使う動詞; flap|皮弁|再建手術で移植する組織

音声について
標準ではブラウザ・iPhoneのWeb Speech APIで読み上げます。
audio_url または chunk*_audio_url にmp3などのURLを入れると、その音声ファイルの再生もできます。

注意
CSVはUTF-8で保存してください。
Excelで作る場合は、CSV UTF-8形式で保存するのがおすすめです。
