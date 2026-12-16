(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'families',title:'Families',crumbs:['Community Records','Families'],actions:X.can('edit')?'<button class="btn primary" id="new">Add family</button>':''});
  if(!page)return;
  function render(){
    page.innerHTML='<section class="panel workflow-list" id="table"></section>';
    X.table(page.querySelector('#table'),{rows:Object.values(W.read().families).map(f=>({...f,count:f.members.length})),keys:['id','name','household'],cols:[{k:'name',l:'Family',lead:true,r:f=>X.person(f.name,f.id)},{k:'household',l:'Household'},{k:'count',l:'Members'}],onRow:view});X.paint();
  }
  function view(f){
    const m=X.modal({title:f.name,sub:H.value(f.id),size:'lg',body:H.kv([['Household ID',f.household]])+'<div class="list">'+f.members.map(r=>'<div class="list-item"><span class="body">'+H.residentLink(U.byId[r.resident])+' · '+H.value(r.relation)+'</span></div>').join('')+'</div>',foot:X.can('edit')?'<button class="btn primary" id="edit">Edit family</button>':''});
    m.$('#edit')?.addEventListener('click',()=>{m.close();edit(f);});
  }
  function edit(f){
    let draft=f?structuredClone(f):{name:'',household:'',members:[{}]};
    const m=X.modal({title:f?'Edit family':'Add family',size:'lg',body:'<div id="editForm" class="workflow-stack"></div><p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save family</button>'});
    const choices=D.households.map(h=>h.id+' — '+h.headName);
    function capture(){const v=H.extract(m.el,'f_');draft.name=v.name;draft.household=H.chosen(v.household);draft.members=draft.members.map((_,i)=>{const a=H.extract(m.el,'m'+i+'_');return {resident:H.chosen(a.resident),relation:a.relation};});}
    function draw(){
      const h=D.households.find(h=>h.id===draft.household),options=(h?.members||[]).map(id=>H.label(id)).filter(Boolean);
      m.$('#editForm').innerHTML='<div class="grid-form">'+H.fields([{n:'name',l:'Family name or label',req:1},{n:'household',l:'Household',t:'select',o:choices,req:1}],{name:draft.name,household:choices.find(c=>H.chosen(c)===draft.household)},'f_')+'</div>'+draft.members.map((member,i)=>'<section class="workflow-member"><h3>Member '+(i+1)+'</h3><div class="grid-form">'+H.fields([{n:'resident',l:'Resident',t:'select',o:options,req:1},{n:'relation',l:'Relationship to family reference person',t:'select',o:['Reference person',...W.relationships.filter(value=>value!=='Head')],req:1}],{resident:H.label(member.resident),relation:member.relation},'m'+i+'_')+'</div>'+(i?'<button class="btn sm" data-remove="'+i+'">Remove</button>':'')+'</section>').join('')+'<button class="btn" id="add">+ Add family member</button>';
      m.$('[name="f_household"]').onchange=()=>{capture();draft.members=[{}];draw();};m.$('#add').onclick=()=>{capture();draft.members.push({});draw();};m.$$('[data-remove]').forEach(b=>b.onclick=()=>{capture();draft.members.splice(+b.dataset.remove,1);draw();});X.paint();
    }
    m.$('#save').onclick=()=>{try{capture();const hh=D.households.find(h=>h.id===draft.household);if(!draft.name||!hh||draft.members.some(r=>!hh.members.includes(r.resident)||!r.relation))throw Error('Complete family name, household and member relationships.');if(new Set(draft.members.map(r=>r.resident)).size!==draft.members.length)throw Error('A family member is repeated.');if(draft.members.filter(r=>r.relation==='Reference person').length!==1)throw Error('Select exactly one reference person.');
      W.commit(s=>{const id=f?.id||W.id('FAM');s.families[id]={...draft,id};W.log(s,f?'Updated family':'Created family',id);});m.close();render();
    }catch(e){H.issue(m.el,e);}};draw();
  }
  document.querySelector('#new')?.addEventListener('click',()=>edit());render();
  const f=W.read().families[decodeURIComponent(location.hash.slice(1))];if(f)view(f);
})();

