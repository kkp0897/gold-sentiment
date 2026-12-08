'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require('../source-model.js');
const root=path.resolve(__dirname,'..');
const schema=JSON.parse(fs.readFileSync(path.join(root,'source-schema.json'),'utf8'));
function record(changes={}) {return {schema_version:2,source:'Polymarket',series_id:'11307',series_slug:'gold-daily-up-or-down',event_id:'event-1',market_id:'market-1',observation_id:'obs-2',market_date:'2026-12-07',market_slug:'xauusd-up-or-down-on-december-7-2026',market_url:'https://polymarket.com/event/xauusd-up-or-down-on-december-7-2026',retrieved_at_utc:'2026-12-05T16:00:00Z',ends_at_utc:'2026-12-07T22:00:00Z',source_updated_at_utc:'2026-12-05T15:59:00Z',up:.44,down:.56,volume_usd:null,liquidity_usd:null,flags:[],...changes};}
function excerpt(changes={}){return {score:-.2,source_updated_at_utc:'2026-12-05T15:59:00Z',collected_at_utc:'2026-12-05T16:00:00Z',attribution_valid:true,...changes};}
test('the eight rows from seven audited providers share all required schema fields',()=>{
  assert.deepEqual(M.CATALOG.map(s=>s.id),['polymarket','kitco_wall_street','kitco_main_street','myfxbook','dukascopy','xoomar','tradingview','tradersentiments']);
  const sources=[M.polymarket(record()),M.xoomar(excerpt()),M.create('tradingview'),M.create('tradersentiments'),M.create('dukascopy'),M.create('myfxbook'),M.create('kitco_wall_street'),M.create('kitco_main_street')];
  for(const s of sources){M.validate(s);for(const field of schema.required)assert.ok(Object.hasOwn(s,field),s.id+' '+field);for(const metric of Object.values(s.percentages))for(const field of schema.$defs.percentage.required)assert.ok(Object.hasOwn(metric,field),s.id+' metric '+field);}
  assert.ok(M.TYPES.includes('survey'));assert.equal(sources.filter(s=>s.type==='survey').length,2);
});
test('source types remain separate and no aggregate score is produced',()=>{
  assert.equal(M.create('polymarket').type,'prediction_probability');assert.equal(M.create('tradersentiments').type,'trader_positioning');assert.equal(M.create('tradingview').type,'technical_rating');assert.equal(M.create('xoomar').type,'composite_indicator');assert.ok(!Object.hasOwn(M,'combinedScore'));
});
test('missing binary neutral outcome stays null rather than residual or zero',()=>{
  const s=M.polymarket(record({up:.44,down:.55}));assert.equal(s.percentages.bullish.value,44);assert.ok(Math.abs(s.percentages.bearish.value-55)<1e-10);assert.equal(s.percentages.neutral.value,null);assert.equal(s.percentages.neutral.change_pp,null);
});
test('real zero and one remain valid source probabilities',()=>{const s=M.polymarket(record({up:0,down:1}));assert.equal(s.percentages.bullish.value,0);assert.equal(s.percentages.bearish.value,100);});
test('null, strings, booleans, nonfinite and out-of-range readings are rejected',()=>{
  for(const up of [null,undefined,'0.44',true,NaN,Infinity,-.1,1.1])assert.throws(()=>M.polymarket(record({up})));
});
test('actual same-contract changes use percentage points without backdating',()=>{
  const now=record(),old=record({observation_id:'obs-1',retrieved_at_utc:'2026-12-05T15:00:00Z',up:.425,down:.575});
  const s=M.polymarket(now,null,[now,old]);assert.equal(s.percentages.bullish.change_pp,1.5);assert.equal(s.percentages.bearish.change_pp,-1.5);assert.equal(s.comparison.observed_at_utc,old.retrieved_at_utc);assert.equal(s.collected_at_utc,now.retrieved_at_utc);
});
test('another daily contract is never used as the percentage baseline',()=>{
  const now=record(),other=record({observation_id:'old',market_id:'market-0',market_date:'2026-12-04',retrieved_at_utc:'2026-12-05T15:00:00Z'});
  assert.equal(M.polymarket(now,null,[other]).percentages.bullish.change_pp,null);
});
test('future, equal-time and malformed historical observations cannot provide a baseline',()=>{
  const s=M.polymarket(record(),null,[record({retrieved_at_utc:'2026-12-05T17:00:00Z'}),record({observation_id:'equal'}),record({up:null,retrieved_at_utc:'2026-12-05T15:00:00Z'})]);assert.equal(s.comparison.observed_at_utc,null);assert.equal(s.percentages.bullish.change_pp,null);
});
test('most recent earlier comparable observation is selected regardless of file order',()=>{
  const first=record({observation_id:'first',retrieved_at_utc:'2026-12-05T13:00:00Z',up:.4,down:.6}),second=record({observation_id:'second',retrieved_at_utc:'2026-12-05T15:00:00Z',up:.43,down:.57});
  const s=M.polymarket(record(),null,[first,second]);assert.equal(s.percentages.bullish.change_pp,1);assert.equal(s.comparison.observed_at_utc,second.retrieved_at_utc);
});
test('adapters do not mutate original records or history',()=>{
  const d=record(),old=record({observation_id:'old',retrieved_at_utc:'2026-12-05T15:00:00Z'}),before=JSON.stringify([d,old]);Object.freeze(d);Object.freeze(old);M.polymarket(d,null,[old]);assert.equal(JSON.stringify([d,old]),before);
});
test('composite score is preserved exactly, never converted to percentages',()=>{
  for(const score of [-1,-.2,0,.8,1]){const s=M.xoomar(excerpt({score}));assert.equal(s.score.value,score);for(const m of Object.values(s.percentages)){assert.equal(m.value,null);assert.equal(m.change_pp,null);}}
});
test('composite identity, numeric type, timestamps and attribution are required',()=>{
  for(const change of [{score:null},{score:true},{score:'0'},{score:NaN},{score:2},{attribution_valid:false},{source_updated_at_utc:null},{collected_at_utc:'2026-12-05T16:00:00'}])assert.throws(()=>M.xoomar(excerpt(change)));
});
test('widget-only sources never invent percentages, timestamps or histories',()=>{
  for(const id of ['tradingview','tradersentiments']){const s=M.create(id);assert.equal(s.availability.state,'widget_only');assert.equal(s.collected_at_utc,null);assert.equal(s.source_updated_at_utc,null);for(const m of Object.values(s.percentages)){assert.equal(m.value,null);assert.equal(m.change_pp,null);}}
});
test('failure status retains the last successful data and timestamps',()=>{
  const status={ok:false,error:'Source unavailable',attempted_at_utc:'2026-12-05T17:00:00Z'};
  for(const s of [M.polymarket(record(),status),M.xoomar(excerpt(),status)]){assert.equal(s.availability.state,'collection_failed');assert.equal(s.collected_at_utc,'2026-12-05T16:00:00Z');assert.ok(s.quality.includes('Source unavailable'));}
});
test('an older failed attempt does not override a newer successful observation',()=>{const s=M.polymarket(record(),{ok:false,error:'old',attempted_at_utc:'2026-12-05T14:00:00Z'});assert.equal(s.availability.state,'saved');});
test('age, expired market and future-time states update from original timestamps',()=>{
  const s=M.polymarket(record());assert.equal(M.health(s,Date.parse('2026-12-07T00:00:00Z')).state,'stale');assert.equal(M.health(s,Date.parse('2026-12-08T00:00:00Z')).state,'ended');assert.equal(M.health(s,Date.parse('2026-12-04T00:00:00Z')).state,'invalid_time');assert.equal(M.health(M.create('tradingview'),Date.now()).state,'widget_only');
});
test('original history parser deduplicates display without rewriting original lines',()=>{
  const d=record(),text=JSON.stringify(d)+'\n'+JSON.stringify(d)+'\n{"invalid":true}\n';const result=M.records(text);assert.equal(result.rows.length,1);assert.equal(result.invalid,1);assert.ok(text.includes('{"invalid":true}'));
});
test('common model rejects a fabricated zero-change when its percentage is unavailable',()=>{const s=M.create('tradingview');s.percentages.neutral.change_pp=0;assert.throws(()=>M.validate(s));});
test('unknown sources cannot silently join the audited inventory',()=>{assert.throws(()=>M.create('kalshi'));assert.throws(()=>M.create('survey'));assert.deepEqual(schema.properties.id.enum,M.CATALOG.map(s=>s.id));});
test('invalid calendar dates and corrupt order books cannot enter the common model',()=>{
  assert.throws(()=>M.polymarket(record({market_date:'2026-02-30'})));
  assert.throws(()=>M.polymarket(record({orderbooks:{Up:{best_bid:.6,best_ask:.4}}})));
  assert.throws(()=>M.polymarket(record({orderbooks:{Down:{spread:'0.1'}}})));
});
test('future order-book timestamps are flagged instead of being presented as fresh',()=>{const s=M.polymarket(record({orderbooks:{Up:{timestamp_utc:'2026-12-06T16:00:00Z',best_bid:.4,best_ask:.5}}}));assert.equal(M.health(s,Date.parse('2026-12-05T16:00:00Z')).state,'invalid_time');});
test('old books are distinguished from a fresh observation timestamp',()=>{const s=M.polymarket(record({orderbooks:{Up:{timestamp_utc:'2026-12-03T16:00:00Z',best_bid:.4,best_ask:.5}}})),h=M.health(s,Date.parse('2026-12-05T16:00:00Z'));assert.equal(h.state,'saved');assert.ok(h.flags.some(f=>f.includes('Up order book is over one hour old')));});
test('compact bar preserves reported widths and does not invent a residual neutral segment',()=>{const s=M.polymarket(record({up:.44,down:.55})),bar=M.barLayout(s.percentages);assert.equal(bar.available,true);assert.equal(bar.segments.length,2);assert.equal(bar.segments[0].value,44);assert.ok(Math.abs(bar.segments[1].value-55)<1e-10);assert.ok(!bar.segments.some(s=>s.key==='neutral'));});
test('missing percentages do not produce a synthetic half-and-half bar',()=>{for(const id of ['xoomar','tradingview','tradersentiments']){const bar=M.barLayout(M.create(id).percentages);assert.equal(bar.available,false);assert.deepEqual(bar.segments,[]);}});
test('over-100 totals are shown unchanged without a misleading normalized bar',()=>{const s=M.create('polymarket');s.percentages.bullish.value=51;s.percentages.bearish.value=51;assert.equal(M.barLayout(s.percentages).available,false);assert.equal(s.percentages.bullish.value,51);assert.equal(s.percentages.bearish.value,51);});
test('a genuine zero retains its place in a valid compact split',()=>{const s=M.polymarket(record({up:0,down:1})),bar=M.barLayout(s.percentages);assert.equal(bar.available,true);assert.equal(bar.segments[0].value,0);assert.equal(bar.segments[1].value,100);});

