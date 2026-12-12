(() => {
  const SUPABASE_URL = 'https://bftgnubawqwvpbqkldpm.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4';
  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const slugify = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'hello-story';
  const authorSlug = value => String(value || 'hello-newsroom').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'hello-newsroom';
  const authorNameFor = story => story.author_profile?.public_name || story.author_name || 'Hello? Newsroom';
  const categoryName = value => ({artists:'Artists',music:'Music',announcements:'Announcements',projects:'Projects'}[value] || 'News');
  const dateText = value => value ? new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}) : '';
  const dateTimeText = value => value ? new Date(value).toLocaleString('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC',timeZoneName:'short'}) : '';
  const setMeta = (selector, value) => {
    let node = document.querySelector(selector);
    if (!node) {
      node = document.createElement('meta');
      const match = selector.match(/["']([^"']+)["']/);
      if (!match) return;
      node.setAttribute(selector.startsWith('meta[property=') ? 'property' : 'name', match[1]);
      document.head.appendChild(node);
    }
    node.setAttribute('content', value || '');
  };
  const fallbackImage = '<div class="card-placeholder"></div>';

  if (!client) {
    document.querySelectorAll('.empty-state').forEach(el => el.textContent = 'The newsroom could not connect. Please refresh the page.');
    return;
  }

  async function loadHome() {
    const grid = document.getElementById('storyGrid');
    if (!grid) return;
    grid.innerHTML = '<p class="empty-state">Loading the latest stories…</p>';
    try {
      const { data, error } = await client.from('hello_articles')
        .select('id,slug,title,subtitle,category,thumbnail_url,sections,author_id,author_name,author_profile:hello_journal_profiles!hello_articles_journal_author_fkey(public_name,bio,avatar_url),published_at')
        .eq('status', 'published')
        .not('published_at', 'is', null)
        .order('published_at', { ascending: false });
      if (error) throw error;
    const stories = data || [];
    window.helloStories = stories;
    renderStories();
    const dateNode = document.getElementById('todayDate');
    if (dateNode) dateNode.textContent = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    const lead = document.getElementById('leadStory');
    const side = document.getElementById('sideStories');
    if (stories.length) {
      const first = stories[0];
      lead.innerHTML = `${first.thumbnail_url ? '<img class="lead-image" src="'+esc(first.thumbnail_url)+'" alt="">' : '<div class="lead-placeholder"><span>HELLO?</span></div>'}<div class="lead-story-copy"><div class="story-category">${esc(categoryName(first.category))}</div><h2><a href="/stories/${encodeURIComponent(first.slug)}/">${esc(first.title)}</a></h2><p>${esc(first.subtitle)}</p><div class="story-byline"><a href="/authors/${encodeURIComponent(authorSlug(authorNameFor(first)))}/">${esc(authorNameFor(first))}</a> · ${esc(dateText(first.published_at))}</div></div>`;
      side.innerHTML = stories.slice(1,3).map(story => `<article class="side-story">${story.thumbnail_url ? '<img src="'+esc(story.thumbnail_url)+'" alt="">' : '<div class="card-placeholder"></div>'}<div><div class="story-category">${esc(categoryName(story.category))}</div><h2><a href="/stories/${encodeURIComponent(story.slug)}/">${esc(story.title)}</a></h2><p>${esc(story.subtitle)}</p></div></article>`).join('') || '<article><h2>More from Hrmnx</h2><p>New stories will appear here as they are published.</p></article>';
    }
      const params = new URLSearchParams(location.search);
      if (params.has('story')) await showArticle(params.get('story'));
    } catch (error) {
      console.error('Hello? story feed failed:', error);
      grid.innerHTML = '<p class="empty-state">The story feed could not be loaded. Please refresh the page in a moment.</p>';
      const status = document.getElementById('feedMessage');
      if (status) status.textContent = 'Newsroom connection error: ' + (error?.message || 'Unknown error');
    }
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
    grid.innerHTML = filtered.length ? filtered.map(story => `<article class="story-card"><a href="/stories/${encodeURIComponent(story.slug)}/">${story.thumbnail_url ? '<img src="'+esc(story.thumbnail_url)+'" alt="">' : fallbackImage}</a><div class="story-category">${esc(categoryName(story.category))}</div><h3><a href="/stories/${encodeURIComponent(story.slug)}/">${esc(story.title)}</a></h3><p>${esc(story.subtitle)}</p><div class="story-meta"><a href="/authors/${encodeURIComponent(authorSlug(authorNameFor(story)))}/">${esc(authorNameFor(story))}</a> · ${esc(dateText(story.published_at))}</div></article>`).join('') : '<p class="empty-state">No stories match this search yet.</p>';
  }

  async function showArticle(slug) {
    const { data: story, error } = await client.from('hello_articles').select('*,author_profile:hello_journal_profiles!hello_articles_journal_author_fkey(public_name,bio,avatar_url)').eq('slug',slug).eq('status','published').maybeSingle();
    if (error || !story) return;
    document.getElementById('homePage').hidden = true;
    const page = document.getElementById('articlePage');
    page.hidden = false;
    document.title = story.title + ' | Hello?';
    const articleUrl = new URL('/stories/' + encodeURIComponent(story.slug) + '/', location.origin);
    let canonical = document.querySelector('link[rel="canonical"]'); if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical);} canonical.href=articleUrl.href;
    setMeta('meta[name="description"]',story.subtitle||story.title);
    setMeta('meta[property="og:type"]','article');
    setMeta('meta[property="og:title"]',story.title);
    setMeta('meta[property="og:description"]',story.subtitle||story.title);
    setMeta('meta[property="og:url"]',articleUrl.href);
    if(story.thumbnail_url)setMeta('meta[property="og:image"]',story.thumbnail_url);
    const structuredArticle={"@context":"https://schema.org","@type":"NewsArticle","mainEntityOfPage":{"@type":"WebPage","@id":articleUrl.href},"headline":story.title,"description":story.subtitle||story.title,"datePublished":story.published_at,"dateModified":story.updated_at||story.published_at,"author":{"@type":"Person","name":authorNameFor(story),"url":"https://hello.hrmnx.site/authors/"+authorSlug(authorNameFor(story))+"/",...(story.author_profile?.avatar_url?{"image":story.author_profile.avatar_url}:{})},"publisher":{"@type":"NewsMediaOrganization","name":"Hello?","url":"https://hello.hrmnx.site/","logo":{"@type":"ImageObject","url":"https://hello.hrmnx.site/hello-mark.svg"}},"articleSection":categoryName(story.category),"inLanguage":"en","isAccessibleForFree":true,"articleBody":(story.sections||[]).map(section=>(section.heading?section.heading+"\n":"")+section.body).join("\n\n")};
    if(story.thumbnail_url)structuredArticle.image=[story.thumbnail_url];
    let jsonLd=document.getElementById('helloArticleSchema');if(!jsonLd){jsonLd=document.createElement('script');jsonLd.type='application/ld+json';jsonLd.id='helloArticleSchema';document.head.appendChild(jsonLd);}
    jsonLd.textContent=JSON.stringify(structuredArticle).replace(/</g,'\\u003c');
    page.innerHTML = `<div class="article-topline"><a href="/">Hello?</a> / ${esc(categoryName(story.category))}<div class="article-actions"><button class="article-more-button" type="button" aria-label="Article options" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg></button><div class="article-more-menu" hidden><button type="button" data-article-action="share" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" data-article-action="listen" aria-label="Listen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l5 4V6l-5 4H4Zm12-2a6 6 0 0 1 0 8m2.5-10.5a9.5 9.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div></div><h1>${esc(story.title)}</h1><p class="article-subtitle">${esc(story.subtitle)}</p><div class="article-byline">By <a href="/authors/${encodeURIComponent(authorSlug(authorNameFor(story)))}/">${esc(authorNameFor(story))}</a> · <time datetime="${esc(story.published_at)}">${esc(dateTimeText(story.published_at))}</time></div>${story.thumbnail_url ? '<img class="article-hero" src="'+esc(story.thumbnail_url)+'" alt="">' : ''}${(story.sections || []).map(section => '<section class="article-section">'+(section.heading ? '<h2>'+esc(section.heading)+'</h2>' : '')+esc(section.body).replace(/\n/g,'<br>')+'</section>').join('')}`;
  }


  // Lightweight browser-native narration; no model download or background inference.
  let podcastText = '', podcastSegments = [], podcastMode = 'sentence';
  let podcastLocale = 'en-US', podcastVoice = 'af_heart';
  let podcastDetectedSourceLanguage = null;
  let podcastNativeUtterance = null, podcastNativeMode = true;
  let podcastActive = false, podcastPaused = false, podcastClosing = false, podcastFinished = false;
  let podcastGeneration = 0, podcastSegmentIndex = 0;

  const podcastLanguages = [
    { id: 'en-US', label: 'English · United States' },
    { id: 'en-GB', label: 'English · United Kingdom' },
    { id: 'nl-BE', label: 'Dutch · Belgium' },
    { id: 'nl-NL', label: 'Dutch · Netherlands' },
    { id: 'ja-JP', label: 'Japanese' },
    { id: 'ko-KR', label: 'Korean' },
    { id: 'zh-CN', label: 'Chinese · Mandarin' }
  ];
  function articlePlainText() {
    const page = document.getElementById('articlePage');
    const heading = page.querySelector('h1')?.innerText.trim() || '';
    const subtitle = page.querySelector('.article-subtitle')?.innerText.trim() || '';
    const body = Array.from(page.querySelectorAll('.article-section'))
      .map(section => section.innerText.trim()).filter(Boolean).join('\n\n');
    return [heading, subtitle, body].filter(Boolean).join('\n\n');
  }

  function browserLanguageCode(value) {
    const code = String(value || '').trim().toLowerCase();
    if (code.startsWith('zh')) return 'zh';
    const base = code.split('-')[0];
    return ['en','nl','ja','ko'].includes(base) ? base : null;
  }

  function articleLanguageFallback() {
    return browserLanguageCode(document.documentElement.lang) ||
      browserLanguageCode(navigator.language) || 'en';
  }

  function preparePodcastSourceLanguage() {
    const fallback = articleLanguageFallback();
    podcastDetectedSourceLanguage = fallback;
    if (!('LanguageDetector' in self)) return Promise.resolve(fallback);

    let detectorCreation;
    try {
      // Start model preparation directly from the user's Listen action.
      detectorCreation = self.LanguageDetector.create();
    } catch {
      return Promise.resolve(fallback);
    }

    return detectorCreation.then(async detector => {
      try {
        const results = await detector.detect(articlePlainText());
        const best = Array.isArray(results)
          ? results.slice().sort((a, b) => (b.confidence || 0) - (a.confidence || 0))[0]
          : null;
        podcastDetectedSourceLanguage = browserLanguageCode(best?.detectedLanguage) || fallback;
        return podcastDetectedSourceLanguage;
      } finally {
        detector.destroy?.();
      }
    }).catch(() => fallback);
  }

  function beginBrowserTranslation(text, sourceLanguage, locale, onProgress) {
    const targetLanguage = browserLanguageCode(locale);
    if (!targetLanguage) return Promise.reject(new Error('That narration language is not supported by browser translation.'));
    if (sourceLanguage === targetLanguage) return Promise.resolve(text);
    if (!('Translator' in self)) {
      return Promise.reject(new Error('Built-in translation is not available in this browser. Try the latest Chrome or Edge desktop browser.'));
    }

    let creation;
    try {
      // Translator.create() is called directly inside the Start listening click,
      // allowing the browser to request any required on-device language model.
      creation = self.Translator.create({
        sourceLanguage,
        targetLanguage,
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', event => {
            if (typeof onProgress === 'function') onProgress(Math.round((event.loaded || 0) * 100));
          });
        }
      });
    } catch (error) {
      return Promise.reject(error);
    }

    return creation.then(async translator => {
      try {
        if (typeof translator.measureInputUsage === 'function' &&
            Number.isFinite(translator.inputQuota)) {
          const usage = await translator.measureInputUsage(text);
          if (usage > translator.inputQuota) {
            throw new Error('This article is too long for the browser translation model to process in one request.');
          }
        }
        return await translator.translate(text);
      } finally {
        translator.destroy?.();
      }
    });
  }

  function buildPodcastSegments() {
    podcastSegments = [];
    if (window.Intl && Intl.Segmenter) {
      podcastSegments = Array.from(
        new Intl.Segmenter(podcastLocale, { granularity: 'sentence' }).segment(podcastText),
        item => {
          const text = item.segment.trim();
          const leading = item.segment.indexOf(text);
          const index = item.index + Math.max(0, leading);
          return { text, index, end: index + text.length };
        }
      ).filter(item => item.text);
    } else {
      const expression = /[^.!?。！？]+[.!?。！？]?/g;
      let match;
      while ((match = expression.exec(podcastText))) {
        const text = match[0].trim();
        const leading = match[0].indexOf(text);
        const index = match.index + Math.max(0, leading);
        if (text) podcastSegments.push({ text, index, end: index + text.length });
      }
    }
  }

  function currentNativeVoices(locale = podcastLocale) {
    if (!('speechSynthesis' in window)) return [];
    const prefix = locale.toLowerCase().split('-')[0];
    return window.speechSynthesis.getVoices().filter(voice =>
      voice.lang.toLowerCase().startsWith(prefix)
    );
  }

  function refreshPodcastVoiceSelect(modal) {
    const language = modal.querySelector('#podcast-language').value;
    const select = modal.querySelector('#podcast-voice');
    const note = modal.querySelector('.podcast-voice-note');
    const options = currentNativeVoices(language).map(voice => ({
      id: voice.name, label: voice.name + (voice.localService ? ' · on this device' : '')
    }));
    select.innerHTML = options.length
      ? options.map(voice => '<option value="' + esc(voice.id) + '">' + esc(voice.label) + '</option>').join('')
      : '<option value="">Default device voice</option>';
    const preferred = options.find(voice => voice.id === podcastVoice) || options[0];
    podcastVoice = preferred?.id || '';
    if (preferred) select.value = preferred.id;
    note.textContent = options.length
      ? 'Free voices provided by your browser or operating system. No narration model is downloaded.'
      : 'No matching voice is listed yet. The browser default voice will be used.';
  }

  function showPodcastPreferences() {
    const modal = document.createElement('div');
    modal.className = 'podcast-preferences-backdrop';
    modal.innerHTML = '<section class="podcast-preferences" role="dialog" aria-modal="true" aria-labelledby="podcast-pref-title"><button class="podcast-pref-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button><p class="podcast-kicker">HELLO? · LISTEN</p><h2 id="podcast-pref-title">Set up your listening experience</h2><p class="podcast-pref-description">Choose how the article follows along and select a narrator.</p><div class="podcast-mode-options"><label><input type="radio" name="podcast-mode" value="word"><span><strong>Word</strong><small>Follow one word at a time.</small></span></label><label><input type="radio" name="podcast-mode" value="sentence" checked><span><strong>Sentence</strong><small>Follow the sentence being spoken.</small></span></label></div><label class="podcast-voice-label" for="podcast-language">Narration language</label><select id="podcast-language">' + podcastLanguages.map(language => '<option value="' + language.id + '" ' + (language.id === podcastLocale ? 'selected' : '') + '>' + language.label + '</option>').join('') + '</select><label class="podcast-voice-label podcast-voice-label-spaced" for="podcast-voice">Narrator</label><select id="podcast-voice"></select><p class="podcast-voice-note"></p><p class="podcast-translation-note" aria-live="polite">Checking the article language with your browser…</p><button class="podcast-start" type="button" disabled>Start listening</button></section>';
    document.body.appendChild(modal);
    refreshPodcastVoiceSelect(modal);
    const startButton = modal.querySelector('.podcast-start');
    const translationNote = modal.querySelector('.podcast-translation-note');
    const sourceLanguageReady = preparePodcastSourceLanguage();
    sourceLanguageReady.then(sourceLanguage => {
      if (!modal.isConnected) return;
      startButton.disabled = false;
      translationNote.textContent = 'Translation runs in your browser on this device. The first use may download a language model.';
      if (!('Translator' in self) && sourceLanguage !== browserLanguageCode(modal.querySelector('#podcast-language').value)) {
        translationNote.textContent = 'This browser does not support built-in article translation. Try Chrome or Edge on desktop.';
      }
    });
    const close = () => { modal.classList.add('is-leaving'); setTimeout(() => modal.remove(), 220); };
    modal.querySelector('.podcast-pref-close').addEventListener('click', close);
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    modal.querySelector('#podcast-language').addEventListener('change', () => refreshPodcastVoiceSelect(modal));
    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        if (modal.isConnected) refreshPodcastVoiceSelect(modal);
      }, { once: true });
    }
    modal.querySelector('.podcast-start').addEventListener('click', () => {
      podcastMode = modal.querySelector('input[name="podcast-mode"]:checked')?.value || 'sentence';
      podcastLocale = modal.querySelector('#podcast-language').value;
      podcastVoice = modal.querySelector('#podcast-voice').value;
      const sourceText = articlePlainText();
      const sourceLanguage = podcastDetectedSourceLanguage || articleLanguageFallback();
      const targetLanguage = browserLanguageCode(podcastLocale);
      if (!('Translator' in self) && sourceLanguage !== targetLanguage) {
        translationNote.textContent = 'Built-in translation is unavailable in this browser. The article cannot be translated here.';
        return;
      }
      const translationPromise = beginBrowserTranslation(
        sourceText,
        sourceLanguage,
        podcastLocale,
        percent => {
          const overlayText = document.querySelector('.podcast-live-text');
          const message = 'Downloading translation model… ' + percent + '%';
          if (overlayText) overlayText.textContent = message;
          else if (translationNote) translationNote.textContent = message;
        }
      );
      close();
      startPodcastMode(sourceText, translationPromise);
    });
  }

  function sentenceForIndex(index) {
    return podcastSegments.find(segment => index >= segment.index && index < segment.end)
      || podcastSegments.find(segment => segment.index >= index)
      || podcastSegments[podcastSegments.length - 1];
  }

  function showPodcastPosition(word, index) {
    const node = document.querySelector('.podcast-live-text');
    if (!node) return;
    if (podcastMode === 'word') {
      if (word) node.textContent = word;
      return;
    }
    const sentence = sentenceForIndex(index);
    if (sentence) node.textContent = sentence.text;
  }

  function playNativeArticle(generation, startAt = 0) {
    if (!('speechSynthesis' in window)) throw new Error('This browser does not provide speech narration.');
    window.speechSynthesis.cancel();
    podcastNativeMode = true;
    podcastSegmentIndex = startAt;
    const speakNextSegment = () => {
      if (!podcastActive || generation !== podcastGeneration) return;
      if (podcastSegmentIndex >= podcastSegments.length) {
        const node = document.querySelector('.podcast-live-text');
        if (node) node.textContent = 'Finished listening.';
        podcastPaused = true;
        podcastFinished = true;
        updatePodcastPlayButton();
        return;
      }
      const segment = podcastSegments[podcastSegmentIndex];
      const utterance = new SpeechSynthesisUtterance(segment.text);
      utterance.lang = podcastLocale;
      const selected = currentNativeVoices().find(voice => voice.name === podcastVoice);
      if (selected) utterance.voice = selected;
      podcastNativeUtterance = utterance;
      utterance.onstart = () => {
        if (podcastActive && generation === podcastGeneration) showPodcastPosition('', segment.index);
      };
      utterance.onboundary = event => {
        if (!podcastActive || generation !== podcastGeneration || !Number.isFinite(event.charIndex)) return;
        const index = segment.index + event.charIndex;
        const word = segment.text.slice(event.charIndex).match(/^\\S+/)?.[0] || '';
        showPodcastPosition(word, index);
      };
      utterance.onend = () => {
        if (!podcastActive || generation !== podcastGeneration) return;
        podcastSegmentIndex++;
        speakNextSegment();
      };
      utterance.onerror = event => {
        if (!podcastActive || generation !== podcastGeneration || event.error === 'canceled') return;
        const node = document.querySelector('.podcast-live-text');
        if (node) node.textContent = 'Audio could not be played. Please try again.';
      };
      window.speechSynthesis.speak(utterance);
    };
    speakNextSegment();
  }

  async function startPodcastMode(sourceText, translationPromise) {
    if (!sourceText) return;
    const overlay = document.createElement('section');
    overlay.className = 'podcast-mode';
    overlay.setAttribute('aria-label', 'Podcast mode');
    overlay.innerHTML = '<button class="podcast-exit" type="button" aria-label="Close podcast mode"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button><div class="podcast-live-text" aria-live="polite">Translating article…</div><button class="podcast-play-toggle" type="button" aria-label="Pause" disabled><svg class="podcast-pause-icon" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg><svg class="podcast-play-icon" viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z"/></svg></button>';
    document.body.appendChild(overlay);
    podcastActive = true;
    podcastPaused = false;
    podcastClosing = false;
    podcastFinished = false;
    podcastNativeMode = true;
    const generation = ++podcastGeneration;
    requestAnimationFrame(() => overlay.classList.add('is-visible'));
    overlay.querySelector('.podcast-exit').addEventListener('click', closePodcastMode);
    overlay.querySelector('.podcast-play-toggle').addEventListener('click', togglePodcastPlayback);
    try {
      podcastText = await translationPromise;
      if (!podcastActive || generation !== podcastGeneration) return;
      buildPodcastSegments();
      const playButton = overlay.querySelector('.podcast-play-toggle');
      if (playButton) playButton.disabled = false;
      const liveText = overlay.querySelector('.podcast-live-text');
      if (liveText) liveText.textContent = 'Starting narration…';
      playNativeArticle(generation);
    } catch (error) {
      if (!podcastActive || generation !== podcastGeneration) return;
      const node = document.querySelector('.podcast-live-text');
      if (node) node.textContent = error?.message || 'The article could not be translated. Please try again.';
    }
  }

  function updatePodcastPlayButton() {
    const button = document.querySelector('.podcast-play-toggle');
    if (!button) return;
    button.setAttribute('aria-label', podcastPaused ? 'Play' : 'Pause');
    button.classList.toggle('is-paused', podcastPaused);
  }

  function togglePodcastPlayback() {
    if (!podcastActive) return;
    if (podcastPaused && podcastFinished) {
      podcastPaused = false;
      podcastFinished = false;
      updatePodcastPlayButton();
      const generation = ++podcastGeneration;
      playNativeArticle(generation, 0);
      return;
    }
    if (podcastPaused) {
      podcastPaused = false;
      window.speechSynthesis?.resume();
    } else {
      podcastPaused = true;
      window.speechSynthesis?.pause();
    }
    updatePodcastPlayButton();
  }

  function closePodcastMode() {
    if (podcastClosing) return;
    podcastClosing = true;
    podcastActive = false;
    podcastGeneration++;
    window.speechSynthesis?.cancel();
    podcastNativeUtterance = null;
    podcastPaused = false;
    podcastFinished = false;
    const overlay = document.querySelector('.podcast-mode');
    if (overlay) {
      overlay.classList.remove('is-visible');
      setTimeout(() => overlay.remove(), 520);
    }
  }

  document.addEventListener('click',event=>{
    const more=event.target.closest('.article-more-button');
    if(more) {
      const menu=more.parentElement.querySelector('.article-more-menu');
      const open=menu.hidden; menu.hidden=!open; more.setAttribute('aria-expanded',String(open)); return;
    }
    const action=event.target.closest('[data-article-action]');
    if(action) {
      const menu=action.closest('.article-more-menu'); menu.hidden=true;
      menu.parentElement.querySelector('.article-more-button')?.setAttribute('aria-expanded','false');
      if(action.dataset.articleAction==='listen') showPodcastPreferences();
      if(action.dataset.articleAction==='share') {
        const url=location.href;
        if(navigator.share) navigator.share({title:document.title,url}).catch(()=>{});
        else if(navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(()=>{const msg=document.getElementById('feedMessage');if(msg)msg.textContent='Article link copied.';}).catch(()=>{});
      }
      return;
    }
    if(!event.target.closest('.article-actions')) {
      document.querySelectorAll('.article-more-menu').forEach(menu=>menu.hidden=true);
      document.querySelectorAll('.article-more-button').forEach(button=>button.setAttribute('aria-expanded','false'));
    }
  });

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
  if (notice && settings) {
    if (stored) settings.hidden = false; else notice.hidden = false;
    function setCookieChoice(value) { try{localStorage.setItem('hello-cookie-choice',value)}catch{} notice.hidden=true;settings.hidden=false; }
    document.getElementById('acceptCookies')?.addEventListener('click',()=>setCookieChoice('all'));
    document.getElementById('necessaryCookies')?.addEventListener('click',()=>setCookieChoice('necessary'));
    settings.addEventListener('click',()=>{notice.hidden=false;settings.hidden=true;});
  }
})();