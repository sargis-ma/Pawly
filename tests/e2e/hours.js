// Pawly: working hours of a clinic (Partner) and free times in the booking form (demo mode, nothing leaves the machine).
// Needs the repo served on http://localhost:8765 (python3 -m http.server 8765). Run: node tests/e2e/hours.js
const {chromium,devices}=require('playwright');
const res=[];const check=(n,ok,d='')=>res.push([n,!!ok,d]);
(async()=>{const b=await chromium.launch();
// Partner: set hours in demo
const pc=await b.newContext({...devices['iPad (gen 7) landscape'],serviceWorkers:'block'});const pp=await pc.newPage();const errs=[];pp.on('pageerror',e=>errs.push(e.message));
await pp.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
await pp.goto('http://localhost:8765/partner/?demo');await pp.waitForTimeout(1200);
await pp.evaluate(()=>go('services'));await pp.waitForTimeout(400);
await pp.click('[onclick="openHours()"]');await pp.waitForTimeout(300);
await pp.click('.day:has([name=d6]) span');await pp.selectOption('[name=open_to]','18:00');await pp.selectOption('[name=capacity]','2');
await pp.screenshot({path:'tests/e2e/out/14-partner-hours-form.png'});
await pp.click('.dlg-actions .btn.primary');await pp.waitForTimeout(400);
const ph=await pp.evaluate(()=>P.hours);check('Partner: часы работы сохраняются',ph&&ph.days.join()==='1,2,3,4,5'&&ph.open_to==='18:00'&&ph.capacity===2,JSON.stringify(ph));
await pp.screenshot({path:'tests/e2e/out/14-partner-services.png'});
// Pawly owner: demo master with hours
const c=await b.newContext({...devices['iPhone 13'],locale:'ru-RU',serviceWorkers:'block'});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.route('**/config.js',r=>r.fulfill({body:'window.PAWLY_CONFIG={}',contentType:'application/javascript'}));await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(500);
const spec=await p.evaluate(async()=>{const d=LocalAPI.db();const sp=d.services[0].specialist_id;d.hours={[sp]:{days:[1,2,3,4,5],open_from:'09:00',open_to:'12:00',slot_minutes:60,capacity:1}};LocalAPI.save();
 await LocalAPI.signUp({name:'Тест',email:'t@pawly.test',password:'secret123',phone:''}).catch(()=>{});M.me=await LocalAPI.session();return sp});
await p.evaluate(sp=>openBooking(sp),spec);await p.waitForTimeout(800);
const info=await p.evaluate(()=>({date:document.querySelector('#frm [name=date]').value,times:[...document.querySelectorAll('#frm [name=time] option')].map(o=>o.value+'|'+o.textContent)}));
check('Pawly: первый предложенный день — рабочий',(await p.evaluate(d=>isoDow(d),info.date))<=5,info.date);check('Pawly: только время в часы работы',info.times.map(x=>x.split('|')[0]).join()==='09:00,10:00,11:00',info.times.join());
await p.screenshot({path:'tests/e2e/out/14-booking-free-times.png'});
// find next Saturday -> closed
const sat=await p.evaluate(()=>{let d=addDays(todayISO(),1);while(isoDow(d)!==6)d=addDays(d,1);return d});
await p.fill('#frm [name=date]',sat);await p.dispatchEvent('#frm [name=date]','change');await p.waitForTimeout(300);
const satOpts=await p.evaluate(()=>[...document.querySelectorAll('#frm [name=time] option')].map(o=>o.value));check('Pawly: в выходной записаться нельзя',satOpts.join()==='',satOpts.join());
// book first slot, then reopen: slot gone
await p.fill('#frm [name=date]',info.date);await p.dispatchEvent('#frm [name=date]','change');await p.waitForTimeout(300);
await p.fill('#frm [name=petName]','Рекс');await p.evaluate(()=>document.getElementById('frm').requestSubmit());await p.waitForTimeout(800);const bk=await p.evaluate(()=>LocalAPI.db().bookings.filter(b=>b.pet_name==='Рекс').map(b=>b.time));check('Pawly: запись на свободное время создаётся',bk.join()==='09:00',bk.join());
await p.evaluate(sp=>openBooking(sp),spec);await p.waitForTimeout(800);
const after=await p.evaluate(()=>[...document.querySelectorAll('#frm [name=time] option')].map(o=>o.value));check('Pawly: занятое время пропадает из списка',!after.includes('09:00'),after.join());
check('Нет ошибок JavaScript',!errs.length,errs.join(' | '));await b.close();
for(const [n,ok,d] of res)console.log(`${ok?'PASS':'FAIL'}  ${n}${!ok&&d?'  — '+d:''}`);const f=res.filter(r=>!r[1]).length;console.log(`\n${res.length-f} passed, ${f} failed`);process.exit(f?1:0)})();
