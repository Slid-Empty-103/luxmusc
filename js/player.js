// js/player.js
(async () => {
  // Проверка "входа" (парольной страницы)
  try {
    if (sessionStorage.getItem('luxe_auth') !== '1') {
      location.href = './index.html';
      return;
    }
  } catch (_) {}

  const listEl = document.getElementById('trackList');
  const downloadAllBtn = document.getElementById('downloadAll');
  const logoutBtn = document.getElementById('logout');

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem('luxe_auth');
    location.href = './index.html';
  });

  // ВАЖНО: относительный путь без ведущего / — иначе на GitHub Pages будет 404
  async function loadManifest(){
    try{
      const res = await fetch('./music/manifest.json', {cache:'no-store'});
      if (!res.ok) throw new Error('no manifest');
      const json = await res.json();
      if (!Array.isArray(json)) throw new Error('bad manifest');
      return json;
    } catch(e){
      console.warn('manifest load failed', e);
      listEl.innerHTML = `<div style="padding:14px;color:rgba(255,255,255,0.75);background:rgba(0,0,0,0.2);border-radius:8px">
        Не найден <code>./music/manifest.json</code> или он неправильный.<br>
        Положи mp3 в <code>/music</code> и сгенерируй manifest (см. <code>tools/generate_manifest.js</code>).
      </div>`;
      return [];
    }
  }

  function niceTitle(fn){
    return fn.replace(/\.[^.]+$/,'').replace(/[_\-\.]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  }

  function renderTracks(manifest){
    if (!manifest || manifest.length === 0) return;
    const tracks = manifest.map(item =>
      typeof item === 'string'
        ? {file:item, title: niceTitle(item), artist:''}
        : {file:item.file, title:item.title||niceTitle(item.file), artist:item.artist||'', cover:item.cover||null}
    );
    listEl.innerHTML = '';
    for(const t of tracks){
      const card = document.createElement('div'); card.className='track';
      const cover = document.createElement('div'); cover.className='cover';
      if (t.cover) { cover.style.backgroundImage = `url("${t.cover}")`; cover.style.backgroundSize='cover'; }
      else { cover.textContent = (t.title.split(' ')[0]||'♪'); }
      const meta = document.createElement('div'); meta.className='meta';
      const title = document.createElement('div'); title.className='title'; title.textContent = t.title;
      const sub = document.createElement('div'); sub.className='sub'; sub.textContent = t.artist || t.file;
      const audio = document.createElement('audio'); audio.controls=true; audio.preload='metadata';
      audio.src = `./music/${t.file}`;               // ← относительный путь
      const actions = document.createElement('div'); actions.className='track-actions';
      const dl = document.createElement('a'); dl.className='btn'; dl.textContent='Скачать';
      dl.href = `./music/${t.file}`;                 // ← относительный путь
      dl.setAttribute('download','');
      actions.appendChild(dl);
      meta.appendChild(title); meta.appendChild(sub); meta.appendChild(audio); meta.appendChild(actions);
      card.appendChild(cover); card.appendChild(meta);
      listEl.appendChild(card);
      audio.addEventListener('play', () => setCurrentSource(audio));
    }
    window.__luxe_tracks = tracks;
  }

  const manifest = await loadManifest();
  renderTracks(manifest);

  /* Визуализатор */
  const canvas = document.getElementById('vis');
  const ctx = canvas.getContext('2d');
  let audioCtx=null, analyser=null, source=null, currentAudio=null, dataArray=null, bufferLength=0;
  let sensitivity = parseFloat(document.getElementById('sensitivity').value || 1.6);

  function resizeVis(){ canvas.width = canvas.clientWidth * devicePixelRatio; canvas.height = canvas.clientHeight * devicePixelRatio; }
  window.addEventListener('resize', resizeVis); resizeVis();

  function ensureAudioCtx(){
    if(!audioCtx){
      audioCtx = new (window.AudioContext||window.webkitAudioContext)();
      analyser = audioCtx.createAnalyser(); analyser.fftSize = 2048;
      bufferLength = analyser.frequencyBinCount; dataArray = new Uint8Array(bufferLength);
    }
  }

  function setCurrentSource(elAudio){
    if (currentAudio === elAudio) return;
    currentAudio = elAudio; ensureAudioCtx();
    try {
      if (source) source.disconnect();
      source = audioCtx.createMediaElementSource(elAudio);
      source.connect(analyser); analyser.connect(audioCtx.destination);
    } catch(e){ console.warn('visualizer connect failed', e); }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  function draw(){
    requestAnimationFrame(draw);
    if (!analyser) { ctx.clearRect(0,0,canvas.width,canvas.height); return; }
    analyser.getByteFrequencyData(dataArray);
    const w = canvas.width, h = canvas.height; ctx.clearRect(0,0,w,h);
    const barCount = 64; const step = Math.floor(bufferLength / barCount); const barW = (w / barCount) * 0.7; const gap = (w / barCount) * 0.3;
    for (let i=0;i<barCount;i++){
      let sum=0; for(let j=0;j<step;j++) sum += dataArray[i*step + j];
      let avg = (sum/step)/255; avg = Math.pow(avg * sensitivity, 1.2);
      const x = i * (barW + gap); const barH = Math.max(3, avg * h * 0.95);
      const g = ctx.createLinearGradient(x, h-barH, x, h); g.addColorStop(0,'rgba(255,138,0,0.95)'); g.addColorStop(1,'rgba(229,46,113,0.95)');
      ctx.fillStyle = g;
      const r = 6 * devicePixelRatio;
      ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x, h-barH + r); ctx.quadraticCurveTo(x, h-barH, x + r, h-barH);
      ctx.lineTo(x + barW - r, h-barH); ctx.quadraticCurveTo(x + barW, h-barH, x + barW, h-barH + r); ctx.lineTo(x + barW, h); ctx.closePath(); ctx.fill();
    }
  }
  draw();

  document.getElementById('sensitivity').addEventListener('input', e => { sensitivity = parseFloat(e.target.value); });
  document.getElementById('themeNight').addEventListener('click', () => { document.body.style.background = 'linear-gradient(180deg,#020212,#081025)'; });
  document.getElementById('themePulse').addEventListener('click', () => {
    document.body.style.background =
      'radial-gradient(1200px 900px at 10% 0%, rgba(229,46,113,0.06), transparent 20%), linear-gradient(180deg,#0b0610,#1a0716)';
  });

  /* Скачать всё в ZIP */
  downloadAllBtn.addEventListener('click', async () => {
    const tracks = window.__luxe_tracks || [];
    if (!tracks.length){ alert('Нет треков для скачивания.'); return; }
    if (!confirm(`Собрать и скачать ${tracks.length} файлов в ZIP?`)) return;
    const zip = new JSZip(); const folder = zip.folder('luxe_music');
    const prog = document.createElement('div');
    prog.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);padding:10px 14px;background:rgba(0,0,0,0.7);border-radius:10px;z-index:9999';
    prog.textContent='Подготовка...'; document.body.appendChild(prog);
    for (let i=0;i<tracks.length;i++){
      const t = tracks[i]; prog.textContent = `Загружаем ${i+1}/${tracks.length}: ${t.file}`;
      try{
        const res = await fetch(`./music/${t.file}`);
        if (!res.ok) throw new Error('fetch failed');
        const blob = await res.blob(); folder.file(t.file, blob);
      } catch(e){ console.warn('skip', t.file, e); }
    }
    prog.textContent = 'Упаковка ZIP...';
    const content = await zip.generateAsync({type:'blob'}, meta => { prog.textContent = `Упаковка: ${Math.round(meta.percent)}%`; });
    prog.textContent = 'Готово — скачивание…'; saveAs(content, 'luxe_music.zip'); setTimeout(()=> prog.remove(), 1800);
  });

})();
