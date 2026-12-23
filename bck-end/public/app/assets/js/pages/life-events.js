(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const canRecord=X.can('life-events')&&X.can('edit');
  const canReport=X.can('life-events')&&X.can('residents')&&X.can('approve')&&X.can('reports');
  const page=X.shell({page:'life-events',title:'Life Events',crumbs:['Resident Management','Life Events'],actions:canRecord?'<button class="btn primary" id="new">Record life event</button>':''});
  if(!page)return;
  const types=W.lifeEventTypes;
  let registry=false;
  function render(){
    page.innerHTML='<div class="tabs section-tabs" role="group" aria-label="Life Events sections"><button type="button" id="eventsView" aria-pressed="'+!registry+'">Event reports</button>'+(X.can('residents')?'<button type="button" id="registryView" aria-pressed="'+registry+'">Deceased Residents Registry</button>':'')+'</div><section class="panel workflow-list" id="table"></section>';
    page.querySelector('#eventsView').onclick=()=>switchView(false);
    page.querySelector('#registryView')?.addEventListener('click',()=>switchView(true));
    const mount=page.querySelector('#table');
    const action=eventId=>'<button type="button" class="btn sm" data-life-event="'+X.esc(eventId)+'">View event</button>';
    mount.onclick=event=>{const button=event.target.closest('[data-life-event]');if(button)view(W.lifeEvents().find(row=>row.id===button.dataset.lifeEvent));};
    if(registry){
      const date=W.philippineToday(); const rows=W.deceasedRegistry().filter(row=>X.canIdentifyResident(U.byId[row.id],false,date));
      const table=X.table(mount,{rows,puroks:D.PUROKS,dateRange:{k:'date',label:'Date of death'},sort:'date',dir:-1,searchDelay:100,keys:['name','id'],ph:'Search name or Resident ID',
        emptyTitle:'No verified deaths recorded',emptyHint:'Pending and rejected reports remain under Event reports.',
        tools:canReport?'<button type="button" class="btn" id="deathSummary">Annual report</button>'+H.listingButtons():'',
        filters:[{k:'year',l:'Year of death',o:[...new Set(rows.map(row=>row.year))].sort().reverse()},{k:'purok',l:'Purok',o:D.PUROKS}],
        cols:[{k:'name',l:'Resident',lead:true,r:e=>X.person(e.name,e.id)},{k:'date',l:'Date of death'},{k:'purok',l:'Purok at verification'},{k:'eventId',l:'Details',sort:false,r:e=>action(e.eventId)}],
        onRow:row=>view(W.lifeEvents().find(event=>event.id===row.eventId))});
      if(canReport)H.bindListing(mount,table,{title:'Deceased Residents Registry listing',filename:'bims-deceased-residents',landscape:false,
        allowed:()=>X.can('life-events')&&X.can('residents')&&X.can('approve')&&X.can('reports'),
        rowAllowed:(r,asOf)=>X.canIdentifyResident(U.byId[r.id],true,asOf),columns:['Resident ID','Resident','Date of death','Purok at verification'],row:r=>[r.id,r.name,r.date,r.purok]});
      mount.querySelector('#deathSummary')?.addEventListener('click',report);
      return;
    }
    X.table(mount,{returnState:'life-events',emptyTitle:'No life event reports',rows:W.lifeEvents().filter(row=>X.canIdentifyResident(U.byId[row.resident])).sort((a,b)=>String(b.submittedAt||'').localeCompare(a.submittedAt||'')||b.date.localeCompare(a.date)),keys:['name','id','resident','type'],
      filters:[{k:'type',l:'Event type',o:types},{k:'status',l:'Status',o:['Submitted','Under Review','Approved','Rejected','Corrected']}],
      cols:[{k:'name',l:'Resident',lead:true,r:e=>X.person(e.name,e.id)},{k:'type',l:'Event'},{k:'date',l:'Date'},{k:'status',l:'Status',r:e=>X.badge(e.status)},{k:'id',l:'Details',sort:false,r:e=>action(e.id)}],onRow:view});
  }
  function switchView(value){
    registry=value;
    render();
    page.querySelector(registry?'#registryView':'#eventsView').focus();
  }
  function report(){
    const rows=W.deceasedReport();
    const m=X.modal({title:'Verified deaths by year',body:rows.length?H.kv(rows.map(row=>[row.year,row.count])):'<p class="muted">No verified deaths recorded.</p>',
      foot:'<button class="btn" data-close>Close</button>'+(rows.length?'<button class="btn primary" id="exportDeathSummary">Export counts as CSV</button><button type="button" class="btn" data-death-print>View printable report</button>':'')});
    m.$('[data-death-print]')?.addEventListener('click',()=>H.openPrintable({title:'Deceased Residents Registry report',
      filename:'bims-verified-deaths-by-year',metadata:[['Scope','Verified deaths by year']],
      sections:[{title:'Annual totals',columns:['Year','Verified deaths'],rows:W.deceasedReport().map(row=>[row.year,row.count])}]},()=>
      X.can('life-events')&&X.can('residents')&&X.can('approve')&&X.can('reports')));
    m.$('#exportDeathSummary')?.addEventListener('click',async()=>{
      try {
        const csv='Year,Verified deaths\r\n'+W.deceasedReport().map(row=>row.year+','+row.count).join('\r\n');
        await X.saveFile(new Blob([csv],{type:'text/csv;charset=utf-8'}),'bims-verified-deaths-by-year.csv');
      }catch(error){X.toast(error.message);}
    });
  }
  function view(e){
    if(!e)return;
    const r=U.byId[e.resident];
    if(!X.canIdentifyResident(r))return;
    const queued=['Submitted','Under Review'].includes(e.status);
    const pending=queued&&W.canReviewLifeEvent(e);
    const evidence=X.can('approve')||X.can('sensitive');
    const correction=e.type==='Death'&&e.status==='Approved'&&e.effects&&r?.lifeStatusEvent===e.id&&X.can('approve')&&canRecord;
    const census=e.type==='Death'&&r&&e.status==='Approved'&&X.can('census')?W.deceasedCensusHistory(r.id):null;
    const history=e.history?.length?H.section('Verification history',e.history.map(change=>H.kv([
      ['Decision',change.status],['Reviewer',change.reviewer],['Recorded',change.at],...(evidence?[['Reason',change.reason]]:[])
    ])).join('')):'';
    const household=e.effects?.household;
    const record={
      title:e.status==='Approved'?'Verified Life Event record':'Life Event Record',filename:'bims-life-event-'+e.id,
      pdfContinuation:'Life Event Record | '+e.id,
      metadata:[['Event reference',e.id],['Event type',e.type],['Status',e.status],
        ['Event date',W.validDate(e.date)?X.fmtDate(e.date):e.date],['Source','Life Events']],
      sections:[{title:e.status==='Approved'?'Verified information':'Reported information',fields:[
        ...(X.can('residents')?[['Resident ID',e.resident]]:[]),['Resident',r?U.fullName(r):''],
        ['Civil status recorded by event',e.civil],['Destination purok',e.purok]]},
        {title:'Verification history',columns:['Decision','Recorded at'],rows:(e.history||[]).map(row=>[row.status,H.recordDate(row.at)])}],
      note:'Supporting document references and review remarks are excluded.'
    };
    const m=X.modal({title:e.type,sub:H.value(e.id),size:'lg',body:'<div class="workflow-stack">'+H.printableMarkup(record)+
      (X.can('residents')?H.section('Linked resident',H.residentLink(r)):'')+
      H.section('Review information',H.kv([['Recorded by',e.submittedBy],['Reviewed by',e.reviewer],['Street / sitio',e.purok?e.street:undefined],
        ...(evidence?[['Supporting reference',e.docs],['Remarks',e.rem],['Reason',e.reason]]:[])]))+history+
      (census?H.section('Census participation',census.length?census.map(row=>H.kv([['Cycle',row.year],['Reference date',row.referenceDate],['Revision',row.revision||'Open cycle'],['Purok at Census',row.purok]])).join(''):'<p class="muted">No Census inclusion on file.</p>'):'')+
      (household&&X.can('households')?H.section('Household membership','<p>Membership ended on the event date.</p><a href="households.html#'+encodeURIComponent(household.household)+'">Open household</a>'):'')+
      (queued&&X.can('approve')&&!pending?'<p class="notice gold">A different authorized account must review this event.</p>':'')+
      (pending?H.fields([{n:'reason',l:'Review reason',t:'textarea',req:1},{n:'verified',l:'I verified the event and supporting record.',t:'check'},
        ...(e.type==='Temporary Absence'?[{n:'usualResidenceConfirmed',l:'I confirmed that the resident’s usual residence remains in the barangay.',t:'check'}]:[]),
        ...(e.type==='Return after Permanent Departure'?[{n:'addressVerified',l:'I confirmed the current usual address. Previous household and occupancy links require separate verification.',t:'check'}]:[])])+'<p class="workflow-issue" data-issue role="alert"></p>':'')+'</div>',
      foot:(pending?'<button class="btn danger" data-go="Rejected">Reject</button><button class="btn primary" data-go="Approved">Approve event</button>':correction?'<button class="btn" data-close>Close</button><button class="btn primary" id="correctDeath">Correct erroneous death</button>':'')+(e.status==='Approved'&&X.can('residents')?'<button type="button" class="btn" data-event-print>View printable record</button>':'')});

    H.prepareRecordPreview(m);
    m.$('[data-event-print]')?.addEventListener('click',()=>{
      const allowed=()=>X.can('life-events')&&X.can('residents')&&W.lifeEvents().some(row=>row.id===e.id&&row.status==='Approved');
      H.openPrintable({...record,outputAllowed:()=>X.canIdentifyResident(U.byId[e.resident],true)},allowed);
    });
    m.$$('[data-go]').forEach(b=>b.onclick=()=>{try{
      W.reviewLifeEvent(e.id,b.dataset.go,H.extract(m.el));m.close();render();
    }catch(err){H.issue(m.el,err);}});
    m.$('#correctDeath')?.addEventListener('click',()=>{m.close();correct(e);});
  }
  function correct(e){
    const m=X.modal({title:'Correct erroneous death',size:'sm',body:'<p>Confirm that the death record is incorrect. The original decision remains in history.</p>'+H.fields([
      {n:'reason',l:'Correction reason',t:'textarea',req:1},{n:'confirmed',l:'Confirm this review decision',t:'check'}
    ])+'<p class="workflow-issue" data-issue role="alert"></p>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveCorrection">Save correction</button>'});
    m.$('#saveCorrection').onclick=()=>{try{
      const updated=W.correctDeath(e.id,H.extract(m.el));m.close();render();view(updated);
    }catch(err){H.issue(m.el,err);}};
  }
  function create(resident,type){
    if(!canRecord)return;
    const labels=Object.fromEntries(D.residents.filter(row=>W.hasVerifiedIdentity(row)&&X.canIdentifyResident(row)).map(row=>[row.id,H.label(row.id)]));
    const defs=[{n:'resident',l:'Resident',t:'select',o:Object.keys(labels),labels,req:1},{n:'type',l:'Event type',t:'select',o:types,req:1},
      {n:'date',l:'Event date',t:'date',req:1},{n:'civil',l:'Verified civil status if applicable',t:'select',o:W.lifeCivilStatuses,req:1,
        when:values=>['Marriage','Change of Civil Status','Separation'].includes(values.type),depends:['type']},
      {n:'purok',l:'Verified address purok',t:'select',o:D.PUROKS,req:1,when:values=>W.addressLifeEvent(values.type),depends:['type']},
      {n:'street',l:'Street / sitio',when:values=>W.addressLifeEvent(values.type),depends:['type']},
      {n:'docs',l:'Supporting document reference',req:1},{n:'rem',l:'Remarks / proposed change',t:'textarea',span:'all'}];
    const m=X.modal({title:'Record life event',size:'lg',body:'<div class="grid-form">'+H.fields(defs,{resident:Object.hasOwn(labels,resident)?resident:'',type:types.includes(type)?type:''})+'</div>'+
      '<p class="small muted">For a new child, <a href="register.html">open resident registration</a>. Record the birth event after identity verification. Use Dwellings &amp; Occupancy for a linked household address change.</p><p class="workflow-issue" data-issue role="alert"></p>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Submit for review</button>'});
    H.conditional(m.el,defs);
    m.$('#save').onclick=()=>{try{
      const v=H.extract(m.el);
      if(!X.canIdentifyResident(U.byId[v.resident]))throw Error('Select an authorized resident.');
      W.recordLifeEvent(v);
      m.close();registry=false;render();
    }catch(err){H.issue(m.el,err);}};
  }
  document.querySelector('#new')?.addEventListener('click',()=>create());render();
  const params=new URLSearchParams(location.search);
  if(params.get('resident'))create(params.get('resident'),params.get('event'));
  try {
    const id=decodeURIComponent(location.hash.slice(1));
    if(id)view(W.lifeEvents().find(e=>e.id===id));
  }catch(error){if(!(error instanceof URIError))throw error;}
})();

