#!/usr/bin/env node
/**
 * 构建后清理 dist/_astro 中未被任何 HTML/JS/CSS/XML 引用的资源。
 *
 * 背景：Astro 7 会把同一张 SVG 输出两份（一份被 <img src> 引用，另一份是内容
 * 完全相同的副本但无人引用），单站可浪费数 MB。这里做一次确定性的死资源剔除：
 * 只要文件名在产物文本里出现过就保留，绝不误删。
 */
import fs from 'node:fs';
import path from 'node:path';

const DIST = process.argv[2] || 'dist';
const ASSET_DIR = path.join(DIST, '_astro');
const TEXT_EXT = new Set(['.html', '.js', '.mjs', '.css', '.xml', '.json', '.txt', '.map']);

if (!fs.existsSync(ASSET_DIR)) {
  console.log('[prune] 没有 dist/_astro，跳过');
  process.exit(0);
}

// 1) 收集所有文本产物内容
const texts = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (TEXT_EXT.has(path.extname(entry.name))) {
      texts.push(fs.readFileSync(p, 'utf8'));
    }
  }
})(DIST);
const blob = texts.join('\n');

// 2) 找出未被引用的资源
const assets = fs.readdirSync(ASSET_DIR).filter((f) => {
  return fs.statSync(path.join(ASSET_DIR, f)).isFile();
});
const unused = assets.filter((f) => !blob.includes(f));

let freed = 0;
for (const f of unused) {
  const p = path.join(ASSET_DIR, f);
  freed += fs.statSync(p).size;
  fs.unlinkSync(p);
}

if (unused.length === 0) {
  console.log('[prune] 没有未引用的资源');
} else {
  console.log(
    `[prune] 删除 ${unused.length} 个未引用资源，节省 ${(freed / 1024 / 1024).toFixed(2)} MB`
  );
}
