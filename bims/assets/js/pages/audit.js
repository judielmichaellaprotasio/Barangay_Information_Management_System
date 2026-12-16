(function(){
  const {ui:X,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'audit',title:'Audit Logs',crumbs:['Administration','Audit Logs']});
  if(!page)return;
  const rows=W.read().audit.map(event=>W.canViewReviewAudit(event)?event:{...event,reason:'',before:undefined,after:undefined});
  page.innerHTML='<section class="stats">'+X.stat({l:'Recorded activity',v:rows.length,i:'clipboard-list',link:{page:'audit',fragment:'table'}})+'</section><section class="panel workflow-list" id="table"></section>';
  X.table(page.querySelector('#table'),{rows,emptyTitle:'No recorded activity',keys:['t','user','action','record','reason'],cols:[{k:'action',l:'Action',lead:true},{k:'t',l:'When'},{k:'user',l:'Staff'},{k:'record',l:'Record'},{k:'result',l:'Result'}],onRow:a=>X.modal({title:a.action,size:'lg',body:H.kv([['When',a.t],['Staff',a.user],['Record',a.record],['Reason',a.reason]])+(a.before&&a.after?'<table class="t workflow-compare"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>'+W.staffFields.filter(W.canField).filter(f=>a.before[f.n]!==a.after[f.n]).map(f=>'<tr><td>'+H.value(f.l)+'</td><td>'+H.value(a.before[f.n])+'</td><td>'+H.value(a.after[f.n])+'</td></tr>').join('')+'</tbody></table>':'')})});
})();

