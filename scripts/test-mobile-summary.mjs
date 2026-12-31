import { chromium } from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
for(const [id,expected] of [['azure_blood_ravi','生命25,000'],['psyche','防御2,163'],['architect_laika','速度287']]){
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(6000);
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),path='dist'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname));
  if(u.hostname==='127.0.0.1'&&fs.existsSync(path))return r.fulfill({path});
  return r.abort();
 });
 await p.addInitScript(id=>{
  if(localStorage.getItem('fixture')) return;
  localStorage.setItem('fixture','1');
  localStorage.setItem('epic7.tools.calculatorHero.attacker.v1',id);
  localStorage.setItem('epic7.tools.calculatorHero.defender.v1','lisette');
  localStorage.setItem('epic7.damageDesk.profiles.v1',JSON.stringify({
   attacker:{[id]:[{useBuildPreset:false,casterMaxHP:25000,casterDefense:2163,casterSpeed:287,attackImprint:9,torrentSetStack:3,casterMoraleStack:2,casterLingeringFragranceStack:id==='azure_blood_ravi'?3:0,azureRaviTurnStart:id==='azure_blood_ravi',artifactId:id==='azure_blood_ravi'?'cold_blood_that_swallowed_the_sun':'noProc'}]},
   defender:{lisette:[{targetDivinityStack:4,targetLingeringFragranceStack:5,useBuildPreset:false,targetMaxHP:28673,targetDefense:983,targetShieldSet:true,damageTransfer:15,penetrationResistance:20,damageLimit:id==='psyche'?35:0,additionalDamageReduction:id==='psyche'?100:0}]}
  }));
 },id);
 await p.goto('http://127.0.0.1:5184/');
 await p.locator('.damage-value').first().waitFor();
 const stats=side=>p.locator('.mobile-combatant.'+side+' .card-stat').allTextContents();
 await p.locator('.attack .card-stat').filter({hasText:expected.split(/[0-9]/)[0]}).first().waitFor();
 const editDefense=async (value)=>{
  await p.locator('.defense .mobile-combatant__summary').tap();
  for(const label of ['分摊','穿透抗性']){
   const input=p.getByRole('textbox',{name:label,exact:true});
   await input.fill(value ? (label==='分摊'?'30':'50'):'0');await input.blur();
  }
  await p.locator('.mobile-combatant__collapse').tap();
 };
 await p.locator('.defense .card-stat').filter({hasText:'分摊15%'}).waitFor();
 await editDefense(true);
 await p.getByText('已保存',{exact:true}).first().waitFor();
 await p.reload();
 await p.locator('.defense .card-stat').filter({hasText:'分摊30%'}).waitFor();
 await p.getByText('已保存',{exact:true}).first().waitFor();
 const a=await stats('attack'),d=await stats('defense');
 console.log(id,a,d);
 assert(a.includes(expected));assert.equal(a.some(t=>t.startsWith('速度')),id==='architect_laika');
 assert(d.includes('分摊30%')&&d.includes('穿透抗性50%'));
 assert.equal(d.includes('限伤35%'),id==='psyche');
 for(const width of [320,360,430,390]){
  await p.setViewportSize({width,height:844});
  assert.deepEqual(await p.locator('.card-stat,.mobile-combatant__summary,.damage-value').evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.innerText)),[]);
 }
 const stacks=side=>p.locator('.'+side+' .card-stack').allTextContents();
 const left=await stacks('attack'), right=await stacks('defense');
 console.log(left,right);
 assert.equal(left.filter(n=>n==='激流 3').length,1);
 assert(left.includes('士气 2'));
 assert.equal(left.includes('余香 3'),id==='azure_blood_ravi');
 assert(right.includes('神圣 4')&&right.includes('余香 5'));
 await p.screenshot({path:'artifacts/summary/'+id+'.png'});
 await p.locator('.attack .mobile-combatant__summary').tap();
 const torrent=p.locator('.attack button.chip').filter({hasText:'激流套'});
 await torrent.tap();
 await p.locator('.mobile-combatant__collapse').tap();
 assert(!(await stacks('attack')).some(n=>n.startsWith('激流')));
 await editDefense(false);
 assert(!(await stats('defense')).some(t=>/分摊|穿透抗性/.test(t)));
 await p.close();
}
}finally{await browser.close()}
