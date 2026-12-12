import fs from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://hello.hrmnx.site';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Missing Supabase environment configuration.');
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const safeJson = value => JSON.stringify(value).replace(/</g, '\\u003c');
const categoryName = value => ({artists:'Artists',music:'Music',announcements:'Announcements',projects:'Projects'}[value] || 'News');
const dateTimeText = value => new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC',timeZoneName:'short'}).format(new Date(value));
const endpoint = new URL('/rest/v1/hello_articles', SUPABASE_URL);
endpoint.search = new URLSearchParams({select:'id,slug,title,subtitle,category,thumbnail_url,sections,author_id,author_name,status,published_at,updated_at',status:'eq.published',published_at:'not.is.null',order:'published_at.desc',limit:'1000'}).toString();
const response = await fetch(endpoint,{headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY}});
if(!response.ok) throw new Error('Supabase article fetch failed ('+response.status+'): '+await response.text());
const articles = await response.json();
if(!Array.isArray(articles)) throw new Error('Unexpected Supabase article response.');
const profileIds=[...new Set(articles.map(a=>a.author_id).filter(Boolean))];
const profileById=new Map();
if(profileIds.length){
  const profileEndpoint=new URL('/rest/v1/hello_journal_profiles',SUPABASE_URL);
  profileEndpoint.search=new URLSearchParams({select:'user_id,public_name,bio,avatar_url',user_id:'in.('+profileIds.join(',')+')'}).toString();
  const profileResponse=await fetch(profileEndpoint,{headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY}});
  if(!profileResponse.ok) throw new Error('Supabase Hello journalist profile fetch failed ('+profileResponse.status+'): '+await profileResponse.text());
  const profileRows=await profileResponse.json();
  for(const profile of profileRows) profileById.set(profile.user_id,profile);
}
const root = path.join(process.cwd(),'stories');
await fs.mkdir(root,{recursive:true});
const manifestPath = path.join(root,'.generated-slugs.json');
let previous = [];
try { previous = JSON.parse(await fs.readFile(manifestPath,'utf8')); } catch {}
const current = [];
const xml = value => esc(value).replace(/&#39;/g,'&apos;');

const authorSlug = name => String(name || 'hello-newsroom').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'hello-newsroom';
const authors = [...new Map(articles.map(article => { const profile=profileById.get(article.author_id); const name=String(profile?.public_name||article.author_name||'Hello? Newsroom').trim(); const key=article.author_id||name; return [key,{id:article.author_id||null,name,slug:authorSlug(name),bio:profile?.bio||'',avatar_url:profile?.avatar_url||null,articles:[]}]; })).values()];
for (const author of authors) author.articles = articles.filter(a => author.id ? a.author_id===author.id : String(a.author_name||'Hello? Newsroom').trim()===author.name);
authors.sort((a,b) => a.name.localeCompare(b.name));
const authorForArticle = article => authors.find(a => a.id && a.id===article.author_id) || authors.find(a => !a.id && a.name===String(article.author_name||'Hello? Newsroom').trim()) || {name:String(article.author_name||'Hello? Newsroom').trim(),slug:authorSlug(article.author_name)};

const sectionHtml = section => '<section class="article-section">'+(section.heading?'<h2>'+esc(section.heading)+'</h2>':'')+(section.body?'<p>'+esc(section.body).split(/\r?\n/).join('<br>\n')+'</p>':'')+'</section>';

for(const article of articles){
  const slug=String(article.slug||'');
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Unsafe article slug: '+slug);
  current.push(slug);
  const canonical=SITE+'/stories/'+slug+'/';
  const published=new Date(article.published_at).toISOString();
  const modified=new Date(article.updated_at||article.published_at).toISOString();
  const sections=Array.isArray(article.sections)?article.sections:[];
  const author=authorForArticle(article);
  const authorName=author.name;
  const authorUrl=SITE+'/authors/'+author.slug+'/';
  const schema={'@context':'https://schema.org','@type':'NewsArticle',mainEntityOfPage:{'@type':'WebPage','@id':canonical},headline:article.title,description:article.subtitle||article.title,datePublished:published,dateModified:modified,author:{'@type':'Person',name:authorName,url:authorUrl,...(author.avatar_url?{image:author.avatar_url}:{})},publisher:{'@type':'NewsMediaOrganization',name:'Hello?',url:SITE+'/',logo:{'@type':'ImageObject',url:SITE+'/hello-mark.svg'}},articleSection:categoryName(article.category),inLanguage:'en',isAccessibleForFree:true,articleBody:sections.map(s=>[s.heading,s.body].filter(Boolean).join('\n')).join('\n\n')};
  if(article.thumbnail_url) schema.image=[article.thumbnail_url];
  const imageMeta=article.thumbnail_url?'<meta property="og:image" content="'+esc(article.thumbnail_url)+'">\n':'';
  const hero=article.thumbnail_url?'<img class="article-hero" src="'+esc(article.thumbnail_url)+'" alt="'+esc(article.title)+'">\n':'';
  const body=sections.map(sectionHtml).join('\n');
  const html=[
'<!doctype html>','<html lang="en"><head>','<meta charset="utf-8">','<meta name="viewport" content="width=device-width,initial-scale=1">','<meta name="theme-color" content="#ffffff">','<meta name="robots" content="index, follow, max-image-preview:large">',
'<link rel="canonical" href="'+esc(canonical)+'">','<meta name="description" content="'+esc(article.subtitle||article.title)+'">',
'<meta property="og:type" content="article"><meta property="og:site_name" content="Hello?">',
'<meta property="og:title" content="'+esc(article.title)+'"><meta property="og:description" content="'+esc(article.subtitle||article.title)+'">',
'<meta property="og:url" content="'+esc(canonical)+'">'+imageMeta,
'<meta property="article:published_time" content="'+esc(published)+'"><meta property="article:modified_time" content="'+esc(modified)+'">',
'<title>'+esc(article.title)+' | Hello?</title>',
'<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
'<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Noto+Sans+JP:wght@400;500;600;700&family=Noto+Sans+KR:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;600;700&display=swap" rel="stylesheet">',
'<link rel="stylesheet" href="/styles.css?v=20261212"><script type="application/ld+json">'+safeJson(schema)+'</script>','</head><body>',
'<div class="top-rule"></div><header class="site-header"><div class="masthead"><a class="brand" href="/" aria-label="Hello? home"><span>Hello?</span></a><div class="masthead-tools"><a class="portal-shortcut" href="/">Back to stories</a></div></div></header>',
'<main id="articlePage" class="article-page"><div class="article-topline"><a href="/">Hello?</a><span>'+esc(categoryName(article.category))+'</span><div class="article-actions"><button class="article-more-button" type="button" aria-label="Article options" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg></button><div class="article-more-menu" hidden><button type="button" data-article-action="share" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" data-article-action="listen" aria-label="Listen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l5 4V6l-5 4H4Zm12-2a6 6 0 0 1 0 8m2.5-10.5a9.5 9.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div></div>',
'<h1>'+esc(article.title)+'</h1><p class="article-subtitle">'+esc(article.subtitle||'')+'</p>',
'<div class="article-byline">By <a href="'+esc(authorUrl)+'">'+esc(authorName)+'</a> · <time datetime="'+esc(published)+'">'+esc(dateTimeText(published))+'</time></div>',
hero,body,'</main>',
'<footer class="site-footer"><span>© 2026 Hrmnx Entertainment</span><nav aria-label="Publication information"><a href="/about.html">About Hello?</a><a href="/authors/">Our authors</a><a href="/editorial-policy.html">Editorial standards</a><a href="mailto:business@yumeworldyami.net">Contact</a></nav></footer>',
'<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/dist/umd/supabase.min.js"></script><script src="/app.js?v=20261212-seo"></script>',
'</body></html>'
  ].join('\n');
  const dir=path.join(root,slug);
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'index.html'),html,'utf8');
}

