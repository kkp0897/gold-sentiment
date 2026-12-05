'use strict';
(() => {
  const frame = document.getElementById('xoomar-frame');
  const status = document.getElementById('xoomar-status');
  let active = false;
  function resize() {
    try {frame.style.height = Math.max(200,frame.contentDocument.documentElement.scrollHeight+4)+'px';} catch {}
  }
  frame.addEventListener('load', () => {
    try {
      if (!frame.contentDocument.body.dataset.sourceTime) throw Error('No excerpt');
      frame.hidden = false;
      resize();
      frame.contentDocument.addEventListener('toggle',resize,true);
    } catch {frame.hidden=true;status.textContent='No validated XOOMAR excerpt is available.';}
  });
  window.addEventListener('resize',resize);
  setInterval(resize,60000);
  async function load() {
    if(active)return;
    active=true;
    try {
      const response=await fetch('./data/xoomar-status.json?v='+Date.now(),{cache:'no-store'});
      if(!response.ok)throw Error('Status unavailable');
      const result=await response.json();
      if(typeof result.ok!=='boolean'||!Number.isFinite(Date.parse(result.attempted_at_utc)))throw Error('Invalid status');
      status.textContent=result.ok?'Saved attributed excerpt. Source and collection times are shown below.':'Latest XOOMAR collection failed. '+(typeof result.error==='string'?result.error:'')+' A prior excerpt, if available, is shown with its original timestamps.';
      status.classList.toggle('notice',!result.ok);
      frame.src='./data/xoomar.html?v='+encodeURIComponent(result.completed_at_utc || Date.now());
    } catch {
      status.textContent='The latest XOOMAR collection status could not be verified. Any previously loaded excerpt retains its original timestamps.';
      status.classList.add('notice');
    } finally {active=false;}
  }
  document.getElementById('refresh').addEventListener('click',load);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
  load();
})();
