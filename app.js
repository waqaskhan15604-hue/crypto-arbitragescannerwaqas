const $=id=>document.getElementById(id);
const EX=[
 {id:'Binance',fee:'feeBinance',ticker:'https://data-api.binance.vision/api/v3/ticker/bookTicker',volume:'https://data-api.binance.vision/api/v3/ticker/24hr',depth:s=>`https://data-api.binance.vision/api/v3/depth?symbol=${s}&limit=20`},
 {id:'MEXC',fee:'feeMexc',ticker:'https://api.mexc.com/api/v3/ticker/bookTicker',volume:'https://api.mexc.com/api/v3/ticker/24hr',depth:s=>`https://api.mexc.com/api/v3/depth?symbol=${s}&limit=20`},
 {id:'Bitget',fee:'feeBitget',ticker:'https://api.bitget.com/api/v3/market/tickers?category=SPOT',volume:null,depth:s=>`https://api.bitget.com/api/v3/market/orderbook?category=SPOT&symbol=${s}&limit=20`}
];
let books={}, lastData={}, busy=false, selected=null;
const fmt=(n,d=6)=>Number(n).toLocaleString('en-US',{maximumFractionDigits:d});
const sym=(s)=>s.replace(/[-_]/g,'').toUpperCase();
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
async function get(url,timeout=20000){const c=new AbortController(),t=setTimeout(()=>c.abort(),timeout);try{const r=await fetch(url,{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error(`HTTP ${r.status}`);return await r.json()}finally{clearTimeout(t)}}
function setExchange(id,ok,msg='Connected'){const el=[...$('exchangeStatus').children].find(x=>x.querySelector('b').textContent===id.toUpperCase());if(el){const s=el.querySelector('.state');s.textContent=msg;s.className='state '+(ok?'ok':'bad')}}
function fee(id){return Math.max(0,num($(EX.find(x=>x.id===id).fee).value))/100}
function parse(ex,data){
 let arr=[];
 if(ex.id==='Bitget'){if(data.code!=='00000')throw Error(data.msg||'API error');arr=data.data||[];return arr.map(x=>({symbol:sym(x.symbol),bid:num(x.bid1Price),ask:num(x.ask1Price),bidQty:num(x.bid1Size),askQty:num(x.ask1Size),volume:num(x.turnover24h)})).filter(x=>x.symbol.endsWith('USDT')&&x.bid>0&&x.ask>0)}
 if(!Array.isArray(data))throw Error('Unexpected response');
 let volMap={};
 if(ex.id!=='Binance'){} 
 return data.map(x=>({symbol:sym(x.symbol),bid:num(x.bidPrice),ask:num(x.askPrice),bidQty:num(x.bidQty),askQty:num(x.askQty),volume:0})).filter(x=>x.symbol.endsWith('USDT')&&x.bid>0&&x.ask>0);
}
async function loadExchange(ex){
 const raw=await get(ex.ticker);
 let list=parse(ex,raw);
 if(ex.id!=='Bitget'){
  try{const v=await get(ex.volume);const map=new Map(v.map(x=>[sym(x.symbol),num(x.quoteVolume)]));list.forEach(x=>x.volume=map.get(x.symbol)||0)}catch(e){console.warn(ex.id,'volume endpoint',e)}
 }
 setExchange(ex.id,true,`${list.length.toLocaleString()} pairs`);
 return list;
}
function render(){
 const min=num($('minSpread').value),minVol=num($('minVolume').value),query=$('search').value.trim().toUpperCase();
 const all=[];
 for(const [symbol,venues] of Object.entries(books)){
  const rows=Object.entries(venues).filter(([,x])=>x.ask>0&&x.bid>0);
  if(rows.length<2)continue;
  for(const [buyName,b] of rows)for(const [sellName,s] of rows){
   if(buyName===sellName)continue;
   const gross=(s.bid/b.ask-1)*10000;
   const volume=Math.min(b.volume||0,s.volume||0);
   if(gross<min||volume<minVol|| (query&&!symbol.includes(query)))continue;
   const net=gross-(fee(buyName)+fee(sellName))*10000;
   all.push({symbol,buyName,sellName,b,s,gross,net,volume});
  }
 }
 all.sort((a,b)=>b.gross-a.gross);
 $('matched').textContent=Object.keys(books).length.toLocaleString();
 $('opps').textContent=all.length.toLocaleString();
 $('best').textContent=all.length?`${fmt(all[0].gross/100,2)}%`:'—';
 $('bestPair').textContent=all.length?`${all[0].symbol.replace('USDT','')} · ${all[0].buyName} → ${all[0].sellName}`:'No qualifying pair';
 $('resultCount').textContent=`${all.length} results`;
 const bestGross=all.length?all[0].gross:null;
 $('rows').innerHTML=all.length?all.slice(0,250).map((x,i)=>`<tr>
 <td><span class="coin">${x.symbol.replace('USDT','')}</span><span class="sub">/ USDT</span></td>
 <td class="buy">${x.buyName}</td><td>${fmt(x.b.ask,8)}</td><td class="sell">${x.sellName}</td><td>${fmt(x.s.bid,8)}</td>
 <td class="spread">${fmt(x.gross/100,2)}%</td><td class="net ${x.net>=0?'positive':'negative'}">${fmt(x.net/100,2)}%</td>
 <td>${x.volume?fmt(x.volume,0):'n/a'}</td><td><button class="smallBtn" data-i="${i}">Check depth</button></td></tr>`).join(''):'<tr><td colspan="9" class="empty">No pairs meet your filters right now. Lower volume filter or wait for fresh data.</td></tr>';
 [...$('rows').querySelectorAll('button')].forEach(btn=>btn.addEventListener('click',()=>checkDepth(all[Number(btn.dataset.i)])));
 if(bestGross===null)$('bestPair').textContent='No qualifying pair';
}
async function scan(){
 if(busy)return;busy=true;$('statusText').textContent='Updating markets…';
 const started=performance.now();let success=0;const next={};
 await Promise.all(EX.map(async ex=>{try{const list=await loadExchange(ex);success++;for(const x of list){(next[x.symbol]??={})[ex.id]=x}}catch(e){setExchange(ex.id,false,e.message||'Unavailable');console.error(ex.id,e)}}));
 books=next;lastData=next;
 const elapsed=Math.round(performance.now()-started);
 $('updated').textContent=new Date().toLocaleTimeString();$('latency').textContent=`Fetch ${elapsed} ms · refresh 10s`;
 $('statusDot').style.background=success===3?'#4ade80':success?'#eab308':'#fb7185';
 $('statusText').textContent=success===3?'All exchanges connected':`${success}/3 exchanges connected`;
 render();busy=false;
}
async function checkDepth(x){
 selected=x;$('depthContent').innerHTML='<p class="muted">Loading order books…</p>';
 const buyEx=EX.find(e=>e.id===x.buyName),sellEx=EX.find(e=>e.id===x.sellName);
 try{
  const [buyRaw,sellRaw]=await Promise.all([get(buyEx.depth(x.symbol)),get(sellEx.depth(x.symbol))]);
  const parseDepth=(ex,d,side)=>{
   let data=ex.id==='Bitget'?d.data:d;
   if(ex.id==='Bitget'&&d.code!=='00000')throw Error(d.msg||'Depth API error');
   const levels=ex.id==='Bitget'?(data[side==='asks'?'a':'b']||[]):(data[side==='asks'?'asks':'bids']||[]);
   return levels.map(v=>({price:num(v[0]),qty:num(v[1])})).filter(v=>v.price>0&&v.qty>0);
  };
  const asks=parseDepth(buyEx,buyRaw,'asks'),bids=parseDepth(sellEx,sellRaw,'bids');
  const size=num($('tradeSize').value);
  const buy=simulate(asks,size,'buy'),sell=simulate(bids,buy.qty,'sell');
  const bps=(sell.received>0&&buy.spent>0)?(sell.received/buy.spent-1)*10000:0;
  const feeCost=(fee(x.buyName)+fee(x.sellName))*10000;
  $('depthContent').innerHTML=`<div class="depthGrid"><div class="depthCard"><h3 class="buy">BUY · ${x.buyName} · ASKS</h3>${levelsTable(asks,'Ask price','Qty')}</div><div class="depthCard"><h3 class="sell">SELL · ${x.sellName} · BIDS</h3>${levelsTable(bids,'Bid price','Qty')}</div></div>
  <div class="depthSummary"><b>Estimated ${fmt(size,2)} USDT order:</b><br>Buy average: ${fmt(buy.avg,8)} · Sell average: ${fmt(sell.avg,8)}<br>Estimated gross after depth: ${fmt(bps/100,3)}% · configured taker fees: ${fmt(feeCost/100,3)}%<br><b>Estimated net: ${fmt((bps-feeCost)/100,3)}%</b><br>Depth simulation is approximate and does not reserve liquidity or account for latency, withdrawal costs, or partial fills.</div>`;
 }catch(e){$('depthContent').innerHTML=`<p class="muted">Could not load order book: ${e.message}. The exchange may block browser requests or the pair may not be available.</p>`}
}
function simulate(levels,amount,side){let remaining=amount,qty=0,spent=0,received=0;for(const l of levels){if(remaining<=0)break;if(side==='buy'){const cost=l.price*l.qty,take=Math.min(remaining,cost);qty+=take/l.price;spent+=take;remaining-=take}else{const take=Math.min(remaining,l.qty);qty+=take;received+=take*l.price;remaining-=take}}return {avg:qty?(side==='buy'?spent/qty:received/qty):0,spent,received,qty,remaining}}
function levelsTable(levels,p,q){return `<table><thead><tr><th>${p}</th><th>${q}</th><th>Value</th></tr></thead><tbody>${levels.slice(0,8).map(v=>`<tr><td>${fmt(v.price,8)}</td><td>${fmt(v.qty,4)}</td><td>${fmt(v.price*v.qty,2)}</td></tr>`).join('')||'<tr><td colspan="3">No levels</td></tr>'}</tbody></table>`}
$('refresh').addEventListener('click',scan);
['minSpread','minVolume','search','feeBinance','feeMexc','feeBitget'].forEach(id=>$(id).addEventListener('input',render));
$('tradeSize').addEventListener('change',()=>{if(selected)checkDepth(selected)});
scan();setInterval(scan,10000);