const snapshots=JSON.parse(fs.readFileSync(path.join(root,'data/verified-snapshots.json'),'utf8')).observations;
test('verified snapshots preserve exact values, original times and missing changes',()=>{for(const d of snapshots){const before=JSON.stringify(d),s=M.snapshot(d);assert.equal(s.collected_at_utc,d.observed_at_utc);assert.equal(s.source_updated_at_utc,null);assert.equal(s.mode,'verified_snapshot');assert.equal(JSON.stringify(d),before);for(const m of Object.values(s.percentages))assert.equal(m.change_pp,null);if(d.id!=='tradingview')assert.equal(s.percentages.bullish.value,d.bullish);}});
test('technical counts are retained as counts and never converted into percentages',()=>{const s=M.snapshot(snapshots.find(d=>d.id==='tradingview'));assert.deepEqual(s.native_reading.counts,{buy:7,neutral:9,sell:10});for(const m of Object.values(s.percentages))assert.equal(m.value,null);});
test('invalid positioning values and synthetic source times are rejected',()=>{const d=snapshots.find(d=>d.id==='dukascopy');for(const change of [{bullish:null},{bullish:'71.89'},{bearish:10},{source_updated_at_utc:d.observed_at_utc},{observed_at_utc:'today'}])assert.throws(()=>M.snapshot({...d,...change}));});
test('audit snapshots age from observation time without changing the stored timestamp',()=>{const s=M.snapshot(snapshots[0]),time=s.collected_at_utc;assert.equal(M.health(s,Date.parse(time)+31*3600000).state,'stale');assert.equal(s.collected_at_utc,time);});

