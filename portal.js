(() => {
  const client = window.supabase.createClient(
    'https://bftgnubawqwvpbqkldpm.supabase.co',
    'sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4'
  );
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const slugify = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'hello-story';
  let user = null, authorName = '', authorBio = '', authorAvatarUrl = null, authorAvatarPreviewObjectUrl = null, currentArticleId = null, currentSlug = '';

  function message(id, text) { const el=$(id); if(el) el.textContent=text; }
  function fullName(value) { return value.trim().length >= 2; }
  function setSignedIn(value) { $('loginScreen').classList.toggle('hidden',value); $('portalScreen').classList.toggle('hidden',!value); }

  async function checkSession() {
    const { data:{user:currentUser} } = await client.auth.getUser();
    if (!currentUser) { setSignedIn(false); return; }
    user=currentUser;
    const { data:allowed, error:accessError } = await client.rpc('hello_is_developer');
    if (accessError || allowed !== true) {
      await client.auth.signOut();
      setSignedIn(false);
      message('loginMessage','This Nemawashi account has not been granted access to the Hello? newsroom.');
      return;
    }
    let { data:profile, error:profileError } = await client.from('hello_journal_profiles').select('public_name,avatar_url,bio').eq('user_id',user.id).maybeSingle();
    if (profileError) { message('loginMessage','Could not load your Hello? journalist profile. Please try again.'); return; }
    if (!profile) {
      const initialName = user.user_metadata?.display_name || user.user_metadata?.full_name || (user.email || 'Hello? Journalist').split('@')[0];
      const created = await client.from('hello_journal_profiles').insert({user_id:user.id,public_name:initialName,bio:'',avatar_url:null}).select('public_name,avatar_url,bio').single();
      if (created.error) { message('loginMessage','Could not create your journalist profile: '+created.error.message); return; }
      profile = created.data;
    }
    authorName = profile?.public_name || '';
    authorBio = profile?.bio || '';
    authorAvatarUrl = profile?.avatar_url || null;
    $('fullName').value = authorName;
    $('authorBio').value = authorBio;
    updateAuthorAvatarPreview();
    $('signedInLabel').textContent = user.email || 'Signed in';
    setSignedIn(true);
    if (!fullName(authorName)) {
      $('profilePanel').classList.remove('hidden');
      $('storyForm').classList.add('hidden');
      $('fullName').value = authorName;
    } else {
      openEditor();
    }
  }

  function openEditor() {
    $('profilePanel').classList.add('hidden');
    $('storyForm').classList.remove('hidden');
    $('editorHeading').textContent = 'Create a story';
    resetForm();
    loadList();
  }

  function updateAuthorAvatarPreview() {
    const image=$('authorAvatarPreview'), fallback=$('authorAvatarFallback');
    if(authorAvatarUrl){
      image.src=authorAvatarUrl;image.hidden=false;fallback.hidden=true;
    }else{
      image.removeAttribute('src');image.hidden=true;fallback.hidden=false;
      fallback.textContent=(authorName||'H').trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'H';
    }
  }

  function previewSelectedAuthorAvatar() {
    const file=$('authorAvatarFile').files?.[0];
    if(!file){updateAuthorAvatarPreview();return;}
    const allowed=['image/jpeg','image/png','image/webp','image/gif'];
    if(!allowed.includes(file.type)){message('profileMessage','Choose a JPG, PNG, WebP or GIF image.');$('authorAvatarFile').value='';return;}
    if(file.size>5*1024*1024){message('profileMessage','The profile picture must be 5 MB or smaller.');$('authorAvatarFile').value='';return;}
    if(authorAvatarPreviewObjectUrl)URL.revokeObjectURL(authorAvatarPreviewObjectUrl);
    authorAvatarPreviewObjectUrl=URL.createObjectURL(file);
    $('authorAvatarPreview').src=authorAvatarPreviewObjectUrl;
    $('authorAvatarPreview').hidden=false;
    $('authorAvatarFallback').hidden=true;
    message('profileMessage','Preview ready. Save your profile to upload the picture.');
  }

  async function uploadAuthorAvatar() {
    const file=$('authorAvatarFile').files?.[0];
    if(!file)return true;
    const allowed=['image/jpeg','image/png','image/webp','image/gif'];
    if(!allowed.includes(file.type)){message('profileMessage','Choose a JPG, PNG, WebP or GIF image.');return false;}
    if(file.size>5*1024*1024){message('profileMessage','The profile picture must be 5 MB or smaller.');return false;}
    const extension=file.type==='image/jpeg'?'jpg':file.type.split('/')[1];
    const storagePath='hello/authors/'+user.id+'/'+Date.now()+'.'+extension;
    message('profileMessage','Uploading profile picture…');
    const {error}=await client.storage.from('website-assets').upload(storagePath,file,{cacheControl:'3600',upsert:false,contentType:file.type});
    if(error){message('profileMessage','Could not upload profile picture: '+error.message);return false;}
    authorAvatarUrl=client.storage.from('website-assets').getPublicUrl(storagePath).data.publicUrl;
    $('authorAvatarFile').value='';
    if(authorAvatarPreviewObjectUrl){URL.revokeObjectURL(authorAvatarPreviewObjectUrl);authorAvatarPreviewObjectUrl=null;}
    updateAuthorAvatarPreview();
    return true;
  }

  async function saveAuthorName() {
    const value=$('fullName').value.trim();
    if (!fullName(value)) { message('profileMessage','Please enter a public journalist name (at least 2 characters).'); return; }
    authorName=value;
    authorBio=$('authorBio').value.trim();
    if(!(await uploadAuthorAvatar()))return;
    message('profileMessage','Saving author profile…');
    const { error }=await client.from('hello_journal_profiles').upsert({user_id:user.id,public_name:authorName,bio:authorBio,avatar_url:authorAvatarUrl},{onConflict:'user_id'});
    if(error){message('profileMessage','Could not save your profile: '+error.message);return;}
    $('authorAvatarFile').value='';
    updateAuthorAvatarPreview();
    openEditor();
    message('editorMessage','Author profile saved. Your public author page will update after the next site build.');
  }

  function showAuthorProfile() {
    $('instagramWorkspace').classList.add('hidden');
    $('storyForm').classList.add('hidden');
    $('profilePanel').classList.remove('hidden');
    $('editorHeading').textContent='Author profile';
    $('fullName').value=authorName;
    $('authorBio').value=authorBio;
    updateAuthorAvatarPreview();
  }

  function resetForm() {
    currentArticleId=null; currentSlug='';
    $('storyTitle').value=''; $('storySubtitle').value=''; $('storyCategory').value='announcements'; $('thumbnailUrl').value='';
    $('sections').innerHTML='';
    addSection('','');
    $('editorHeading').textContent='Create a story';
    $('deleteStory').classList.add('hidden');
    message('editorMessage','');
  }

  function addSection(heading='',body='') {
    const wrap=document.createElement('div');
    wrap.className='section-editor';
    wrap.innerHTML='<div class="section-editor-head"><strong>Story section</strong><button type="button" class="remove-section">Remove</button></div><div class="form-field"><label>Section heading (optional)</label><input class="section-heading" maxlength="140" placeholder="Section heading"></div><div class="form-field"><label>Section text</label><textarea class="section-body" rows="6" required placeholder="Write this part of the story…"></textarea></div>';
    wrap.querySelector('.section-heading').value=heading;
    wrap.querySelector('.section-body').value=body;
    wrap.querySelector('.remove-section').addEventListener('click',()=>{wrap.remove();});
    $('sections').appendChild(wrap);
  }

  function collectSections() {
    return [...document.querySelectorAll('#sections .section-editor')].map(item=>({
      heading:item.querySelector('.section-heading').value.trim(),
      body:item.querySelector('.section-body').value.trim()
    })).filter(item=>item.heading||item.body);
  }

  async function loadList() {
    const { data, error }=await client.from('hello_articles').select('id,title,status,updated_at,slug').order('updated_at',{ascending:false});
    if(error){$('draftList').innerHTML='<p>Could not load stories.</p>';return;}
    $('draftList').innerHTML=(data||[]).map(item=>'<div class="draft-item"><button type="button" data-id="'+esc(item.id)+'">'+esc(item.title)+'</button><small>'+esc(item.status)+' · '+new Date(item.updated_at).toLocaleDateString('en-GB')+'</small></div>').join('') || '<p>No stories yet.</p>';
    $('draftList').querySelectorAll('button[data-id]').forEach(button=>button.addEventListener('click',()=>loadArticle(button.dataset.id)));
  }

  async function loadArticle(id) {
    $('instagramWorkspace').classList.add('hidden');
    $('storyForm').classList.remove('hidden');
    const { data:item,error }=await client.from('hello_articles').select('*').eq('id',id).single();
    if(error){message('editorMessage','Could not open this story.');return;}
    currentArticleId=item.id;currentSlug=item.slug;
    $('storyTitle').value=item.title;$('storySubtitle').value=item.subtitle||'';$('storyCategory').value=item.category;$('thumbnailUrl').value=item.thumbnail_url||'';
    $('sections').innerHTML='';
    (item.sections||[]).forEach(section=>addSection(section.heading||'',section.body||''));
    if(!(item.sections||[]).length)addSection('','');
    $('editorHeading').textContent=item.status==='published'?'Edit published story':'Edit draft';
    $('deleteStory').classList.remove('hidden');
    message('editorMessage','Editing '+item.status+' · '+item.slug);
  }

  async function saveStory(status) {
    const title=$('storyTitle').value.trim();
    const subtitle=$('storySubtitle').value.trim();
    const sections=collectSections();
    if(!title){message('editorMessage','Please add a headline.');return;}
    if(!sections.length || sections.some(section=>!section.body)){message('editorMessage','Please add text to each story section.');return;}
    const slug=slugify(title);
    const payload={slug,title,subtitle,category:$('storyCategory').value,thumbnail_url:$('thumbnailUrl').value.trim()||null,sections,status,author_id:user.id,author_name:authorName};
    message('editorMessage',status==='published'?'Publishing…':'Saving draft…');
    let result;
    if(currentArticleId) result=await client.from('hello_articles').update(payload).eq('id',currentArticleId).select('id,slug').single();
    else result=await client.from('hello_articles').insert(payload).select('id,slug').single();
    if(result.error){message('editorMessage','Could not save: '+result.error.message);return;}
    currentArticleId=result.data.id;currentSlug=result.data.slug;
    $('editorHeading').textContent=status==='published'?'Published story':'Draft saved';
    $('deleteStory').classList.remove('hidden');
    message('editorMessage',status==='published'?'Published successfully. View it at /?story='+currentSlug:'Draft saved successfully.');
    await loadList();
  }

  async function deleteStory() {
    if(!currentArticleId)return;
    const {error}=await client.from('hello_articles').delete().eq('id',currentArticleId);
    if(error){message('editorMessage','Could not delete: '+error.message);return;}
    resetForm();await loadList();message('editorMessage','Story deleted.');
  }

  function previewStory() {
    const title=$('storyTitle').value.trim()||'Untitled story';
    const sections=collectSections();
    const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(title)+'</title><link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&display=swap" rel="stylesheet"><style>body{max-width:760px;margin:50px auto;padding:0 24px;color:#000;background:#fff;font:17px Georgia,serif;line-height:1.8}h1,h2{font-family:"DM Serif Display",Georgia,serif;font-weight:400;line-height:1.1}h1{font-size:48px}img{width:100%;margin:24px 0}</style></head><body><p>Hello? · '+esc($('storyCategory').value)+'</p><h1>'+esc(title)+'</h1><p>'+esc($('storySubtitle').value)+'</p>'+( $('thumbnailUrl').value ? '<img src="'+esc($('thumbnailUrl').value)+'">' : '')+sections.map(s=>'<section><h2>'+esc(s.heading)+'</h2><p>'+esc(s.body).replace(/\n/g,'<br>')+'</p></section>').join('')+'</body></html>';
    const win=window.open('','_blank'); if(win){win.document.write(html);win.document.close();}
  }

  $('loginForm').addEventListener('submit',async event=>{
    event.preventDefault();message('loginMessage','Signing in…');
    const {error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
    if(error){message('loginMessage','Sign-in failed: '+error.message);return;}
    message('loginMessage','Signed in.');
    await checkSession();
  });
  $('saveName').addEventListener('click',saveAuthorName);
  $('openAuthorProfile').addEventListener('click',showAuthorProfile);
  $('authorAvatarFile').addEventListener('change',previewSelectedAuthorAvatar);
  $('clearAuthorAvatar').addEventListener('click',()=>{authorAvatarUrl=null;$('authorAvatarFile').value='';if(authorAvatarPreviewObjectUrl){URL.revokeObjectURL(authorAvatarPreviewObjectUrl);authorAvatarPreviewObjectUrl=null;}updateAuthorAvatarPreview();message('profileMessage','Profile picture will be removed when you save.');});
  $('newStory').addEventListener('click',()=>{$('instagramWorkspace').classList.add('hidden');$('storyForm').classList.remove('hidden');resetForm();$('editorHeading').textContent='Create a story';});
  $('addSection').addEventListener('click',()=>addSection('',''));
  $('storyForm').addEventListener('submit',event=>{event.preventDefault();saveStory('draft');});
  $('publishStory').addEventListener('click',()=>saveStory('published'));
  $('previewStory').addEventListener('click',previewStory);
  $('deleteStory').addEventListener('click',deleteStory);
  $('signOut').addEventListener('click',async()=>{await client.auth.signOut();location.reload();});
  client.auth.onAuthStateChange((_event,session)=>{if(!session)setSignedIn(false);});
  checkSession();

  // Hello? Instagram Story builder
  let instagramSlides = [], instagramArticle = null, instagramDraftId = null;
  const instagramEsc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function showInstagram() {
    $('storyForm').classList.add('hidden');
    $('profilePanel').classList.add('hidden');
    $('instagramWorkspace').classList.remove('hidden');
    $('editorHeading').textContent = 'Instagram Stories';
    loadInstagramArticles();
  }
  async function loadInstagramArticles() {
    const {data,error}=await client.from('hello_articles').select('id,title,subtitle,category,thumbnail_url,sections,slug,published_at').eq('status','published').order('published_at',{ascending:false});
    if(error){$('instagramArticle').innerHTML='<option value="">Could not load articles</option>';message('instagramMessage','Could not load published articles: '+error.message);return;}
    $('instagramArticle').innerHTML='<option value="">Choose an article…</option>'+(data||[]).map(a=>'<option value="'+instagramEsc(a.id)+'">'+instagramEsc(a.title)+'</option>').join('');
    $('instagramArticle')._articles=data||[];
    if(!(data||[]).length) message('instagramMessage','Publish an article first, then it will appear here.');
    await loadInstagramDrafts();
  }
  async function loadInstagramDrafts() {
    const {data,error}=await client.from('hello_instagram_stories').select('id,article_id,slide_data,cover_images,updated_at').order('updated_at',{ascending:false});
    if(error){$('instagramDraftList').innerHTML='<p>Could not load saved Story drafts.</p>';return;}
    $('instagramDraftList').innerHTML=(data||[]).map(draft=>{
      const article=($('instagramArticle')._articles||[]).find(a=>a.id===draft.article_id);
      return '<div class="draft-item"><button type="button" data-instagram-draft="'+instagramEsc(draft.id)+'">'+instagramEsc(article?.title||'Saved Story')+'</button><small>'+new Date(draft.updated_at).toLocaleDateString('en-GB')+'</small></div>';
    }).join('') || '<p>No Instagram Story drafts yet.</p>';
    $('instagramDraftList').querySelectorAll('[data-instagram-draft]').forEach(button=>button.addEventListener('click',()=>{
      const draft=(data||[]).find(item=>item.id===button.dataset.instagramDraft);
      if(!draft)return;
      instagramDraftId=draft.id;
      instagramArticle=($('instagramArticle')._articles||[]).find(a=>a.id===draft.article_id)||null;
      $('instagramArticle').value=draft.article_id;
      $('instagramCover1').value=draft.cover_images?.[0]||'';
      $('instagramCover2').value=draft.cover_images?.[1]||'';
      instagramSlides=Array.isArray(draft.slide_data)?draft.slide_data:[];
      renderInstagramSlides();
      message('instagramMessage','Loaded saved Story draft.');
    }));
  }
  function splitInstagramText(text,max=185) {
    const words=String(text||'').trim().split(/\s+/); const chunks=[]; let current='';
    for(const word of words){if((current+' '+word).trim().length>max && current){chunks.push(current);current=word;}else current=(current+' '+word).trim();}
    if(current)chunks.push(current);return chunks;
  }
  function generateInstagramSlides() {
    const id=$('instagramArticle').value;
    const article=($('instagramArticle')._articles||[]).find(a=>a.id===id);
    if(!article){message('instagramMessage','Choose a published article first.');return;}
    instagramArticle=article;instagramDraftId=null;
    const covers=[$('instagramCover1').value.trim(),$('instagramCover2').value.trim()].filter(Boolean);
    instagramSlides=[{kind:'cover',heading:article.title,body:article.subtitle||'',image:covers[0]||article.thumbnail_url||'',eyebrow:'HELLO?  /  HRMNX NEWS'}];
    (article.sections||[]).forEach(section=>{
      const chunks=splitInstagramText(section.body);
      chunks.forEach((body,index)=>instagramSlides.push({kind:'story',heading:index===0?(section.heading||''):'',body,image:covers[1]&&instagramSlides.length===1?covers[1]:'',eyebrow:'HELLO?  /  '+String(article.category||'NEWS').toUpperCase()}));
    });
    if(instagramSlides.length===1) instagramSlides.push({kind:'end',heading:'Read the full story',body:'Continue reading at hello.hrmnx.site',image:covers[1]||'',eyebrow:'HELLO?  /  HRMNX NEWS'});
    renderInstagramSlides();
    message('instagramMessage',instagramSlides.length+' Story slides generated. Edit the text below each preview, then save your draft.');
  }
  function renderInstagramSlides() {
    $('instagramSlides').innerHTML=instagramSlides.map((slide,index)=>'<article class="instagram-slide-editor"><div class="instagram-preview '+(slide.kind==='cover'?'instagram-cover-preview':'')+'" style="'+(slide.image?'--slide-image:url(&quot;'+instagramEsc(slide.image).replace(/&quot;/g,'')+'&quot;)':'')+'">'+(slide.image?'<img class="instagram-preview-image" src="'+instagramEsc(slide.image)+'" alt="">':'')+'<div class="instagram-preview-copy"><div class="instagram-eyebrow">'+instagramEsc(slide.eyebrow||'HELLO?')+'</div><h3>'+instagramEsc(slide.heading)+'</h3><p>'+instagramEsc(slide.body)+'</p><div class="instagram-preview-footer">HELLO? · HRMNX ENTERTAINMENT</div></div></div><div class="instagram-slide-fields"><strong>Slide '+(index+1)+'</strong><label>Heading<input data-slide="'+index+'" data-field="heading" value="'+instagramEsc(slide.heading)+'"></label><label>Text<textarea data-slide="'+index+'" data-field="body" rows="4">'+instagramEsc(slide.body)+'</textarea></label><label>Image URL<input data-slide="'+index+'" data-field="image" type="url" value="'+instagramEsc(slide.image||'')+'" placeholder="Optional image URL"></label></div></article>').join('');
    $('instagramSlides').querySelectorAll('[data-slide]').forEach(field=>field.addEventListener('input',()=>{
      const i=Number(field.dataset.slide);instagramSlides[i][field.dataset.field]=field.value;
      const preview=$('instagramSlides').children[i].querySelector('.instagram-preview');
      const slide=instagramSlides[i];
      preview.querySelector('h3').textContent=slide.heading;
      preview.querySelector('p').textContent=slide.body;
      const image=preview.querySelector('.instagram-preview-image');
      if(slide.image){if(image)image.src=slide.image;else{const img=document.createElement('img');img.className='instagram-preview-image';img.alt='';img.src=slide.image;preview.prepend(img);}}
      else if(image)image.remove();
    }));
  }
  async function saveInstagramDraft() {
    if(!instagramArticle||!instagramSlides.length){message('instagramMessage','Generate slides before saving.');return;}
    const covers=[$('instagramCover1').value.trim(),$('instagramCover2').value.trim()].filter(Boolean);
    const payload={article_id:instagramArticle.id,author_id:user.id,slide_data:instagramSlides,cover_images:covers,status:'draft',updated_at:new Date().toISOString()};
    const result=instagramDraftId
      ? await client.from('hello_instagram_stories').update(payload).eq('id',instagramDraftId).select('id').single()
      : await client.from('hello_instagram_stories').insert(payload).select('id').single();
    if(result.error){message('instagramMessage','Could not save Story draft: '+result.error.message);return;}
    instagramDraftId=result.data.id;
    message('instagramMessage','Instagram Story draft saved.');
    await loadInstagramDrafts();
  }
  $('openInstagram').addEventListener('click',showInstagram);
  $('generateInstagram').addEventListener('click',generateInstagramSlides);
  $('saveInstagram').addEventListener('click',saveInstagramDraft);
  $('instagramArticle').addEventListener('change',()=>{instagramSlides=[];instagramArticle=null;instagramDraftId=null;$('instagramSlides').innerHTML='';});

})();