// js/index.js
(async () => {
  try { if (sessionStorage.getItem('luxe_auth') === '1') { location.replace('./player.html'); return; } } catch(e){}

  const canvas = document.getElementById('starsCanvas');
  const ctx = canvas.getContext('2d');
  let W = innerWidth, H = innerHeight, stars = [];
  function resize(){ W = canvas.width = innerWidth; H = canvas.height = innerHeight; initStars(); }
  window.addEventListener('resize', resize);
  function initStars(){
    stars = []; const count = Math.max(60, Math.round((W*H)/50000));
    for(let i=0;i<count;i++) stars.push({ x: Math.random()*W, y: Math.random()*H, r: Math.random()*1.6, tw: Math.random()*0.03 + 0.002, off: Math.random()*Math.PI*2 });
  }
  function drawStars(t){ ctx.clearRect(0,0,W,H); for(const s of stars){ const a = 0.45 + 0.55*Math.sin((t*0.001)*s.tw + s.off); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill(); } ctx.globalAlpha = 1; requestAnimationFrame(drawStars); }
  resize(); requestAnimationFrame(drawStars);

  const clouds = document.querySelector('.clouds'); let cp=0;
  (function loopClouds(){ cp+=0.006; clouds.style.transform = `translateX(${Math.sin(cp)*18}px) translateY(${Math.cos(cp*0.7)*6}px)`; requestAnimationFrame(loopClouds); })();

  function attachButtonStars(btn) {
    const cv = document.createElement('canvas'); cv.className = 'star-layer'; btn.prepend(cv);
    function resizeCanvas(){ const rect = btn.getBoundingClientRect(); cv.width = Math.max(2, Math.round(rect.width * devicePixelRatio)); cv.height = Math.max(2, Math.round(rect.height * devicePixelRatio)); cv.style.width = rect.width + 'px'; cv.style.height = rect.height + 'px'; cv.getContext('2d').scale(devicePixelRatio, devicePixelRatio); }
    resizeCanvas(); window.addEventListener('resize', resizeCanvas);
    const ctx2 = cv.getContext('2d'); let particles = [];
    function createStars(){ particles = []; const rect = cv.getBoundingClientRect(); const n = Math.max(6, Math.floor((rect.width*rect.height)/15000)); for(let i=0;i<n;i++){ particles.push({ x: Math.random()*rect.width, y: Math.random()*rect.height, r: Math.random()*1.6+0.4, vx:(Math.random()-0.5)*0.05, vy:(Math.random()-0.5)*0.05, alpha: Math.random()*0.8 + 0.3, age:0 }); } }
    createStars();
    let anim=false, disperse=false;
    function draw(){
      ctx2.clearRect(0,0,cv.width,cv.height);
      const rect = cv.getBoundingClientRect();
      ctx2.save();
      for(const p of particles){
        ctx2.globalAlpha = (disperse ? Math.max(0, 1 - p.age/120) : p.alpha);
        ctx2.fillStyle = '#fff';
        ctx2.beginPath();
        ctx2.arc(p.x, p.y, p.r, 0, Math.PI*2);
        ctx2.fill();
      }
      ctx2.restore();
      if(anim) requestAnimationFrame(draw);
    }
    function startAnim(){ if(anim) return; anim=true; requestAnimationFrame(draw); }
    function animateParticles(){ for(const p of particles){ p.x += p.vx * (disperse ? 6 : 1); p.y += p.vy * (disperse ? 6 : 1); p.age = (p.age||0) + (disperse?2:1); if(!disperse){ if(p.x < 0) p.x += cv.width/devicePixelRatio; if(p.x > cv.width/devicePixelRatio) p.x -= cv.width/devicePixelRatio; if(p.y < 0) p.y += cv.height/devicePixelRatio; if(p.y > cv.height/devicePixelRatio) p.y -= cv.height/devicePixelRatio; } }
      if(anim) setTimeout(animateParticles, 33);
    }
    btn.addEventListener('mouseenter', () => { disperse = true; btn.classList.add('dispersing'); startAnim(); animateParticles(); setTimeout(()=>{ disperse=false; createStars(); setTimeout(()=>btn.classList.remove('dispersing'), 550); }, 700); });
    startAnim();
    setInterval(()=>{ for(const p of particles){ p.x += (Math.random()-0.5)*0.6; p.y += (Math.random()-0.5)*0.4 } }, 120);
    draw();
  }
  document.querySelectorAll('.btn.special').forEach(btn => attachButtonStars(btn));

  function toHex(buffer){ const bytes = new Uint8Array(buffer); let s=''; for(let b of bytes) s += b.toString(16).padStart(2,'0'); return s; }
  function normalizeInput(str){ if (!str) return ''; try{ return str.normalize('NFC').trim(); } catch(e){ return str.trim(); } }
  async function sha256Hex(str){ if (window.crypto && crypto.subtle && crypto.subtle.digest){ const enc = new TextEncoder().encode(str); const h = await crypto.subtle.digest('SHA-256', enc); return toHex(h); } return null; }

  const SECRET_HASH = 'fd194f7ac0769c2366154f882acba405da21989068d66205c4f018bf8f239b87'; // hash for '999♪'
  const RAW_PASSWORD = '999♪';

  const pwInput = document.getElementById('pw');
  const goBtn = document.getElementById('go');
  if (!pwInput || !goBtn) { console.error('missing #pw or #go'); return; }

  async function tryPass(){
    const raw = normalizeInput(pwInput.value || '');
    if (!raw){ pwInput.classList.add('shake'); setTimeout(()=>pwInput.classList.remove('shake'),360); return; }
    goBtn.disabled=true; const orig = goBtn.textContent; goBtn.textContent='Проверка…';
    try {
      const hex = await sha256Hex(raw);
      if (hex){
        if (hex === SECRET_HASH){ sessionStorage.setItem('luxe_auth','1'); goBtn.textContent='OK'; setTimeout(()=>location.replace('./player.html'),200); return; }
        else { pwInput.classList.add('shake'); setTimeout(()=>pwInput.classList.remove('shake'),420); pwInput.value=''; }
      } else {
        if (raw === RAW_PASSWORD){ sessionStorage.setItem('luxe_auth','1'); goBtn.textContent='OK'; setTimeout(()=>location.replace('./player.html'),200); return; }
        else { pwInput.classList.add('shake'); setTimeout(()=>pwInput.classList.remove('shake'),420); pwInput.value=''; }
      }
    } catch(err){
      console.error(err);
      if (raw === RAW_PASSWORD){ sessionStorage.setItem('luxe_auth','1'); goBtn.textContent='OK'; setTimeout(()=>location.replace('./player.html'),200); return; }
      pwInput.classList.add('shake'); setTimeout(()=>pwInput.classList.remove('shake'),420); pwInput.value='';
    } finally {
      goBtn.disabled=false; goBtn.textContent=orig;
    }
  }

  goBtn.addEventListener('click', tryPass);
  pwInput.addEventListener('keydown', e => { if (e.key === 'Enter') tryPass(); });

})();
