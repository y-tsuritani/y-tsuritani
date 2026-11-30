// README の「Zenn の最新記事」を書き換える。GitHub Actions から毎日実行する。
// 記事は Zenn の非公開 API（/api/articles）から取る。キーは不要。仕様が公開されていないので、予告なく変わる可能性がある。
// 取得に失敗したときは README を変えずに終わる（既存の一覧を消さない）。
import { readFile, writeFile } from 'node:fs/promises';

const USER = 'kanaotto';
const COUNT = 5;
const README = new URL('../README.md', import.meta.url);
const START = '<!-- ZENN:START -->';
const END = '<!-- ZENN:END -->';

async function fetchArticles() {
  const url = `https://zenn.dev/api/articles?username=${USER}&order=latest`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (!Array.isArray(body.articles)) throw new Error('レスポンスに articles がありません');
  return body.articles.slice(0, COUNT);
}

// Markdown のリンク文字列を壊す文字を逃がす
const escape = (text) => text.replace(/([\\[\]])/g, '\\$1');

function render(articles) {
  return articles
    .filter((a) => typeof a.path === 'string' && a.path.startsWith('/') && a.title)
    .map((a) => {
      const date = new Date(a.published_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
      const likes = Number.isInteger(a.liked_count) ? ` · ♥ ${a.liked_count}` : '';
      return `- ${a.emoji ?? '📝'} [${escape(a.title)}](https://zenn.dev${a.path}) <sub>${date}${likes}</sub>`;
    })
    .join('\n');
}

let articles;
try {
  articles = await fetchArticles();
} catch (error) {
  console.warn(`Zenn の記事を取得できませんでした。README は変えません: ${error}`);
  process.exit(0);
}

const list = render(articles);
if (!list) {
  console.warn('表示できる記事がありませんでした。README は変えません');
  process.exit(0);
}

const readme = await readFile(README, 'utf8');
const start = readme.indexOf(START);
const end = readme.indexOf(END);
if (start === -1 || end === -1 || end < start) {
  throw new Error(`README に ${START} と ${END} がありません`);
}
const next = `${readme.slice(0, start + START.length)}\n${list}\n${readme.slice(end)}`;
if (next === readme) {
  console.log('変更はありません');
} else {
  await writeFile(README, next);
  console.log(`Zenn の記事を ${articles.length} 件書き込みました`);
}
