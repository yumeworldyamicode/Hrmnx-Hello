(() => {
  const client = window.supabase.createClient(
    'https://bftgnubawqwvpbqkldpm.supabase.co',
    'sb_publishable_Uoky_Y8iSnzCu0wOa5_y-w_McGOJcJ4'
  );
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const slugify = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'hello-story';
  let user = null, authorName = '', currentArticleId = null, currentSlug = '';

  function message(id, text) { const el=$(id); if(el) el.textContent=text; }
  function fullName(value) { return value.trim().split(/\s+/).filter(Boolean).length >= 2; }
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
    const { data:profile, error:profileError } = await client.from('profiles').select('display_name,avatar_url').eq('id',user.id).maybeSingle();
    if (profileError) { message('loginMessage','Could not load your Nemawashi profile. Please try again.'); return; }
    authorName = profile?.display_name || '';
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

  async function saveAuthorName() {
    const value=$('fullName').value.trim();
    if (!fullName(value)) { message('profileMessage','Please enter your first and last name.'); return; }
    const { error }=await client.from('profiles').update({display_name:value}).eq('id',user.id);
    if(error){message('profileMessage','Could not save your profile name: '+error.message);return;}
    authorName=value;
    openEditor();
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
  $('newStory').addEventListener('click',()=>{resetForm();$('editorHeading').textContent='Create a story';});
  $('addSection').addEventListener('click',()=>addSection('',''));
  $('storyForm').addEventListener('submit',event=>{event.preventDefault();saveStory('draft');});
  $('publishStory').addEventListener('click',()=>saveStory('published'));
  $('previewStory').addEventListener('click',previewStory);
  $('deleteStory').addEventListener('click',deleteStory);
  $('signOut').addEventListener('click',async()=>{await client.auth.signOut();location.reload();});
  client.auth.onAuthStateChange((_event,session)=>{if(!session)setSignedIn(false);});
  checkSession();
})();