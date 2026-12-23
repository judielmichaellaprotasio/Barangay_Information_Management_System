(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const batch=new URLSearchParams(location.search).get('batch');
  const allowed=X.can('review-resident');
  const page=X.shell({page:'submissions',title:'Resident Submissions',crumbs:['Resident Management','Resident Submissions'],actions:'<a class="btn" href="register.html">Public form</a><a class="btn" href="residents.html">Resident records</a>'+(X.can('duplicates')?'<a class="btn" href="duplicates.html">Duplicate Review</a>':'')+
    (W.canRecoverRequest('resident')?'<button class="btn" data-request-recovery>Request recovery</button>':'')});
  if(!page)return;
  document.querySelector('[data-request-recovery]')?.addEventListener('click',()=>H.openRequestRecovery('resident'));
  const statuses=['Pending Review','Under Review','Awaiting Secretary Approval','Partially Approved','Held or referred',
    'Needs Correction','Resubmitted','On Hold','Approved','Resolved with partial approval','Rejected'];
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
  const tbl=X.table(mount,{rows,onScope:drawCounts,returnState:"submissions",summaryFilters:true,emptyTitle:'No resident submissions',
    dateRange:{k:'submitted',label:'Date received'},sort:'submitted',dir:-1,searchDelay:100,
    sortChoices:[['submitted',-1,'Newest first'],['submitted',1,'Oldest first'],['name',1,'Resident name A to Z'],['name',-1,'Resident name Z to A'],['purok',1,'Purok A to Z'],['purok',-1,'Purok Z to A'],['status',1,'Status A to Z'],['status',-1,'Status Z to A']],keys:['name','id','group','type','purok','collection'],ph:'Search name, group or reference',tabs:{k:'status',o:statuses},filters:[{k:'type',l:'Request type',o:[...W.requestTypes,'Staff entry','Legacy record','Census record']},{k:'purok',l:'Purok',o:D.PUROKS},{k:'collection',l:'Intake channel',o:['Public registration','Online census','Staff census','Public form','Staff entry','Migration']},{k:'reviewNeed',l:'Review requirement',o:['Verification','Secretary review','Referral','Possible duplicate']}],cols:[
    {k:'name',l:'Resident',lead:true,r:r=>X.person(r.name,description(r)+' \u00b7 '+r.id)},
    {k:'purok',l:'Purok'},{k:'submitted',l:'Received'},{k:'status',l:'Status',r:r=>X.badge(r.status)},
    {k:'match',l:'Review',sort:false,r:r=>'<div class="review-cell">'+(W.decisionQueue({...r,status:r.canonicalStatus})&&r.match?warning+'<small>'+r.match+' possible '+(r.match===1?'match':'matches')+'</small>':'')+'<button type="button" class="btn sm '+(r.canonicalStatus==='Pending Review'&&allowed?'primary':'')+'" data-review="'+X.esc(r.id)+'">'+(r.canonicalStatus==='Pending Review'&&allowed?'Review':'View details')+'</button></div>'}
  ],onRow:r=>review(r.id)});
  mount.addEventListener('click',e=>{const b=e.target.closest('[data-review]');if(b)review(b.dataset.review);});
  function render(){
    const state=W.read();
    const asOf=W.philippineToday();
    const authorized=state.requests.filter(row=>X.canIdentifyResident(row.values,false,asOf)&&
      X.canIdentifyResident(W.reviewItem(row).values,false,asOf));
    const findResidents=W.matchIndex(D.residents.filter(row=>X.canIdentifyResident(row,false,asOf)));
    const findPending = W.matchIndex(authorized.filter(W.decisionQueue),row=>row.values);
    rows.length = 0;
    for (const row of authorized) {
      if(batch&&row.source.batch!==batch)continue;
      const match = W.decisionQueue(row) ? findResidents.count(row.values) +
        findPending.count(row.values)-W.matches(row.values,[row.values]).length : 0;
      const effective=W.reviewItem(row);
      const reviewNeed=!W.decisionQueue(row)?'':Object.values(row.fieldDecisions||{}).some(field=>field.outcome==='Referred')?'Referral':
        W.requiresSecretaryReview(row)?'Secretary review':match?'Possible duplicate':'Verification';
      rows.push({...row,canonicalStatus:row.status,status:W.reviewProgress(row),collection:collection(row),
        name:U.fullName(effective.values),purok:effective.values.purok,match,reviewNeed});
    }
    const flagged=rows.filter(r=>r.canonicalStatus==='Pending Review'&&r.match).length;
    page.querySelector('#duplicateSummary').innerHTML=flagged?'<div class="notice gold"><div><strong>'+flagged+' pending '+(flagged===1?'submission needs':'submissions need')+' duplicate review.</strong><p>Compare the matching submissions or official records before approving. No record is merged automatically.</p></div></div>':'';
    tbl.set(rows);
  }
  let activeModal;

  function reviewHousing(visit,requestId){
    const prior=visit.housingReviews?.at(-1);
    const hhs=X.can('households')?D.households.map(h=>h.id+(X.canIdentifyResident(U.byId[h.head])?' \u2014 '+h.headName:'')):[];
    const dwellings=X.can('properties')?D.properties.filter(d=>d.purok===visit.address.purok)
      .map(d=>d.id+' \u2014 '+[d.house,d.street,d.purok].filter(Boolean).join(' ')):[];
    const controls=[
      ...(hhs.length?[{n:'household',l:'Verified household (optional)',t:'select',o:hhs}]:[]),
      ...(dwellings.length?[{n:'dwelling',l:'Verified dwelling (optional)',t:'select',o:dwellings}]:[]),
      {n:'reason',l:'Review reason',t:'textarea',req:1,span:'all'},
      {n:'correct',l:'Record corrected housing answers',t:'check',span:'all'},
    ];
    const values={household:hhs.find(label=>H.chosen(label)===(prior?.household??visit.household)),
      dwelling:dwellings.find(label=>H.chosen(label)===(prior?.dwelling??visit.dwelling))};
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
      const links=Object.fromEntries(['household','dwelling'].filter(name=>Object.hasOwn(fields,name)&&fields[name]!==String(values[name]??'')).
        map(name=>[name,H.chosen(fields[name])]));
      W.reviewHousing(visit.id,{...links,expectedReviewCount:visit.housingReviews?.length??0,reason:fields.reason,
        housing:fields.correct?H.extract(correction,'h_'):undefined});
      m.close();review(requestId);
    }catch(error){H.issue(m.el,error);}};
  }

  function reviewHouseholdIdentification(visit,requestId){
    const expectedReviewCount=visit.householdClaimReviews?.length||0;
    const candidates=W.householdCandidates(visit);
    const heads=W.householdClaim(visit).heads.filter(member=>X.canIdentifyResident(member)&&W.isAdult(member.dob));
    const labels=Object.fromEntries(heads.map(member=>[member.draftMemberId,U.fullName(member)]));
    const previous=visit.householdClaimReviews?.at(-1)||{};
    const defs=[{n:'outcome',l:'Household verification',t:'select',o:['Confirmed existing','Proposed new','Unresolved'],req:true},
      {n:'household',l:'Verified household reference',t:'select',o:candidates.map(row=>row.id),
        labels:Object.fromEntries(candidates.map(row=>[row.id,row.id+' · '+row.purok+
          (row.referenceMatch?' · reported reference':row.addressMatch?' · reported address':row.headMatch?' · reported head':'')])),
        when:['outcome','Confirmed existing'],req:true},
      {n:'head',l:'Verified reported head claim (optional)',t:'select',o:Object.keys(labels),labels},
      {n:'reason',l:'Verification reason',t:'textarea',req:true,span:'all'}];
    const m=X.modal({title:'Review household identification',body:'<div class="grid-form">'+H.fields(defs,previous)+
      '</div><p class="muted">This records the source decision. Use Household Records to link verified residents and assign a current head.</p><p data-issue role="alert"></p>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveClaim">Save decision</button>'});
    H.conditional(m.el,defs);
    m.$('#saveClaim').onclick=()=>{try{
      W.reviewHouseholdClaim(visit.id,{...H.extract(m.el),expectedReviewCount});
      m.close();review(requestId);
    }catch(error){H.issue(m.el,error);}};
  }

  function documentReviewMarkup(item,state,entries=W.submissionEvidence(item.id,state)){
    if(!W.canViewDocuments())return '';
    if(!entries.length)return H.section('Supporting Documents and Pictures','<p class="muted">No documents are available for this submission. Staff can verify through an authorized alternative.</p>');
    const downloadable=new Set(X.can('download-supporting-documents')?
      W.submissionEvidence(item.id,state,true).map(entry=>entry.document.id):[]);
    return H.section('Supporting Documents and Pictures',entries.map(({document,owner,scope,reviewable},index)=>{
      const choices=document.status==='Under Review'?['Verified','Invalid','Replacement Required']:['Under Review'];
      const previewState=document.sample==='none'?'No file submitted':document.sample==='missing'?'Attachment unavailable':
        document.sample&&!['pdf','national-id','house-photo'].includes(document.sample)?'Unsupported file type':'Document available';
      return '<section class="workflow-member workflow-stack" data-document-card="'+X.esc(document.id)+'"><h4>'+H.value(document.type)+'</h4>'+
        H.kv([['Belongs to',owner],['Purpose',scope==='dwelling'?'Reported dwelling':W.evidencePurpose(document.type)],
          ['File',previewState]])+H.documentMetadata({...document,status:document.status||(scope==='dwelling'?'For review':'Pending Verification')},{readableDates:true})+
        '<div class="workflow-actions">'+(previewState==='Document available'?'<button class="btn sm" type="button" data-preview-evidence>View sample</button>'+
          (downloadable.has(document.id)?'<button class="btn sm" type="button" data-download-evidence>Download sample</button>':''):'')+
        (pendingAttachmentCorrection(document)&&item.status==='Pending Review'?'<button class="btn sm" type="button" data-evidence-correction>Open submission decision</button>':'')+'</div>'+
        (reviewable?'<details><summary>Review document</summary><div class="grid-form verification-method">'+H.fields([
          {n:'status',l:'Document decision',t:'select',o:choices},
          {n:'method',l:'Document verification method',t:'select',o:W.reviewMethods},
          {n:'findings',l:'Document findings',t:'textarea',span:'all'}
        ],{},'evidence_'+index+'_')+'</div><button class="btn sm" type="button" data-save-evidence="'+X.esc(document.status)+
          '" data-evidence-prefix="evidence_'+index+'_" data-evidence-revision="'+(document.history?.length||0)+'">Save document review</button></details>':'')+
        '<p data-document-issue role="alert" class="workflow-issue"></p></section>';
    }).join(''));
  }
  const pendingAttachmentCorrection=document=>['Invalid','Replacement Required'].includes(document.status);

  const correctionCategories={
    'Personal Information':/personal|identity|special population/i,
    'Contact Information':/contact/i,
    'Residency and Address':/address|residen/i,
    'Household and Family Information':/household|family relation/i,
    'Education and Employment':/education|employment/i,
    'Occupation and Livelihood':/occupation|livelihood|farming|business/i,
    'Health and Disability Information':/health|disability/i,
    'Government and Social Programs':/program|social/i,
    'Housing and Facilities':/housing|rental|facilit/i,
    'Submitter or Representative Information':/submitter|representative/i
  };
  function correctionCategory(field){
    if(['religion','religionOther','ip','tribe','tribeOther'].includes(field.n))return 'Demographic Information';
    if(/^(?:contact|email|mobile|alternativeContact)/i.test(field.n))return 'Contact Information';
    if(W.relationshipProposalFields.some(entry=>entry.n===field.n))return 'Household and Family Information';
    if(['occupation','occupations','occupationOther'].includes(field.n))return 'Occupation and Livelihood';
    if(['pwd','pwdStatus','disability','disabilityOther','healthStatus'].includes(field.n))return 'Health and Disability Information';
    const group=W.staffGroups.find(([,fields])=>fields.some(entry=>entry.n===field.n))?.[0]||'';
    return Object.keys(correctionCategories).find(name=>correctionCategories[name].test(group))||'Other Applicable Information';
  }
  // Presentation preview for already scoped fields. The private workflow still validates every requested edit.
  function onlineFieldNames(fields){
    const eligible=new Set(W.staffFields.filter(field=>!field.restricted&&field.t!=='check').map(field=>field.n));
    return fields.filter(name=>eligible.has(name));
  }
  function groupedFields(fields){
    const categories=new Map(),seen=new Set();
    for(const field of fields){
      if(seen.has(field.n))continue;
      seen.add(field.n);
      const category=correctionCategory(field);
      if(!categories.has(category))categories.set(category,[]);
      categories.get(category).push(field);
    }
    return categories;
  }
  function fieldCheckbox(attribute,value,label){
    return '<label class="check" style="align-items:center;min-height:32px;padding-block:4px;overflow-wrap:anywhere">'+
      '<input type="checkbox" '+attribute+'="'+X.esc(value)+'" data-correction-label="'+X.esc(label)+'"><span>'+H.value(label)+'</span></label>';
  }
  function categoryControls(categories,attribute,{counts=false}={}){
    return [...categories].map(([category,fields])=>'<details data-field-category><summary>'+
      H.value(category)+(counts?' <small class="muted">(<span data-category-count>0</span> selected)</small>':'')+
      '</summary><div style="padding-inline-start:8px">'+fields.map(field=>fieldCheckbox(attribute,field.n,field.l)).join('')+'</div></details>'
    ).join('');
  }
  function correctionSelection(rows,visit,requestId){
    return '<p class="muted">Select the affected fields for each resident. Online corrections use private request tracking. '+
      'For protected identity or representative authority, staff must check the applicable proof. Shared dwelling records and supporting files are handled at the barangay hall.</p>'+
      '<div data-correction-summary class="workflow-stack"><h4>Selected corrections</h4>'+
      '<p data-selection-count role="status">No fields selected.</p><div data-selection-items></div></div>'+
      rows.map(row=>{
        const topics=W.officeCorrectionTopics.filter(topic=>
            topic==='Shared dwelling information'?row.id===requestId&&visit?.housingMode==='report':
            topic==='Supporting documents'?W.canViewDocuments():true);
        return '<fieldset class="workflow-member" data-correction-subject="'+X.esc(row.id)+'"><legend>'+
          H.value(U.fullName(row.values))+'</legend>'+categoryControls(groupedFields(W.correctionFields(row)),'data-correction-field',{counts:true})+
          '<details data-field-category><summary>Office-assisted topics <small class="muted">(<span data-category-count>0</span> selected)</small></summary>'+
          '<div style="padding-inline-start:8px">'+topics.map(topic=>fieldCheckbox('data-office-topic',topic,topic)).join('')+'</div></details></fieldset>';
      }).join('');
  }

  function evidenceAvailabilityMarkup(item,visit,documents){
    const entries=documents.filter(entry=>entry.scope!=='dwelling');
    const represented=new Set(entries.map(({scope,document})=>scope+'|'+document.type));
    const statuses=entries.map(({document,scope})=>H.kv([
      ['Owner',scope==='household'?'Household':'This resident'],['Purpose',W.evidencePurpose(document.type)],['Reported type',document.type],
      ['Availability',document.sample==='none'?'Declaration saved — no file attached':
        document.sample==='missing'?'Attachment unavailable':'File attached'],
      ['Verification status',document.status||'Pending Verification']
    ]));
    if(W.canViewDocuments()){
      const availability={'Waiting or not yet issued':'To be presented later',
        'No document available':'No supporting documents provided',Available:'Declared available'};
      for(const entry of visit?.evidenceDeclarations||[]){
        const household=entry.owner==='household';
        if(!household&&visit.memberIds[entry.owner]!==item.id)continue;
        if(represented.has((household?'household':'member')+'|'+entry.type))continue;
        statuses.push(H.kv([['Owner',household?'Household':'This resident'],
          ['Availability',availability[entry.availability]||entry.availability],
          ['Purpose',entry.purpose],['Reported type',entry.type]]));
      }
    }
    return statuses.length?H.section('Reported evidence availability',statuses.join('')):'';
  }

  function review(id,initialMode){
    const state=W.read(),original=state.requests.find(r=>r.id===id);
    if(!original||!X.canIdentifyResident(original.values))return;
    const item=W.reviewItem(original);
    if(!X.canIdentifyResident(item.values))return;
    if(activeModal?.requestClose){
      activeModal.requestClose(()=>review(id,initialMode));
      return;
    }
    activeModal?.close();
    const proposal=item.source.updateProposal;
    const secretaryRequired=W.requiresSecretaryReview(item);
    const fieldOpen=name=>!['Applied','Verified separately','Rejected','Needs Correction','On Hold','Referred'].includes(item.fieldDecisions?.[name]?.outcome);
    const fieldAllowed=name=>X.role==='secretary'||!W.sensitiveDecision(item,name);
    const censusEncoding=item.source.channel==='Census'&&!W.isPublicRegistration(item)&&item.source.cycleId;
    const actionAllowed=allowed&&!W.isSelfReview(item)&&W.canViewDecisionNotes(item,state)&&(!censusEncoding||W.censusPermission('review'));
    const pending=item.status==='Pending Review'&&actionAllowed&&!item.resubmittedAs;
    const unavailable=W.isSelfReview(item)?'<p class="notice gold">Assign a different authorized reviewer for your own submission.</p>':
      allowed?'<p class="notice gold">Review requires the applicable source and restricted-information permissions.</p>':accessNote;
    const matchValues=item.linkedIdentity||item.values;
    const allOfficial=W.matches(matchValues,D.residents);
    const found=allOfficial.filter(row=>X.canIdentifyResident(row));
    const allPending=W.pendingMatches(matchValues,item.id,state);
    const pendingFound=allPending.filter(row=>X.canIdentifyResident(row.values));
    const protectedMatches=found.length<allOfficial.length||pendingFound.length<allPending.length;
    const exactOfficial=allOfficial.some(r=>W.verifiedIdentityMatch(r,matchValues));
    const historical=W.historicalMigration(item);
    const mergeable=pendingFound.filter(W.mayMergePending);
    const exactPending=allPending.some(row=>W.verifiedIdentityMatch(row.values,item.values));
    const linkable=found.filter(row=>W.hasVerifiedIdentity(row)&&W.verifiedIdentityMatch(row,matchValues));
    const suggestedLink=linkable.length===1?linkable[0]:null;
    const visit=item.source.visit?state.visits.find(record=>record.id===item.source.visit):null;
    const online=W.isPublicRegistration(item);
    const cycle=W.censusCycles(state).find(row=>row.id===visit?.censusReceipt?.cycleId||row.year===visit?.year);
    const canReviewHousing=online||(!cycle||!cycle.versions.length&&!['Closed / Finalized','Archived'].includes(cycle.status));
    const groups=online?[...W.onlinePersonGroups,['Address & household',W.onlineAddressFields]]:W.staffHistoryGroups;
    const housingDecision=visit?.housingReviews?.at(-1);
    const housingSection=visit&&(!proposal||proposal.categories.includes('Housing'))&&X.can('review-resident')&&X.can('census')
      ? H.section('Housing review',(housingDecision?H.kv([['Reviewed',housingDecision.date],['Household reference',housingDecision.household],['Dwelling reference',housingDecision.dwelling],['Review reason',housingDecision.reason]])+
        (housingDecision.housing?H.details(W.onlineHousingGroups,housingDecision.housing):''):'')+
        ((visit.status==='Approved'||item.fieldDecisions?.housing?.outcome==='Referred')&&canReviewHousing?
          '<button type="button" class="btn" id="reviewHousing">Review reported housing</button>':visit.status==='Approved'?
          '<p class="muted">Use controlled Census correction for finalized snapshots.</p>':'<p class="muted">Complete member review before reviewing housing.</p>')) : '';
    const canViewNotes=W.canViewDecisionNotes(item,state);
    const canReviewClaim=visit?.collection==='Public registration'&&canViewNotes&&X.can('households')&&
      visit.members.every(member=>X.canIdentifyResident(member));
    const claim=canReviewClaim?W.householdClaim(visit):null;
    const householdReview=claim&&(claim.clue||claim.heads.length)?H.section('Reported household',
      H.kv([['Already registered',claim.clue?.answer],['Reported reference',claim.clue?.reference],
        ['Reported head',claim.clue?.headName],['Head claims',claim.conflicting?'Conflicting claims':claim.heads.length],
        ['Proposed family groups',[...new Set(visit.members.map(member=>member.proposedFamily).filter(Boolean))].join(', ')],
        ['Latest review',visit.householdClaimReviews?.at(-1)?.outcome]])+
      '<button type="button" class="btn" id="reviewClaim">Review household identification</button>'):'';
    const submitter=item.source.submitter;
    const authorisedSourceDetails=canViewNotes&&submitter?H.section('Reported submitter',H.kv([
      ['Submitting as',W.submitterRoles[submitter.role]],['Name',submitter.name],
      ['Relationship to resident',submitter.relationship],
      ['Submitter’s email for this request',submitter.email],
      ['Authority',item.authorityVerification?'Verified by '+item.authorityVerification.reviewer:
        submitter.authorityDeclared?'Declared by submitter':'Self-reported']
    ])):'';
    const authorisedContactDetails=canViewNotes&&item.source.contactEmail?H.section('Reported contact details',
      H.kv([['Contact person’s email for this request',item.source.contactEmail]])):'';
    const proposalFields=proposal?[...W.staffFields,...W.relationshipProposalFields].filter(field=>W.canField(field)&&
      (Object.hasOwn(proposal.values,field.n)||proposal.clearFields.includes(field.n))):[];
    const proposalSection=proposal&&canViewNotes?H.section('Proposed information changes',
      H.kv([['Update categories',proposal.categories.join(', ')],['Reported resident reference',proposal.residentReference],
        ['Approval route',proposal.route]])+H.kv(proposalFields.map(field=>[field.l,
          proposal.clearFields.includes(field.n)?'Clear requested':W.displayField(field,proposal.values)]))):'';
    const sourceFlags=canViewNotes&&item.source.eligibilityReview?.length?H.section('Historical eligibility review',
      '<p class="muted">The paper source retains the reported answers. Review these fields before using them in a current record.</p>'+
      H.kv([['Fields to review',W.staffFields.filter(field=>W.canField(field)&&item.source.eligibilityReview.includes(field.n)).map(field=>field.l).join(', ')]])):'';
    const documents=W.submissionEvidence(item.id,state);
    const reportedEvidence=evidenceAvailabilityMarkup(item,visit,documents);
    const history=item.history?.length?H.section('Review history','<ol class="list">'+item.history.map(event=>
      '<li class="list-item"><div><strong>'+H.value(event.action||event.status)+'</strong><br><small>'+
      H.value([event.at||event.date,event.reviewer].filter(Boolean).join(' \u00b7 '))+'</small>'+
      (canViewNotes&&event.reason?'<p>'+H.value(event.reason)+'</p>':'')+'</div></li>').join('')+'</ol>'):'';
    const trace=[['Merged with submission',item.mergedWith],['Earlier returned source',item.corrects],['Corrected source',item.resubmittedAs]]
      .filter(([,id])=>id).map(([title,id])=>'<button type="button" class="btn sm" data-open-submission="'+
        X.esc(id)+'">'+H.value(title)+': '+H.value(id)+'</button>').join('');
    const originalFields=groups.map(([n,fs])=>[n,fs.filter(f=>Object.hasOwn(original.values,f.n))]).filter(g=>g[1].length);
    const sheets=BIMS.recordSheets;
    const primaryRecord=sheets.personnelSubmission(original,state);
    const choices=[
      ['new','Register as New Resident',item.type!=='Update request'&&!historical],
      ['link','Link existing record',true],
      ['merge','Merge pending submissions',mergeable.length>0&&W.mayMergePending(item)]
    ].filter(a=>a[2]);
    let mode=initialMode&&choices.some(c=>c[0]===initialMode)?initialMode:proposal||historical||exactOfficial?'link':
      mergeable.length&&W.mayMergePending(item)?'merge':found.length||exactPending||item.type==='Update request'?'link':'new';
    const matchSummary=(found.length||pendingFound.length)&&item.status==='Pending Review'?'<div class="notice gold"><div><strong>Possible duplicate detected</strong><p>'+found.length+' official '+(found.length===1?'record':'records')+' · '+pendingFound.length+' other pending '+(pendingFound.length===1?'submission':'submissions')+'. Compare the identity before making a decision.</p></div></div>':'';
    const noEvidence=![item.supportingDocument,...(item.additionalSupportingDocuments||[])].some(document=>document&&document.sample!=='none');
    const inapplicable=[...(item.type==='New registration'&&!visit?.householdClue&&visit?.housingMode!=='report'?['household']:[]),
      ...(noEvidence&&!visit?.householdEvidence&&!visit?.housePhoto?['evidence']:[])];
    const routine={guided:true,inapplicable,detailed:[]};
    const verification=actionAllowed&&(pending||item.status==='On Hold')
      ? H.section('Verification checks','<p class="muted">Record the method and findings for each checked section. Identity and residency must be verified. A document decision is separate from resident approval.</p>'+
        H.verificationForm(item.reviewChecks,'verification_',routine)+(item.status==='On Hold'?
          '<button class="btn sm" type="button" data-save-close>Save and Close</button>':'')):'';
    const proofHistory=canViewNotes&&item.verificationHistory?.length
      ? H.section('Verification history',H.verificationHistory(item.verificationHistory)):'';
    const authorityCheck=proposal&&submitter?.authorityDeclared?
      '<label class="check"><input type="checkbox" name="authorityVerified"><span>I verified the submitter’s authority for the proposed changes.</span></label>':'';
    const privateIdAuthority=online&&(item.type==='Household registration'||submitter?.authorityDeclared)?
      '<label class="check" data-private-id-authority><input type="checkbox" name="privateResidentIdDisclosure"><span>'+
      (submitter?.authorityDeclared?'I verified that this representative may view the permanent Resident ID through private tracking.':
        'I verified that the permanent Resident ID for this member may be shown through the household’s private tracking.')+'</span></label>':'';
    const compareControls=pending?
      (secretaryRequired?'<p class="notice gold">Sensitive fields require Secretary approval. Independently valid ordinary fields can be decided separately.</p>':'')+
      '<div class="workflow-actions review-modes" role="group" aria-label="Identity decision">'+choices.map(([key,label])=>'<button type="button" class="btn" data-mode="'+key+'" aria-pressed="false">'+label+'</button>').join('')+'</div><div id="decisionFields"></div>':'';
    const scopedFields=pending?W.correctionFields(item):[];
    const canReject=!proposal||scopedFields.some(field=>fieldAllowed(field.n))||
      (proposal.categories.includes('Housing')&&fieldAllowed('housing'));
    const wholeRejectionRestricted=Boolean(proposal&&scopedFields.some(field=>!fieldAllowed(field.n))||
      proposal?.categories.includes('Housing')&&!fieldAllowed('housing'));
    const correction=item.correctionRequests?.at(-1);
    const outstandingCorrection=canViewNotes&&correction&&item.revisions?.at(-1)?.correctionId!==correction.id&&!item.resubmittedAs;
    const rejectionFields=scopedFields.filter(field=>fieldAllowed(field.n));
    const holdScope=scopedFields.length?'<details class="workflow-member" data-scope-kind="On Hold"><summary>Fields for hold or referral</summary>'+
      '<p class="small muted">Select the affected fields when recording a field-specific hold or referral.</p>'+
      categoryControls(groupedFields(scopedFields),'data-scope')+'</details>':'';
    const rejectionScope=proposal&&rejectionFields.length?'<details class="workflow-member" data-scope-kind="Rejected"'+
      (wholeRejectionRestricted?' open':'')+'><summary>Fields for this information update</summary><p class="small muted">'+
      (wholeRejectionRestricted?'Select eligible fields. Sensitive fields require Secretary approval.':
        'Leave fields unselected to decide all unresolved fields in this update, or select specific fields.')+
      '</p>'+categoryControls(groupedFields(rejectionFields),'data-scope')+'</details>':'';
    const resumeFields=scopedFields.some(field=>['On Hold','Referred'].includes(item.fieldDecisions?.[field.n]?.outcome))?
      '<button type="button" class="btn" id="resumeFields">Resume selected fields</button>':'';
    const referredFields=Object.keys(item.fieldDecisions||{}).filter(name=>item.fieldDecisions[name].outcome==='Referred'&&fieldAllowed(name));
    const resolveFields=referredFields.length?'<button type="button" class="btn" id="resolveFields">Verify referred outcome</button>':'';
    const stages=['Review information','Verify information','Make a decision'];
    const packet=visit&&canViewNotes?state.requests.filter(row=>row.source.visit===visit.id&&X.canIdentifyResident(row.values)&&
      X.canIdentifyResident(W.reviewItem(row).values)):[];
    const packetProgress=packet.length>1?H.section('Household member decisions',
      '<p class="muted">'+(packet.every(row=>['Approved','Rejected','Partially Approved'].includes(row.status))?
        'All visible member decisions are resolved.':packet.some(row=>row.status==='Approved')?
        'Some visible members are approved. Other decisions remain open.':'Visible member decisions are still in review.')+'</p>'+
      H.kv(packet.map(row=>[U.fullName(W.reviewItem(row).values),W.reviewProgress(row)]))):'';
    const correctionRows=(item.type==='Household registration'&&packet.length?packet:[original]).filter(row=>
      row.status==='Pending Review'&&!row.resubmittedAs&&!W.isSelfReview(row)&&W.canViewDecisionNotes(row,state));
    const decisionOptions=[
      ['Approved','Approve Submission','Confirm Approval','Apply only information that passed the required review.'],
      ['Needs Correction','Request Correction','Send Correction Request','Ask the affected residents to correct specific information.'],
      ['Keep Pending','Keep Pending','Save Progress','Save verification progress and leave this submission pending.'],
      ['Rejected','Reject Submission','Confirm Rejection','Use an authorized reason. Use Request Correction for issues the resident can fix.'],
      ['On Hold','Hold or Refer','Save Hold or Referral','Pause review or send it for authorized follow-up.']
    ];
    const decisionSummary='<div class="notice" data-verification-summary role="status"></div>';
    const controls=pending?H.section('Review decision',decisionSummary+
      '<fieldset class="workflow-member workflow-stack"><legend>Choose a decision</legend>'+decisionOptions.filter(([key])=>key!=='Rejected'||canReject).map(([key,label,,hint])=>
        '<label class="check"><input type="radio" name="decision" value="'+key+'"><span>'+label+'<br><small>'+hint+'</small></span></label>'
      ).join('')+'</fieldset>'+
      '<div class="workflow-stack" data-for-decision="Needs Correction" hidden>'+correctionSelection(correctionRows,visit,item.id)+
        H.fields([{n:'correctionCategory',l:'Correction reason',t:'select',o:W.correctionReasons},
          {n:'correctionInstructions',l:'Resident-facing correction instructions',t:'textarea',span:'all'}])+
        '<button class="btn sm" type="button" data-suggest-correction>Suggest instructions</button>'+
        '<p class="small muted" id="submissionCorrectionReadiness" role="status"></p></div>'+
      '<div class="workflow-stack" data-for-decision="Rejected" hidden>'+
      '<p class="muted">'+(proposal?'This decision applies to unresolved information on this update.':
        item.type==='Household registration'?'This decision applies only to '+H.value(U.fullName(item.values))+
          '. The other household members keep their own decisions.':'This decision applies to this submission.')+'</p>'+
      rejectionScope+H.fields([
        {n:'rejectionCategory',l:'Rejection reason',t:'select',o:W.rejectionReasons},
        {n:'rejectionExplanation',l:'Resident-facing rejection explanation',t:'textarea',span:'all'}])+'</div>'+
      '<div class="workflow-stack" data-for-decision="On Hold" hidden>'+holdScope+
      H.fields([{n:'referral',l:'Refer for authorized follow-up',t:'check'}])+
      '<div data-referral-action hidden>'+H.fields([{n:'nextAction',l:'Required next action or referral',t:'text'}])+'</div>'+
      resumeFields+resolveFields+'</div>'+
      '<div data-for-decision="Approved" hidden><label class="check"><input type="checkbox" name="verified"><span>I verified the identity and supporting source(s).</span></label>'+
        authorityCheck+privateIdAuthority+'</div>'+
      '<div data-for-decision="Approved|Needs Correction|Rejected|On Hold" hidden>'+H.fields([
        {n:'reason',l:'Restricted internal findings and decision reason',t:'textarea',span:'all'}])+
        '<p class="small muted">Keep confidential match details in internal findings. Resident-facing text should include only information the applicant can receive.</p>'+
        '<label class="check"><input type="checkbox" name="confirmed"><span>Confirm this review decision</span></label></div>'):
      (item.status==='Pending Review'?unavailable:H.section('Review result',H.kv([['Reviewer',item.reviewer],['Reviewed',item.reviewed],['Reason',canViewNotes?item.reason:undefined],['Linked resident',item.residentId]])+trace));
    const correctionDetails=outstandingCorrection?H.section('Outstanding correction',H.kv([
      ['Affected member',U.fullName(item.values)],['Fields',correction.fields.map(name=>scopedFields.find(field=>field.n===name)?.l||name).join(', ')||'Member record'],
      ['Office-assisted information',correction.officeTopics?.join(', ')],
      ['Applicant-facing instructions',correction.applicantInstructions],['Internal review reason',correction.reason],
      ['Reviewed by',correction.reviewer],['Recorded',correction.at]])+
      (correction.officeTopics?.length&&!correction.fields.length?
        '<p>Use the appropriate office workflow or link the verified corrected source.</p>':
        '<button type="button" class="btn" id="recordCorrection">Record corrected information</button>')):'';
    let cleanupClose=()=>{};
    const m=X.modal({title:U.fullName(item.values),sub:X.esc(item.id),size:'lg',
      onClose:()=>{cleanupClose();if(activeModal===m)activeModal=null;},body:'<div class="workflow-stack">'+X.badge(W.reviewProgress(item))+
      '<div class="workflow-actions" role="group" aria-label="Submission review stages">'+stages.map((name,index)=>
        '<button type="button" class="btn" data-stage="'+index+'" aria-pressed="'+(index===0)+'">'+H.value(name)+'</button>').join('')+
      '</div><div class="workflow-stack" data-review-panel="0">'+
      (primaryRecord?'<div class="workflow-actions"><button type="button" class="btn" data-submission-record>Open record output</button>'+
        (pending?'<button type="button" class="btn" data-show-identity>Go to identity resolution</button>':'')+'</div>'+
        H.printableMarkup(primaryRecord):'')+
      '<div class="workflow-stack" role="region" aria-label="Identity resolution" data-identity-resolution tabindex="-1">'+matchSummary+compareControls+
      (pending?'<label class="check" id="distinctCheck" hidden><input type="checkbox" name="distinct"><span>I checked the possible matches and confirmed they are different people.</span></label>':'')+'</div>'+
      sourceFlags+householdReview+correctionDetails+
      (!primaryRecord?authorisedSourceDetails+authorisedContactDetails+proposalSection:'')+
      (!primaryRecord&&canViewNotes&&item.revisions?.length?H.section('Latest correction',H.kv([
        ['Received',item.revisions.at(-1).at],['Recorded by',item.revisions.at(-1).reviewer],['Source reason',item.revisions.at(-1).reason]])+
        (!proposal?H.details(groups.map(([name,fields])=>[name,fields.filter(field=>item.revisions.at(-1).changed.includes(field.n))]),item.values):'')):'')+
      H.section('Possible matching official records',found.length?'<div class="list">'+found.slice(0,20).map(r=>'<div class="list-item"><span class="body">'+H.residentLink(r)+'<br><small>'+H.value(r.id+' \u00b7 '+r.dob+' \u00b7 '+X.shortPurok(r.purok)+' \u00b7 '+r.status)+'</small></span></div>').join('')+'</div>':'<p class="muted">No suggested official matches. Search existing records if identity details have changed.</p>')+
      H.section('Other pending submissions',pendingFound.length?'<div class="list">'+pendingFound.slice(0,20).map(r=>'<div class="list-item"><span class="body">'+H.value(U.fullName(r.values))+'<br><small>'+H.value(description(r)+' · '+r.id)+'</small></span><button class="btn sm" data-open-submission="'+X.esc(r.id)+'">View submission</button></div>').join('')+'</div>':'<p class="muted">No suggested pending matches.</p>')+
      (!primaryRecord?H.section('Original submission',H.kv([['Source',collection(item)],['Request type',item.type],['Census year',item.source.year],...(visit?.housingMode?[['Housing response',W.housingModeLabels[visit.housingMode]]]:[]),['Group reference',item.group],['Date received',item.submitted],['Source reference',item.source.reference],['Source record ID',item.source.sourceRecord],['Legacy source type',item.source.kind],['Legacy source year',item.source.kind?item.source.year:undefined],['Legacy source date',item.source.date],...W.migrationReferences.map(f=>[f.l,item.source.relatedReferences?.[f.n]]),['Requested change',item.requestedChange]])+H.details(originalFields,original.values)+(item.source.raw&&canViewNotes?'<details class="workflow-member"><summary>Original mapped source values</summary>'+H.kv([...W.migrationDates,...W.migrationReferences,...W.staffFields.filter(W.canField)].filter(f=>Object.hasOwn(item.source.raw,f.n)).map(f=>[f.l,item.source.raw[f.n]]))+'</details>':'')+(visit&&online?H.details([['Submitted household address',W.registrationAddressFields(item.type)]],visit.address||{}):'')+(visit?H.details(online?W.onlineHousingGroups:W.housingGroups,visit.housing):'')):'')+
      (visit&&cycle&&X.can('census')?'<div><a class="btn" href="census.html#'+encodeURIComponent(visit.id)+'">Open Census source'+(visit.censusReceipt?' for eligibility review':'')+'</a></div>':'')+housingSection+
      '</div><div class="workflow-stack" data-review-panel="1" hidden>'+(verification?decisionSummary:'')+
      (reportedEvidence?'<div data-reported-evidence>'+reportedEvidence+'</div>':'')+'<div id="documentReview">'+documentReviewMarkup(item,state,documents)+'</div>'+verification+proofHistory+
      '</div><div class="workflow-stack" data-review-panel="2" hidden>'+packetProgress+controls+history+'</div><p class="workflow-issue" data-issue role="alert"></p></div>',
      foot:pending?'<button class="btn" data-close data-review-close>Close</button>'+
        '<button class="btn" style="margin-inline-end:auto" data-back-verification hidden>Back to Verification</button>'+
        '<button class="btn" data-save-close hidden>Save and Close</button><button class="btn primary" data-next-stage>Continue</button>'+
        '<button class="btn primary" data-confirm-decision hidden></button>':item.status==='Needs Correction'&&actionAllowed&&!item.resubmittedAs?'<button class="btn" id="linkCorrection">Link corrected source</button>'+(!outstandingCorrection?'<button class="btn primary" id="reopen">Reopen for review</button>':''):item.status==='On Hold'&&actionAllowed?'<button class="btn" data-close>Close</button><button class="btn primary" id="reopen">Resume review</button>':item.residentId&&X.can('residents')&&X.canIdentifyResident(U.byId[item.residentId])?'<a class="btn primary" href="residents.html#'+encodeURIComponent(item.residentId)+'">Open resident profile</a>':'<button class="btn" data-close>Close</button>'});
    activeModal=m;
    if(primaryRecord)H.prepareRecordPreview(m,'Submission review content');
    let stage=0,identityIssue='',saving=false,currentEvidenceItem=item;
    const selectedDecision=()=>m.$('[name=decision]:checked')?.value;
    const selectedScope=(decision=selectedDecision())=>m.$$('[data-scope]:checked')
      .filter(field=>field.closest('[data-scope-kind]')?.dataset.scopeKind===decision).map(field=>field.dataset.scope);
    const correctionTargets=()=>m.$$('[data-correction-subject]').map(section=>({
      id:section.dataset.correctionSubject,
      selected:[...section.querySelectorAll('[data-correction-field]:checked,[data-office-topic]:checked')]
    })).filter(target=>target.selected.length);
    function correctionBlockers(values,targets){
      const instructionsRequired=targets.some(({id,selected})=>{
        const row=correctionRows.find(member=>member.id===id);
        // The shared decision path allows missing instructions only for office topics on incomplete legacy registrations.
        const legacy=row?.source.channel==='Public form'&&!W.isPublicRegistration(row)&&
          ['New registration','Household registration'].includes(row.type);
        return !legacy||selected.some(input=>input.dataset.correctionField);
      });
      return [
        !targets.length?'Select the affected fields or an applicable office-assisted topic.':'',
        !W.correctionReasons.includes(values.correctionCategory)?'Choose a correction reason.':'',
        !values.reason?.trim()?'Enter the internal review reason.':'',
        instructionsRequired&&!values.correctionInstructions?.trim()?'Enter resident-facing correction instructions.':'',
        !values.confirmed?'Confirm this review decision.':''
      ].filter(Boolean).join(' ');
    }
    function correctionRoute(row,inputs){
      if(visit?.collection!=='Public registration'||!visit.memberIds?.includes(row.id)||
        inputs.some(input=>input.dataset.officeTopic))return 'Office-assisted';
      const fields=inputs.map(input=>input.dataset.correctionField);
      const online=onlineFieldNames(fields);
      return online.length===fields.length?'Online through private tracking':'Office-assisted';
    }
    function updateCorrectionSummary(){
      const count=m.$('[data-selection-count]');
      if(!count)return;
      for(const total of m.$$('[data-category-count]')){
        total.textContent=total.closest('[data-field-category]').querySelectorAll('input:checked').length;
      }
      const targets=correctionTargets(),selected=targets.flatMap(target=>target.selected);
      const order=new Map(selected.map((input,index)=>[input,index]));
      const fields=selected.filter(input=>input.dataset.correctionField).length,topics=selected.length-fields;
      count.textContent=fields+' correction '+(fields===1?'field':'fields')+' selected'+
        (topics?' · '+topics+' office-assisted '+(topics===1?'topic':'topics'):'')+'.';
      m.$('[data-selection-items]').innerHTML=targets.map(target=>{
        const row=correctionRows.find(member=>member.id===target.id);
        const route=correctionRoute(row,target.selected);
        return '<div><strong>'+H.value(U.fullName(row.values))+'</strong> <small class="muted">'+H.value(route)+'</small>'+
          '<ul style="margin-block:4px 8px;padding-inline-start:18px">'+target.selected.map(input=>{
            const label=input.dataset.correctionLabel;
            const index=order.get(input);
            return '<li style="margin-block:3px;overflow-wrap:anywhere">'+
              H.value(input.dataset.officeTopic==='Shared dwelling information'?'Shared household · '+label:label)+
              ' <button type="button" class="btn sm" data-remove-correction="'+index+'" aria-label="Remove '+X.esc(label)+'">Remove</button></li>';
          }).join('')+'</ul></div>';
      }).join('');
    }
    function selectStage(index){
      const changing=stage!==index;
      stage=index;
      for(const panel of m.$$('[data-review-panel]'))panel.hidden=Number(panel.dataset.reviewPanel)!==stage;
      for(const button of m.$$('[data-stage]')){
        const active=Number(button.dataset.stage)===stage;
        button.setAttribute('aria-pressed',String(active));button.classList.toggle('primary',active);
      }
      const next=m.$('[data-next-stage]');
      if(next){next.hidden=stage===2;next.textContent=stage===1&&verification&&mode!=='merge'?'Save and Continue':'Continue';}
      const back=m.$('[data-back-verification]');
      if(back)back.hidden=stage!==2;
      const footerClose=m.$('[data-review-close]');
      if(footerClose)footerClose.hidden=stage===2;
      const saveClose=m.$('.modal-f [data-save-close]');
      if(saveClose)saveClose.hidden=stage===0||mode==='merge'||!verification;
      const authority=m.$('[data-private-id-authority]');
      if(authority){authority.hidden=mode==='merge';authority.querySelector('input').disabled=mode==='merge';}
      updateDecision();
      updateCorrectionSummary();
      if(changing)m.$('.modal-b').scrollTop=0;
    }
    for(const button of m.$$('[data-stage]'))button.onclick=()=>selectStage(Number(button.dataset.stage));
    m.$('[data-next-stage]')?.addEventListener('click',()=>{
      if(stage===1&&verification&&mode!=='merge'&&!saveChecks())return;
      selectStage(Math.min(2,stage+1));
    });
    m.$('[data-back-verification]')?.addEventListener('click',()=>selectStage(1));
    m.$('[data-show-identity]')?.addEventListener('click',()=>m.$('[data-identity-resolution]').focus());
    m.$('#resumeFields')?.addEventListener('click',()=>{
      try{
        W.resumeReviewFields(item.id,selectedScope(),H.extract(m.el).reason);
        m.close();render();review(item.id);
      }catch(error){H.issue(m.el,error);}
    });
    m.$('#resolveFields')?.addEventListener('click',()=>{
      try{
        const scope=selectedScope();
        W.resolveReferral(item.id,scope.length?scope:referredFields,H.extract(m.el).reason);
        m.close();render();review(item.id);
      }catch(error){H.issue(m.el,error);}
    });
    const correct=m.$('#recordCorrection');
    correct?.addEventListener('click',()=>{
      const fields=W.correctionFields(item).filter(field=>!correction.fields.length||correction.fields.includes(field.n));
      const current=proposal?.values||item.values;
      const clearable=proposal?fields.filter(field=>field.n==='email'||field.t==='multi'):[];
      const form=X.modal({title:'Record corrected information',size:'lg',body:'<p>Enter only the corrected answers. Leave other fields blank.</p><div class="grid-form">'+
        H.fields(fields.map(field=>({...field,req:false,when:undefined,eligible:undefined,readOnly:false})))+
        H.fields(clearable.map(field=>({n:'clearRevision_'+field.n,l:'Request explicit clear of '+field.l.toLowerCase(),t:'check'})))+
        H.fields([{n:'revisionReason',l:'Source and reason for this correction',t:'textarea',req:true,span:'all'}])+
        '</div><p data-issue role="alert" class="workflow-issue"></p>',
        foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveRevision">Record and return to review</button>'});
      form.$('#saveRevision').onclick=()=>{try{
        const input=H.extract(form.el);
        const values=Object.fromEntries(fields.filter(field=>String(input[field.n]??'').trim()&&input[field.n]!==false&&
          String(input[field.n])!==String(current[field.n]??'')).map(field=>[field.n,input[field.n]]));
        const clears=clearable.filter(field=>input['clearRevision_'+field.n]===true).map(field=>field.n);
        W.reviseSubmission(id,{values,clears,reason:input.revisionReason});
        form.close();m.close();render();review(id);
      }catch(error){H.issue(form.el,error);}};
    });
    const currentSource=source=>source.requests.find(row=>row.id===id);
    const mayUseRecord=output=>sheets.personnelSubmissionSubject(currentSource(W.read()),output);
    m.$('[data-submission-record]')?.addEventListener('click',()=>{
      const fresh=W.read();
      const record=sheets.personnelSubmission(currentSource(fresh),fresh);
      if(!record)return;
      H.openPrintable({...record,outputAllowed:()=>mayUseRecord(true)},()=>mayUseRecord(false),{
        back:'Back to review',
        outputRecord:()=>{
          const source=W.read();
          return sheets.personnelSubmission(currentSource(source),source,true);
        },
        actions:W.submissionEvidence(id,fresh).length?[{label:'Open supporting documents',open:()=>{
          selectStage(1);
          m.$('#documentReview').scrollIntoView({block:'nearest'});
        }}]:[]
      });
    });
    m.$('#reviewHousing')?.addEventListener('click',()=>{m.close();reviewHousing(visit,item.id);});
    m.$('#reviewClaim')?.addEventListener('click',()=>{m.close();reviewHouseholdIdentification(visit,item.id);});
    function showError(err){H.issue(m.el,err);m.$('[data-issue]')?.scrollIntoView({block:'nearest'});}
    const label=r=>r.id+' — '+description(r);
    const candidates=mergeable.filter(row=>W.verifiedIdentityMatch(item.values,row.values)).slice(0,40);
    const pendingChoices=candidates.map(label);
    let comparison,savedOtherVerification;
    function compare(){
      const root=m.$('#comparison'),v=X.formData(m.el);if(!root)return;
      savedOtherVerification=undefined;
      const candidate=U.byId[H.chosen(v.target)],target=X.canIdentifyResident(candidate)?candidate:null;
      if(mode==='link'){
        comparison=null;
        let reviewedCurrent=target&&W.fromRecord(target);
        if(target){
          try{
            const baseline=W.comparisonState(item.id,target.id);
            comparison=baseline.token;
            reviewedCurrent=baseline.values;
          }catch(error){
            identityIssue=error.message;root.textContent=error.message;return;
          }
        }
        const possible=!proposal||proposalFields.some(field=>fieldOpen(field.n)&&fieldAllowed(field.n))||
          proposal.categories.includes('Housing')&&fieldOpen('housing')&&fieldAllowed('housing');
        identityIssue=!target?'Choose a matching verified resident in Review Information.':
          !possible?'No selected update fields can be approved under the current role.':'';
        if(target&&W.migrationLinkOnly(item,target)) {root.innerHTML='<p class="muted">Link this source for history. Current official answers and life status remain unchanged.</p>';return;}
        if(proposal&&target){
          const current=reviewedCurrent;
          root.innerHTML='<h3>Compare proposed changes</h3><p class="small muted">Select only the changes you verified. Blank or omitted answers leave the official record unchanged.</p>'+
            (proposal.categories.includes('Housing')?'<p class="muted">Reported housing goes through the existing housing review after identity approval.</p>':'')+
            (proposalFields.length?'<table class="t workflow-compare"><thead><tr><th>Field</th><th>Current</th><th>Proposed</th><th>Decision</th></tr></thead><tbody>'+
            proposalFields.map(field=>{
              const clear=proposal.clearFields.includes(field.n);
              const proposed=clear?'Clear requested':W.displayField(field,proposal.values);
              const outcome=item.fieldDecisions?.[field.n]?.outcome;
              const apply=!fieldOpen(field.n)?H.value(outcome):!fieldAllowed(field.n)?'Awaiting Secretary approval':
                W.updateNeedsRelationshipWorkflow(field.n,target)?'Use the applicable Household, Family, Occupancy or Life Events workflow':
                '<label class="check"><input type="checkbox" '+(clear?'data-clear':'data-field')+'="'+X.esc(field.n)+
                '"><span>'+(clear?'Approve clear':'Apply')+'</span></label>';
              return '<tr><td>'+H.value(field.l)+'</td><td>'+H.value(W.displayField(field,current))+'</td><td>'+
                H.value(proposed)+'</td><td>'+apply+'</td></tr>';
            }).join('')+'</tbody></table>':'');
          return;
        }
        root.innerHTML=!target?'<p class="muted">Select a verified resident to compare. Complete verification in Resident Records before linking a pending record.</p>':'<h3>Compare incoming and current values</h3><p class="small muted">Select verified changes. Blank fields preserve saved answers unless you explicitly clear the saved selections.</p><table class="t workflow-compare"><thead><tr><th>Field</th><th>Current</th><th>Incoming</th><th>Apply</th></tr></thead><tbody>'+W.staffFields.filter(W.canField).filter(f=>Object.hasOwn(item.values,f.n)||item.type==='Update request').map(f=>{
          const current=reviewedCurrent[f.n],incoming=item.values[f.n];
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
        if(!other){identityIssue='Select another pending submission in Review Information.';root.innerHTML='<p class="muted">Select another pending submission.</p>';return;}
        const primary=item.type==='Update request'?other:item,secondary=primary===item?other:item;
        const comparable=W.verifiedIdentityMatch(primary.values,secondary.values)&&primary.type!=='Update request';
        const blocked=exactOfficial||!comparable;
        identityIssue=blocked?'Resolve the matching official record or conflicting identities in Review Information.':'';
        const fields=W.staffFields.filter(W.canField).filter(f=>primary.values[f.n]||secondary.values[f.n]||f.req);
        const otherVisit=other.source.visit?state.visits.find(v=>v.id===other.source.visit):null;
        root.innerHTML=(exactOfficial?'<div class="notice gold">An official resident already matches. Choose Link existing record for each submission.</div>':!comparable?'<div class="notice gold">The names and birth date must match, and at least one source must be a registration, census or legacy entry. If identity details conflict, verify the source and request correction.</div>':'')+
        '<div class="workflow-stack"><div>'+H.kv([['Primary submission',description(primary)],['Primary reference',primary.id],['Other submission',description(secondary)],['Other reference',secondary.id]])+'</div><p class="small muted">One verified Resident ID will be created. The primary answers are used by default. Tick a nonblank value in the other submission only when you have verified it. Both original forms and census snapshots remain unchanged.</p><table class="t workflow-compare"><thead><tr><th>Field</th><th>Primary</th><th>Other submission</th><th>Use other</th></tr></thead><tbody>'+fields.map(f=>{
          const a=primary.values[f.n],b=secondary.values[f.n],different=String(a??'')!==String(b??'');
          return '<tr><td>'+H.value(f.l)+(a&&b&&different?'<small class="review-difference">Different values</small>':'')+'</td><td>'+H.value(f.t==='multi'?W.selections(a).join(', '):W.displayField(f,primary.values))+'</td><td>'+H.value(f.t==='multi'?W.selections(b).join(', '):W.displayField(f,secondary.values))+'</td><td>'+(different&&b&&!blocked?'<input type="checkbox" data-field="'+f.n+'" aria-label="Use other '+X.esc(f.l)+'">':'—')+'</td></tr>';
        }).join('')+'</tbody></table><details class="workflow-member"><summary>View other submission’s original answers</summary>'+H.details(W.isPublicRegistration(other)?[...W.onlinePersonGroups,['Address & household',W.onlineAddressFields]]:W.staffHistoryGroups,other.values)+(otherVisit?H.details(W.isPublicRegistration(other)?W.onlineHousingGroups:W.housingGroups,otherVisit.housing):'')+'</details><p class="muted">Record verification for both sources before merging.</p>'+H.verificationForm(other.reviewChecks,'other_verification_')+'</div>';
        savedOtherVerification=JSON.stringify(H.verificationValues(X.formData(m.el),'other_verification_'));
      }
    }
    function drawMode(){
      const root=m.$('#decisionFields');if(!root)return;
      m.$$('[data-mode]').forEach(b=>{b.classList.toggle('primary',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));});
      identityIssue='';
      m.$('#distinctCheck').hidden=mode==='link'||(mode==='merge'?!found.length:!found.length&&!pendingFound.length);
      m.$('[name="distinct"]').checked=false;m.$('[name="verified"]').checked=false;
      root.innerHTML=mode==='link'?'<div class="grid-form">'+H.fields([{n:'target',l:'Existing resident (search by name or ID)',t:'select',o:linkable.map(r=>H.label(r.id)),span:'all',req:1}],{target:H.label(suggestedLink?.id)})+'</div><div id="comparison"></div>':
        mode==='merge'?'<div class="grid-form">'+H.fields([{n:'other',l:'Compare with pending submission',t:'select',o:pendingChoices,span:'all',req:1}],{other:pendingChoices[0]})+'</div><div id="comparison"></div>':
        '<p class="small muted">Create a new identity only if this person is not already represented in any matching record or submission. If two pending entries are for the same person, choose Merge pending submissions.</p>';
      compare();
      if(mode==='new'&&(exactOfficial||exactPending))identityIssue='Resolve the matching official or pending record in Review Information.';
      X.paint();
    }
    function updateDecision(){
      if(!verification)return;
      const values=X.formData(m.el),checks=H.verificationValues(values);
      const other=mode==='merge'?candidates.find(row=>row.id===H.chosen(values.other)):null;
      const duplicates=mode!=='new'||allOfficial.length>0||allPending.length>0;
      const duplicatesResolved=mode==='link'?Boolean(comparison):mode==='merge'?
        Boolean(other&&(!allOfficial.length||values.distinct)):!duplicates||values.distinct===true;
      const progress=W.verificationProgress(currentEvidenceItem,checks,{duplicates,duplicatesResolved});
      const otherProgress=other?W.verificationProgress(other,H.verificationValues(values,'other_verification_'),{duplicates:true,duplicatesResolved}):[];
      const incomplete=[...progress,...otherProgress].filter(check=>!check.complete);
      const count=progress.length+otherProgress.length;
      const rejectionScope=selectedScope('Rejected');
      const rejectionRestricted=rejectionScope.length?rejectionScope.some(name=>!fieldAllowed(name)):wholeRejectionRestricted;
      const blockers=[protectedMatches?'An authorized reviewer must check the protected possible matches.':'',identityIssue,
        incomplete.length?'Still required for approval: '+[...new Set(incomplete.map(check=>W.verificationSections[check.key]))].join(', ')+'.':''
      ].filter(Boolean);
      const decision=selectedDecision();
      const referral=m.$('[data-referral-action]');
      if(referral)referral.hidden=!values.referral;
      const message=(count-incomplete.length)+' of '+count+' required checks complete. '+
        (decision==='Keep Pending'&&mode==='merge'?'Save Progress records checks on this submission. Checks on the other source are saved through its own review or when both sources are merged.':
          decision==='Rejected'&&rejectionRestricted?'Sensitive update fields require Secretary approval. Select authorized fields.':
          blockers.length?blockers.join(' '):'Required checks are complete.');
      for(const summary of m.$$('[data-verification-summary]'))if(summary.textContent!==message)summary.textContent=message;
      for(const section of m.$$('[data-for-decision]'))section.hidden=!section.dataset.forDecision.split('|').includes(decision);
      const action=m.$('[data-confirm-decision]');
      if(!action)return;
      action.hidden=stage!==2||!decision;
      action.textContent=decisionOptions.find(([key])=>key===decision)?.[2]||'';
      action.classList.toggle('primary',decision!=='Rejected');
      action.classList.toggle('danger',decision==='Rejected');
      const correctionIssue=decision==='Needs Correction'?correctionBlockers(values,correctionTargets()):'';
      const correctionStatus=m.$('#submissionCorrectionReadiness');
      if(correctionStatus.textContent!==correctionIssue)correctionStatus.textContent=correctionIssue;
      if(decision==='Needs Correction')action.setAttribute('aria-describedby',correctionStatus.id);
      else action.removeAttribute('aria-describedby');
      action.disabled=saving||decision==='Approved'&&blockers.length>0||decision==='Rejected'&&rejectionRestricted||Boolean(correctionIssue);
    }
    m.el.addEventListener('change',e=>{
      if(['target','other'].includes(e.target.name)){m.$('[name="verified"]').checked=false;compare();}
      if(e.target.name==='decision'){
        m.$('[name=confirmed]').checked=false;
        m.$('[data-issue]').textContent='';
      }
      if(e.target.matches('[data-correction-field],[data-office-topic]'))updateCorrectionSummary();
      updateDecision();
    });
    m.el.addEventListener('input',e=>{
      if(e.target.closest('[data-verification]')||
        selectedDecision()==='Needs Correction'&&['reason','correctionInstructions'].includes(e.target.name))updateDecision();
    });
    drawMode();
    const verificationDraft=()=>JSON.stringify(H.verificationValues(X.formData(m.el)));
    let savedVerification=verificationDraft(),closeRequested=false;
    function unsentDecision(){
      const values=X.formData(m.el);
      return ['reason','correctionCategory','correctionInstructions','rejectionCategory','rejectionExplanation','nextAction',
        'confirmed','verified','distinct','authorityVerified','privateResidentIdDisclosure','referral'].some(name=>values[name])||
        Boolean(m.$('[data-scope]:checked,[data-field]:checked,[data-clear]:checked,[data-correction-field]:checked,[data-office-topic]:checked'));
    }
    const otherVerificationUnsaved=()=>mode==='merge'&&savedOtherVerification!==undefined&&
      JSON.stringify(H.verificationValues(X.formData(m.el),'other_verification_'))!==savedOtherVerification;
    const hasUnsaved=()=>unsentDecision()||verificationDraft()!==savedVerification||otherVerificationUnsaved();
    async function requestClose(after,{save=false}={}){
      if(closeRequested||saving)return;
      if(save?unsentDecision()||otherVerificationUnsaved():hasUnsaved()){
        closeRequested=true;
        try{
          const okay=await X.confirmBox({
            title:save?'Save verification and close?':'Close with unsaved changes?',
            text:save?'Verification checks will be saved. Unsent decisions, field selections and messages will be discarded.':
              'Unsaved verification checks, field selections and messages will be discarded.',
            ok:save?'Save verification and close':'Discard and close'
          });
          if(!okay)return;
        }finally{closeRequested=false;}
      }
      if(save&&!saveChecks())return;
      m.close();
      after?.();
    }
    if(verification){
      m.requestClose=requestClose;
      const closeClick=event=>{
        if(event.target!==m.el&&!event.target.closest('[data-close]'))return;
        event.preventDefault();event.stopImmediatePropagation();
        requestClose();
      };
      const closeKey=event=>{
        if(event.key!=='Escape'||event.isComposing||event.target.closest?.('.cs-menu')||
          [...document.querySelectorAll('.overlay')].at(-1)!==m.el)return;
        event.preventDefault();event.stopImmediatePropagation();
        requestClose();
      };
      const unload=event=>{if(hasUnsaved()){event.preventDefault();event.returnValue='';}};
      m.el.addEventListener('click',closeClick,true);
      document.addEventListener('keydown',closeKey,true);
      window.addEventListener('beforeunload',unload);
      cleanupClose=()=>{
        m.el.removeEventListener('click',closeClick,true);
        document.removeEventListener('keydown',closeKey,true);
        window.removeEventListener('beforeunload',unload);
      };
    }
    selectStage(0);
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
    function saveChecks(){
      try{
        const values=X.formData(m.el);
        const checks=H.verificationValues(values);
        const target=['Update request','Legacy record'].includes(item.type)&&checks.identity.status==='Verified'?H.chosen(values.target):'';
        if(!X.canIdentifyResident(item.values)||target&&!X.canIdentifyResident(U.byId[target]))throw Error('Permission is required for the selected record.');
        const saved=W.saveReviewChecks(item.id,checks,target,expectedVerification);
        expectedVerification=W.reviewVerificationComparison(saved);
        savedVerification=verificationDraft();
        m.$('[data-issue]').textContent='Verification checks saved.';
        return true;
      }catch(error){showError(error);return false;}
    }
    let expectedVerification=W.reviewVerificationComparison(original);
    m.el.addEventListener('click',e=>{
      const check=e.target.closest('[data-check-status]');
      if(check){H.selectVerification(check);updateDecision();return;}
      if(e.target.closest('[data-save-close]')){
        requestClose(render,{save:true});
        return;
      }
      const remove=e.target.closest('[data-remove-correction]');
      if(remove){
        const inputs=correctionTargets().flatMap(target=>target.selected);
        const input=inputs[+remove.dataset.removeCorrection];
        if(!input)return;
        input.checked=false;
        const next=inputs[+remove.dataset.removeCorrection+1]||inputs[+remove.dataset.removeCorrection-1];
        updateCorrectionSummary();
        updateDecision();
        const remaining=correctionTargets().flatMap(target=>target.selected);
        const focus=m.$('[data-remove-correction="'+remaining.indexOf(next)+'"]');
        (focus||input.closest('details')?.querySelector('summary'))?.focus();
        return;
      }
      if(e.target.closest('[data-suggest-correction]')){
        const checked=m.$$('[data-correction-field]:checked,[data-office-topic]:checked');
        const reason=X.formData(m.el).correctionCategory;
        const templates={
          dob:'Please provide your correct date of birth and applicable supporting evidence.',
          purok:'Please confirm your current purok and residential address.',
          relation:'Please confirm your relationship to the household head.',
          'Protected identity or representative authority':'Please clarify your relationship and bring applicable proof of authority to the barangay hall.',
          'Shared dwelling information':'Please visit the barangay hall to confirm the shared dwelling information.',
          'Supporting documents':reason==='Unreadable supporting evidence'?
            'Please bring a clearer copy or present the original document at the barangay hall.':
            'Please bring the applicable supporting documents to the barangay hall.'
        };
        if(!checked.length){showError('Select affected information before suggesting instructions.');return;}
        const instructions=checked.map(field=>templates[field.dataset.correctionField||field.dataset.officeTopic]||
          (reason==='Missing information'?'Please provide ': 'Please confirm ')+field.dataset.correctionLabel.toLowerCase()+'.');
        if(correctionTargets().some(target=>correctionRoute(correctionRows.find(row=>row.id===target.id),target.selected)==='Office-assisted')){
          instructions.push('For office-assisted corrections, visit the barangay hall with your request reference and applicable proof.');
        }
        const input=m.$('[name=correctionInstructions]');
        input.value=[...new Set(instructions)].join(' ');
        updateDecision();
        input.focus();
        return;
      }
      const card=e.target.closest('[data-document-card]');
      if(card){
        const documentId=card.dataset.documentCard,feedback=card.querySelector('[data-document-issue]');
        try{
          if(e.target.closest('[data-preview-evidence]')){
            const sample=W.supportingSampleForSubmission(item.id,documentId);
            X.modal({title:'Fictional supporting document',body:H.evidencePreview(sample,'Attachment missing or inaccessible.')});
          }
          if(e.target.closest('[data-download-evidence]'))H.downloadSample(W.downloadSupportingDocument(item.id,documentId));
          if(e.target.closest('[data-evidence-correction]')){
            const choice=m.$('[name=decision][value="Needs Correction"]');
            if(choice){
              if(!choice.checked)m.$('[name=confirmed]').checked=false;
              choice.checked=true;
              const subject=m.$$('[data-correction-subject]').find(section=>section.dataset.correctionSubject===item.id);
              const topic=subject?.querySelector('[data-office-topic="Supporting documents"]');
              if(topic)topic.checked=true;
            }
            selectStage(2);
          }
          const save=e.target.closest('[data-save-evidence]');
          if(save){
            const values=H.extract(card,save.dataset.evidencePrefix);
            W.reviewSupportingDocument(item.id,{...values,documentId,expectedStatus:save.dataset.saveEvidence,
              expectedRevision:Number(save.dataset.evidenceRevision)});
            const latest=W.read();
            const current=latest.requests.find(row=>row.id===item.id);
            currentEvidenceItem=current;
            const currentDocuments=W.submissionEvidence(item.id,latest);
            m.$('#documentReview').innerHTML=documentReviewMarkup(current,latest,currentDocuments);
            const summary=m.$('[data-reported-evidence]');
            if(summary)summary.innerHTML=evidenceAvailabilityMarkup(current,visit,currentDocuments);
            updateDecision();
            X.paint();
          }
        }catch(error){feedback.textContent=error.message;}
        return;
      }
      const open=e.target.closest('[data-open-submission]');if(open){review(open.dataset.openSubmission);return;}
      const selection=e.target.closest('[data-mode]');if(selection){mode=selection.dataset.mode;H.issue(m.el,'');drawMode();selectStage(stage);return;}
      const b=e.target.closest('[data-confirm-decision]');
      const decision=selectedDecision();
      if(!b||saving||b.disabled||!decision||stage!==2)return;
      if(decision==='Keep Pending'){
        requestClose(()=>{X.toast('Progress saved','The submission remains pending.');render();},{save:true});
        return;
      }
      const v=X.formData(m.el),selected=m.$$('[data-field]:checked').map(x=>x.dataset.field);
      const cleared=m.$$('[data-clear]:checked').map(x=>x.dataset.clear);
      saving=true;updateDecision();
      try{
        if(!v.confirmed)throw Error('Confirm this review decision before saving.');
        if(decision==='Rejected'&&!v.rejectionCategory)throw Error('Choose an authorized rejection reason.');
        if(decision==='Approved'&&protectedMatches)throw Error('An authorized reviewer must check the protected possible matches.');
        if(!X.canIdentifyResident(item.values)||decision==='Approved'&&(mode==='link'&&v.target&&!linkable.some(row=>row.id===H.chosen(v.target)&&X.canIdentifyResident(row))||mode==='merge'&&v.other&&!candidates.some(row=>row.id===H.chosen(v.other)&&X.canIdentifyResident(row.values))))throw Error('Permission is required for the selected record.');
        if(decision==='Needs Correction'){
          const selection=correctionTargets();
          const issue=correctionBlockers(v,selection);
          if(issue)throw Error(issue);
          const targets=selection.map(({id,selected})=>({
            id,historyLength:correctionRows.find(row=>row.id===id)?.history?.length||0,
            fields:selected.filter(input=>input.dataset.correctionField).map(input=>input.dataset.correctionField),
            officeTopics:selected.filter(input=>input.dataset.officeTopic).map(input=>input.dataset.officeTopic)
          }));
          const rows=W.requestCorrections(item.id,targets,{category:v.correctionCategory,reason:v.reason,
            applicantInstructions:v.correctionInstructions,confirmed:v.confirmed,checks:H.verificationValues(v)});
          X.toast('Correction requested',rows.length===1?'One submission was returned.':rows.length+' member submissions were returned.');
        }else if(decision==='Approved'&&mode==='merge'){
          W.mergePending(item.id,H.chosen(v.other),{...v,selected,checks:H.verificationValues(v),otherChecks:H.verificationValues(v,'other_verification_')});
          X.toast('Both submissions approved','One resident identity created. Original submissions retained.');
        }else{
          const result=W.decide(item.id,decision,{mode,target:H.chosen(v.target),comparison,selected,cleared,
            expectedHistoryLength:original.history?.length||0,
            expectedVerification,
            fields:selectedScope(),category:decision==='Rejected'?v.rejectionCategory:undefined,
            applicantInstructions:v.rejectionExplanation,referral:v.referral,nextAction:v.nextAction,
            corrections:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith('fix_')).map(([k,val])=>[k.slice(4),val])),
            reason:v.reason,verified:v.verified,authorityVerified:v.authorityVerified,privateResidentIdDisclosure:v.privateResidentIdDisclosure,distinct:v.distinct,confirmed:v.confirmed,checks:H.verificationValues(v)});
          X.toast('Review recorded',W.reviewProgress(result));
        }
        W.applyRecords();m.close();activeModal=null;render();
      }catch(err){showError(err);}
      finally{saving=false;updateDecision();}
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