const authorRoot=path.join(process.cwd(),'authors');
await fs.mkdir(authorRoot,{recursive:true});
const authorManifestPath=path.join(authorRoot,'.generated-slugs.json');
let previousAuthors=[];
try { previousAuthors=JSON.parse(await fs.readFile(authorManifestPath,'utf8')); } catch {}
const currentAuthors=authors.map(author=>author.slug);
for(const stale of previousAuthors){
  if(!currentAuthors.includes(stale)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(stale)) await fs.rm(path.join(authorRoot,stale),{recursive:true,force:true});
}
await fs.writeFile(authorManifestPath,JSON.stringify(currentAuthors.sort(),null,2)+'\\n','utf8');
const initials = name => String(name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase() || 'H';
const cards=authors.map(a=>'<article class="author-card"><a class="author-avatar" href="/authors/'+esc(a.slug)+'/" aria-hidden="true">'+(a.avatar_url?'<img src="'+esc(a.avatar_url)+'" alt="" loading="lazy">':esc(initials(a.name)))+'</a><div><h2><a href="/authors/'+esc(a.slug)+'/">'+esc(a.name)+'</a></h2><p>'+a.articles.length+' '+(a.articles.length===1?'published story':'published stories')+'</p>'+(a.bio?'<p class="author-card-bio">'+esc(a.bio)+'</p>':'')+'</div></article>').join('\n');
const indexHtml='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index, follow"><link rel="canonical" href="'+SITE+'/authors/"><meta name="description" content="Meet the writers behind Hello? news and stories."><title>Our authors | Hello?</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Noto+Sans+JP:wght@400;500;600;700&family=Noto+Sans+KR:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/styles.css?v=20261212-authors"></head><body><div class="top-rule"></div><header class="site-header"><div class="masthead"><a class="brand" href="/" aria-label="Hello? home"><svg class="brand-phone" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M8 4.5c-1.7 0-3 1.4-3 3.1 0 9.8 8 17.9 17.9 17.9 1.7 0 3.1-1.4 3.1-3.1v-3.1l-6.2-2.6-2.5 3.4a15 15 0 0 1-6.8-6.8l3.4-2.5-2.6-6.3H8Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Hello?</span></a><div class="masthead-tools"><a class="portal-shortcut" href="/">Back to stories</a></div></div></header><main class="authors-page"><div class="authors-kicker">HELLO? / THE NEWSROOM</div><h1>Our authors</h1><p class="authors-intro">Meet the people credited with the stories published by Hello?.</p><div class="authors-grid">'+(cards||'<p>No author profiles are available yet.</p>')+'</div></main><footer class="site-footer"><span>© 2026 Hrmnx Entertainment</span><nav><a href="/about.html">About Hello?</a><a href="/editorial-policy.html">Editorial standards</a><a href="mailto:business@yumeworldyami.net">Contact</a></nav></footer></body></html>';
await fs.writeFile(path.join(authorRoot,'index.html'),indexHtml,'utf8');
for(const author of authors){
 const url=SITE+'/authors/'+author.slug+'/';
 const schema={'@context':'https://schema.org','@type':'ProfilePage',mainEntity:{'@type':'Person',name:author.name,url,...(author.bio?{description:author.bio}:{}),...(author.avatar_url?{image:author.avatar_url}:{})},isPartOf:{'@type':'NewsMediaOrganization',name:'Hello?',url:SITE+'/'}};
 const stories=author.articles.map(a=>'<article class="author-story"><div class="story-category">'+esc(categoryName(a.category))+'</div><h2><a href="/stories/'+encodeURIComponent(a.slug)+'/">'+esc(a.title)+'</a></h2>'+(a.subtitle?'<p>'+esc(a.subtitle)+'</p>':'')+'<time datetime="'+esc(new Date(a.published_at).toISOString())+'">'+esc(dateTimeText(a.published_at))+'</time></article>').join('\n');
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index, follow"><link rel="canonical" href="'+esc(url)+'"><meta name="description" content="'+esc(author.bio||('Articles written by '+author.name+' for Hello?.'))+'"><title>'+esc(author.name)+' | Hello? author</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Noto+Sans+JP:wght@400;500;600;700&family=Noto+Sans+KR:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;600;700&display=swap" rel="stylesheet"><link rel="stylesheet" href="/styles.css?v=20261212-authors"><script type="application/ld+json">'+safeJson(schema)+'</script></head><body><div class="top-rule"></div><header class="site-header"><div class="masthead"><a class="brand" href="/" aria-label="Hello? home"><svg class="brand-phone" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M8 4.5c-1.7 0-3 1.4-3 3.1 0 9.8 8 17.9 17.9 17.9 1.7 0 3.1-1.4 3.1-3.1v-3.1l-6.2-2.6-2.5 3.4a15 15 0 0 1-6.8-6.8l3.4-2.5-2.6-6.3H8Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Hello?</span></a><div class="masthead-tools"><a class="portal-shortcut" href="/authors/">All authors</a></div></div></header><main class="author-profile"><a class="authors-back" href="/authors/">All authors</a><div class="author-profile-heading"><div class="author-avatar author-avatar-large" aria-hidden="true">'+(author.avatar_url?'<img src="'+esc(author.avatar_url)+'" alt="">':esc(initials(author.name)))+'</div><div><div class="authors-kicker">HELLO? / AUTHOR</div><h1>'+esc(author.name)+'</h1><p>'+author.articles.length+' '+(author.articles.length===1?'published story':'published stories')+'</p></div></div>'+(author.bio?'<p class="author-bio">'+esc(author.bio)+'</p>':'')+'<section class="author-articles"><h2>Stories by '+esc(author.name)+'</h2>'+stories+'</section></main><footer class="site-footer"><span>© 2026 Hrmnx Entertainment</span><nav><a href="/about.html">About Hello?</a><a href="/editorial-policy.html">Editorial standards</a><a href="mailto:business@yumeworldyami.net">Contact</a></nav></footer></body></html>';
 const dir=path.join(authorRoot,author.slug);await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'index.html'),html,'utf8');
}

