/* Read-only adapters. Published percentages and original observations are never rewritten. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KitcoSurvey=api;})(globalThis,function(){
  'use strict';
  const keys=['bullish','neutral','bearish'];
  const finite=(v,min=0,max=Infinity)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
  const time=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
  function validate(d){
    if(!d||d.schema_version!==1||d.source!=='Kitco News'||d.instrument!=='Gold / XAUUSD'||!/^https:\/\/www\.kitco\.com\/news\/article\//.test(d.source_url||'')||!time(d.published_at_original)||!time(d.article_modified_at_original)||!time(d.verified_at_utc)||d.automatic_collection!==false||!Array.isArray(d.populations)||d.populations.length!==2)throw Error('Survey provenance could not be validated.');
    if(Date.parse(d.published_at_original)>Date.parse(d.verified_at_utc))throw Error('Publication is later than the verification time.');
    if(new Set(d.populations.map(p=>p.id)).size!==2||!d.populations.every(p=>['wall_street','main_street'].includes(p.id)))throw Error('Expected the two original survey populations.');
    for(const p of d.populations){
      if(!Number.isInteger(p.sample_size)||p.sample_size<=0||!p.counts||!p.published_percentages)throw Error('Survey sample size or readings are missing.');
      for(const key of keys){
        const c=p.counts[key],v=p.published_percentages[key];
        if(c!==null&&(!Number.isInteger(c)||!finite(c,0,p.sample_size)))throw Error('Invalid vote count.');
        if(v!==null&&!finite(v,0,100))throw Error('Invalid published percentage.');
        if(c!==null&&v!==null&&Math.abs(c/p.sample_size*100-v)>.51)throw Error('Published percentage and vote count disagree beyond rounding.');
      }
      if(keys.every(k=>p.counts[k]!==null)&&keys.reduce((n,k)=>n+p.counts[k],0)!==p.sample_size)throw Error('Vote counts do not match the original sample size.');
    }
    return d;
  }
  function segments(p){
    if(!keys.every(k=>Number.isInteger(p.counts[k])&&p.counts[k]>=0)||!Number.isInteger(p.sample_size)||p.sample_size<=0||keys.reduce((n,k)=>n+p.counts[k],0)!==p.sample_size)return null;
    return keys.map(key=>({key,count:p.counts[key],width:p.counts[key]/p.sample_size*100}));
  }
  function age(d,now=Date.now()){
    if([d.published_at_original,d.verified_at_utc].some(t=>Date.parse(t)>now+300000))return {state:'warning',label:'Check timestamps'};
    return now-Date.parse(d.published_at_original)>8*86400000?{state:'warning',label:'Older survey · check source'}:{state:'saved',label:'Verified weekly snapshot'};
  }
  return {validate,segments,age};
});
