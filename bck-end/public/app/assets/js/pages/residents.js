(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  if (!D.residents.length && Array.isArray(window.__BIMS_LIVE_RESIDENTS__)) {
    D.residents.push(...window.__BIMS_LIVE_RESIDENTS__);
  }
  const canPrintRecords=()=>X.can('residents')&&X.can('reports');
  const verificationOf=r=>W.hasVerifiedIdentity(r)?'Verified':(r.status==='Pending Verification'||/^pending/i.test(r.verificationStatus||''))?'Pending verification':'Not recorded';
  const residencyOf=r=>W.residencyStatus(r);
  const groupCount=(count,filtered)=>X.num(count)+(filtered?' matching':'')+(count===1?' resident record':' resident records');
  const canEdit=X.can('residents')&&X.can('edit');
  const byName=(a,b)=>String(a.last??'').localeCompare(String(b.last??''))||String(a.first??'').localeCompare(String(b.first??''))||a.id.localeCompare(b.id);
  const page=X.shell({page:'residents',title:'Resident Records',crumbs:['Resident Management','Resident Records'],actions:'<a class="btn" href="submissions.html">Resident Submissions</a>'+(canEdit?'<button class="btn primary" id="newBtn">Register resident</button>':'')});
  if(!page)return;
  const params = new URLSearchParams(location.search);
  let view = params.get('view') === 'directory' ? 'directory' : 'all';
  view = ['all','by','directory'].includes(history.state?.residentView) ? history.state.residentView : view;
  const directoryFilters = {id:params.get('category')||'all',purok:window.BIMS_CONFIG.purokCode(params.get('purok'))||'',detail:params.get('detail')||''};
  const compareAge=(a,b,direction)=>a.age===null||b.age===null
    ? Number(a.age===null)-Number(b.age===null)
    : (a.age-b.age)*direction;
  function render(){
    const asOf=W.philippineToday();
    const rows=view==='directory'?
      D.residents.filter(r=>X.can('view-identifiable-minors')||X.canIdentifyResident(r,false,asOf)):
      W.withCurrentAges(D.residents,asOf).filter(r=>W.identifiableAgeAllowed(r.age,X.can)).sort(byName);
    const titles = {all:'All Residents',by:'By Purok',directory:'Resident Directory'};
    const controls = Object.entries(titles).map(([key,label]) =>
      '<button type="button" data-view="' + key + '" class="btn ' + (view === key ? 'primary' : '') +
      '" aria-pressed="' + (view === key) + '">' + label + '</button>').join('');
    page.innerHTML = '<div id="resScope"></div><section class="stats" id="resStats"></section><section class="panel"><div class="panel-h"><div class="workflow-actions" aria-label="Resident record views">' +
      controls + '</div></div><div id="lists"></div></section>';
    page.querySelectorAll('[data-view]').forEach(button => {
      button.onclick = () => {
        view = button.dataset.view;
        history.replaceState({...history.state,residentView:view},'');
        render();
        page.querySelector('[data-view="' + view + '"]').focus();
      };
    });
    const lists = page.querySelector('#lists');
    drawStats(rows,[]);
    if (view === 'directory') {
      BIMS.renderResidentDirectory(lists, directoryFilters, viewRecord);
      return;
    }
    function table(root,items,filter,onResults){
      root.className='workflow-list';
      const active=new Set(W.verifiedResidents(items,asOf).map(row=>row.id));
      const listing=X.table(root,{rows:items,groupControls:true,onResults,onScope:filter?drawStats:null,puroks:filter?D.PUROKS:[],dateRange:{k:"since",label:"Resident since"},tools:canPrintRecords()?H.listingButtons():"",returnState:filter?"residents":null,summaryFilters:filter,emptyTitle:'No resident records',searchDelay:100,sortLabel:'Sort residents',sortChoices:[['last',1,'Name A to Z'],['last',-1,'Name Z to A'],['purok',1,'Purok A to Z'],['age',-1,'Age, oldest first'],['status',1,'Status A to Z']],keys:['id','first','middle','last','purok',...(X.can('households')?['household']:[])],ph:'Search name, ID or household',filters:[...(filter?[{k:'purok',l:'Purok',o:D.PUROKS}]:[]),{k:'status',l:'Status',o:['Verified','Pending Verification','Inactive','Transferred','Inactive / transferred','Deceased'],test:(row,value)=>value==='Inactive / transferred'?['Inactive','Transferred'].includes(row.status):row.status===value},
        {k:'scope',l:'Resident scope',o:['Current verified','Linked to household','Unlinked from household'],test:(row,value)=>value==='Current verified'?active.has(row.id):Boolean(row.household)===(value==='Linked to household')},
        {k:'verification',l:'Verification status',o:['Verified','Pending verification','Not recorded'],test:(r,value)=>verificationOf(r)===value},
        {k:'residency',l:'Residency type',o:[...new Set(items.map(residencyOf))].sort(),test:(r,value)=>residencyOf(r)===value},
        ...(X.can('sensitive')?[{k:'sex',l:'Sex',o:['Male','Female','Intersex','Prefer not to disclose']}]:[])],sort:'last',cols:[
        {k:'last',l:'Resident',lead:true,r:r=>X.person(U.fullName(r),r.id)},{k:'purok',l:'Purok'},{k:'age',l:'Age',compare:compareAge,r:r=>H.value(r.age)},{k:'household',l:'Household',r:r=>r.household&&X.can('households')?'<a href="households.html#'+encodeURIComponent(r.household)+'">'+H.value(r.household)+'</a>':H.value(r.household)},{k:'status',l:'Status',r:r=>X.badge(r.status)},
        {k:'profile',l:'Profile',sort:false,r:r=>'<button type="button" class="btn sm" data-profile="'+X.esc(r.id)+'">View profile</button>'}
      ],onRow:viewRecord});
      H.bindListing(root,listing,{title:'Resident Records listing',filename:'bims-resident-records',allowed:canPrintRecords,sensitiveFilters:['sex'],
        rowAllowed:(r,asOf)=>X.canIdentifyResident(U.byId[r.id]||r,true,asOf),
        metadata:filter?[]:[['Purok group',items[0]?.purok||'Not recorded']],
        columns:['Resident ID','Resident','Purok','Record status','Verification status','Residency type','Resident since'],
        row:r=>[r.id,U.fullName(r),r.purok,r.status,verificationOf(r),residencyOf(r),r.since]});
      root.addEventListener('click',event=>{
        const button=event.target.closest('[data-profile]');
        if(!button)return;
        const record=items.find(row=>row.id===button.dataset.profile);
        if(record)viewRecord(record);
      });
    }
    if(view==='by'){
      const groups=new Map(D.PUROKS.map(purok=>[purok,[]]));
      for(const row of rows){
        const label=groups.has(row.purok)?row.purok:'Purok not recorded';
        if(!groups.has(label))groups.set(label,[]);
        groups.get(label).push(row);
      }
      for(const [label,items] of groups){
        const group=document.createElement('details');
        group.className='panel-b resident-purok-group';
        group.innerHTML='<summary><b>'+H.value(label)+'</b><span class="resident-purok-count">'+groupCount(items.length,false)+'</span>'+X.icon('chevron-down')+'</summary><div></div>';
        group.addEventListener('toggle',()=>{
          if(!group.open||group.lastElementChild.hasChildNodes())return;
          const count=group.querySelector('.resident-purok-count');
          table(group.lastElementChild,items,false,(total,filtered)=>{count.textContent=groupCount(total,filtered);});
        });
        lists.append(group);
      }
    }else table(lists,rows,true);
    X.paint();
  }
  // Summary cards follow the purok filter of the main list (single purok or several).
  function drawStats(rows,puroks){
    const box=page.querySelector('#resStats');if(!box)return;
    const purok=puroks.length===1?puroks[0]:'';
    box.innerHTML=[
      ['All records', rows.length,{},'users'],
      ['Verified', rows.filter(r => r.status === 'Verified').length,{status:'Verified'},'badge-check','green'],
      ['Pending verification', rows.filter(r => r.status === 'Pending Verification').length,{status:'Pending Verification'},'hourglass','gold'],
      ['Inactive / transferred', rows.filter(r => ['Inactive','Transferred'].includes(r.status)).length,{status:'Inactive / transferred'},'user-minus','orange'],
      ['Deceased (retained)', rows.filter(r => r.status === 'Deceased').length,{status:'Deceased'},'archive','red']
    ].map(([l,v,query,i,tone]) => X.stat({l,v,i,tone,link:{page:'residents',query:{...query,purok},fragment:'lists'}})).join('');
    page.querySelector('#resScope').innerHTML=X.scopeNote(puroks);
    X.paint();
  }
  let activeProfile;
  function viewRecord(r){
    const allowed=()=>X.can('residents')&&X.canIdentifyResident(U.byId[r?.id]||r);
    if(!r||r.status==='Archived'||!allowed())return;
    const record=BIMS.recordSheets.resident(r);
    if(record)H.openPrintable(record,allowed,{back:'Back to records',actions:[
      {label:'Profile details and actions',open:()=>profile(U.byId[r.id]||r)}
    ]});
  }
  function profile(r){
    if(!X.can('residents')||!X.canIdentifyResident(U.byId[r?.id]||r))return;
    activeProfile?.close();
    const state=W.read(),ids=[r.id,...(r.legacyIds||[])],hh=D.households.find(h=>h.id===r.household);
    const families=Object.values(state.families).filter(f=>f.members.some(m=>ids.includes(m.resident)));
    const currentOcc=state.occupancies.filter(o=>Boolean(r.household&&o.household===r.household)||state.membershipHistory.some(m=>ids.includes(m.resident)&&m.from===o.household&&(!o.start||o.start<=m.date)));
    const requests=state.requests.filter(item=>ids.includes(item.residentId)&&
      X.canIdentifyResident(item.values)&&X.canIdentifyResident(W.reviewItem(item).values));

    const visits=new Map(state.visits.map(visit=>[visit.id,visit]));
    const census=requests.filter(q=>q.source.channel==='Census');
    const original=requests.filter(q=>q.source.channel!=='Census');
    const canViewCensus=X.can('census');
    const cycleYears=new Map(W.censusCycles(state).map(row=>[row.id,row.year]));
    const censusHistory=canViewCensus?state.censusLedger.filter(event=>ids.includes(event.residentId)):[];
    const verification=r.verificationStatus||({Verified:'Verified','Pending Verification':'Pending verification'}[r.status]||'Not recorded');
    const residency=r.status==='Transferred'?'Former resident':r.residencyType||'Not recorded';
    const life=r.status==='Deceased'?'Deceased':'No death recorded';
    const currentOccupancy=state.occupancies.find(o=>r.household&&o.household===r.household&&!o.end);
    const complete=W.age(r.dob)!==null&&r.first&&r.last&&D.PUROKS.includes(r.purok);
    const profileStatuses=H.kv([['Identity verification',verification],['Residency',residency],['Life status',life],...(r.deathDate?[['Date of death',r.deathDate]]:[]),
      ...(canViewCensus?[['Census inclusion history',censusHistory.length?'Authorized decisions on file':'No explicit inclusion recorded']]:[]),
      ['Basic identity and address',complete?'Recorded':'Incomplete'],
      ['Occupancy',currentOccupancy?'Current · '+currentOccupancy.tenure:currentOcc.length?'Former occupancy on file':'No linked occupancy']]);
    const support=W.profileDocuments(r.id,state);
    const photos=[...new Map(requests.filter(row=>row.status==='Approved').map(row=>({requestId:row.id,photo:W.housePhotoForSubmission(row.id,state)}))
      .filter(entry=>entry.photo).map(entry=>[entry.photo.id,entry])).values()];
    const linkedDocs=X.can('documents')&&X.can('doc-view')?D.documents.filter(d=>ids.includes(d.resident)&&
      W.documentPartiesAllowed(d,state)):[];
    const documentHistory=new Map(linkedDocs.map(doc=>[doc.id,[]]));
    for(const event of state.audit){
      if(event.action?.startsWith('Document '))documentHistory.get(event.record)?.push(event);
    }
    const deathReport=X.can('life-events')&&canEdit&&W.hasVerifiedIdentity(r)&&r.status!=='Deceased'
      ? '<a class="btn" href="life-events.html?event=Death&amp;resident='+encodeURIComponent(r.id)+'">Record death report</a>' : '';
    const residencyActions=X.can('life-events')&&canEdit&&W.hasVerifiedIdentity(r)&&r.status!=='Deceased'
      ? '<a class="btn" href="life-events.html?resident='+encodeURIComponent(r.id)+'">Record residency or life event</a>' : '';
    const linkedEvents=X.can('life-events')?D.lifeEvents.filter(d=>ids.includes(d.resident)):[];
    const farm=W.isFarmer(r)?D.farmers.filter(f=>ids.includes(f.resident)):[];
    const businesses=X.can('businesses')?D.businesses.filter(b=>ids.includes(b.owner)):[];
    const canReviewBusiness=X.can('businesses')&&X.can('edit')&&r.status==='Verified'&&r.businessOwner==='Yes';
    const reviewBusiness=canReviewBusiness?'<a class="btn" href="businesses.html?declaration='+encodeURIComponent(r.id)+'">Review declared business</a>':'';
    const livelihoodGroups=W.staffGroups.filter(([title])=>title==='Education & livelihood');
    const link=(p,id,l)=>X.can(p)?'<a href="'+H.safeHref(p,id)+'">'+H.value(l)+'</a>':H.value(l);
    const list=(items,fn)=>items.length?'<div class="list">'+items.map(item=>'<div class="list-item"><span class="body">'+fn(item)+'</span></div>').join('')+'</div>':'<p class="muted">No linked records.</p>';
    const documentDetails=d=>link('documents',d.id,d.type)+H.kv([['Request reference',d.publicReference||d.id],
      ['Control number',d.issuance?.control||d.ref],['Current status',d.status],['Requested',d.date],['Issued',d.issued],
      ['Released',d.released],['Validity',BIMS.docFlow.validity(d,W.philippineToday())]])+
      (documentHistory.get(d.id).length?'<details><summary>Request status history</summary>'+list(documentHistory.get(d.id),event=>H.value(event.action.slice(9)+' '+event.t))+'</details>':'')+
      (X.can('doc-review')&&(d.events||[]).some(event=>['reprint','void','revoke'].includes(event.action))?
        '<details><summary>Reprint and validity history</summary>'+list(d.events.filter(event=>['reprint','void','revoke'].includes(event.action)),
          event=>H.value(event.action+' · '+H.recordDate(event.at)))+'</details>':'');
    const reqDetails=q=>'<details class="workflow-member"><summary>'+H.value(q.type+' · '+q.submitted+' · '+q.id)+'</summary>'+H.kv([['Source',q.source.collection||q.source.channel],['Group reference',q.group],['Source reference',q.source.reference],['Source record ID',q.source.sourceRecord],...W.migrationReferences.map(f=>[f.l,q.source.relatedReferences?.[f.n]]),['Requested change',q.requestedChange],['Reviewed by',q.reviewer],['Review remarks',W.canViewDecisionNotes(q,state)?q.reason:undefined],['Merged with submission',q.mergedWith],['ID at approval',q.reviewedResidentId],['Earlier returned source',q.corrects],['Corrected source',q.resubmittedAs]])+(W.canViewDecisionNotes(q,state)&&q.verificationHistory?.length?H.section('Submission verification',H.verificationHistory(q.verificationHistory)):'')+H.details(W.staffHistoryGroups.map(([n,fs])=>[n,fs.filter(f=>Object.hasOwn(q.values,f.n))]).filter(g=>g[1].length),q.values)+(visits.has(q.source.visit)?H.details([['Submitted household address',W.registrationAddressFields(q.type)],...W.onlineHousingGroups],{...visits.get(q.source.visit).address,...visits.get(q.source.visit).housing}):'')+'</details>';
    const memberButton=(kind,id)=>canPrintRecords()&&X.can(kind==='household'?'households':'families')?
      '<button type="button" class="btn sm" data-member-list="'+kind+'" data-group-id="'+X.esc(id)+'">Printable '+kind+' members</button>':'';
    const tabs={
      'Overview':()=>{
        const asOf=W.philippineToday();
        return X.badge(r.status)+profileStatuses+H.kv([['Resident ID',r.id],['Age',W.age(r.dob,asOf)],['Senior citizen (age-based, today)',W.seniorAgeStatus(r.dob,asOf)],['Last updated',r.updated],['Updated by',r.updatedBy],['Legacy IDs',(r.legacyIds||[]).join(', ')]])+H.details(W.staffGroups,{...W.fromRecord(r),ageReferenceDate:asOf});
      },
      'Household & family':()=>H.section('Household',hh?link('households',hh.id,hh.id+(X.canIdentifyResident(U.byId[hh.head])?' · '+hh.headName:''))+H.kv([['Purok',hh.purok],['Number of members',hh.members.length],['Relationship',r.relation]])+list(hh.members.filter(id=>id!==r.id).map(id=>U.byId[id]).filter(member=>X.canIdentifyResident(member)),m=>H.residentLink(m)+' · '+H.value(m.relation))+memberButton('household',hh.id):'<p class="muted">No verified household link.</p>')+H.section('Families',list(families,f=>link('families',f.id,H.familyLabel(f))+' · '+H.value(f.members.find(m=>ids.includes(m.resident))?.relation)+memberButton('family',f.id)))+H.section('Household membership history',list(state.membershipHistory.filter(m=>ids.includes(m.resident)),m=>H.kv([['Previous household',m.from],['New household',m.to],['Effective date',m.date],['Reason',m.reason]])))+H.section('Dwelling & occupancy history',list(currentOcc,o=>link('properties',o.dwelling,o.dwelling)+' · '+H.value(o.tenure+' · '+o.start+' – '+(o.end||'Present'))))+H.section('Recorded address',H.details([W.publicGroups[1]],r)),
      ...(canViewCensus?{'Census history':()=>H.section('Eligibility and revisions',list(censusHistory,event=>H.kv([['Census cycle',cycleYears.get(event.cycleId)],['Decision',event.action],['Recorded',event.at],['Source',event.requestId]])))+H.section('Historical sources',list(census,q=>{const visit=visits.get(q.source.visit);return '<details class="workflow-member"><summary>Census '+H.value(q.source.year)+' · '+H.value(visit?.date||q.submitted)+' · '+H.value(q.type)+'</summary>'+H.kv([['Source',q.source.collection||'Staff census'],['Request type',q.type],['Submission reference',q.id],['Review reason',W.canViewDecisionNotes(q,state)?q.reason:undefined],['Census reference',q.source.visit],['Household at census',visit?.household],['Dwelling at census',visit?.dwelling],['Age at census',visit&&W.seniorAgeStatus(q.values.dob,visit.date)?W.age(q.values.dob,visit.date):''],['Source reference',q.source.reference]])+H.details(W.isPublicRegistration(q)?[...W.onlinePersonGroups,['Address & household',W.onlineAddressFields]]:[['Resident census answers',W.censusPersonFields],W.publicGroups[1]],q.values)+(visit?H.details(W.isPublicRegistration(q)?W.onlineHousingGroups:W.housingGroups,visit.housing):'')+'</details>';}))}:{}),
      'Submissions & migration':()=>original.length?original.map(reqDetails).join(''):'<p class="muted">No linked submissions or migrated source records.</p>',
      'Livelihood':()=>H.details(livelihoodGroups,W.fromRecord(r))+reviewBusiness+
        (farm.length?H.section('Recorded farming details',list(farm,f=>H.kv([['Farming type',f.type],['Products',f.products],['Arrangement',f.arrangement],['Area',f.area],['Location',f.location]]))):'')+
        (X.can('businesses')?H.section('Linked businesses',list(businesses,b=>link('businesses',b.id,b.name)+' · '+H.value(X.shortPurok(b.purok)+' \u00b7 '+b.status))):''),
      ...(W.canViewDocuments()?{'Documents':()=>H.section('Supporting documents',list(support,item=>
        H.kv([['Submission reference',item.requestId],['Submission status',item.submissionStatus],
          ['Resident linkage',item.submissionStatus==='Approved'?'Approved source':'Update awaiting a resident decision']])+
        H.documentMetadata(item.document)+'<a class="btn sm" href="submissions.html#'+encodeURIComponent(item.requestId)+'">Open supporting submission</a>'))+(photos.length?H.section('Household photo samples',list(photos,entry=>
        '<a class="btn sm" href="submissions.html#'+encodeURIComponent(entry.requestId)+'">Open authorized source photo</a>')):'')}:{}),
      ...((X.can('documents')||X.can('life-events'))?{'Services & life events':()=>(X.can('documents')?H.section('Document requests',list(linkedDocs,documentDetails)):'')+(X.can('life-events')?H.section('Life events',residencyActions+deathReport+list(linkedEvents,e=>link('life-events',e.id,e.type)+' · '+H.value([e.status,e.date].filter(Boolean).join(' \u00b7 ')))):'')}:{}),
      'Record history':()=>(X.can('review-resident')&&X.can('sensitive')&&r.verificationHistory?.length?H.section('Resident verification',H.verificationHistory(r.verificationHistory)):'')+H.section('Change history',list(state.audit.filter(a=>ids.includes(a.residentId)||ids.some(id=>String(a.record??'').includes(id))),a=>H.value(a.action+' · '+a.user+' · '+a.t)+'<br><small>'+H.value(W.canViewReviewAudit(a)?a.reason:undefined)+'</small>'+(W.canViewReviewAudit(a)&&a.before&&a.after?H.kv(W.staffFields.filter(W.canField).filter(f=>a.before[f.n]!==a.after[f.n]).map(f=>[f.l,String(a.before[f.n]??'—')+' → '+String(a.after[f.n]??'—')])):'')))+H.section('Archived identity references',list((r.legacyIds||[]).map(id=>state.records[id]).filter(record=>X.canIdentifyResident(record)),a=>'<details><summary>'+H.value(a.id+' · '+U.fullName(a))+'</summary>'+H.details(W.staffGroups,W.fromRecord(a))+'</details>'))
    };
    const m=X.modal({title:U.fullName(r),sub:H.value(r.id+' \u00b7 '+X.shortPurok(r.purok)),size:'lg',body:'<div class="tabs" id="profileTabs" role="group" aria-label="Resident profile sections">'+Object.keys(tabs).map((t,i)=>'<button type="button" data-tab="'+t+'" class="'+(!i?'on':'')+'" aria-pressed="'+String(!i)+'">'+t+'</button>').join('')+'</div><div id="profileBody" class="workflow-stack">'+tabs.Overview()+'</div>',foot:'<button class="btn" data-close>Back to Records</button><button type="button" class="btn" data-profile-print>View printable record</button>'+(canEdit?'<button class="btn" id="edit">Edit resident</button>':'')+(r.status==='Verified'&&X.can('documents')&&X.can('doc-receive')?'<a class="btn primary" href="documents.html#new-'+encodeURIComponent(r.id)+'">New document request</a>':'')+(r.status==='Pending Verification'&&X.can('review-resident')&&canEdit?'<button class="btn primary" id="verify">Verify resident</button>':'')});
    activeProfile=m;

    m.$('#profileBody').addEventListener('click',event=>{
      const control=event.target.closest('[data-member-list]');
      if(!control)return;
      const kind=control.dataset.memberList;
      const permission=kind==='household'?'households':'families';
      const allowed=()=>canPrintRecords()&&X.can(permission);
      if(!allowed())return;
      const id=control.dataset.groupId;
      const group=kind==='household'?D.households.find(item=>item.id===id):W.read().families[id];
      if(!group)return;
      const members=new Map();
      for(const member of group.members||[]){
        const resident=U.byId[kind==='household'?member:member.resident];
        if(X.canIdentifyResident(resident))members.set(resident.id,{...resident,name:U.fullName(resident),relationship:kind==='household'?resident.relation:member.relation});
      }
      const title=kind==='household'?'Household members':'Family members';
      const roster=X.modal({title,body:'<div id="memberListing"></div>'});
      const heading=roster.$('.modal-h h2');
      heading.id='member-list-title';
      roster.$('[role=dialog]').setAttribute('aria-labelledby',heading.id);
      const root=roster.$('#memberListing');
      const cols=[{k:'id',l:'Resident ID'},{k:'name',l:'Resident'},{k:'purok',l:'Purok'},{k:'relationship',l:'Relationship'},{k:'status',l:'Status'}];
      const table=X.table(root,{rows:[...members.values()],sort:'name',keys:['id','name','purok','relationship'],cols,tools:H.listingButtons()});
      H.bindListing(root,table,{title,filename:'bims-'+kind+'-members',allowed,rowAllowed:(item,asOf)=>X.canIdentifyResident(U.byId[item.id],true,asOf),
        metadata:[['Group reference',id]],columns:cols.map(column=>column.l),row:item=>cols.map(column=>item[column.k])});
    });


    m.$('[data-profile-print]')?.addEventListener('click',()=>{
      const allowed=()=>X.can('residents')&&X.canIdentifyResident(U.byId[r.id]||r);
      const current=U.byId[r.id];
      if(!current||current.status==='Archived')return;
      const record=BIMS.recordSheets.resident(current);
      if(record)H.openPrintable(record,allowed);
    });

    m.$('#profileTabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;m.$$('#profileTabs button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});m.$('#profileBody').innerHTML=tabs[b.dataset.tab]();X.paint();};
    m.$('#edit')?.addEventListener('click',()=>{m.close();form(r);});
    m.$('#verify')?.addEventListener('click',()=>{
      const expectedResident=W.residentComparison(r);
      m.close();
      const proof=X.modal({title:'Verify existing resident',size:'lg',body:'<p class="muted">Record identity and residency evidence and check possible duplicates.</p>'+H.verificationForm()+
        H.fields([{n:'reason',l:'Review reason',t:'textarea'},{n:'confirmed',l:'Confirm this review decision',t:'check'}])+
        '<p class="workflow-issue" data-issue role="alert"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="verifyRecord">Save verification</button>'});
      proof.el.addEventListener('click',event=>{const button=event.target.closest('[data-check-status]');if(button)H.selectVerification(button);});
      proof.$('#verifyRecord').onclick=()=>{try{
        const data=X.formData(proof.el);
        W.verifyResident(r.id,H.verificationValues(data),data.reason,data.confirmed,expectedResident);
        W.applyRecords();proof.close();render();
      }catch(error){H.issue(proof.el,error);}};
    });
  }
  function form(r){
    const v=r?W.fromRecord(r):{};
    const expectedRecord=r?W.residentComparison(r):undefined;
    const groups=(r?W.residentEditGroups(r):W.staffIntakeGroups).map(([title,fields])=>[title,fields.map(field=>
      field.n==='dob'?{...field,hint:'Age from date of birth: <strong data-age aria-live="polite">&mdash;</strong>'}:field)]);
    const fields=groups.flatMap(([,items])=>items);
    const m=X.modal({title:r?'Edit resident':'Staff resident registration',sub:r?'Record '+r.id+'. Verified identity and linked addresses use their dedicated review workflows.':'The record will be saved directly to the XAMPP database.',size:'lg',body:'<div class="workflow-stack">'+H.form(groups,v)+(r?H.fields([{n:'changeReason',l:'Reason for correction',req:1,t:'textarea'}]):'')+'<div id="possible"></div><p class="workflow-issue" data-issue role="alert"></p></div>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">'+(r?'Save changes':'Save to database')+'</button>'});
    H.conditional(m.el,fields,'',()=>({dob:r?.dob}));
    const dob=m.$('[name=dob]');
    if(dob){
      const classification=m.$('[name=seniorAgeStatus]'),output=m.$('[data-age]');
      const refresh=()=>{
        const asOf=W.philippineToday();
        output.textContent=W.age(dob.value,asOf)??'—';
        if(classification)classification.value=W.seniorAgeStatus(dob.value,asOf);
      };
      dob.addEventListener('input',refresh);
      dob.addEventListener('change',refresh);
      refresh();
    }
    const warn=()=>{const v=H.extract(m.el),matches=W.matches(v,D.residents).filter(x=>x.id!==r?.id),pending=W.pendingMatches(v);m.$('#possible').innerHTML=matches.length||pending.length?'<div class="notice gold"><div><strong>Possible duplicate detected</strong><p>'+matches.length+' matching official records · '+pending.length+' matching pending submissions. '+(r?'Review matches before saving.':'This entry can be submitted for comparison in Resident Submissions.')+'</p></div></div>':'';};
    if(!r){m.el.addEventListener('input',warn);warn();}
    m.$('#save').onclick=()=>{try{
      const data=H.extract(m.el);
      if(!r){W.submitStaff(data);X.toast('Resident saved','The record was saved to the database.');setTimeout(()=>location.reload(),300);}
      else{
        if(!data.changeReason)throw Error('Enter a correction reason.');
        W.saveResident({id:r.id,...data},data.changeReason,expectedRecord);X.toast('Resident details saved');
      }m.close();render();
    }catch(err){H.issue(m.el,err);}};
  }
  document.querySelector('#newBtn')?.addEventListener('click',()=>form());
  render();
  function openReference(){
    let reference;
    try{reference=decodeURIComponent(location.hash.slice(1));}catch{return;}
    const id=W.read().aliases[reference]||reference;
    if(reference==='new'&&canEdit)form();
    else if(U.byId[id]&&U.byId[id].status!=='Archived')viewRecord(U.byId[id]);
  }
  window.addEventListener('hashchange',openReference);
  openReference();
})();

