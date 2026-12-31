/* 오늘의 문제 — 매일 오전 6시(KST)에 10문제. 문제는 quiz/bank.json, 풀이 기록은 이 기기 브라우저(localStorage)에만 저장. */
(function(){
  var PER_DAY = 10, KEY = 'quiz-v1', BANK_URL = 'quiz/bank.json';
  // 써니앱 인공강우 알림과 같은 키 — 맥북 SunnySeed 스크립트가 매일 10시에 보냄
  var VAPID = 'BPt3UUNJSalBY_J3pXCJg2-s4Ke4hS6AzSku49xuR-cquWvHWf4nUQ8cIStVfrJLtWAotrg5dqdog2cowvpbpFk';
  function vkey(){ var s = VAPID.replace(/-/g, '+').replace(/_/g, '/'); s += '==='.slice((s.length + 3) % 4); var r = atob(s), u = new Uint8Array(r.length); for(var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }
  function pushOK(){ return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window); }
  function bellUI(el){
    if(!el) return;
    function show(on){ el.innerHTML = '<button type="button" class="bell' + (on ? ' on' : '') + '">' + (on ? '🔔 매일 10시 알림 켜짐' : '🔔 매일 10시 알림 받기') + '</button>'; el.firstChild.onclick = turnOn; }
    function info(h){ el.innerHTML = '<div class="card" style="margin-top:8px">' + h + '</div>'; }
    function turnOn(){
      var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
      if(!pushOK() || !standalone){ info('<h3>홈 화면 앱에서 켜 주세요</h3><p class="note">Safari에서 <b>공유 → 홈 화면에 추가</b>로 설치한 공채대비 앱에서만 알림을 받을 수 있어요(iOS 16.4 이상).</p>'); return; }
      Notification.requestPermission().then(function(p){
        if(p !== 'granted'){ info('<h3>알림이 꺼져 있어요</h3><p class="note">설정 → 알림에서 이 앱의 알림을 허용해 주세요.</p>'); return; }
        return navigator.serviceWorker.ready.then(function(reg){
          return reg.pushManager.getSubscription().then(function(x){ return x || reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:vkey()}); });
        }).then(function(sub){
          var txt = JSON.stringify(sub.toJSON()), file = new File([txt], 'push_subscription_quiz.json', {type:'application/json'});
          info('<h3>🔔 알림 켜짐 — 한 단계만 더</h3><p class="note" style="margin-top:4px">이 파일을 <b>파일 앱 → iCloud Drive → 0. 써니항공 OE → Sunny</b> 폴더에 저장한 뒤, 맥북에서 <b>install.command</b>를 다시 실행하면 내일부터 10시에 알림이 와요.</p><div class="row" style="justify-content:flex-start"><button type="button" class="btn pri" id="bsave">파일로 저장</button><button type="button" class="btn" id="bdone">닫기</button></div>');
          document.getElementById('bsave').onclick = function(){
            if(navigator.canShare && navigator.canShare({files:[file]})) navigator.share({files:[file]}).catch(function(){});
            else { var a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); }
          };
          document.getElementById('bdone').onclick = function(){ show(true); };
        });
      }).catch(function(e){ info('<h3>알림 설정 실패</h3><p class="note">' + esc(e && e.message || e) + '</p>'); });
    }
    show(false);
    if(pushOK()) navigator.serviceWorker.getRegistration().then(function(reg){ return reg && reg.pushManager.getSubscription(); }).then(function(x){ if(x) show(true); }).catch(function(){});
  }
  window.QUIZ_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20z"/><path d="M13.5 7.5l3 3"/></svg>';

  var css = '' +
    '.qz .ban{margin:12px 0 0;padding:8px 12px;border-radius:10px;background:var(--head);color:var(--link);font-size:12.5px;text-align:center}' +
    '.qz .hd{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin:14px 0 0}' +
    '.qz .hd h2{margin:0;font-size:21px;line-height:1.25}' +
    '.qz .dt{font-size:12.5px;color:var(--muted);margin-top:3px}' +
    '.qz .nav{display:flex;align-items:center;gap:6px;font-size:13px;white-space:nowrap}' +
    '.qz .nav button{background:none;border:0;color:var(--link);font:inherit;padding:6px 4px;cursor:pointer}' +
    '.qz .nav button:disabled{color:var(--rule-strong);cursor:default}' +
    '.qz .nav b{font-size:15px;font-variant-numeric:tabular-nums}' +
    '.qz .dots{display:flex;justify-content:center;gap:6px;margin:12px 0 4px;flex-wrap:wrap}' +
    '.qz .dots button{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--rule-strong);background:transparent;padding:0;cursor:pointer}' +
    '.qz .dots button.ok{background:var(--done);border-color:var(--done)}' +
    '.qz .dots button.ng{background:var(--key);border-color:var(--key)}' +
    '.qz .dots button.cur{outline:2px solid var(--link);outline-offset:2px}' +
    '.qz .lb{font-size:12px;color:var(--muted);margin:14px 0 6px}' +
    '.qz .qbox{background:var(--surface);border:1px solid var(--rule);border-radius:14px;padding:14px;font-size:calc(var(--fs) + 1px);line-height:1.55;white-space:pre-wrap}' +
    '.qz .qbox img{display:block;max-width:100%;height:auto;margin:10px auto 0;border-radius:8px;background:var(--img-bg)}' +
    '.qz .src{display:block;margin-top:10px;font-size:12px;color:var(--muted);white-space:normal}' +
    '.qz .opts{list-style:none;margin:0;padding:0;display:grid;gap:8px}' +
    '.qz .opt{position:relative;width:100%;text-align:left;font:inherit;font-size:var(--fs);line-height:1.5;color:var(--ink);background:var(--surface);border:1.5px solid var(--rule);border-radius:12px;padding:12px 14px;cursor:pointer;display:flex;gap:8px}' +
    '.qz .opt .no{flex:0 0 auto;color:var(--muted)}' +
    '.qz .opt:disabled{cursor:default}' +
    '.qz .opt.ok{border-color:var(--done);background:color-mix(in srgb,var(--done) 9%,var(--surface))}' +
    '.qz .opt.ng{border-color:var(--key);background:color-mix(in srgb,var(--key) 8%,var(--surface))}' +
    '.qz .opt .tag{position:absolute;right:10px;top:6px;font-size:11px;font-weight:700}' +
    '.qz .opt.ok .tag{color:var(--done)} .qz .opt.ng .tag{color:var(--key)}' +
    '.qz .done{margin-top:14px;padding:14px;border-radius:14px;background:var(--surface);border:1px solid var(--rule);text-align:center}' +
    '.qz .done b{display:block;font-size:26px;margin:2px 0 6px}' +
    '.qz .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}' +
    '.qz .btn{font:inherit;font-size:14px;font-weight:600;padding:9px 14px;border-radius:10px;border:1px solid var(--rule);background:var(--surface);color:var(--ink);cursor:pointer;text-decoration:none}' +
    '.qz .btn.pri{background:var(--tab-bg);border-color:var(--tab-bg);color:var(--tab-fg)}' +
    '.qz .day{font-size:13px;color:var(--muted);margin:18px 0 6px}' +
    '.qz details{background:var(--surface);border:1px solid var(--rule);border-radius:14px;margin:8px 0;padding:0 14px}' +
    '.qz summary{list-style:none;cursor:pointer;padding:12px 0;display:block}' +
    '.qz summary::-webkit-details-marker{display:none}' +
    '.qz summary .m{font-size:12px;color:var(--muted);display:flex;gap:6px;align-items:center;margin-bottom:4px}' +
    '.qz .pill{font-size:11.5px;font-weight:700;border-radius:99px;padding:1px 8px;border:1px solid}' +
    '.qz .pill.ok{color:var(--done)} .qz .pill.ng{color:var(--key)}' +
    '.qz details[open]{padding-bottom:12px}' +
    '.qz .empty{margin-top:16px}' +
    '.qz .ex{margin-top:12px;padding:12px 14px;border-radius:12px;background:var(--head);font-size:calc(var(--fs) - 1px);line-height:1.6}' +
    '.qz .ex b{display:block;font-size:12px;color:var(--link);margin-bottom:3px}' +
    '.qz .tally{font-size:11.5px;color:var(--muted);margin-left:auto}' +
    '.qz .bell{display:block;margin:8px auto 0;font:inherit;font-size:13px;color:var(--link);background:none;border:1px solid var(--rule);border-radius:99px;padding:6px 14px;cursor:pointer}' +
    '.qz .bell.on{color:var(--done);border-color:var(--done)}' +
    '.qz .nextq{display:block;width:100%;margin-top:14px;padding:13px;font-size:15px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function load(){ var s; try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch(e){ s = {}; }
    s.days = s.days || {}; s.hist = s.hist || {};
    if(!s.log){ // 예전 기록을 누적 기록(log)으로 옮김
      s.log = []; Object.keys(s.days).sort().forEach(function(k){ var d = s.days[k]; (d.ids || []).forEach(function(id){ if(d.ans && d.ans[id] != null) s.log.push({id:id, k:k, a:d.ans[id]}); }); });
    }
    return s; }
  function save(s){ try { localStorage.setItem(KEY, JSON.stringify(s)); } catch(e){} }
  // 하루의 경계 = 한국시간 오전 6시
  function dayKey(off){ var d = new Date(Date.now() + (9 - 6) * 3600e3 + (off || 0) * 864e5); return d.toISOString().slice(0, 10); }
  function fmtDay(k){ var p = k.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); return (+p[1]) + '월 ' + (+p[2]) + '일 (' + '일월화수목금토'[d.getUTCDay()] + ')'; }
  function hash(str){ var h = 2166136261; for(var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function srcOf(q){ return [q.src, q.no ? q.no + '번' : ''].filter(Boolean).join(' · '); }

  var bank = null, byId = {};
  function getBank(){
    if(bank) return Promise.resolve(bank);
    return fetch(BANK_URL + '?t=' + Math.floor(Date.now() / 36e5), {cache:'no-cache'}).then(function(r){ if(!r.ok) throw 0; return r.json(); })
      .catch(function(){ return caches.match(BANK_URL, {ignoreSearch:true}).then(function(r){ return r ? r.json() : {questions:[]}; }); })
      .then(function(j){ bank = (j && j.questions) || []; byId = {}; bank.forEach(function(q){ byId[q.id] = q; }); return bank; });
  }

  // 오늘의 10문제: 아직 안 푼 문제 → 틀렸던 문제 → 오래전에 푼 문제 순. 하루 동안은 고정.
  function todaySet(s, k){
    var d = s.days[k];
    if(d && d.ids && d.ids.length && d.ids.every(function(id){ return byId[id]; })) return d;
    var fresh = [], wrong = [], old = [];
    bank.forEach(function(q){
      var h = s.hist[q.id];
      if(!h) fresh.push(q.id); else if(!h.ok) wrong.push(q.id); else old.push(q.id);
    });
    function shuf(a){ return a.sort(function(x, y){ return hash(k + x) - hash(k + y); }); }
    shuf(fresh); shuf(wrong);
    old.sort(function(x, y){ return (s.hist[x].last < s.hist[y].last ? -1 : 1); });
    var ids = fresh.concat(wrong, old).slice(0, PER_DAY);
    d = s.days[k] = {ids: ids, ans: (d && d.ans) || {}, i: 0};
    save(s);
    return d;
  }

  function optHtml(q, chosen, showOnly){
    return '<ol class="opts">' + q.o.map(function(t, i){
      var cls = '', tag = '';
      if(chosen != null){
        if(i === q.a){ cls = 'ok'; tag = chosen === i ? '정답 · 내 답' : '정답'; }
        else if(i === chosen){ cls = 'ng'; tag = '내 답'; }
      }
      return '<li><button type="button" class="opt ' + cls + '" data-i="' + i + '"' + (chosen != null || showOnly ? ' disabled' : '') + '>' +
        '<span class="no">' + '①②③④⑤⑥⑦⑧'.charAt(i) + '</span><span>' + esc(t) + '</span>' + (tag ? '<span class="tag">' + tag + '</span>' : '') + '</button></li>';
    }).join('') + '</ol>';
  }
  function qHtml(q){
    return '<div class="qbox">' + esc(q.q) + (q.img ? '<img src="' + esc(q.img) + '" alt="문제 그림" loading="lazy">' : '') +
      '<span class="src">출처 · ' + esc(srcOf(q)) + '</span></div>';
  }

  function vToday(ctx){
    var html = ctx.top('문제풀이', null, '<a class="ib" href="#quiz-notes" aria-label="복기노트" style="font-size:13px;width:auto;padding:0 6px;text-decoration:none">복기노트</a>') +
      '<div class="pad view qz" id="qz"><p class="note">불러오는 중…</p></div>';
    return {html: html, after: function(){
      var root = document.getElementById('qz');
      getBank().then(function(){
        if(!bank.length){ root.innerHTML = '<div class="card empty"><h3>문제를 준비하고 있어요</h3><p class="note">문제가 아직 등록되지 않았어요.</p></div>'; return; }
        var s = load(), k = dayKey(), d = todaySet(s, k);
        function paint(){
          var n = d.ids.length, i = Math.min(d.i || 0, n), q = byId[d.ids[i]];
          var answered = d.ids.filter(function(id){ return d.ans[id] != null; }).length;
          var right = d.ids.filter(function(id){ return d.ans[id] === byId[id].a; }).length;
          var h = '<p class="ban">매일 오전 6시에 새 문제 ' + PER_DAY + '개가 올라와요</p><div id="qbell"></div>' +
            '<div class="hd"><div><h2>오늘의 문제</h2><div class="dt">' + k.replace(/-/g, '.') + '</div></div>' +
            '<div class="nav"><button type="button" id="qprev"' + (i <= 0 ? ' disabled' : '') + '>‹ 이전</button><b>' + Math.min(i + 1, n) + '/' + n + '</b><button type="button" id="qnext"' + (i >= n ? ' disabled' : '') + '>' + (i === n - 1 ? '결과 ›' : '다음 ›') + '</button></div></div>' +
            '<div class="dots">' + d.ids.map(function(id, j){ var a = d.ans[id]; return '<button type="button" data-j="' + j + '" aria-label="' + (j + 1) + '번" class="' + (a == null ? '' : a === byId[id].a ? 'ok' : 'ng') + (j === i ? ' cur' : '') + '"></button>'; }).join('') + '</div>';
          if(i >= n){
            h += '<div class="done"><span class="note" style="margin:0">오늘 ' + answered + '문제 풀었어요</span><b>' + right + ' / ' + n + '</b>' +
              (answered < n ? '<span class="note" style="margin:0">아직 안 푼 문제가 있어요. 위 동그라미를 눌러 이동하세요.</span>' : '<span class="note" style="margin:0">내일 오전 6시에 새 문제가 올라와요.</span>') +
              '<div class="row"><a class="btn pri" href="#quiz-notes">복기노트</a><button type="button" class="btn" id="qfirst">처음부터 보기</button></div></div>';
          } else {
            h += '<div class="lb">문제</div>' + qHtml(q) + '<div class="lb">보기</div>' + optHtml(q, d.ans[q.id])
            if(d.ans[q.id] != null && q.x) h += '<div class="ex"><b>해설</b>' + esc(q.x) + '</div>';
            if(d.ans[q.id] != null) h += '<button type="button" class="btn pri nextq" id="qnext2">' + (i === n - 1 ? '결과 보기 ›' : '다음 문제 ›') + '</button>';
          }
          h += '<p class="note" style="text-align:center;margin-top:16px">문제은행 ' + bank.length + '문제 · 아직 안 본 문제 ' + bank.filter(function(x){ return !s.hist[x.id]; }).length + '개</p>';
          root.innerHTML = h;
          bellUI(document.getElementById('qbell'));
          function goI(j){ d.i = Math.max(0, Math.min(n, j)); save(s); paint(); window.scrollTo(0, 0); }
          document.getElementById('qprev').onclick = function(){ goI(i - 1); };
          document.getElementById('qnext').onclick = function(){ goI(i + 1); };
          root.querySelectorAll('.dots button').forEach(function(b){ b.onclick = function(){ goI(+b.dataset.j); }; });
          var n2 = document.getElementById('qnext2'); if(n2) n2.onclick = function(){ goI(i + 1); };
          var f = document.getElementById('qfirst'); if(f) f.onclick = function(){ goI(0); };
          root.querySelectorAll('.opt').forEach(function(b){ b.onclick = function(){
            if(d.ans[q.id] != null) return;
            var c = +b.dataset.i; d.ans[q.id] = c; s.hist[q.id] = {ok: c === q.a, last: k}; s.log.push({id:q.id, k:k, a:c}); save(s); paint();
          }; });
          // 좌우로 밀어서 이전·다음
          var x0, y0;
          root.ontouchstart = function(e){ var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; };
          root.ontouchend = function(e){ if(x0 == null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
            if(Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) goI(i + (dx < 0 ? 1 : -1)); };
        }
        paint();
      });
    }};
  }

  function vNotes(ctx){
    var html = ctx.top('복기노트', 'quiz') + '<div class="pad view qz" id="qn"><p class="note">불러오는 중…</p></div>';
    return {html: html, after: function(){
      var root = document.getElementById('qn'), filt = 'all';
      getBank().then(function(){
        var s = load(), items = [], cnt = {};
        s.log.forEach(function(r){ var q = byId[r.id]; if(!q) return; var c = cnt[r.id] = cnt[r.id] || {n:0, ng:0}; c.n++; if(r.a !== q.a) c.ng++; });
        s.log.slice().reverse().forEach(function(r){ var q = byId[r.id]; if(q) items.push({k: r.k, q: q, a: r.a, ok: r.a === q.a}); });
        function paint(){
          var ng = items.filter(function(x){ return !x.ok; }).length;
          var list = items.filter(function(x){ return filt === 'all' || (filt === 'ng' ? !x.ok : x.ok); });
          var h = '<p class="note">지금까지 푼 문제를 모두 모아 두었어요. 문제를 누르면 정답·내 답·해설이 보여요.</p>' +
            '<div class="chips" style="margin-top:10px">' + [['all', '전체 ' + items.length], ['ng', '틀린 문제 ' + ng], ['ok', '맞힌 문제 ' + (items.length - ng)]].map(function(f){
              return '<button type="button" data-f="' + f[0] + '"' + (f[0] === filt ? ' aria-pressed="true"' : '') + '>' + f[1] + '</button>'; }).join('') + '</div>';
          if(!list.length) h += '<div class="card empty"><p class="note" style="margin:0">' + (items.length ? '해당하는 문제가 없어요.' : '아직 푼 문제가 없어요. 오늘의 문제부터 풀어 보세요.') + '</p></div>';
          var last = '';
          list.forEach(function(x){
            if(x.k !== last){ h += '<div class="day">' + fmtDay(x.k) + '</div>'; last = x.k; }
            var c = cnt[x.q.id];
            h += '<details><summary><span class="m"><span class="pill ' + (x.ok ? 'ok">✓ 맞힘' : 'ng">✕ 틀림') + '</span>' + esc(srcOf(x.q)) + (c && c.n > 1 ? '<span class="tally">' + c.n + '번 중 ' + c.ng + '번 틀림</span>' : '') + '</span>' + esc(x.q.q) + '</summary>' +
              (x.q.img ? '<img src="' + esc(x.q.img) + '" alt="문제 그림" loading="lazy" style="max-width:100%;border-radius:8px;margin-bottom:8px">' : '') + optHtml(x.q, x.a, true) + (x.q.x ? '<div class="ex"><b>해설</b>' + esc(x.q.x) + '</div>' : '') + '</details>';
          });
          root.innerHTML = h;
          root.querySelectorAll('.chips button').forEach(function(b){ b.onclick = function(){ filt = b.dataset.f; paint(); }; });
        }
        paint();
      });
    }};
  }

  window.QUIZVIEW = function(ctx){ return ctx.hash === 'quiz-notes' ? vNotes(ctx) : vToday(ctx); };
})();
