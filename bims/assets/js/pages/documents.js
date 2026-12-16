(function(){
  /* Documents — team baseline (CHG-017B) review workflow, extended with Judiel J-06:
     preparation, pickup and release, private tracking codes and dated history.
     Approved → Preparing Document → Ready for Pickup → Released.
     Release needs a valid-ID check and, for documents with a fee, Paid (OR number)
     or Exempt (reason). A released request cannot be released again. */
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H,docFlow:F}=BIMS;
  const page=X.shell({page:'documents',title:'Documents',crumbs:['Census & Services','Documents'],actions:'<a class="btn" href="request-document.html">Online request form</a><a class="btn" href="track-request.html">Public tracking page</a>'+(X.can('edit')?'<button class="btn primary" id="new">New walk-in request</button>':'')});
  if(!page)return;
  D.documents.forEach(F.ensure);
  const statuses=F.STATUSES;
  const reviewable=['Submitted','Under Review','Needs Correction'];
  const when=s=>s?X.fmtDate(String(s).slice(0,10))+(String(s).length>10?', '+String(s).slice(11,16):''):'—';
  const today=()=>W.isoToday();
  function render(){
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
    X.table(page.querySelector('#table'),{rows:D.documents,onScope:drawStats,summaryFilters:true,emptyTitle:'No document requests',keys:['name','id','type','ref','code'],tabs:{k:'status',o:statuses},puroks:D.PUROKS,
      filters:[{k:'purok',l:'Purok',o:D.PUROKS},{k:'channel',l:'Channel',o:['Online','Walk-in']},{k:'queue',l:'Queue',o:['Awaiting review','Not yet paid'],test:(row,v)=>v==='Not yet paid'?row.payment?.status==='Unpaid'&&['Approved','Preparing Document','Ready for Pickup'].includes(row.status):['Submitted','Under Review'].includes(row.status)}],
      cols:[{k:'name',l:'Requester',lead:true,r:d=>X.person(d.name,d.id)},{k:'type',l:'Document type'},{k:'purok',l:'Purok',r:d=>X.esc(X.shortPurok(d.purok))},{k:'channel',l:'Channel'},{k:'date',l:'Received',r:d=>X.esc(X.fmtDate(d.date))},{k:'status',l:'Status',r:d=>X.badge(d.status)}],onRow:view});
  }
  function save(d,reason){W.commit(s=>{s.documents[d.id]=d;W.log(s,'Document '+d.status,d.id,reason,d.resident);});W.applyRecords();D.documents.forEach(F.ensure);render();}
  const historyList=d=>'<ol class="doc-hist">'+(d.history||[]).map(h=>'<li><span class="dot"></span><span><b>'+X.esc(h.status)+'</b> · '+X.esc(when(h.at))+'<br><small class="muted">'+X.esc(h.by||'')+(h.reason?' — '+X.esc(h.reason):'')+'</small></span></li>').join('')+'</ol>';
  const payLabel=d=>{const p=d.payment||{};return p.status==='Paid'?'Paid · PHP '+(p.amount??d.fee)+' · '+(p.receipt||''):p.status==='Exempt'?'Exempt · '+(p.reason||''):p.status==='Unpaid'?'Unpaid · PHP '+(p.amount??d.fee)+' (pay before release)':'No fee';};
  function view(d){
    F.ensure(d);
    const canEdit=X.can('edit'),canApprove=X.can('approve'),verified=U.byId[d.resident]?.status==='Verified';
    const cancel=canApprove?['Cancelled']:[];
    const transitions={Submitted:['Under Review'],'Under Review':['Needs Correction',...(canApprove?['Approved','Rejected']:[])],'Needs Correction':['Under Review'],Approved:['Preparing Document',...cancel],'Preparing Document':['Ready for Pickup',...cancel],'Ready for Pickup':['Released',...cancel],Released:[]}[d.status]||[];
    const fee=d.fee??F.feeOf(d.type);
    const pickupFields=canEdit&&d.status==='Preparing Document'?H.section('Pickup details','<p class="small muted">Shown to the requester on the tracking page once the document is ready.</p><div class="grid-form">'+X.fields([{n:'pickupDate',l:'Ready from',t:'date',req:1,v:today()},{n:'pickupNote',l:'Note for the requester (optional)',t:'textarea',span:'all',ph:fee?'e.g. Pay at the treasurer\'s window before release.':''}])+'</div>'):'';
    const releaseFields=canEdit&&d.status==='Ready for Pickup'?H.section('Release','<div class="grid-form">'+X.fields([{n:'idChecked',l:'I checked a valid ID of the person claiming the document.',t:'check',span:'all'},{n:'releasedTo',l:'Released to',t:'select',o:['Requester in person','Authorized representative (with authorization letter)'],req:1,span:'all',v:'Requester in person'},
      ...(fee?[{n:'pay',l:'Payment',t:'select',o:['Paid','Exempt'],req:1},{n:'orNo',l:'Official receipt (OR) number',ph:'e.g. OR-0001'},{n:'exempt',l:'Reason for exemption',t:'textarea',span:'all'}]:[])])+'</div>'):'';
    const tracking=H.section('Tracking, pickup and payment',H.kv([['Private tracking code',canEdit?d.code:'Hidden'],['Pickup',d.pickup?(d.pickup.location+' · from '+X.fmtDate(d.pickup.date||d.issued)):'—'],['Payment',payLabel(d)],['Released',d.released?X.fmtDate(d.released)+' · '+(d.releasedTo||'')+(d.releasedBy?' · by '+d.releasedBy:''):'—']])+historyList(d));
    const m=X.modal({title:d.type,sub:H.value(d.id),size:'lg',body:'<div class="workflow-stack">'+X.badge(d.status)+H.kv([['Requester',d.name],['Purok',d.purok],['Channel',d.channel],['Date',X.fmtDate(d.date)],['Purpose',d.purpose],['Processing staff',d.staff],['Reference',d.ref],['Status reason',d.reason]])+
      (d.applicant?H.section('Original online request',H.kv(W.publicFields.filter(f=>Object.hasOwn(d.applicant,f.n)).map(f=>[f.l,d.applicant[f.n]]))):'')+
      H.section('Identity verification',d.resident?H.residentLink(U.byId[d.resident])+' · '+(verified?'Verified':'Not verified'):'<p>Unlinked online request. Link it to a verified resident record before approval.</p>')+
      (canEdit&&reviewable.includes(d.status)?'<div class="grid-form">'+H.fields([{n:'resident',l:'Link verified resident',t:'select',o:H.choices(),span:'all'},{n:'reason',l:'Review remarks',t:'textarea',span:'all'},{n:'checked',l:'Staff checked identity and barangay-approved requirements.',t:'check',span:'all'}],{resident:H.label(d.resident),checked:d.checked})+'</div>':
        (canEdit&&transitions.includes('Cancelled')?'<div class="grid-form">'+X.fields([{n:'reason',l:'Reason (needed to cancel)',t:'textarea',span:'all'}])+'</div>':''))+
      pickupFields+releaseFields+tracking+'<p class="workflow-issue" data-issue></p></div>',
      foot:(canEdit&&reviewable.includes(d.status)?'<button class="btn" id="link">Save review details</button>':'')+(canEdit?transitions.map(s=>'<button class="btn '+(['Approved','Preparing Document','Ready for Pickup','Released'].includes(s)?'primary':s==='Cancelled'||s==='Rejected'?'danger':'')+'" data-next="'+s+'">'+(s==='Released'?'Release document':s==='Ready for Pickup'?'Mark ready for pickup':s==='Preparing Document'?'Start preparing':s==='Cancelled'?'Cancel request':s==='Rejected'?'Reject':s==='Approved'?'Approve':s==='Needs Correction'?'Ask for correction':s==='Under Review'?'Start review':s)+'</button>').join(''):'')+(['Approved','Preparing Document','Ready for Pickup','Released'].includes(d.status)?'<button class="btn" id="preview">View unissued copy</button>':'')});
    const payBox=m.$('[name=pay]');
    const syncPay=()=>{if(!payBox)return;const v=payBox.value;m.$('[name=orNo]').closest('.field').hidden=v!=='Paid';m.$('[name=exempt]').closest('.field').hidden=v!=='Exempt';};
    payBox?.addEventListener('change',syncPay);syncPay();
    async function update(status){
      // Stale-state guard: another tab or user may have changed this request.
      const current=W.read().documents[d.id];
      if(current&&current.status!==d.status)throw Error('This request changed to '+current.status+' in the meantime. Close this window and open it again.');
      const v=H.extract(m.el),resident=v.resident?H.chosen(v.resident):d.resident;
      if(status==='Approved'&&(!canApprove||U.byId[resident]?.status!=='Verified'||!(v.checked??d.checked)))throw Error('Link a verified resident and confirm approved requirements first.');
      if(['Rejected','Needs Correction','Cancelled'].includes(status)&&!(v.reason||'').trim())throw Error('Record the reason for this decision.');
      if(status==='Cancelled'&&!(await X.confirmBox({title:'Cancel this document request?',text:'The requester will see that it was cancelled, with your reason.',ok:'Cancel request',danger:true})))return;
      let next={...d,resident,staff:W.actor(),status,reason:['Rejected','Needs Correction','Cancelled'].includes(status)?v.reason.trim():(v.reason||'').trim()||'',checked:v.checked??d.checked};
      if(status==='Approved'&&!next.ref)next.ref=W.id('DOC');
      if(status==='Ready for Pickup'){
        if(!v.pickupDate)throw Error('Enter the date the document can be claimed.');
        if(v.pickupDate<today())throw Error('The pickup date cannot be in the past.');
        next.pickup={...F.PICKUP,date:v.pickupDate,idRequired:'Any valid government-issued ID',note:(v.pickupNote||'').trim()};
        next.issued=today();
      }
      if(status==='Released'){
        if(d.released)throw Error('This document was already released on '+X.fmtDate(d.released)+'.');
        if(!v.idChecked)throw Error('Check a valid ID of the person claiming the document first.');
        if(fee){
          if(v.pay==='Paid'){if(!(v.orNo||'').trim())throw Error('Enter the official receipt (OR) number.');next.payment={status:'Paid',amount:fee,receipt:v.orNo.trim(),at:F.stamp(),by:W.actor()};}
          else if(v.pay==='Exempt'){if(!(v.exempt||'').trim())throw Error('Record why the fee is exempted.');next.payment={status:'Exempt',reason:v.exempt.trim(),at:F.stamp(),by:W.actor()};}
          else throw Error('Record the payment: Paid or Exempt. Unpaid documents cannot be released.');
        }
        next.released=today();next.releasedBy=W.actor();next.releasedTo=v.releasedTo+' (valid ID checked)';
      }
      next=F.withHistory(next,status,W.actor(),['Rejected','Needs Correction','Cancelled'].includes(status)?next.reason:'');
      save(next,next.reason);m.close();
      X.toast(status==='Released'?'Document released':'Status updated',status==='Released'?'Counted in this month\'s released documents.':d.id+' is now '+status+'.');
    }
    m.$('#link')?.addEventListener('click',()=>{try{
      const v=H.extract(m.el);const resident=v.resident?H.chosen(v.resident):d.resident;
      save({...d,resident,reason:v.reason||d.reason||'',checked:v.checked??d.checked},'Review details saved');m.close();X.toast('Review details saved',d.id);
    }catch(e){H.issue(m.el,e);}});
    m.$$('[data-next]').forEach(b=>b.onclick=async()=>{try{await update(b.dataset.next);}catch(e){H.issue(m.el,e);}});
    m.$('#preview')?.addEventListener('click',()=>{m.close();X.modal({title:'Unissued document copy',size:'lg',body:X.certificate(d,U.byId[d.resident]),foot:'<button class="btn" data-close>Close</button>'});});
  }
  function create(pre){
    const defs=[{n:'resident',l:'Resident',t:'select',o:H.choices(),req:1},{n:'type',l:'Document type',t:'select',o:D.DOC_TYPES.map(t=>t.name),req:1},{n:'purpose',l:'Purpose',t:'textarea',req:1}];
    const m=X.modal({title:'New walk-in request',size:'lg',body:'<div class="grid-form">'+H.fields(defs,{resident:H.label(pre?.id)})+'</div><p class="workflow-issue" data-issue></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Create request</button>'});
    m.$('#save').onclick=()=>{try{const v=H.extract(m.el);W.check(v,defs);const r=U.byId[H.chosen(v.resident)];if(!r)throw Error('Select a resident.');
      const fee=F.feeOf(v.type);
      const doc=F.withHistory({id:W.id('REQ'),barangay:D.BARANGAY.name,resident:r.id,name:U.fullName(r),purok:r.purok,type:v.type,fee,purpose:v.purpose,date:today(),status:'Submitted',channel:'Walk-in',staff:W.actor(),ref:'',issued:'',qr:'',code:F.newCode(),history:[],payment:fee?{status:'Unpaid',amount:fee}:{status:'Not required'}},'Submitted',W.actor());
      save(doc,'Walk-in request');m.close();
      // Give the requester their reference and private code (walk-ins can track online too).
      X.modal({title:'Walk-in request created',size:'sm',body:'<div class="workflow-stack"><p>Give these to the requester so they can track the request online.</p>'+H.kv([['Reference number',doc.id],['Private tracking code',doc.code]])+'<p class="small muted">Keep the code private. Anyone with both can see the status.</p></div>',foot:'<button class="btn primary" data-close>Done</button>'});
    }catch(e){H.issue(m.el,e);}};
  }
  document.querySelector('#new')?.addEventListener('click',()=>create());render();
  const h=decodeURIComponent(location.hash.slice(1));if(h.startsWith('new-')&&X.can('edit'))create(U.byId[h.slice(4)]);else{const d=D.documents.find(d=>d.id===h);if(d)view(d);}
})();