for(const stale of previous){
  if(!current.includes(stale)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(stale)) await fs.rm(path.join(root,stale),{recursive:true,force:true});
}
await fs.writeFile(manifestPath,JSON.stringify(current.sort(),null,2)+'\n','utf8');
const entries=[{url:'/'},{url:'/about.html'},{url:'/editorial-policy.html'},{url:'/authors/'},...authors.map(a=>({url:'/authors/'+a.slug+'/'})),...articles.map(a=>({url:'/stories/'+a.slug+'/',date:a.updated_at||a.published_at}))];
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries.map(e=>'  <url><loc>'+xml(SITE+e.url)+'</loc>'+(e.date?'<lastmod>'+new Date(e.date).toISOString()+'</lastmod>':'')+'</url>').join('\n')+'\n</urlset>\n';
await fs.writeFile('sitemap.xml',sitemap,'utf8');
const cutoff=Date.now()-2*24*60*60*1000;
const recent=articles.filter(a=>new Date(a.published_at).getTime()>=cutoff);
const news='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'+recent.map(a=>'  <url><loc>'+xml(SITE+'/stories/'+a.slug+'/')+'</loc><news:news><news:publication><news:name>Hello?</news:name><news:language>en</news:language></news:publication><news:publication_date>'+new Date(a.published_at).toISOString()+'</news:publication_date><news:title>'+xml(a.title)+'</news:title></news:news></url>').join('\n')+'\n</urlset>\n';
await fs.writeFile('news-sitemap.xml',news,'utf8');
console.log('Generated '+articles.length+' crawlable article pages and '+recent.length+' recent news sitemap entries.');
