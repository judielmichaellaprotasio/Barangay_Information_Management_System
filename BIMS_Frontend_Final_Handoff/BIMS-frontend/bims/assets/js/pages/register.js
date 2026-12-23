(function () {
  const {ui: X, residentWorkflow: W, workspaceUI: H} = BIMS;
  const steps = ['Request type','Address','People','Livelihood & services','Health','Housing & facilities','Review'];
  const personSteps = {
    2:['Basic resident information','Identity','Person submitting this information','Contact Information','Household relationship','Voluntary identity (fictional demo only)'],
    3:['Education & livelihood','Social & demographic information'],
    4:['Health information']
  };
  const updateSteps={
    2:['Identity','Person submitting this information','Personal information','Contact information','Address','Household relationships',
      'Family relationships','Rental occupancy','Residency','Identity information','Update request'],
    3:['Education','Employment and occupation','Farming and livelihood','Business','Social and demographic information','Special population groups'],
    4:['Health and government programs']
  };
  const matchingNames=new Set(['first','middle','last','suffix','dob']);
  const contactGroup=title=>title.toLowerCase()==='contact information';
  const makeMember=()=>({draftMemberId:W.id('MEM')});
  const draft = {type:'',address:{},members:[makeMember()],housing:{},declared:false,attachments:[]};
  const savedIntent=history.state?.registrationIntentId;
  const restoredReceipt=savedIntent&&W.registrationReceipt(savedIntent);
  let intentId=restoredReceipt?savedIntent:W.id('INT');
  const savedSections = new Set();
  const evidence = new Map();
  const demoNumbers = new Map();
  const pendingIdSamples = new Set();
  const householdSample='household';
  const savedDocuments=[];
  const editedDocuments=new Map();
  let documentsAnswer='';
  let documentConfirmation;
  const hasDocumentDraft=item=>Boolean(item?.purpose||item?.type||item?.ready);
  const pendingDocuments=()=>[...evidence].flatMap(([owner,item])=>hasDocumentDraft(item)?[{...item,owner}]:[]);
  const attachmentSelections=documents=>documents.map(item=>({
    ...(item.owner===householdSample?{owner:householdSample}:{memberId:item.owner}),type:item.type,
    ...(item.sample?{sample:item.sample}:item.ready?{}:{sample:'none'})
  }));
  function discardDocument(owner){
    evidence.delete(owner);
    editedDocuments.delete(owner);
  }
  function addDocument(item){
    const index=savedDocuments.indexOf(editedDocuments.get(item.owner));
    if(index===-1)savedDocuments.push(item);
    else savedDocuments[index]=item;
    discardDocument(item.owner);
  }
  const clearDocuments=()=>{evidence.clear();editedDocuments.clear();savedDocuments.length=0;documentsAnswer='';};
  let sampleMemberId=draft.members[0].draftMemberId,sampleReadPending=false,sampleRevision=0;
  let photoPending=false,photoIssue='',photoRevision=0;
  let step = 0;
  let submitted = false;
  const protection = X.protectPublicDraft();

  // Staff visibility rules still apply to stored records. This form renders only the current draft.
  const publicGroups = groups => groups.map(([title, fields]) => [title,
    fields.map(field => ({...field, restricted: undefined, allowLegacyParent:false, optionalWhenShown: true, optional: !field.req&&!field.readOnly}))
  ]);
  const census = W.publicCensusAvailability();
  const availability = census ? 'Public Census '+census.year+' collection is open. Authorized staff may consider applicable verified information for Census inclusion after eligibility review.' : 'Public Census collection is closed. Resident registration and information updates are available.';
  const updating=()=>draft.type==='Update request';
  const categories=()=>draft.updateCategories||[];
  const sharedSubmitterFields=[
    {n:'name',l:'Shared submitter name (optional)',t:'text'},
    {n:'email',l:'Shared submitter email (optional)',t:'email'}
  ];
  const needsHousing=()=>!updating()||categories().includes('Housing');
  const addressGroups=()=>[['Address & household',W.registrationAddressFields(draft.type)
    .filter(field=>!updating()||field.n==='purok').map(field=>updating()?{...field,l:'Current purok for matching'}:field)]];
  const housingGroups=()=>publicGroups(W.registrationHousingGroups(draft.type,{partial:updating()}));
  function memberGroups(){
    if(updating())return publicGroups(W.updatePersonGroups(categories())).map(([title,fields])=>
      [title,contactGroup(title)?[...fields,{n:'clearEmail',t:'check',span:'all',l:'Request removal of the resident’s saved email'}]:
        fields.flatMap(field=>field.t==='multi'?[field,{n:'clear_'+field.n,t:'check',l:'Request removal of saved '+field.l.toLowerCase(),
          eligible:field.eligible,eligibilityDepends:field.eligibilityDepends}]:[field])]);
    const [submitter,identity,...rest]=W.registrationGroups(draft.type,{intake:true});
    if(draft.type==='Household registration'){
      submitter[1]=[...submitter[1],{n:'useSharedSubmitter',l:'Use the shared submitter name and email for this member',t:'check',
        when:values=>Boolean(values.submitterRole&&values.submitterRole!=='self'),depends:['submitterRole']}];
      rest.push(['Household relationship',[{n:'proposedFamily',l:'Proposed family group label (optional)',t:'text'}]]);
    }
    return publicGroups([['Basic resident information',identity[1].filter(field=>matchingNames.has(field.n))],submitter,
      ['Identity',identity[1].filter(field=>!matchingNames.has(field.n))],...rest]);
  }
  function sampleApplicable(type,owner) {
    const member=draft.members.find(person=>person.draftMemberId===owner);
    return W.evidenceApplicable(type,member,draft.housing,{type:draft.type,
      housingMode:draft.housingMode,owner:owner===householdSample?'household':'person'});
  }

  const documentReady=item=>W.supportingDocumentTypes.includes(item.type)&&sampleApplicable(item.type,item.owner);
  const attachmentLabel=item=>item.ready?'Fictional file attached. Pending verification.':'No file attached';

  function confirmDocumentDrafts(documents){
    const complete=documents.every(documentReady);
    documentConfirmation=X.modal({
      title:'You have documents that haven’t been added',
      body:'<p class="muted">If you continue without these selections, documents you already added will stay on your submission.</p>'+
        '<ul class="list">'+documents.map(item=>'<li class="list-item"><div class="body"><strong>'+
          H.value(item.type||'Document type not selected')+'</strong><br>'+H.value(documentOwnerLabel(item.owner))+
          '<br>'+attachmentLabel(item)+'</div></li>').join('')+'</ul>'+
        (complete?'':'<p>To include these documents, return and complete each selection.</p>'),
      foot:'<button class="btn" type="button" data-close>Go Back and Edit</button>'+
        '<button class="btn" type="button" data-skip-documents>Continue Without '+(documents.length===1?'This Document':'These Documents')+'</button>'+
        '<button class="btn gold" type="button" data-include-documents'+(complete?'':' disabled')+'>Include '+(documents.length===1?'Document':'Documents')+' and Continue</button>',
      onClose:()=>{documentConfirmation=undefined;}
    });
    const dialog=documentConfirmation;
    const proceed=include=>{
      if(documentConfirmation!==dialog)return;
      for(const item of documents){
        if(include)addDocument(item);
        else discardDocument(item.owner);
      }
      dialog.close();
      draw();
      form.requestSubmit();
    };
    dialog.$('[data-skip-documents]').onclick=()=>proceed(false);
    dialog.$('[data-include-documents]').onclick=()=>{if(complete)proceed(true);};
    const edit=dialog.$('.modal-f [data-close]');
    edit.onclick=()=>{dialog.close();body.querySelector('#sampleMember')?.focus();};
    edit.focus();
  }

  function documentOwnerLabel(owner){
    if(owner===householdSample)return 'Household';
    const index=draft.members.findIndex(member=>member.draftMemberId===owner);
    if(index<0)return 'Resident';
    const member=draft.members[index];
    const name=[member.first,member.last].filter(Boolean).join(' ');
    return 'Resident '+(index+1)+(name?' · '+name:'');
  }

  document.body.innerHTML = X.pubTop() + `
    <main class="band"><div class="wrap workflow-stack" style="max-width:920px">
      <a class="btn ghost sm back-link" href="index.html#services">${X.icon('arrow-left')}Back</a>
      <div><h1>Resident Registration &amp; Information Update</h1>
      <p class="muted">Register yourself or your household, or request an update to your resident record.</p>
      <p class="muted" data-census-availability>${H.value(availability)}</p></div>
      <ol id="steps" class="steps" aria-label="Form progress"></ol>
      <form class="panel" id="intake" novalidate autocomplete="off">
        <div class="panel-b workflow-stack" id="form-step"></div>
        <div class="panel-b workflow-issue" id="intake-issue" data-issue role="alert"></div>
        <div class="modal-f"><button type="button" class="btn" id="back">Previous</button><button class="btn primary" id="next">Next</button></div>
      </form>
    </div></main>` + X.pubFoot();

  const form = document.querySelector('#intake');
  const body = form.querySelector('#form-step');
  const stepStrip = document.querySelector('#steps');
  const back = form.querySelector('#back');
  const next = form.querySelector('#next');
  let stepHasErrors = false;
  let markedInputs = new Set();

  function clearCorrectedError(event) {
    const input = event.target;
    if (!stepHasErrors) return;
    // The multi-select writes its hidden value on change before the event reaches the form.
    const multiChoice = input.matches('[data-multi] input[type="checkbox"]');
    if (multiChoice ? event.type !== 'change' : !input.matches('[name]') && !input.matches('[data-demo-pcn]') && input.id !== 'declare') return;
    capture();
    showStepValidation(validateStep());
  }

  form.addEventListener('input', event => {
    protection.mark();
    clearCorrectedError(event);
  });

  // Custom select controls fire a bubbling change event.
  form.addEventListener('change', event => {
    protection.mark();
    clearCorrectedError(event);
  });
  form.addEventListener('focusout',event=>{
    const input=event.target;
    if(!input.matches('[data-contact-fields] input[type=tel]:enabled'))return;
    const normalized=W.normalizeMobile(input.value);
    if(normalized)input.value=normalized;
  });
  const activeSteps=()=>updating()?updateSteps:personSteps;
  const stepGroups = () => memberGroups().filter(([title]) => activeSteps()[step]?.includes(title));
  const displayedStepGroups=()=>stepGroups().map(([title,fields])=>[title,fields.map(field=>field.n==='dob'?
    {...field,hint:'Age from date of birth: <strong data-age aria-live="polite">&mdash;</strong>'}:field)]);

  function capture() {
    if (step === 0) {
      const type = X.formData(body).type || '';
      if (type!==draft.type) {
        draft.housingMode = undefined;
        draft.housing = {};
        draft.attachments=[];draft.housePhoto=undefined;photoIssue='';clearDocuments();demoNumbers.clear();sampleMemberId=draft.members[0].draftMemberId;
      }
      draft.type = type;
    }
    if (step === 1) {
      draft.address=H.extract(body,'a_');
      draft.householdIdentification=H.extract(body,'hh_');
      if(updating()){
        const previous=memberGroups().flatMap(([,fields])=>fields);
        draft.updateCategories=W.selections(X.formData(body).updateCategories);
        draft.residentReference=H.extract(body).residentReference;
        const retained=new Set(memberGroups().flatMap(([,fields])=>fields.map(field=>field.n)));
        for(const field of previous)if(!retained.has(field.n))delete draft.members[0][field.n];
        if(!needsHousing())draft.housing={};
      }
    }
    if(personSteps[step]){
      if(step===2&&draft.type==='Household registration')draft.sharedSubmitter=H.extract(body,'shared_');
      const fields=memberGroups().flatMap(([,list])=>list);
      const asOf=W.philippineToday();
      draft.members=draft.members.map((member,index)=>{
        const next=W.withSeniorAge({...member,...H.extract(body,'m'+index+'_')},asOf);
        if(next.useSharedSubmitter&&next.submitterRole&&next.submitterRole!=='self'&&draft.sharedSubmitter){
          next.submitterName=draft.sharedSubmitter.name;
          next.submitterEmail=draft.sharedSubmitter.email;
        }
        const context={...next,ageReferenceDate:asOf};
        for(const field of fields)if(!W.fieldActive(field,context,fields,false))delete next[field.n];
        return next;
      });
    }
    if (step === 5) {
      draft.housingMode = updating()?(needsHousing()?'report':'unchanged'):
        body.querySelector('[name="housingMode"]')?.value ?? W.publicHousingMode(draft.type);
      draft.housing = H.extract(body, 'h_');
      if(draft.housingMode!=='report'){
        draft.housePhoto=undefined;
        if(sampleMemberId===householdSample)sampleMemberId=draft.members[0].draftMemberId;
      }
    }
    if(step===2||step===3||step===5){
      for(const member of draft.members){
        const sample=evidence.get(member.draftMemberId);
        if(sample?.type&&(!sampleApplicable(sample.type,member.draftMemberId)||
          sample.sample==='national-id'&&!W.nationalIdApplicable(member)))discardDocument(member.draftMemberId);
      }
      for(let index=savedDocuments.length-1;index>=0;index--){
        const item=savedDocuments[index];
        const member=draft.members.find(row=>row.draftMemberId===item.owner);
        if(!sampleApplicable(item.type,item.owner)||item.owner!==householdSample&&!member||
          item.sample==='national-id'&&!W.nationalIdApplicable(member))savedDocuments.splice(index,1);
      }
      const shared=evidence.get(householdSample);
      if(draft.housingMode!=='report'||shared?.type&&!sampleApplicable(shared.type,householdSample))discardDocument(householdSample);
    }
    if (step === 6) draft.declared = form.querySelector('#declare').checked;
    else draft.declared = false;
  }

  function validateFields(values, fields, prefix) {
    const issues = [];
    const fieldErrors = [];
    const asOf = W.philippineToday();
    const context = {...values,ageReferenceDate:asOf};
    for (const field of fields) {
      if (!W.fieldActive(field, context, fields, false)) continue;
      const errors = W.validate(context, [field], {allowLegacy:false,asOf,today:asOf});
      if (!errors.length) continue;
      const input = body.querySelector('[name="' + prefix + field.n + '"]');
      if (input) fieldErrors.push({input, message:errors.join(' ')});
      issues.push(...errors);
    }
    const number = body.querySelector('#'+prefix+'demo_pcn');
    if(number?.getAttribute?.('aria-invalid')==='true'&&!number.closest('[hidden]')){
      const message='Use one of the fictional PCN examples or leave the field blank.';
      fieldErrors.push({input:number,message});
      issues.push(message);
    }
    return {input:fieldErrors[0]?.input, fieldErrors, message:issues.join(' ')};
  }

  function choiceError(input, message) {
    return {input, message, fieldErrors:[{input, message}]};
  }

  function validateStep() {
    if (step === 0 && !W.requestTypes.includes(draft.type)) {
      return choiceError(body.querySelector('[name="type"]'), 'Select a request type.');
    }
    if(step===1){
      if(updating()&&!categories().length)return choiceError(body.querySelector('[name=updateCategories]'),'Select at least one update category.');
      return validateFields(draft.address,addressGroups()[0][1],'a_');
    }
    if (step === 5 && !draft.housingMode) return choiceError(body.querySelector('[name="housingMode"]'),'Choose how to report household housing.');
    if (step === 5 && draft.housingMode === 'report') return validateFields(draft.housing,housingGroups().flatMap(([,fields])=>fields),'h_');
    if (step === 6 && !draft.declared) {
      return choiceError(body.querySelector('#declare'), 'Confirm the request details before submitting.');
    }
    if(step===2&&updating()&&draft.members[0].email&&draft.members[0].clearEmail){
      return choiceError(body.querySelector('[name=m0_email]'),'Enter a proposed email or request removal, not both.');
    }
    if (personSteps[step]) {
      const fields = stepGroups().flatMap(([, fields]) => fields);
      const restrictedFields = (updating()?[]:W.registrationGroups(draft.type,{intake:true}))
        .filter(([title]) => activeSteps()[step].includes(title))
        .flatMap(([, fields]) => fields.filter(field => field.restricted));
      const fieldErrors = [];
      const messages = [];
      let firstInput = null;
      for (const [index, member] of draft.members.entries()) {
        const result = validateFields(member, fields, 'm' + index + '_');
        fieldErrors.push(...result.fieldErrors);
        firstInput ??= result.input;
        if (result.message) messages.push('Person ' + (index + 1) + ': ' + result.message);
        if (draft.type === 'Household registration' && index > 0 && member.restrictedAuthority !== true &&
            restrictedFields.some(field => W.exposedChoice(member[field.n]) &&
              W.fieldActive(field, member, fields, false))) {
          messages.push('Person ' + (index + 1) + ': Confirm that this member is providing their own restricted answers or that you are authorized to provide them.');
        }
      }
      return {input:firstInput, fieldErrors, message:messages.join(' ')};
    }
    return {input:null, message:''};
  }

  function validationTargets(input) {
    return input.closest('.cs')?.querySelector('.cs-btn') || input.closest('[data-multi]')?.querySelector('summary') || input;
  }

  function markStepField(input, message) {
    const wrapper = input.closest('.field,.check,.declaration');
    const hint = wrapper?.querySelector('.err');
    if (message && hint) {
      hint.id ||= input.id + '_error';
      hint.textContent = message;
    }
    if (message) wrapper?.classList.add('invalid');
    else wrapper?.classList.remove('invalid');
    const errorId = hint?.id || 'intake-issue';
    for (const control of new Set([input,validationTargets(input)])) {
      const descriptions = new Set((control.getAttribute?.('aria-describedby') || '').split(/\s+/).filter(Boolean));
      if (message) {
        control.setAttribute('aria-invalid','true');
        descriptions.add(errorId);
      } else {
        control.removeAttribute('aria-invalid');
        descriptions.delete(errorId);
      }
      if (descriptions.size) control.setAttribute('aria-describedby',[...descriptions].join(' '));
      else control.removeAttribute('aria-describedby');
    }
  }

  function showStepValidation({input, message, fieldErrors = []}, focus = false) {
    const current = new Set(fieldErrors.map(error=>error.input));
    for (const control of markedInputs) {
      if (!current.has(control)) markStepField(control,'');
    }
    markedInputs = current;
    for (const error of fieldErrors) markStepField(error.input,error.message);
    if (input && focus) {
      const member=input.closest('details[data-member]');if(member)member.open=true;
      validationTargets(input).focus();
    }
    stepHasErrors = Boolean(message);
    if (form.querySelector('[data-issue]').textContent !== message) H.issue(form, message);
  }

  function memberCard(member, index) {
    const prefix = 'm' + index + '_';
    const title = draft.type==='Household registration'?'Household member '+(index+1)+(member.first?' · '+member.first:''):'Resident information';
    const preview=step===2&&index===0&&draft.type==='New registration'?W.identityPreviewFields():[];
    const demo=preview.length?'<section class="form-section identity-preview"><h3>Optional identity preview</h3><p class="muted">For a fictional adult filling in their own form. These selections stay on this screen and are excluded from the submission.</p><div data-identity-preview inert><div class="grid-form">'+H.fields(preview,{},'preview_')+'</div></div></section>':'';
    const authority = step === 2 && index > 0 ? X.fields([{
      n: prefix + 'restrictedAuthority', t: 'check', v: member.restrictedAuthority,
      l: 'This member provided their own restricted answers, or I am authorized to provide them.'
    }]) : '';
    const memberSection=step+':'+member.draftMemberId;
    const complete=!W.validate(member,stepGroups().flatMap(([,fields])=>fields),{allowLegacy:false}).length;
    const sections=displayedStepGroups().map(([heading,fields])=>contactGroup(heading)?
      H.section('Contact Information','<div class="grid-form workflow-fields" data-contact-fields style="grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))">'+
        H.fields(fields,member,prefix)+'</div>'):
      H.form([[heading,fields]],member,prefix,title=>title==='Identity evidence'&&W.nationalIdDemoAvailable()?nationalIdMarkup(prefix):'')).join('');
    return `<details class="workflow-member" data-member="${index}" data-member-id="${H.value(member.draftMemberId)}"${savedSections.has(memberSection)?'':' open'}><summary class="member-summary"><strong>${H.value(title)}</strong> <span data-member-completion>${complete?'Complete for this step':'Required answers pending'}</span></summary><div class="workflow-stack">
      ${step === 2 && index > 0 ? '<div class="workflow-actions"><button type="button" class="btn sm" data-remove="' + index + '">Remove member</button></div>' : ''}
      ${sections}
      ${demo}${authority}
      ${draft.type==='Household registration'?'<div class="workflow-actions"><button type="button" class="btn sm" data-save-member>Save member information</button></div>':''}
    </div></details>`;
  }

  function drawPeople() {
    if(!stepGroups().length){
      body.innerHTML='<h2 tabindex="-1">'+steps[step]+'</h2><p class="muted">There are no fields for the selected update categories in this step.</p>';
      return;
    }
    body.innerHTML = '<h2 tabindex="-1">' + steps[step] + '</h2><p class="muted">You may leave fields marked optional blank. For other household members, enter restricted answers only with their participation or your authority.</p>' +
      (step===2&&draft.type==='Household registration'?H.form([['Shared submitter contact',sharedSubmitterFields]],draft.sharedSubmitter,'shared_'):'')+
      draft.members.map(memberCard).join('') +
      (step === 2 && draft.type === 'Household registration' ? '<button type="button" class="btn" id="addMember">+ Add household member</button>' : '');
    for (const card of body.querySelectorAll('[data-member]')) {
      const index=Number(card.dataset.member),prefix='m'+index+'_';
      const fields=stepGroups().flatMap(([,fields])=>fields);
      for(const phone of card.querySelectorAll('[data-contact-fields] input[type=tel]'))phone.inputMode='tel';
      H.conditional(card,fields,prefix,()=>step!==2?draft.members[index]:{});
      if(step===3){
        const hideEmptySections=()=>{
          for(const section of card.querySelectorAll('.form-section')){
            const controls=[...section.querySelectorAll('[name]')];
            section.hidden=controls.length>0&&controls.every(input=>input.disabled);
          }
        };
        card.addEventListener('change',hideEmptySections);
        hideEmptySections();
      }
      const updateCompletion = event => {
        if(!event.target.matches('[name],[data-demo-pcn],[data-multi] input[type="checkbox"]'))return;
        const current=W.withSeniorAge({...draft.members[index],...H.extract(card,prefix)});
        card.querySelector('[data-member-completion]').textContent=validateFields(current,fields,prefix).message?
          'Required answers pending':'Complete for this step';
      };
      card.addEventListener('change',updateCompletion);
      card.addEventListener('input',updateCompletion);
      card.querySelector('[data-save-member]')?.addEventListener('click',()=>{
        capture();
        const result=validateFields(draft.members[index],fields,prefix);
        if(result.message){showStepValidation(validateStep(),true);return;}
        savedSections.add(step+':'+card.dataset.memberId);card.open=false;
        card.querySelector('[data-member-completion]').textContent='Complete for this step';
        card.querySelector('summary').focus();
      });
      if(step===2&&W.nationalIdDemoAvailable())bindNationalId(card,prefix);
      const dob = card.querySelector('[name="' + prefix + 'dob"]');
      if (!dob) continue;
      const preview=card.querySelector('[data-identity-preview]');
      if(preview) H.conditional(preview,W.identityPreviewFields(),'preview_');
      const showAge = () => {
        const years=W.age(dob.value);
        card.querySelector('[data-age]').textContent=years??'\u2014';
        if(!preview)return;
        preview.inert=years===null||years<18||card.querySelector('[name="'+prefix+'submitterRole"]').value!=='self';
        preview.closest('.identity-preview').hidden=preview.inert;
        if(preview.inert){
          for(const input of preview.querySelectorAll('input,select')){
            input.value='';
            input.dispatchEvent(new Event('bims:sync'));
          }
          preview.dispatchEvent(new Event('change'));
        }
      };
      dob.addEventListener('input', showAge);
      dob.addEventListener('change', showAge);
      card.querySelector('[name="'+prefix+'submitterRole"]')?.addEventListener('change',showAge);
      showAge();
    }
    body.querySelector('#addMember')?.addEventListener('click', () => {
      pendingIdSamples.clear();
      capture();
      draft.members.push(makeMember());
      draw();
      body.querySelector('[data-member="' + (draft.members.length - 1) + '"] input')?.focus();
    });
    for (const button of body.querySelectorAll('[data-remove]')) {
      button.onclick = async () => {
        const index=Number(button.dataset.remove),id=draft.members[index].draftMemberId;
        if(!await X.confirmBox({title:'Remove household member?',text:'Remove this member and their sample from this draft?',ok:'Remove draft member',danger:true}))return;
        capture();
        pendingIdSamples.clear();
        draft.members=draft.members.filter(member=>member.draftMemberId!==id);
        discardDocument(id);demoNumbers.delete(id);if(sampleMemberId===id)sampleMemberId=draft.members[0].draftMemberId;
        draw(true);
      };
    }
  }

  function answered(groups, values) {
    return H.details(groups.map(([title, fields]) => [title, fields.filter(field => values[field.n])])
      .filter(([, fields]) => fields.length), values);
  }

  function revealActiveStep() {
    const width = stepStrip.clientWidth;
    if (!width || stepStrip.scrollWidth <= width) return;
    const active = stepStrip.querySelector('[aria-current="step"]');
    const bounds = active.getBoundingClientRect();
    const left = stepStrip.getBoundingClientRect().left + stepStrip.clientLeft;
    const before = bounds.left - left;
    const after = bounds.right - (left + width);
    // Scroll the strip itself so the page position and focus stay independent.
    if (before < 0) stepStrip.scrollLeft += Math.floor(before);
    else if (after > 0) stepStrip.scrollLeft += Math.ceil(after);
  }



  const sampleMatches=async(file,sample)=>file.name===sample.name&&file.size===sample.content.length&&
    (!file.type||file.type===sample.mime)&&await file.text()===sample.content;
  const sampleImage=()=>'<img class="house-photo-preview" src="data:image/svg+xml,'+
    encodeURIComponent(W.sampleHousePhoto.content)+'" alt="Fictional dwelling sample">';
  function nationalIdMarkup(prefix){
    return '<div class="national-demo" data-national-demo hidden>'+
      '<p class="muted">Use the fictional examples only. The PCN stays in this draft. A selected photo replaces other evidence for this member.</p>'+
      '<div class="grid-form workflow-fields"><div class="field"><label for="'+prefix+'demo_pcn">PhilSys Card Number (PCN) <span class="opt">optional</span></label>'+
      '<input class="input" id="'+prefix+'demo_pcn" data-demo-pcn type="text" inputmode="numeric" maxlength="19" autocomplete="off" aria-describedby="'+prefix+'pcn_help">'+
      '<span class="hint" id="'+prefix+'pcn_help">Use 0000 0000 0000 0000 or 0000 0000 0000 0001. Spaces are optional.</span>'+
      '<span class="err" id="'+prefix+'pcn_issue" role="status">Use one of the 16-digit fictional examples above.</span></div>'+
      '<div class="field"><label for="'+prefix+'demo_id_photo">National ID photo (fictional sample) <span class="opt">optional</span></label>'+
      '<input class="input" id="'+prefix+'demo_id_photo" type="file" accept=".svg,image/svg+xml" aria-describedby="'+prefix+'id_status">'+
      '<span id="'+prefix+'id_status" role="status"></span></div></div>'+
      '<div class="workflow-actions"><button class="btn sm" type="button" data-get-id>Get fictional National ID sample</button>'+
      '<button class="btn sm" type="button" data-remove-id hidden>Remove National ID sample</button></div>'+
      '<div class="national-demo-preview" hidden>'+H.sampleImage(W.sampleNationalId,'Fictional National ID sample')+'</div></div>';
  }

  function bindNationalId(card,prefix){
    const panel=card.querySelector('[data-national-demo]');
    if(!panel)return;
    const memberId=card.dataset.memberId;
    const availability=card.querySelector('[name="'+prefix+'nationalIdAvailability"]');
    const pcn=panel.querySelector('[data-demo-pcn]'),file=panel.querySelector('input[type=file]');
    const status=panel.querySelector('[id$=id_status]'),remove=panel.querySelector('[data-remove-id]');
    const selected=()=>evidence.get(memberId)?.sample==='national-id';
    const active=()=>W.nationalIdApplicable({nationalIdAvailability:availability.value});
    let revision=0;
    const show=(message='',invalid=false)=>{
      panel.querySelector('.national-demo-preview').hidden=!selected();
      remove.hidden=!selected();
      status.textContent=message||(selected()?'Fictional National ID sample selected. Choose another sample to replace it.':'No National ID sample selected.');
      status.classList.toggle('workflow-issue',invalid);
      status.classList.toggle('muted',!invalid);
      if(invalid)file.setAttribute('aria-invalid','true');
      else file.removeAttribute('aria-invalid');
    };
    const validateNumber=()=>{
      const number=pcn.value.trim().replace(/ /g,'');
      const invalid=Boolean(pcn.value.trim())&&!/^0{15}[01]$/.test(number);
      X.markField(pcn,invalid);
      if(!invalid&&number)demoNumbers.set(memberId,pcn.value.trim());
      else demoNumbers.delete(memberId);
    };
    const sync=()=>{
      panel.hidden=!active();
      if(!panel.hidden){show();return;}
      revision++;pendingIdSamples.delete(memberId);
      if(selected())discardDocument(memberId);
      pcn.value='';file.value='';validateNumber();show();
    };
    availability.addEventListener('change',sync);
    pcn.value=demoNumbers.get(memberId)||'';
    pcn.addEventListener('input',validateNumber);
    panel.querySelector('[data-get-id]').onclick=()=>H.downloadSample(W.sampleNationalId);
    remove.onclick=()=>{
      revision++;pendingIdSamples.delete(memberId);
      if(selected())discardDocument(memberId);
      file.value='';show();file.focus();
    };
    file.onchange=async()=>{
      const input=file.files[0],turn=++revision;
      file.value='';
      if(!input){pendingIdSamples.delete(memberId);return;}
      pendingIdSamples.add(memberId);
      show('Checking fictional sample...');
      let valid=false;
      try{valid=await sampleMatches(input,W.sampleNationalId);}catch{valid=false;}
      if(turn!==revision||!panel.isConnected)return;
      pendingIdSamples.delete(memberId);
      if(!valid){show('Choose only the provided fictional National ID sample.',true);return;}
      evidence.set(memberId,{type:W.nationalIdEvidenceType,ready:true,sample:'national-id'});
      show();
    };
    sync();
  }

  function housePhotoMarkup(){
    return H.section('Photo of the House (optional)','<div class="workflow-stack" id="housePhoto"><p class="muted">You may add the fictional house photo for barangay review. You can continue without a photo.</p>'+
      '<div class="workflow-actions"><button class="btn sm" type="button" data-get-house-photo>Get fictional house photo</button></div>'+
      '<div class="field"><label for="housePhotoFile">Fictional house photo</label><input class="input" id="housePhotoFile" type="file" accept=".svg,image/svg+xml" aria-describedby="housePhotoIssue"></div>'+
      '<p class="workflow-issue" id="housePhotoIssue" role="status"></p><div data-house-photo-preview hidden>'+sampleImage()+'</div>'+
      '<button type="button" class="btn sm" data-remove-house-photo hidden>Remove house photo</button></div>');
  }
  function bindHousePhoto(){
    const root=body.querySelector('#housePhoto'),input=root.querySelector('input'),issue=root.querySelector('#housePhotoIssue');
    const remove=root.querySelector('[data-remove-house-photo]');
    const show=()=>{
      root.querySelector('[data-house-photo-preview]').hidden=!draft.housePhoto;
      remove.hidden=!draft.housePhoto;
      issue.textContent=photoIssue;
      if(photoIssue) input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
    };
    root.querySelector('[data-get-house-photo]').onclick=()=>H.downloadSample(W.sampleHousePhoto);
    remove.onclick=()=>{
      photoRevision++;photoPending=false;draft.housePhoto=undefined;photoIssue='';input.value='';show();input.focus();
    };
    input.onchange=async()=>{
      const selected=input.files[0],turn=++photoRevision;
      draft.housePhoto=undefined;photoIssue='';photoPending=Boolean(selected);show();
      if(!selected)return;
      let valid=false;
      try{valid=await sampleMatches(selected,W.sampleHousePhoto);}catch{valid=false;}
      if(turn!==photoRevision||!root.isConnected)return;
      photoPending=false;
      if(valid)draft.housePhoto='fictional-house-sample';
      else {input.value='';photoIssue='Choose only the provided fictional house photo.';}
      show();
    };
    show();
  }

  function supportingDocument() {
    const root=body.querySelector('#supportingSample');
    if(!root)return;
    const file=root.querySelector('#sampleFile'),type=root.querySelector('[name=sampleType]');
    const owner=root.querySelector('#sampleMember'),purpose=root.querySelector('[name=evidencePurpose]');
    const answer=root.querySelector('[name=evidenceAvailability]'),issue=root.querySelector('#sampleIssue');
    const editor=root.querySelector('[data-document-editor]'),list=root.querySelector('[data-document-list]');
    const discard=root.querySelector('[data-discard-document]');
    const entry=()=>evidence.get(sampleMemberId)||{};
    const add=root.querySelector('[data-add-document]');
    const clearFile=()=>{sampleRevision++;sampleReadPending=false;file.value='';issue.textContent='';};
    function show(){
      const current=entry();
      const available=documentsAnswer==='Available';
      editor.hidden=!available;
      for(const control of editor.querySelectorAll('select,input,button'))control.disabled=!available;
      answer.value=documentsAnswer;
      root.querySelector('[data-document-later]').hidden=documentsAnswer!=='Waiting or not yet issued';
      root.querySelector('[data-document-none]').hidden=documentsAnswer!=='No document available';
      owner.value=sampleMemberId;
      purpose.value=current.purpose||W.evidencePurpose(current.type)||'';
      for(const option of purpose.options){
        option.hidden=option.disabled=Boolean(option.value&&!W.supportingDocumentTypes.some(value=>
          W.evidencePurpose(value)===option.value&&sampleApplicable(value,sampleMemberId)));
      }
      for(const option of type.options){
        option.hidden=option.disabled=Boolean(option.value&&(!sampleApplicable(option.value,sampleMemberId)||
          !purpose.value||W.evidencePurpose(option.value)!==purpose.value));
      }
      type.value=current.type||'';
      type.disabled=!available||!purpose.value;
      file.disabled=!available||!type.value;
      const preview=root.querySelector('#samplePreview');
      preview.hidden=!available||!current.ready;
      preview.textContent=current.ready?'Fictional file selected. It will still need staff verification.':'';
      root.querySelector('#removeSample').hidden=!available||!current.ready;
      add.disabled=!available||!documentReady({...current,owner:sampleMemberId})||sampleReadPending;
      add.textContent=editedDocuments.has(sampleMemberId)?'Save Document Changes':'Add Document';
      discard.hidden=!hasDocumentDraft(current);
      list.innerHTML=savedDocuments.length?'<ul class="list">'+savedDocuments.map(({owner,type,ready},index)=>
        '<li class="list-item"><div class="body"><b>'+H.value(type)+'</b><br>'+H.value(documentOwnerLabel(owner))+
        '<br>'+attachmentLabel({ready})+'</div><div class="workflow-actions">'+
        '<button type="button" class="btn sm" data-list-action="view" data-index="'+index+'">View</button>'+
        '<button type="button" class="btn sm" data-list-action="edit" data-index="'+index+'">Edit</button>'+
        '<button type="button" class="btn sm" data-list-action="remove" data-index="'+index+'">Remove</button></div></li>').join('')+'</ul>':'';
      list.hidden=!available||!savedDocuments.length;
      const entries=available?savedDocuments.length:0,files=available?savedDocuments.filter(item=>item.ready).length:0;
      root.querySelector('[data-sample-count]').textContent=entries+(entries===1?' document added':' documents added')+
        ' · '+files+(files===1?' file attached':' files attached');
      const pending=available?pendingDocuments():[];
      const pendingStatus=root.querySelector('[data-pending-documents]');
      pendingStatus.textContent=pending.length?pending.length+(pending.length===1?' selection to review.':' selections to review.'):'';
      root.querySelector('[data-current-document]').textContent=hasDocumentDraft(current)?
        'Draft: '+(current.type||'Document type not selected'):'No document selected.';
      root.querySelector('[data-inactive-documents]').hidden=available||!(savedDocuments.length||pendingDocuments().length);
      for(const control of [answer,owner,purpose,type])control.dispatchEvent(new Event('bims:sync'));
    }
    if(!documentsAnswer&&(savedDocuments.length||pendingDocuments().length))documentsAnswer='Available';
    answer.onchange=()=>{
      clearFile();documentsAnswer=answer.value;
      show();
    };
    owner.onchange=()=>{clearFile();sampleMemberId=owner.value;show();};
    purpose.onchange=()=>{
      clearFile();
      const previous=entry(),value=purpose.value;
      evidence.set(sampleMemberId,W.evidencePurpose(previous.type)===value?{...previous,purpose:value}:{purpose:value});
      show();
    };
    type.onchange=()=>{
      clearFile();
      const previous=entry();
      evidence.set(sampleMemberId,{...(previous.type===type.value?previous:{}),purpose:purpose.value,type:type.value});
      show();
    };
    add.onclick=()=>{
      const item={...entry(),owner:sampleMemberId};
      if(documentsAnswer!=='Available'||!documentReady(item)||sampleReadPending)return;
      addDocument(item);clearFile();show();purpose.focus();
    };
    discard.onclick=()=>{
      discardDocument(sampleMemberId);clearFile();show();purpose.focus();
    };
    list.onclick=event=>{
      const button=event.target.closest('[data-list-action]');
      const index=Number(button?.dataset.index),item=savedDocuments[index];
      if(!item)return;
      if(button.dataset.listAction==='view'){
        const sample=item.ready?(item.sample==='pdf'?W.sampleEvidencePdf:item.sample==='national-id'?W.sampleNationalId:W.sampleDocument):null;
        X.modal({title:item.type,body:H.kv([['Document belongs to',documentOwnerLabel(item.owner)],['Purpose',W.evidencePurpose(item.type)]])+
          H.evidencePreview(sample,'You reported this document without attaching a fictional sample.')});
        return;
      }
      if(button.dataset.listAction==='edit'){
        if(hasDocumentDraft(evidence.get(item.owner))){issue.textContent='Add or discard the current selection for this owner first.';return;}
        sampleMemberId=item.owner;
        editedDocuments.set(item.owner,item);
        evidence.set(item.owner,item);
      } else {
        if(editedDocuments.get(item.owner)===item)discardDocument(item.owner);
        savedDocuments.splice(index,1);
      }
      clearFile();show();purpose.focus();
    };
    root.querySelector('#downloadSample').onclick=()=>H.downloadSample(W.sampleDocument);
    root.querySelector('[data-get-evidence-pdf]').onclick=()=>H.downloadSample(W.sampleEvidencePdf);
    root.querySelector('#removeSample').onclick=()=>{
      clearFile();evidence.set(sampleMemberId,{...entry(),sample:undefined,ready:false});show();file.focus();
    };
    file.onchange=async()=>{
      const selected=file.files[0],selectedOwner=sampleMemberId,revision=++sampleRevision;
      if(!selected)return;
      sampleReadPending=true;issue.textContent='';
      const formats=[['pdf',W.sampleEvidencePdf],['national-id',W.sampleNationalId],['',W.sampleDocument]];
      const [format,sample]=formats.find(([,sample])=>sample.name===selected.name)||[];
      const member=draft.members.find(row=>row.draftMemberId===selectedOwner);
      const eligible=format!=='national-id'||W.nationalIdDemoAvailable()&&type.value===W.nationalIdEvidenceType&&W.nationalIdApplicable(member);
      let matches=false;
      try{matches=Boolean(sample&&eligible&&await sampleMatches(selected,sample));}catch{}
      if(revision!==sampleRevision||!root.isConnected)return;
      sampleReadPending=false;
      if(matches)evidence.set(selectedOwner,{...entry(),ready:true,sample:format});
      else{file.value='';issue.textContent='Choose only a fictional sample provided by this prototype.';}
      show();
    };
    show();
  }

  function draw(focus = false) {
    showStepValidation({input:null, message:''});
    stepStrip.innerHTML = steps.map((title, index) =>
      '<li class="' + (step === index ? 'on' : step > index ? 'done' : '') + '" aria-label="' + H.value(title) + '"' +
      (step === index ? ' aria-current="step"' : '') + '><span>' + title + '</span></li>').join('');
    back.hidden = step === 0;
    next.textContent = step === steps.length - 1 ? 'Submit for review' : 'Next';

    if (step === 0) {
      body.innerHTML = '<h2 tabindex="-1">Choose a request type</h2>' +
        H.fields([{n:'type', l:'Request type', t:'select', o:W.requestTypes, req:1}], draft) +
        '<dl class="request-type-guide"><div><dt>Individual registration</dt><dd>Register one person who does not yet have a resident record.</dd></div>'+
        '<div><dt>Household registration</dt><dd>Submit shared household details and separate answers for each member.</dd></div>'+
        '<div><dt>Resident information update</dt><dd>Ask staff to change information in an existing resident record.</dd></div></dl>' +
        '<div class="notice">Use fictional answers. This submission stays in this browser tab for review testing.</div>';
      const type = body.querySelector('[name=type]');
      type.addEventListener('change', async event => {
        if (!draft.type || type.value === draft.type) return;
        event.stopPropagation();
        const previous = draft.type;
        const selected = type.value;
        type.value = previous;
        type.dispatchEvent(new Event('bims:sync'));
        if (!await X.confirmBox({title:'Change request type?',text:'Your entered answers for this request will be discarded.',ok:'Change request type'})) return;
        intentId=W.id('INT');
        Object.assign(draft,{type:selected,address:{},members:[makeMember()],housing:{},declared:false,attachments:[],
          housingMode:undefined,housePhoto:undefined,updateCategories:undefined,residentReference:undefined,
          householdIdentification:undefined,sharedSubmitter:undefined});
        savedSections.clear();
        clearDocuments();
        demoNumbers.clear();
        sampleMemberId=draft.members[0].draftMemberId;
        photoIssue='';
        draw();
        body.querySelector('.cs-btn')?.focus();
      });
    } else if (step === 1) {
      const updateDetails=updating()?H.fields([
        {n:'updateCategories',l:'Information to update',t:'multi',o:W.updateCategoryChoices,span:'all',req:true},
        {n:'residentReference',l:'Existing resident reference (if known)',hint:'Optional. Staff verify the match after submission.'}
      ],{updateCategories:categories().join('|'),residentReference:draft.residentReference}):'';
      body.innerHTML='<h2 tabindex="-1">'+(updating()?'Update categories and matching address':'Address')+'</h2>'+
        updateDetails+H.form(publicGroups(addressGroups()),draft.address,'a_')+
        H.form(publicGroups([['Household identification',W.householdIdentificationFields]]),draft.householdIdentification,'hh_');
      if(updating())H.conditional(body,[{n:'updateCategories',t:'multi'}]);
      H.conditional(body,addressGroups()[0][1],'a_');
      H.conditional(body,W.householdIdentificationFields,'hh_');
    } else if (personSteps[step]) {
      drawPeople();
    } else if (step === 5) {
      if(!needsHousing()){
        body.innerHTML='<h2 tabindex="-1">Housing &amp; facilities</h2><p class="muted">This request does not propose housing changes.</p>';
        if(focus)body.querySelector('h2').focus();
        revealActiveStep();
        return;
      }
      const mode = updating()?'report':W.publicHousingMode(draft.type,draft.housingMode,draft.housing);
      const choices = draft.type==='Update request' ? ['unchanged','report'] : ['report','existing'];
      const explanations = {
        report:'Choose this to record housing and facilities for your household.',
        existing:'Choose this if you already belong to a household on record. Staff will verify the household link.',
        unchanged:'Choose this if your request does not include housing changes.'
      };
      const modeField = updating()||draft.type==='Household registration' ? '' : H.fields([{
        n:'housingMode',l:'Household housing information',t:'select',o:choices,labels:W.housingModeLabels,req:1
      }],{housingMode:mode}) + '<dl class="housing-choices">'+choices.map(choice=>'<div><dt><strong>'+
        H.value(W.housingModeLabels[choice])+'</strong></dt><dd>'+H.value(explanations[choice])+'</dd></div>').join('')+'</dl>';
      body.innerHTML = '<h2 tabindex="-1">Housing, facilities &amp; programs</h2><p class="muted">Report housing once for the household. Enter the physical condition as reported by the household.</p>' +
        modeField + '<div class="workflow-stack" id="housing-fields">' + H.form(housingGroups(),draft.housing,'h_') +
        (updating()?'':housePhotoMarkup()) + '</div>';
      const panel = body.querySelector('#housing-fields');
      H.conditional(panel, housingGroups().flatMap(([,fields])=>fields), 'h_');
      const selector = body.querySelector('[name="housingMode"]');
      if(!updating())bindHousePhoto();
      function syncHousingMode() {
        panel.hidden = (selector?.value ?? mode)!=='report';
        if (!panel.hidden) return;
        for (const input of panel.querySelectorAll('input[name],select[name],textarea[name]')) {
          input.value = '';
          input.dispatchEvent(new Event('bims:sync'));
        }
        panel.dispatchEvent(new Event('change'));
      }
      selector?.addEventListener('change',syncHousingMode);
      syncHousingMode();
    } else {
      body.innerHTML = '<h2 tabindex="-1">Supporting documents and review</h2>' +
        H.section('Supporting Documents','<div id="supportingSample" class="workflow-stack">'+
          '<p class="muted">Supporting documents are optional. Add each document you want staff to review. You can submit without uploading a file.</p>'+
          H.fields([{n:'evidenceAvailability',l:'Do you have supporting documents?',t:'select',
            o:['Available','No document available','Waiting or not yet issued'],
            labels:{Available:'Yes, I have supporting documents','No document available':'No, I do not have documents right now',
              'Waiting or not yet issued':'I will present my documents at the barangay office'}}])+
          '<p data-document-later hidden>To be presented later. Bring your documents to the barangay office. Your submission will remain pending review.</p>'+
          '<p data-document-none hidden>No supporting documents provided. Staff will explain other ways to verify your information.</p>'+
          '<p class="muted" data-inactive-documents hidden>Your document entries are kept in this draft. To include them, choose “Yes, I have supporting documents” before submitting.</p>'+
          '<div data-document-editor class="form-section" hidden><h4>Document selection</h4><div class="grid-form">'+
          '<div class="field"><label for="sampleMember">Document belongs to</label><select class="input" id="sampleMember">'+
          draft.members.map((member,index)=>'<option value="'+H.value(member.draftMemberId)+'">Resident '+(index+1)+(member.first?' &middot; '+H.value([member.first,member.last].filter(Boolean).join(' ')):'')+'</option>').join('')+
          (draft.housingMode==='report'?'<option value="household">Household</option>':'')+'</select></div>'+
          H.fields([{n:'evidencePurpose',l:'Document purpose',t:'select',o:[...Object.keys(W.supportingExamples),'Other']},
            {n:'sampleType',l:'Document type',t:'select',o:W.supportingDocumentTypes}])+
          '<div class="field"><label for="sampleFile">Fictional attachment (optional)</label><input class="input" type="file" id="sampleFile" accept=".txt,.svg,.pdf" aria-describedby="sampleIssue"></div></div>'+
          '<p class="small muted" data-current-document></p><p id="samplePreview" class="small muted" hidden></p>'+
          '<div class="workflow-actions"><button class="btn gold" type="button" data-add-document>Add Document</button>'+
          '<button class="btn" type="button" data-discard-document hidden>Discard Selection</button>'+
          '<button class="btn sm" type="button" id="removeSample" hidden>Remove attachment</button></div>'+
          '<details class="small"><summary>Development only: fictional sample files</summary>'+
          '<p class="small muted">Use fictional files here. Bring personal documents directly to staff.</p>'+
          '<div class="workflow-actions"><button class="btn sm" type="button" id="downloadSample">Get fictional text sample</button>'+
          '<button class="btn sm" type="button" data-get-evidence-pdf>Get fictional PDF sample</button></div></details></div>'+
          '<p id="sampleIssue" role="status" class="workflow-issue"></p><p data-pending-documents role="status" class="muted"></p>'+
          '<div class="form-section"><h4>Added documents</h4><p data-sample-count role="status" class="muted"></p><div data-document-list></div></div></div>')+
        '<section class="form-section" aria-labelledby="answerReview"><h3 id="answerReview">Review your answers</h3>'+
        (updating()?H.kv([['Update categories',categories().join(', ')],['Existing resident reference',draft.residentReference],
          ...(draft.members[0].clearEmail?[['Resident email','Removal requested, pending staff approval']]:[])]):'')+
        answered(publicGroups(addressGroups()),draft.address) +
        answered([['Household identification',W.householdIdentificationFields]],draft.householdIdentification||{})+
        draft.members.map((member,index)=>'<details class="registration-member-review" open><summary>'+
          H.value('Resident '+(index+1))+
          (member.first?' &middot; '+H.value([member.first,member.last].filter(Boolean).join(' ')):'')+
          '</summary>'+answered(memberGroups(),member)+'</details>').join('') + (draft.housingMode==='report' ? answered(housingGroups(),draft.housing) : H.kv([['Housing response',W.housingModeLabels[draft.housingMode]]])) +
        (!updating()&&draft.housingMode==='report'?H.kv([['Photo of the house',draft.housePhoto?'Fictional photo attached — pending review':'Not provided']]):'')+
        '<label class="check"><input type="checkbox" id="declare" required' + (draft.declared ? ' checked' : '') +
        '><span>I confirm the answers are accurate to the best of my knowledge, I am authorized to share answers about other members, and I understand that staff will verify this submission.</span></label></section>';
    }
    supportingDocument();
    X.paint();
    if (focus) body.querySelector('h2')?.focus();
    revealActiveStep();
  }

  back.onclick = () => {
    if(sampleReadPending){sampleRevision++;sampleReadPending=false;}
    if(photoPending){photoRevision++;photoPending=false;}
    pendingIdSamples.clear();
    capture();
    step--;
    draw(true);
  };
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&!submitted){capture();draw();}
  });

  form.onsubmit = event => {
    event.preventDefault();
    if (submitted||documentConfirmation) return;
    try {
      capture();
      const validation = validateStep();
      showStepValidation(validation, true);
      if (validation.message) return;
      if(photoPending){H.issue(form,'Wait for the fictional house photo check to finish.');return;}
      if(pendingIdSamples.size){H.issue(form,'Wait for the fictional National ID sample check to finish.');return;}
      if (step < steps.length - 1) {
        if (step === 0 && draft.type !== 'Household registration') draft.members = draft.members.slice(0, 1);
        step++;
        draw(true);
        return;
      }

      if(sampleReadPending){H.issue(form,'Wait for the fictional sample check to finish.');return;}
      const pending=documentsAnswer==='Available'?pendingDocuments():[];
      if(pending.length){
        confirmDocumentDrafts(pending);
        return;
      }
      const documents=documentsAnswer==='Available'?savedDocuments:[];
      draft.attachments=attachmentSelections(documents);
      next.disabled = true;
      // The history entry retains only the opaque attempt ID. Answers stay in the draft or saved submission.
      history.replaceState({...history.state,registrationIntentId:intentId},'');
      const update=updating()?{categories:categories(),residentReference:draft.residentReference,clearEmail:draft.members[0].clearEmail,
        clearFields:Object.keys(draft.members[0]).filter(name=>name.startsWith('clear_')&&draft.members[0][name]===true).map(name=>name.slice(6))}:undefined;
      const evidenceDeclarations=documentsAnswer==='Available'?documents.map(item=>({
        ...(item.owner===householdSample?{owner:householdSample}:{memberId:item.owner}),
        availability:'Available',purpose:W.evidencePurpose(item.type),type:item.type
      })):documentsAnswer?[{memberId:draft.members[0].draftMemberId,availability:documentsAnswer}]:[];
      showConfirmation(W.submitRegistration({...draft,intentId,enhanced:true,update,evidenceDeclarations}));
    } catch (error) {
      if (!submitted) next.disabled = false;
      H.issue(form, error.message);
      body.querySelector('h2')?.focus();
    }
  };

  function showConfirmation(result){
    submitted = true;
    protection.clear();
    form.onsubmit = event => event.preventDefault();
    const messages={
      'New registration':['Individual registration submitted','Staff will review the submitted information and verify the resident’s identity.'],
      'Household registration':['Household registration submitted',result.count+' '+(result.count===1?'member is':'members are')+' awaiting individual review.'],
      'Update request':['Information update submitted','Staff will review the proposed changes. The official record remains unchanged until authorized approval.']
    };
    const [title,message]=messages[result.copy.type]||messages['New registration'];
    const status=W.trackPublicRequest(result.id).summary?.status||'Pending Review';
    form.innerHTML = `<div class="panel-b workflow-stack">
        <h2 tabindex="-1">${title}</h2>
        <p><strong>${status==='Pending Review'?'Pending review':H.value(status)}.</strong>
        ${status==='Pending Review'?message:'Open Track My Request for the latest instructions.'}</p>
        <p class="muted">Submitted on <time datetime="${H.value(result.copy.date)}">${H.value(result.copy.date)}</time> (Philippine time)</p>
        ${H.confirmationReference(result.id,'registrationReference')}
        <section class="form-section workflow-stack"><h3>Submission copy</h3><div class="public-confirmation-actions">
        <button type="button" class="btn" data-view-copy>View registration copy</button><button type="button" class="btn" data-download-copy>Download PDF</button><button type="button" class="btn" data-print-copy>Print registration form</button></div>
        <p data-copy-issue role="alert" class="workflow-issue"></p></section>
        ${H.credentialMarkup(result)}
        ${H.confirmationNavigation('register.html','data-new-registration')}
      </div>`;
    bindCopy(result.copy);
    H.bindConfirmationReference(form);
    H.bindCredentials(form,result,()=>W.registrationReceipt(intentId)?.pin===result.pin);
    form.querySelector('[data-new-registration]').onclick=event=>{
      if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const state={...history.state};
      delete state.registrationIntentId;
      history.replaceState(state,'');
    };
    form.querySelector('h2').focus();
  }


  function bindCopy(copy){
    const record=()=>BIMS.recordSheets.submission(copy),allowed=()=>submitted;
    const issue=form.querySelector('[data-copy-issue]');
    form.querySelector('[data-view-copy]').onclick=()=>H.openPrintable(record(),allowed);
    const download=form.querySelector('[data-download-copy]');
    download.onclick=async()=>{
      if(download.disabled)return;
      download.disabled=true;issue.textContent='';
      try{await H.downloadPrintable(record(),allowed);}
      catch{issue.textContent='PDF download is unavailable. Use Print to save a PDF through your browser.';}
      finally{download.disabled=false;}
    };
    form.querySelector('[data-print-copy]').onclick=()=>{
      try{H.printPrintable(record(),allowed);}
      catch{issue.textContent='Printing is unavailable. You can download the PDF instead.';}
    };
  }
  window.addEventListener('resize', revealActiveStep);
  if(restoredReceipt)showConfirmation(restoredReceipt);
  else draw();
})();

