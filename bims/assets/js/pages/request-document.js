(function(){
  /* Public document request — team baseline form, plus a private tracking code
     (Judiel J-06A) so the requester can follow the request on track-request.html. */
  const {ui:X,data:D,residentWorkflow:W,workspaceUI:H,util:U,docFlow:F}=BIMS;
  const defs=[...W.publicFields.filter(f=>['first','middle','last','suffix','dob','contact','purok'].includes(f.n)),{n:'type',l:'Document type',t:'select',o:D.DOC_TYPES.map(t=>t.name),req:1},{n:'purpose',l:'Purpose',t:'textarea',req:1,span:'all'}];
  const feeText=t=>t.fee?'PHP '+t.fee+' (sample amount; confirm with the barangay)':'No fee';
  document.body.innerHTML=X.pubTop('<a class="link" href="index.html">Home</a><a class="link" href="track-request.html">Track a request</a>')+'<main class="band"><div class="wrap workflow-stack" style="max-width:860px"><a class="btn ghost sm back-link" href="index.html">'+X.icon('arrow-left')+'Back</a><h1>Request a barangay document</h1><p>Submit identity and contact information for staff review. A request is not an issued document. Documents are released only in person at the barangay hall, after staff check a valid ID.</p>'+
    '<form class="panel" id="docForm" novalidate><div class="panel-b workflow-stack"><div class="grid-form">'+H.fields(defs)+'</div><div id="docInfo"></div><label class="check"><input type="checkbox" name="declared"><span>I confirm the details are accurate and understand staff must verify my request. Use fictional information in this local workspace.</span></label><p class="workflow-issue" data-issue></p></div><div class="modal-f"><button class="btn primary">'+X.icon('send')+'Submit request</button></div></form></div></main>'+X.pubFoot();
  const form=document.querySelector('#docForm');
  const typeSel=form.querySelector('[name=type]'),info=form.querySelector('#docInfo');
  const showInfo=()=>{const t=D.DOC_TYPES.find(x=>x.name===typeSel.value);info.innerHTML=t?'<div class="notice">'+X.icon('info')+'<span><b>'+X.esc(t.name)+'</b> · Fee: '+X.esc(feeText(t))+' · Usually ready in '+t.days+' working day'+(t.days>1?'s':'')+'<br>Bring when claiming: '+t.reqs.map(X.esc).join(', ')+'</span></div>':'';X.paint();};
  typeSel.addEventListener('change',showInfo);showInfo();
  form.onsubmit=e=>{e.preventDefault();try{const v=H.extract(form);W.check(v,defs);W.checkIssues(v,values=>values.declared?[]:[{field:'declared',message:'Confirm the declaration.'}]);const id=W.id('REQ');
    const fee=F.feeOf(v.type),code=F.newCode();
    const doc=F.withHistory({id,barangay:D.BARANGAY.name,name:U.fullName(v),applicant:W.clean(v,defs),purok:v.purok,type:v.type,fee,purpose:v.purpose,channel:'Online',date:W.isoToday(),status:'Submitted',resident:'',staff:'',ref:'',issued:'',qr:'',code,history:[],payment:fee?{status:'Unpaid',amount:fee}:{status:'Not required'}},'Submitted','Requester (online form)');
    W.commit(s=>{s.documents[id]=doc;});
    form.innerHTML='<div class="panel-b workflow-stack"><div style="display:flex;gap:12px;align-items:center">'+X.icon('circle-check-big')+'<h2>Request received for review</h2></div>'+
      H.kv([['Reference number',id],['Private tracking code',code],['Document',v.type],['Fee',fee?'PHP '+fee+' (pay when claiming)':'No fee']])+
      '<div class="notice gold">'+X.icon('key-round')+'<span>Save both the reference number and the tracking code. You need both to check the status. Keep the code private.</span></div>'+
      '<p class="small muted">Prototype: this request is saved only in this browser tab\'s storage. Track it from this same tab.</p></div>'+
      '<div class="modal-f"><button type="button" class="btn" id="printReq">'+X.icon('printer')+'Print confirmation</button><a class="btn" href="index.html">Return home</a><a class="btn primary" href="track-request.html#'+encodeURIComponent(id)+'">'+X.icon('route')+'Track this request</a></div>';
    X.paint();
    form.querySelector('#printReq').onclick=()=>window.print();
    form.scrollIntoView({block:'start',behavior:'smooth'});
  }catch(err){H.issue(form,err);}};
  X.paint();
})();
