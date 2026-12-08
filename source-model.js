/* Common source model. Adapters read original inputs without rewriting them. */
(function (root, factory) {
  const api = factory(typeof module==='object'&&module.exports?require('./kitco-survey.js'):root.KitcoSurvey);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SentimentModel = api;
})(globalThis, function (Kitco) {
  'use strict';
  const TYPES = ['prediction_probability','trader_positioning','survey','technical_rating','composite_indicator'];
  const CATALOG = [
    {id:'polymarket',name:'Polymarket',type:'prediction_probability',type_label:'Prediction probability',mode:'archived',horizon:'Daily close-to-close contract',url:'https://polymarket.com/finance/daily/gold',original_path:'./data/latest.json',percentage_note:'Up and Down contract prices × 100. Neutral is not an outcome; it is not inferred from the other prices.',history_note:'Timestamped original observations are available.',time_note:'Source updated is market metadata updatedAt, not a guaranteed price/trade time.'},
    {id:'kitco_wall_street',provider_id:'kitco',name:'Kitco analysts',type:'survey',type_label:'Weekly survey',mode:'verified_snapshot',horizon:'Week ahead, as stated by the original survey',url:'https://www.kitco.com/news/article/2026-12-04/wall-street-abandons-bearish-bias-after-gold-flirts-3800-main-street',original_path:'./data/kitco-survey.json',percentage_note:'Original published bullish, bearish and neutral percentages. Rounded totals may differ from 100; bar widths show original vote counts.',history_note:'One verified weekly survey; no prior comparable stored survey.',time_note:'Publication time and verification time are distinct. Article modification does not mean new survey votes.',overlap_note:'Kitco is one provider with two separate survey populations. These are weekly opinions, not trader positioning or market-implied probabilities.'},
    {id:'kitco_main_street',provider_id:'kitco',name:'Kitco retail',type:'survey',type_label:'Weekly survey',mode:'verified_snapshot',horizon:'Week ahead, as stated by the original survey',url:'https://www.kitco.com/news/article/2026-12-04/wall-street-abandons-bearish-bias-after-gold-flirts-3800-main-street',original_path:'./data/kitco-survey.json',percentage_note:'Original published bullish, bearish and neutral percentages. Rounded totals may differ from 100; bar widths show original vote counts.',history_note:'One verified weekly survey; no prior comparable stored survey.',time_note:'Publication time and verification time are distinct. Article modification does not mean new survey votes.',overlap_note:'Kitco is one provider with two separate survey populations. These are weekly opinions, not trader positioning or market-implied probabilities.'},
    {id:'myfxbook',name:'Myfxbook',type:'trader_positioning',type_label:'Trader positioning',mode:'verified_snapshot',horizon:'Provider positioning snapshot at the verified API test',url:'https://www.myfxbook.com/community/outlook/XAUUSD',original_path:'./data/myfxbook-snapshot.json',percentage_note:'Original API Long/Short percentages. Exact positioning denominator remains unverified; no neutral share is supplied.',history_note:'One promoted API-test snapshot; two original observations remain in the private lab.',time_note:'Actual API retrieval time is shown. Underlying source update time and feed delay are unverified.',overlap_note:'Myfxbook may be included in Trader Sentiments. Do not count it as independent evidence from that aggregate.'},
    {id:'dukascopy',name:'Dukascopy',type:'trader_positioning',type_label:'Trader positioning',mode:'widget',horizon:'Current SWFX open positioning at observation time',url:'https://www.dukascopy.com/swiss/english/marketwatch/sentiment/',original_path:null,percentage_note:'Original Long/Short percentages from the audited XAU/USD row.',history_note:'One manually verified audit snapshot; no automated positioning history.',time_note:'Source update time is not verified. Observation time is not the underlying update time.',overlap_note:'Dukascopy may overlap with the Trader Sentiments aggregate; do not combine them as independent samples.'},
    {id:'xoomar',name:'XOOMAR',type:'composite_indicator',type_label:'Composite indicator',mode:'excerpt',horizon:'Mixed news and positioning input horizons',url:'https://xoomar.com/markets/sentiment/gold',original_path:'./data/xoomar.html',percentage_note:'This source supplies a score from −1 to +1, not bullish/bearish/neutral percentages.',history_note:'Latest attributed excerpt only; no numeric score history is collected.',time_note:'Component ages differ. A recomputed composite does not refresh weekly COT data.'},
    {id:'tradingview',name:'TradingView',type:'technical_rating',type_label:'Technical rating',mode:'widget',horizon:'1 day by default; the widget can select another interval',url:'https://www.tradingview.com/symbols/XAUUSD/technicals/?exchange=OANDA',original_path:null,percentage_note:'Buy/Sell/Neutral technical ratings are available inside the provider widget. No authorised numeric feed is connected; indicator counts are not converted into percentages.',history_note:'Provider view only; no archived ratings or comparison baseline.',time_note:'Source update time is not exposed to this dashboard. Page load time is not a data timestamp.'},
    {id:'tradersentiments',name:'Trader Sentiments',type:'trader_positioning',type_label:'Trader positioning',mode:'widget',horizon:'Current aggregate snapshot; no defined forecast period',url:'https://tradersentiments.com/sentiment/commodities/xau-usd',original_path:null,percentage_note:'Buy/Sell positioning percentages are visible in the provider widget. They are not copied into a numeric feed; neutral positioning is not supplied.',history_note:'Provider view only; no archived positioning or comparison baseline.',time_note:'Underlying broker observation times are not independently available.',overlap_note:'Includes broker feeds such as Dukascopy and Myfxbook. Its component feeds are not additional independent samples.'}
  ];
  function finite(value,min=-Infinity,max=Infinity) {return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;}
  function stamp(value) {return typeof value==='string'&&/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value)&&Number.isFinite(Date.parse(value));}
  function metric(reason) {return {value:null,unit:'percent',change_pp:null,source_label:null,reason,change_reason:reason?'No accessible numeric percentage; change cannot be calculated.':'No comparable saved percentage observation.'};}
  function create(id) {
    const definition=CATALOG.find(source=>source.id===id);
    if(!definition)throw Error('Unknown source');
    const source={schema_version:1,...definition,overlap_note:definition.overlap_note||null,instrument:'XAU/USD',percentages:{},score:{value:null,min:null,max:null,reason:'This source does not supply a composite score.'},source_updated_at_utc:null,collected_at_utc:null,last_attempt_at_utc:null,comparison:{observed_at_utc:null,identity:null},availability:{state:definition.mode==='widget'?'widget_only':'unavailable',detail:definition.mode==='widget'?'Provider display only; numeric values and data timestamps are unavailable to this dashboard.':'No validated saved reading is available.'},quality:[],original:{path:definition.original_path,observation_id:null,record:null},market:null};
    for(const key of ['bullish','bearish','neutral'])source.percentages[key]=metric(definition.mode==='widget'?'View in provider widget.':definition.mode==='excerpt'?'Percentages not reported.':'Not reported by source.');
    if(id==='tradersentiments')source.percentages.neutral.reason='Neutral positioning is not supplied by this source.';
    return source;
  }
  function validRecord(d) {
    if(!d||d.schema_version!==2||d.source!=='Polymarket'||String(d.series_id)!=='11307'||d.series_slug!=='gold-daily-up-or-down'||d.test_snapshot||d.fixture||d.is_fixture||!finite(d.up,0,1)||!finite(d.down,0,1)||Math.abs(d.up+d.down-1)>.02||!stamp(d.retrieved_at_utc)||!stamp(d.ends_at_utc)||!stamp(d.source_updated_at_utc)||!d.observation_id||!d.market_id||!d.event_id||!/^\d{4}-\d\d-\d\d$/.test(d.market_date||'')||!/^xauusd-up-or-down-on-[a-z]+-\d{1,2}-\d{4}$/.test(d.market_slug||'')||d.market_url!=='https://polymarket.com/event/'+d.market_slug)throw Error('Invalid saved Polymarket observation.');
    for(const key of ['volume_usd','liquidity_usd','delay_seconds'])if(d[key]!=null&&!finite(d[key],0))throw Error('Invalid saved Polymarket metric.');
    const day=Date.parse(d.market_date+'T12:00:00Z');
    if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==d.market_date)throw Error('Invalid market date.');
    for(const label of ['Up','Down']){const book=d.orderbooks?.[label];if(book==null)continue;for(const key of ['best_bid','best_ask','spread','last_trade_price'])if(book[key]!=null&&!finite(book[key],0,1))throw Error('Invalid saved order book.');if(book.timestamp_utc!=null&&!stamp(book.timestamp_utc))throw Error('Invalid order-book timestamp.');if(finite(book.best_bid)&&finite(book.best_ask)&&book.best_bid>book.best_ask)throw Error('Crossed saved order book.');}
    if(d.flags!=null&&(!Array.isArray(d.flags)||d.flags.some(f=>typeof f!=='string')))throw Error('Invalid source quality flags.');
    return d;
  }
  function records(text) {
    const rows=[],ids=new Set();let invalid=0;
    for(const line of text.split(/\r?\n/).filter(line=>line.trim())) {
      try {const row=validRecord(JSON.parse(line));if(!ids.has(row.observation_id)){ids.add(row.observation_id);rows.push(row);}}
      catch {invalid++;}
    }
    rows.sort((a,b)=>Date.parse(b.retrieved_at_utc)-Date.parse(a.retrieved_at_utc));
    return {rows,invalid};
  }
  function validateStatus(status) {if(!status||typeof status.ok!=='boolean'||!stamp(status.attempted_at_utc)||(status.error!=null&&typeof status.error!=='string'))throw Error('Collection status unavailable or invalid.');return status;}
  function polymarket(record,status=null,history=[]) {
    const d=validRecord(record),s=create('polymarket');
    s.url=d.market_url;s.source_updated_at_utc=d.source_updated_at_utc;s.collected_at_utc=d.retrieved_at_utc;
    s.original.observation_id=d.observation_id;s.original.record=d; // Reference retained without mutation.
    s.market={date:d.market_date,ends_at_utc:d.ends_at_utc,title:d.market_title,market_id:d.market_id,event_id:d.event_id};
    s.percentages.bullish={...metric(null),value:d.up*100,source_label:'Up'};
    s.percentages.bearish={...metric(null),value:d.down*100,source_label:'Down'};
    s.percentages.neutral.reason='Not an outcome in this binary contract.';
    s.availability={state:'saved',detail:'Validated saved contract prices; percentage points compare the same daily contract only.'};
    s.quality=[...(d.flags||[])];
    const previous=history.filter(old=>{
      try {validRecord(old);return old.market_id===d.market_id&&old.event_id===d.event_id&&old.market_date===d.market_date&&old.market_slug===d.market_slug&&Date.parse(old.retrieved_at_utc)<Date.parse(d.retrieved_at_utc);}
      catch{return false;}
    }).sort((a,b)=>Date.parse(b.retrieved_at_utc)-Date.parse(a.retrieved_at_utc))[0];
    if(previous){
      s.comparison={observed_at_utc:previous.retrieved_at_utc,identity:d.market_id};
      for(const [name,key] of [['bullish','up'],['bearish','down']]){s.percentages[name].change_pp=Number(((d[key]-previous[key])*100).toFixed(8));s.percentages[name].change_reason=null;}
    }
    if(status){validateStatus(status);s.last_attempt_at_utc=status.attempted_at_utc;if(!status.ok&&Date.parse(status.attempted_at_utc)>=Date.parse(d.retrieved_at_utc)){s.availability={state:'collection_failed',detail:'Latest collection failed. The last successful reading and its original timestamps remain visible.'};s.quality.push(status.error||'Collection failed.');}if(status.deduplicated)s.quality.push('Rerun reused an existing observation; no new reading was added.');}
    return validate(s);
  }
  function xoomar(excerpt,status=null) {
    const s=create('xoomar');
    if(!excerpt||!finite(excerpt.score,-1,1)||!stamp(excerpt.source_updated_at_utc)||!stamp(excerpt.collected_at_utc)||excerpt.attribution_valid!==true)throw Error('Invalid attributed XOOMAR excerpt.');
    s.score={value:excerpt.score,min:-1,max:1,reason:null};s.source_updated_at_utc=excerpt.source_updated_at_utc;s.collected_at_utc=excerpt.collected_at_utc;
    s.availability={state:'saved',detail:'Validated attributed composite excerpt. No percentages or percentage-point changes are reported.'};
    if(status){validateStatus(status);s.last_attempt_at_utc=status.attempted_at_utc;if(!status.ok&&Date.parse(status.attempted_at_utc)>=Date.parse(s.collected_at_utc)){s.availability={state:'collection_failed',detail:'Latest collection failed; the prior attributed excerpt is retained.'};s.quality.push(status.error||'Collection failed.');}}
    return validate(s);
  }
  function snapshot(d) {
    if(!d||!['tradersentiments','dukascopy','tradingview','myfxbook'].includes(d.id)||d.instrument!=='XAU/USD'||!stamp(d.observed_at_utc)||d.source_updated_at_utc!==null||typeof d.source_url!=='string'||!d.source_url.startsWith('https://'))throw Error('Invalid verified snapshot.');
    if(d.id==='myfxbook'&&(!['authenticated_api_test','verified_public_page'].includes(d.provenance)||d.source_url!=='https://www.myfxbook.com/community/outlook/XAUUSD'||d.bullish_label!=='Long'||d.bearish_label!=='Short'))throw Error('Invalid Myfxbook provenance.');
    if(d.id==='myfxbook'&&d.provenance==='verified_public_page'&&(!Number.isInteger(d.provider_delay_minutes)||!finite(d.provider_delay_minutes,0,1440)))throw Error('Missing provider delay for public-page snapshot.');
    const s=create(d.id);s.mode='verified_snapshot';s.collected_at_utc=d.observed_at_utc;s.original={path:d.id==='myfxbook'?'./data/myfxbook-snapshot.json':'./data/verified-snapshots.json',observation_id:d.id+':'+d.observed_at_utc,record:d};
    s.availability={state:'saved',detail:'Manually verified audit snapshot. Not a live feed; source update time and automatic refresh are unavailable.'};s.history_note='Manually verified observation only; no automated history or change baseline.';
    if(d.id==='tradingview'){
      if(d.interval!=='1D'||!['Buy','Sell','Neutral','Strong buy','Strong sell'].includes(d.rating)||!d.counts||!['buy','sell','neutral'].every(k=>Number.isInteger(d.counts[k])&&d.counts[k]>=0&&d.counts[k]<=100))throw Error('Invalid technical counts.');
      s.native_reading={rating:d.rating,counts:{...d.counts},interval:d.interval};
    }else{
      if(!finite(d.bullish,0,100)||!finite(d.bearish,0,100)||Math.abs(d.bullish+d.bearish-100)>.02)throw Error('Invalid positioning split.');
      for(const [key,label] of [['bullish',d.bullish_label],['bearish',d.bearish_label]])s.percentages[key]={...metric(null),value:d[key],source_label:label,change_reason:'No previous verified snapshot.'};
      s.percentages.neutral.reason='Not supplied by the provider.';
    }
    if(d.id==='myfxbook'){s.availability.detail='Verified authenticated API-test snapshot. Not an automated feed. Source update time, delay and exact positioning denominator remain unverified.';s.history_note='One promoted snapshot; original test history stays in the private lab. No scheduled refresh.';}
    if(d.id==='myfxbook'&&d.provenance==='verified_public_page'){s.availability.detail='Verified original public-page snapshot. Not an automated feed. The provider states '+d.provider_delay_minutes+' minutes of delay; exact source update time is unknown.';s.history_note='Original API test and refreshed snapshots are archived; no scheduled Myfxbook refresh.';s.quality.push('Provider states public readings are delayed by '+d.provider_delay_minutes+' minutes.');}
    return validate(s);
  }
  function survey(record,populationId) {
    const d=Kitco.validate(record),p=d.populations.find(p=>p.id===populationId);
    if(!p)throw Error('Unknown Kitco population.');
    const s=create('kitco_'+p.id);s.collected_at_utc=d.verified_at_utc;
    s.original={path:'./data/kitco-survey.json',observation_id:s.id+':'+d.published_at_original,record:d};
    s.availability={state:'saved',detail:'Verified fixed weekly survey. No automatic collection or live positioning feed.'};
    for(const key of ['bullish','bearish','neutral'])s.percentages[key]={...metric(p.published_percentages[key]===null?'Not supplied by the original survey.':null),value:p.published_percentages[key],source_label:key[0].toUpperCase()+key.slice(1),change_reason:'No previous comparable weekly survey is stored.'};
    s.native_survey={population:p.label,sample_size:p.sample_size,counts:{...p.counts},segments:Kitco.segments(p),published_at_utc:new Date(d.published_at_original).toISOString(),modified_at_utc:new Date(d.article_modified_at_original).toISOString()};
    return validate(s);
  }
  function unavailable(id,error) {const s=create(id);s.availability.detail=error||s.availability.detail;return s;}
  function barLayout(percentages) {
    const segments=['bullish','bearish','neutral'].map(key=>({key,value:percentages[key]?.value??null}));
    const known=segments.filter(s=>finite(s.value,0,100)),total=known.reduce((sum,s)=>sum+s.value,0);
    if(!known.length)return {available:false,segments:[],reason:'Percentages unavailable; no split is inferred.'};
    if(total>100+1e-8)return {available:false,segments:[],reason:'Reported percentages exceed 100%; values are shown unchanged and the bar is unavailable.'};
    return {available:true,segments:known,reason:total<100?'Unfilled space is unreported; it is not a neutral reading.':null};
  }
  function validate(s) {
    if(s.schema_version!==1||!CATALOG.some(d=>d.id===s.id)||!TYPES.includes(s.type)||s.instrument!=='XAU/USD')throw Error('Invalid common source identity.');
    for(const key of ['bullish','bearish','neutral']){const m=s.percentages[key];if(!m||(m.value!==null&&!finite(m.value,0,100))||(m.change_pp!==null&&!finite(m.change_pp,-100,100))||(m.value===null&&m.change_pp!==null))throw Error('Invalid percentage or change.');}
    for(const key of ['source_updated_at_utc','collected_at_utc','last_attempt_at_utc'])if(s[key]!==null&&!stamp(s[key]))throw Error('Invalid common source timestamp.');
    if(s.score.value!==null&&!finite(s.score.value,-1,1))throw Error('Invalid composite score.');
    return s;
  }
  function health(source,now=Date.now()) {
    const flags=[...source.quality];let state=source.availability.state;
    const observedTimes=[source.collected_at_utc,source.source_updated_at_utc].filter(stamp);
    const times=[...observedTimes,...Object.values(source.original.record?.orderbooks||{}).map(b=>b?.timestamp_utc)].filter(stamp);
    if(times.some(t=>Date.parse(t)>now+300000)){state='invalid_time';flags.push('A source or collection timestamp is in the future. Check the record and device clock.');}
    else if(source.native_survey?now-Date.parse(source.native_survey.published_at_utc)>8*86400000:observedTimes.some(t=>now-Date.parse(t)>30*3600000)){if(state!=='collection_failed')state='stale';flags.push(source.native_survey?'Weekly survey publication is more than eight days old.':'Source or collection timestamp is more than 30 hours old.');}
    if(source.market&&now>=Date.parse(source.market.ends_at_utc)){if(!['collection_failed','invalid_time'].includes(state))state='ended';flags.push('This daily contract has ended. Its saved prices are retained.');}
    const d=source.original.record;
    if(d&&source.id==='polymarket'){for(const name of ['Up','Down']){const b=d.orderbooks?.[name];if(!b||!stamp(b.timestamp_utc))flags.push(name+' order-book timestamp is unavailable.');else if(now-Date.parse(b.timestamp_utc)>3600000)flags.push(name+' order book is over one hour old.');}}
    return {state,flags:[...new Set(flags)]};
  }
  return {CATALOG,TYPES,create,finite,stamp,validRecord,records,validateStatus,polymarket,xoomar,unavailable,snapshot,survey,barLayout,validate,health};
});
