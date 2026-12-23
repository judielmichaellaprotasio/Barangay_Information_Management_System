(function(){
  const {ui:X,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'audit',title:'Audit Logs',crumbs:['Administration','Audit Logs']});
  if(!page)return;
  const state=W.read(),asOf=W.philippineToday();
  const requests=new Map(state.requests.map(item=>[item.id,item.values]));
  const events=new Map(W.lifeEvents(state).map(item=>[item.id,item.resident]));
  const subjectAllowed=id=>!id||X.canIdentifyResident(
    requests.get(id)||U.byId[events.get(id)||id]||state.records[events.get(id)||id]||{},false,asOf);
  const rows=state.audit.map(event=>{
    const record=String(event.record||'');
    const subjects=[event.residentId,events.get(record),...record.matchAll(/\b(?:RES|SUB)-[\w-]+/gi)].map(id=>Array.isArray(id)?id[0]:id).filter(Boolean);
    const identityChange=(event.before||event.after)&&['dob','first','last','middle','id'].some(field=>
      Object.hasOwn(event.before||{},field)||Object.hasOwn(event.after||{},field));
    if(!subjects.every(subjectAllowed)||(!subjects.length&&identityChange&&!X.can('view-identifiable-minors'))){
      return {action:'Restricted resident activity',t:event.t,user:event.user,record:'Restricted',result:event.result};
    }
    return W.canViewReviewAudit(event)?event:{...event,reason:'',before:undefined,after:undefined};
  });
  page.innerHTML='<section class="stats">'+X.stat({l:'Recorded activity',v:rows.length,i:'clipboard-list',link:{page:'audit',fragment:'table'}})+'</section><section class="panel workflow-list" id="table"></section>';
  X.table(page.querySelector('#table'),{rows,emptyTitle:'No recorded activity',keys:['t','user','action','record','reason'],cols:[{k:'action',l:'Action',lead:true},{k:'t',l:'When'},{k:'user',l:'Staff'},{k:'record',l:'Record'},{k:'result',l:'Result'}],onRow:a=>X.modal({title:a.action,size:'lg',body:H.kv([['When',a.t],['Staff',a.user],['Record',a.record],['Reason',a.reason]])+(a.before&&a.after?'<table class="t workflow-compare"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>'+W.staffFields.filter(W.canField).filter(f=>a.before[f.n]!==a.after[f.n]).map(f=>'<tr><td>'+H.value(f.l)+'</td><td>'+H.value(a.before[f.n])+'</td><td>'+H.value(a.after[f.n])+'</td></tr>').join('')+'</tbody></table>':'')})});
})();

