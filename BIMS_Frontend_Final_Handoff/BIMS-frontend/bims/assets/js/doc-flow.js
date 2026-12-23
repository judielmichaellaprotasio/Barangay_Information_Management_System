/* Document request flow helpers (Judiel J-06: tracking, preparation, pickup and release).
   Approved → Preparing Document → Ready for Pickup → Released.
   Prototype only: tracking codes, history and payment records live in this browser.
   The backend must generate codes, enforce transitions and log every change. */
(function () {
  const D = BIMS.data;
  const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, easy to read aloud
  const newCode = () => {
    const n = crypto.getRandomValues(new Uint32Array(6));
    return Array.from(n, (x) => CHARS[x % CHARS.length]).join("");
  };
  const pad2 = (n) => String(n).padStart(2, "0");
  const stamp = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  // Returns a copy of the request with one more history entry.
  const withHistory = (doc, status, by, reason = "") => ({
    ...doc,
    history: [...(doc.history || []), { status, at: stamp(), by, ...(reason ? { reason } : {}) }],
  });
  // Older records (made before tracking existed) get a code and a history on first use.
  const ensure = (doc) => {
    if (!doc.code) doc.code = newCode();
    if (!Array.isArray(doc.history) || !doc.history.length) doc.history = [{ status: "Submitted", at: (doc.date || "") + "T08:00", by: doc.channel === "Online" ? "Requester (online form)" : doc.staff || "Barangay staff" }];
    if (!doc.payment) doc.payment = doc.fee ? { status: "Unpaid", amount: doc.fee } : { status: "Not required" };
    return doc;
  };
  const feeOf = (type) => D.DOC_TYPES.find((t) => t.name === type)?.fee || 0;
  const text = value => typeof value === 'string' ? value.trim() : '';
  const methods = ['Upload', 'Camera', 'Present Later', 'Staff assistance', 'Declared', 'Existing verified record'];
  const conditions = ['Always', 'Representative', 'Newly registered', 'Rented business', 'Selected purpose'];
  const eligibility = ['Verified resident', 'Verified resident or approved nonresident'];
  const intakeFields = {first:'First name', middle:'Middle name', last:'Last name', suffix:'Suffix', dob:'Date of birth',
    contact:'Contact number', purok:'Purok', purpose:'Purpose', address:'Address', business:'Business name',
    businessNature:'Nature of business',businessLocation:'Business location'};
  const correctionFields = ['contact', 'purpose', 'address', 'business','businessNature','businessLocation'];
  const purposeOptions=['Employment','Medical assistance','Educational assistance','Business application','Business renewal','Other'];
  const registrationOptions=['Already registered','Registration pending','Not yet registered','Not sure'];
  const relationships=['Parent','Legal guardian','Spouse','Child','Sibling','Household member','Other'];
  const identification=['National ID','Driver’s License','Passport','Postal ID','Voter ID or certification','School ID','Other locally accepted identification'];
  const methodLabels={Upload:'Upload a document',Camera:'Take a photo','Present Later':'Present at the barangay hall',
    'Staff assistance':'Request staff assistance',Declared:'Declare information','Existing verified record':'Ask staff to check an existing verified record'};
  const eligibilityLabels={'Verified resident':'Staff must verify the resident record.',
    'Verified resident or approved nonresident':'Staff must verify the resident record or confirm that a nonresident request is eligible.'};
  const statuses = [...D.DOC_STATUSES, 'Awaiting Requirements'];
  const types = ['clearance', 'residency', 'indigency', 'business-clearance', 'good-moral'];
  const approvedRoutes = ['Ordinary approval', 'Secretary approval'];
  const requirementStages = ['Approval', 'Issuance', 'Release'];
  const requiredIdentity = ['first', 'last', 'dob', 'purpose'];
  const defaultFields = Object.keys(intakeFields).filter(field => !['address','business','businessNature','businessLocation'].includes(field));
  const defaultExemptions = ['Approved barangay exemption'];
  const evidence = (id, label, stage='Approval', condition='Always', allowRecord=false) => ({
    id, label, kind:'Evidence', mandatory:true, stage, condition,
    methods:methods.filter(method => method!=='Existing verified record'||allowRecord)
  });
  const defaults = D.DOC_TYPES.map((type,i) => {
    const id = types[i];
    const requirements = [evidence('identity','Identity evidence', 'Approval', 'Always', true),
      evidence('authority','Representative authority', 'Approval', 'Representative')];
    if(id==='clearance') requirements.push(evidence('ctc','Community tax certificate', 'Release'));
    if(id==='residency') requirements.push(evidence('residency','Proof of residency', 'Approval','Newly registered',true));
    if(id==='business-clearance') requirements.push(evidence('business-registration','Business registration'),
      evidence('lease','Proof of lease', 'Release','Rented business'));
    return {id, name:type.name, description:'Request a '+type.name.toLowerCase()+' for the declared purpose.',
      eligibility:'Verified resident', approval:'Ordinary approval', active:true, channels:['Online','Walk-in'],
      fee:type.fee, exemptions:type.fee?defaultExemptions.slice():[], validityDays:null,
      processing:'Staff will check the requirements and confirm the processing time.',
      pickup:'Bring your request reference and applicable original requirements to the barangay hall.',
      prefix:['BC','CR','CI','BBC','CGMC'][i], signatory:'Authorized signatory (sample designation)',
      templateText:'This sample records the verified information and purpose authorized for the request.',
      allowedFields:[...defaultFields,...(id==='business-clearance'?['business']:[])],
      requiredFields:[...requiredIdentity,...(id==='business-clearance'?['business']:[])],
      requirements, version:1, changedAt:null, changedBy:'Prototype seed', reason:'Provisional configuration'};
  });
  const provisionals=defaults.map(type=>{
    const accepted=(id,label,options,extra={})=>({...evidence(id,label,extra.stage,extra.condition,extra.allowRecord),acceptedEvidence:options,...extra});
    const requirements=[accepted('identity','Accepted identification',identification,{allowRecord:true}),
      accepted('authority','Proof you may request for this person',['Authorization letter','Proof of guardianship','Other authority accepted by staff'],
        {condition:'Representative'})];
    if(['clearance','residency','indigency','good-moral'].includes(type.id))
      requirements.push(accepted('residency','Evidence of residency',['Verified resident record','Prior barangay record',
        'Proof of address','Other residence evidence accepted by staff'],{allowRecord:true}));
    if(type.id==='indigency'){
      requirements.push(accepted('circumstances','Staff assessment of circumstances',['Staff assessment at the barangay hall'],
        {methods:['Staff assistance','Present Later']}));
      requirements.push(accepted('medical-purpose','Evidence for medical assistance',['Medical referral','Hospital or pharmacy estimate','Other evidence accepted by staff'],
        {condition:'Selected purpose',purposes:['Medical assistance'],mandatory:false}));
      requirements.push(accepted('education-purpose','Evidence for educational assistance',['Enrollment confirmation','School fee assessment','Other evidence accepted by staff'],
        {condition:'Selected purpose',purposes:['Educational assistance'],mandatory:false}));
    }
    if(type.id==='business-clearance'){
      requirements.push(accepted('business-registration','Business registration',['DTI registration','SEC registration','CDA registration',
        'Other registration evidence accepted by staff']));
      requirements.push(accepted('lease','Evidence of rented business premises',['Lease agreement','Permission from the property owner','Other premises evidence accepted by staff'],
        {condition:'Rented business',stage:'Release'}));
      requirements.push(accepted('previous-clearance','Previous business clearance',['Previous barangay business clearance','Other renewal evidence accepted by staff'],
        {condition:'Selected purpose',purposes:['Business renewal'],mandatory:false}));
    }
    if(type.id==='good-moral')
      requirements.push(accepted('endorsement','Endorsement or staff assessment',['Purok endorsement','Authorized staff assessment'],
        {mandatory:false}));
    const businessFields=type.id==='business-clearance'?['businessNature','businessLocation']:[];
    return {...type,version:2,requirements,policySource:'Phase 7 corrections, fictional barangay configuration',
      approvalStatus:'Provisional',effectiveDate:'2026-12-20',reason:'Document-specific provisional requirements',
      allowedFields:[...type.allowedFields,'address',...businessFields],
      requiredFields:[...type.requiredFields,...businessFields]};
  });
  function versions(state,id) {
    const recorded=state?.documentConfigurations?.[id]||[];
    const byVersion=new Map(defaults.concat(provisionals).filter(type=>type.id===id).map(type=>[type.version,type]));
    for(const row of recorded)byVersion.set(row.version,row);
    return structuredClone([...byVersion.values()].sort((a,b)=>a.version-b.version));
  }
  function catalog(state,asOf) {
    const ids=new Set([...defaults.map(type=>type.id),...Object.keys(state?.documentConfigurations||{})]);
    return [...ids].map(id=>versions(state,id).filter(type=>!asOf||!type.effectiveDate||type.effectiveDate<=asOf).at(-1)).filter(Boolean);
  }
  function configuration(state,id,version) {
    if (version!==undefined)return versions(state,id).find(row=>row.version===version)||null;
    return catalog(state).find(row=>row.id===id||row.name===id)||null;
  }
  function validateConfiguration(input) {
    const {id,channels,active,requirements,requiredFields,allowedFields,exemptions} = input;
    const name=text(input.name), prefix=text(input.prefix).toUpperCase(), fee=Number(input.fee);
    const days=input.validityDays===null||input.validityDays===''?null:Number(input.validityDays);
    const choiceList=(items,allowed)=>Array.isArray(items)&&new Set(items).size===items.length&&items.every(item=>allowed.includes(item));
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(id)||!name||name.length>100||!/^[A-Z]{2,8}$/.test(prefix)||
        input.fee===''||!Number.isFinite(fee)||fee<0||fee>1000000||Math.abs(fee*100-Math.round(fee*100))>1e-6||
        days!==null&&(!Number.isInteger(days)||days<1||days>36500)||
        typeof active!=='boolean'||!choiceList(channels,['Online','Walk-in'])||active&&!channels.length||
        !eligibility.includes(input.eligibility)||!approvedRoutes.includes(input.approval)||
        !choiceList(allowedFields,Object.keys(intakeFields))||!choiceList(requiredFields,allowedFields)||
        !requiredIdentity.every(field=>requiredFields.includes(field))||!Array.isArray(requirements)||requirements.length>18||
        !Array.isArray(exemptions)||exemptions.some(value=>!text(value)||text(value).length>120)) {
      throw Error('Enter a valid document configuration, fees, requirements and eligibility.');
    }
    const labels = new Set();
    const cleanRequirements = requirements.map(row => {
      const label=text(row.label);
      const acceptedEvidence=Array.isArray(row.acceptedEvidence)?row.acceptedEvidence.map(text):[];
      const purposes=row.purposes||[];
      const originalStage=row.originalStage||'';
      if (!/^[a-z][a-z0-9-]{0,39}$/.test(row.id)||labels.has(row.id)||!label||label.length>120||
          !['Evidence','Information'].includes(row.kind)||typeof row.mandatory!=='boolean'||
          !requirementStages.includes(row.stage)||!conditions.includes(row.condition)||
          originalStage&&(row.kind!=='Evidence'||!requirementStages.includes(originalStage))||
          row.onlineAcceptance!==undefined&&typeof row.onlineAcceptance!=='boolean'||
          (row.kind==='Evidence'&&(!choiceList(row.methods,methods)||!row.methods.length))||
          row.onlineAcceptance===false&&row.kind==='Evidence'&&!originalStage&&
            !row.methods.some(method=>['Present Later','Existing verified record'].includes(method))||
          (row.kind==='Information'&&!allowedFields.includes(row.field))||
          acceptedEvidence.some(value=>!value||value.length>120)||new Set(acceptedEvidence).size!==acceptedEvidence.length||
          !choiceList(purposes,purposeOptions)||row.condition==='Selected purpose'&&!purposes.length)
        throw Error('Check each requirement, evidence option and applicable purpose. Use a unique requirement identifier.');
      labels.add(row.id);
      return {id:row.id,label,kind:row.kind,mandatory:row.mandatory,stage:row.stage,condition:row.condition,
        ...(row.condition==='Selected purpose'?{purposes:purposes.slice()}:{}),
        ...(row.kind==='Information'?{field:row.field}:{methods:row.methods.slice(),acceptedEvidence,
          ...(row.onlineAcceptance===false?{onlineAcceptance:false}:{}),...(originalStage?{originalStage}:{})})};
    });
    const copy = {id,name,channels:channels.slice(),active,eligibility:input.eligibility,approval:input.approval,
      allowedFields:allowedFields.slice(),requiredFields:requiredFields.slice(),requirements:cleanRequirements,
      prefix,fee,validityDays:days,exemptions:[...new Set(exemptions.map(text))]};
    const effectiveDate=text(input.effectiveDate),approvalStatus=input.approvalStatus||'Provisional',
      policySource=text(input.policySource)||'Frontend provisional configuration';
    const instant=Date.parse(effectiveDate+'T00:00:00Z');
    if(!['Provisional','Approved policy recorded'].includes(approvalStatus)||policySource.length>200||
        approvalStatus==='Approved policy recorded'&&(!text(input.policySource)||!effectiveDate)||
        effectiveDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)||!Number.isFinite(instant)||
          new Date(instant).toISOString().slice(0,10)!==effectiveDate))
      throw Error('Enter a valid effective date and record the policy source for an approved policy.');
    Object.assign(copy,{effectiveDate,approvalStatus,policySource});
    for (const field of ['description','processing','pickup','signatory','templateText']) {
      const value=text(input[field]);
      if(!value||value.length>900)throw Error('Complete the description, instructions and sample template information.');
      copy[field]=value;
    }
    return copy;
  }
  function applies(rule, flags) {
    return rule.condition==='Always'||rule.condition==='Representative'&&flags.representative||
      rule.condition==='Newly registered'&&flags.newResident||rule.condition==='Rented business'&&flags.rentedBusiness||
      rule.condition==='Selected purpose'&&rule.purposes?.includes(flags.purposeCategory);
  }
  function requirementsFor(type,flags) {
    return type.requirements.filter(rule=>applies(rule,flags));
  }
  function requestConfiguration(state,doc) {
    if(doc.typeId) return configuration(state,doc.typeId,doc.configurationVersion);
    const original=defaults.find(type=>type.name===doc.type);
    return original?{...structuredClone(original),fee:doc.fee??original.fee}:null;
  }
  function validity(doc,asOf) {
    if(doc.invalidation)return doc.invalidation.action==='void'?'Voided':'Revoked';
    if(!doc.issued)return 'Not issued';
    if(!doc.issuance)return 'Historical validity unavailable';
    if(!doc.issuance.validityDays)return 'No expiration configured';
    const expires=new Date(doc.issuance.date+'T00:00:00Z');
    expires.setUTCDate(expires.getUTCDate()+doc.issuance.validityDays);
    return asOf>=expires.toISOString().slice(0,10)?'Expired':'Valid';
  }
  const reportLabels={
    requests:'Requests submitted',online:'Online requests',walkIn:'Walk-in requests',pending:'Pending requests',
    awaiting:'Awaiting requirements',correction:'Needs correction',approved:'Approved requests',
    preparing:'Being prepared',ready:'Ready for pickup',approvals:'Approval events',
    issuances:'Original issuances',releases:'Release events',payments:'Payment events',
    fees:'Recorded fees (net of corrections)',exemptions:'Exemption events',reprints:'Reprints',
    voids:'Voids',revocations:'Revocations',expired:'Expired documents'
  };
  function summarize(rows,{from='',to='',month='',year='',type='',status='',source='',asOf}={}) {
    const summary=Object.fromEntries(Object.keys(reportLabels).map(key=>[key,0]));
    const byType=Object.create(null),byStatus=Object.create(null);
    const inRange=date=>Boolean(date&&(!from||date>=from)&&(!to||date<=to)&&
      (!month||date.startsWith(month+'-'))&&(!year||date.startsWith(year+'-')));
    const events={approve:'approvals',issue:'issuances',release:'releases',pay:'payments',exempt:'exemptions',
      reprint:'reprints',void:'voids',revoke:'revocations'};
    let feeCents=0;
    for(const row of rows){
      if(type&&type!==row.type&&type!==row.typeId||status&&status!==row.status||source&&source!==row.channel)continue;
      if(inRange(row.date)){
        summary.requests++;
        if(row.channel==='Online')summary.online++;
        if(row.channel==='Walk-in')summary.walkIn++;
        if(['Submitted','Under Review','Awaiting Requirements','Needs Correction'].includes(row.status))summary.pending++;
        const current=({'Awaiting Requirements':'awaiting','Needs Correction':'correction','Approved':'approved',
          'Preparing Document':'preparing','Ready for Pickup':'ready'})[row.status];
        if(current)summary[current]++;
        byType[row.type]=(byType[row.type]||0)+1;
        byStatus[row.status]=(byStatus[row.status]||0)+1;
      }
      if(asOf&&validity(row,asOf)==='Expired'&&inRange(row.issued))summary.expired++;
      const history=row.events||[];
      for(const event of history){
        const metric=events[event.action];
        const eventDate=event.replacesPayment?event.date:event.payment?.date||event.date;
        if(!metric||!inRange(eventDate))continue;
        summary[metric]++;
        if(event.action==='pay'||event.action==='exempt')feeCents+=
          Math.round((event.payment?.amount||0)*100)-Math.round((event.replacesPayment?.status==='Paid'?event.replacesPayment.amount||0:0)*100);
      }
      if(!row.typeId){
        const approval=row.history?.find(entry=>entry.status==='Approved')?.at?.slice(0,10);
        if(!history.some(event=>event.action==='approve')&&inRange(approval))summary.approvals++;
        if(!history.some(event=>event.action==='issue')&&inRange(row.issued))summary.issuances++;
        if(!history.some(event=>event.action==='release')&&inRange(row.released))summary.releases++;
        const recorded=row.legacyPayment||(!history.some(event=>['pay','exempt'].includes(event.action))?row.payment:null);
        if(inRange(recorded?.date||recorded?.at?.slice(0,10))){
          if(recorded.status==='Paid'){summary.payments++;feeCents+=Math.round((recorded.amount||0)*100);}
          if(recorded.status==='Exempt')summary.exemptions++;
        }
      }
    }
    return {...summary,fees:feeCents/100,byType,byStatus};
  }
  const feeLabel=amount=>amount?'PHP '+amount+' (sample fee)':'No sample fee listed';
  const conditionLabels={Representative:'If requesting for another person','Newly registered':'If registration is pending or incomplete',
    'Rented business':'If the business rents its premises'};
  const stageTiming={Approval:'before approval',Issuance:'before issuance',Release:'before release'};
  const timing=rule=>stageTiming[rule.stage];
  const originalNotice=rule=>rule.originalStage?'Original must be shown '+stageTiming[rule.originalStage]+'.':'';
  const ruleCondition=rule=>rule.condition==='Selected purpose'?rule.purposes?.join(', '):conditionLabels[rule.condition];
  function evidenceStatus(entry) {
    if(!entry)return 'Not provided';
    if(entry.status==='Verified'){
      if(entry.originalVerified)return 'Verified by staff. Original checked.';
      if(entry.method==='Supporting document')return 'Verified by staff from the submitted file';
      if(entry.method==='Authorized existing records')return 'Verified by staff using an existing record';
      return 'Verified by staff';
    }
    if(entry.status==='Needs Correction')return 'Needs correction';
    if(entry.status==='Not Accepted')return 'Not accepted';
    if(entry.status==='Awaiting Physical Presentation')return 'Present later at the barangay hall';
    if(entry.status==='Not Applicable')return 'Not applicable';
    if(entry.file)return 'Attachment provided. Awaiting verification.';
    if(['Upload','Camera'].includes(entry.method))return 'Method selected. A file is still needed.';
    if(entry.method==='Present Later')return 'Present later at the barangay hall';
    if(entry.method==='Staff assistance')return 'Staff assistance requested';
    if(entry.method==='Existing verified record')return 'Existing record requested. Awaiting verification.';
    return entry.method==='Declared'?'Information declared. Awaiting verification.':
      entry.status==='Pending Verification'?'Awaiting verification':'Not provided';
  }
  function ordinaryReceiptActions({print=true,pdf=true}={}){
    const X=BIMS.ui;
    return '<section class="form-section workflow-stack" data-ordinary-document-receipt><h3>Ordinary Submission Receipt</h3>'+
      '<p>Show this receipt at the barangay hall. Keep your private tracking credentials separate.</p>'+
      '<div class="public-confirmation-actions"><button type="button" class="btn" data-view-receipt>'+X.icon('file-text')+'View Request Receipt</button>'+
      (pdf?'<button type="button" class="btn" data-pdf-receipt>'+X.icon('file-down')+'Download Receipt PDF</button>':'')+
      (print?'<button type="button" class="btn" data-print-receipt>'+X.icon('printer')+'Print Receipt</button>':'')+'</div>'+
      '<p class="workflow-issue" role="alert" data-ordinary-issue></p></section>';
  }
  function bindOrdinaryReceipt(root,projection){
    const {ui:X,workspaceUI:H}=BIMS;
    const actions=root.querySelector('[data-ordinary-document-receipt]');
    const issue=actions.querySelector('[data-ordinary-issue]');
    let activeView;
    function getReceipt(operation){
      const receipt=projection(operation);
      issue.textContent=receipt?'':'This receipt requires authorized access. Return to the confirmation or use private tracking.';
      return receipt;
    }
    actions.querySelector('[data-view-receipt]').onclick=()=>{
      const receipt=getReceipt('view');
      if(!receipt)return;
      activeView?.close();
      activeView=X.modal({title:receipt.title,size:'lg',body:H.printableMarkup(receipt),
        foot:'<button type="button" class="btn" data-close>Close receipt</button>'});
      H.prepareRecordPreview(activeView,'Ordinary document request receipt');
    };
    const print=actions.querySelector('[data-print-receipt]');
    if(print)print.onclick=()=>{
      const receipt=getReceipt('print');
      if(!receipt)return;
      try{H.printPrintable(receipt,()=>Boolean(projection('print')));}
      catch{issue.textContent='Printing is unavailable. Try downloading the PDF.';}
    };
    const pdf=actions.querySelector('[data-pdf-receipt]');
    if(pdf)pdf.onclick=async()=>{
      const receipt=getReceipt('pdf');
      if(!receipt||pdf.disabled)return;
      pdf.disabled=true;
      try{await H.downloadPrintable(receipt,()=>Boolean(projection('pdf')));}
      catch{issue.textContent='PDF download is unavailable. You can use Print to save it through your browser.';}
      finally{pdf.disabled=false;}
    };
    return ()=>activeView?.close();
  }
  function previewMarkup(type) {
    const {ui:X,workspaceUI:H}=BIMS;
    const rows=type.requirements.map(rule=>'<li><strong>'+X.esc(rule.label)+'</strong> · '+
      (rule.mandatory?'Required '+timing(rule):'Optional')+(ruleCondition(rule)?' · '+X.esc(ruleCondition(rule)):'')+
      (rule.originalStage?' · '+(rule.mandatory?'':'If provided: ')+originalNotice(rule):'')+
      (rule.onlineAcceptance===false?' · Staff cannot verify this requirement from an uploaded copy.':'')+
      (rule.methods?'<details><summary>Ways to provide '+X.esc(rule.label)+'</summary><p>'+
        X.esc(rule.methods.map(method=>methodLabels[method]||method).join(', '))+'</p>'+
        (rule.acceptedEvidence?.length?'<p>Examples staff may accept: '+X.esc(rule.acceptedEvidence.join(', '))+'</p>':'')+
        '</details>':'')+'</li>').join('');
    return '<div class="workflow-stack"><h2>'+X.esc(type.name)+'</h2><p>'+X.esc(type.description)+'</p>'+
      '<p class="notice gold">These sample requirements and fees are provisional. Confirm the current rules with the barangay before applying.</p>'+
      H.section('Before you apply',H.kv([['Who may apply',eligibilityLabels[type.eligibility]||type.eligibility],
        ['How to apply',type.channels.map(channel=>channel==='Walk-in'?'At the barangay hall':channel).join(', ')]]))+
      H.section('Supporting requirements','<p>The form will show which requirements apply to your answers.</p>'+
        (rows?'<ul class="document-requirements">'+rows+'</ul>':'<p>No supporting evidence is listed.</p>'))+
      H.section('Fees and next steps',H.kv([['Fee',feeLabel(type.fee)],['Exemptions',type.exemptions.join(', ')||'None listed'],
        ['Processing',type.processing],['Pickup',type.pickup]]))+
      '<details class="request-recovery"><summary>Information the form asks for</summary><ul>'+type.allowedFields.map(field=>
        '<li>'+X.esc(intakeFields[field])+' · '+(type.requiredFields.includes(field)?'Required':'Optional')+'</li>').join('')+'</ul></details></div>';
  }
  function intakeMarkup(type,draft={}) {
    const {ui:X,workspaceUI:H,residentWorkflow:W}=BIMS;
    const defs=W.documentFieldsFor(type);
    const locationFields=['address','purok'],businessFields=['business','businessNature','businessLocation'];
    const fields=keys=>H.fields(defs.filter(field=>keys.includes(field.n)),draft,'applicant_');
    const choices=[
      {n:'requestFor',l:'Who is the document for?',t:'select',o:['Myself','Another person'],req:1},
      {n:'registrationStatus',l:'Registration status of the person named on the document',t:'select',o:registrationOptions,req:1},
      {n:'purposeCategory',l:'Purpose category',t:'select',o:purposeOptions,req:1}
    ];
    const party={...draft,requestFor:draft.requestFor||(draft.representative?'Another person':'Myself'),
      registrationStatus:draft.registrationStatus||(draft.newResident?'Registration pending':'Not sure'),purposeCategory:draft.purposeCategory||'Other'};
    return '<div class="workflow-stack"><section class="form-section"><h3>About this request</h3>'+
      '<p>Required fields are marked with an asterisk. Registration status and authority are declarations for staff to verify.</p>'+
      '<div class="grid-form">'+H.fields(choices,party)+fields(['purpose'])+'</div></section>'+
      '<section class="form-section"><h3>Your information</h3><div class="grid-form">'+
      H.fields(defs.filter(field=>!['purpose',...locationFields,...businessFields].includes(field.n)),draft,'applicant_')+
      fields(locationFields)+'</div></section>'+
      '<section class="form-section" data-document-subject hidden><h3>Person the document is for</h3>'+
      '<p>Staff will verify that you may request on this person’s behalf.</p><div class="grid-form">'+
      H.fields(W.documentSubjectFields,draft.subject||{},'subject_')+
      H.fields([{n:'relationship',l:'Your relationship to this person',t:'select',o:relationships,req:1},
        {n:'relationshipOther',l:'Describe your relationship',req:1}],draft)+'</div></section>'+
      (defs.some(field=>businessFields.includes(field.n))?'<section class="form-section"><h3>Business information</h3><div class="grid-form">'+
        fields(businessFields)+H.fields([{n:'premises',l:'Business premises',t:'select',o:['Owned','Rented','Other or not sure']}],
          {...draft,premises:draft.rentedBusiness?'Rented':draft.premises})+'</div></section>':'')+
      '<section class="form-section"><h3>Supporting requirements</h3>'+
      '<p>Choose an available method for each applicable requirement. Attach only fictional JPG, PNG or PDF files. The combined limit is 512 KB.</p>'+
      '<p data-no-applicable hidden>No additional supporting requirements apply to these answers.</p>'+
      type.requirements.filter(rule=>rule.kind==='Evidence').map(rule=>'<div class="workflow-member" data-document-evidence="'+X.esc(rule.id)+'">'+
        '<label class="field"><span class="label">'+X.esc(rule.label)+' · '+(rule.mandatory?'Required '+timing(rule):'Optional')+'</span>'+
        '<select class="input" data-method><option value="">Not provided</option>'+rule.methods.map(method=>'<option value="'+X.esc(method)+'">'+X.esc(methodLabels[method]||method)+'</option>').join('')+
        '</select></label>'+(rule.originalStage?'<p class="small">'+(rule.mandatory?'':'If provided: ')+originalNotice(rule)+'</p>':'')+
        (rule.onlineAcceptance===false?'<p class="small">Staff cannot verify this requirement from an uploaded copy.</p>':'')+
        (rule.acceptedEvidence?.length?'<label class="field" data-kind-label hidden><span class="label">Evidence for '+X.esc(rule.label)+'</span>'+
          '<select class="input" data-evidence-kind><option value="">Choose evidence if known</option>'+
          rule.acceptedEvidence.map(kind=>'<option>'+X.esc(kind)+'</option>').join('')+'</select></label>':'')+
        '<label class="field" data-file-label hidden><span class="label">Choose fictional evidence for '+X.esc(rule.label)+'</span>'+
        '<input class="input" type="file" data-file accept=".jpg,.jpeg,.png,.pdf"></label>'+
        '<p class="small muted" data-evidence-state role="status"></p><div class="workflow-actions"><button type="button" class="btn sm" data-view-file hidden>View selection</button>'+
        '<button type="button" class="btn sm" data-remove-file hidden>Remove selection</button></div></div>').join('')+
      '</section></div>';
  }
  function bindIntake(root,type,draft={}) {
    const {workspaceUI:H}=BIMS;
    const selections=new Map((draft.evidence||[]).map(entry=>[entry.requirement,entry]));
    const pending=new Set(),controls=[...root.querySelectorAll('[data-document-evidence]')];
    const subject=root.querySelector('[data-document-subject]');
    const value=name=>root.querySelector('[name="'+name+'"]')?.value||'';
    function flags() {
      const requestFor=value('requestFor'),registrationStatus=value('registrationStatus'),purposeCategory=value('purposeCategory'),premises=value('premises');
      const representative=requestFor==='Another person';
      return {requestFor,registrationStatus,purposeCategory,premises,representative,
        relationship:representative?value('relationship'):'',
        relationshipOther:representative&&value('relationship')==='Other'?value('relationshipOther'):'',
        newResident:['Registration pending','Not yet registered'].includes(registrationStatus),rentedBusiness:premises==='Rented'};
    }
    function refresh() {
      const values=flags();
      subject.hidden=!values.representative;
      const relationshipOther=root.querySelector('[name=relationshipOther]');
      relationshipOther.closest('.field').hidden=values.relationship!=='Other';
      const applicable=new Set(requirementsFor(type,values).map(rule=>rule.id));
      for(const control of controls){
        control.hidden=!applicable.has(control.dataset.documentEvidence);
        const selected=selections.get(control.dataset.documentEvidence);
        const kind=control.querySelector('[data-kind-label]');
        if(kind)kind.hidden=!selected?.method;
        const attachment=['Upload','Camera'].includes(selected?.method);
        const input=control.querySelector('[data-file]');
        control.querySelector('[data-file-label]').hidden=!attachment;
        if(selected?.method==='Camera'){
          input.setAttribute('capture','environment');
          input.accept='image/jpeg,image/png';
        }else{
          input.removeAttribute('capture');
          input.accept='.jpg,.jpeg,.png,.pdf';
        }
        control.querySelector('[data-view-file]').hidden=!selected?.file;
        control.querySelector('[data-remove-file]').hidden=!selected?.file;
        const message=control.querySelector('[data-evidence-state]');
        if(pending.has(control))message.textContent='Reading selected file…';
        else if(selected?.file)message.textContent='Draft attachment: '+selected.file.name+'. Awaiting staff verification after submission.';
        else message.textContent=evidenceStatus(selected);
      }
      root.querySelector('[data-no-applicable]').hidden=controls.some(control=>!control.hidden);
    }
    for(const control of controls){
      const requirement=control.dataset.documentEvidence;
      const method=control.querySelector('[data-method]'),input=control.querySelector('[data-file]'),kind=control.querySelector('[data-evidence-kind]');
      const selection=()=>({requirement,method:method.value,...(kind?.value?{evidenceKind:kind.value}:{})});
      let selectionVersion=0;
      method.value=selections.get(requirement)?.method||'';
      if(kind){
        kind.value=selections.get(requirement)?.evidenceKind||'';
        kind.onchange=()=>{if(method.value)selections.set(requirement,{...selections.get(requirement),...selection(),evidenceKind:kind.value});};
      }
      method.onchange=()=>{
        selectionVersion++;
        pending.delete(control);
        input.value='';
        if(method.value)selections.set(requirement,selection());
        else selections.delete(requirement);
        refresh();
      };
      control.querySelector('[data-remove-file]').onclick=()=>{
        selectionVersion++;
        pending.delete(control);
        input.value='';
        selections.set(requirement,selection());
        refresh();
        input.focus();
      };
      control.querySelector('[data-view-file]').onclick=()=>{
        const file=selections.get(requirement)?.file;
        if(file)previewAttachment(file);
      };
      input.onchange=async()=>{
        const file=input.files[0],version=++selectionVersion;
        if(!file)return;
        selections.set(requirement,selection());
        pending.add(control);refresh();
        let attachment,error;
        try {attachment=await readAttachment(file);}
        catch(cause){error=cause;}
        if(version!==selectionVersion||!root.isConnected)return;
        pending.delete(control);
        if(attachment)selections.set(requirement,{...selection(),file:attachment});
        refresh();
        if(error)control.querySelector('[data-evidence-state]').textContent=error.message;
      };
    }
    for(const name of ['requestFor','registrationStatus','purposeCategory','premises','relationship'])
      root.querySelector('[name="'+name+'"]')?.addEventListener('change',refresh);
    refresh();
    return function capture() {
      if(pending.size)throw Error('Wait until the selected evidence finishes loading.');
      const values=flags(),applicable=new Set(requirementsFor(type,values).map(rule=>rule.id));
      return {...H.extract(root,'applicant_'),...values,subject:values.representative?H.extract(root,'subject_'):undefined,
        evidence:[...selections.values()].filter(entry=>applicable.has(entry.requirement)),
        type:type.id,configurationVersion:type.version};
    };
  }
  async function readAttachment(file) {
    const limit=512*1024;
    if(!['image/jpeg','image/png','application/pdf'].includes(file.type))
      throw Error('Choose a fictional JPG, PNG or PDF.');
    let source=file,name=file.name;
    if(file.size>limit&&file.type.startsWith('image/')&&file.size<=16*1024*1024&&typeof createImageBitmap==='function'){
      const image=await createImageBitmap(file);
      try{
        const canvas=document.createElement('canvas');
        const scale=Math.min(1,1400/Math.max(image.width,image.height));
        canvas.width=Math.max(1,Math.round(image.width*scale));
        canvas.height=Math.max(1,Math.round(image.height*scale));
        const context=canvas.getContext('2d',{alpha:false});
        context.fillStyle='#fff';
        context.fillRect(0,0,canvas.width,canvas.height);
        context.drawImage(image,0,0,canvas.width,canvas.height);
        source=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.76));
        name=file.name.replace(/\.[^.]+$/,'.jpg');
      }finally{image.close();}
    }
    if(!source||source.size>limit)throw Error('Choose a smaller fictional file. Each attachment and the combined submission must fit within 512 KB.');
    const bytes=new Uint8Array(await source.arrayBuffer()),chunks=[];
    for(let offset=0;offset<bytes.length;offset+=8192)
      chunks.push(String.fromCharCode(...bytes.subarray(offset,offset+8192)));
    return {name,mime:source.type,content:btoa(chunks.join(''))};
  }
  function previewAttachment(file) {
    if(!['image/jpeg','image/png','application/pdf'].includes(file.mime))return;
    const X=BIMS.ui,content=Uint8Array.from(atob(file.content),char=>char.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([content],{type:file.mime}));
    X.modal({title:'Fictional evidence preview',size:'lg',body:'<p>'+X.esc(file.name)+'</p>'+
      (file.mime==='application/pdf'?'<iframe title="Fictional supporting PDF" sandbox src="'+url+'" style="width:100%;min-height:400px"></iframe>':
        '<img alt="Fictional supporting evidence" src="'+url+'" style="max-width:100%;height:auto">'),
      foot:'<button class="btn" data-close>Close preview</button>',onClose:()=>URL.revokeObjectURL(url)});
  }
  BIMS.docFlow = { FLOW:D.DOC_FLOW, STATUSES:statuses, PICKUP:D.PICKUP, newCode, stamp, withHistory, ensure, feeOf,
    methods,methodLabels,conditions,eligibility,intakeFields,correctionFields,approvedRoutes,purposeOptions,
    registrationOptions,relationships,requirementStages,catalog,configuration,versions,validateConfiguration,
    requirementsFor,requestConfiguration,feeLabel,evidenceStatus,originalNotice,validity,reportLabels,summarize,
    previewMarkup,intakeMarkup,bindIntake,previewAttachment,ordinaryReceiptActions,bindOrdinaryReceipt };
})();
