(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const batch=new URLSearchParams(location.search).get('batch');
  const allowed=X.can('review-resident');
  const page=X.shell({page:'submissions',title:'Resident Submissions',crumbs:['Resident Management','Resident Submissions'],actions:'<a class="btn" href="register.html">Public form</a><a class="btn" href="residents.html">Resident records</a>'+(X.can('duplicates')?'<a class="btn" href="duplicates.html">Duplicate Review</a>':'')});
  if(!page)return;
  const statuses=['Pending Review','Needs Correction','On Hold','Approved','Rejected'];
  const collection=r=>r.source.collection||(r.source.channel==='Census'?'Staff census':r.source.channel);
  const description=r=>r.type+' · '+collection(r);
  const accessNote='<div class="notice gold">Your current role can view submissions, but cannot approve, reject, link or merge them. Resident review requires Barangay Admin, Secretary or an account with resident review permission.</div>';
  const warning='<span class="badge b-gold">Possible duplicate</span>';
  page.innerHTML='<div id="subScope"></div><section class="stats" id="counts"></section>'+(allowed?'':accessNote)+(batch?'<div class="notice">Migration batch '+X.esc(batch)+' <a href="submissions.html">Show all submissions</a></div>':'')+'<div id="duplicateSummary" aria-live="polite"></div><section class="panel workflow-list" id="submissions"></section>';
  const rows=[];
  const mount=page.querySelector('#submissions');
  // Status cards follow the purok filter (single purok or several).
  const drawCounts=(scoped,puroks)=>{
    const counts=new Map();
    for(const row of scoped)counts.set(row.status,(counts.get(row.status)||0)+1);
    const purok=puroks.length===1?puroks[0]:'';
    page.querySelector('#counts').innerHTML=statuses.map(s=>X.stat({l:s,v:counts.get(s)||0,link:{page:'submissions',query:{status:s,batch,purok},fragment:'submissions'}})).join('');
    page.querySelector('#subScope').innerHTML=X.scopeNote(puroks);X.paint();
  };
  const tbl=X.table(mount,{rows,onScope:drawCounts,returnState:"submissions",summaryFilters:true,emptyTitle:'No resident submissions',sort:'submitted',dir:-1,searchDelay:100,
    sortChoices:[['submitted',-1,'Newest first'],['submitted',1,'Oldest first'],['name',1,'Resident name A to Z'],['name',-1,'Resident name Z to A'],['purok',1,'Purok A to Z'],['purok',-1,'Purok Z to A'],['status',1,'Status A to Z'],['status',-1,'Status Z to A']],keys:['name','id','group','type','purok','collection'],ph:'Search name, group or reference',tabs:{k:'status',o:statuses},filters:[{k:'type',l:'Request type',o:[...W.requestTypes,'Staff entry','Legacy record','Census record']},{k:'purok',l:'Purok',o:D.PUROKS},{k:'collection',l:'Intake channel',o:['Public registration','Online census','Staff census','Public form','Staff entry','Migration']}],cols:[
    {k:'name',l:'Resident',lead:true,r:r=>X.person(r.name,description(r)+' \u00b7 '+r.id)},
    {k:'purok',l:'Purok'},{k:'submitted',l:'Received'},{k:'status',l:'Status',r:r=>X.badge(r.status)},
    {k:'match',l:'Review',sort:false,r:r=>'<div class="review-cell">'+(W.decisionQueue(r)&&r.match?warning+'<small>'+r.match+' possible '+(r.match===1?'match':'matches')+'</small>':'')+'<button type="button" class="btn sm '+(r.status==='Pending Review'&&allowed?'primary':'')+'" data-review="'+X.esc(r.id)+'">'+(r.status==='Pending Review'&&allowed?'Review':'View details')+'</button></div>'}
  ],onRow:r=>review(r.id)});
  mount.addEventListener('click',e=>{const b=e.target.closest('[data-review]');if(b)review(b.dataset.review);});
  function render(){
    const state=W.read();
    const findResidents = W.matchIndex(D.residents);
    const findPending = W.matchIndex(state.requests.filter(W.decisionQueue),row=>row.values);
    rows.length = 0;
    for (const row of state.requests) {
      if(batch&&row.source.batch!==batch)continue;
      const match = W.decisionQueue(row) ? findResidents.count(row.values) +
        findPending.count(row.values)-W.matches(row.values,[row.values]).length : 0;
      rows.push({...row,collection:collection(row),name:U.fullName(row.values),purok:row.values.purok,match});
    }
    const flagged=rows.filter(r=>r.status==='Pending Review'&&r.match).length;
    page.querySelector('#duplicateSummary').innerHTML=flagged?'<div class="notice gold"><div><strong>'+flagged+' pending '+(flagged===1?'submission needs':'submissions need')+' duplicate review.</strong><p>Compare the matching submissions or official records before approving. No record is merged automatically.</p></div></div>':'';
    tbl.set(rows);
  }
  let activeModal;

  function reviewHousing(visit,requestId){
    const prior=visit.housingReviews?.at(-1);
    const hhs=X.can('households')?D.households.map(h=>h.id+' \u2014 '+h.headName):[];
    const dwellings=X.can('properties')?D.properties.filter(d=>d.purok===visit.address.purok)
      .map(d=>d.id+' \u2014 '+[d.house,d.street,d.purok].filter(Boolean).join(' ')):[];
    const controls=[
      ...(hhs.length?[{n:'household',l:'Verified household (optional)',t:'select',o:hhs}]:[]),
      ...(dwellings.length?[{n:'dwelling',l:'Verified dwelling (optional)',t:'select',o:dwellings}]:[]),
      {n:'reason',l:'Review reason',t:'textarea',req:1,span:'all'},
      {n:'correct',l:'Record corrected housing answers',t:'check',span:'all'},
    ];
    const values={household:hhs.find(label=>H.chosen(label)===(prior?.household||visit.household)),
      dwelling:dwellings.find(label=>H.chosen(label)===(prior?.dwelling||visit.dwelling))};
    const m=X.modal({title:'Review reported housing',size:'lg',
      body:'<p class="muted">Confirm the source, record a correction, or link verified references for the visit date. Occupancy changes are recorded in Dwellings &amp; Occupancy.</p>'+
        '<div class="grid-form">'+H.fields(controls,values)+'</div><div id="housingCorrection" hidden>'+
        H.form(W.housingReportGroups,prior?.housing||visit.housing,'h_')+'</div><p data-issue role="alert" class="workflow-issue"></p>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveHousingReview">Save housing review</button>'});
    const correction=m.$('#housingCorrection');
    H.conditional(correction,W.housingReportFields,'h_');
    const choice=m.$('[name="correct"]');
    choice.onchange=()=>{correction.hidden=!choice.checked;};
    m.$('#saveHousingReview').onclick=()=>{try{
      const fields=H.extract(m.el);
      W.reviewHousing(visit.id,{household:H.chosen(fields.household),dwelling:H.chosen(fields.dwelling),reason:fields.reason,
        housing:fields.correct?H.extract(correction,'h_'):undefined});
      m.close();review(requestId);
    }catch(error){H.issue(m.el,error);}};
  }

  function documentReviewMarkup(item,state){
    if (!W.canViewDocuments()) return '';
    const document=item.supportingDocument;
    if (!document) return H.section('Supporting document','<p class="muted">No document on file. Verify through an authorized alternative when appropriate.</p>');
    const choices=document.status==='Under Review'?['Verified','Invalid','Replacement Required']:['Under Review'];
    return H.section('Supporting document',H.documentMetadata(document)+
      '<details class="workflow-member"><summary>Preview fictional sample</summary><p data-document-preview></p></details>'+
      (X.can('download-supporting-documents')?'<button class="btn sm" type="button" data-download-evidence>Download fictional sample</button>':'')+
      (W.canReviewDocuments(item,state)?'<div class="grid-form verification-method">'+H.fields([
        {n:'document_status',l:'Document decision',t:'select',o:choices},
        {n:'document_method',l:'Document verification method',t:'select',o:W.reviewMethods},
        {n:'document_findings',l:'Document findings',t:'textarea',span:'all'}
      ])+'</div><button class="btn sm" type="button" data-save-evidence="'+X.esc(document.status)+'" data-evidence-revision="'+document.history.length+'">Save document review</button>':'')+
      '<p data-document-issue role="alert" class="workflow-issue"></p>');
  }

  function review(id,initialMode){
    const state=W.read(),item=state.requests.find(r=>r.id===id);
    if(!item)return;
    activeModal?.close();
    const censusEncoding=item.source.channel==='Census'&&!W.isPublicRegistration(item)&&item.source.cycleId;
    const actionAllowed=allowed&&!W.isSelfReview(item)&&W.canViewDecisionNotes(item,state)&&(!censusEncoding||W.censusPermission('review'));
    const pending=item.status==='Pending Review'&&actionAllowed;
    const unavailable=W.isSelfReview(item)?'<p class="notice gold">Assign a different authorized reviewer for your own submission.</p>':
      allowed?'<p class="notice gold">Review requires the applicable source and restricted-information permissions.</p>':accessNote;
    const found=W.matches(item.values,D.residents);
    const pendingFound=W.pendingMatches(item.values,item.id,state);
    const exactOfficial=found.some(r=>W.verifiedIdentityMatch(r,item.values));
    const historical=W.historicalMigration(item);
    const mergeable=pendingFound.filter(row=>row.status==='Pending Review'&&!W.historicalMigration(row));
    const exactPending=pendingFound.some(row=>W.verifiedIdentityMatch(row.values,item.values));
    const linkable=found.filter(row=>W.hasVerifiedIdentity(row)&&W.verifiedIdentityMatch(row,item.values));
    const suggestedLink=linkable.length===1?linkable[0]:null;
    const visit=item.source.visit?state.visits.find(record=>record.id===item.source.visit):null;
    const online=W.isPublicRegistration(item);
    const cycle=W.censusCycles(state).find(row=>row.id===visit?.censusReceipt?.cycleId||row.year===visit?.year);
    const canReviewHousing=online||(!cycle||!cycle.versions.length&&!['Closed / Finalized','Archived'].includes(cycle.status));
    const groups=online?[...W.onlinePersonGroups,['Address & household',W.onlineAddressFields]]:W.staffHistoryGroups;
    const housingDecision=visit?.housingReviews?.at(-1);
    const housingSection=visit&&X.can('review-resident')&&X.can('census')
      ? H.section('Housing review',(housingDecision?H.kv([['Reviewed',housingDecision.date],['Household reference',housingDecision.household],['Dwelling reference',housingDecision.dwelling],['Review reason',housingDecision.reason]])+
        (housingDecision.housing?H.details(W.onlineHousingGroups,housingDecision.housing):''):'')+
        (visit.status==='Approved'&&canReviewHousing?'<button type="button" class="btn" id="reviewHousing">Review reported housing</button>':visit.status==='Approved'?'<p class="muted">Use controlled Census correction for finalized snapshots.</p>':'<p class="muted">Complete member review before reviewing housing.</p>')) : '';
    const photo=W.housePhotoForSubmission(item.id,state);
    const photoSection=photo?H.section('Household photo sample',H.kv([['Verified household link',photo.household],['Verified dwelling link',photo.dwelling]])+
      '<details><summary>View fictional dwelling sample</summary><img class="house-photo-preview" src="data:image/svg+xml,'+encodeURIComponent(W.sampleHousePhoto.content)+'" alt="Fictional dwelling sample"></details>'):'';
    const canViewNotes=W.canViewDecisionNotes(item,state);
    const history=item.history?.length?H.section('Review history','<ol class="list">'+item.history.map(event=>
      '<li class="list-item"><div><strong>'+H.value(event.action||event.status)+'</strong><br><small>'+
      H.value([event.at||event.date,event.reviewer].filter(Boolean).join(' \u00b7 '))+'</small>'+
      (canViewNotes&&event.reason?'<p>'+H.value(event.reason)+'</p>':'')+'</div></li>').join('')+'</ol>'):'';
    const trace=[['Merged with submission',item.mergedWith],['Earlier returned source',item.corrects],['Corrected source',item.resubmittedAs]]
      .filter(([,id])=>id).map(([title,id])=>'<button type="button" class="btn sm" data-open-submission="'+
        X.esc(id)+'">'+H.value(title)+': '+H.value(id)+'</button>').join('');
    const originalFields=groups.map(([n,fs])=>[n,fs.filter(f=>Object.hasOwn(item.values,f.n))]).filter(g=>g[1].length);
    const choices=[
      ['new','Approve as new resident',item.type!=='Update request'&&!historical],
      ['link','Link existing record',true],
      ['merge','Merge pending submissions',mergeable.length>0&&!historical]
    ].filter(a=>a[2]);
    let mode=initialMode&&choices.some(c=>c[0]===initialMode)?initialMode:historical||exactOfficial?'link':mergeable.length?'merge':found.length||exactPending||item.type==='Update request'?'link':'new';
    const matchSummary=(found.length||pendingFound.length)&&item.status==='Pending Review'?'<div class="notice gold"><div><strong>Possible duplicate detected</strong><p>'+found.length+' official '+(found.length===1?'record':'records')+' · '+pendingFound.length+' other pending '+(pendingFound.length===1?'submission':'submissions')+'. Compare the identity before making a decision.</p></div></div>':'';
    const verification=actionAllowed&&(pending||item.status==='On Hold')
      ? H.section('Verification checks','<p class="muted">Record the method and findings for each checked section. Identity and residency must be verified. A document decision is separate from resident approval.</p>'+
        H.verificationForm(item.reviewChecks)+'<button class="btn sm" type="button" data-save-checks>Save verification checks</button>'):'';
    const proofHistory=canViewNotes&&item.verificationHistory?.length
      ? H.section('Verification history',H.verificationHistory(item.verificationHistory)):'';
    const controls=pending?H.section('Review decision','<div class="workflow-actions review-modes" role="group" aria-label="Identity decision">'+choices.map(([key,label])=>'<button type="button" class="btn" data-mode="'+key+'" aria-pressed="false">'+label+'</button>').join('')+'</div><div id="decisionFields"></div>'+verification+'<div class="grid-form">'+H.fields([{n:'reason',l:'Review reason',t:'textarea',span:'all'}])+'</div><label class="check"><input type="checkbox" name="verified"><span>I verified the identity and supporting source(s).</span></label><label class="check" id="distinctCheck" hidden><input type="checkbox" name="distinct"><span>I checked the other possible matches and confirmed they are different people. I recorded the reason.</span></label><label class="check"><input type="checkbox" name="confirmed"><span>Confirm this review decision</span></label><p class="workflow-issue" data-issue role="alert"></p>'):
      (item.status==='Pending Review'?unavailable:H.section('Review result',H.kv([['Reviewer',item.reviewer],['Reviewed',item.reviewed],['Reason',canViewNotes?item.reason:undefined],['Linked resident',item.residentId],['ID at approval',item.reviewedResidentId]])+trace+'<p class="workflow-issue" data-issue role="alert"></p>')+verification);
    const m=X.modal({title:U.fullName(item.values),sub:X.esc(item.id),size:'lg',body:'<div class="workflow-stack">'+X.badge(item.status)+matchSummary+controls+'<div id="documentReview">'+documentReviewMarkup(item,state)+'</div>'+photoSection+proofHistory+
      H.section('Possible matching official records',found.length?'<div class="list">'+found.slice(0,20).map(r=>'<div class="list-item"><span class="body">'+H.residentLink(r)+'<br><small>'+H.value(r.id+' \u00b7 '+r.dob+' \u00b7 '+r.purok+' \u00b7 '+r.status)+'</small></span></div>').join('')+'</div>':'<p class="muted">No suggested official matches. Search existing records if identity details have changed.</p>')+
      H.section('Other pending submissions',pendingFound.length?'<div class="list">'+pendingFound.slice(0,20).map(r=>'<div class="list-item"><span class="body">'+H.value(U.fullName(r.values))+'<br><small>'+H.value(description(r)+' · '+r.id)+'</small></span><button class="btn sm" data-open-submission="'+X.esc(r.id)+'">View submission</button></div>').join('')+'</div>':'<p class="muted">No suggested pending matches.</p>')+
      H.section('Original submission',H.kv([['Source',collection(item)],['Request type',item.type],['Census year',item.source.year],...(visit?.housingMode?[['Housing response',W.housingModeLabels[visit.housingMode]]]:[]),['Group reference',item.group],['Date received',item.submitted],['Source reference',item.source.reference],['Source record ID',item.source.sourceRecord],['Legacy source type',item.source.kind],['Legacy source year',item.source.kind?item.source.year:undefined],['Legacy source date',item.source.date],...W.migrationReferences.map(f=>[f.l,item.source.relatedReferences?.[f.n]]),['Requested change',item.requestedChange]])+H.details(originalFields,item.values)+(item.source.raw&&canViewNotes?'<details class="workflow-member"><summary>Original mapped source values</summary>'+H.kv([...W.migrationDates,...W.migrationReferences,...W.staffFields.filter(W.canField)].filter(f=>Object.hasOwn(item.source.raw,f.n)).map(f=>[f.l,item.source.raw[f.n]]))+'</details>':'')+(visit&&online?H.details([['Submitted household address',W.registrationAddressFields(item.type)]],visit.address||{}):'')+(visit?H.details(online?W.onlineHousingGroups:W.housingGroups,visit.housing):'')+(visit&&cycle&&X.can('census')?'<a class="btn" href="census.html#'+encodeURIComponent(visit.id)+'">Open Census source'+(visit.censusReceipt?' for eligibility review':'')+'</a>':''))+housingSection+history+'</div>',
      foot:pending?'<button class="btn" data-close>Cancel</button><button class="btn" data-decision="Needs Correction">Request correction</button><button class="btn" data-decision="On Hold">Hold for further verification</button><button class="btn danger" data-decision="Rejected">Reject</button><button class="btn primary" id="approve" data-decision="Approved">Approve</button>':item.status==='Needs Correction'&&actionAllowed&&!item.resubmittedAs?'<button class="btn" id="linkCorrection">Link corrected source</button><button class="btn primary" id="reopen">Reopen for review</button>':item.status==='On Hold'&&actionAllowed?'<button class="btn" data-close>Close</button><button class="btn primary" id="reopen">Resume review</button>':item.residentId?'<a class="btn primary" href="residents.html#'+encodeURIComponent(item.residentId)+'">Open resident profile</a>':'<button class="btn" data-close>Close</button>'});
    activeModal=m;
    m.$('#reviewHousing')?.addEventListener('click',()=>{m.close();reviewHousing(visit,item.id);});
    function showError(err){H.issue(m.el,err);m.$('[data-issue]')?.scrollIntoView({block:'nearest'});}
    const label=r=>r.id+' — '+description(r);
    const candidates=mergeable.filter(row=>W.verifiedIdentityMatch(item.values,row.values)).slice(0,40);
    const pendingChoices=candidates.map(label);
    function compare(){
      const root=m.$('#comparison'),v=X.formData(m.el);if(!root)return;
      const target=U.byId[H.chosen(v.target)];
      if(mode==='link'){
        m.$('#approve').disabled=!target;
        if(target&&W.migrationLinkOnly(item,target)) {root.innerHTML='<p class="muted">Link this source for history. Current official answers and life status remain unchanged.</p>';return;}
        root.innerHTML=!target?'<p class="muted">Select a verified resident to compare. Complete verification in Resident Records before linking a pending record.</p>':'<h3>Compare incoming and current values</h3><p class="small muted">Select verified changes. Blank fields preserve saved answers unless you explicitly clear the saved selections.</p><table class="t workflow-compare"><thead><tr><th>Field</th><th>Current</th><th>Incoming</th><th>Apply</th></tr></thead><tbody>'+W.staffFields.filter(W.canField).filter(f=>Object.hasOwn(item.values,f.n)||item.type==='Update request').map(f=>{
          const current=W.fromRecord(target)[f.n],incoming=item.values[f.n];
          const printed=(value,record)=>H.value(f.t==='multi'?W.selections(value).join(', '):W.displayField(f,record));
          const update=item.type==='Update request';
          const correction=update&&f.n==='voter'
            ? H.fields([{...f,n:'fix_voter',l:'Correction for '+f.l}],{fix_voter:incoming})
            : update?'<input class="input" aria-label="Verified correction for '+X.esc(f.l)+'" name="fix_'+f.n+'" value="'+X.esc(incoming??'')+'">':printed(incoming,item.values);
          const apply=update||incoming&&String(current??'')!==incoming
            ? '<label class="check"><input type="checkbox" data-field="'+f.n+'" aria-label="Apply '+X.esc(f.l)+'"><span>Apply</span></label>' : '—';
          const clear=update&&f.t==='multi'&&current
            ? '<label class="check"><input type="checkbox" data-clear="'+f.n+'" aria-label="Clear '+X.esc(f.l)+'"><span>Clear saved</span></label>' : '';
          return '<tr><td>'+H.value(f.l)+'</td><td>'+printed(current,target)+'</td><td>'+correction+'</td><td>'+apply+clear+'</td></tr>';
        }).join('')+'</tbody></table>';
      }else if(mode==='merge'){
        const other=mergeable.find(r=>r.id===H.chosen(v.other));
        if(!other){m.$('#approve').disabled=true;root.innerHTML='<p class="muted">Select another pending submission.</p>';return;}
        const primary=item.type==='Update request'?other:item,secondary=primary===item?other:item;
        const comparable=W.verifiedIdentityMatch(primary.values,secondary.values)&&primary.type!=='Update request';
        const blocked=exactOfficial||!comparable;
        m.$('#approve').disabled=blocked;
        const fields=W.staffFields.filter(W.canField).filter(f=>primary.values[f.n]||secondary.values[f.n]||f.req);
        const otherVisit=other.source.visit?state.visits.find(v=>v.id===other.source.visit):null;
        root.innerHTML=(exactOfficial?'<div class="notice gold">An official resident already matches. Choose Link existing record for each submission.</div>':!comparable?'<div class="notice gold">The names and birth date must match, and at least one source must be a registration, census or legacy entry. If identity details conflict, verify the source and request correction.</div>':'')+
        '<div class="workflow-stack"><div>'+H.kv([['Primary submission',description(primary)],['Primary reference',primary.id],['Other submission',description(secondary)],['Other reference',secondary.id]])+'</div><p class="small muted">One verified Resident ID will be created. The primary answers are used by default. Tick a nonblank value in the other submission only when you have verified it. Both original forms and census snapshots remain unchanged.</p><table class="t workflow-compare"><thead><tr><th>Field</th><th>Primary</th><th>Other submission</th><th>Use other</th></tr></thead><tbody>'+fields.map(f=>{
          const a=primary.values[f.n],b=secondary.values[f.n],different=String(a??'')!==String(b??'');
          return '<tr><td>'+H.value(f.l)+(a&&b&&different?'<small class="review-difference">Different values</small>':'')+'</td><td>'+H.value(f.t==='multi'?W.selections(a).join(', '):W.displayField(f,primary.values))+'</td><td>'+H.value(f.t==='multi'?W.selections(b).join(', '):W.displayField(f,secondary.values))+'</td><td>'+(different&&b&&!blocked?'<input type="checkbox" data-field="'+f.n+'" aria-label="Use other '+X.esc(f.l)+'">':'—')+'</td></tr>';
        }).join('')+'</tbody></table><details class="workflow-member"><summary>View other submission’s original answers</summary>'+H.details(W.isPublicRegistration(other)?[...W.onlinePersonGroups,['Address & household',W.onlineAddressFields]]:W.staffHistoryGroups,other.values)+(otherVisit?H.details(W.isPublicRegistration(other)?W.onlineHousingGroups:W.housingGroups,otherVisit.housing):'')+'</details><p class="muted">Record verification for both sources before merging.</p>'+H.verificationForm(other.reviewChecks,'other_verification_')+'</div>';
      }
    }
    function drawMode(){
      const root=m.$('#decisionFields');if(!root)return;
      m.$$('[data-mode]').forEach(b=>{b.classList.toggle('primary',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});
      const approve=m.$('#approve');approve.disabled=false;
      approve.textContent=mode==='merge'?'Merge & approve both':mode==='link'?'Link & approve':'Approve new resident';
      m.$('#distinctCheck').hidden=mode==='link'||(mode==='merge'?!found.length:!found.length&&!pendingFound.length);
      m.$('[name="distinct"]').checked=false;m.$('[name="verified"]').checked=false;
      root.innerHTML=mode==='link'?'<div class="grid-form">'+H.fields([{n:'target',l:'Existing resident (search by name or ID)',t:'select',o:linkable.map(r=>H.label(r.id)),span:'all',req:1}],{target:H.label(suggestedLink?.id)})+'</div><div id="comparison"></div>':
        mode==='merge'?'<div class="grid-form">'+H.fields([{n:'other',l:'Compare with pending submission',t:'select',o:pendingChoices,span:'all',req:1}],{other:pendingChoices[0]})+'</div><div id="comparison"></div>':
        '<p class="small muted">Create a new identity only if this person is not already represented in any matching record or submission. If two pending entries are for the same person, choose Merge pending submissions.</p>';
      compare();
      if(mode==='new'&&(exactOfficial||exactPending))approve.disabled=true;
      X.paint();
    }
    m.el.addEventListener('change',e=>{if(['target','other'].includes(e.target.name)){m.$('[name="verified"]').checked=false;compare();}});
    drawMode();
    if(['Needs Correction','On Hold'].includes(item.status)&&actionAllowed&&!item.resubmittedAs){
      for(const [selector,title,save] of [
        ['#reopen',item.status==='On Hold'?'Resume held submission':'Reopen returned submission',values=>W.reopen(item.id,values.reason)],
        ['#linkCorrection','Link a corrected source',values=>W.linkCorrection(item.id,values.replacement,values.reason,values.verified)]
      ]) m.$(selector)?.addEventListener('click',()=>{
        m.close();
        activeModal=null;
        const form=X.modal({title,size:'sm',body:'<div class="grid-form">'+H.fields([
          ...(selector==='#linkCorrection'?[{n:'replacement',l:'Pending correction reference',req:1},{n:'verified',l:'I verified that both references describe the same applicant.',t:'check'}]:[]),
          {n:'reason',l:'Review reason',t:'textarea',req:1}])+
          '</div><p data-issue role="alert" class="workflow-issue"></p>',
          foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveReview">Save</button>'});
        form.$('#saveReview').onclick=()=>{try{
          save(H.extract(form.el));form.close();render();review(item.id);
        }catch(error){H.issue(form.el,error);}};
      });
    }
    function paintDocument(){
      const preview=m.$('[data-document-preview]');
      if(preview){
        const sample=W.supportingSampleForSubmission(item.id);
        if(sample===W.sampleNationalId)preview.innerHTML=H.sampleImage(sample,'Fictional National ID sample');
        else preview.textContent=sample?.content||'';
      }
      X.paint();
    }
    paintDocument();
    m.el.addEventListener('click',e=>{
      const check=e.target.closest('[data-check-status]');
      if(check){H.selectVerification(check);return;}
      const saveChecks=e.target.closest('[data-save-checks]');
      if(saveChecks){
        try{
          const values=X.formData(m.el);
          W.saveReviewChecks(item.id,H.verificationValues(values),['Update request','Legacy record'].includes(item.type)?H.chosen(values.target):'');
          m.$('[data-issue]').textContent='Verification checks saved.';
        }catch(error){showError(error);}
        return;
      }
      const saveDocument=e.target.closest('[data-save-evidence]');
      if(saveDocument){
        const values=X.formData(m.el);
        try{
          W.reviewSupportingDocument(item.id,{status:values.document_status,method:values.document_method,
            findings:values.document_findings,expectedStatus:saveDocument.dataset.saveEvidence,expectedRevision:Number(saveDocument.dataset.evidenceRevision)});
          const latest=W.read();
          m.$('#documentReview').innerHTML=documentReviewMarkup(latest.requests.find(row=>row.id===item.id),latest);
          paintDocument();
          (m.$('[data-save-evidence]')||m.$('#documentReview summary'))?.focus();
        }catch(error){m.$('[data-document-issue]').textContent=error.message;}
        return;
      }
      if(e.target.closest('[data-download-evidence]')){
        try{H.downloadSample(W.downloadSupportingDocument(item.id));}
        catch(error){m.$('[data-document-issue]').textContent=error.message;}
        return;
      }
      const open=e.target.closest('[data-open-submission]');if(open){review(open.dataset.openSubmission);return;}
      const selection=e.target.closest('[data-mode]');if(selection){mode=selection.dataset.mode;H.issue(m.el,'');drawMode();return;}
      const b=e.target.closest('[data-decision]');if(!b)return;
      const v=X.formData(m.el),selected=m.$$('[data-field]:checked').map(x=>x.dataset.field);
      const cleared=m.$$('[data-clear]:checked').map(x=>x.dataset.clear);
      try{
        if(b.dataset.decision==='Approved'&&mode==='merge'){
          W.mergePending(item.id,H.chosen(v.other),{...v,selected,checks:H.verificationValues(v),otherChecks:H.verificationValues(v,'other_verification_')});
          X.toast('Both submissions approved','One resident identity created. Original submissions retained.');
        }else{
          W.decide(item.id,b.dataset.decision,{mode,target:H.chosen(v.target),selected,cleared,corrections:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith('fix_')).map(([k,val])=>[k.slice(4),val])),reason:v.reason,verified:v.verified,distinct:v.distinct,confirmed:v.confirmed,checks:H.verificationValues(v)});
          X.toast('Review recorded',b.dataset.decision);
        }
        W.applyRecords();m.close();activeModal=null;render();
      }catch(err){showError(err);}
    });
  }
  render();
  const openHash=()=>{
    let reference;
    try {reference=decodeURIComponent(location.hash.slice(1));} catch {return;}
    const [id,mode]=reference.split('/');
    if(id)review(id,mode);
  };
  window.addEventListener('hashchange',openHash);openHash();
})();

