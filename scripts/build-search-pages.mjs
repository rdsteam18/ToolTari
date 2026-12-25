import { readFile, readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const dist = join(root, 'dist');
const site = (process.env.VITE_SITE_URL || 'https://www.tooltari.in').replace(/\/$/, '');
if (!/^https:\/\/(?:www\.)?tooltari\.(?:in|com)$/.test(site)) throw new Error('Invalid ToolTari site origin.');
const guide = JSON.parse(await readFile(join(root, 'src/data/tool-guidance.json'), 'utf8'));
const categories = JSON.parse(await readFile(join(root, 'src/data/category_hubs.json'), 'utf8'));
const tools = [];
for (const filename of (await readdir(join(root, 'src/toolRegistry'))).filter(name => name.endsWith('.tools.ts'))) {
  const source = await readFile(join(root, 'src/toolRegistry', filename), 'utf8');
  const {outputText} = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.ESNext}});
  const module = await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
  for (const value of Object.values(module)) if (Array.isArray(value)) tools.push(...value);
}
for (const tool of tools) {
  if (!guide[tool.id]) throw new Error('Missing tool guide: '+tool.id);
  if (tool.id === 'instagram-downloader') tool.status = 'coming-soon';
}
const active = tools.filter(tool => tool.status === 'active');
const esc = value => String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const json = value => JSON.stringify(value).replace(/</g,'\\u003c');
const base = await readFile(join(dist,'index.html'),'utf8');
const links = list => '<ul>'+list.map(t => '<li><a href="'+esc(t.slug)+'">'+esc(t.name)+'</a> – '+esc(guide[t.id].description)+'</li>').join('')+'</ul>';
const pages = [];
const make = (path, title, description, content, schema, noindex = false) => {
  pages.push({path,title,description,content,schema,noindex});
};
make('/','Free PDF, Image, Video and Text Tools | ToolTari','Free-to-use browser tools to merge PDFs, convert images, edit video and audio, and perform text utilities.','<h1>Every tool you need to work with PDFs, images &amp; more</h1><p>Choose an available tool.</p>'+links(active),{'@context':'https://schema.org','@type':'WebSite',name:'ToolTari',url:site});
make('/tools','All Online Tools | ToolTari','Browse ToolTari’s available PDF, image, audio, video and developer tools.','<h1>All tools</h1>'+links(active));
for (const [slug,category] of Object.entries(categories)) {
  const members = active.filter(t=>t.categorySlug===slug);
  if (!members.length) continue;
  const desc = category.description;
  make('/'+slug,category.title+' Online | ToolTari',desc,'<h1>'+esc(category.title)+'</h1><p>'+esc(desc)+'</p>'+links(members),{'@context':'https://schema.org','@type':'ItemList',itemListElement:members.map((t,i)=>({'@type':'ListItem',position:i+1,url:site+t.slug}))});
}
for (const t of tools) {
  const g = guide[t.id];
  const body = '<h1>'+esc(t.name)+'</h1><p>'+esc(g.description)+'</p><h2>How to use '+esc(t.name)+'</h2><ol>'+
    g.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol><h2>Limitations</h2><p>'+esc(g.limitations)+'</p><p><a href="/'+esc(t.categorySlug)+'">Browse more '+esc(t.categorySlug.replace('-',' '))+'</a></p>';
  make(t.slug,t.name+' Online | ToolTari',g.description,body,
    t.status==='active'?{'@context':'https://schema.org','@type':'WebApplication',name:t.name,description:g.description,url:site+t.slug,applicationCategory:'ProductivityApplication',operatingSystem:'Any browser'}:undefined,
    t.status!=='active');
}
const blogs = JSON.parse(await readFile(join(root,'src/data/blog.json'),'utf8'));
const blogLinks = '<ul>'+blogs.map(post=>'<li><a href="/blog/'+esc(post.id)+'">'+esc(post.title)+'</a></li>').join('')+'</ul>';
make('/blog','ToolTari Guides and Articles','Read ToolTari guides for working with files, images and productivity tools.','<h1>Blog and guides</h1>'+blogLinks);
for(const post of blogs) {
  make('/blog/'+post.id,post.title+' | ToolTari',post.description,'<h1>'+esc(post.title)+'</h1><p>'+esc(post.description)+'</p><p><a href="/blog">Browse guides</a></p>',
    {'@context':'https://schema.org','@type':'Article',headline:post.title,description:post.description,url:site+'/blog/'+post.id});
}
const information = {
  '/about':['About ToolTari','Learn about ToolTari and its online utility tools.'],
  '/contact':['Contact ToolTari','Contact support for bugs, requests or security questions.'],
  '/privacy-policy':['Privacy Policy','Learn how ToolTari handles browser files, local history and external requests.'],
  '/terms':['Terms of Service','Review ToolTari usage and resource limits.'],
  '/cookie-policy':['Cookie Policy','Information about browser storage and advertising cookies.'],
  '/disclaimer':['Disclaimer','Understand output, file-format and availability limitations.'],
  '/security':['Security','Read ToolTari’s processing boundaries and practical security guidance.'],
  '/status':['Tool Availability','Review tool availability and browser requirements.'],
  '/history':['My Tool History','View activity saved in this browser.'],
  '/authors/rajput-devdhar-singh':['Rajput Devdhar Singh','ToolTari founder and author.'],
  '/account':['My Account','Usage and subscription account settings.'],
  '/admin':['Admin Dashboard','Restricted administrative settings.']
};
for (const [path,[title,description]] of Object.entries(information))make(path,title+' | ToolTari',description,'<h1>'+esc(title)+'</h1><p>'+esc(description)+'</p><p><a href="/tools">Browse ToolTari</a></p>',undefined,['/history','/account','/admin'].includes(path));
make('/404','Page not found | ToolTari','The requested page does not exist.','<h1>Page not found</h1><p><a href="/tools">Browse tools</a></p>',undefined,true);
for (const p of pages) {
  let html = base.replace(/<title>[\s\S]*?<\/title>/i,'<title>'+esc(p.title)+'</title>');
  html = html.replace(/<meta\s+(?:name|property)="(?:description|robots|og:[^"]+|twitter:[^"]+)"[^>]*>/gi,'');
  html = html.replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>/gi,'');
  const url = site+(p.path==='/'?'/':p.path);
  const head = '<meta name="description" content="'+esc(p.description)+'">\n<meta name="robots" content="'+(p.noindex?'noindex, follow':'index, follow')+'">\n'+
    (p.noindex?'':'<link rel="canonical" href="'+esc(url)+'">\n')+
    '<meta property="og:title" content="'+esc(p.title)+'">\n<meta property="og:description" content="'+esc(p.description)+'">\n<meta property="og:url" content="'+esc(url)+'">\n<meta property="og:type" content="website">\n<meta property="og:image" content="'+site+'/assets/img/og-image.png">\n'+
    '<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="'+esc(p.title)+'">\n<meta name="twitter:description" content="'+esc(p.description)+'">\n'+
    (p.schema?'<script type="application/ld+json" id="jsonld-schema">'+json(p.schema)+'</script>\n':'');
  html = html.replace('</head>',head+'</head>').replace('<div id="root"></div>','<div id="root"><main class="max-w-5xl mx-auto p-6"><p><a href="/">ToolTari</a></p>'+p.content+'<p>JavaScript is needed to run file processing tools.</p></main></div>');
  const file = p.path==='/'?join(dist,'index.html'):join(dist,...p.path.slice(1).split('/'),'index.html');
  await mkdir(file.slice(0,file.lastIndexOf('/')),{recursive:true});
  await writeFile(file,html);
  if (p.path==='/404') await writeFile(join(dist,'404.html'),html);
}
const indexed = pages.filter(p=>!p.noindex);
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+indexed.map(p=>'<url><loc>'+esc(site+p.path)+'</loc></url>').join('\n')+'\n</urlset>\n';
await writeFile(join(dist,'sitemap.xml'),sitemap);
await rm(join(dist,'sitemap-tools.xml'),{force:true});
await rm(join(dist,'sitemap-blog.xml'),{force:true});
await writeFile(join(dist,'robots.txt'),'User-agent: *\nAllow: /\n\nSitemap: '+site+'/sitemap.xml\n');
console.log(`Generated ${pages.length} search-ready pages (${indexed.length} indexable), including ${active.length} available tool pages.`);
