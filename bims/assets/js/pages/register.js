(function () {
  const {ui: X, residentWorkflow: W, workspaceUI: H} = BIMS;
  const steps = ['Request type','Address','People','Livelihood & services','Health','Housing & facilities','Review'];
  const personSteps = {
    2:['Identity','Household relationship','Update request','Voluntary identity (fictional demo only)'],
    3:['Education & livelihood','Social & demographic information'],
    4:['Health information']
  };
  const makeMember=()=>({draftMemberId:W.id('MEM')});
  const draft = {type:'',address:{},members:[makeMember()],housing:{},declared:false,attachments:[]};
  const savedSections = new Set();
  const evidence = new Map();
  const pendingIdSamples = new Set();
  const attachmentSelections=()=>[...evidence].flatMap(([memberId,item])=>item.ready&&item.type?
    [{memberId,type:item.type,...(item.sample?{sample:item.sample}:{})}]:[]);
  let sampleMemberId=draft.members[0].draftMemberId,sampleReadPending=false,sampleRevision=0;
  let photoPending=false,photoIssue='',photoRevision=0;
  let step = 0;
  let dirty = false;
  let submitted = false;
  const warnOnLeave = event => {
    if (!dirty || submitted) return;
    event.preventDefault();
    event.returnValue = '';
  };

  // Staff visibility rules still apply to stored records. This form renders only the current draft.
  const publicGroups = groups => groups.map(([title, fields]) => [title,
    fields.map(field => ({...field, restricted: undefined, allowLegacyParent:false, optionalWhenShown: true, optional: !field.req&&!field.readOnly}))
  ]);
  const census = W.publicCensusAvailability();
  const availability = census ? 'Public Census '+census.year+' collection is open. Authorized staff may consider applicable verified information for Census inclusion after eligibility review.' : 'Public Census collection is closed. Resident registration and information updates are available.';
  const addressGroups=()=>[['Address & household',W.registrationAddressFields(draft.type)]];
  const housingGroups=()=>publicGroups(W.registrationHousingGroups(draft.type));
  const memberGroups = () => publicGroups(W.registrationGroups(draft.type));

  document.body.innerHTML = X.pubTop('<a class="link" href="index.html">Home</a>') + `
    <main class="band"><div class="wrap workflow-stack" style="max-width:920px">
      <div><h1>Resident Registration &amp; Information Update</h1>
      <p class="muted">Register yourself or your household, or request an update to your resident record.</p>
      <p class="muted" data-census-availability>${H.value(availability)}</p></div>
      <ol id="steps" class="steps" aria-label="Form progress"></ol>
      <form class="panel" id="intake" novalidate autocomplete="off">
        <div class="panel-b workflow-stack" id="form-step"></div>
        <div class="panel-b workflow-issue" id="intake-issue" data-issue role="alert"></div>
        <div class="modal-f"><button type="button" class="btn" id="back">Back</button><button class="btn primary" id="next">Continue</button></div>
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
    if (multiChoice ? event.type !== 'change' : !input.matches('[name]') && input.id !== 'declare') return;
    capture();
    showStepValidation(validateStep());
  }

  form.addEventListener('input', event => {
    if (!dirty) window.addEventListener('beforeunload',warnOnLeave);
    dirty = true;
    clearCorrectedError(event);
  });

  // Custom select controls fire a bubbling change event.
  form.addEventListener('change', event => {
    if (!dirty) window.addEventListener('beforeunload',warnOnLeave);
    dirty = true;
    clearCorrectedError(event);
  });
  const stepGroups = () => memberGroups().filter(([title]) => personSteps[step]?.includes(title));
  const displayedStepGroups=()=>stepGroups().map(([title,fields])=>[title,fields.map(field=>field.n==='dob'?
    {...field,hint:'Age from date of birth: <strong data-age>&mdash;</strong>'}:field)]);

  function capture() {
    if (step === 0) {
      const type = X.formData(body).type || '';
      if (type!==draft.type) {
        draft.housingMode = undefined;
        draft.housing = {};
        draft.attachments=[];draft.housePhoto=undefined;photoIssue='';evidence.clear();sampleMemberId=draft.members[0].draftMemberId;
      }
      draft.type = type;
    }
    if (step === 1) draft.address = H.extract(body, 'a_');
    if(personSteps[step]){
      const fields=memberGroups().flatMap(([,list])=>list);
      draft.members=draft.members.map((member,index)=>{
        const next=W.withSeniorAge({...member,...H.extract(body,'m'+index+'_')});
        for(const field of fields)if(!W.fieldActive(field,next,fields,false))delete next[field.n];
        return next;
      });
    }
    if (step === 5) {
      draft.housingMode = body.querySelector('[name="housingMode"]')?.value || W.publicHousingMode(draft.type);
      draft.housing = H.extract(body, 'h_');
    }
    if(step===2||step===3||step===5){
      for(const member of draft.members){
        const sample=evidence.get(member.draftMemberId);
        if(sample?.type&&(!W.evidenceApplicable(sample.type,member,draft.housing)||
          sample.sample==='national-id'&&!W.nationalIdApplicable(member)))evidence.delete(member.draftMemberId);
      }
    }
    if (step === 6) draft.declared = form.querySelector('#declare').checked;
    else draft.declared = false;
  }

  function validateFields(values, fields, prefix) {
    const issues = [];
    const fieldErrors = [];
    for (const field of fields) {
      if (!W.fieldActive(field, values, fields, false)) continue;
      const errors = W.validate(values, [field], {allowLegacy:false});
      if (!errors.length) continue;
      const input = body.querySelector('[name="' + prefix + field.n + '"]');
      if (input) fieldErrors.push({input, message:errors.join(' ')});
      issues.push(...errors);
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
    if(step===1)return validateFields(draft.address,W.registrationAddressFields(draft.type),'a_');
    if (step === 5 && draft.housingMode === 'report') return validateFields(draft.housing,housingGroups().flatMap(([,fields])=>fields),'h_');
    if (step === 6 && !draft.declared) {
      return choiceError(body.querySelector('#declare'), 'Confirm the request details before submitting.');
    }
    if (personSteps[step]) {
      const fields = stepGroups().flatMap(([, fields]) => fields);
      const restrictedFields = W.registrationGroups(draft.type)
        .filter(([title]) => personSteps[step].includes(title))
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
    const dropdown = input.closest('.cs')?.querySelector('.cs-btn');
    return dropdown ? [input,dropdown] : [input];
  }

  function showStepValidation({input, message, fieldErrors = []}, focus = false) {
    const current = new Set(fieldErrors.map(error=>error.input));
    for (const control of markedInputs) {
      if (current.has(control)) continue;
      for (const element of validationTargets(control)) {
        element.removeAttribute('aria-invalid');
        element.removeAttribute('aria-describedby');
      }
      control.closest('.field,.check,.declaration')?.classList.remove('invalid');
    }
    markedInputs = current;
    for (const error of fieldErrors) {
      const control = error.input;
      const wrapper = control.closest('.field,.check,.declaration');
      const targets = validationTargets(control);
      for (const element of targets) element.setAttribute('aria-invalid', 'true');
      wrapper?.classList.add('invalid');
      const hint = wrapper?.querySelector('.err');
      if (hint) {
        hint.id = control.id + '_error';
        hint.textContent = error.message;
      }
      for (const element of targets) element.setAttribute('aria-describedby', hint?.id || 'intake-issue');
    }
    if (input && focus) {
      const member=input.closest('details[data-member]');if(member)member.open=true;
      if (input.type === 'hidden') input.closest('details')?.querySelector('summary')?.focus();
      else (validationTargets(input).at(-1)).focus();
    }
    stepHasErrors = Boolean(message);
    if (form.querySelector('[data-issue]').textContent !== message) H.issue(form, message);
  }

  function memberCard(member, index) {
    const prefix = 'm' + index + '_';
    const title = index === 0 ? 'Your information' : 'Household member ' + (index + 1) + (member.first ? ' · ' + member.first : '');
    const preview=step===2&&index===0&&draft.type==='New registration'?W.identityPreviewFields():[];
    const demo=preview.length?'<section class="form-section identity-preview"><h3>Optional identity preview</h3><p class="muted">For a fictional adult filling in their own form. These selections stay on this screen and are excluded from the submission.</p><div data-identity-preview inert><div class="grid-form">'+H.fields(preview,{},'preview_')+'</div></div></section>':'';
    const authority = step === 2 && index > 0 ? X.fields([{
      n: prefix + 'restrictedAuthority', t: 'check', v: member.restrictedAuthority,
      l: 'This member provided their own restricted answers, or I am authorized to provide them.'
    }]) : '';
    const memberSection=step+':'+member.draftMemberId;
    const complete=!W.validate(member,stepGroups().flatMap(([,fields])=>fields),{allowLegacy:false}).length;
    return `<details class="workflow-member" data-member="${index}" data-member-id="${H.value(member.draftMemberId)}"${savedSections.has(memberSection)?'':' open'}><summary class="member-summary"><strong>${H.value(title)}</strong> <span data-member-completion>${complete?'Complete for this step':'Required answers pending'}</span></summary><div class="workflow-stack">
      <div class="workflow-actions"><h3>${H.value(title)}</h3>
        ${step === 2 && index > 0 ? '<button type="button" class="btn sm" data-remove="' + index + '">Remove member</button>' : ''}
      </div>
      ${H.form(displayedStepGroups(), member, prefix, title=>title==='National ID Information'&&W.nationalIdDemoAvailable()?nationalIdMarkup(prefix):'')}
      ${demo}${authority}
      ${draft.type==='Household registration'?'<div class="workflow-actions"><button type="button" class="btn sm" data-save-member>Save member information</button></div>':''}
    </div></details>`;
  }

  function drawPeople() {
    body.innerHTML = '<h2 tabindex="-1">' + steps[step] + '</h2><p class="muted">Leave sensitive answers blank if you prefer to skip them. For other household members, enter restricted answers only with their participation or your authority.</p>' +
      draft.members.map(memberCard).join('') +
      (step === 2 && draft.type === 'Household registration' ? '<button type="button" class="btn" id="addMember">+ Add household member</button>' : '');
    for (const card of body.querySelectorAll('[data-member]')) {
      const index=Number(card.dataset.member),prefix='m'+index+'_';
      const fields=stepGroups().flatMap(([,fields])=>fields);
      H.conditional(card,fields,prefix,()=>step===3?{dob:draft.members[index].dob}:{});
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
        const years=W.validDate(dob.value)&&dob.value<=W.isoToday()?W.age(dob.value):null;
        card.querySelector('[data-age]').textContent=years??'\u2014';
        if(!preview)return;
        preview.inert=years===null||years<18;
        if(preview.inert){
          for(const input of preview.querySelectorAll('input,select')){
            input.value='';
            input.dispatchEvent(new Event('bims:sync'));
          }
          preview.dispatchEvent(new Event('change'));
        }
      };
      dob.addEventListener('input', showAge);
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
        evidence.delete(id);if(sampleMemberId===id)sampleMemberId=draft.members[0].draftMemberId;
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
      '<p class="muted">Use only the fictional number and picture provided here. The sample can replace other evidence for this member. The number is for display only.</p>'+
      '<div class="grid-form"><div class="field"><label for="'+prefix+'demo_pcn">PhilSys Card Number (PCN) <span class="opt">optional</span></label>'+
      '<input class="input" id="'+prefix+'demo_pcn" data-demo-pcn type="text" inputmode="numeric" maxlength="19" autocomplete="off" aria-describedby="'+prefix+'pcn_help '+prefix+'pcn_issue">'+
      '<span class="hint" id="'+prefix+'pcn_help">Use 0000 0000 0000 0000 or 0000 0000 0000 0001. Spaces are optional.</span>'+
      '<span class="err" id="'+prefix+'pcn_issue" role="status">Use one of the 16-digit fictional examples above.</span></div>'+
      '<div class="field"><label for="'+prefix+'demo_id_photo">National ID photo (fictional sample) <span class="opt">optional</span></label>'+
      '<input class="input" id="'+prefix+'demo_id_photo" type="file" accept=".svg,image/svg+xml" aria-describedby="'+prefix+'id_status"></div></div>'+
      '<div class="workflow-actions"><button class="btn sm" type="button" data-get-id>Get fictional National ID sample</button>'+
      '<button class="btn sm" type="button" data-remove-id hidden>Remove National ID sample</button></div>'+
      '<p class="muted" id="'+prefix+'id_status" role="status"></p>'+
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
      pcn.closest('.field').classList.toggle('invalid',invalid);
      if(invalid)pcn.setAttribute('aria-invalid','true');
      else pcn.removeAttribute('aria-invalid');
      return !invalid;
    };
    const sync=()=>{
      panel.hidden=!active();
      if(!panel.hidden){show();return;}
      revision++;pendingIdSamples.delete(memberId);
      if(selected())evidence.delete(memberId);
      pcn.value='';file.value='';validateNumber();show();
    };
    availability.addEventListener('change',sync);
    pcn.addEventListener('input',validateNumber);
    panel.querySelector('[data-get-id]').onclick=()=>H.downloadSample(W.sampleNationalId);
    remove.onclick=()=>{
      revision++;pendingIdSamples.delete(memberId);
      if(selected())evidence.delete(memberId);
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
    return H.section('House photo (optional)','<div class="workflow-stack" id="housePhoto"><p class="muted">Use only the fictional dwelling sample. Staff can review one photo with the household or dwelling.</p>'+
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
    if (!root) return;
    const file=root.querySelector('#sampleFile'),type=root.querySelector('[name="sampleType"]');
    const member=root.querySelector('#sampleMember'),preview=root.querySelector('#samplePreview');
    const issue=root.querySelector('#sampleIssue'),remove=root.querySelector('#removeSample');
    const selectedId=()=>draft.members.find(row=>row.draftMemberId===sampleMemberId)?.draftMemberId||draft.members[0].draftMemberId;
    const entry=()=>evidence.get(selectedId())||{type:'',ready:false};
    const show=()=>{
      const activeMember=draft.members.find(row=>row.draftMemberId===selectedId());
      for(const option of type.options){
        option.disabled=!W.evidenceApplicable(option.value,activeMember,draft.housing);
        option.hidden=option.disabled;
      }
      type.dispatchEvent(new Event('bims:sync'));
      const current=entry();
      preview.hidden=!current.ready;
      preview.innerHTML='<strong>Fictional sample preview</strong>'+(current.sample==='national-id'?
        H.sampleImage(W.sampleNationalId,'Fictional National ID sample'):'<p>'+H.value(W.sampleDocument.content)+'</p>');
      remove.hidden=!current.ready;
      const status=root.querySelector('[data-sample-count]');
      status.textContent=[...evidence.values()].filter(record=>record.ready&&record.type).length+' sample(s) associated with members.';
      draft.attachments=attachmentSelections();
    };
    type.addEventListener('change',()=>{
      sampleRevision++;sampleReadPending=false;
      const previous=entry();
      const sameSample=previous.sample!=='national-id'||type.value===W.nationalIdEvidenceType;
      evidence.set(selectedId(),sameSample?{...previous,type:type.value}:{type:type.value,ready:false});show();
      if(previous.ready&&type.value)issue.textContent='';
    });
    member?.addEventListener('change',()=>{
      sampleRevision++;sampleReadPending=false;
      sampleMemberId=draft.members[Number(member.value)]?.draftMemberId||draft.members[0].draftMemberId;
      file.value='';issue.textContent='';file.removeAttribute('aria-invalid');
      type.value=entry().type;
      type.dispatchEvent(new Event('bims:sync'));
      show();
    });
    root.querySelector('#downloadSample').onclick=()=>H.downloadSample(W.sampleDocument);
    remove.onclick=()=>{
      file.value='';sampleReadPending=false;sampleRevision++;
      evidence.set(selectedId(),{type:entry().type,ready:false});
      file.removeAttribute('aria-invalid');issue.textContent='';show();file.focus();
    };
    file.onchange=async()=>{
      const selected=file.files[0],memberId=selectedId(),revision=++sampleRevision;
      sampleReadPending=Boolean(selected);show();
      file.removeAttribute('aria-invalid');issue.textContent='';
      if(!selected)return;
      let valid=false;
      const activeMember=draft.members.find(row=>row.draftMemberId===memberId);
      const national=selected.name===W.sampleNationalId.name&&W.nationalIdDemoAvailable();
      const applicable=type.value===W.nationalIdEvidenceType&&W.nationalIdApplicable(activeMember);
      try{valid=(!national||applicable)&&await sampleMatches(selected,national?W.sampleNationalId:W.sampleDocument);}catch{valid=false;}
      if(revision!==sampleRevision||!root.isConnected)return;
      sampleReadPending=false;
      if(!valid){
        file.value='';file.setAttribute('aria-invalid','true');
        issue.textContent='Select only the fictional sample provided here. Personal documents are not accepted in this prototype.';
      }else{
        evidence.set(memberId,{type:entry().type,ready:true,...(national?{sample:'national-id'}:{})});
        if(!type.value)issue.textContent='Choose a document type for this sample.';
      }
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
    next.textContent = step === steps.length - 1 ? 'Submit for review' : 'Continue';

    if (step === 0) {
      body.innerHTML = '<h2 tabindex="-1">Choose a request type</h2>' +
        H.fields([{n:'type', l:'Request type', t:'select', o:W.requestTypes, req:1}], draft) +
        '<p>Choose individual registration, add members for a household registration, or submit a correction to your existing record.</p>' +
        '<div class="notice">Use fictional answers. This submission stays in this browser tab for review testing.</div>';
    } else if (step === 1) {
      body.innerHTML='<h2 tabindex="-1">Address</h2>'+H.form(publicGroups(addressGroups()),draft.address,'a_')+
        (draft.type!=='Update request'?housePhotoMarkup():'');
      H.conditional(body,W.registrationAddressFields(draft.type),'a_');
      if(draft.type!=='Update request')bindHousePhoto();
    } else if (personSteps[step]) {
      drawPeople();
    } else if (step === 5) {
      const mode = W.publicHousingMode(draft.type,draft.housingMode,draft.housing);
      const choices = draft.type==='Update request' ? ['unchanged','report'] : ['report','existing'];
      const modeField = draft.type==='Household registration' ? '' : H.fields([{
        n:'housingMode',l:'Household housing information',t:'select',o:choices,labels:W.housingModeLabels,req:1
      }],{housingMode:mode});
      body.innerHTML = '<h2 tabindex="-1">Housing, facilities &amp; programs</h2><p class="muted">Report housing once for the household. Facilities and program answers are optional. Physical condition is a reported answer.</p>' +
        modeField + '<div class="workflow-stack" id="housing-fields">' + H.form(housingGroups(),draft.housing,'h_') + '</div>';
      const panel = body.querySelector('#housing-fields');
      H.conditional(panel, housingGroups().flatMap(([,fields])=>fields), 'h_');
      const selector = body.querySelector('[name="housingMode"]');
      function syncHousingMode() {
        panel.hidden = (selector?.value || mode)!=='report';
        if (!panel.hidden) return;
        for (const input of panel.querySelectorAll('input[name],select[name]')) {
          input.value = '';
          input.dispatchEvent(new Event('bims:sync'));
        }
        panel.dispatchEvent(new Event('change'));
      }
      selector?.addEventListener('change',syncHousingMode);
      syncHousingMode();
    } else {
      body.innerHTML = '<h2 tabindex="-1">Review your answers</h2>' +
        H.section('Supporting documents (optional)','<div id="supportingSample" class="workflow-stack"><p class="muted">Use the fictional sample only. Choose applicable evidence from the examples below. You can use one sample per member. You can submit without a document, present one at the barangay office if requested, or ask staff about verification through existing records, personal appearance or household enumeration.</p>'+
          '<details><summary>Examples of supporting evidence</summary>'+Object.entries(W.supportingExamples).map(([purpose,examples])=>H.section(purpose,'<p>'+H.value(examples.join(', '))+'</p>')).join('')+'</details>'+
          '<p data-sample-count class="muted"></p><div class="workflow-actions"><button class="btn sm" type="button" id="downloadSample">Get fictional sample</button></div>'+
          '<div class="grid-form">'+H.fields([{n:'sampleType',l:'Document type (optional)',t:'select',o:W.supportingDocumentTypes}],{sampleType:evidence.get(sampleMemberId)?.type||''})+
          (draft.members.length>1?'<div class="field"><label for="sampleMember">Document belongs to</label><select class="input" id="sampleMember">'+
          draft.members.map((_,index)=>'<option value="'+index+'"'+(draft.members[index].draftMemberId===sampleMemberId?' selected':'')+'>'+(index?'Household member '+(index+1):'Your information')+(draft.members[index].first?' &middot; '+H.value([draft.members[index].first,draft.members[index].last].filter(Boolean).join(' ')):'')+'</option>').join('')+'</select></div>':'')+
          '<div class="field"><label for="sampleFile">Fictional sample file (optional)</label><input class="input" type="file" id="sampleFile" accept=".txt,text/plain,.svg,image/svg+xml" aria-describedby="sampleIssue"></div></div>'+
          '<p id="sampleIssue" role="status" class="workflow-issue"></p><div class="workflow-member" id="samplePreview" hidden><strong>Fictional sample preview</strong><p>'+H.value(W.sampleDocument.content)+'</p></div>'+
          '<div class="workflow-actions"><button class="btn sm" type="button" id="removeSample" hidden>Remove sample</button></div></div>')+
        answered(publicGroups(addressGroups()),draft.address) +
        draft.members.map((member,index)=>'<details class="registration-member-review" open><summary>'+
          H.value(index===0?'Your information':'Household member '+(index+1))+
          (member.first?' &middot; '+H.value([member.first,member.last].filter(Boolean).join(' ')):'')+
          '</summary>'+answered(memberGroups(),member)+'</details>').join('') + (draft.housingMode==='report' ? answered(housingGroups(),draft.housing) : H.kv([['Housing response',W.housingModeLabels[draft.housingMode]]])) +
        '<label class="check"><input type="checkbox" id="declare" required' + (draft.declared ? ' checked' : '') +
        '><span>I confirm the answers are accurate to the best of my knowledge, I am authorized to share answers about other members, and I understand that staff will verify this submission.</span></label>';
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

  form.onsubmit = event => {
    event.preventDefault();
    if (submitted) return;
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
      if([...evidence.values()].some(value=>value.ready&&!value.type)){
        body.querySelector('#sampleIssue').textContent='Choose a document type or remove the sample.';
        (body.querySelector('#supportingSample .cs-btn')||body.querySelector('[name=sampleType]')).focus();
        return;
      }
      draft.attachments=attachmentSelections();
      next.disabled = true;
      const result = W.submitRegistration(draft);
      submitted = true;
      window.removeEventListener('beforeunload',warnOnLeave);
      form.onsubmit = event => event.preventDefault();
      form.innerHTML = `<div class="panel-b workflow-stack">
        <h2 tabindex="-1">Pending review</h2>
        <p>Your request was submitted successfully. Keep this registration reference for future inquiries at the barangay office.</p>
        <div class="registration-reference"><div class="field"><label for="registrationReference">Registration reference number</label>
          <input class="input" type="text" id="registrationReference" readonly value="${H.value(result.id)}"></div>
          <button type="button" class="btn" data-copy-reference>Copy reference</button>
          <p data-reference-status role="status" class="muted"></p></div>
        <p class="muted">Staff issue a permanent Resident ID after identity verification.</p>
        <p>${result.count === 1 ? 'One resident is awaiting verification.' : result.count + ' members are awaiting individual verification.'}</p>
        ${result.copy?'<div class="workflow-actions"><button type="button" class="btn" data-view-copy>View registration copy</button><button type="button" class="btn" data-download-copy>Download PDF</button><button type="button" class="btn" data-print-copy>Print registration form</button></div><p data-copy-issue role="alert" class="workflow-issue"></p>':''}
        <div class="workflow-actions"><a class="btn" href="index.html">Home</a>
        <a class="btn primary" href="register.html">Start another request</a></div>
      </div>`;
      if(result.copy)bindCopy(result.copy);
      const reference=form.querySelector('#registrationReference');
      const copyReference=form.querySelector('[data-copy-reference]');
      copyReference.onclick=async()=>{
        const status=form.querySelector('[data-reference-status]');
        try{
          await navigator.clipboard.writeText(reference.value);
          status.textContent='Registration reference copied.';
        }catch{
          reference.focus();reference.select();
          status.textContent='The reference is selected. Use Ctrl+C or your device copy command.';
        }
      };
      form.querySelector('h2').focus();
    } catch (error) {
      if (!submitted) next.disabled = false;
      H.issue(form, error.message);
      body.querySelector('h2')?.focus();
    }
  };


  function receiptSections(copy) {
    const addressLabels={purok:'Purok',house:'Household number',householdNumberStatus:'Household number response',
      street:'Street or sitio',streetStatus:'Street or sitio response',landmarkStatus:'Landmark response',
      addressNote:'Landmark',residencyType:'Residency type'};
    const housingLabels={construction:'Type of house',constructionOther:'Other house type',condition:'Reported condition',
      tenure:'Housing tenure',tenureOther:'Other housing tenure'};
    const entries=(values,labels)=>Object.entries(values).map(([key,value])=>[labels[key]||key,value]);
    return [
      ['Household address',entries(copy.address,addressLabels)],
      ['Housing information',entries(copy.housing,housingLabels)],
      ...copy.members.map((member,index)=>['Member '+(index+1),[
        ['Name',[member.first,member.middle,member.last,member.suffix].filter(Boolean).join(' ')],
        ['Date of birth',member.dob],['Sex',member.sex],['Civil status',member.civil],['Relationship',member.relation]
      ].filter(([,value])=>value)])
    ];
  }
  const receiptWarning='Copy of submitted information for verification. This is not an official certificate or a verified resident or Census record.';
  const receiptPrivacy='Private identifiers, attachments, contact details, financial and health information are excluded.';
  const receiptTitle=copy=>copy.type==='Household registration'?'Household Registration Form':'Registration Submission Copy';
  function receiptMarkup(copy) {
    return '<article class="registration-copy"><header><p>Barangay Southern Davao, Panabo City</p><h2>'+H.value(receiptTitle(copy))+'</h2></header>'+
      H.kv([['Submission reference',copy.reference],['Date submitted',copy.date],['Request type',copy.type],['Status','Pending verification']])+
      '<p>'+H.value(receiptWarning)+'</p>'+receiptSections(copy).filter(([,fields])=>fields.length).map(([title,fields])=>H.section(title,H.kv(fields))).join('')+
      '<p>'+H.value(receiptPrivacy)+'</p></article>';
  }
  async function downloadCopy(copy) {
    const {jsPDF}=await X.loadJsPDF();
    const doc=new jsPDF({format:'a4'});
    let y=18;
    function write(text,{size=10,bold=false}={}){
      doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);
      const lines=doc.splitTextToSize(String(text),174);
      for(const line of lines){
        if(y>274){doc.addPage();y=18;}
        doc.text(line,18,y);y+=size>12?7:5;
      }
    }
    write('Barangay Southern Davao, Panabo City');
    write(receiptTitle(copy),{size:17,bold:true});
    write('Submission: '+copy.reference+' | '+copy.date);
    write('Request type: '+copy.type);
    write('Pending verification',{bold:true});write(receiptWarning);
    for(const [title,fields] of receiptSections(copy)){
      if(!fields.length)continue;
      if(y>260){doc.addPage();y=18;}
      y+=4;write(title,{size:12,bold:true});
      for(const [label,value] of fields)write(label+': '+value);
    }
    y+=4;write(receiptPrivacy);
    const count=doc.getNumberOfPages();
    for(let page=1;page<=count;page++){
      doc.setPage(page);doc.setFontSize(9);doc.text('Page '+page+' of '+count,192,286,{align:'right'});
    }
    await X.saveFile(doc.output('blob'),copy.reference+'-submission-copy.pdf');
  }
  function bindCopy(copy){
    const issue=form.querySelector('[data-copy-issue]');
    form.querySelector('[data-view-copy]').onclick=()=>X.modal({title:'Submitted registration copy',body:receiptMarkup(copy)});
    const download=form.querySelector('[data-download-copy]');
    download.onclick=async()=>{
      download.disabled=true;issue.textContent='';
      try{await downloadCopy(copy);}
      catch{issue.textContent='PDF download is unavailable. Try again or use Print registration form.';}
      finally{download.disabled=false;}
    };
    form.querySelector('[data-print-copy]').onclick=()=>{
      if(document.getElementById('registration-print'))return;
      const print=document.createElement('section');
      print.id='registration-print';print.innerHTML=receiptMarkup(copy);
      document.body.append(print);
      document.body.classList.add('printing-registration');
      const cleanup=()=>{print.remove();document.body.classList.remove('printing-registration');};
      window.addEventListener('afterprint',cleanup,{once:true});
      try{window.print();}
      catch{window.removeEventListener('afterprint',cleanup);cleanup();issue.textContent='Printing is unavailable. You can download the PDF instead.';}
    };
  }
  window.addEventListener('resize', revealActiveStep);
  draw();
})();

