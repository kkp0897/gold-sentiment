'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const HOUR = 60 * 60 * 1000;
  const UK = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London',dateStyle:'medium',timeStyle:'medium'});
  const ET = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const DAY = new Intl.DateTimeFormat('en-GB', {timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
  const MONEY = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
  const PERCENT = new Intl.NumberFormat('en-GB', {style:'percent',maximumFractionDigits:1});
  let observation = null;
  let collection = null;
  let refreshError = null;
  let statusError = null;
  let refreshedAt = 0;
  let loading = false;

  function number(value, minimum = 0, maximum = Infinity) {
    return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;
  }
  function stamp(value) {
    return typeof value === 'string' && /^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
  }
  function day(value) {
    return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value+'T12:00:00Z')) && new Date(value+'T12:00:00Z').toISOString().slice(0,10) === value;
  }
  function validate(d) {
    if (!d || d.schema_version !== 2 || d.source !== 'Polymarket' || String(d.series_id) !== '11307' || d.series_slug !== 'gold-daily-up-or-down' || d.test_snapshot === true || d.fixture === true || d.is_fixture === true || !number(d.up,0,1) || !number(d.down,0,1) || Math.abs(d.up+d.down-1) > .02 || !day(d.market_date) || !stamp(d.retrieved_at_utc) || !stamp(d.ends_at_utc) || !/^xauusd-up-or-down-on-[a-z]+-\d{1,2}-\d{4}$/.test(d.market_slug || '') || typeof d.observation_id !== 'string' || !d.observation_id) {
      throw new Error('Saved observation failed validation.');
    }
    if (d.market_url !== 'https://polymarket.com/event/'+d.market_slug) throw new Error('Saved market link failed validation.');
    if (d.source_updated_at_utc != null && !stamp(d.source_updated_at_utc)) throw new Error('Saved source timestamp is invalid.');
    if (d.scheduled_for_utc != null && !stamp(d.scheduled_for_utc)) throw new Error('Saved collection target is invalid.');
    for (const field of ['volume_usd','liquidity_usd','delay_seconds']) if (d[field] != null && !number(d[field])) throw new Error('Saved market metrics are invalid.');
    if (d.flags != null && (!Array.isArray(d.flags) || d.flags.some(flag => typeof flag !== 'string'))) throw new Error('Saved quality flags are invalid.');
    for (const label of ['Up','Down']) {
      const book = d.orderbooks?.[label];
      if (book == null) continue;
      for (const field of ['best_bid','best_ask','spread','last_trade_price']) if (book[field] != null && !number(book[field],0,1)) throw new Error('Saved order book prices are invalid.');
      if (book.timestamp_utc != null && !stamp(book.timestamp_utc)) throw new Error('Saved order book time is invalid.');
      if (number(book.best_bid,0,1) && number(book.best_ask,0,1) && book.best_bid > book.best_ask) throw new Error('Saved order book is crossed.');
    }
    return d;
  }
  const uk = value => stamp(value) ? UK.format(new Date(value)) : 'Not available';
  const marketDay = value => DAY.format(new Date(value+'T12:00:00Z'));
  const money = value => number(value) ? MONEY.format(value) : 'Not available';
  const price = value => number(value,0,1) ? '$'+value.toFixed(3) : 'Unavailable';
  const duration = seconds => {
    if (!number(seconds)) return 'Not applicable';
    if (seconds < 60) return Math.round(seconds)+' seconds';
    return (seconds/60).toLocaleString('en-GB',{maximumFractionDigits:1})+' minutes';
  };
  function render() {
    const d = observation;
    if (!d) {
      $('status').textContent = loading ? 'Loading' : 'Unavailable';
      $('status').dataset.tone = loading ? '' : 'error';
      $('market').textContent = loading ? 'Retrieving saved observation…' : 'No valid saved observation available';
      const error = refreshError || (collection?.ok === false ? collection.error : null) || 'The first successful API collection will appear here.';
      showWarnings([error], 'Observation unavailable');
      return;
    }
    $('market').textContent = 'Gold Up/Down for '+marketDay(d.market_date);
    $('expiry').textContent = 'Ends '+uk(d.ends_at_utc)+' UK · '+ET.format(new Date(d.ends_at_utc));
    for (const label of ['Up','Down']) {
      const id = label.toLowerCase();
      $(id).textContent = PERCENT.format(d[id]);
      $(id+'bar').style.width = (d[id]*100)+'%';
      const book = d.orderbooks?.[label];
      $(id+'-book-prices').textContent = book ? price(book.best_bid)+' / '+price(book.best_ask) : 'Not available';
      $(id+'-spread').textContent = number(book?.spread,0,1) ? (book.spread*100).toLocaleString('en-GB',{maximumFractionDigits:2})+' pp' : 'Not available';
      $(id+'-book-time').textContent = uk(book?.timestamp_utc);
    }
    $('timestamp').textContent = uk(d.retrieved_at_utc);
    $('source-timestamp').textContent = uk(d.source_updated_at_utc);
    $('scheduled').textContent = d.scheduled_for_utc ? uk(d.scheduled_for_utc)+(d.schedule_basis === 'inferred_from_run_created_at' ? ' (inferred)' : '') : 'Manual collection';
    $('delay').textContent = duration(d.delay_seconds);
    $('volume').textContent = money(d.volume_usd);
    $('liquidity').textContent = money(d.liquidity_usd);
    $('market-link').href = d.market_url;

    const warnings = [...(d.flags || [])];
    const now = Date.now();
    let state = 'Saved observation';
    let tone = '';
    function warn(message, label, severity = 'warning') {warnings.push(message);if(label){state=label;tone=severity;}}
    if (!stamp(d.source_updated_at_utc)) warn('Source update time is unavailable.');
    else if (now-Date.parse(d.source_updated_at_utc) > 30*HOUR) warn('Market metadata has not been updated for more than 30 hours.','Source stale');
    for (const label of ['Up','Down']) {
      const book = d.orderbooks?.[label];
      if (!book || !stamp(book.timestamp_utc)) warn(label+' order book time is unavailable.');
      else if (now-Date.parse(book.timestamp_utc) > HOUR) warn(label+' order book is more than one hour old.');
      if (!number(book?.best_bid,0,1) || !number(book?.best_ask,0,1)) warn(label+' order book has a missing bid or ask.');
      if (number(book?.spread,0,1) && book.spread > .10) warn(label+' has a wide spread (more than 10 percentage points).');
    }
    if (!number(d.volume_usd)) warn('Trading volume is unavailable.');
    else if (d.volume_usd < 1000 && !warnings.some(flag => /volume.*low|low.*volume/i.test(flag))) warn('Low recorded trading volume (below $1,000): prices may reflect very few trades.');
    if (!number(d.liquidity_usd)) warn('Liquidity is unavailable.');
    else if (d.liquidity_usd < 1000 && !warnings.some(flag => /liquidity.*low|low.*liquidity/i.test(flag))) warn('Low recorded liquidity (below $1,000): prices may be sensitive to small orders.');
    if (d.ready === false && !warnings.some(flag => flag.includes('ready=false'))) warn('The market reported ready=false.');
    if (d.accepting_orders === false) warn('The market was not accepting orders at collection.');
    if (now-Date.parse(d.retrieved_at_utc) > 30*HOUR) warn('The saved observation is more than 30 hours old.','Stale');
    if (now >= Date.parse(d.ends_at_utc)) warn('This market has ended. These are its saved prices; a later market has not yet been collected.','Market ended');
    const allTimes = [d.retrieved_at_utc,d.source_updated_at_utc,...['Up','Down'].map(label => d.orderbooks?.[label]?.timestamp_utc)];
    if (allTimes.some(value => stamp(value) && Date.parse(value) > now+5*60*1000)) warn('A saved timestamp is in the future. Check your device clock and collection record.','Check timestamps','error');
    if (collection?.ok === false && Date.parse(collection.attempted_at_utc) >= Date.parse(d.retrieved_at_utc)) warn('The latest collection failed at '+uk(collection.attempted_at_utc)+'. '+(collection.error || 'No new reading was saved.')+' The prior successful observation is shown.','Collection failed','error');
    if (statusError) warn(statusError);
    if (collection?.deduplicated === true) warn('The latest workflow was a rerun of an existing collection. It retained that observation without adding a new reading.');
    if (refreshError) warn(refreshError+' The previously loaded observation is shown.','Refresh failed','error');
    if (warnings.length && !tone) {state='Check quality';tone='warning';}
    $('status').textContent = state;
    $('status').dataset.tone = tone;
    showWarnings(warnings);
  }
  function showWarnings(messages, title = 'Check this observation') {
    const unique = [...new Set(messages.filter(message => typeof message === 'string' && message))];
    $('quality-title').textContent = title;
    $('quality').replaceChildren(...unique.map(message => {const li=document.createElement('li');li.textContent=message;return li;}));
    $('quality-box').hidden = !unique.length;
  }
  function renderHistory(text) {
    const rows = [];
    const ids = new Set();
    let invalid = 0;
    for (const line of text.split(/\r?\n/).filter(line => line.trim())) {
      try {const row=validate(JSON.parse(line));if(!ids.has(row.observation_id)){ids.add(row.observation_id);rows.push(row);}}
      catch {invalid++;}
    }
    rows.sort((a,b) => Date.parse(b.retrieved_at_utc)-Date.parse(a.retrieved_at_utc));
    $('history-body').replaceChildren(...rows.slice(0,20).map(row => {
      const tr=document.createElement('tr');
      for(const value of [uk(row.retrieved_at_utc),marketDay(row.market_date),PERCENT.format(row.up),PERCENT.format(row.down)]) {const td=document.createElement('td');td.textContent=value;tr.append(td);}
      return tr;
    }));
    $('history-table').hidden = !rows.length;
    $('history-status').textContent = (rows.length ? 'Showing '+Math.min(rows.length,20)+' of '+rows.length+' saved observations.' : 'No validated observations in the saved history yet.')+(invalid ? ' '+invalid+' invalid history record(s) could not be displayed.' : '');
  }
  async function get(path, asText = false) {
    const response = await fetch(path+'?v='+Date.now(), {cache:'no-store'});
    if (!response.ok) throw new Error('HTTP '+response.status);
    return asText ? response.text() : response.json();
  }
  async function load() {
    if (loading) return;
    loading=true;
    $('refresh').disabled=true;
    $('refresh-status').textContent='Checking saved files…';
    render();
    const [latestResult,statusResult,historyResult]=await Promise.allSettled([get('./data/latest.json'),get('./data/status.json'),get('./data/history.jsonl',true)]);
    if(latestResult.status==='fulfilled') {
      try {observation=validate(latestResult.value);refreshError=null;}
      catch(error) {refreshError=error.message;}
    } else refreshError='The saved observation could not be loaded.';
    if(statusResult.status==='fulfilled' && typeof statusResult.value?.ok==='boolean' && stamp(statusResult.value.attempted_at_utc) && (statusResult.value.error==null || typeof statusResult.value.error==='string')) {collection=statusResult.value;statusError=null;}
    else statusError='The last collection status could not be verified.';
    if(historyResult.status==='fulfilled') renderHistory(historyResult.value);
    else {$('history-status').textContent='Saved history could not be refreshed.';}
    loading=false;
    refreshedAt=Date.now();
    $('refresh').disabled=false;
    $('refresh-status').textContent='Saved files checked at '+UK.format(new Date(refreshedAt))+'.';
    render();
  }
  $('refresh').addEventListener('click',load);
  setInterval(render,60*1000);
  document.addEventListener('visibilitychange',() => {if(!document.hidden){render();if(Date.now()-refreshedAt>60*1000)load();}});
  load();
})();
