(function(){
  const {ui:X,data:D,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'users',title:'Users & Permissions',crumbs:['Administration','Users & Permissions'],actions:'<button class="btn primary" id="new">Add staff account</button>'});
  if(!page)return;
  const groups=[
    ['Page access',['dashboard','residents','duplicates','life-events','households','families','properties','puroks','businesses','census','documents','reports','migration','users','audit','system']],
    ['Record actions',['edit','review-resident','approve']],
    ['Supporting documents',['view-supporting-documents','verify-supporting-documents','download-supporting-documents']],
    ['Restricted information',['sensitive','health']],
    ['Census entry and review',['census-add','census-edit','census-review','census-report']],
    ['Census cycle controls',['census-manage','census-control-public','census-control-internal','census-finalize','census-reopen','census-correct','census-audit']]
  ];
  const canGrant=permission=>!(permission.startsWith('census-')||permission.endsWith('-supporting-documents'))||X.can(permission);
  const roles=Object.entries(X.ROLES);
  const roleFor=u=>u?.roleKey||(u?.role==='Administrator'?'admin':u?.role==='Secretary'?'secretary':u?.role==='Official'?'official':'staff');
  function render(){
    page.innerHTML='<section class="stats">'+X.stat({l:'Active accounts',v:D.users.filter(u=>u.status==='Active').length,i:'user-check',link:{page:'users',query:{status:'Active'},fragment:'table'}})+X.stat({l:'Locked / deactivated',v:D.users.filter(u=>u.status!=='Active').length,i:'lock',link:{page:'users',query:{status:'Locked / deactivated'},fragment:'table'}})+'</section><section class="panel workflow-list" id="table"></section>';
    X.table(page.querySelector('#table'),{rows:D.users,summaryFilters:true,emptyTitle:'No staff accounts',filters:[{k:'status',l:'Account status',o:['Active','Locked','Deactivated','Locked / deactivated'],test:(row,value)=>value==='Locked / deactivated'?row.status!=='Active':row.status===value}],keys:['name','email','role'],cols:[{k:'name',l:'Account',lead:true,r:u=>X.person(u.name,u.email)},{k:'role',l:'Role',r:u=>H.value(X.ROLES[roleFor(u)].label)},{k:'status',l:'Status',r:u=>X.badge(u.status)},{k:'permissions',l:'Permissions',r:u=>u.permissions?'Custom':'Role defaults'}],onRow:edit});
  }
  function edit(u){
    const base=roleFor(u),m=X.modal({title:u?'Edit staff account':'Add staff account',size:'lg',body:'<div class="grid-form">'+H.fields([{n:'name',l:'Full name',req:1},{n:'email',l:'Email',t:'email',req:1},{n:'role',l:'Role',t:'select',o:roles.map(([k,v])=>v.label),req:1},{n:'status',l:'Status',t:'select',o:['Active','Locked','Deactivated'],req:1},{n:'mfa',l:'Require MFA when connected',t:'check'}],{...u,role:X.ROLES[base].label,status:u?.status||'Active'})+'</div><div id="perms"></div><p class="workflow-issue" data-issue></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn" id="reset">Reset to role defaults</button><button class="btn primary" id="save">Save permissions</button>'});
    const roleKey=()=>roles.find(([k,v])=>v.label===m.$('[name="role"]').value)?.[0]||'staff';
    function draw(perms){m.$('#perms').innerHTML=groups.map(([l,ps])=>H.section(l,'<div class="grid-form">'+H.fields(ps.filter(canGrant).map(n=>({n:'perm_'+n,l:n==='health'?'Restricted health & family planning':n==='sensitive'?'Restricted demographic & program data':n==='review-resident'?'Review resident submissions':n.replaceAll('-',' '),t:'check'})),Object.fromEntries(ps.map(p=>['perm_'+p,perms.includes(p)])))+'</div>')).join('');}
    draw(u?.permissions||X.ROLES[base].perms);
    m.$('#reset').onclick=()=>draw(X.ROLES[roleKey()].perms);m.$('[name="role"]').onchange=m.$('#reset').onclick;
    m.$('#save').onclick=()=>{try{const v=H.extract(m.el),key=roleKey();W.checkIssues(v,values=>[
      ...(!values.name?.trim()?[{field:'name',message:'Enter the account name.'}]:[]),
      ...(!values.email?.includes('@')?[{field:'email',message:'Enter the account email.'}]:D.users.some(a=>a.id!==u?.id&&a.email.toLowerCase()===values.email.toLowerCase())?[{field:'email',message:'An account already uses this email.'}]:[]),
      ...(!values.status?[{field:'status',message:'Select an account status.'}]:[])
    ]);
      const current=u?.permissions||X.ROLES[base].perms;
      const permissions=groups.flatMap(g=>g[1]).filter(p=>canGrant(p)?v['perm_'+p]:u&&current.includes(p));
      const id=u?.id||W.id('USR');W.commit(s=>{s.users[id]={...u,id,name:v.name,email:v.email,role:v.role,roleKey:key,permissions,status:v.status,mfa:v.mfa,barangay:D.BARANGAY.name,last:'Never'};W.log(s,'Saved account permissions',id);});W.applyRecords();m.close();render();
    }catch(e){H.issue(m.el,e);}};
  }
  document.querySelector('#new').onclick=()=>edit();render();
})();

