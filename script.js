/* ==========================================================
   BUBU — behaviour only. Personal content lives in index.html.
   ========================================================== */
(function () {
  'use strict';

  var cfg = window.BUBU_CONFIG || {};
  var audio = cfg.audio || {};
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function fmt(s) {
    if (!isFinite(s) || s < 0) s = 0;
    return Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
  }

  /* ---------- Notes and timers ---------- */
  var noteTimer = 0;
  function showNote(msg, ms) {
    var n = $('note');
    n.textContent = msg;
    n.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { n.classList.remove('show'); }, ms || 4500);
  }
  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  /* ---------- Audio elements ---------- */
  var bg = $('bg-music');
  var voice = $('voice-audio');
  var song = $('song-audio');
  if (audio.background) bg.src = audio.background;
  if (audio.voice) voice.src = audio.voice;
  if (audio.song) song.src = audio.song;

  var bgBase = typeof audio.backgroundVolume === 'number' ? clamp(audio.backgroundVolume) : 0.2;
  var bgMuted = false;
  var ducked = false;
  song.volume = 1;

  // Smooth volume fade for any media element.
  var fades = new Map();
  function fade(el, to, ms, done) {
    if (fades.has(el)) clearInterval(fades.get(el));
    var from = el.volume;
    var steps = Math.max(1, Math.round(ms / 40));
    var n = 0;
    var id = setInterval(function () {
      n++;
      el.volume = clamp(from + (to - from) * (n / steps));
      if (n >= steps) {
        clearInterval(id);
        fades.delete(el);
        if (done) done();
      }
    }, ms / steps);
    fades.set(el, id);
  }

  function bgTarget() { return bgMuted ? 0 : bgBase * (ducked ? 0.25 : 1); }
  function narrationPlaying() { return !voice.paused || !song.paused; }

  function duck(on) {
    ducked = on;
    if (!bg.paused) fade(bg, bgTarget(), 700);
  }

  function startBackground() {
    if (!audio.background || narrationPlaying()) return;
    bg.volume = 0;
    bg.play().then(function () {
      fade(bg, bgTarget(), 1600);
    }).catch(function () {
      showNote('Tap ▶ to start the music.', 5000);
    });
  }

  function silenceBackground(done) {
    fade(bg, 0, 1200, function () { bg.pause(); if (done) done(); });
  }

  function toggleBgPlay() {
    if (bg.paused) {
      if (narrationPlaying()) { showNote('Pause my voice or song first, then play the music.', 4000); return; }
      startBackground();
    } else {
      fade(bg, 0, 500, function () { bg.pause(); });
    }
  }

  function toggleMute() {
    bgMuted = !bgMuted;
    $('bg-mute').textContent = bgMuted ? 'Unmute' : 'Mute';
    if (!bg.paused) fade(bg, bgTarget(), 400);
  }

  /* ---------- Screens ---------- */
  var screens = Array.prototype.slice.call(document.querySelectorAll('.screen'));
  var current = 0;

  function indexOfId(id) {
    for (var i = 0; i < screens.length; i++) if (screens[i].id === id) return i;
    return -1;
  }

  var enterHooks = {
    's-countdown': function () {},
    's-voice': function () {},
    's-letter': function () {},
    's-song': function () {},
    's-celebrate': function () {
      if (!reduceMotion) fw.show(12000);
      burstHearts(18);
    },
    's-final': function () { runFinale(); }
  };

  var leaveHooks = {
    's-voice': function () { voice.pause(); },
    's-song': function () { song.pause(); },
    's-celebrate': function () { fw.stop(); },
    's-final': function () { fw.stop(); }
  };

  function goTo(i) {
    if (i < 0 || i >= screens.length || i === current) return;
    var prevId = screens[current].id;
    if (leaveHooks[prevId]) leaveHooks[prevId]();
    clearTimers();
    screens[current].classList.remove('is-active');
    current = i;
    var next = screens[current];
    next.classList.add('is-active');
    document.body.setAttribute('data-screen', String(current));
    $('progress-bar').style.transform = 'scaleX(' + (current / (screens.length - 1)) + ')';
    if (enterHooks[next.id]) enterHooks[next.id]();
  }

  function goToId(id) { goTo(indexOfId(id)); }

  /* ---------- Fireworks (canvas) ---------- */
  var fw = (function () {
    var canvas = $('fireworks');
    var ctx = canvas.getContext('2d');
    var w = 0, h = 0, dpr = 1;
    var rockets = [], parts = [];
    var until = 0, lastLaunch = 0, raf = 0;
    var COLORS = ['#ff6fa3', '#c9b6ff', '#fff8fb', '#d8b46a', '#8e6cff', '#7fb2ff'];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resize);
    resize();

    function launch() {
      rockets.push({
        x: rand(w * 0.15, w * 0.85),
        y: h,
        vy: -rand(7, 10),
        apex: rand(h * 0.12, h * 0.42),
        color: COLORS[Math.floor(Math.random() * COLORS.length)]
      });
    }

    function explode(x, y, color) {
      var count = Math.round(rand(40, 70));
      var speedScale = rand(0.8, 1.3);
      for (var i = 0; i < count; i++) {
        var a = (Math.PI * 2 * i) / count + rand(-0.05, 0.05);
        var s = rand(1.4, 4.2) * speedScale;
        parts.push({
          x: x, y: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 1,
          decay: rand(0.012, 0.022),
          color: Math.random() < 0.3 ? '#fff8fb' : color,
          size: rand(1.2, 2.6)
        });
      }
    }

    function frame(t) {
      // Fade the previous frame gently to leave soft trails.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      if (until && t < until && t - lastLaunch > rand(900, 1600)) {
        launch();
        lastLaunch = t;
      }

      for (var r = rockets.length - 1; r >= 0; r--) {
        var rk = rockets[r];
        rk.y += rk.vy;
        rk.vy += 0.12;
        ctx.fillStyle = rk.color;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2, 0, Math.PI * 2);
        ctx.fill();
        if (rk.vy >= -0.5 || rk.y <= rk.apex) {
          explode(rk.x, rk.y, rk.color);
          rockets.splice(r, 1);
        }
      }

      for (var p = parts.length - 1; p >= 0; p--) {
        var q = parts[p];
        q.vx *= 0.985;
        q.vy = q.vy * 0.985 + 0.035;
        q.x += q.vx;
        q.y += q.vy;
        q.life -= q.decay;
        if (q.life <= 0) { parts.splice(p, 1); continue; }
        ctx.globalAlpha = Math.max(0, q.life);
        ctx.fillStyle = q.color;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (until || rockets.length || parts.length) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
        ctx.clearRect(0, 0, w, h);
      }
    }

    function start() { if (!raf) raf = requestAnimationFrame(frame); }

    return {
      show: function (ms) {
        if (reduceMotion) return;
        until = performance.now() + ms;
        launch();
        lastLaunch = performance.now();
        start();
      },
      stop: function () {
        until = 0;
        rockets.length = 0;
        parts.length = 0;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        ctx.clearRect(0, 0, w, h);
      }
    };
  })();

  /* ---------- Stars, shooting stars, hearts ---------- */
  var sky = $('sky');
  var starsEl = $('stars');
  var heartsEl = $('hearts');

  for (var s = 0; s < 120; s++) {
    var star = document.createElement('span');
    star.className = 'star';
    star.style.left = rand(0, 100) + '%';
    star.style.top = rand(0, 100) + '%';
    star.style.setProperty('--s', rand(1, 2.6).toFixed(1) + 'px');
    star.style.setProperty('--dur', rand(2.5, 6).toFixed(1) + 's');
    star.style.setProperty('--delay', rand(0, 5).toFixed(1) + 's');
    starsEl.appendChild(star);
  }

  function shootingStar() {
    var el = document.createElement('span');
    el.className = 'shoot';
    el.style.top = rand(4, 38) + '%';
    el.style.left = rand(0, 60) + '%';
    sky.appendChild(el);
    el.addEventListener('animationend', function () { el.remove(); });
  }

  function spawnHeart(burst) {
    var el = document.createElement('span');
    el.className = 'heart';
    el.textContent = '❤';
    if (burst) {
      el.style.left = (50 + rand(-18, 18)) + '%';
      el.style.setProperty('--drift', rand(-130, 130).toFixed(0) + 'px');
      el.style.setProperty('--dur', rand(2.6, 3.8).toFixed(1) + 's');
    } else {
      el.style.left = rand(0, 100) + '%';
      el.style.setProperty('--drift', rand(-70, 70).toFixed(0) + 'px');
      el.style.setProperty('--dur', rand(7, 11).toFixed(1) + 's');
    }
    el.style.setProperty('--size', rand(10, 26).toFixed(0) + 'px');
    heartsEl.appendChild(el);
    el.addEventListener('animationend', function () { el.remove(); });
  }

  function burstHearts(n) {
    if (reduceMotion) return;
    for (var i = 0; i < n; i++) {
      (function (k) { setTimeout(function () { spawnHeart(true); }, k * 45); })(i);
    }
  }

  function warpStars() {
    starsEl.classList.add('warp');
    later(function () { starsEl.classList.remove('warp'); }, 1600);
  }

  /* ---------- Countdown ---------- */
  var target = nextNewYear(new Date());
  var lastVals = {};

  function nextNewYear(now) { return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0); }

  function setNum(id, v) {
    var str = pad(v);
    if (lastVals[id] === str) return;
    lastVals[id] = str;
    var el = $(id);
    el.textContent = str;
    el.classList.remove('tick');
    void el.offsetWidth;
    el.classList.add('tick');
  }

  function setCountdownLabel() {
    $('cd-label').textContent = 'Until midnight, 1 January ' + target.getFullYear();
  }

  function celebrateNewYear() {
    $('cd-celebrate').hidden = false;
    if (current === indexOfId('s-countdown')) {
      if (!reduceMotion) fw.show(9000);
      burstHearts(24);
    }
  }

  function tickCountdown() {
    var now = new Date();
    if (now >= target) {
      celebrateNewYear();
      target = nextNewYear(now);
      setCountdownLabel();
    }
    var diff = target - now;
    setNum('cd-days', Math.floor(diff / 86400000));
    setNum('cd-hours', Math.floor((diff % 86400000) / 3600000));
    setNum('cd-minutes', Math.floor((diff % 3600000) / 60000));
    setNum('cd-seconds', Math.floor((diff % 60000) / 1000));
  }

  /* ---------- Transcript and lyrics (synced to audio.currentTime) ---------- */
  function buildLines(container, items, cls, lang) {
    var els = [];
    items.forEach(function (item) {
      var p = document.createElement('p');
      p.className = cls + ' upcoming';
      p.textContent = item.text;
      if (lang) p.lang = lang;
      container.appendChild(p);
      els.push(p);
    });
    return els;
  }

  function indexAt(items, t) {
    var idx = -1;
    for (var i = 0; i < items.length; i++) {
      if (items[i].time <= t) idx = i; else break;
    }
    return idx;
  }

  function paintLines(container, els, idx, base) {
    for (var i = 0; i < els.length; i++) {
      els[i].className = base + (i < idx ? ' past' : i === idx ? ' active' : ' upcoming');
    }
    if (idx >= 0 && els[idx]) {
      var el = els[idx];
      container.scrollTo({
        top: el.offsetTop - container.clientHeight / 2 + el.offsetHeight / 2,
        behavior: 'smooth'
      });
    } else {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  var voiceItems = (cfg.voiceTranscript || [])
    .filter(function (x) { return x && x.text; })
    .map(function (x) { return { time: Number(x.start) || 0, text: x.text }; });
  var songItems = (cfg.songLyrics || [])
    .filter(function (x) { return x && x.text; })
    .map(function (x) { return { time: Number(x.time) || 0, text: x.text }; });

  var vTrans = $('voice-transcript');
  var lyricsEl = $('lyrics');
  var voiceEls = buildLines(vTrans, voiceItems, 'line', 'en');
  var lyricPalette = ['#ff6fa3', '#c9b6ff', '#d8b46a', '#7fb2ff', '#ffb3d1', '#b9a2ff', '#fff8fb'];
  var lyricEmojis = ['🌙', '✨', '❤️', '🌸', '💫', '🌹', '💖', '⭐'];
  function buildLyrics(container, items) {
    items.forEach(function (item, i) {
      var p = document.createElement('p');
      p.className = 'lyric-card';
      p.lang = 'ta';
      p.style.setProperty('--c', lyricPalette[i % lyricPalette.length]);
      var em = document.createElement('span');
      em.className = 'lyric-emoji';
      em.setAttribute('aria-hidden', 'true');
      em.textContent = lyricEmojis[i % lyricEmojis.length];
      p.appendChild(em);
      p.appendChild(document.createTextNode(item.text));
      container.appendChild(p);
    });
  }
  buildLyrics(lyricsEl, songItems);
  var voiceActive = -2, songActive = -2;

  if (!songItems.length) {
    lyricsEl.innerHTML = '<p class="line upcoming">Add my lyrics in index.html (songLyrics).</p>';
  }

  /* ---------- Voice message ---------- */
  var vPlay = $('voice-play');
  var vSeek = $('voice-seek');
  var vTime = $('voice-time');
  var voiceRaf = 0;

  function loopVoice() {
    var t = voice.currentTime;
    var d = voice.duration;
    if (isFinite(d) && d > 0) {
      vSeek.value = Math.round((t / d) * 1000);
      vTime.textContent = fmt(t) + ' / ' + fmt(d);
    }
    var idx = indexAt(voiceItems, t);
    if (idx !== voiceActive) {
      voiceActive = idx;
      paintLines(vTrans, voiceEls, idx, 'line');
    }
    voiceRaf = (!voice.paused && !voice.ended) ? requestAnimationFrame(loopVoice) : 0;
  }

  function playVoice() {
    if (!audio.voice) return;
    voice.play().catch(function () {
      $('voice-note').textContent = 'I can’t play my voice message yet. Add the file as ' + audio.voice + ' and refresh.';
      $('voice-note').hidden = false;
    });
  }

  vPlay.addEventListener('click', function () {
    if (voice.paused) playVoice(); else voice.pause();
  });

  vSeek.addEventListener('input', function () {
    if (isFinite(voice.duration)) voice.currentTime = (vSeek.value / 1000) * voice.duration;
  });

  voice.addEventListener('play', function () {
    $('s-voice').classList.add('is-playing');
    vPlay.textContent = '❚❚';
    vPlay.setAttribute('aria-label', 'Pause my voice message');
    if (!song.paused) song.pause();
    duck(true);
    if (!voiceRaf) voiceRaf = requestAnimationFrame(loopVoice);
  });

  voice.addEventListener('pause', function () {
    $('s-voice').classList.remove('is-playing');
    vPlay.textContent = '▶';
    vPlay.setAttribute('aria-label', 'Play my voice message');
    if (!narrationPlaying()) duck(false);
  });

  voice.addEventListener('ended', function () {
    loopVoice();
    voiceActive = voiceItems.length;
    paintLines(vTrans, voiceEls, voiceItems.length, 'line');
    duck(false);
  });

  voice.addEventListener('loadedmetadata', function () {
    vTime.textContent = '0:00 / ' + fmt(voice.duration);
  });

  voice.addEventListener('error', function () {
    $('voice-note').textContent = 'I can’t find my voice message yet. Add the file as ' + audio.voice + ' (exact name) and refresh.';
    $('voice-note').hidden = false;
  });

  /* ---------- Letter ---------- */
  var envelope = $('envelope');
  var letterCard = $('letter-card');
  var letterBody = $('letter-body');
  var paragraphs = (cfg.letter && cfg.letter.paragraphs) || [];

  paragraphs.forEach(function (text, i) {
    var p = document.createElement('p');
    p.className = 'letter-line';
    p.textContent = text;
    p.style.setProperty('--delay', (0.4 + i * 0.9).toFixed(1) + 's');
    letterBody.appendChild(p);
  });

  function openLetter() {
    if (envelope.classList.contains('opened')) return;
    envelope.classList.add('opened');
    burstHearts(14);
    later(function () {
      envelope.hidden = true;
      letterCard.hidden = false;
      void letterCard.offsetWidth;
      letterCard.classList.add('show');
      var total = (0.4 + paragraphs.length * 0.9 + 1.4) * 1000;
      later(function () { $('letter-next').hidden = false; }, total);
    }, 1000);
  }

  function resetLetter() {
    envelope.classList.remove('opened');
    envelope.hidden = false;
    letterCard.classList.remove('show');
    letterCard.hidden = true;
    $('letter-next').hidden = true;
  }

  envelope.addEventListener('click', openLetter);

  /* ---------- Song (cinematic player) ---------- */
  var sPlay = $('song-play');
  var sSeek = $('song-seek');
  var sVol = $('song-vol');
  var songRaf = 0;

  function fmtSongTimes() {
    $('song-cur').textContent = fmt(song.currentTime);
    $('song-dur').textContent = fmt(song.duration);
  }

  function loopSong() {
    var t = song.currentTime;
    var d = song.duration;
    if (isFinite(d) && d > 0) {
      sSeek.value = Math.round((t / d) * 1000);
    }
    fmtSongTimes();
    songRaf = (!song.paused && !song.ended) ? requestAnimationFrame(loopSong) : 0;
  }

  sPlay.addEventListener('click', function () {
    if (song.paused) {
      if (audio.song) song.play().catch(function () { showNote('I can’t play my song yet. Check assets/dedicated-song.mp3.', 6000); });
    } else {
      song.pause();
    }
  });

  sSeek.addEventListener('input', function () {
    if (isFinite(song.duration)) song.currentTime = (sSeek.value / 1000) * song.duration;
  });

  sVol.addEventListener('input', function () { song.volume = clamp(Number(sVol.value)); });

  song.addEventListener('play', function () {
    $('s-song').classList.add('is-playing');
    sPlay.textContent = '❚❚';
    sPlay.setAttribute('aria-label', 'Pause my song');
    if (!voice.paused) voice.pause();
    silenceBackground();
    if (!songRaf) songRaf = requestAnimationFrame(loopSong);
  });

  song.addEventListener('pause', function () {
    $('s-song').classList.remove('is-playing');
    sPlay.textContent = '▶';
    sPlay.setAttribute('aria-label', 'Play my song');
  });

  song.addEventListener('loadedmetadata', fmtSongTimes);

  song.addEventListener('ended', function () {
    loopSong();
    later(function () { goToId('s-celebrate'); }, 2000);
  });

  song.addEventListener('error', function () {
    if (audio.song) showNote('I can’t find my song yet. Add the file as ' + audio.song + ' (exact name) and refresh.', 9000);
  });

  /* ---------- Background music controls ---------- */
  var bgPlay = $('bg-play');
  bg.addEventListener('play', function () { bgPlay.textContent = '❚❚'; });
  bg.addEventListener('pause', function () { bgPlay.textContent = '▶'; });
  bg.addEventListener('error', function () {
    if (audio.background) showNote('I can’t find the background music. Add the file as ' + audio.background + ' (exact name) and refresh.', 9000);
  });

  bgPlay.addEventListener('click', toggleBgPlay);
  $('bg-mute').addEventListener('click', toggleMute);
  $('bg-vol').value = bgBase;
  $('bg-vol').addEventListener('input', function () {
    bgBase = clamp(Number(this.value));
    if (!bg.paused) fade(bg, bgTarget(), 200);
  });

  /* ---------- Finale ---------- */
  function runFinale() {
    ['final-1', 'final-2', 'final-3'].forEach(function (id) { $(id).classList.remove('show'); });
    $('replay-btn').hidden = true;
    if (!reduceMotion) fw.show(22000);
    later(function () { $('final-1').classList.add('show'); }, 400);
    later(function () { $('final-2').classList.add('show'); }, 2800);
    later(function () { $('final-3').classList.add('show'); }, 6000);
    later(function () { $('replay-btn').hidden = false; }, 9500);
  }

  function replay() {
    voice.pause();
    song.pause();
    bg.pause();
    bg.volume = 0;
    ducked = false;
    voice.currentTime = 0;
    song.currentTime = 0;
    voiceActive = -2;
    songActive = -2;
    paintLines(vTrans, voiceEls, -1, 'line');
    vSeek.value = 0;
    sSeek.value = 0;
    resetLetter();
    goTo(0);
  }

  $('replay-btn').addEventListener('click', replay);

  /* ---------- Buttons ---------- */
  $('open-btn').addEventListener('click', function () {
    startBackground();
    warpStars();
    burstHearts(18);
    goTo(1);
  });

  $('love-btn').addEventListener('click', function () {
    var btn = this;
    btn.classList.remove('pulse');
    void btn.offsetWidth;
    btn.classList.add('pulse');
    burstHearts(26);
  });

  document.querySelectorAll('[data-next]').forEach(function (b) {
    b.addEventListener('click', function () { goTo(current + 1); });
  });

  /* ---------- Start ---------- */
  setCountdownLabel();
  var nowDate = new Date();
  if (nowDate.getMonth() === 0 && nowDate.getDate() === 1) $('cd-celebrate').hidden = false;
  tickCountdown();
  setInterval(tickCountdown, 250);

  if (!reduceMotion) {
    setInterval(function () { if (!document.hidden) spawnHeart(false); }, 1600);
    setInterval(function () { if (!document.hidden) shootingStar(); }, 6500);
  }
})();