const myfxbook=JSON.parse(fs.readFileSync(path.join(root,'data/myfxbook-snapshot.json'),'utf8'));
test('Myfxbook promoted snapshot retains real values, timestamp and unknown fields',()=>{const s=M.snapshot(myfxbook);assert.equal(s.percentages.bullish.value,myfxbook.bullish);assert.equal(s.percentages.bearish.value,myfxbook.bearish);assert.equal(s.collected_at_utc,myfxbook.observed_at_utc);assert.equal(s.source_updated_at_utc,null);assert.equal(s.percentages.neutral.value,null);assert.equal(s.percentages.bullish.change_pp,null);assert.equal(s.original.path,'./data/myfxbook-snapshot.json');assert.match(s.availability.detail,/Not an automated feed/);});
test('Myfxbook snapshot rejects missing provenance, source substitution and relabeling',()=>{for(const change of [{provenance:null},{source_url:'https://example.invalid/'},{bullish_label:'Up'},{source_updated_at_utc:myfxbook.observed_at_utc},{bullish:null}])assert.throws(()=>M.snapshot({...myfxbook,...change}));});
test('Myfxbook public excerpt contains only whitelisted noncredential fields',()=>{assert.deepEqual(Object.keys(myfxbook).sort(),['id','instrument','observed_at_utc','source_updated_at_utc','source_url','method','provenance','bullish','bearish','bullish_label','bearish_label','provider_delay_minutes'].sort());});
test('Myfxbook observation ages without silently refreshing or changing the original',()=>{const before=JSON.stringify(myfxbook),s=M.snapshot(myfxbook);assert.equal(M.health(s,Date.parse(myfxbook.observed_at_utc)+31*3600000).state,'stale');assert.equal(JSON.stringify(myfxbook),before);});

