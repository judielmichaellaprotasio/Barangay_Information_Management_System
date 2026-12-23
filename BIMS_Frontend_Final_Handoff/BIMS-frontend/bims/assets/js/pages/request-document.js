(function(){
  const {ui:X,residentWorkflow:W,workspaceUI:H,docFlow:F}=BIMS;
  const receipt=W.documentReceipt(history.state?.documentIntentId);
  const intentId=receipt?history.state.documentIntentId:W.id('INT');
  history.replaceState({...history.state,documentIntentId:intentId},'');
  document.body.innerHTML=X.pubTop()+'<main class="band"><div class="wrap workflow-stack" style="max-width:860px"><a class="btn back-link" href="index.html#services">'+X.icon('arrow-left')+'Back to services</a><h1>Request a barangay document</h1><p>Submit the request for staff review. Staff verify the applicable requirements before documents can be picked up at the barangay hall.</p>'+
    '<form class="panel" id="docForm" novalidate></form></div></main>'+X.pubFoot();
  const form=document.querySelector('#docForm');
  const protection=X.protectPublicDraft();
  form.addEventListener('input',protection.mark);
  form.addEventListener('change',protection.mark);
  const drafts=new Map();
  const catalog=F.catalog(W.read(),W.philippineToday()).filter(type=>type.active&&type.channels.includes('Online'));
  let selected=catalog.find(type=>type.id===new URLSearchParams(location.search).get('type'));
  let currentStage='';
  const feedback='<p class="workflow-issue" data-issue role="alert"></p>';
  const reviewActions='<div class="panel-b public-confirmation-actions" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))">';
  function showSelection(){
    currentStage='selection';
    const empty='<p class="notice">Choose a document to see who can apply, what to prepare, and any fee.</p>';
    form.innerHTML='<div class="panel-b workflow-stack">'+(catalog.length?
      '<label class="field"><span class="label">Document type</span><select class="input" name="type">'+
      '<option value="">Choose a document</option>'+
      catalog.map(type=>'<option value="'+X.esc(type.id)+'"'+(type.id===selected?.id?' selected':'')+'>'+X.esc(type.name)+'</option>').join('')+
      '</select></label><div id="docInfo">'+(selected?F.previewMarkup(selected):empty)+'</div>':
      '<p class="notice">Online requests are currently unavailable. Contact the barangay office.</p>')+'</div>'+
      (catalog.length?'<div class="panel-b public-confirmation-actions"><button type="submit" class="btn primary"'+
        (selected?'':' disabled')+'>Proceed to Request Form</button></div>':'');
    form.querySelector('[name=type]')?.addEventListener('change',event=>{
      selected=catalog.find(type=>type.id===event.target.value);
      form.querySelector('#docInfo').innerHTML=selected?F.previewMarkup(selected):empty;
      form.querySelector('[type=submit]').disabled=!selected;
    });
    X.paint();
  }
  function showIntake(){
    currentStage='intake';
    form.innerHTML='<div class="panel-b workflow-stack"><h2 tabindex="-1">'+X.esc(selected.name)+'</h2><div data-intake>'+
      F.intakeMarkup(selected,drafts.get(selected.id))+'</div>'+feedback+'</div><div class="panel-b public-confirmation-actions">'+
      '<button type="button" class="btn" data-back>'+X.icon('arrow-left')+'Back to requirements</button><button type="submit" class="btn primary">Review request</button></div>';
    const capture=F.bindIntake(form.querySelector('[data-intake]'),selected,drafts.get(selected.id));
    const keep=()=>{const draft=capture();drafts.set(selected.id,draft);return draft;};
    form.querySelector('[data-back]').onclick=()=>{try{keep();startSelection();form.querySelector('[name=type]').focus();}catch(error){H.issue(form,error);}};
    form.onsubmit=event=>{event.preventDefault();try{const draft=keep();W.validateDocumentDraft(draft);showReview(draft);}catch(error){H.issue(form,error);}};
    form.querySelector('h2').focus();
    X.paint();
  }
  function showReview(draft){
    currentStage='review';
    const applicantFields=W.documentFieldsFor(selected).filter(field=>field.n!=='purpose').map(field=>
      [F.intakeFields[field.n],field.n==='dob'?H.recordDate(draft[field.n]):draft[field.n]]);
    const subjectFields=draft.representative?[['Document subject',BIMS.util.fullName(draft.subject)],
      ['Date of birth',H.recordDate(draft.subject.dob)],['Declared relationship',draft.relationship==='Other'?draft.relationshipOther:draft.relationship]]:[];
    const rows=F.requirementsFor(selected,draft).map(rule=>[rule.label,
      rule.kind==='Information'?(draft[rule.field]?'Information declared. Awaiting verification.':'Not provided'):
        F.evidenceStatus(draft.evidence.find(entry=>entry.requirement===rule.id))]);
    const preview={title:'Document Request Review',metadata:[['Requested document',selected.name],['Purpose category',draft.purposeCategory],
      ['Purpose',draft.purpose],['Declared registration status',draft.registrationStatus],['Provisional fee',F.feeLabel(selected.fee)]],
      note:'These details are your declarations for staff review. This request review does not serve as a certificate.',
      sections:[{title:'Applicant information',fields:applicantFields},
        ...(subjectFields.length?[{title:'Person the document is for',fields:subjectFields}]:[]),
        ...(rows.length?[{title:'Applicable supporting requirements',fields:rows}]:[])]};
    form.innerHTML='<div class="panel-b workflow-stack"><h2 tabindex="-1">Review your request</h2>'+
      H.printableMarkup(preview)+
      '<label class="check"><input type="checkbox" name="declared"><span>I confirm the details are accurate and understand that staff must verify this request. The information and files are fictional.</span></label>'+
      feedback+'</div>'+reviewActions+'<button type="button" class="btn" data-back>'+X.icon('arrow-left')+'Edit request</button>'+
      '<button type="submit" class="btn primary">Submit request</button></div>';
    form.querySelector('[data-back]').onclick=showIntake;
    form.onsubmit=event=>{
      event.preventDefault();
      try{confirm(W.submitDocumentRequest({...draft,declared:form.elements.declared.checked},intentId));}
      catch(error){H.issue(form,error);}
    };
    form.querySelector('h2').focus();
    X.paint();
  }
  function confirm(result){
    const {id,type,date}=result;
    const status=W.trackPublicRequest(id).summary?.status||'Submitted';
    protection.clear();
    form.onsubmit=event=>event.preventDefault();
    form.innerHTML='<div class="panel-b workflow-stack"><div style="display:flex;gap:12px;align-items:center">'+X.icon('circle-check-big')+'<h2 tabindex="-1">Request received for review</h2></div>'+
      '<p><strong>'+X.esc(status)+'.</strong> '+(status==='Submitted'?'Staff will review your request before any document is issued.':
        'Open Track My Request for the latest instructions.')+'</p>'+
      H.confirmationReference(id)+H.kv([['Requested document',type],['Submitted (Philippine time)',H.recordDate(date)]])+
      F.ordinaryReceiptActions()+H.credentialMarkup(result)+
      H.confirmationNavigation('request-document.html','data-new-document')+'</div>';
    X.paint();
    H.bindConfirmationReference(form);
    H.bindCredentials(form,result,()=>W.documentReceipt(intentId)?.pin===result.pin);
    F.bindOrdinaryReceipt(form,()=>W.ordinaryDocumentReceipt({intentId}));
    form.querySelector('[data-new-document]').onclick=event=>{
      if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const state={...history.state};
      delete state.documentIntentId;
      history.replaceState(state,'');
    };
    form.querySelector('h2').focus();
  }
  function startSelection(){
    showSelection();
    form.onsubmit=event=>{event.preventDefault();if(currentStage==='selection'&&selected)showIntake();};
  }
  if(receipt)confirm(receipt);else startSelection();
  X.paint();
})();
