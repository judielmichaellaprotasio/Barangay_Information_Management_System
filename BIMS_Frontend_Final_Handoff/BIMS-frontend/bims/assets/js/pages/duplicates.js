(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'duplicates',title:'Duplicate Review',crumbs:['Resident Management','Duplicate Review'],
    actions:X.can('submissions')?'<a class="btn" href="submissions.html">Resident submissions</a>':''});
  if(!page)return;
  const pageSize=10;
  const canMerge=X.can('review-resident');
  let list, pairs, protectedWork, pendingPage=0, pairPage=0, visiblePairs=[];

  function load(){
    const asOf=W.philippineToday();
    const residents=D.residents.filter(row=>row.status!=='Archived');
    const queue=W.read().requests.filter(W.decisionQueue);
    const permittedResidents=residents.filter(row=>X.canIdentifyResident(row,false,asOf));
    const permittedQueue=queue.filter(row=>X.canIdentifyResident(row.values,false,asOf));
    const findResidents=W.matchIndex(residents);
    const findPending=W.matchIndex(queue,row=>row.values);
    const mergeable=queue.filter(W.mayMergePending);
    const findMerge=mergeable.length===queue.length?findPending:W.matchIndex(mergeable,row=>row.values);
    const visibleResidents=permittedResidents.length===residents.length?findResidents:W.matchIndex(permittedResidents);
    const visiblePending=permittedQueue.length===queue.length?findPending:W.matchIndex(permittedQueue,row=>row.values);
    const visibleIds=new Set(permittedQueue.map(row=>row.id));
    list=[];
    protectedWork=false;
    for(const row of queue){
      const self=W.matches(row.values,[row.values]).length;
      const matches=findResidents.count(row.values)+findPending.count(row.values)-self;
      if(!matches)continue;
      if(!visibleIds.has(row.id)){protectedWork=true;continue;}
      const existing=visibleResidents.count(row.values);
      const others=visiblePending.count(row.values)-self;
      if(existing+others<matches)protectedWork=true;
      if(!existing&&!others)continue;
      const exact=visibleResidents.page(row.values,0,20).some(person=>W.verifiedIdentityMatch(person,row.values));
      list.push({row,existing,others,mode:row.status==='Pending Review'?
        (exact||!W.mayMergePending(row)?'link':findMerge.count(row.values)>1?'merge':'link'):''});
    }
    pairs=W.duplicatePairs(permittedResidents,visibleResidents);
    if(!protectedWork&&permittedResidents.length!==residents.length){
      const permittedIds=new Set(permittedResidents.map(row=>row.id));
      protectedWork=residents.some(row=>!permittedIds.has(row.id)&&findResidents.count(row)>1);
    }
    pendingPage=Math.min(pendingPage,Math.max(0,Math.ceil(list.length/pageSize)-1));
    pairPage=Math.min(pairPage,Math.max(0,Math.ceil(pairs.total/pageSize)-1));
    render();
  }

  function pager(kind,label,total,index){
    if(total<=pageSize)return '';
    const pages=Math.ceil(total/pageSize);
    return '<nav class="pager" aria-label="'+label+' pages"><span>'+X.num(total)+' results</span><div class="pg">'+
      '<button class="btn sm" data-pager="'+kind+'" data-direction="-1" aria-label="Previous '+label+' page"'+
      (index?'':' disabled')+'>Previous</button><span>Page '+(index+1)+' of '+X.num(pages)+'</span>'+
      '<button class="btn sm" data-pager="'+kind+'" data-direction="1" aria-label="Next '+label+' page"'+
      (index+1<pages?'':' disabled')+'>Next</button></div></nav>';
  }

  function render(){
    const pending=list.slice(pendingPage*pageSize,(pendingPage+1)*pageSize);
    visiblePairs=pairs.range(pairPage*pageSize,pageSize);
    page.innerHTML='<section class="stats">'+X.stat({l:'Pending possible matches',v:list.length,i:'copy',link:{page:'duplicates',fragment:'incomingMatches'}})+
      X.stat({l:'Existing possible duplicate pairs',v:pairs.total,i:'users',link:{page:'duplicates',fragment:'existingMatches'}})+'</section>'+
      (protectedWork?'<p class="notice" role="status">Some duplicate work requires an authorized reviewer.</p>':'')+
      '<section id="incomingMatches" class="panel"><div class="panel-h"><div><h2>Incoming records</h2><p>Compare pending submissions or link a verified identity before approval.</p></div></div>'+
      '<div class="list">'+(pending.map(({row,existing,others,mode})=>{
        const source=row.source.collection||(row.source.channel==='Census'?'Staff census':row.source.channel);
        return '<div class="list-item"><span class="body">'+H.value(U.fullName(row.values))+'<br><small>'+
          H.value(row.type+' \u00b7 '+source+' \u00b7 '+row.id)+'</small><br><small>'+
          existing+' official, '+others+' pending possible matches</small></span><div class="workflow-actions">'+
          '<span class="badge b-gold">Possible duplicate</span>'+
          (X.can('submissions')?'<a class="btn sm primary" href="submissions.html#'+encodeURIComponent(row.id)+'/'+mode+'">Compare &amp; review</a>':'')+
          '</div></div>';
      }).join('')||'<p class="panel-b muted">No flagged submissions.</p>')+'</div>'+
      pager('pending','pending',list.length,pendingPage)+'</section>'+
      '<section id="existingMatches" class="panel"><div class="panel-h"><h2>Existing identities</h2>'+
      '<button class="btn" id="manual">Compare residents</button></div><div class="list">'+
      (visiblePairs.map(([a,b],index)=>'<div class="list-item"><span class="body">'+
        H.value(U.fullName(a)+' / '+U.fullName(b))+'<br><small>'+H.value(a.id+' / '+b.id)+
        '</small></span><button class="btn sm" data-pair="'+index+'">Compare</button></div>').join('')||
        '<p class="panel-b muted">No suggested duplicate pairs.</p>')+'</div>'+
      pager('pairs','duplicate pairs',pairs.total,pairPage)+'</section>';
    X.paint();
  }

  function compare(primary,duplicate){
    const asOf=W.philippineToday();
    const residents=D.residents.filter(row=>row.status!=='Archived'&&X.canIdentifyResident(row,false,asOf));
    const labels=residents.map(row=>H.label(row.id));
    const records=new Map(residents.map(row=>[row.id,row]));
    function choice(key,title,selected,search=''){
      const needle=search.trim().toLowerCase();
      const choices=labels.filter(label=>label.toLowerCase().includes(needle)).slice(0,25);
      const saved=records.has(selected)?H.label(selected):'';
      if(saved&&!choices.includes(saved))choices.unshift(saved);
      return H.fields([{n:key,l:title,t:'select',o:choices,req:1}],{[key]:saved});
    }
    const fields=[['keep','Primary resident ID',primary],['other','Duplicate resident ID',duplicate]];
    const m=X.modal({title:'Compare existing records',size:'lg',
      body:'<div class="grid-form">'+fields.map(([key,title,record])=>'<div class="workflow-stack">'+
        H.fields([{n:key+'Search',l:'Find '+title.toLowerCase()}])+
        '<div data-choices="'+key+'">'+choice(key,title,record?.id)+'</div></div>').join('')+
        '</div><div id="compare"></div>'+
        (canMerge?H.fields([{n:'reason',l:'Reason for merging',t:'textarea',req:1},
          {n:'verified',l:'Verified both records belong to the same person and the primary record is correct.',t:'check'}]):'')+
        '<p class="workflow-issue" data-issue role="alert"></p>',
      foot:'<button class="btn" data-close>Close</button>'+
        (canMerge?'<button class="btn primary" id="merge">Merge and retain original ID</button>':'')});
    let comparison;
    function draw(){
      const values=X.formData(m.el),a=records.get(H.chosen(values.keep)),b=records.get(H.chosen(values.other));
      const first=a&&W.fromRecord(a),second=b&&W.fromRecord(b);
      const valid=W.hasVerifiedIdentity(a)&&W.hasVerifiedIdentity(b)&&a.id!==b.id&&
        a.status===b.status&&(a.household||'')===(b.household||'')&&W.verifiedIdentityMatch(a,b);
      comparison=valid?{[a.id]:W.residentComparison(a),[b.id]:W.residentComparison(b)}:undefined;
      if(m.$('#merge'))m.$('#merge').disabled=!valid;
      m.$('#compare').innerHTML=a&&b?
        (!valid?'<p class="notice">Verify the identities and resolve conflicting identity, household or life-status details before merging.</p>':'')+
        '<table class="t workflow-compare"><thead><tr><th>Field</th><th>Primary</th><th>Duplicate</th></tr></thead><tbody>'+
        W.staffFields.filter(W.canField).map(field=>'<tr><td>'+H.value(field.l)+'</td><td>'+H.value(W.displayField(field,first))+
          '</td><td>'+H.value(W.displayField(field,second))+'</td></tr>').join('')+
        '<tr><td>Household ID</td><td>'+H.value(a.household)+'</td><td>'+H.value(b.household)+'</td></tr>'+
        '<tr><td>Record status</td><td>'+H.value(a.status)+'</td><td>'+H.value(b.status)+'</td></tr></tbody></table>':
        'Find or select both records to compare.';
    }
    const timers={};
    for(const [key,title] of fields){
      const search=m.$('[name="'+key+'Search"]');
      search.addEventListener('input',()=>{
        clearTimeout(timers[key]);
        timers[key]=setTimeout(()=>{
          if(!search.isConnected)return;
          const selected=H.chosen(X.formData(m.el)[key]);
          m.$('[data-choices="'+key+'"]').innerHTML=choice(key,title,selected,search.value);
          X.paint();
        },120);
      });
    }
    m.el.addEventListener('change',event=>{
      if(['keep','other'].includes(event.target.name)){
        const verified=m.$('[name=verified]');
        if(verified)verified.checked=false;
        H.issue(m.el,'');
        draw();
      }
    });
    draw();
    if(m.$('#merge'))m.$('#merge').onclick=()=>{
      const values=X.formData(m.el);
      try{
        W.mergeResidents(H.chosen(values.keep),H.chosen(values.other),values.reason,values.verified,comparison);
        W.applyRecords();
        m.close();
        load();
        page.querySelector('#manual').focus();
        X.toast('Duplicate merged','Original identity and references retained.');
      }catch(error){H.issue(m.el,error);}
    };
  }

  page.addEventListener('click',event=>{
    const manual=event.target.closest('#manual');
    if(manual){compare();return;}
    const pair=event.target.closest('[data-pair]');
    if(pair){compare(...visiblePairs[Number(pair.dataset.pair)]);return;}
    const pagerButton=event.target.closest('[data-pager]');
    if(!pagerButton)return;
    const {pager:kind,direction}=pagerButton.dataset;
    if(kind==='pairs')pairPage+=Number(direction);
    else pendingPage+=Number(direction);
    render();
    const selector='[data-pager="'+kind+'"]';
    const next=page.querySelector(selector+'[data-direction="'+direction+'"]:not([disabled])')||
      page.querySelector(selector+':not([disabled])');
    next?.focus();
  });
  load();
})();

