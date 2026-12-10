(() => {
  const SUPABASE_URL = 'https://bftgnubawqwvpbqkldpm.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4';
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const slugify = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'hello-story';
  const categoryName = value => ({artists:'Artists',music:'Music',announcements:'Announcements',projects:'Projects'}[value] || 'News');
  const dateText = value => value ? new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}) : '';
  const fallbackImage = '<div class="card-placeholder"></div>';

  if (!client) {
    document.querySelectorAll('.empty-state').forEach(el => el.textContent = 'The newsroom could not connect. Please refresh the page.');
    return;
  }

  async function loadHome() {
    const grid = document.getElementById('storyGrid');
    if (!grid) return;
    const { data, error } = await client.from('hello_articles').select('id,slug,title,subtitle,category,thumbnail_url,sections,author_name,published_at').eq('status','published').order('published_at',{ascending:false});
    if (error) {
      grid.innerHTML = '<p class="empty-state">News stories are temporarily unavailable. Please try again later.</p>';
      return;
    }
    const stories = data || [];
    window.helloStories = stories;
    renderStories();
    const dateNode = document.getElementById('todayDate');
    if (dateNode) dateNode.textContent = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const lead = document.getElementById('leadStory');
    const side = document.getElementById('sideStories');
    if (stories.length) {
      const first = stories[0];
      lead.innerHTML = `${first.thumbnail_url ? '<img class="lead-image" src="'+esc(first.thumbnail_url)+'" alt="">' : '<div class="lead-placeholder"><span>HELLO?</span></div>'}<div class="lead-story-copy"><div class="story-category">${esc(categoryName(first.category))}</div><h2><a href="/?story=${encodeURIComponent(first.slug)}">${esc(first.title)}</a></h2><p>${esc(first.subtitle)}</p><div class="story-byline">${esc(first.author_name)} · ${esc(dateText(first.published_at))}</div></div>`;
      side.innerHTML = stories.slice(1,3).map(story => `<article class="side-story">${story.thumbnail_url ? '<img src="'+esc(story.thumbnail_url)+'" alt="">' : '<div class="card-placeholder"></div>'}<div><div class="story-category">${esc(categoryName(story.category))}</div><h2><a href="/?story=${encodeURIComponent(story.slug)}">${esc(story.title)}</a></h2><p>${esc(story.subtitle)}</p></div></article>`).join('') || '<article><h2>More from Hrmnx</h2><p>New stories will appear here as they are published.</p></article>';
    }
    const params = new URLSearchParams(location.search);
    if (params.has('story')) await showArticle(params.get('story'));
  }

  function renderStories() {
    const grid = document.getElementById('storyGrid');
    if (!grid) return;
    const query = (document.getElementById('storySearch')?.value || '').trim().toLowerCase();
    const category = document.querySelector('.category-nav a.active')?.dataset.category || 'all';
    const filtered = (window.helloStories || []).filter(story => {
      const matchesCategory = category === 'all' || story.category === category;
      const matchesQuery = !query || [story.title,story.subtitle,story.author_name,categoryName(story.category)].join(' ').toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
    document.getElementById('sectionTitle').textContent = category === 'all' ? 'Latest stories' : categoryName(category);
    document.getElementById('storyCount').textContent = filtered.length ? filtered.length + (filtered.length === 1 ? ' story' : ' stories') : '';
    grid.innerHTML = filtered.length ? filtered.map(story => `<article class="story-card"><a href="/?story=${encodeURIComponent(story.slug)}">${story.thumbnail_url ? '<img src="'+esc(story.thumbnail_url)+'" alt="">' : fallbackImage}</a><div class="story-category">${esc(categoryName(story.category))}</div><h3><a href="/?story=${encodeURIComponent(story.slug)}">${esc(story.title)}</a></h3><p>${esc(story.subtitle)}</p><div class="story-meta">${esc(story.author_name)} · ${esc(dateText(story.published_at))}</div></article>`).join('') : '<p class="empty-state">No stories match this search yet.</p>';
  }

  async function showArticle(slug) {
    const { data: story, error } = await client.from('hello_articles').select('*').eq('slug',slug).eq('status','published').maybeSingle();
    if (error || !story) return;
    document.getElementById('homePage').hidden = true;
    const page = document.getElementById('articlePage');
    page.hidden = false;
    document.title = story.title + ' | Hello?';
    page.innerHTML = `<div class="article-topline"><a href="/">Hello?</a> / ${esc(categoryName(story.category))}</div><h1>${esc(story.title)}</h1><p class="article-subtitle">${esc(story.subtitle)}</p><div class="article-byline">By ${esc(story.author_name)} · ${esc(dateText(story.published_at))}</div>${story.thumbnail_url ? '<img class="article-hero" src="'+esc(story.thumbnail_url)+'" alt="">' : ''}${(story.sections || []).map(section => '<section class="article-section">'+(section.heading ? '<h2>'+esc(section.heading)+'</h2>' : '')+esc(section.body).replace(/\n/g,'<br>')+'</section>').join('')}`;
  }

  document.querySelectorAll('.category-nav a').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    document.querySelectorAll('.category-nav a').forEach(item => item.classList.remove('active'));
    link.classList.add('active');
    renderStories();
  }));
  document.getElementById('storySearch')?.addEventListener('input',renderStories);
  loadHome();

  const notice = document.getElementById('cookieNotice');
  const settings = document.getElementById('cookieSettings');
  const stored = (()=>{try{return localStorage.getItem('hello-cookie-choice')}catch{return null}})();
  if (stored) settings.hidden = false; else notice.hidden = false;
  function setCookieChoice(value) { try{localStorage.setItem('hello-cookie-choice',value)}catch{} notice.hidden=true;settings.hidden=false; }
  document.getElementById('acceptCookies')?.addEventListener('click',()=>setCookieChoice('all'));
  document.getElementById('necessaryCookies')?.addEventListener('click',()=>setCookieChoice('necessary'));
  settings?.addEventListener('click',()=>{notice.hidden=false;settings.hidden=true;});
})();