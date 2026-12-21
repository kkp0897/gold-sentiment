'use strict';
(() => {
  const M=window.SentimentModel;
  const UK=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',dateStyle:'medium',timeStyle:'medium'});
  const compactUK=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const pct=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
  const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
  const $=id=>document.getElementById(id);
  const uk=t=>M.stamp(t)?UK.format(new Date(t)):'Not supplied';
  const value=v=>M.finite(v,0)?money.format(v):'Unavailable';
  const sources=new Map(M.CATALOG.map(d=>[d.id,M.create(d.id)]));
  const cards=new Map(),refreshErrors=new Map();
  let rows=[],historyInvalid=0,historyError=null,loading=false,lastChecked=0;
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;};
  function detail(dl,label,text) {const item=el('div');item.append(el('dt',null,label),el('dd',null,text));dl.append(item);}
  function createCard(source) {
    const card=el('section','card source-card');card.id=source.id+'-card';card.dataset.sourceId=source.id;
    card.setAttribute('aria-labelledby',source.id+'-title');
    const heading=el('div','summary-heading'),title=el('h2',null,source.name),status=el('span','row-health','Checking');
    const compactBull=el('span','summary-percentage bullish','—'),compactBear=el('span','summary-percentage bearish','—');
    title.id=source.id+'-title';status.setAttribute('role','status');heading.append(title,compactBull,compactBear);
    const bar=el('div','sentiment-bar'),segments={};
    for(const key of ['bullish','bearish','neutral']){const segment=el('span','sentiment-segment '+key);segments[key]=segment;bar.append(segment);}
    const type=el('p','type-label',source.type_label),horizon=el('p','secondary horizon');
    const updated=el('span','compact-updated'),rowMeta=el('p','row-meta');rowMeta.append(updated,document.createTextNode(' · '),status);
    const metrics=el('div','metrics');metrics.setAttribute('aria-label',source.name+' percentage availability');
    const fields={};
    for(const key of ['bullish','bearish','neutral']){
      const box=el('div','metric '+key),label=el('div','metric-label',key[0].toUpperCase()+key.slice(1));
      const number=el('div','metric-number','—'),change=el('div','metric-change','Change unavailable');
      const track=el('div','track'),fill=el('div','fill');track.append(fill);
      const note=el('p','metric-note');box.append(label,number,change,track,note);metrics.append(box);
      fields[key]={box,label,number,change,track,fill,note};
    }
    const explanation=el('p','secondary',source.percentage_note),comparison=el('p','secondary comparison');
    const score=el('div','native-score');score.hidden=true;
    const availability=el('p','availability'),meta=el('dl','details'),timeNote=el('p','secondary',source.time_note);
    const warnings=el('div','notice');warnings.hidden=true;warnings.setAttribute('role','status');
    const native=el('div','original-view');
    const link=el('a','source-link',source.id==='xoomar'?'Data: XOOMAR':source.name+' original source');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
    const expanded=el('details','source-details'),summary=el('summary',null,'Details');
    expanded.append(summary,horizon,metrics,explanation,comparison,score,availability,meta,timeNote,warnings,native,link);
    card.append(heading,bar,type,rowMeta,expanded);
    if(source.mode==='widget'){compactBull.hidden=true;compactBear.hidden=true;bar.hidden=true;heading.classList.add('native-heading');}
    if(source.mode==='excerpt'){compactBear.hidden=true;bar.hidden=true;heading.classList.add('score-heading');}
    if(source.mode!=='archived'){metrics.hidden=true;explanation.hidden=true;comparison.hidden=true;}
    if(source.overlap_note)expanded.insertBefore(el('p','notice overlap-note',source.overlap_note),link);
    $('sources').append(card);
    const refs={card,status,horizon,fields,comparison,score,availability,meta,warnings,native,link,compactBull,compactBear,bar,segments,updated,type};cards.set(source.id,refs);
    if(['tradingview','tradersentiments'].includes(source.id)){
      heading.classList.add('native-heading');
      const display=el('div','provider-display');
      const credit=el('a','source-link','Open '+source.name+' · XAUUSD');
      credit.href=source.url;credit.target='_blank';credit.rel='noopener noreferrer';
      card.insertBefore(display,expanded);
      card.insertBefore(credit,expanded);
      summary.textContent='Archived snapshot and details';
      expanded.insertBefore(rowMeta,horizon);
      expanded.insertBefore(bar,horizon);
      expanded.insertBefore(el('p','secondary','The provider controls the displayed reading. Its timestamp cannot be verified here. Saved figures below are historical.'),rowMeta);
      refs.reload=()=>{
        display.replaceChildren();
        if(source.id==='tradingview')addTradingView(display);
        else addTraderSentiments(display);
      };
    }
    if(source.id==='xoomar')addExcerpt(native,refs);
    return refs;
  }
  function disclosure(parent,label,open=false) {const d=el('details','provider-details');d.open=open;d.append(el('summary',null,label));parent.append(d);return d;}
  function addTradingView(parent) {
    const d=parent;
    const container=el('div','tradingview-widget-container');container.style.height='425px';container.style.width='100%';
    const inner=el('div','tradingview-widget-container__widget');container.append(inner);
    const script=document.createElement('script');script.async=true;script.src='https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js';
    script.textContent=JSON.stringify({interval:'1D',width:'100%',height:425,isTransparent:false,symbol:'OANDA:XAUUSD',showIntervalTabs:true,displayMode:'single',locale:'en',colorTheme:'dark'});
    container.append(script);d.append(container);
  }
  function addTraderSentiments(parent) {
    const d=parent,frame=el('iframe','provider-frame');
    frame.src='https://tradersentiments.com/widget/sentiment/forex?theme=dark&layout=table&pairs=XAUUSD&search=false';
    frame.title='Trader Sentiments XAUUSD positioning widget';frame.height='240';frame.width='100%';frame.loading='eager';
    d.append(frame);
    const credit=el('p','secondary','Live Market Sentiment provided by '),link=el('a',null,'TraderSentiments');
    link.href='https://tradersentiments.com/sentiment/forex';link.target='_blank';link.rel='noopener noreferrer';credit.append(link);d.append(credit);
  }
  function addExcerpt(parent,refs) {
    const d=disclosure(parent,'Original attributed excerpt and source credit'),frame=el('iframe','excerpt-frame');
    frame.title='Original attributed XOOMAR gold composite excerpt';frame.hidden=true;refs.excerptFrame=frame;
    const resize=()=>{try{if(!frame.hidden)frame.style.height=Math.max(200,frame.contentDocument.documentElement.scrollHeight+4)+'px';}catch{}};
    frame.addEventListener('load',()=>{try{if(!frame.contentDocument.body.dataset.sourceTime)throw Error();frame.hidden=false;resize();frame.contentDocument.addEventListener('toggle',resize,true);}catch{frame.hidden=true;}});
    d.addEventListener('toggle',resize);window.addEventListener('resize',resize);d.append(frame);
    d.append(el('p','secondary','This preserved provider excerpt uses its original UTC timestamps. The common source summary above converts those times to UK time.'));
  }
  function renderCard(s) {
    const r=cards.get(s.id),health=M.health(s),errors=refreshErrors.get(s.id),flags=[...health.flags];
    if(errors)flags.push(errors+' The previously validated reading, if any, retains its original timestamps.');
    const labels={saved:'Saved reading',widget_only:'Provider view only',unavailable:'Unavailable',collection_failed:'Collection failed',stale:'Stale',ended:'Contract ended',invalid_time:'Check timestamps'};
    r.status.textContent=errors?'Refresh unverified':health.state==='saved'&&flags.length?'Check quality':labels[health.state];
    r.status.dataset.tone=['unavailable','collection_failed','invalid_time'].includes(health.state)||errors?'error':['stale','ended'].includes(health.state)||flags.length?'warning':'';
    r.horizon.textContent=s.market?'Daily contract for '+s.market.date+' · closes '+uk(s.market.ends_at_utc)+' UK':s.horizon;
    for(const [key,node] of [['bullish',r.compactBull],['bearish',r.compactBear]]){const reading=s.percentages[key].value;node.textContent=M.finite(reading,0,100)?pct.format(reading)+'%':'—';node.dataset.available=String(M.finite(reading,0,100));node.setAttribute('aria-label',key+' '+(M.finite(reading,0,100)?pct.format(reading)+' percent':'percentage unavailable'));}
    if(s.mode==='excerpt'){r.compactBull.textContent=M.finite(s.score.value)?(s.score.value>0?'+':'')+s.score.value.toFixed(3):'—';r.compactBull.dataset.available=String(M.finite(s.score.value));r.compactBull.classList.remove('bullish');r.compactBull.setAttribute('aria-label','Composite score '+r.compactBull.textContent+' on a scale from minus one to plus one');}
    const layout=M.barLayout(s.percentages);r.bar.dataset.available=String(layout.available);r.bar.title=layout.reason||'Source-reported percentage split, without rescaling.';
    r.bar.setAttribute('aria-label',layout.available?layout.segments.map(segment=>segment.key+' '+pct.format(segment.value)+' percent').join(', '):layout.reason);
    for(const [key,node] of Object.entries(r.segments)){const segment=layout.segments.find(segment=>segment.key===key);node.hidden=!layout.available||!segment;node.style.width=segment?segment.value+'%':'0%';}
    r.updated.textContent=M.stamp(s.source_updated_at_utc)?'Updated '+compactUK.format(new Date(s.source_updated_at_utc))+' UK':'Update time unavailable';
    r.type.textContent=s.type_label+(s.mode==='excerpt'?' · Scale −1 to +1':'');
    for(const [key,m] of Object.entries(s.percentages)) {
      const f=r.fields[key],known=M.finite(m.value,0,100);
      f.label.textContent=key[0].toUpperCase()+key.slice(1)+(m.source_label?' · '+m.source_label:'');
      f.number.textContent=known?pct.format(m.value)+'%':'—';f.box.dataset.available=String(known);
      f.change.textContent=M.finite(m.change_pp)?(m.change_pp>0?'+':'')+pct.format(m.change_pp)+' pp':'Change unavailable';
      f.change.title=m.change_reason||'Percentage-point change from the previous comparable saved observation.';
      f.track.dataset.available=String(known);f.fill.style.width=known?m.value+'%':'0%';
      f.track.setAttribute('aria-label',known?key+' '+pct.format(m.value)+' percent':'No '+key+' percentage available');
      f.note.textContent=known?'Source-reported':s.mode==='widget'?(s.id==='tradersentiments'&&key==='neutral'?'Not supplied':'Provider view only'):s.mode==='excerpt'?'Not a percentage':'Not supplied';
      f.note.title=m.reason||'';
    }
    r.comparison.textContent=s.comparison.observed_at_utc?'Changes vs '+uk(s.comparison.observed_at_utc)+' UK · same daily contract.':s.mode==='archived'?'No earlier comparable saved observation for this daily contract.':s.history_note+' Percentage-point change is unavailable.';
    r.score.hidden=!M.finite(s.score.value);
    if(!r.score.hidden){r.score.replaceChildren(el('span','secondary','Original composite score · scale −1 to +1'),el('strong',null,(s.score.value>0?'+':'')+s.score.value.toFixed(3)));}
    r.availability.textContent=s.availability.detail;r.meta.replaceChildren();
    detail(r.meta,'Sentiment type',s.type_label);
    detail(r.meta,'Time horizon',s.horizon);
    detail(r.meta,'Last source update (UK)',uk(s.source_updated_at_utc));
    detail(r.meta,'Collected (UK)',s.mode==='widget'?'Not collected · provider widget':uk(s.collected_at_utc));
    detail(r.meta,'Data availability',s.mode==='widget'?'Widget only · percentages not accessible as a numeric feed':s.availability.state==='unavailable'?'No validated saved data':s.mode==='excerpt'?'Attributed score excerpt · no percentages':'Saved percentages and original records');
    detail(r.meta,'History availability',s.history_note);
    if(s.last_attempt_at_utc)detail(r.meta,'Last collection attempt (UK)',uk(s.last_attempt_at_utc));
    r.warnings.hidden=!flags.length;r.warnings.replaceChildren();
    if(flags.length){r.warnings.append(el('strong',null,'Data quality'));const list=el('ul');for(const text of new Set(flags))list.append(el('li',null,text));r.warnings.append(list);}
    r.link.href=s.url;
    if(s.mode==='verified_snapshot'&&!s.native_survey){
      const expired=['stale','invalid_time'].includes(health.state);
      r.status.textContent=errors?'Refresh unverified':expired?labels[health.state]+' snapshot':s.id==='myfxbook'?(s.original.record?.provenance==='verified_public_page'?'Public snapshot · '+s.original.record.provider_delay_minutes+'m delay':'Lab test snapshot'):'Audit snapshot';r.status.dataset.tone='warning';
      r.updated.textContent=(s.id==='myfxbook'&&s.original.record?.provenance==='authenticated_api_test'?'Collected ':'Observed ')+compactUK.format(new Date(s.collected_at_utc))+' UK';
      r.horizon.textContent=s.horizon;r.availability.textContent=s.availability.detail;
      r.card.querySelector('.summary-heading').classList.remove('native-heading');
      r.compactBull.hidden=false;r.compactBear.hidden=false;r.bar.hidden=false;
      if(s.native_reading){
        r.compactBull.textContent=s.native_reading.rating;r.compactBull.classList.remove('bullish');r.compactBull.setAttribute('aria-label','Daily technical rating '+s.native_reading.rating);r.compactBear.hidden=true;
        r.card.querySelector('.summary-heading').classList.add('score-heading');r.bar.hidden=true;
        const c=s.native_reading.counts;r.type.textContent='Technical indicators · 1 day';
        let counts=r.card.querySelector('.native-counts');if(!counts){counts=el('div','native-counts');r.native.append(counts);}counts.replaceChildren(el('span','bullish',c.buy+' Buy'),el('span','neutral',c.neutral+' Neutral'),el('span','bearish',c.sell+' Sell'));
        let countBar=r.card.querySelector('.native-count-bar');if(!countBar){countBar=el('div','native-count-bar');countBar.setAttribute('role','img');r.native.append(countBar);}
        const total=c.buy+c.neutral+c.sell;countBar.hidden=total===0;countBar.replaceChildren();
        for(const [key,tone] of [['buy','bullish'],['neutral','neutral'],['sell','bearish']]){const segment=el('span',tone);segment.style.width=total?100*c[key]/total+'%':'0%';countBar.append(segment);}
        countBar.setAttribute('aria-label',c.buy+' Buy, '+c.neutral+' Neutral, '+c.sell+' Sell technical indicators. Bar widths represent counts, not trader percentages.');
        r.compactBull.dataset.nativeTone=/buy/i.test(s.native_reading.rating)?'bullish':/sell/i.test(s.native_reading.rating)?'bearish':'neutral';
        r.type.textContent='Technical indicators · 1 day · counts, not percentages';
      }else{
        r.type.textContent='Trader positioning · '+s.percentages.bullish.source_label+' / '+s.percentages.bearish.source_label;
      }
      detail(r.meta,s.id==='myfxbook'&&s.original.record?.provenance==='authenticated_api_test'?'API test collected (UK)':'Snapshot observed (UK)',uk(s.collected_at_utc));detail(r.meta,'Automatic refresh','Not connected; this is a fixed audit observation');
      r.meta.querySelectorAll('div').forEach(item=>{if(item.querySelector('dt')?.textContent==='Data availability')item.querySelector('dd').textContent=s.id==='myfxbook'?(s.original.record?.provenance==='verified_public_page'?'Verified public-page snapshot; not an automated feed':'Verified API-test snapshot; not an automated feed'):'Verified manual snapshot; not an automated feed';});
    }
    if(s.id==='myfxbook'&&s.original.record?.provenance==='verified_public_page')detail(r.meta,'Provider-stated public delay',s.original.record.provider_delay_minutes+' minutes');
    if(s.id==='tradersentiments'&&M.stamp(s.original.record?.provider_reported_at_utc))detail(r.meta,'Provider-reported update (UK)',uk(s.original.record.provider_reported_at_utc)+' · provider metadata');
    if(s.native_survey){
      const n=s.native_survey,expired=health.state==='stale';
      r.status.textContent=errors?'Refresh unverified':health.state==='invalid_time'?'Check timestamps':expired?'Older weekly survey':'Verified weekly snapshot';
      r.status.dataset.tone=expired||errors?'warning':'';
      r.updated.textContent='Published '+compactUK.format(new Date(n.published_at_utc))+' UK';
      r.type.textContent='Kitco '+(s.id==='kitco_wall_street'?'analyst survey · Wall Street':'retail poll · Main Street')+' · week ahead';
      r.horizon.textContent=s.horizon;
      r.bar.hidden=!n.segments;r.bar.dataset.available=String(!!n.segments);r.bar.append(r.segments.bullish,r.segments.neutral,r.segments.bearish);r.bar.title='Widths represent original vote counts. Published percentages are unchanged.';
      r.bar.setAttribute('aria-label',n.segments?n.segments.map(v=>v.count+' '+v.key+' votes').join(', '):'Vote counts incomplete; no bar is inferred.');
      for(const [key,node] of Object.entries(r.segments)){const segment=n.segments?.find(v=>v.key===key);node.hidden=!segment;node.style.width=segment?segment.width+'%':'0%';}
      let sample=r.card.querySelector('.survey-sample');if(!sample){sample=el('div','survey-sample');r.card.insertBefore(sample,r.type);}
      sample.replaceChildren(el('strong','neutral',(s.percentages.neutral.value===null?'—':pct.format(s.percentages.neutral.value)+'%')+' Neutral'),el('span',null,n.sample_size+(s.id==='kitco_wall_street'?' analysts':' retail votes')));
      detail(r.meta,'Survey population',n.population);detail(r.meta,'Sample size',n.sample_size);detail(r.meta,'Published (UK)',uk(n.published_at_utc));detail(r.meta,'Article modified (UK)',uk(n.modified_at_utc));detail(r.meta,'Verified (UK)',uk(s.collected_at_utc));detail(r.meta,'Automatic refresh','Not connected · fixed weekly observation');
      for(const key of ['bullish','bearish','neutral'])detail(r.meta,key+' votes',n.counts[key]===null?'Not supplied':n.counts[key]);
      r.meta.querySelectorAll('div').forEach(item=>{if(item.querySelector('dt')?.textContent==='Data availability')item.querySelector('dd').textContent='Verified weekly survey; not an automated feed';});
      let note=r.native.querySelector('.survey-rounding');if(!note){note=el('p','secondary survey-rounding');r.native.append(note);}const metrics=Object.values(s.percentages).map(m=>m.value);note.textContent=metrics.every(v=>v!==null)?'Published percentages total '+metrics.reduce((a,b)=>a+b,0)+'% due to rounding. Values are unchanged; bars use original vote counts.':'Missing source percentages are not inferred from the other figures.';
    }
    if(s.mode==='excerpt'){
      r.type.textContent='Composite score · native −1 to +1 scale';
      const v=s.score.value,known=M.finite(v,-1,1),tone=known?(v<0?'bearish':v>0?'bullish':'neutral'):'neutral';
      r.compactBull.dataset.nativeTone=tone;
      if(known)r.compactBull.textContent=(v>0?'+':'')+v.toFixed(3)+' · '+(v<0?'Bearish':v>0?'Bullish':'Neutral');
      let figure=r.card.querySelector('.native-score-figure');
      if(!figure){figure=el('div','native-score-figure');const scale=el('div','native-score-scale'),mid=el('span','score-midpoint'),marker=el('span','score-marker'),legend=el('div','score-legend');scale.setAttribute('role','img');scale.append(mid,marker);legend.append(el('span',null,'−1 Bearish'),el('span',null,'0 Neutral'),el('span',null,'+1 Bullish'));figure.append(scale,legend);r.card.insertBefore(figure,r.type);}
      figure.hidden=!known;
      if(known){figure.querySelector('.score-marker').style.left=((v+1)/2*100)+'%';figure.querySelector('.native-score-scale').setAttribute('aria-label','Composite score '+v+' on a scale from minus one bearish to zero neutral to plus one bullish. This is not a probability.');}
    }
    if(s.id==='polymarket'){r.type.textContent='Prediction market · Up / Down';renderMarketDetails(s,r);}
    r.card.classList.toggle('old-reading',!r.reload && ['stale','ended','invalid_time'].includes(health.state));
    if(r.reload){
      r.card.querySelector('.summary-heading').classList.add('native-heading');
      r.compactBull.hidden=r.compactBear.hidden=true;
      r.type.textContent=(s.id==='tradingview'?'Technical indicators':'Trader positioning')+' · Provider time unknown';
      if(s.original.record)detail(r.meta,'Archived reading',s.native_reading?.rating ||
        r.compactBull.textContent+' buy / '+r.compactBear.textContent+' sell');
    }

  }
  function renderMarketDetails(s,r) {
    if(!s.original.record)return;
    let panel=r.native.querySelector('details');if(!panel)panel=disclosure(r.native,'Market liquidity, spreads and original observation');
    let body=panel.querySelector('.market-details-body');if(!body){body=el('div','market-details-body');panel.append(body);}
    body.replaceChildren();const d=s.original.record,dl=el('dl','details');
    detail(dl,'Market date',d.market_date);detail(dl,'Market close (UK)',uk(d.ends_at_utc));
    detail(dl,'Trading volume',value(d.volume_usd));detail(dl,'Liquidity',value(d.liquidity_usd));
    detail(dl,'Scheduled target (UK)',d.scheduled_for_utc?uk(d.scheduled_for_utc)+' (inferred)':'Manual / code-triggered observation');
    detail(dl,'Estimated delay',M.finite(d.delay_seconds,0)?pct.format(d.delay_seconds/60)+' minutes':'Not applicable');
    for(const label of ['Up','Down']){const b=d.orderbooks?.[label];detail(dl,label+' best bid / ask',b?(M.finite(b.best_bid,0,1)?'$'+b.best_bid.toFixed(3):'Unavailable')+' / '+(M.finite(b.best_ask,0,1)?'$'+b.best_ask.toFixed(3):'Unavailable'):'Unavailable');detail(dl,label+' spread',M.finite(b?.spread,0,1)?pct.format(b.spread*100)+' pp':'Unavailable');detail(dl,label+' book time (UK)',uk(b?.timestamp_utc));}
    body.append(dl,el('p','secondary','Resolution compares Pyth’s gold close at 5pm New York time with the most recent prior trading-day close. Equal closes resolve 50/50 under the original rules. That tie rule is not a third quoted neutral outcome.'));
    const link=el('a',null,'Original saved observation JSON');link.href='./data/latest.json';body.append(link);
  }
  function renderHistory() {
    $('history-body').replaceChildren(...rows.slice(0,20).map(row=>{const tr=el('tr');for(const text of [uk(row.retrieved_at_utc),row.market_date,pct.format(row.up*100)+'%',pct.format(row.down*100)+'%'])tr.append(el('td',null,text));return tr;}));
    $('history-table').hidden=!rows.length;
    $('history-status').textContent=(rows.length?'Showing '+Math.min(20,rows.length)+' of '+rows.length+' original observations.':'No validated original observations available.')+(historyInvalid?' '+historyInvalid+' invalid records were not displayed.':'')+(historyError?' '+historyError:'');
  }
  function render() {sources.forEach(renderCard);window.dashboardSources=Array.from(sources.values());}
  function extractExcerpt(text) {
    // Parse only our own authorised, attributed HTML figure; do not scrape provider widgets.
    const doc=new DOMParser().parseFromString(text,'text/html'),raw=doc.querySelector('.score')?.textContent.trim();
    if(!raw||!/^[-+]?\d+(?:\.\d+)?$/.test(raw))throw Error('The saved composite score is unavailable.');
    const attribution=Array.from(doc.querySelectorAll('a')).some(a=>a.getAttribute('href')==='https://xoomar.com/markets/sentiment/gold'&&a.textContent.includes('Data: XOOMAR'));
    return {score:Number(raw),source_updated_at_utc:doc.body.dataset.sourceTime,collected_at_utc:doc.body.dataset.observedTime,attribution_valid:attribution};
  }
  async function get(path,text=false) {const r=await fetch(path+'?v='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return text?r.text():r.json();}
  async function load() {
    if(loading)return;loading=true;$('refresh').disabled=true;$('refresh-status').textContent='Checking saved files…';
    const result=await Promise.allSettled([get('./data/latest.json'),get('./data/status.json'),get('./data/history.jsonl',true),get('./data/xoomar.html',true),get('./data/xoomar-status.json'),get('./data/verified-snapshots.json'),get('./data/myfxbook-snapshot.json'),get('./data/kitco-survey.json')]);
    const [latest,status,history,excerpt,extras,snapshots,myfxbook,kitco]=result;
    try{if(kitco.status!=='fulfilled')throw Error('Kitco survey could not be verified.');const analysts=M.survey(kitco.value,'wall_street'),retail=M.survey(kitco.value,'main_street');sources.set(analysts.id,analysts);sources.set(retail.id,retail);refreshErrors.delete(analysts.id);refreshErrors.delete(retail.id);}catch(e){for(const id of ['kitco_wall_street','kitco_main_street'])refreshErrors.set(id,e.message);}
    try{if(myfxbook.status!=='fulfilled'||myfxbook.value.id!=='myfxbook')throw Error('Myfxbook snapshot could not be verified.');sources.set('myfxbook',M.snapshot(myfxbook.value));refreshErrors.delete('myfxbook');}catch(e){refreshErrors.set('myfxbook',e.message);}
    if(snapshots.status==='fulfilled'&&snapshots.value.schema_version===1&&Array.isArray(snapshots.value.observations)){for(const d of snapshots.value.observations){try{sources.set(d.id,M.snapshot(d));refreshErrors.delete(d.id);}catch(e){if(sources.has(d.id))refreshErrors.set(d.id,e.message);}}}else{for(const id of ['tradersentiments','dukascopy','tradingview'])refreshErrors.set(id,'Snapshot file could not be verified.');}
    function checkedStatus(result){try{return result.status==='fulfilled'?M.validateStatus(result.value):null;}catch{return null;}}
    const polyStatus=checkedStatus(status),extraStatus=checkedStatus(extras);
    if(history.status==='fulfilled'){try{const parsed=M.records(history.value);rows=parsed.rows;historyInvalid=parsed.invalid;historyError=null;}catch{historyError='History refresh failed; the prior loaded records remain visible.';}}
    else historyError='History refresh failed; comparisons use only previously validated records.';
    try {
      if(latest.status!=='fulfilled')throw Error('Saved Polymarket data could not be loaded.');
      const source=M.polymarket(latest.value,polyStatus,rows);
      sources.set('polymarket',source);refreshErrors.delete('polymarket');
      if(!polyStatus)refreshErrors.set('polymarket','Collection status could not be verified.');
      if(historyError)source.quality.push(historyError);
    } catch(e){refreshErrors.set('polymarket',e.message);}
    try {
      if(excerpt.status!=='fulfilled')throw Error('Saved XOOMAR excerpt could not be loaded.');
      const source=M.xoomar(extractExcerpt(excerpt.value),extraStatus);
      sources.set('xoomar',source);refreshErrors.delete('xoomar');
      if(!extraStatus)refreshErrors.set('xoomar','Collection status could not be verified.');
      const frame=cards.get('xoomar').excerptFrame,key=source.collected_at_utc;
      if(frame.dataset.observation!==key){frame.dataset.observation=key;frame.src='./data/xoomar.html?v='+encodeURIComponent(key);}
    } catch(e){refreshErrors.set('xoomar',e.message);}
    lastChecked=Date.now();loading=false;$('refresh').disabled=false;$('refresh-status').textContent='Saved files checked '+UK.format(new Date(lastChecked))+' UK. This is not a source update time.';
    render();renderHistory();
  }
  ['polymarket','tradersentiments','myfxbook','dukascopy','kitco_wall_street','kitco_main_street','tradingview','xoomar'].forEach(id=>createCard(sources.get(id)));render();
  function refreshViews(){
    for(const card of cards.values())card.reload?.();
    load();
  }
  $('refresh').addEventListener('click',refreshViews);
  setInterval(render,60000);
  const check=()=>{if(!document.hidden && Date.now()-lastChecked>=15*60000)refreshViews();};
  setInterval(check,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();check();}});
  refreshViews();
})();
