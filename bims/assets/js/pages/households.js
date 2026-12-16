(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'households',title:'Households',crumbs:['Community Records','Households'],actions:X.can('edit')?'<button class="btn primary" id="new">Add household</button>':''});
  if(!page)return;
  function render(){
    page.innerHTML='<div id="hhScope"></div><section class="stats" id="hhStats"></section><section class="panel workflow-list" id="table"></section>';
    // Summary cards follow the purok filter.
    const drawStats=(rows,puroks)=>{
      const purok=puroks.length===1?puroks[0]:'';
      const residents=D.residents.filter(r=>!puroks.length||puroks.includes(r.purok));
      const members=rows.reduce((sum,h)=>sum+(h.members?.length||0),0);
      page.querySelector('#hhStats').innerHTML=X.stat({l:'Households',v:rows.length,i:'home',link:{page:'households',query:{purok},fragment:'table'}})+
        X.stat({l:'Household members',v:members,i:'users',tone:'gold',d:rows.length?'Avg. '+(members/rows.length).toFixed(1)+' per household':''})+
        X.stat({l:'Linked residents',v:residents.filter(r=>r.household).length,i:'user-check',tone:'green',link:{page:'residents',query:{scope:'Linked to household',purok},fragment:'lists'}})+
        X.stat({l:'Unlinked residents',v:residents.filter(r=>!r.household).length,i:'user-plus',tone:'orange',link:{page:'residents',query:{scope:'Unlinked from household',purok},fragment:'lists'}});
      page.querySelector('#hhScope').innerHTML=X.scopeNote(puroks);X.paint();
    };
    X.table(page.querySelector('#table'),{rows:D.households,onScope:drawStats,summaryFilters:true,emptyTitle:'No household records',keys:['id','headName','purok','street','house'],filters:[{k:'purok',l:'Purok',o:D.PUROKS}],cols:[{k:'id',l:'Household',lead:true,r:h=>X.person(h.headName||'Household',h.id)},{k:'purok',l:'Purok'},{k:'house',l:'Household no.'},{k:'size',l:'Members'},{k:'status',l:'Status',r:h=>X.badge(h.status)}],onRow:open});
  }
  function open(h){
    const state=W.read(),members=h.members.map(id=>U.byId[id]).filter(Boolean),families=Object.values(state.families).filter(f=>f.household===h.id),occupancies=state.occupancies.filter(o=>o.household===h.id);
    const m=X.modal({title:h.headName+' household',sub:H.value(h.id),size:'lg',body:'<div class="workflow-stack">'+(h.headReassignmentRequired?'<p class="notice gold">The previous head is no longer a current member. Select a verified current member as household head.</p>':'')+H.kv([['Household number',h.house],['Purok',h.purok],['Street / sitio',h.street],['Household head',h.headName],['Members',members.length]])+H.section('Members','<div class="list">'+members.map(r=>'<div class="list-item"><span class="body">'+H.residentLink(r)+'<br><small>'+H.value(r.relation)+'</small></span></div>').join('')+'</div>')+H.section('Families',families.length?families.map(f=>'<p><a href="families.html#'+encodeURIComponent(f.id)+'">'+H.value(f.name)+'</a></p>').join(''):'<p class="muted">No family group linked.</p>')+H.section('Occupancy history',occupancies.length?occupancies.map(o=>H.kv([['Dwelling',o.dwelling],['Tenure',o.tenure],['Move in',o.start],['Move out',o.end||'Current']])).join(''):'<p class="muted">No dwelling linked.</p>')+H.details(W.housingGroups.filter(g=>g[0]==='Household facilities'||g[0]==='Social programs'),h)+'</div>',foot:X.can('edit')?'<button class="btn" id="edit">Edit household</button><button class="btn primary" id="add">Link resident</button>':''});
    m.$('#edit')?.addEventListener('click',()=>{m.close();edit(h);});
    m.$('#add')?.addEventListener('click',()=>{m.close();add(h);});
  }
  function edit(h){
    const defs=[{n:'house',l:'Household number / label',req:1},{n:'purok',l:'Purok',t:'select',o:D.PUROKS,req:1},{n:'street',l:'Street or sitio'},{n:'head',l:'Household head (verified resident)',t:'select',o:(h?h.members.map(id=>U.byId[id]).filter(r=>r?.status==='Verified'):D.residents.filter(r=>!r.household&&r.status==='Verified')).map(r=>H.label(r.id)),req:1}];
    const groups=W.housingGroups.filter(g=>g[0]==='Household facilities'||g[0]==='Social programs');
    const m=X.modal({title:h?'Edit household':'Add household',size:'lg',body:'<div class="grid-form">'+H.fields(defs,{...h,head:H.label(h?.head)})+'</div>'+H.form(groups,h||{})+'<p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save household</button>'});
    H.conditional(m.el,groups.flatMap(g=>g[1]));
    m.$('#save').onclick=()=>{try{
      const v=H.extract(m.el);W.check(v,defs);W.check(v,W.activeFields(groups.flatMap(g=>g[1]),v));const head=H.chosen(v.head),r=U.byId[head];if(r?.status!=='Verified'||h&&!h.members.includes(head))throw Error('Select a verified current member as head.');
      if(h&&['purok','house','street'].some(n=>String(h[n]??'')!==String(v[n]??''))&&W.read().occupancies.some(o=>o.household===h.id&&!o.end))throw Error('Use Dwellings & Occupancy to move a linked household.');
      if(D.households.some(x=>x.id!==h?.id&&x.purok===v.purok&&x.house.toLowerCase()===v.house.toLowerCase()))throw Error('This household number is already used in the selected purok.');
      const id=h?.id||W.id('HH-'+D.BARANGAY.code),members=h?.members||[head];
      W.commit(s=>{s.households[id]={...h,...v,id,barangay:D.BARANGAY.name,head,headName:U.fullName(r),headReassignmentRequired:false,members,size:members.length,status:'Active',registered:h?.registered||W.isoToday()};
        for(const member of members){const prev=U.byId[member];if(!prev)continue;s.records[member]={...prev,household:id,house:v.house,purok:v.purok,street:v.street,relation:member===head?'Head':prev.relation==='Head'?'Other':prev.relation,updated:W.isoToday(),updatedBy:W.actor()};}
        W.log(s,h?'Updated household':'Created household',id);});W.applyRecords();m.close();render();
    }catch(e){H.issue(m.el,e);}};
  }
  function add(h){
    const list=D.residents.filter(r=>r.household!==h.id&&r.status==='Verified').map(r=>H.label(r.id));
    const m=X.modal({title:'Link or transfer verified resident',body:'<div class="grid-form">'+H.fields([{n:'resident',l:'Resident',t:'select',o:list,req:1},{n:'relation',l:'Relationship to household head',t:'select',o:W.relationships.filter(value=>value!=='Head'),req:1},{n:'effective',l:'Effective date',t:'date',req:1},{n:'reason',l:'Reason for linking or transfer',req:1}],{effective:W.isoToday()})+'</div><p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="link">Link member</button>'});
    m.$('#link').onclick=()=>{try{const v=X.formData(m.el),id=H.chosen(v.resident),r=U.byId[id];if(!r||r.household===h.id||r.status!=='Verified'||!v.relation||!v.reason?.trim()||!W.validDate(v.effective)||v.effective>W.isoToday())throw Error('Select a verified resident, relationship, valid date and reason.');
      const old=D.households.find(x=>x.id===r.household);
      if(old?.head===id)throw Error('Assign a different household head before transferring this resident.');
      if(old&&Object.values(W.read().families).some(f=>f.household===old.id&&f.members.some(m=>m.resident===id)))throw Error('Review the linked family membership before transferring this resident.');
      W.commit(s=>{if(old)s.households[old.id]={...old,members:old.members.filter(x=>x!==id),size:old.members.length-1};s.membershipHistory.push({resident:id,from:old?.id||'',to:h.id,date:v.effective,reason:v.reason});s.households[h.id]={...h,members:[...h.members,id],size:h.members.length+1};s.records[id]={...r,household:h.id,purok:h.purok,house:h.house,street:h.street,relation:v.relation,since:v.effective,updated:W.isoToday(),updatedBy:W.actor()};W.log(s,old?'Transferred household member':'Linked household member',h.id,v.reason,id);});W.applyRecords();m.close();render();
    }catch(e){H.issue(m.el,e);}};
  }
  document.querySelector('#new')?.addEventListener('click',()=>edit());render();
  const h=D.households.find(x=>x.id===decodeURIComponent(location.hash.slice(1)));if(h)open(h);
})();

