(function(){
  const {ui:X,data:D,residentWorkflow:W}=BIMS;
  const page=X.shell({page:'puroks',title:'Puroks',crumbs:['Community Records','Puroks']});
  if(!page)return;
  const workspace=W.read(), census=W.latestCensusReport(workspace);
  page.innerHTML='<section class="stats">'+X.stat({l:'Configured puroks',v:D.PUROKS.length,i:'map-pin',link:{page:'puroks',fragment:'table'}})+'</section>'+(census?'<p class="muted">Census '+census.year+' \u00b7 '+X.esc(census.label)+' \u00b7 Reference date '+X.esc(census.referenceDate)+'</p>':'')+'<section class="panel readable-table purok-statistics'+(census?' with-census':'')+'" id="table"></section>';
  const summary=W.voterSummary(undefined,'',undefined,{ageEvidence:false});
  const {byPurok}=summary,showVoters=W.canDiscloseVoterCounts(X.can,summary);
  page.querySelector('#table').insertAdjacentHTML('beforebegin','<p class="small muted">'+
    (showVoters?'Voter figures use reported registration status.':'Reported voter figures are withheld for privacy.')+'</p>');
  const states = Object.entries(W.voterLabels);
  const pending = workspace.requests.filter(request=>request.status==='Pending Review');
  const rows = D.PUROKS.map(purok=>({
    purok, ...(showVoters?byPurok[purok]:{}), residents:Object.values(byPurok[purok]).reduce((sum,count)=>sum+count,0),
    households:D.households.filter(h=>h.purok===purok).length,
    dwellings:D.properties.filter(d=>d.purok===purok).length,
    pending:pending.filter(request=>request.values.purok===purok).length,
    censusResidents:census?.byPurok[purok].residents,censusHouseholds:census?.byPurok[purok].households
  }));
  const voterHeadings = {
    registered_local:'Registered locally', registered_elsewhere:'Registered elsewhere',
    not_registered:'Not registered', unknown:'Status unknown',
    registered_location_unknown:'Registration location unknown', not_disclosed:'Not disclosed'
  };
  X.table(page.querySelector('#table'),{rows,keys:['purok'],pageSize:19,keepColumns:true,
    scrollLabel:'Purok statistics table',cols:[
    {k:'purok',l:'Purok',lead:true},{k:'residents',l:'Current verified residents'},
    {k:'households',l:'Households'},{k:'dwellings',l:'Dwellings'},{k:'pending',l:'Pending submissions'},
    ...(census?[{k:'censusResidents',l:'Census residents'},{k:'censusHouseholds',l:'Linked Census households',heading:'Census households'}]:[]),
    ...(showVoters?states.map(([k,label])=>({k,l:'Reported: '+label,heading:voterHeadings[k]})):[])
  ].map(column=>column.k==='purok'?column:{...column,cls:'r'})});
})();

