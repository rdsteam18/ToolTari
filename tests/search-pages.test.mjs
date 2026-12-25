import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {join} from 'node:path';
const sitemap=await readFile('dist/sitemap.xml','utf8');
const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
test('sitemap contains unique canonical pages',()=>{assert.ok(urls.length>=80);assert.equal(new Set(urls).size,urls.length);});
test('every indexed page has matching static canonical, title, description, robots',async()=>{
 for(const url of urls){
  const path=new URL(url).pathname;
  const html=await readFile(join('dist',path.slice(1),'index.html'),'utf8');
  assert.ok(html.includes('rel="canonical" href="'+url+'"'),url);
  assert.match(html,/<title>[^<]+<\/title>/);assert.match(html,/<meta name="description" content="[^"]+"/);
  assert.match(html,/<meta name="robots" content="index, follow"/);
 }
});
test('admin/history, unavailable tools and 404 are noindex',async()=>{
 for (const path of ['admin','account','history','404','pdf-tools/unlock-pdf','video-tools/instagram-downloader']){
  const html=await readFile(join('dist',path,'index.html'),'utf8');assert.match(html,/<meta name="robots" content="noindex, follow"/);
  assert.ok(!urls.some(u=>new URL(u).pathname==='/'+path));
 }
});
test('OG image exists and stale generated sitemaps removed',async()=>{
 await access('dist/assets/img/og-image.png');
 await assert.rejects(access('dist/sitemap-tools.xml'));await assert.rejects(access('dist/sitemap-blog.xml'));
});
