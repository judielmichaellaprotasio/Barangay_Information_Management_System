(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'households',title:'Households',crumbs:['Community Records','Households'],actions:X.can('edit')?'<button class="btn primary" id="new">Add household</button>':''});
  if(!page)return;
  const headName=h=>X.canIdentifyResident(U.byId[h.head])?h.headName:'Household';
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
    X.table(page.querySelector('#table'),{rows:D.households.map(h=>({...h,headName:headName(h)})),onScope:drawStats,summaryFilters:true,emptyTitle:'No household records',keys:['id','headName','purok','street','house'],filters:[{k:'purok',l:'Purok',o:D.PUROKS}],cols:[{k:'id',l:'Household',lead:true,r:h=>X.person(h.headName||'Household',h.id)},{k:'purok',l:'Purok'},{k:'house',l:'Household no.'},{k:'size',l:'Members'},{k:'status',l:'Status',r:h=>X.badge(h.status)}],onRow:viewRecord});
  }
  function viewRecord(h){
    const allowed=()=>X.can('households');
    if(!allowed())return;
    const record=BIMS.recordSheets.groupRecord('household',h);
    if(record)H.openPrintable(record,allowed,{back:'Back to households',actions:[
      {label:'Household details and actions',open:()=>open(h)}
    ]});
  }
  function open(h){
    const state=W.read(),members=h.members.map(id=>U.byId[id]).filter(r=>X.canIdentifyResident(r)),families=Object.values(state.families).filter(f=>f.household===h.id),occupancies=state.occupancies.filter(o=>o.household===h.id);
    const m=X.modal({title:headName(h)+' record',sub:H.value(h.id),size:'lg',body:'<div class="workflow-stack">'+(h.headReassignmentRequired?'<p class="notice gold">The previous head is no longer a current member. Select a verified current member as household head.</p>':'')+H.kv([['Household number',h.house],['Purok',h.purok],['Street / sitio',h.street],['Household head',headName(h)],['Members',members.length]])+H.section('Members','<div class="list">'+members.map(r=>'<div class="list-item"><span class="body">'+H.residentLink(r)+'<br><small>'+H.value(r.relation)+'</small></span></div>').join('')+'</div>')+H.section('Families',families.length?families.map(f=>'<p><a href="families.html#'+encodeURIComponent(f.id)+'">'+H.value(H.familyLabel(f))+'</a></p>').join(''):'<p class="muted">No family group linked.</p>')+H.section('Occupancy history',occupancies.length?occupancies.map(o=>H.kv([['Dwelling',o.dwelling],['Tenure',o.tenure],['Move in',o.start],['Move out',o.end||'Current']])).join(''):'<p class="muted">No dwelling linked.</p>')+H.details(W.housingGroups.filter(g=>g[0]==='Household facilities'||g[0]==='Social programs'),h)+'</div>',foot:'<button class="btn" data-view-record>View Record</button>'+(X.can('edit')?'<button class="btn" id="edit">Edit household</button><button class="btn primary" id="add">Link resident</button>':'')});
    m.$('[data-view-record]').onclick=()=>{
      const record=BIMS.recordSheets.groupRecord('household',h);
      if(record)H.openPrintable(record,()=>X.can('households'));
    };
    m.$('#edit')?.addEventListener('click',()=>{m.close();edit(h);});
    m.$('#add')?.addEventListener('click',()=>{m.close();add(h);});
  }
  function edit(h){
    const expectedHousehold=h?W.householdEditComparison(h):undefined;
    const canReviewHead=X.can('review-resident');
    const formerHead=U.byId[h?.head];
    if(!X.can('households')||!X.can('edit')||formerHead&&!h?.headReassignmentRequired&&!X.canIdentifyResident(formerHead)){X.toast('Permission is required to edit this household head.');return;}
    const candidates=h?h.members.map(id=>U.byId[id]):D.residents.filter(r=>!r.household);
    const heads=candidates.filter(r=>r?.status==='Verified'&&X.canIdentifyResident(r)&&(r.id===h?.head||W.isAdult(r.dob)||canReviewHead&&W.age(r.dob)!==null));
    const needsReview=values=>{const head=H.chosen(values.head);return head&&head!==h?.head&&!W.isAdult(U.byId[head]?.dob);};
    const defs=[{n:'house',l:'Household number / label',req:1},{n:'purok',l:'Purok',t:'select',o:D.PUROKS,req:1},{n:'street',l:'Street or sitio'},
      {n:'head',l:'Household head (verified resident)',t:'select',o:heads.map(r=>H.label(r.id)),req:1},
      ...(canReviewHead?[{n:'headReviewReason',l:'Review reason for the exceptional minor household head',
        t:'textarea',span:'all',req:1,when:needsReview,depends:['head']}]:[])];
    const groups=W.housingGroups.filter(g=>g[0]==='Household facilities'||g[0]==='Social programs');
    const m=X.modal({title:h?'Edit household':'Add household',size:'lg',body:'<div class="grid-form">'+H.fields(defs,{...h,head:X.canIdentifyResident(U.byId[h?.head])?H.label(h?.head):''})+'</div>'+H.form(groups,h||{})+'<p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save household</button>'});
    H.conditional(m.el,[...defs,...groups.flatMap(g=>g[1])]);
    m.$('#save').onclick=()=>{try{
      if(!X.can('households')||!X.can('edit'))throw Error('Household editing permission is required.');
      const {headReviewReason,...v}=H.extract(m.el);
      W.check({...v,headReviewReason},defs);W.check(v,W.activeFields(groups.flatMap(g=>g[1]),v));const head=H.chosen(v.head),r=U.byId[head];if(r?.status!=='Verified'||!X.canIdentifyResident(r)||h&&!h.members.includes(head))throw Error('Select a verified current member as head.');
      W.saveHouseholdHead(h?.id,v,head,headReviewReason,expectedHousehold);
      m.close();render();
    }catch(e){H.issue(m.el,e);}};
  }
  function add(h){
    const candidates=D.residents.filter(r=>r.household!==h.id&&r.status==='Verified'&&X.canIdentifyResident(r));
    const membershipHistory=W.read().membershipHistory;
    const originalMemberships=new Map(candidates.map(r=>[r.id,{id:r.id,household:r.household}]));
    const list=candidates.map(r=>H.label(r.id));
    const m=X.modal({title:'Link or transfer verified resident',body:'<div class="grid-form">'+H.fields([{n:'resident',l:'Resident',t:'select',o:list,req:1},{n:'relation',l:'Relationship to household head',t:'select',o:W.relationships.filter(value=>value!=='Head'),req:1},{n:'effective',l:'Effective date',t:'date',req:1},{n:'reason',l:'Reason for linking or transfer',req:1}],{effective:W.philippineToday()})+'</div><p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="link">Link member</button>'});
    m.$('#link').onclick=()=>{try{const v=X.formData(m.el);
      const resident=H.chosen(v.resident),original=originalMemberships.get(resident);
      if(!original)throw Error('Select an authorized resident from the current choices.');
      W.transferHouseholdMember(h.id,resident,v.relation,v.effective,v.reason,W.householdTransferComparison(original,membershipHistory));
      m.close();render();
    }catch(e){H.issue(m.el,e);}};
  }
  document.querySelector('#new')?.addEventListener('click',()=>edit());render();
  const id=decodeURIComponent(location.hash.slice(1));
  const h=D.households.find(row=>row.id===id)||W.read().households[id];
  if(h)viewRecord(h);
})();

