(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'families',title:'Families',crumbs:['Community Records','Families'],actions:X.can('edit')?'<button class="btn primary" id="new">Add family</button>':''});
  if(!page)return;
  const approvedLabel=H.familyLabel;
  function render(){
    page.innerHTML='<section class="panel workflow-list" id="table"></section>';
    X.table(page.querySelector('#table'),{
      rows:Object.values(W.read().families).map(f=>({...f,name:approvedLabel(f),count:f.members.length})),
      keys:['id','name','household'],
      emptyTitle:'No family groups have been created',
      emptyHint:'Households and families are separate record types. Family groups must be explicitly established.',
      noMatchesTitle:'No family groups match the current search',
      cols:[{k:'name',l:'Family',lead:true,r:f=>X.person(f.name,f.id)},{k:'household',l:'Household'},{k:'count',l:'Members'}],
      onRow:viewRecord
    });
    X.paint();
  }
  function viewRecord(f){
    const allowed=()=>X.can('families');
    if(!allowed())return;
    const record=BIMS.recordSheets.groupRecord('family',f);
    if(record)H.openPrintable(record,allowed,{back:'Back to families',actions:[
      {label:'Family details and actions',open:()=>view(f)}
    ]});
  }
  function view(f){
    const m=X.modal({title:approvedLabel(f),sub:H.value(f.id),size:'lg',body:H.kv([['Household ID',f.household]])+'<div class="list">'+f.members.filter(r=>X.canIdentifyResident(U.byId[r.resident])).map(r=>'<div class="list-item"><span class="body">'+H.residentLink(U.byId[r.resident])+' · '+H.value(r.relation)+'</span></div>').join('')+'</div>',foot:'<button class="btn" data-view-record>View Record</button>'+(X.can('edit')?'<button class="btn primary" id="edit">Edit family</button>':'')});
    m.$('[data-view-record]').onclick=()=>{
      const record=BIMS.recordSheets.groupRecord('family',f);
      if(record)H.openPrintable(record,()=>X.can('families'));
    };
    m.$('#edit')?.addEventListener('click',()=>{m.close();edit(f);});
  }
  function edit(f){
    if(!X.can('edit')||f?.members.some(member=>!X.canIdentifyResident(U.byId[member.resident]))){X.toast('Permission is required to edit all family members.');return;}
    const expectedHistoryLength=f?(f.history?.length||0):undefined;
    let draft=f?structuredClone(f):{name:'',household:'',members:[{}]};
    const m=X.modal({title:f?'Edit family':'Add family',size:'lg',body:'<div id="editForm" class="workflow-stack"></div><p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save family</button>'});
    const choices=D.households.map(h=>h.id+(X.canIdentifyResident(U.byId[h.head])?' — '+h.headName:''));
    function capture(){const v=H.extract(m.el,'f_');draft.name=v.name;draft.household=H.chosen(v.household);draft.members=draft.members.map((_,i)=>{const a=H.extract(m.el,'m'+i+'_');return {resident:H.chosen(a.resident),relation:a.relation,primary:a.primary};});}
    function draw(){
      const h=D.households.find(h=>h.id===draft.household),options=(h?.members||[]).filter(id=>X.canIdentifyResident(U.byId[id])).map(H.label);
      m.$('#editForm').innerHTML='<div class="grid-form">'+H.fields([{n:'name',l:'Family name or label',req:1},{n:'household',l:'Household',t:'select',o:choices,req:1}],{name:draft.name,household:choices.find(c=>H.chosen(c)===draft.household)},'f_')+'</div>'+draft.members.map((member,i)=>'<section class="workflow-member"><h3>Member '+(i+1)+'</h3><div class="grid-form">'+H.fields([{n:'resident',l:'Resident',t:'select',o:options,req:1},{n:'relation',l:'Relationship to family reference person',t:'select',o:['Reference person',...W.relationships.filter(value=>value!=='Head')],req:1}],{resident:H.label(member.resident),relation:member.relation},'m'+i+'_')+'</div>'+(i?'<button class="btn sm" data-remove="'+i+'">Remove</button>':'')+'</section>').join('')+'<button class="btn" id="add">+ Add family member</button>';
      m.$('#editForm').querySelectorAll('.workflow-member .grid-form').forEach((grid,index)=>{
        grid.insertAdjacentHTML('beforeend',H.fields([{n:'primary',l:'Primary family group for this resident',t:'check'}],draft.members[index],'m'+index+'_'));
      });
      m.$('[name="f_household"]').onchange=()=>{capture();draft.members=[{}];draw();};m.$('#add').onclick=()=>{capture();draft.members.push({});draw();};m.$$('[data-remove]').forEach(b=>b.onclick=()=>{capture();draft.members.splice(+b.dataset.remove,1);draw();});X.paint();
    }
    m.$('#save').onclick=()=>{try{capture();
      W.saveFamilyGroup(f?.id,draft,expectedHistoryLength);m.close();render();
    }catch(e){H.issue(m.el,e);}};draw();
  }
  document.querySelector('#new')?.addEventListener('click',()=>edit());render();
  const f=W.read().families[decodeURIComponent(location.hash.slice(1))];if(f)viewRecord(f);
})();

