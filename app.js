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
    page.innerHTML = `<div class="article-topline"><a href="/">Hello?</a> / ${esc(categoryName(story.category))}<div class="article-actions"><button class="article-more-button" type="button" aria-label="Article options" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg></button><div class="article-more-menu" hidden><button type="button" data-article-action="share" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" data-article-action="listen" aria-label="Listen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l5 4V6l-5 4H4Zm12-2a6 6 0 0 1 0 8m2.5-10.5a9.5 9.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div></div><h1>${esc(story.title)}</h1><p class="article-subtitle">${esc(story.subtitle)}</p><div class="article-byline">By ${esc(story.author_name)} · ${esc(dateText(story.published_at))}</div>${story.thumbnail_url ? '<img class="article-hero" src="'+esc(story.thumbnail_url)+'" alt="">' : ''}${(story.sections || []).map(section => '<section class="article-section">'+(section.heading ? '<h2>'+esc(section.heading)+'</h2>' : '')+esc(section.body).replace(/\n/g,'<br>')+'</section>').join('')}`;
  }


  // Free, on-device podcast narration. English uses Kokoro through HeadTTS;
  // other selected languages use the voices already installed on the listener's device.
  let podcastText = '', podcastSegments = [], podcastMode = 'sentence';
  let podcastLocale = 'en-US', podcastVoice = 'af_heart';
  let podcastEngine = null, podcastAudioCtx = null, podcastSource = null;
  let podcastNativeUtterance = null, podcastNativeMode = false;
  let podcastActive = false, podcastPaused = false, podcastClosing = false, podcastFinished = false, podcastFrame = 0;
  let podcastWordEvents = [], podcastWordIndex = 0, podcastCurrentStartedAt = 0;
  let podcastGeneration = 0;

  const podcastLanguages = [
    { id: 'en-US', label: 'English · United States' },
    { id: 'en-GB', label: 'English · United Kingdom' },
    { id: 'nl-BE', label: 'Dutch · Belgium' },
    { id: 'nl-NL', label: 'Dutch · Netherlands' },
    { id: 'ja-JP', label: 'Japanese' },
    { id: 'ko-KR', label: 'Korean' },
    { id: 'zh-CN', label: 'Chinese · Mandarin' }
  ];
  const kokoroVoices = [
    { id: 'af_heart', label: 'Heart · warm, expressive' },
    { id: 'af_bella', label: 'Bella · clear, friendly' },
    { id: 'af_nicole', label: 'Nicole · relaxed' },
    { id: 'am_michael', label: 'Michael · measured' },
    { id: 'am_fenrir', label: 'Fenrir · deep, steady' },
    { id: 'bf_emma', label: 'Emma · British English' },
    { id: 'bm_george', label: 'George · British English' }
  ];

  function articlePlainText() {
    const page = document.getElementById('articlePage');
    const heading = page.querySelector('h1')?.innerText.trim() || '';
    const subtitle = page.querySelector('.article-subtitle')?.innerText.trim() || '';
    const body = Array.from(page.querySelectorAll('.article-section'))
      .map(section => section.innerText.trim()).filter(Boolean).join('\n\n');
    return [heading, subtitle, body].filter(Boolean).join('\n\n');
  }

  function ensurePodcastAudioContext() {
    if (!podcastAudioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) podcastAudioCtx = new AudioContextClass();
    }
    if (podcastAudioCtx?.state === 'suspended') podcastAudioCtx.resume().catch(() => {});
  }

  function buildPodcastSegments() {
    podcastSegments = [];
    if (window.Intl && Intl.Segmenter) {
      podcastSegments = Array.from(
        new Intl.Segmenter(podcastLocale, { granularity: 'sentence' }).segment(podcastText),
        item => ({ text: item.segment.trim(), index: item.index, end: item.index + item.segment.length })
      ).filter(item => item.text);
    } else {
      const expression = /[^.!?。！？]+[.!?。！？]?/g;
      let match;
      while ((match = expression.exec(podcastText))) {
        const text = match[0].trim();
        if (text) podcastSegments.push({ text, index: match.index, end: match.index + match[0].length });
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
    const isEnglish = language.toLowerCase().startsWith('en');
    const options = isEnglish ? kokoroVoices : currentNativeVoices(language).map(voice => ({
      id: voice.name, label: voice.name + (voice.localService ? ' · on this device' : '')
    }));
    select.innerHTML = options.length
      ? options.map(voice => '<option value="' + esc(voice.id) + '">' + esc(voice.label) + '</option>').join('')
      : '<option value="">Default device voice</option>';
    if (isEnglish) {
      select.value = kokoroVoices.some(voice => voice.id === podcastVoice) ? podcastVoice : 'af_heart';
      note.textContent = 'Kokoro neural narration runs on this device. The model is downloaded and cached on first use.';
    } else {
      const preferred = options.find(voice => voice.id === podcastVoice) || options[0];
      podcastVoice = preferred?.id || '';
      if (preferred) select.value = preferred.id;
      note.textContent = options.length
        ? 'Uses a free voice installed on your device for this language.'
        : 'No matching device voice was found. Your browser may use its default voice.';
    }
  }

  function showPodcastPreferences() {
    const modal = document.createElement('div');
    modal.className = 'podcast-preferences-backdrop';
    modal.innerHTML = '<section class="podcast-preferences" role="dialog" aria-modal="true" aria-labelledby="podcast-pref-title"><button class="podcast-pref-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button><p class="podcast-kicker">HELLO? · LISTEN</p><h2 id="podcast-pref-title">Set up your listening experience</h2><p class="podcast-pref-description">Choose how the article follows along and select a narrator.</p><div class="podcast-mode-options"><label><input type="radio" name="podcast-mode" value="word"><span><strong>Word</strong><small>Follow one word at a time.</small></span></label><label><input type="radio" name="podcast-mode" value="sentence" checked><span><strong>Sentence</strong><small>Follow the sentence being spoken.</small></span></label></div><label class="podcast-voice-label" for="podcast-language">Narration language</label><select id="podcast-language">' + podcastLanguages.map(language => '<option value="' + language.id + '" ' + (language.id === podcastLocale ? 'selected' : '') + '>' + language.label + '</option>').join('') + '</select><label class="podcast-voice-label podcast-voice-label-spaced" for="podcast-voice">Narrator</label><select id="podcast-voice"></select><p class="podcast-voice-note"></p><button class="podcast-start" type="button">Start listening</button></section>';
    document.body.appendChild(modal);
    refreshPodcastVoiceSelect(modal);
    const close = () => { modal.classList.add('is-leaving'); setTimeout(() => modal.remove(), 220); };
    modal.querySelector('.podcast-pref-close').addEventListener('click', close);
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    modal.querySelector('#podcast-language').addEventListener('change', () => refreshPodcastVoiceSelect(modal));
    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        if (modal.isConnected && !modal.querySelector('#podcast-language').value.toLowerCase().startsWith('en')) {
          refreshPodcastVoiceSelect(modal);
        }
      }, { once: true });
    }
    modal.querySelector('.podcast-start').addEventListener('click', () => {
      podcastMode = modal.querySelector('input[name="podcast-mode"]:checked')?.value || 'sentence';
      podcastLocale = modal.querySelector('#podcast-language').value;
      podcastVoice = modal.querySelector('#podcast-voice').value;
      ensurePodcastAudioContext();
      close();
      setTimeout(startPodcastMode, 180);
    });
  }

  async function loadKokoroEngine() {
    if (podcastEngine) return podcastEngine;
    const moduleUrl = 'https://cdn.jsdelivr.net/npm/@met4citizen/headtts@1.4.0/+esm';
    const { HeadTTS } = await import(moduleUrl);
    podcastEngine = new HeadTTS({
      endpoints: ['webgpu', 'wasm'],
      audioCtx: podcastAudioCtx,
      workerModule: 'https://cdn.jsdelivr.net/npm/@met4citizen/headtts@1.4.0/modules/worker-tts.mjs',
      transformersModule: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.0/+esm',
      model: 'onnx-community/Kokoro-82M-v1.0-ONNX-timestamped',
      dtypeWebgpu: 'fp32',
      dtypeWasm: 'q4',
      languages: ['en-us'],
      dictionaryURL: 'https://cdn.jsdelivr.net/npm/@met4citizen/headtts@1.4.0/dictionaries/',
      voices: [podcastVoice || 'af_heart'],
      defaultVoice: podcastVoice || 'af_heart',
      defaultLanguage: 'en-us',
      defaultAudioEncoding: 'wav'
    });
    await podcastEngine.connect();
    return podcastEngine;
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
      node.textContent = word || '';
    } else {
      const sentence = sentenceForIndex(index);
      if (sentence) node.textContent = sentence.text;
    }
  }

  function syncPodcastText() {
    if (!podcastActive || podcastPaused || podcastNativeMode || !podcastAudioCtx) return;
    const elapsed = Math.max(0, podcastAudioCtx.currentTime - podcastCurrentStartedAt) * 1000;
    while (podcastWordIndex < podcastWordEvents.length && podcastWordEvents[podcastWordIndex].time <= elapsed + 25) {
      const event = podcastWordEvents[podcastWordIndex++];
      showPodcastPosition(event.word, event.index);
    }
    podcastFrame = requestAnimationFrame(syncPodcastText);
  }

  function withPodcastTimeout(promise, label, milliseconds = 30000) {
    let timeoutId;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(label + ' timed out.')), milliseconds);
      })
    ]).finally(() => clearTimeout(timeoutId));
  }

  async function playKokoroArticle(generation) {
    const liveNode = document.querySelector('.podcast-live-text');
    try {
      if (liveNode) liveNode.textContent = 'Loading narrator…';
      const engine = await withPodcastTimeout(loadKokoroEngine(), 'Loading the local narrator');
      if (!podcastActive || generation !== podcastGeneration) return;
      if (liveNode) liveNode.textContent = 'Preparing narration…';
      await withPodcastTimeout(engine.setup({
        voice: podcastVoice || 'af_heart',
        language: 'en-us',
        speed: 1,
        audioEncoding: 'wav'
      }), 'Preparing the local voice');
      const messages = await withPodcastTimeout(
        engine.synthesize({ input: podcastText }),
        'Generating the narration',
        45000
      );
      if (!podcastActive || generation !== podcastGeneration) return;
    const audioMessages = messages.filter(message => message.type === 'audio' && message.data?.audio);
    if (!audioMessages.length) throw new Error('The local voice model did not return any audio.');
    await podcastAudioCtx.resume();
    let textSearchCursor = 0;
    for (const message of audioMessages) {
      if (!podcastActive || generation !== podcastGeneration) return;
      const data = message.data;
      const words = data.words || [];
      const times = data.wtimes || [];
      podcastWordEvents = words.map((rawWord, index) => {
        const word = String(rawWord || '').trim();
        const found = word ? podcastText.toLocaleLowerCase().indexOf(word.toLocaleLowerCase(), textSearchCursor) : -1;
        const textIndex = found >= 0 ? found : textSearchCursor;
        if (found >= 0) textSearchCursor = found + word.length;
        return { word, index: textIndex, time: Number(times[index]) || 0 };
      });
      podcastWordIndex = 0;
      const source = podcastAudioCtx.createBufferSource();
      podcastSource = source;
      source.buffer = data.audio;
      source.connect(podcastAudioCtx.destination);
      podcastCurrentStartedAt = podcastAudioCtx.currentTime;
      source.start();
      if (liveNode && podcastWordEvents[0]) showPodcastPosition(podcastWordEvents[0].word, podcastWordEvents[0].index);
      podcastFrame = requestAnimationFrame(syncPodcastText);
      await new Promise(resolve => { source.onended = resolve; });
      if (podcastSource === source) podcastSource = null;
      if (podcastFrame) cancelAnimationFrame(podcastFrame);
    }
    if (podcastActive && generation === podcastGeneration) {
      const node = document.querySelector('.podcast-live-text');
      if (node) node.textContent = 'Finished listening.';
      podcastPaused = true;
      podcastFinished = true;
      updatePodcastPlayButton();
    }
    } catch (error) {
      throw error;
    }
  }

  function playNativeArticle(generation) {
    if (!('speechSynthesis' in window)) throw new Error('This browser does not provide a speech voice for this language.');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(podcastText);
    utterance.lang = podcastLocale;
    const selected = currentNativeVoices().find(voice => voice.name === podcastVoice);
    if (selected) utterance.voice = selected;
    podcastNativeMode = true;
    podcastNativeUtterance = utterance;
    if (podcastSegments[0]) showPodcastPosition('', podcastSegments[0].index);
    utterance.onboundary = event => {
      if (!podcastActive || generation !== podcastGeneration || !Number.isFinite(event.charIndex)) return;
      const index = event.charIndex;
      const word = podcastText.slice(index).match(/^[^\s]+/)?.[0] || '';
      showPodcastPosition(word, index);
    };
    utterance.onend = () => {
      if (!podcastActive || generation !== podcastGeneration) return;
      const node = document.querySelector('.podcast-live-text');
      if (node) node.textContent = 'Finished listening.';
      podcastPaused = true;
      podcastFinished = true;
      updatePodcastPlayButton();
    };
    utterance.onerror = event => {
      if (!podcastActive || generation !== podcastGeneration || event.error === 'canceled') return;
      const node = document.querySelector('.podcast-live-text');
      if (node) node.textContent = 'Audio could not be played. Please try again.';
    };
    window.speechSynthesis.speak(utterance);
  }

  async function startPodcastMode() {
    podcastText = articlePlainText();
    if (!podcastText) return;
    buildPodcastSegments();
    const overlay = document.createElement('section');
    overlay.className = 'podcast-mode';
    overlay.setAttribute('aria-label', 'Podcast mode');
    overlay.innerHTML = '<button class="podcast-exit" type="button" aria-label="Close podcast mode"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button><div class="podcast-live-text" aria-live="polite">Preparing narration…</div><button class="podcast-play-toggle" type="button" aria-label="Pause"><svg class="podcast-pause-icon" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg><svg class="podcast-play-icon" viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z"/></svg></button>';
    document.body.appendChild(overlay);
    podcastActive = true;
    podcastPaused = false;
    podcastClosing = false;
    podcastNativeMode = !podcastLocale.toLowerCase().startsWith('en');
    const generation = ++podcastGeneration;
    requestAnimationFrame(() => overlay.classList.add('is-visible'));
    overlay.querySelector('.podcast-exit').addEventListener('click', closePodcastMode);
    overlay.querySelector('.podcast-play-toggle').addEventListener('click', togglePodcastPlayback);
    try {
      if (podcastNativeMode) playNativeArticle(generation);
      else await playKokoroArticle(generation);
    } catch (error) {
      if (!podcastActive || generation !== podcastGeneration) return;
      console.warn('Hello? podcast: local narration unavailable; switching to the device voice.', error);
      const node = document.querySelector('.podcast-live-text');
      if (node) node.textContent = 'Using your device voice…';
      try {
        podcastNativeMode = true;
        playNativeArticle(generation);
      } catch (fallbackError) {
        if (node) node.textContent = fallbackError?.message || 'Audio could not be started on this device.';
      }
    }
  }

  function updatePodcastPlayButton() {
    const button = document.querySelector('.podcast-play-toggle');
    if (!button) return;
    button.setAttribute('aria-label', podcastPaused ? 'Play' : 'Pause');
    button.classList.toggle('is-paused', podcastPaused);
  }

  async function togglePodcastPlayback() {
    if (!podcastActive) return;
    if (podcastPaused && podcastFinished) {
      podcastPaused = false;
      podcastFinished = false;
      updatePodcastPlayButton();
      const generation = ++podcastGeneration;
      if (podcastNativeMode) playNativeArticle(generation);
      else playKokoroArticle(generation).catch(error => {
        const node = document.querySelector('.podcast-live-text');
        if (node) node.textContent = error?.message || 'The local narrator could not be restarted.';
      });
      return;
    }
    if (podcastPaused) {
      podcastPaused = false;
      if (podcastNativeMode) window.speechSynthesis?.resume();
      else {
        await podcastAudioCtx?.resume();
        podcastFrame = requestAnimationFrame(syncPodcastText);
      }
    } else {
      podcastPaused = true;
      if (podcastNativeMode) window.speechSynthesis?.pause();
      else await podcastAudioCtx?.suspend();
    }
    updatePodcastPlayButton();
  }

  function closePodcastMode() {
    if (podcastClosing) return;
    podcastClosing = true;
    podcastActive = false;
    podcastGeneration++;
    if (podcastFrame) cancelAnimationFrame(podcastFrame);
    try { podcastSource?.stop(); } catch {}
    podcastSource = null;
    if (podcastNativeMode) window.speechSynthesis?.cancel();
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
  if (stored) settings.hidden = false; else notice.hidden = false;
  function setCookieChoice(value) { try{localStorage.setItem('hello-cookie-choice',value)}catch{} notice.hidden=true;settings.hidden=false; }
  document.getElementById('acceptCookies')?.addEventListener('click',()=>setCookieChoice('all'));
  document.getElementById('necessaryCookies')?.addEventListener('click',()=>setCookieChoice('necessary'));
  settings?.addEventListener('click',()=>{notice.hidden=false;settings.hidden=true;});
})();