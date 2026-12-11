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


  // Azure Speech-powered article podcast reader.
  let podcastText = '', podcastSegments = [], podcastMode = 'sentence';
  let podcastVoice = 'en-US-AvaMultilingualNeural', podcastLocale = 'en-US';
  let podcastPlayer = null, podcastSynthesizer = null, podcastActive = false;
  let podcastPaused = false, podcastClosing = false, podcastFrame = 0;
  let podcastBoundaryEvents = [], podcastBoundaryIndex = 0, podcastSsmlOffsetMap = [], podcastSsmlPrefixLength = 0;
  let azureSdkPromise = null;

  const podcastVoiceOptions = [
    { id: 'en-US-AvaMultilingualNeural', label: 'Ava · clear, warm' },
    { id: 'en-US-EmmaMultilingualNeural', label: 'Emma · measured, articulate' },
    { id: 'en-US-AndrewMultilingualNeural', label: 'Andrew · calm, conversational' },
    { id: 'en-US-BrianMultilingualNeural', label: 'Brian · steady, explanatory' }
  ];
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
    const page=document.getElementById('articlePage');
    const heading=page.querySelector('h1')?.innerText.trim() || '';
    const subtitle=page.querySelector('.article-subtitle')?.innerText.trim() || '';
    const body=Array.from(page.querySelectorAll('.article-section')).map(section=>section.innerText.trim()).filter(Boolean).join('\\n\\n');
    return [heading,subtitle,body].filter(Boolean).join('\\n\\n');
  }

  function loadAzureSpeechSdk() {
    if (window.SpeechSDK) return Promise.resolve(window.SpeechSDK);
    if (azureSdkPromise) return azureSdkPromise;
    azureSdkPromise = new Promise((resolve,reject) => {
      const script=document.createElement('script');
      script.src='https://aka.ms/csspeech/jsbrowserpackageraw';
      script.async=true;
      script.onload=()=>window.SpeechSDK ? resolve(window.SpeechSDK) : reject(new Error('Azure Speech SDK did not initialise.'));
      script.onerror=()=>reject(new Error('Azure Speech SDK could not be loaded.'));
      document.head.appendChild(script);
    });
    return azureSdkPromise;
  }

  async function getAzureSpeechToken() {
    const response=await fetch(SUPABASE_URL+'/functions/v1/hello-speech-token',{
      method:'POST',
      headers:{'apikey':SUPABASE_KEY,'Content-Type':'application/json'},
      body:'{}'
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error || 'Azure Speech is temporarily unavailable.');
    if(!data.token || !data.region) throw new Error('Azure Speech returned an incomplete access token.');
    return data;
  }

  function showPodcastPreferences() {
    const modal=document.createElement('div');
    modal.className='podcast-preferences-backdrop';
    modal.innerHTML='<section class="podcast-preferences" role="dialog" aria-modal="true" aria-labelledby="podcast-pref-title"><button class="podcast-pref-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button><p class="podcast-kicker">HELLO? · LISTEN</p><h2 id="podcast-pref-title">Set up your listening experience</h2><p class="podcast-pref-description">Choose a narration voice and language, then follow along as the article is read.</p><div class="podcast-mode-options"><label><input type="radio" name="podcast-mode" value="word"><span><strong>Word</strong><small>Follow one word at a time.</small></span></label><label><input type="radio" name="podcast-mode" value="sentence" checked><span><strong>Sentence</strong><small>Follow the sentence being spoken.</small></span></label></div><label class="podcast-voice-label" for="podcast-language">Narration language</label><select id="podcast-language">'+podcastLanguages.map(language=>'<option value="'+language.id+'" '+(language.id===podcastLocale?'selected':'')+'>'+language.label+'</option>').join('')+'</select><label class="podcast-voice-label podcast-voice-label-spaced" for="podcast-voice">Narrator</label><select id="podcast-voice">'+podcastVoiceOptions.map(voice=>'<option value="'+voice.id+'" '+(voice.id===podcastVoice?'selected':'')+'>'+voice.label+'</option>').join('')+'</select><p class="podcast-voice-note">Powered by Azure Neural Speech. Your browser language will not override this selection.</p><button class="podcast-start" type="button">Start listening</button></section>';
    document.body.appendChild(modal);
    const close=()=>{modal.classList.add('is-leaving');setTimeout(()=>modal.remove(),220);};
    modal.querySelector('.podcast-pref-close').addEventListener('click',close);
    modal.addEventListener('click',event=>{if(event.target===modal)close();});
    modal.querySelector('.podcast-start').addEventListener('click',()=>{
      podcastMode=modal.querySelector('input[name="podcast-mode"]:checked')?.value || 'sentence';
      podcastLocale=modal.querySelector('#podcast-language').value;
      podcastVoice=modal.querySelector('#podcast-voice').value;
      close();
      setTimeout(startPodcastMode,180);
    });
  }

  function buildPodcastSegments() {
    podcastSegments=[];
    if(window.Intl && Intl.Segmenter) {
      podcastSegments=Array.from(new Intl.Segmenter(podcastLocale,{granularity:'sentence'}).segment(podcastText),item=>({
        text:item.segment.trim(),index:item.index,end:item.index+item.segment.length
      })).filter(item=>item.text);
    } else {
      let offset=0;
      podcastText.split(/(?<=[.!?])\\s+/).forEach(part=>{
        const index=podcastText.indexOf(part,offset);
        if(part.trim())podcastSegments.push({text:part.trim(),index,end:index+part.length});
        offset=index+part.length;
      });
    }
  }

  function buildPodcastSsml() {
    const prefix='<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="'+podcastLocale+'"><voice name="'+podcastVoice+'"><lang xml:lang="'+podcastLocale+'">';
    const suffix='</lang></voice></speak>';
    const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'};
    let escaped='';
    podcastSsmlOffsetMap=[];
    for(let i=0;i<podcastText.length;i++) {
      const replacement=entities[podcastText[i]] || podcastText[i];
      escaped+=replacement;
      for(let j=0;j<replacement.length;j++)podcastSsmlOffsetMap.push(i);
    }
    podcastSsmlOffsetMap.push(podcastText.length);
    podcastSsmlPrefixLength=prefix.length;
    return prefix+escaped+suffix;
  }

  async function startPodcastMode() {
    podcastText=articlePlainText();
    if(!podcastText)return;
    buildPodcastSegments();
    const overlay=document.createElement('section');
    overlay.className='podcast-mode';
    overlay.setAttribute('aria-label','Podcast mode');
    overlay.innerHTML='<button class="podcast-exit" type="button" aria-label="Close podcast mode"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button><div class="podcast-live-text" aria-live="polite">Preparing narration…</div><button class="podcast-play-toggle" type="button" aria-label="Pause"><svg class="podcast-pause-icon" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg><svg class="podcast-play-icon" viewBox="0 0 24 24"><path d="m7 4 13 8-13 8z"/></svg></button>';
    document.body.appendChild(overlay);
    podcastActive=true;podcastPaused=false;podcastClosing=false;
    requestAnimationFrame(()=>overlay.classList.add('is-visible'));
    overlay.querySelector('.podcast-exit').addEventListener('click',closePodcastMode);
    overlay.querySelector('.podcast-play-toggle').addEventListener('click',togglePodcastPlayback);
    try {
      const sdk=await loadAzureSpeechSdk();
      const auth=await getAzureSpeechToken();
      if(!podcastActive)return;
      const speechConfig=sdk.SpeechConfig.fromAuthorizationToken(auth.token,auth.region);
      speechConfig.setProperty(sdk.PropertyId.SpeechServiceResponse_RequestSentenceBoundary,'true');
      speechConfig.speechSynthesisOutputFormat=sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;
      podcastPlayer=new sdk.SpeakerAudioDestination();
      podcastPlayer.onAudioEnd=()=>{
        if(!podcastActive)return;
        const node=document.querySelector('.podcast-live-text');
        if(node)node.textContent='Finished listening.';
        podcastPaused=true;updatePodcastPlayButton();
      };
      const audioConfig=sdk.AudioConfig.fromSpeakerOutput(podcastPlayer);
      podcastSynthesizer=new sdk.SpeechSynthesizer(speechConfig,audioConfig);
      podcastBoundaryEvents=[];podcastBoundaryIndex=0;
      podcastSynthesizer.wordBoundary=(_sender,event)=>{
        if(!podcastActive || !Number.isFinite(event.textOffset))return;
        const ssmlIndex=Math.max(0,event.textOffset-podcastSsmlPrefixLength);
        const textIndex=podcastSsmlOffsetMap[ssmlIndex] ?? 0;
        podcastBoundaryEvents.push({
          time:Math.max(0,event.audioOffset/10000000),
          index:textIndex,
          text:event.text || ''
        });
      };
      podcastSynthesizer.SynthesisCanceled=(_sender,event)=>{
        if(!podcastActive)return;
        const details=sdk.CancellationDetails.fromResult(event.result);
        if(details.reason===sdk.CancellationReason.Error){
          const node=document.querySelector('.podcast-live-text');
          if(node)node.textContent='Narration stopped: '+(details.errorDetails || 'Please try again.');
        }
      };
      const firstSegment=podcastSegments[0]?.text || podcastText;
      const firstWord=podcastText.trim().split(/\\s+/)[0] || '';
      const liveNode=document.querySelector('.podcast-live-text');
      if(liveNode)liveNode.textContent=podcastMode==='word'?firstWord:firstSegment;
      podcastSynthesizer.speakSsmlAsync(buildPodcastSsml(),result=>{
        if(!podcastActive)return;
        if(result.reason!==sdk.ResultReason.SynthesizingAudioCompleted && result.errorDetails){
          const node=document.querySelector('.podcast-live-text');
          if(node)node.textContent='The narration could not be completed: '+result.errorDetails;
        }
        try{result.close?.();}catch{}
      },error=>{
        if(!podcastActive)return;
        const node=document.querySelector('.podcast-live-text');
        if(node)node.textContent='Audio could not be played. '+String(error || 'Please try again.');
      });
      syncPodcastText();
    } catch(error) {
      const node=document.querySelector('.podcast-live-text');
      if(node && podcastActive)node.textContent=error.message || 'Azure Speech could not be started.';
    }
  }

  function syncPodcastText() {
    if(!podcastActive)return;
    const player=podcastPlayer;
    if(player && !podcastPaused && !player.isClosed) {
      const currentTime=Number(player.currentTime)||0;
      while(podcastBoundaryIndex<podcastBoundaryEvents.length && podcastBoundaryEvents[podcastBoundaryIndex].time<=currentTime+0.035) {
        const boundary=podcastBoundaryEvents[podcastBoundaryIndex++];
        const node=document.querySelector('.podcast-live-text');
        if(!node)continue;
        if(podcastMode==='word') {
          const word=(boundary.text || '').trim() || podcastText.slice(boundary.index).match(/^\\S+/)?.[0] || '';
          if(word)node.textContent=word;
        } else {
          const sentence=podcastSegments.find(item=>boundary.index>=item.index && boundary.index<item.end) || podcastSegments.find(item=>item.index>=boundary.index);
          if(sentence)node.textContent=sentence.text;
        }
      }
    }
    podcastFrame=requestAnimationFrame(syncPodcastText);
  }

  function updatePodcastPlayButton() {
    const button=document.querySelector('.podcast-play-toggle');
    if(!button)return;
    button.setAttribute('aria-label',podcastPaused?'Play':'Pause');
    button.classList.toggle('is-paused',podcastPaused);
  }

  function togglePodcastPlayback() {
    if(!podcastActive || !podcastPlayer)return;
    if(podcastPaused) {
      podcastPlayer.resume(()=>{},error=>{
        const node=document.querySelector('.podcast-live-text');
        if(node)node.textContent='Playback could not resume: '+error;
      });
      podcastPaused=false;
    } else {
      podcastPlayer.pause();
      podcastPaused=true;
    }
    updatePodcastPlayButton();
  }

  function closePodcastMode() {
    if(podcastClosing)return;
    podcastClosing=true;podcastActive=false;
    if(podcastFrame)cancelAnimationFrame(podcastFrame);
    try{podcastSynthesizer?.close();}catch{}
    try{podcastPlayer?.close();}catch{}
    podcastSynthesizer=null;podcastPlayer=null;
    const overlay=document.querySelector('.podcast-mode');
    if(overlay){overlay.classList.remove('is-visible');setTimeout(()=>overlay.remove(),520);}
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