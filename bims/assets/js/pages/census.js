
(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const button=(action,label,kind='')=>'<button type="button" class="btn '+kind+'" data-cycle-action="'+action+'">'+label+'</button>';
  const page=X.shell({page:'census',title:'Census management',crumbs:['Census & Services','Census'],
    actions:(W.censusPermission('manage')?'<button class="btn" id="newYear">Create Census cycle</button>':'')+
    (W.censusPermission('add')?'<button class="btn primary" id="newVisit" hidden>Encode census form</button>':'')});
  if(!page)return;
  const params=new URLSearchParams(location.search);
  const cycles=W.censusCycles();
  const initial=cycles.find(cycle=>String(cycle.year)===params.get('year'))||cycles[0];
  let year=initial?.year;
  const requested=params.get('revision');
  let revision=(requested==='working'&&['Draft','Open','Under Review'].includes(initial?.status))||
    initial?.versions.some(version=>String(version.number)===requested)?requested:undefined;
  const channelFields=channels=>['public','internal'].flatMap(channel=>[
    {n:channel+'Start',l:channel+' collection start',t:'date',v:channels?.[channel]?.start},
    {n:channel+'End',l:channel+' collection end',t:'date',v:channels?.[channel]?.end}
  ]);
  const channelInput=channels=>Object.fromEntries(channelFields(channels).map(field=>[field.n,field.v]));
  const channelValues=(values,onlySelected=false)=>Object.fromEntries(['public','internal']
    .filter(channel=>!onlySelected||values[channel])
    .map(channel=>[channel,{start:values[channel+'Start'],end:values[channel+'End']}]));
  const channelLabels={public:'Public Census collection',internal:'Internal Census collection'};
  const reasonField=label=>({n:'reason',l:label,t:'textarea',req:1});
  const reasonIssues=values=>W.meaningfulReason(values.reason)?{}:{reason:'Enter a meaningful reason or source evidence.'};
  function periodIssues(channel,values,referenceDate,opening=false){
    const issues=W.censusPeriodIssues({start:values[channel+'Start'],end:values[channel+'End']},referenceDate,opening);
    return Object.fromEntries(Object.entries(issues).map(([key,message])=>[
      channel+(key==='start'?'Start':'End'),channelLabels[channel]+': '+message
    ]));
  }
  function controlMarkup(cycle,channel){
    const control=cycle.channels[channel];
    const active=W.channelAvailable(cycle,channel);
    const today=W.isoToday();
    const status=active?'Open':!control.open||cycle.status!=='Open'?'Closed':today<control.start?'Scheduled':
      today>control.end?'Period ended':'Unavailable';
    return '<section class="form-section" data-census-channel="'+channel+'"><h3>'+channelLabels[channel]+'</h3>'+
      '<p role="status" data-channel-status>'+X.badge(status)+'</p><p class="small muted">'+
      (control.start&&control.end?H.value(control.start)+' to '+H.value(control.end):'Collection dates are not configured.')+'</p>'+
      (cycle.status==='Open'&&W.censusPermission('control-'+channel)
        ?'<div class="workflow-actions">'+button(channel,(control.open?'Close ':'Open ')+channel+' collection')+'</div>':'')+'</section>';
  }
  function phaseMarkup(cycle){
    const manage=W.censusPermission('manage');
    const finalize=W.censusPermission('finalize');
    return (cycle.status==='Draft'&&manage ? button('configure','Edit cycle details')+button('open','Open cycle','primary') : '')+
      (cycle.status==='Open'&&manage ? button('review','Move to Under Review') : '')+
      (cycle.status==='Under Review'&&finalize ? button('finalize','Finalize cycle','primary') : '')+
      (cycle.status==='Closed / Finalized'&&W.censusPermission('reopen')&&['public','internal'].some(channel=>W.censusPermission('control-'+channel)) ? button('reopen','Reopen collection') : '')+
      (cycle.status==='Closed / Finalized'&&finalize ? button('archive','Archive cycle') : '')+
      (cycle.status==='Closed / Finalized'&&cycle.versions.length&&W.censusPermission('correct') ? button('correct','Correct historical snapshot') : '')+
      (W.censusPermission('audit') ? button('history','View cycle history') : '')+
      (manage&&['Draft','Open','Under Review'].includes(cycle.status)?button('assign','Assign enumerator'):'')+
      (manage&&X.can('users')?button('personnel','Manage enumerators'):'');
  }
  function reportMarkup(cycle,report){
    if(!report)return '';
    if(!report.available)return '<section class="panel"><div class="panel-b"><h2>Census '+cycle.year+' statistics</h2><p>No verified finalized revision is available for this legacy cycle.</p></div></section>';
    const working=['Draft','Open','Under Review'].includes(cycle.status);
    const choices=[...(working?['working']:[]),...cycle.versions.map(v=>String(v.number))];
    const selected=revision??String(report.revision??'working');
    const versions=choices.length?H.fields([{n:'revision',l:'Census results version',t:'select',o:choices,
      labels:Object.fromEntries(choices.map(value=>[value,value==='working'?'Working Census tally':'Finalized revision '+value]))}],{revision:selected}):'';
    return '<section class="panel" id="historicalCensus"><div class="panel-h"><div><h2>Census '+cycle.year+
      ' statistics</h2><p>'+H.value(report.label)+' \u00b7 Reference date '+H.value(report.referenceDate)+
      '</p></div>'+versions+'</div><div class="panel-b"><section class="stats">'+
      X.stat({l:'Census residents',v:report.residents,i:'users',link:{page:'census',query:{year:cycle.year,revision:report.revision||'working'},fragment:'censusPurokTotals'}})+
      X.stat({l:'Linked Census households',v:report.households,i:'home',link:{page:'census',query:{year:cycle.year,revision:report.revision||'working'},fragment:'censusPurokTotals'}})+
      X.stat({l:'Residents age 60+',v:report.ageGroups['60+'],i:'calendar-days',link:{page:'reports',permission:'census-report',query:{section:'census',cycle:cycle.id,revision:report.revision||'working'},fragment:'cs'}})+
      '</section><div id="censusPurokTotals"></div></div></section>';
  }
  function render(){
    const state=W.read(), cycles=W.censusCycles(state);
    const cycle=cycles.find(row=>row.year===year)||cycles[0];
    if(!cycle){page.innerHTML='<p class="notice">No Census cycle is configured.</p>';return;}
    year=cycle.year;
    const visits=state.visits.filter(visit=>visit.censusReceipt ? visit.censusReceipt.cycleId===cycle.id :
      !W.isPublicRegistration(visit) ? visit.year===year : visit.collection==='Online census'&&visit.year===year);
    const report=W.censusReport(cycle.id,{state,revision});
    const people=W.censusPersonnel(state);
    const encodeButton=document.querySelector('#newVisit');
    if(encodeButton)encodeButton.hidden=!W.channelAvailable(cycle,'internal');
    page.innerHTML='<section class="panel"><div class="panel-h"><div><h2 id="censusCycleHeading" tabindex="-1">Census '+year+
      '</h2><p><strong>'+H.value(cycle.status)+'</strong> \u00b7 Reference date '+H.value(cycle.referenceDate)+'</p></div><div>'+
      H.fields([{n:'year',l:'Census cycle',t:'select',o:cycles.map(row=>String(row.year))}],{year:String(year)})+
      '</div></div><div class="panel-b workflow-stack"><div class="grid-form">'+['public','internal'].map(channel=>controlMarkup(cycle,channel)).join('')+
      '</div><p class="small muted">Collection controls apply to Census only. Ordinary resident registration and information updates stay available. Use the cycle actions to review and finalize Census results.</p><div class="workflow-actions">'+phaseMarkup(cycle)+'</div><p class="workflow-issue" data-issue role="alert"></p>'+
      '<div id="visitScope"></div><section class="stats" id="visitStats"></section></div></section>'+reportMarkup(cycle,report)+
      '<section class="panel workflow-list readable-table census-records" id="visits"></section><section class="panel workflow-list" id="purokProgress"></section>';
    page.querySelector('[name=year]').onchange=e=>{year=Number(e.target.value);revision=undefined;render();};
    const revisionControl=page.querySelector('[name=revision]');
    if(revisionControl)revisionControl.onchange=e=>{revision=e.target.value||undefined;render();};
    const currentReport=page.querySelector('#censusPurokTotals');
    if(currentReport&&canPrint()){
      const action=document.createElement('button');action.type='button';action.className='btn';
      action.textContent='Census household print records';
      action.onclick=()=>openHouseholdPrint(cycle.id,revision);
      currentReport.before(action);
    }
    if(currentReport){
      const totals=report.byPurok;
      const summary=X.table(currentReport,{tools:canPrint()?H.listingButtons():'',rows:D.PUROKS.map(purok=>({purok,...totals[purok]})),pageSize:19,summaryFilters:true,filters:[{k:'purok',l:'Reference-date purok',o:D.PUROKS}],keys:['purok'],
        cols:[{k:'purok',l:'Reference-date purok'},{k:'residents',l:'Census residents'},{k:'households',l:'Linked households'}]});
      if(canPrint()){
        H.bindListing(currentReport,summary,{title:'Census totals by purok',filename:'bims-census-purok-totals',allowed:canPrint,landscape:false,
          metadata:[['Cycle',cycle.year],['Roster',report.label],['Reference date',report.referenceDate]],
          columns:['Reference-date purok','Census residents','Linked households'],row:r=>[r.purok,r.residents,r.households]});
        mountHistoricalListing(currentReport,cycle.id,revision);
      }
    }
    const rows=visits.map(v=>({...v,collection:v.collection||'Staff census',purok:v.address?.purok,
      household:v.household||v.address?.house||'Unlinked',count:v.members?.length||0}));
    const visitRoot=page.querySelector('#visits');
    // Visit cards follow the table's purok filter.
    const drawVisitStats=(scoped,puroks)=>{
      const purok=puroks.length===1?puroks[0]:'';
      page.querySelector('#visitStats').innerHTML=X.stat({l:'Source visits',v:scoped.length,i:'home',link:{page:'census',query:{year,purok},fragment:'visits'}})+
        X.stat({l:'Pending resident review visits',v:scoped.filter(v=>['Pending Review','On Hold'].includes(v.status)).length,i:'hourglass',tone:'gold',link:{page:'census',query:{year,purok,queue:'Awaiting resident review'},fragment:'visits'}});
      page.querySelector('#visitScope').innerHTML=X.scopeNote(puroks);X.paint();
    };
    const visitsTable=X.table(visitRoot,{rows,onScope:drawVisitStats,dateRange:{k:'date',label:'Source date'},tools:canPrint()?H.listingButtons():'',returnState:'census-visits-'+year,summaryFilters:true,scrollLabel:'Census records table',
      emptyTitle:'No Census records for this cycle',emptyHint:'Records appear here when a Census source is saved for the selected cycle.',
      noMatchesTitle:'No matching Census records',keys:['id','purok','household','sourceReference'],
      filters:[{k:'purok',l:'Purok',o:D.PUROKS},{k:'collection',l:'Intake source',o:['Public registration','Online census','Staff census']},
        {k:'status',l:'Source status',o:['Draft','Pending Review','Approved','Partially Approved','Needs Correction','On Hold','Rejected']},
        {k:'queue',l:'Review queue',o:['Awaiting resident review'],test:row=>['Pending Review','On Hold'].includes(row.status)}],
      cols:[{k:'id',l:'Source reference',lead:true},{k:'collection',l:'Source'},{k:'purok',l:'Purok'},
        {k:'household',l:'Household'},{k:'date',l:'Visit / submission date',heading:'Source date'},{k:'count',l:'Members',cls:'r'},
        {k:'status',l:'Resident review',r:r=>X.badge(r.status)}],onRow:v=>v.status==='Draft'&&cycle.status==='Open'&&W.censusPermission('edit')?encode(v):view(v)});
    if(canPrint())H.bindListing(visitRoot,visitsTable,{title:'Census source visit listing',filename:'bims-census-sources-'+cycle.year,allowed:canPrint,
      metadata:[['Cycle',cycle.year],['Records','Source visits']],
      columns:['Source reference','Source','Purok','Source date','Members','Resident review'],
      row:v=>[v.id,v.collection,v.purok,v.date,v.count,v.status]});
    const visitCounts=new Map();
    for(const visit of rows)visitCounts.set(visit.purok,(visitCounts.get(visit.purok)||0)+1);
    X.table(page.querySelector('#purokProgress'),{rows:D.PUROKS.map(purok=>{
      const person=W.assignedEnumerator(cycle.assignments?.[purok],people);
      return {purok,enumerator:person?.name||'Unassigned',availability:person?(person.available?'Assigned':'Unavailable or legacy'):'Unassigned',visits:visitCounts.get(purok)||0};
    }),
      pageSize:19,keys:['purok','enumerator'],cols:[{k:'purok',l:'Purok',lead:true},
        {k:'enumerator',l:'Assigned enumerator'},{k:'availability',l:'Assignment status'},{k:'visits',l:'Source visits'}]});
    if(cycle.assignmentHistory?.length&&(W.censusPermission('manage')||W.censusPermission('audit'))){
      const box=document.createElement('details');box.className='panel-b';
      box.innerHTML='<summary>Enumerator assignment history</summary>'+[...cycle.assignmentHistory].reverse().map(event=>H.kv([['Purok',event.purok],['Previous enumerator',event.previousName],['Assigned enumerator',event.userName],['Changed by',event.actor],['Recorded at',event.at],['Reason',event.reason]])).join('');
      page.querySelector('#purokProgress').append(box);
    }
    X.paint();
  }
  function formDialog(title,body,label,submit,validate){
    const opener=document.activeElement?.dataset.cycleAction;
    const m=X.modal({title,size:'lg',body:body+'<p class="workflow-issue" data-issue role="alert"></p>',
      foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="censusAction">'+label+'</button>'});
    let checkOnEdit=false, actionError='';
    function showIssues(values){
      const issues=validate(values);
      for(const field of m.$$('[name]')){
        const message=issues[field.name];
        const wrapper=field.closest('.field');
        wrapper?.classList.toggle('invalid',Boolean(message));
        field.setAttribute('aria-invalid',String(Boolean(message)));
        const error=wrapper?.querySelector('.err');
        if(error&&message){
          error.textContent=message;
          error.id=field.id+'_census_error';
          field.setAttribute('aria-describedby',error.id);
        }else if(error?.id===field.id+'_census_error') field.removeAttribute('aria-describedby');
      }
      H.issue(m.el,[...Object.values(issues),actionError].filter(Boolean).join(' '));
      return !Object.keys(issues).length;
    }
    if(validate){
      const refresh=()=>{if(checkOnEdit)showIssues(H.extract(m.el));};
      m.el.addEventListener('input',refresh);
      m.el.addEventListener('change',refresh);
    }
    m.$('#censusAction').onclick=()=>{
      const values=H.extract(m.el);
      checkOnEdit=true;
      actionError='';
      if(validate&&!showIssues(values))return;
      try{
        submit(values);
        m.close();
        render();
        if(opener){
          const next=page.querySelector('[data-cycle-action="'+CSS.escape(opener)+'"]')||page.querySelector('#censusCycleHeading');
          next?.focus({preventScroll:true});
        }
      }catch(err){
        actionError=err.message;
        if(validate)showIssues(values);
        else H.issue(m.el,err);
      }
    };
    return m;
  }
  function manage(current){
    const currentYear=W.censusCycles().at(-1)?.year;
    formDialog(current?'Edit Census cycle':'Create Census cycle',
      '<div class="grid-form">'+H.fields([{n:'year',l:'Year',t:'number',req:1,readOnly:!!current},
        {n:'referenceDate',l:'Census reference date',t:'date',req:1},...channelFields(current?.channels)],
      {...current,...channelInput(current?.channels),year:current?.year||(currentYear?currentYear+1:2027)})+
      '</div>',
      'Save Census cycle',values=>{
        const result=W.configureCensus({year:Number(values.year),referenceDate:values.referenceDate,
          channels:channelValues(values)});
        year=result.year;revision=undefined;
      },values=>{
        const issues={};
        const year=Number(values.year);
        if(!Number.isInteger(year)||year<2000||year>2100) issues.year='Enter a Census year from 2000 to 2100.';
        if(!W.validDate(values.referenceDate)) issues.referenceDate='Enter a valid Census reference date.';
        for(const channel of ['public','internal']) if(values[channel+'Start']||values[channel+'End']){
          Object.assign(issues,periodIssues(channel,values,values.referenceDate));
        }
        return issues;
      });
  }

  function assign(cycle){
    const people=W.censusPersonnel();
    const choices=people.filter(W.canEnumerate);
    const labels=Object.fromEntries(choices.map(user=>[user.id,user.name+' ('+user.id+')']));
    formDialog('Assign enumerator','<div class="grid-form">'+H.fields([
      {n:'purok',l:'Assignment purok',t:'select',o:D.PUROKS,req:1},
      {n:'person',l:'Eligible enumerator',t:'select',o:['none',...choices.map(user=>user.id)],labels:{none:'Unassigned',...labels},req:1},
      {n:'reason',l:'Assignment reason',t:'textarea',req:1}
    ])+'</div>','Save assignment',values=>{
      if(!values.person)throw Error('Choose an eligible enumerator or Unassigned.');
      W.assignEnumerator(cycle.id,values.purok,values.person==='none'?'':values.person,values.reason);
    });
  }
  function personnel(){
    const people=W.censusPersonnel();
    const picker=X.modal({title:'Enumerator personnel',size:'lg',body:
      '<p class="muted">Uses the same staff accounts as Users &amp; Permissions. Removing Census eligibility leaves other account permissions in place.</p>'+
      '<div id="enumeratorAccounts"></div>',
      foot:'<button type="button" class="btn" data-close>Close</button><button type="button" class="btn primary" id="addEnumerator">Add enumerator</button>'});
    function editPerson(account){
      picker.close();
      formDialog(account?'Edit enumerator':'Add enumerator','<div class="grid-form">'+H.fields([
        {n:'name',l:'Exact full name',req:1},
        ...(!account?[{n:'email',l:'Fictional staff email',t:'email',req:1}]:[]),
        {n:'enabled',l:'Allow Census assignment',t:'check'}
      ],{name:account?.name,enabled:account?.enumeratorEnabled!==false})+'</div>','Save enumerator',values=>{
        W.saveEnumerator({id:account?.id,...values});
        W.applyRecords();
      });
    }
    X.table(picker.$('#enumeratorAccounts'),{rows:people,keys:['name','id','status'],sort:'name',
      cols:[{k:'name',l:'Personnel',lead:true,r:user=>H.value(user.name)+' ? '+H.value(user.id)},
        {k:'status',l:'Account status'},
        {k:'eligible',l:'Census assignment',sort:false,r:user=>W.canEnumerate(user)?'Eligible':'Unavailable'},
        {k:'action',l:'Action',sort:false,r:user=>'<button class="btn sm" type="button" data-enumerator="'+X.esc(user.id)+'">Edit</button>'}],
      onRow:editPerson});
    picker.$('#addEnumerator').onclick=()=>editPerson();
    picker.el.addEventListener('click',event=>{
      const control=event.target.closest('[data-enumerator]');
      if(control)editPerson(people.find(user=>user.id===control.dataset.enumerator));
    });
  }
  function history(cycle){
    const rows=[...cycle.history].reverse();
    const dialog=X.modal({title:'Census '+cycle.year+' audit history',size:'lg',
      body:'<section id="cycleAudit" class="readable-table census-audit"></section>',foot:'<button class="btn" data-close>Close</button>'});
    X.table(dialog.$('#cycleAudit'),{rows,keepColumns:true,scrollLabel:'Census audit history table',keys:['action','actor','reason','source'],
      cols:[{k:'at',l:'Recorded timestamp',heading:'Recorded at'},{k:'action',l:'Action'},{k:'actor',l:'Authorized user',heading:'Recorded by'},
        {k:'previousStatus',l:'Previous status'},{k:'channel',l:'Collection',r:row=>H.value(row.channels?.join(', ')||row.channel)},
        {k:'reason',l:'Reason'},{k:'changes',l:'Correction',r:row=>H.value(Object.entries(row.changes||{}).map(([key,value])=>key+': '+(value.before||'blank')+' to '+(value.after||'blank')).join(', '))},{k:'revision',l:'Revision'}]});
  }
  function correct(cycle){
    const records=W.censusRevisionMembers(cycle.id);
    const fields=[{n:'residentId',l:'Verified resident ID',t:'select',o:records.map(row=>row.residentId),req:1},
      {n:'purok',l:'Reference-date purok',t:'select',o:D.PUROKS},{n:'household',l:'Verified household ID'},
      {n:'dwelling',l:'Verified dwelling ID'},{n:'exclude',l:'Exclude this incorrect inclusion',t:'check'},
      {n:'reason',l:'Reason and source reference',t:'textarea',req:1}];
    const m=formDialog('Correct finalized Census snapshot','<div class="grid-form">'+H.fields(fields)+'</div>',
      'Save historical correction',values=>{
        W.correctCensus(cycle.id,values.residentId,values);revision=undefined;
      });
    m.$('[name=residentId]').addEventListener('change',()=>{
      const record=records.find(row=>row.residentId===m.$('[name=residentId]').value);
      for(const field of ['purok','household','dwelling']){
        const input=m.$('[name='+field+']');
        input.value=record?.[field]||'';
        input.dispatchEvent(new Event('bims:sync'));
      }
    });
  }
  function act(action,cycle){
    if(action==='configure'){manage(cycle);return;}
    if(action==='history'){history(cycle);return;}
    if(action==='correct'){correct(cycle);return;}
    if(action==='reopen'){
      const channels=['public','internal'].filter(channel=>W.censusPermission('control-'+channel));
      formDialog('Reopen Census '+cycle.year,'<p>Choose the applicable channels and new collection dates. Previously finalized results remain available.</p><div class="grid-form">'+
        H.fields([...channels.map(channel=>({n:channel,l:'Reopen '+channel+' collection',t:'check'})),
          ...channelFields(cycle.channels).filter(field=>channels.some(channel=>field.n.startsWith(channel))),reasonField('Reopening reason')],channelInput(cycle.channels))+'</div>',
        'Reopen selected collection',values=>{
          W.reopenCensus(cycle.id,{channels:channelValues(values,true),reason:values.reason});
          revision=undefined;
        },values=>{
          const issues=reasonIssues(values);
          const selected=channels.filter(channel=>values[channel]);
          if(!selected.length) issues.channels='Select public or internal collection to reopen.';
          for(const channel of selected) Object.assign(issues,periodIssues(channel,values,cycle.referenceDate,true));
          return issues;
        });
      return;
    }
    if(action==='finalize'){
      formDialog('Finalize Census '+cycle.year,'<p>Finalization creates a fixed revision and keeps both collection channels closed.</p>'+
        H.fields([{n:'reason',l:'Finalization reason',t:'textarea',req:1}]),'Save finalized revision',values=>{
          W.transitionCensus(cycle.id,'Closed / Finalized',values.reason);revision=undefined;
        },reasonIssues);
      return;
    }
    if(action==='archive'){
      formDialog('Archive Census '+cycle.year,'<p>Archived results are available for authorized historical access.</p>'+H.fields([reasonField('Archive reason')]),
        'Confirm archive',values=>{W.transitionCensus(cycle.id,'Archived',values.reason);revision=undefined;},reasonIssues);
      return;
    }
    if(['public','internal'].includes(action)){
      const control=cycle.channels[action], open=!control.open;
      const editDates=open&&W.censusPermission('manage');
      const label=action+' collection';
      formDialog((open?'Open ':'Close ')+label,
        '<p>'+(open?'Opening this channel allows Census collection during its configured dates.':'Closing this channel stops new Census collection for it.')+
        ' The other channel and the cycle phase keep their current status.</p>'+
        (editDates?'<div class="grid-form">'+H.fields(channelFields(cycle.channels).filter(field=>field.n.startsWith(action)),channelInput(cycle.channels))+'</div>':
          open?H.kv([['Collection start',control.start],['Collection end',control.end]])+
            (Object.keys(W.censusPeriodIssues(control,cycle.referenceDate,true)).length?'<p>Ask an authorized cycle manager to set the collection dates.</p>':''):'')+
        H.fields([reasonField('Reason for '+(open?'opening':'closing')+' '+label)]),
        open?'Confirm opening':'Confirm closing',values=>{
          W.setCensusChannel(cycle.id,action,open,{confirmed:true,reason:values.reason,
            dates:editDates?channelValues(values)[action]:undefined});
        },values=>({...reasonIssues(values),...(editDates?periodIssues(action,values,cycle.referenceDate,true):{})}));
      return;
    }
    if(action==='review'){
      formDialog('Move Census '+cycle.year+' to Under Review',
        '<p>This closes both Census collection channels and moves the cycle to review. Finalization is a separate action.</p>'+
        H.fields([reasonField('Reason for moving to review')]),'Confirm transition to review',values=>{
          W.transitionCensus(cycle.id,'Under Review',values.reason);revision=undefined;
        },reasonIssues);
      return;
    }
    if(action==='open')W.transitionCensus(cycle.id,'Open');
    revision=undefined;
    render();
  }
  page.addEventListener('click',event=>{
    const action=event.target.closest('[data-cycle-action]')?.dataset.cycleAction;
    if(action==='personnel'){personnel();return;}
    if(action==='assign'){assign(W.censusCycles().find(row=>row.year===year));return;}
    if(!action)return;
    try{act(action,W.censusCycles().find(row=>row.year===year));}catch(error){H.issue(page,error);}
  });
  function encode(existing){
    const draft=existing?structuredClone(existing):{id:'',year,date:'',intakeMethod:'',household:'',dwelling:'',sourceReference:'',address:{},housing:{},members:[{}]};
    const addrFields=W.publicGroups[1][1].filter(f=>['purok','house','street','addressNote'].includes(f.n));
    const housingGroups=existing&&!existing.housingRules ? W.onlineHousingGroups : W.housingReportGroups;
    const housingFields=housingGroups.flatMap(([,fields])=>fields);
    const memberFields=[...W.censusIntakeFields,{n:'relation',l:'Relationship to household head',t:'select',o:W.relationships}];

    function memberGroups(index){
      const remaining=new Map(memberFields.map(field=>[field.n,field]));
      const groups=W.staffGroups.map(([title,list])=>[title,list.flatMap(({n:fieldName})=>{
        const n=fieldName==='seniorStatus'?'seniorAgeStatus':fieldName;
        if(n==='relation'||!remaining.has(n))return [];
        const field=remaining.get(n);
        remaining.delete(n);
        return [n==='dob'?{...field,hint:'Age at census: <strong id="age'+index+'">&mdash;</strong>'}:field];
      })]).filter(([,list])=>list.length);
      const relationship=remaining.get('relation');
      remaining.delete('relation');
      if(relationship)groups.splice(1,0,['Household relationship',[relationship]]);
      if(remaining.size)groups.push(['Additional Census information',[...remaining.values()]]);
      return groups;
    }
    const m=X.modal({title:'Census Form '+draft.year,size:'lg',body:'<div id="formBody" class="workflow-stack"></div><p class="workflow-issue" data-issue role="alert"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn" id="draft">Save draft</button><button class="btn primary" id="submit">Submit for verification</button>'});
    function capture(){
      const v=H.extract(m.el,'v_');Object.assign(draft,v);draft.year=+draft.year;draft.household=H.chosen(draft.household);draft.dwelling=H.chosen(draft.dwelling);
      draft.address={...draft.address,...H.extract(m.el,'a_')};draft.housing={...draft.housing,...H.extract(m.el,'h_')};
      draft.members=draft.members.map((member,i)=>({...member,...H.extract(m.el,'m'+i+'_')}));
    }
    function draw(){
      const f=m.$('#formBody'); H.issue(m.el,'');
      const hhChoices=D.households.map(h=>h.id+' — '+h.headName+' · '+h.purok);
      const dwellChoices=D.properties.map(d=>d.id+' — '+[d.house,d.street,d.purok].filter(Boolean).join(' '));
      f.innerHTML=H.section('Census visit','<div class="grid-form">'+H.fields([{n:'year',l:'Census year',t:'select',o:[String(draft.year)],req:1},{n:'date',l:'Enumeration / visit date',t:'date',req:1},{n:'intakeMethod',l:'Census source',t:'select',o:W.censusMethods,req:1},{n:'sourceReference',l:'Paper form or source reference'},{n:'household',l:'Link existing household (if known)',t:'select',o:hhChoices,span:'all'},{n:'dwelling',l:'Link dwelling (if known)',t:'select',o:dwellChoices,span:'all'}],{...draft,year:String(draft.year),household:hhChoices.find(x=>H.chosen(x)===draft.household),dwelling:dwellChoices.find(x=>H.chosen(x)===draft.dwelling)},'v_')+'</div><button class="btn sm" id="loadHousehold">Use household address and members</button>')+H.section('Household address','<div class="grid-form">'+H.fields(addrFields,draft.address,'a_')+'</div>')+
      '<h2>Household members</h2>'+draft.members.map((r,i)=>'<section class="workflow-member"><div class="workflow-actions"><h3>Member '+(i+1)+'</h3>'+ (i?'<button class="btn sm" data-remove="'+i+'">Remove member</button>':'')+'</div>'+H.form(memberGroups(i),W.withSeniorAge(r,draft.date),'m'+i+'_')+'</section>').join('')+'<button class="btn" id="add">+ Add household member</button>'+'<p class="muted">Complete a new housing report, or leave the section blank when using an existing household link.</p>'+H.form(housingGroups,draft.housing,'h_');
      const refDate=()=>({ageReferenceDate:f.querySelector('[name=v_date]').value});
      const refreshMembers=draft.members.map((_,i)=>H.conditional(f,memberFields,'m'+i+'_',refDate));
      H.conditional(f,housingFields,'h_');
      const ages=()=>{
        const date=f.querySelector('[name="v_date"]').value;
        refreshMembers.forEach(refresh=>refresh());
        draft.members.forEach((_,i)=>{
          const dob=f.querySelector('[name="m'+i+'_dob"]').value;
          const classification=W.seniorAgeStatus(dob,date);
          f.querySelector('#age'+i).textContent=classification?W.age(dob,date):'?';
          const status=f.querySelector('[name="m'+i+'_seniorAgeStatus"]');
          if(status.value!==classification){
            status.value=classification;
            status.dispatchEvent(new Event('change',{bubbles:true}));
          }
        });
      };
      f.addEventListener('change',event=>{if(event.target.name==='v_date'||event.target.name.endsWith('_dob')) ages();});
      f.oninput=event=>{if(event.target.name==='v_date'||event.target.name.endsWith('_dob')) ages();};ages();
      f.querySelector('#add').onclick=()=>{capture();draft.members.push({});draw();};
      f.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{capture();draft.members.splice(+b.dataset.remove,1);draw();});
      f.querySelector('#loadHousehold').onclick=()=>{capture();const h=D.households.find(h=>h.id===draft.household);if(!h){H.issue(m.el,'Select an existing household.');return;}
        if(draft.members.some(r=>r.first||r.last)&&!confirm('Replace the current member inputs with the linked household members?'))return;
        draft.address={...draft.address,purok:h.purok,house:h.house,street:h.street};draft.members=h.members.map(id=>U.byId[id]).filter(Boolean).map(r=>Object.fromEntries(memberFields.filter(W.canField).map(f=>[f.n,W.fromRecord(r)[f.n]??''])));if(!draft.members.length)draft.members=[{}];draw();};
      X.paint();
    }
    for(const [id,submit] of [['draft',false],['submit',true]])m.$('#'+id).onclick=()=>{try{capture();W.saveVisit(draft,submit);m.close();year=draft.year;revision=undefined;render();X.toast(submit?'Census submitted':'Draft saved',submit?'Each resident must be reviewed.':'');}catch(err){H.issue(m.el,err);}};
    draw();
  }

  function checkEligibility(item,visit){
    formDialog('Review Census eligibility',
      '<p>Confirm that the verified resident lived in the reported purok on the Census reference date. Use the applicable source and dates.</p>'+
      H.kv([['Source reference',item.id],['Collection channel',visit.censusReceipt.channel],
        ['Original visit or submission date',visit.censusReceipt.enumeratedOn]])+'<div class="grid-form">'+
      H.fields([{n:'effectiveDate',l:'Effective residency date',t:'date',req:1},
        {n:'residentConfirmed',l:'The verified resident meets the reference-date eligibility requirements.',t:'check'},
        {n:'reason',l:'Eligibility evidence or source reference',t:'textarea',req:1}],{effectiveDate:item.values.since})+'</div>',
      'Confirm Census inclusion',values=>{
        W.confirmCensusEligibility(item.id,values);
      });
  }

  const canPrint=()=>X.can('census')&&X.can('census-report');

  function mountHistoricalListing(root,cycleId,selectedRevision) {
    if(!canPrint())return;
    const disclosure=document.createElement('details');
    disclosure.className='workflow-member';
    const summary=document.createElement('summary');
    summary.textContent='Census resident listing';
    const tableRoot=document.createElement('div');
    disclosure.append(summary,tableRoot);
    root.after(disclosure);
    disclosure.addEventListener('toggle',()=>{
      if(!disclosure.open||tableRoot.hasChildNodes())return;
      const result=W.censusPrintData(cycleId,selectedRevision);
      const cols=[{k:'id',l:'Resident ID'},{k:'name',l:'Name at source'},{k:'age',l:'Age at reference date'},
        {k:'purok',l:'Reference-date purok'},{k:'household',l:'Household ID'},{k:'dwelling',l:'Dwelling ID'},
        {k:'visit',l:'Source visit'},{k:'request',l:'Submission'}];
      const rows=result.households.flatMap(group=>group.members.map(member=>({...member,household:group.household})));
      const table=X.table(tableRoot,{rows,cols,sort:'name',puroks:D.PUROKS,keys:['id','name','household','dwelling','visit','request'],
        tools:H.listingButtons(),filters:[{k:'purok',l:'Reference-date purok',o:D.PUROKS}]});
      H.bindListing(tableRoot,table,{title:'Census resident listing',filename:'bims-census-roster-'+result.year+'-'+(result.revision||'working'),
        allowed:canPrint,metadata:[['Cycle',result.year],['Roster',result.label],['Reference date',result.referenceDate]],
        columns:cols.map(col=>col.l),row:row=>cols.map(col=>row[col.k])});
    });
  }

  function openHouseholdPrint(cycleId,selectedRevision) {
    if(!canPrint())return;
    try{
      const result=W.censusPrintData(cycleId,selectedRevision);
      if(!result.households.length){X.toast('No printable Census households','The selected roster has no included members.');return;}
      const labels=Object.fromEntries(result.households.map(group=>[group.key,group.household||(group.members[0].visit?'Unlinked source '+group.members[0].visit:'Unlinked resident '+group.members[0].id)]));
      const picker=X.modal({title:'Choose Census household',sub:result.label,
        body:H.fields([{n:'group',l:'Household or unlinked source',t:'select',o:Object.keys(labels),labels,req:1}],{group:result.households[0].key}),
        foot:'<button class="btn primary" type="button" data-household-print>View printable record</button>'});
      picker.$('[data-household-print]').onclick=()=>{
        if(!canPrint())return;
        const group=result.households.find(item=>item.key===picker.$('[name=group]').value);
        if(!group)return;
        picker.close();
        H.openPrintable({
          title:'Household Census record', filename:'bims-census-'+result.year+'-'+(result.revision||'working'),
          landscape:true,
          metadata:[['Cycle',result.year],['Roster',result.label],['Cycle status',result.status],
            ['Reference date',result.referenceDate],['Household or source',labels[group.key]],['Included members',group.members.length]],
          note:'Names and relationships come from original source submissions. Age, purok and dwelling links come from the selected Census roster.',
          sections:[{title:'Included household members',columns:['Resident ID','Name at source','Relationship at source','Age at reference date','Purok','Dwelling ID','Source visit','Submission'],
            widths:[1.2,1.5,1,.7,.7,1.1,1.4,1.4],
            rows:group.members.map(m=>[m.id,m.name,m.relation,m.age,m.purok,m.dwelling,m.visit,m.request])}]
        },canPrint);
      };
    }catch(error){X.toast('Census record unavailable',error.message);}
  }

  function printSource(v,cycle) {
    if(!canPrint())return;
    H.openPrintable({
      title:'Original Census source visit',filename:'bims-census-source-'+v.id,landscape:true,
      metadata:[['Source reference',v.id],['Status',v.status],['Visit date',v.date],['Intake',v.collection||'Staff census'],
        ['Cycle',cycle?.year],['Household ID at source',v.household],['Dwelling ID at source',v.dwelling]],
      note:'Original visit answers. Inclusion and corrections are recorded separately in the selected Census revision.',
      sections:[{title:'Reported address and housing',fields:[['Purok',v.address?.purok],['Street or sitio',v.address?.street],
        ['Landmark',v.address?.addressNote],['Type',v.housing?.construction],['Condition',v.housing?.condition],['Tenure',v.housing?.tenure]]},
        {title:'Reported members',columns:['Name at source','Relationship','Age at visit','Civil status'],
          rows:(v.members||[]).map(m=>[[m.first,m.middle,m.last,m.suffix].filter(Boolean).join(' '),m.relation,W.seniorAgeStatus(m.dob,v.date)?W.age(m.dob,v.date):'',m.civil])}]
    },canPrint);
  }
  function view(v){
    const state=W.read();
    const cycle=W.censusCycles(state).find(row=>row.id===v.censusReceipt?.cycleId||row.year===v.year);
    const requestIndex=new Map(state.requests.map(item=>[item.id,item]));
    const decisions=new Map(state.censusLedger.filter(event=>event.cycleId===cycle?.id&&event.requestId).map(event=>[event.requestId,event.action]));
    const memberViewFields = [...W.censusPersonFields,{n:'relation',l:'Relationship'}];
    const publicSource=W.isPublicRegistration(v);
    const eligible=W.censusPermission('review')&&v.censusReceipt&&['Open','Under Review'].includes(cycle?.status);
    const members=(v.members||[]).map((member,index)=>{
      const item=requestIndex.get(v.memberIds?.[index]);
      const reviewed=decisions.get(item?.id);
      const links=item?'<div class="workflow-actions">'+X.badge(item.status)+
        (X.can('submissions')?'<a class="btn sm" href="submissions.html#'+encodeURIComponent(item.id)+'">Open member review</a>':'')+
        (eligible&&item.status==='Approved'&&!reviewed
          ?'<button type="button" class="btn sm" data-eligibility="'+X.esc(item.id)+'">Review Census eligibility</button>':'')+
        (reviewed?'<span class="badge">'+H.value(reviewed)+'</span>':'')+'</div>':'';
      return H.section('Member '+(index+1),H.kv([
        ['Age at visit',W.seniorAgeStatus(member.dob,v.date)?W.age(member.dob,v.date):''],
        ...(publicSource?W.onlinePersonFields:memberViewFields).filter(W.canField).map(f=>[f.l,W.displayField(f,member)])
      ])+links);
    }).join('');
    const m=X.modal({title:cycle?'Census '+cycle.year+' source':'Registration source',sub:H.value(v.id),size:'lg',
      body:'<div class="workflow-stack">'+X.badge(v.status)+H.kv([['Source',v.collection||'Staff census'],
        ['Intake method',v.intakeMethod],['Visit / submission date',v.date],['Encoding timestamp',v.encodedAt],
        ['Received timestamp',v.receivedAt],['Household ID',v.household],['Dwelling ID',v.dwelling],
        ['Source reference',v.sourceReference]])+
        H.details([['Address',W.onlineAddressFields]],v.address||{})+members+
        H.details(publicSource?W.onlineHousingGroups:W.housingGroups,v.housing||{})+'</div>',
      foot:'<button class="btn" data-close>Close</button>'+(canPrint()?'<button type="button" class="btn" data-source-print>View printable source</button>':'')});
    m.$('[data-source-print]')?.addEventListener('click',()=>printSource(v,cycle));
    m.el.addEventListener('click',event=>{
      const id=event.target.closest('[data-eligibility]')?.dataset.eligibility;
      if(id){m.close();checkEligibility(requestIndex.get(id),v);}
    });
  }
  document.querySelector('#newYear')?.addEventListener('click',()=>manage());
  document.querySelector('#newVisit')?.addEventListener('click',()=>encode());
  render();
  const hash=decodeURIComponent(location.hash.slice(1));
  const v=W.read().visits.find(visit=>visit.id===hash);
  if(v){
    const cycle=W.censusCycles().find(row=>row.id===v.censusReceipt?.cycleId||row.year===v.year);
    if(cycle)year=cycle.year;
    render();
    if(v.status==='Draft'&&cycle?.status==='Open'&&W.censusPermission('edit'))encode(v);
    else view(v);
  }
})();