const kitco=JSON.parse(fs.readFileSync(path.join(root,'data/kitco-survey.json'),'utf8'));
test('Kitco keeps two populations, original rounding, sample sizes and vote-count widths',()=>{for(const id of ['wall_street','main_street']){const s=M.survey(kitco,id),p=kitco.populations.find(p=>p.id===id);assert.equal(s.type,'survey');assert.equal(s.provider_id,'kitco');assert.equal(s.native_survey.sample_size,p.sample_size);for(const k of ['bullish','neutral','bearish']){assert.equal(s.percentages[k].value,p.published_percentages[k]);assert.equal(s.percentages[k].change_pp,null);}assert.ok(Math.abs(s.native_survey.segments.reduce((a,b)=>a+b.width,0)-100)<1e-8);}assert.equal(Object.values(M.survey(kitco,'main_street').percentages).reduce((a,b)=>a+b.value,0),101);});
test('weekly survey freshness uses original publication, not verification time or a 30-hour daily limit',()=>{const s=M.survey(kitco,'wall_street');assert.equal(M.health(s,Date.parse(s.native_survey.published_at_utc)+5*86400000).state,'saved');assert.equal(M.health(s,Date.parse(s.native_survey.published_at_utc)+9*86400000).state,'stale');});
test('Kitco adapter preserves original source and does not fabricate missing neutral readings',()=>{const d=structuredClone(kitco);d.populations[0].published_percentages.neutral=null;const before=JSON.stringify(d),s=M.survey(d,'wall_street');assert.equal(s.percentages.neutral.value,null);assert.equal(s.source_updated_at_utc,null);assert.equal(JSON.stringify(d),before);});
test('Kitco adapter rejects population substitution, bad vote totals and source replacement',()=>{assert.throws(()=>M.survey(kitco,'other'));const d=structuredClone(kitco);d.populations[0].sample_size=12;assert.throws(()=>M.survey(d,'wall_street'));assert.throws(()=>M.survey({...kitco,source_url:'https://example.invalid/'},'main_street'));});

test('public Myfxbook refresh retains delay and does not claim an authenticated API observation',()=>{const s=M.snapshot(myfxbook);assert.equal(myfxbook.provenance,'verified_public_page');assert.equal(myfxbook.provider_delay_minutes,60);assert.match(s.availability.detail,/public-page/);assert.match(s.quality.join(' '),/60 minutes/);assert.throws(()=>M.snapshot({...myfxbook,provider_delay_minutes:null}));});
