/* LUNQERA · Vanilla JS. Als klassisches Script vor app.js einbinden. */
(function () {
  'use strict';
  const root = new URL('.', document.currentScript.src);
  const keys = ['horizon','city','castle','fox','game','grat-breit','neonherz','falk',
    'tal','wald','schloss','robo','savanne','akari','mondsee','luna','split'];
  const byCategory = {live:'game',movies:'city',series:'castle',kids:'fox',luna:'luna',split:'split'};
  const windows = ['game','city','castle','fox'];
  const url = (path) => new URL(path,root).href;
  function path(key,poster=false) {
    if (!keys.includes(key)) throw new RangeError('Unbekannter Clip');
    return url(poster ? 'cover/'+key+'.webp' : key+'.mp4');
  }
  let current = null;
  function stop() { if(current)current(); }
  function clearMedia(element) {
    element._request?.abort();
    if (element._objectURL) URL.revokeObjectURL(element._objectURL);
    element.muted = true;
    element.pause();
    element.removeAttribute('src');
    element.load();
  }
  function guard(el,cleanup) {
    const aborter = new AbortController();
    const opts = {signal:aborter.signal};
    const exit = () => {
      if (aborter.signal.aborted) return;
      aborter.abort();
      observer?.disconnect();
      if (current === exit) current = null;
      cleanup();
    };
    let seen=false;
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting && entry.intersectionRatio>0) seen=true;
      else if (seen && !document.fullscreenElement && !el.webkitDisplayingFullscreen) exit();
    },{threshold:[0,0.01]}) : null;
    observer?.observe(el);
    el.closest('dialog')?.addEventListener('close',()=>{if(!el.closest('dialog[open]'))exit()},opts);
    document.addEventListener('visibilitychange',()=>{if(document.hidden) exit()},opts);
    window.addEventListener('pagehide',exit,opts);
    current=exit;
    return {exit,opts};
  }
  // report erhält loading / ready / blocked / error / ended / closed.
  function play(el,key,report=()=>{}) {
    const src=path(key);
    stop();
    let closed=false;
    const {exit,opts}=guard(el,()=>{
      closed=true;
      clearMedia(el);
      report('closed',key);
    });
    el.controls=true;
    el.playsInline=true;
    el.muted=false;
    el.loop=false;
    el.poster=path(key,true);
    el.addEventListener('playing',()=>report('ready',key),opts);
    el.addEventListener('ended',()=>report('ended',key),opts);
    el.addEventListener('error',()=>report('error',key),opts);
    report('loading',key);
    el.src=src;
    el.play().catch(e=>{
      if (!closed && e.name!=='AbortError') report(e.name==='NotAllowedError'?'blocked':'error',key);
    });
    return exit;
  }
  // Stummes Mosaik + jeweils genau eine Tonspur. Nur nach Nutzeraktion aufrufen.
  // Am Ende einer Runde läuft von selbst das nächste Fenster mit Ton, bis jedes einmal dran war.
  function mosaic(video,report) {
    let session=null;
    function choose(key,auto) {
      if (!windows.includes(key)) throw new RangeError('Unbekanntes Fenster');
      if (session?.key===key) { session.exit();return; }
      if (!session) {
        stop();
        const s=session={key:'',audio:null,started:false,turn:0,left:0};
        const g=guard(video,()=>{
          session=null;
          if(s.audio)clearMedia(s.audio);
          clearMedia(video);
          report('closed','');
        });
        s.exit=g.exit;
        s.fail=reason=>{
          if(session!==s)return;
          const key=s.key;
          s.exit();
          report(reason,key);
        };
        video.muted=true;
        video.playsInline=true;
        video.loop=false;
        video.controls=false;
        video.addEventListener('ended',()=>{
          if(session!==s)return;
          if(s.left<1){g.exit();return}
          s.left--;s.started=false;
          choose(windows[(windows.indexOf(s.key)+1)%windows.length],true);
        },g.opts);
        video.addEventListener('error',()=>s.fail('error'),g.opts);
        video.addEventListener('waiting',()=>{
          s.reset?.();
          s.started=false;
          if (s.audio) s.audio.muted=true;
          report('loading',s.key);
        },g.opts);
        video.addEventListener('playing',()=>{s.started=true;s.sync?.()},g.opts);
        video.addEventListener('timeupdate',()=>s.sync?.(),g.opts);
        video.addEventListener('pause',()=>{if(!video.ended)g.exit()},g.opts);
        video.src=url('mosaik.mp4');
      }
      const s=session;
      // Beim Weiterlaufen dieselbe Tonquelle behalten: Safari erlaubt Ton nur auf einer schon angetippten
      if(s.audio)clearMedia(s.audio);
      const a=auto&&s.audio?s.audio:s.audio=new Audio();
      a._request=null;a._objectURL=null;
      if(!auto)s.left=windows.length-1;
      s.key=key;
      const turn=++s.turn;
      const ok=()=>session===s && s.audio===a && s.turn===turn;
      // Verweigert der Browser den Ton beim Weiterlaufen, endet die Runde still statt mit einer Fehlermeldung
      const fail=reason=>{if(auto&&reason==='blocked')s.exit();else s.fail(reason)};
      report('loading',key);
      let ready=false;
      s.reset=()=>{ready=false};
      a.muted=true;
      s.sync=()=>{
        if (!ok() || !s.started || a.readyState < 2 || video.readyState < 2 || a.seeking || a.paused) return;
        if (Math.abs(a.currentTime-video.currentTime)>.14) {
          a.muted=true;
          // Statische Server ohne Range-Support melden oft [0,0].
          // Lade allein die gewählte kleine Spur als lokal spulbares Objekt.
          if (!a.seekable.length || a.seekable.end(a.seekable.length-1)<video.currentTime-.05) {
            if(a._request)return;
            a._request=new AbortController();
            fetch(url('ton/'+key+'.m4a'),{signal:a._request.signal})
              .then(response=>{if(!response.ok)throw new Error();return response.blob()})
              .then(blob=>{
                if(!ok())return;
                a._objectURL=URL.createObjectURL(blob);
                a.src=a._objectURL;
                return a.play();
              }).catch(e=>{if(ok())fail(e.name==='NotAllowedError'?'blocked':'error')});
            return;
          }
          a.currentTime=video.currentTime;
          return;
        }
        a.muted=false;
        if(!ready){ready=true;report('ready',key)}
      };
      a.onplaying=a.onseeked=s.sync;
      a.onwaiting=()=>{if(ok()){ready=false;report('loading',key)}};
      a.onerror=()=>{if(ok())s.fail('error')};
      a.onended=null;
      a.src=url('ton/'+key+'.m4a');
      // Beide play()-Aufrufe liegen im selben Benutzerereignis.
      const audible=a.play();
      const visual=video.play();
      Promise.all([visual,audible]).then(s.sync).catch(e=>{
        if(ok())fail(e.name==='NotAllowedError'?'blocked':'error');
      });
    }
    return {choose,stop:()=>session?.exit()};
  }
  window.LQScenes={keys:Object.freeze(keys),byCategory:Object.freeze(byCategory),path,play,stop,mosaic};
})();
