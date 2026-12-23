(function(){
  /* Documents — team baseline (CHG-017B) review workflow, extended with Judiel J-06:
     preparation, pickup and release, private tracking codes and dated history.
     Approved → Preparing Document → Ready for Pickup → Released.
     Release needs a valid-ID check and, for documents with a fee, Paid (OR number)
     or Exempt (reason). A released request cannot be released again. */
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H,docFlow:F}=BIMS;
  const page=X.shell({page:'documents',title:'Documents',crumbs:['Census & Services','Documents'],actions:'<a class="btn" href="request-document.html">Online request form</a><a class="btn" href="track-request.html">Public tracking page</a>'+
    (W.canRecoverRequest('document')?'<button class="btn" data-request-recovery>Request recovery</button>':'')+
    (X.can('doc-view')?'<button class="btn" id="manual-document-check">Check control number</button>':'')+
    (X.can('doc-configure')?'<button class="btn" id="document-config">Document configurations</button>':'')+
    (X.can('doc-receive')?'<button class="btn primary" id="new">New walk-in request</button>':'')});
  if(!page)return;
  document.querySelector('[data-request-recovery]')?.addEventListener('click',()=>H.openRequestRecovery('document'));
  const ensureLegacy=doc=>{if(!doc.publicReference)F.ensure(doc);};
  D.documents.forEach(ensureLegacy);
  const statuses=F.STATUSES;
  const today=()=>W.philippineToday();
  const canAccess=(doc,output=false,state=W.read())=>Boolean(doc&&X.can('doc-view')&&W.documentPartiesAllowed(doc,state,output));
  const choices=()=>D.residents.filter(row=>row.status==='Verified'&&X.canIdentifyResident(row)).map(row=>H.label(row.id));
  function render(){
    const state=W.read();
    page.innerHTML='<div id="docScope"></div><section class="stats" id="docStats"></section><section class="panel workflow-list" id="table"></section>';
    // Summary cards follow the purok filter (one purok or several).
    const drawStats=(rows,puroks)=>{
      const counts=X.countBy(rows,'status');
      const nowM=today().slice(0,7);
      const releasedNow=rows.filter(d=>d.released&&d.released.slice(0,7)===nowM).length;
      page.querySelector('#docStats').innerHTML=
        X.stat({l:'Awaiting review',v:(counts.Submitted||0)+(counts['Under Review']||0),i:'file-clock',tone:'gold',d:'Submitted or under review',link:{page:'documents',query:{queue:'Awaiting review'},fragment:'table'}})+
        X.stat({l:'Being prepared',v:(counts.Approved||0)+(counts['Preparing Document']||0),i:'printer',tone:'blue',d:'Approved or preparing',link:{page:'documents',query:{status:'Preparing Document'},fragment:'table'}})+
        X.stat({l:'Ready for pickup',v:counts['Ready for Pickup']||0,i:'package-check',tone:'green',d:'Waiting to be claimed',link:{page:'documents',query:{status:'Ready for Pickup'},fragment:'table'}})+
        X.stat({l:'Released this month',v:releasedNow,i:'file-check-2',d:'Counted by release date',link:{page:'documents',query:{status:'Released'},fragment:'table'}});
      page.querySelector('#docScope').innerHTML=X.scopeNote(puroks);X.paint();
    };
    X.table(page.querySelector('#table'),{rows:D.documents.filter(d=>canAccess(d,false,state)),onScope:drawStats,summaryFilters:true,emptyTitle:'No document requests',keys:['name','id','publicReference','type','ref'],tabs:{k:'status',o:statuses},puroks:D.PUROKS,
      filters:[{k:'purok',l:'Purok',o:D.PUROKS},{k:'channel',l:'Channel',o:['Online','Walk-in']},{k:'queue',l:'Queue',o:['Awaiting review','Not yet paid'],test:(row,v)=>v==='Not yet paid'?row.payment?.status==='Unpaid'&&['Approved','Preparing Document','Ready for Pickup'].includes(row.status):['Submitted','Under Review'].includes(row.status)}],
      cols:[{k:'name',l:'Document subject',lead:true,r:d=>X.person(d.name,d.publicReference||d.id)},{k:'type',l:'Document type'},{k:'purok',l:'Purok',r:d=>X.esc(X.shortPurok(d.purok))},{k:'channel',l:'Channel'},{k:'date',l:'Received',r:d=>X.esc(X.fmtDate(d.date))},{k:'status',l:'Status',r:d=>X.badge(d.status)}],onRow:view});
  }
  function manualDocumentCheck(){
    if(!X.can('doc-view'))return;
    const m=X.modal({title:'Check an issued document control number',body:'<div class="grid-form">'+
      H.fields([{n:'control',l:'Document control number',req:1}])+'</div><div data-manual-result role="status"></div>',
      foot:'<button class="btn" data-close>Close</button><button type="button" class="btn primary" id="check-control">Check control number</button>'});
    m.$('#check-control').onclick=()=>{
      const control=H.extract(m.el).control?.toUpperCase(),state=W.read();
      const doc=X.can('doc-view')&&control&&D.documents.find(row=>row.issued&&
        (row.issuance?.control||row.ref)===control&&canAccess(row,false,state));
      m.$('[data-manual-result]').innerHTML=doc?H.kv([['Control number',control],['Type',doc.type],['Issued',doc.issued],
        ['Validity',F.validity(doc,today())],['Record scope',doc.issuance?'Fictional simulated issuance':'Legacy issuance history']]):
        '<p>No accessible issued document matched that control number.</p>';
    };
  }

  const labels={start:'Start review',resume:'Resume review',approve:'Approve request',correction:'Request correction',
    hold:'Await requirements',reject:'Reject request',cancel:'Cancel request',prepare:'Start preparing',
    'save-draft':'Save prepared document',issue:'Record simulated issuance',ready:'Mark ready for pickup',
    pay:'Record payment',exempt:'Record exemption',claim:'Verify claimant',release:'Release document',
    reprint:'Record authorized reprint',void:'Void document',revoke:'Revoke document','office-correction':'Return office-assisted correction to review'};
  const alert='<p class="workflow-issue" role="alert" data-issue></p>';
  const payLabel=d=>{const p=d.payment||{};return p.status==='Paid'?'Paid · PHP '+p.amount+' · '+p.receipt:
    p.status==='Exempt'?'Exempt':p.status==='Unpaid'?'Unpaid · PHP '+d.fee:'No payment required';};
  const room=(name,content)=>H.section(name,content);
  const actionButton=(label,key)=>'<button type="button" class="btn" data-doc-action="'+key+'">'+X.esc(label)+'</button>';
  const parameter=(n,l,t='text',o)=>({n,l,t,o,span:'all'});
  const formatDate=value=>value?H.recordDate(value):'—';

  function reload(id){
    W.applyRecords();render();
    return D.documents.find(row=>row.id===id);
  }

  function showEvidence(doc,rule,download){
    if(!canAccess(doc,download))return;
    const file=W.documentEvidenceFile(doc.id,rule,download);
    if(!file){X.toast('Evidence unavailable','An applicable supporting document permission is required.');return;}
    if(!download){F.previewAttachment(file);return;}
    const content=Uint8Array.from(atob(file.content),char=>char.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([content],{type:file.mime}));
    const link=document.createElement('a');link.href=url;link.download=file.name;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }

  function verification(doc,type,parent){
    parent.close();
    const actions=W.documentActions(doc,type);
    const rows=W.documentRequirementRows(doc,type);
    const review=doc.review||{};
    const fields=[parameter('resident','Verified document subject, if available','select',choices()),
      ...(X.can('review-resident')&&X.can('residents')?[parameter('pendingRegistration','Existing registration reference')]:[]),
      ...(X.can('doc-verify')?[parameter('method','Verification method','select',W.reviewMethods),
        parameter('identity','Applicant and subject identity verified','check'),
        parameter('duplicates','Duplicate and identity checks completed','check'),
        parameter('eligibility','Document eligibility verified','check'),
        ...(doc.flags?.representative?[parameter('authority','Representative authority verified','check')]:[]),
        ...(type.eligibility.includes('nonresident')?[parameter('nonresident','Approved nonresident eligibility verified','check')]:[]),
        parameter('findings','Internal verification findings','textarea')]:[])];
    const m=X.modal({title:'Verify Information',sub:doc.publicReference||doc.id,size:'lg',
      body:'<div class="workflow-stack">'+H.kv([['Identity',review.identity?'Verified':'Pending'],['Duplicate review',review.duplicates?'Verified':'Pending'],
        ['Eligibility',review.eligibility?'Verified':'Pending'],['Representative authority',doc.flags?.representative?(review.authority?'Verified':'Pending'):'Not applicable'],
        ['Linked registration',review.pendingRegistration],['Approval outstanding',W.documentPendingRequirements(doc,type,'Approval').join(', ')||'None'],
        ['Outstanding through issuance',W.documentPendingRequirements(doc,type,'Issuance').join(', ')||'None'],
        ['Outstanding through release',W.documentPendingRequirements(doc,type,'Release').join(', ')||'None']])+
        (actions.includes('save-review')?'<form id="save-review" class="grid-form">'+
        H.fields(fields,{resident:doc.resident?H.label(doc.resident):undefined})+
        '<div class="span-all"><button class="btn primary" type="submit">Save verification details</button></div>'+alert+'</form>':'')+
        (rows.length?F.requirementStages.map(stage=>{
          const applicable=rows.filter(({rule})=>rule.stage===stage);
          return applicable.length?'<section class="workflow-stack"><h3>Before '+X.esc(stage.toLowerCase())+'</h3>'+
            applicable.map(({rule,evidence,check})=>room(rule.label,
          H.kv([['Applicability',[rule.mandatory?'Required':'Optional',rule.condition==='Always'?'':rule.condition].filter(Boolean).join(' · ')],
            ['Evidence status',F.evidenceStatus(check||evidence)],['Method provided',F.methodLabels[evidence?.method]],
            ['Verification source',check?.method],['Online verification',rule.kind==='Evidence'?(rule.onlineAcceptance===false?'Not accepted':'Allowed when the evidence meets policy'):undefined],
            ['Original presentation',rule.originalStage?(check?.originalVerified?'Original checked':F.originalNotice(rule)):'Not separately required'],
            ['Outstanding action',check?.status==='Verified'?(rule.originalStage&&!check.originalVerified?'Check the original document':'None'):
              check?.status==='Not Applicable'?'None':rule.mandatory||evidence?'Review or obtain applicable evidence':'Optional evidence not provided'],
            ['Accepted evidence',rule.acceptedEvidence?.join(', ')],['Evidence selected',check?.evidenceKind||evidence?.evidenceKind],
            ['Owner',evidence?.owner],['File',X.can('view-supporting-documents')?evidence?.file?.name:undefined],
            ['Verification findings',X.can('doc-review')?check?.findings:undefined]])+
          (X.can('doc-review')?verificationHistory(doc,rule.id):'')+
          (evidence?.file&&X.can('view-supporting-documents')?'<div class="workflow-actions">'+
            '<button class="btn sm" type="button" data-preview="'+X.esc(rule.id)+'">Preview evidence</button>'+
            (X.can('download-supporting-documents')&&canAccess(doc,true)?'<button class="btn sm" type="button" data-download="'+X.esc(rule.id)+'">Download evidence</button>':'')+'</div>':'')+
          (actions.includes('verify')?'<form class="grid-form" data-check="'+X.esc(rule.id)+'">'+
            H.fields([parameter('status','Outcome','select',W.documentCheckStatuses.filter(status=>status!=='Not Applicable'||!rule.mandatory)),
              parameter('method','Method','select',W.reviewMethods),
              ...(rule.originalStage||rule.methods?.includes('Present Later')?[parameter('physical','Physically presented to staff','check')]:[]),
              ...(rule.acceptedEvidence?.length?[parameter('evidenceKind','Accepted evidence reviewed','select',rule.acceptedEvidence)]:[]),
              parameter('findings','Internal findings','textarea')],{status:check?.status,method:check?.method,evidenceKind:check?.evidenceKind||evidence?.evidenceKind})+
            '<div class="span-all"><button type="submit" class="btn">Save requirement outcome</button></div>'+alert+'</form>':''))).join('')+'</section>':'';
        }).join(''):'<p>No separate requirements apply.</p>')+
        '</div>',
      foot:'<button class="btn" data-close>Close</button><button class="btn primary" id="return-request">Return to request</button>'});
    const parentStub={close(){}};
    m.$('#return-request').onclick=()=>{m.close();view(reload(doc.id));};
    function save(form,action,input){
      try {
        W.changeDocumentRequest(doc.id,action,input,doc.revision||0);
        m.close();verification(reload(doc.id),type,parentStub);
      }catch(error){H.issue(form,error);}
    }
    const saveReview=m.$('#save-review');
    if(saveReview)saveReview.onsubmit=event=>{
      event.preventDefault();const values=H.extract(saveReview);
      save(saveReview,'save-review',{...values,resident:H.chosen(values.resident)});
    };
    for(const form of m.$$('[data-check]'))form.onsubmit=event=>{
      event.preventDefault();save(form,'verify',{...H.extract(form),requirement:form.dataset.check});
    };
    for(const button of m.$$('[data-preview]'))button.onclick=()=>showEvidence(doc,button.dataset.preview,false);
    for(const button of m.$$('[data-download]'))button.onclick=()=>showEvidence(doc,button.dataset.download,true);
  }
  function verificationHistory(doc,requirement) {
    const outcomes=(doc.events||[]).filter(event=>event.verification?.requirement===requirement);
    return outcomes.length?'<details><summary>Requirement verification history</summary><ul>'+
      outcomes.map(({verification})=>'<li>'+X.esc(verification.status+' · '+verification.method+
        (verification.evidenceKind?' · '+verification.evidenceKind:'')+' · '+
        formatDate(verification.at)+' · '+verification.by)+'<p>'+X.esc(verification.findings)+'</p></li>').join('')+'</ul></details>':'';
  }

  function decisionFields(action,doc,type){
    const reason=parameter('reason','Internal reason','textarea');
    const instructions=parameter('instructions','Resident-facing instructions','textarea');
    if(['hold','reject','cancel'].includes(action))return [reason,instructions];
    if(action==='correction')return [reason,instructions,
      ...[...type.allowedFields,...W.documentRequirementRows(doc,type).map(({rule})=>rule.id)]
        .map(key=>parameter('scope_'+key,F.intakeFields[key]||type.requirements.find(rule=>rule.id===key)?.label,'check'))];
    if(action==='issue')return [parameter('signed','Confirm simulated authorized signing','check')];
    if(action==='ready')return [parameter('pickupDate','Ready from','date'),parameter('notice','Private pickup instructions','textarea')];
    if(action==='pay')return [parameter('amount','Amount paid','number'),parameter('receipt','Official receipt reference'),
      parameter('date','Payment date','date'),parameter('reason','Reason if correcting a prior payment','textarea')];
    if(action==='exempt')return [parameter('authority','Applicable exemption','select',type.exemptions),reason];
    if(action==='claim')return [parameter('relationship','Claimant relationship','select',['Applicant','Authorized representative']),
      parameter('idChecked','Claimant’s identity verified','check'),parameter('authorityChecked','Representative authority verified, if applicable','check'),
      parameter('findings','Private verification findings','textarea')];
    if(action==='save-draft'&&(doc.typeId==='business-clearance'||doc.type==='Barangay Business Clearance'))
      return [parameter('business','Verified linked business','select',D.businesses.filter(row=>row.owner===doc.resident&&row.status==='Operating')
        .map(row=>row.id+' — '+row.name))];
    if(action==='office-correction')return [reason,
      ...W.documentFieldsFor(type).filter(field=>doc.correction.scope.includes(field.n))
        .map(field=>({...field,n:'office_'+field.n,req:false}))];
    return ['reprint','void','revoke'].includes(action)?[reason]:[];
  }
  function perform(doc,type,allowed,parent){
    parent.close();
    const m=X.modal({title:'Make a Decision',sub:doc.publicReference||doc.id,size:'lg',
      body:'<div class="workflow-stack"><label class="field"><span class="label">Action</span><select class="input" id="document-action">'+
        '<option value="">Choose an action</option>'+allowed.map(action=>'<option value="'+action+'">'+X.esc(labels[action])+'</option>').join('')+
        '</select></label><div id="action-fields"></div><p class="notice">Saving verification details is a separate action. View or print does not record issuance or release.</p>'+
        alert+'</div>',foot:'<button class="btn" id="return-request">Return to request</button><button class="btn primary" id="apply-action" disabled>Continue</button>'});
    const picker=m.$('#document-action'),button=m.$('#apply-action');
    picker.onchange=()=>{
      const action=picker.value;
      m.$('#action-fields').innerHTML='<div class="grid-form">'+(action?H.fields(decisionFields(action,doc,type),
        {pickupDate:today(),date:today(),amount:doc.fee}):'')+'</div>';
      button.disabled=!action;button.textContent=labels[action]||'Continue';X.paint();
    };
    m.$('#return-request').onclick=()=>{m.close();view(reload(doc.id));};
    button.onclick=async()=>{
      const action=picker.value;
      if(!allowed.includes(action)||button.disabled)return;
      button.disabled=true;
      try{
        const input=H.extract(m.el);
        input.scope=Object.keys(input).filter(key=>key.startsWith('scope_')&&input[key]===true).map(key=>key.slice(6));
        if(action==='office-correction')input.values=Object.fromEntries(Object.entries(input)
          .filter(([key,value])=>key.startsWith('office_')&&value).map(([key,value])=>[key.slice(7),value]));
        if(input.business)input.business=input.business.split(' — ',1)[0];
        input.confirmed=await X.confirmBox({title:labels[action]+'?',text:'This action applies to the current request and will be recorded in its history.',
          ok:labels[action],danger:['reject','cancel','void','revoke'].includes(action)});
        if(!input.confirmed)return;
        W.changeDocumentRequest(doc.id,action,input,doc.revision||0);
        const next=reload(doc.id);
        m.close();X.toast('Document action recorded',labels[action]);
        if(action==='reprint')viewSample(next,{close(){}},true);
        else view(next);
      }catch(error){H.issue(m.el,error);}
      finally{button.disabled=false;}
    };
  }
  function viewSample(doc,parent,reprint=false){
    if(!canAccess(doc)||!X.can('doc-view'))return;
    parent.close();
    const resident=U.byId[doc.resident];
    const m=X.modal({title:reprint?'Authorized sample reprint':'Prepared sample document',size:'lg',
      body:X.certificate(doc,resident)+alert,foot:'<button class="btn" id="return-request">Return to request</button>'+
      (canSampleOutput(doc,'doc-print',reprint)?'<button class="btn" id="print-sample">Print Sample</button>':'')+
      (canSampleOutput(doc,'doc-pdf',reprint)?'<button class="btn primary" id="download-sample">Download Sample PDF</button>':'')});
    H.prepareRecordPreview(m,'Formal sample document');
    const print=m.$('#print-sample'),pdf=m.$('#download-sample');
    const disableOutputs=disabled=>{for(const control of [print,pdf])if(control)control.disabled=disabled;};
    m.$('#return-request').onclick=()=>{m.close();view(reload(doc.id));};
    print?.addEventListener('click',()=>{
      try{
        if(!canSampleOutput(doc,'doc-print',reprint))return;
        H.printPrintable(X.documentSampleRecord(doc,resident,'doc-print',reprint),()=>canSampleOutput(doc,'doc-print',reprint));
        if(reprint)disableOutputs(true);
      }catch(error){H.issue(m.el,error);}
    });
    pdf?.addEventListener('click',async()=>{
      if(!canSampleOutput(doc,'doc-pdf',reprint))return;
      if(reprint&&print)print.disabled=true;
      const finished=await X.downloadDocPdf(doc,resident,pdf,{reprint});
      if(reprint)disableOutputs(finished);
    });
  }
  function canSampleOutput(doc,grant,reprint){
    const state=W.read();
    const current=state.documents[doc.id]||D.documents.find(row=>row.id===doc.id);
    return Boolean(current&&(current.revision||0)===(doc.revision||0)&&canAccess(current,true)&&X.can(grant)&&
      !current.invalidation&&(!current.issuance||reprint&&X.can('doc-reprint')&&current.events?.at(-1)?.action==='reprint'&&
        F.validity(current,today())!=='Expired')&&
      !X.clearanceHold(current,current.issuance?.person||U.byId[current.resident]||current.subject));
  }
  function view(doc){
    if(!doc||!canAccess(doc))return;
    const state=W.read(),type=F.requestConfiguration(state,doc);
    const actions=type?W.documentActions(doc,type).filter(action=>!['verify','save-review'].includes(action)):[];
    const applicant=doc.applicant||{},subject=doc.subject;
    const paper={title:'Document Request Record',filename:'request-'+doc.id,
      metadata:[['Request reference',doc.publicReference||doc.id],['Document type',doc.type],['Status',doc.status],
        ['Source',doc.channel],['Request date',formatDate(doc.date)],['Requirement version',doc.configurationVersion||'Legacy request']],
      sections:[{title:'Submitted information',fields:[['Applicant',U.fullName(applicant)||doc.name],
        ...(subject&&doc.flags?.representative?[['Document subject',U.fullName(subject)],
          ['Declared relationship',doc.flags.relationship==='Other'?doc.flags.relationshipOther:doc.flags.relationship]]:[]),
        ['Declared registration status',doc.flags?.registrationStatus],
        ...(type?.allowedFields.includes('address')||!type&&applicant.address?[['Declared address',applicant.address]]:[]),
        ['Purok',doc.purok],['Purpose',doc.purpose],['Purpose category',doc.flags?.purposeCategory],
        ...['business','businessNature','businessLocation'].filter(field=>type?.allowedFields.includes(field)||
          !type&&doc.type==='Barangay Business Clearance'&&applicant[field]).map(field=>[F.intakeFields[field],applicant[field]])]}]};
    const activity=(doc.events||[]).length?room('Recorded actions','<ul>'+doc.events.map(event=>'<li>'+
      X.esc((labels[event.action]||event.action)+' · '+formatDate(event.at)+' · '+event.by)+
      (event.reason&&X.can('doc-review')?' · '+X.esc(event.reason):'')+'</li>').join('')+'</ul>'):'';
    const history=(doc.history||[]).length?room('Request status history','<ol class="doc-hist">'+doc.history.map(entry=>'<li>'+
      X.esc(entry.status+' · '+formatDate(entry.at))+'</li>').join('')+'</ol>'):'';
    const linked=doc.resident&&U.byId[doc.resident];
    const m=X.modal({title:doc.type,sub:doc.publicReference||doc.id,size:'lg',
      body:'<div class="workflow-stack">'+H.printableMarkup(paper)+room('Verified information',
        linked?H.residentLink(linked):'<p>Verified resident linkage pending or handled under the applicable policy.</p>')+
        room('Preparation, validity and release',H.kv([['Payment',X.can('doc-pay')||X.can('doc-release')?payLabel(doc):undefined],
          ['Control number',doc.issuance?.control||doc.ref],['Issued',formatDate(doc.issued)],['Pickup date',formatDate(doc.pickup?.date)],
          ['Released',formatDate(doc.released)],['Validity',F.validity(doc,today())]]))+
        (doc.issued&&!doc.issuance?'<p class="notice">Original issued-document snapshot unavailable for this historical request.</p>':'')+
        (!doc.publicReference&&X.can('doc-review')&&doc.code?room('Legacy private tracking',H.kv([['Private tracking code',doc.code]])):'')+
        history+activity+'</div>',foot:'<button class="btn" data-close>Close</button>'+
        (type&&X.can('doc-review')?actionButton('Verify Information','verify'):'')+
        (actions.length?actionButton('Make a Decision','decision'):'')+
        (X.can('doc-view')&&(doc.draft||doc.issuance||!doc.typeId&&['Approved','Preparing Document','Ready for Pickup','Released'].includes(doc.status))?
          actionButton(doc.issuance?'View issued sample':doc.draft?'View prepared document':'View unissued copy','sample'):'')});
    H.prepareRecordPreview(m,'Document request record');
    m.$('[data-doc-action=verify]')?.addEventListener('click',()=>verification(doc,type,m));
    m.$('[data-doc-action=decision]')?.addEventListener('click',()=>perform(doc,type,actions,m));
    m.$('[data-doc-action=sample]')?.addEventListener('click',()=>viewSample(doc,m));
  }
  function configurations(){
    if(!X.can('doc-configure'))return;
    const table=F.catalog(W.read());
    const m=X.modal({title:'Document configurations',size:'lg',body:'<div class="workflow-stack">'+
      '<p class="notice gold">These versions describe fictional policies. Existing requests keep their original configuration.</p>'+
      table.map(type=>room(type.name,H.kv([['Version',type.version],['Availability',type.active?'Active':'Inactive'],
        ['Channels',type.channels.join(', ')],['Last change',formatDate(type.changedAt)],['Changed by',type.changedBy]])+
        '<button class="btn" data-config-edit="'+X.esc(type.id)+'">Edit configuration</button>')).join('')+'</div>',
      foot:'<button class="btn" data-close>Close</button><button class="btn primary" id="add-document-type">Add provisional type</button>'});
    m.$('#add-document-type').onclick=()=>{m.close();editConfiguration(null);};
    for(const button of m.$$('[data-config-edit]'))button.onclick=()=>{
      m.close();editConfiguration(table.find(type=>type.id===button.dataset.configEdit));
    };
  }
  function editConfiguration(existing){
    const first=F.configuration(W.read(),'clearance');
    const model=existing||{...first,id:'',name:'',fee:0,requirements:[],exemptions:[],prefix:'',version:0};
    const definitions=[...(!existing?[parameter('id','Stable identifier, for example residency-copy')]:[]),
      parameter('name','Display name'),parameter('description','Description','textarea'),
      parameter('eligibility','Eligibility','select',F.eligibility),parameter('approval','Approval permission','select',F.approvedRoutes),
      parameter('fee','Sample fee','number'),parameter('exemptions','Provisional exemptions, one per line','textarea'),
      parameter('validityDays','Validity in days, leave blank when unconfigured','number'),parameter('prefix','Sample control number prefix'),
      parameter('policySource','Policy source or reference'),parameter('effectiveDate','Effective date (Philippine time)','date'),
      parameter('approvalStatus','Policy approval status','select',['Provisional','Approved policy recorded']),
      parameter('processing','Processing instructions','textarea'),parameter('pickup','Pickup instructions','textarea'),
      parameter('templateText','Sample template wording','textarea'),parameter('signatory','Sample signatory designation'),
      parameter('online','Available online','check'),parameter('walkIn','Available for walk-in','check'),parameter('active','Active','check'),
      parameter('reason','Reason for this version','textarea')];
    const state=W.read(),versions=existing?F.versions(state,existing.id):[];
    const fields=Object.entries(F.intakeFields);
    const checks=(prefix,value)=>H.fields(fields.map(([name,label])=>parameter(name,label,'check')),
      Object.fromEntries(value.map(key=>[key,true])),prefix);
    const m=X.modal({title:existing?'Edit document configuration':'Add document configuration',size:'lg',
      body:'<div class="workflow-stack"><div class="grid-form" data-configuration-fields>'+H.fields(definitions,{...model,exemptions:model.exemptions.join('\n'),
        validityDays:model.validityDays??'',approvalStatus:model.approvalStatus||'Provisional',
        online:model.channels.includes('Online'),walkIn:model.channels.includes('Walk-in'),reason:''})+'</div>'+
        room('Information to collect','<div class="grid-form">'+checks('allowed_',model.allowedFields)+'</div>')+
        room('Mandatory information','<div class="grid-form">'+checks('required_',model.requiredFields)+'</div>')+
        room('Applicable requirements','<div id="configuration-requirements"></div><button type="button" class="btn" id="add-requirement">Add requirement</button>')+
          (versions.length?room('Version history','<ul>'+versions.map(type=>'<li>'+
            X.esc('Version '+type.version+' · '+(type.approvalStatus||'Provisional')+' · '+formatDate(type.effectiveDate)+
              ' · '+(type.policySource||'Previous configuration')+' · '+type.changedBy+' · '+type.reason)+'</li>').join('')+'</ul>'):'')+alert+'</div>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save-configuration">Save configuration version</button>'});
    const target=m.$('#configuration-requirements');
    function captureRequirements(){
      return [...target.querySelectorAll('[data-requirement-row]')].map(row=>{
        const value=H.extract(row);
        return {id:value.id,label:value.label,kind:value.kind,field:value.field,mandatory:value.mandatory,
          condition:value.condition,stage:value.stage,methods:F.methods.filter((_,index)=>value['method'+index]===true),
          onlineAcceptance:value.onlineAcceptance,originalStage:value.kind==='Evidence'&&F.requirementStages.includes(value.originalStage)?value.originalStage:'',
          acceptedEvidence:(value.acceptedEvidence||'').split(/\r?\n/).map(item=>item.trim()).filter(Boolean),
          purposes:F.purposeOptions.filter((_,index)=>value['purpose'+index]===true)};
      });
    }
    function draw(requirements){
      target.innerHTML=requirements.map((rule,index)=>'<fieldset class="workflow-member" data-requirement-row><legend>Requirement '+(index+1)+'</legend><div class="grid-form">'+
        H.fields([parameter('id','Stable requirement identifier'),parameter('label','Label'),parameter('kind','Kind','select',['Evidence','Information']),
          parameter('field','Applicable field for an information requirement','select',fields.map(([key])=>key)),
          parameter('condition','Applies when','select',F.conditions),parameter('stage','Required before','select',F.requirementStages),
          parameter('onlineAcceptance','Allow staff to verify from a submitted file (Evidence only)','check'),
          parameter('originalStage','Original must be shown before (Evidence only)','select',['No separate original',...F.requirementStages]),
          parameter('mandatory','Mandatory','check'),parameter('acceptedEvidence','Accepted evidence options, one per line','textarea'),
          ...F.purposeOptions.map((purpose,i)=>parameter('purpose'+i,purpose+' (for Selected purpose)','check')),
          ...F.methods.map((method,i)=>parameter('method'+i,F.methodLabels[method],'check'))],
          {...rule,onlineAcceptance:rule.onlineAcceptance!==false,originalStage:rule.originalStage||'No separate original',
            acceptedEvidence:(rule.acceptedEvidence||[]).join('\n'),
            ...Object.fromEntries(F.purposeOptions.map((purpose,i)=>['purpose'+i,rule.purposes?.includes(purpose)])),
            ...Object.fromEntries(F.methods.map((method,i)=>['method'+i,rule.methods?.includes(method)]))})+
          '</div><button type="button" class="btn sm" data-remove="'+index+'">Remove requirement</button></fieldset>').join('');
      for(const button of target.querySelectorAll('[data-remove]'))
        button.onclick=()=>draw(captureRequirements().filter((_,index)=>index!==Number(button.dataset.remove)));
      X.paint();
    }
    m.$('#add-requirement').onclick=()=>draw([...captureRequirements(),{id:'',label:'',kind:'Evidence',
      condition:'Always',stage:'Approval',mandatory:true,methods:['Present Later']}]);
    m.$('#save-configuration').onclick=()=>{
      try{
        const values=H.extract(m.$('[data-configuration-fields]'));
        const allowed=H.extract(m.el,'allowed_'),required=H.extract(m.el,'required_');
        W.saveDocumentConfiguration({...values,id:existing?.id||values.id,requirements:captureRequirements(),
          channels:[...(values.online?['Online']:[]),...(values.walkIn?['Walk-in']:[])],
          allowedFields:fields.filter(([key])=>allowed[key]).map(([key])=>key),
          requiredFields:fields.filter(([key])=>required[key]).map(([key])=>key),
          exemptions:(values.exemptions||'').split(/\r?\n/).filter(line=>line.trim())},model.version);
        m.close();configurations();X.toast('Document configuration saved');
      }catch(error){H.issue(m.el,error);}
    };
    draw(model.requirements);
  }

  function create(pre){
    if(!X.can('doc-receive'))return;
    const catalog=F.catalog(W.read(),today()).filter(type=>type.active&&type.channels.includes('Walk-in'));
    if(!catalog.length){X.toast('Walk-in requests unavailable','No active types allow walk-in intake.');return;}
    const intent=W.id('INT');
    const defs=[{n:'resident',l:'Verified document subject, if available',t:'select',o:choices()},
      {n:'type',l:'Document type',t:'select',o:catalog.map(type=>type.name),req:1}];
    const m=X.modal({title:'New walk-in request',size:'lg',body:'<div class="workflow-stack"><div class="grid-form">'+
      H.fields(defs,{resident:pre?.status==='Verified'&&X.canIdentifyResident(pre)?H.label(pre.id):undefined,type:catalog[0].name})+
      '</div><div data-walk-in></div><p class="workflow-issue" role="alert" data-issue></p></div>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn" id="review">Enter request information</button><button class="btn primary" id="save" disabled>Create request</button>'});
    const target=m.$('[data-walk-in]');
    let capture;
    function preview(){
      capture=null; m.$('#save').disabled=true;
      const type=catalog.find(row=>row.name===m.$('[name=type]').value);
      target.innerHTML=type?F.previewMarkup(type):'';
      X.paint();
    }
    m.$('[name=type]').onchange=preview;
    m.$('[name=resident]').onchange=preview;
    m.$('#review').onclick=()=>{
      const type=catalog.find(row=>row.name===m.$('[name=type]').value);
      if(!type)return;
      const person=U.byId[H.chosen(m.$('[name=resident]').value)];
      const draft=person&&X.canIdentifyResident(person)?{...W.fromRecord(person),subject:person}:{};
      target.innerHTML=F.intakeMarkup(type,draft)+'<label class="check"><input type="checkbox" name="attested">'+
        '<span>I checked that the requester agrees to submit this fictional request for review.</span></label>';
      capture=F.bindIntake(target,type,draft);
      m.$('#save').disabled=false;
      X.paint();
    };
    m.$('#save').onclick=()=>{
      try{
        if(!capture)return;
        const result=W.submitWalkInDocumentRequest({...capture(),declared:m.$('[name=attested]').checked,
          resident:H.chosen(m.$('[name=resident]').value)},intent);
        W.applyRecords();render();m.close();
        const ordinary=W.ordinaryDocumentReceipt({intentId:intent});
        const receipt=X.modal({title:'Walk-in request created',size:'sm',body:'<div class="workflow-stack">'+
          '<p>Give the requester the reference and keep the private tracking credential confidential.</p>'+
          H.confirmationReference(result.id)+(ordinary?F.ordinaryReceiptActions({
            print:Boolean(W.ordinaryDocumentReceipt({intentId:intent,operation:'print'})),
            pdf:Boolean(W.ordinaryDocumentReceipt({intentId:intent,operation:'pdf'}))
          }):'')+H.credentialMarkup(result)+'</div>',foot:'<button class="btn primary" data-close>Done</button>'});
        H.bindConfirmationReference(receipt.el);
        H.bindCredentials(receipt.el,result,()=>W.documentReceipt(intent)?.pin===result.pin);
        if(ordinary)F.bindOrdinaryReceipt(receipt.el,operation=>W.ordinaryDocumentReceipt({intentId:intent,operation}));
      }catch(error){H.issue(m.el,error);}
    };
    preview();
  }
  document.querySelector('#document-config')?.addEventListener('click',configurations);
  document.querySelector('#manual-document-check')?.addEventListener('click',manualDocumentCheck);
  document.querySelector('#new')?.addEventListener('click',()=>create());render();
  const h=decodeURIComponent(location.hash.slice(1));if(h.startsWith('new-')&&X.can('doc-receive'))create(U.byId[h.slice(4)]);else{const d=D.documents.find(d=>d.id===h);if(d)view(d);}
})();
