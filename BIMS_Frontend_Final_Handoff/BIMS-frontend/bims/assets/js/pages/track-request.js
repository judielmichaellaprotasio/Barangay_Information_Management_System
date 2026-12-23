(function(){
  const {ui:X,residentWorkflow:W,workspaceUI:H,docFlow:F}=BIMS;
  const guide={
    Submitted:'We received your request. Barangay staff will review it.',
    'Pending Review':'Staff will review your submission and verify the information.',
    'Under Review':'Staff are checking the request and its requirements.',
    'Needs Correction':'Open private access for available instructions, or ask staff at the barangay hall.',
    'Awaiting Requirements':'Staff are waiting for applicable requirements. Check your private instructions or ask at the barangay hall.',
    Resubmitted:'Staff received the corrected information for review.',
    'Awaiting Secretary Approval':'The request needs a Secretary decision.',
    'Partially Approved':'Some information or members have been approved. Open private access to check for next steps.',
    Approved:'Staff approved this request.',
    Preparing:'Staff are preparing the document. Wait until it is ready for release.',
    'Ready for Release':'Your document is ready for pickup at the barangay hall. Staff will check remaining requirements before release.',
    Released:'Staff released the document.',
    Rejected:'Staff did not approve this request. Contact the barangay office if you have questions.',
    Cancelled:'This request was cancelled. Ask staff at the barangay hall if you need assistance.',
    Unavailable:'The status is currently unavailable. Ask staff at the barangay hall for assistance.'
  };
  document.body.innerHTML=`${X.pubTop()}
    <main class="band"><div class="wrap workflow-stack" style="max-width:760px">
      <a class="btn back-link" href="index.html#services">${X.icon('arrow-left')}Back to services</a>
      <h1>Track My Request</h1>
      <p>Enter the reference from your registration, household registration, information update, or document request.</p>
      <form class="panel" id="tf" novalidate><div class="panel-b workflow-stack"><div class="grid-form">${X.fields([
        {n:'ref',l:'Request reference',ph:'REG-7K4M92',req:1},
        {n:'code',l:'Private Access PIN (optional)',t:'password',hint:'Leave blank to check your request status. Enter your PIN to view private details. For older document requests, use your original tracking code.'}
      ])}</div>
      <div class="public-confirmation-actions"><button class="btn primary" id="go">${X.icon('search')}Track request</button></div></div></form>
      <details id="recovery" class="panel request-recovery"><summary class="btn">Forgot Reference or PIN ${X.icon('chevron-down')}</summary><div class="panel-b workflow-stack">
        <p>Visit the barangay hall for help. Bring valid identification and any information you remember, such as the request type or when it was submitted.</p>
        <p>A representative should bring identification and proof of authority. Staff verify the request before giving a reference or setting a new PIN.</p>
      </div></details>
      <div id="out" aria-live="polite"></div>
      <p class="small muted">Fictional-data frontend prototype. Tracking and private access use requests saved in this browser tab.</p>
    </div></main>${X.pubFoot()}`;
  const form=document.querySelector('#tf'),out=document.querySelector('#out'),help=document.querySelector('#recovery');
  const ref=form.elements.ref,code=form.elements.code;
  ref.maxLength=80;
  code.maxLength=6;
  code.autocomplete='off';
  const draft=X.protectPublicDraft();
  let currentPrivate='',edited=false,expiryTimer,closeDocumentReceipt;
  function prefill() {
    if(location.hash==='#recovery'){help.open=true;return;}
    try{ref.value=decodeURIComponent(location.hash.slice(1));}catch{ref.value='';}
  }
  function notice(title,message) {
    out.innerHTML='<section class="panel"><div class="panel-b workflow-stack"><h2>'+X.esc(title)+'</h2><p>'+X.esc(message)+'</p></div></section>';
  }
  function showSummary({reference,type,date,status,statusDate,hasPin,pickupDate,pickupGuidance},document,privateOpen=false) {
    const how=type==='Document request'&&status==='Approved'?'Staff approved the request and will prepare the document. Wait until it is ready for release.':guide[status];
    const pickup=document?.pickup;
    return '<section class="panel track-res"><div class="panel-b workflow-stack"><h2>'+X.esc(type)+'</h2>'+
      H.kv([['Request reference',reference],['Submitted',X.fmtDate(date)],...(statusDate?[['Status date',X.fmtDate(statusDate)]]:[])])+
      '<div>'+X.badge(status)+'</div><p>'+X.esc(how||guide.Unavailable)+'</p>'+
      (document?.documentType?H.kv([['Document type',document.documentType]]):'')+
      (type==='Document request'&&status==='Released'?'<p>Contact the barangay office for assistance checking a document.</p>':'')+
      (!pickup&&pickupGuidance?H.kv([['Pickup date',pickupDate&&X.fmtDate(pickupDate)],['Pickup guidance',pickupGuidance]]):'')+
      (pickup?H.section('Claiming your document',H.kv([['Where',pickup.location],['When',[pickup.date&&X.fmtDate(pickup.date),pickup.hours].filter(Boolean).join(' · ')],
        ['Bring','A valid ID and your reference number or request receipt'],['Fee',pickup.fee],...(pickup.notice?[['Pickup instructions',pickup.notice]]:[])])+
        '<p class="small">If someone claims for you, they must bring their identification and applicable proof of authority. Your private tracking PIN is for online access only and is unnecessary at pickup.</p>'):'')+
      (document?.timeline.length?'<ol class="trk">'+document.timeline.map(entry=>'<li class="done"><span class="dot">'+X.icon('check')+
        '</span><span><b>'+X.esc(entry.status)+'</b><small>'+X.esc(X.fmtDate(entry.date))+'</small></span></li>').join('')+'</ol>':'')+
      (!hasPin&&type!=='Document request'?'<p class="small muted">Ask authorized staff at the barangay hall to set up a Private Access PIN.</p>':'')+
      (privateOpen?'<button type="button" class="btn" data-leave-private>Leave private access</button>':'')+'</div></section>';
  }
  function renderDocumentCorrection(details){
    if(!details)return '';
    const correction=details.correction;
    return (details.instructions?H.section('Instructions for your request','<p>'+X.esc(details.instructions)+'</p>'):'')+
      (details.satisfied?.length?H.section('Requirements verified by staff',
        '<ul>'+details.satisfied.map(label=>'<li>'+X.esc(label)+'</li>').join('')+'</ul>'):'')+
      (details.outstanding?.length?H.section('Requirements still to complete',
        '<ul>'+details.outstanding.map(({label,status,original})=>'<li>'+X.esc([label,status,original].filter(Boolean).join(' · '))+'</li>').join('')+'</ul>'):'')+
      (correction?(correction.officeAssisted?
        '<p class="notice gold">Bring your request reference and the applicable requirements to the barangay hall for office-assisted correction.</p>':
        '<form class="panel" data-document-correction><div class="panel-b workflow-stack"><h2>Correct document request</h2>'+
        '<div class="grid-form">'+H.fields(correction.fields)+'</div><button type="submit" class="btn primary">Send corrections for review</button>'+
        '<p class="workflow-issue" role="alert" data-issue></p></div></form>'):'');
  }
  function showPrivate(reference) {
    const details=W.privateRequestDetails(reference);
    if(!details)return false;
    closeDocumentReceipt?.();
    closeDocumentReceipt=undefined;
    const receipt=details.document&&W.ordinaryDocumentReceipt({reference});
    currentPrivate=reference;
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(expirePrivate,Math.max(0,details.expiresAt-Date.now()));
    out.innerHTML='<div class="workflow-stack">'+showSummary(details.summary,details.document,true)+
      (receipt?F.ordinaryReceiptActions():'')+renderDocumentCorrection(details.document)+
      (details.members?.length?'<section class="panel"><div class="panel-b workflow-stack"><h2>Private submission details</h2>'+
        details.members.map(member=>H.section(member.name,H.kv([['Submitted date of birth',X.fmtDate(member.dob)],['Review status',member.status],
          ...(member.residentId?[['Permanent Resident ID',member.residentId]]:[])]))).join('')+
        '</div></section>':'')+
      (details.officeCorrection?'<p class="notice gold">Some requested corrections must be handled at the barangay hall. Bring any applicable proof and give staff your request reference.</p>':'')+
      (details.rejections||[]).map(({name,explanation})=>H.section('Decision explanation for '+name,'<p>'+X.esc(explanation)+'</p>')).join('')+
      details.corrections.map(({id,name,instructions,fields},index)=>fields.length?`<form class="panel" data-correction="${X.esc(id)}" data-entry="${index}">
        <div class="panel-b workflow-stack"><h2>Correction for ${X.esc(name)}</h2><p>${X.esc(instructions)}</p>
          <p>Enter only the requested changes. Leave other fields blank to keep their submitted values.</p>
          <div class="grid-form">${H.fields(fields,{},'edit_'+index+'_')}
          ${H.fields(fields.filter(field=>field.canClear).map(field=>({n:field.n,l:'Clear '+field.l,t:'check'})),{},'clear_'+index+'_')}</div>
          <div><button type="submit" class="btn primary">Send corrections for review</button></div>
          <p class="workflow-issue" role="alert" data-issue></p>
        </div></form>`:H.section('Correction for '+name,'<p>'+X.esc(instructions)+'</p>')).join('')+'</div>';
    if(receipt)closeDocumentReceipt=F.bindOrdinaryReceipt(out,()=>W.ordinaryDocumentReceipt({reference}));
    out.querySelector('[data-leave-private]').onclick=async()=>{
      if(!await discardCorrections())return;
      endPrivate();
    };
    const documentForm=out.querySelector('[data-document-correction]');
    if(documentForm){
      documentForm.oninput=()=>{edited=true;draft.mark();};
      documentForm.onsubmit=event=>{
        event.preventDefault();
        try{
          const values=Object.fromEntries(Object.entries(H.extract(documentForm)).filter(([,value])=>value!==''));
          W.revisePrivateDocument(reference,values,details.document.correction.revision);
          edited=false;draft.clear();showPrivate(reference);
          const message=document.createElement('p');
          message.className='notice green';message.setAttribute('role','status');
          message.textContent='Corrections sent for review. Your request reference stays the same.';
          out.prepend(message);
        }catch(error){H.issue(documentForm,error);}
      };
    }
    for(const correction of out.querySelectorAll('[data-correction]')){
      const index=Number(correction.dataset.entry),fields=details.corrections[index].fields;
      const editPrefix='edit_'+index+'_',clearPrefix='clear_'+index+'_';
      H.conditional(correction,fields,editPrefix);
      correction.oninput=()=>{edited=true;draft.mark();};
      correction.onsubmit=event=>{
        event.preventDefault();
        try{
          const values=Object.fromEntries(Object.entries(H.extract(correction,editPrefix)).filter(([,value])=>value!==''));
          const clears=Object.keys(H.extract(correction,clearPrefix)).filter(key=>correction.elements[clearPrefix+key].checked);
          W.revisePrivateRequest(reference,correction.dataset.correction,{values,clears});
          edited=false;draft.clear();
          showPrivate(reference);
          const message=document.createElement('p');
          message.className='notice green';message.setAttribute('role','status');
          message.textContent='Corrections sent for review. Your request reference stays the same.';
          out.prepend(message);
        }catch(error){H.issue(correction,error);}
      };
    }
    X.paint();
    return true;
  }
  async function discardCorrections() {
    if(edited&&!await X.confirmBox({title:'Discard unsaved corrections?',text:'The corrections you entered have not been sent.',ok:'Discard corrections'}))return false;
    edited=false;draft.clear();
    return true;
  }
  function endPrivate() {
    const reference=currentPrivate;
    currentPrivate='';
    clearTimeout(expiryTimer);
    closeDocumentReceipt?.();
    closeDocumentReceipt=undefined;
    W.leavePrivateRequest();
    const result=W.trackPublicRequest(reference);
    out.innerHTML=result.summary?showSummary(result.summary):'';
    X.paint();
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!await discardCorrections())return;
    closeDocumentReceipt?.();
    closeDocumentReceipt=undefined;
    const reference=W.normalizeReference(ref.value),credential=code.value.trim();
    ref.value=reference;code.value='';
    currentPrivate='';
    clearTimeout(expiryTimer);
    if(credential){
      const result=W.openPrivateRequest(reference,credential);
      if(result.result==='private'&&showPrivate(result.reference)){
        ref.value=result.reference;
        history.replaceState(history.state,'',H.trackingHref(result.reference));
        return;
      }
      if(result.result==='legacy'){
        out.innerHTML=showSummary(result.summary,result.document);
        return X.paint();
      }
      return result.result==='limited'?notice('Too many attempts','Wait one minute before trying private access again.'):
        notice("We couldn't find a matching request",'Check the reference and PIN or ask staff at the barangay hall.');
    }
    W.leavePrivateRequest();
    const result=W.trackPublicRequest(reference);
    if(result.summary){
      history.replaceState(history.state,'',H.trackingHref(reference));
      out.innerHTML=showSummary(result.summary);
      X.paint();
    }else if(result.result==='invalid')notice('Check the reference','Enter the reference exactly as it appears on your receipt.');
    else notice("We couldn't find a matching request",'Check the reference. For an older document request, enter its original private tracking code as well.');
  };
  prefill();
  if(ref.value&&!showPrivate(W.normalizeReference(ref.value))&&W.hasPrivateRequestSession(ref.value)){
    W.leavePrivateRequest();
    notice('Private access ended','Enter the reference and PIN again to open this request.');
  }
  function expirePrivate() {
    if(!currentPrivate||W.privateRequestDetails(currentPrivate))return;
    edited=false;draft.clear();
    endPrivate();
    notice('Private access ended','Enter the reference and PIN again to open this request.');
  }
  addEventListener('pageshow',expirePrivate);
  addEventListener('focus',expirePrivate);
  X.paint();
})();
