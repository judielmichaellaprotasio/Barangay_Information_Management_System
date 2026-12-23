/* Reports & Analytics — Module 15 */
(function () {
  const { ui: X, data: D, util: U, residentWorkflow: W, workspaceUI: H, docFlow:F } = BIMS;
  const page = X.shell({ page: "reports", title: "Reports", crumbs: ["Census & Services", "Reports"], sub: "Aggregated figures for planning. Sensitive fields (religion, tribal affiliation, gender identity, PWD details) never appear in unrestricted reports.", actions: `<button class="btn" id="copyBtn">${X.icon("copy")}Copy summary</button><button class="btn" id="printBtn">${X.icon("printer")}Print</button><button class="btn primary" id="exportBtn">${X.icon("file-down")}Export PDF</button>` });
  if (!page) return;
  const params=new URLSearchParams(location.search);
  const requestedPurok=window.BIMS_CONFIG.purokCode(params.get("purok"));
  let filterPurok=params.has("section")&&D.PUROKS.includes(requestedPurok)?requestedPurok:"", censusCycle=params.get("cycle"), censusRevision=params.get("revision")||undefined;
  const inPurok=rows=>rows.filter(row=>!filterPurok||row.purok===filterPurok);
  const recorded=value=>String(value??'').trim()||'Not recorded';
  let A,households,dwellings,population,selectedCensusReport;
  let serviceFilters={};
  const canReportDocuments=()=>X.can('reports')&&X.can('doc-report');
  const TABS = { pop: "Population", voters: "Voters", housing: "Households & dwellings", live: "Farmers", business: "Businesses", ...(canReportDocuments()?{svc:"Services"}:{}), ...(X.can("sensitive")&&X.can("residents")?{income:"Income summaries"}:{}), ...(X.can("census-report") ? {census:"Census Summary", cform:"Current Household Forms"} : {}) };

  const initialTab=Object.hasOwn(TABS,params.get("section"))?params.get("section"):"pop";
  page.innerHTML = `
  <div class="notice gold" style="margin-bottom:16px">${X.icon("info")}<span>Workspace figures are for internal review. Official barangay statistics are unavailable.</span></div>
  <section class="panel"><div class="tabs section-tabs" id="rt" role="group" aria-label="Report sections">${Object.entries(TABS).map(([k, v]) => `<button type="button" data-r="${k}" aria-pressed="${k===initialTab}">${v}</button>`).join("")}</div>
  <div class="toolbar" id="reportPurokToolbar"><select class="input" aria-label="Purok" id="reportPurok"><option value="">All puroks</option>${D.PUROKS.map((p) => `<option value="${X.esc(p)}"${p===filterPurok?" selected":""}>${X.esc(X.shortPurok(p))}</option>`).join("")}</select></div>
  <div class="panel-b" id="rb"></div></section>`;

  const charts = [];
  const bar = (id, labels, sets, horiz) => charts.push(X.chart(document.getElementById(id), { type: "bar", data: { labels, datasets: sets.map((s, i) => ({ borderRadius: 6, maxBarThickness: 34, backgroundColor: () => [X.C.navy, X.C.amber, X.C.steel][i] || X.PALETTE[i], ...s })) }, options: { indexAxis: horiz ? "y" : "x", plugins: { legend: { display: sets.length > 1, position: "top", align: "end" } }, scales: { x: { grid: { display: !!horiz }, beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: !horiz }, beginAtZero: true, ticks: { precision: 0 } } } } }));
  const donut = (id, obj) => charts.push(X.chart(document.getElementById(id), { type: "doughnut", data: { labels: Object.keys(obj), datasets: [{ data: Object.values(obj), backgroundColor: X.PALETTE, borderWidth: 2, borderColor: () => X.C.panel }] }, options: { cutout: "62%", plugins: { legend: { position: "bottom" } } } }));
  const box = (t, p, id, sm) => `<div class="panel" style="box-shadow:none"><div class="panel-h"><div><h3>${t}</h3>${p ? `<p>${p}</p>` : ""}</div></div><div class="panel-b"><div class="chart-box${sm ? " sm" : ""}"><canvas id="${id}"></canvas></div></div></div>`;
  const ord = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k]).map((k) => [k, obj[k]]));
  const limitedDisclosure=()=>!(X.can('sensitive')&&X.can('residents'));
  const disclose=(counts,purok)=>!limitedDisclosure()||
    (!purok&&Object.values(counts).every(count=>count===0||count>=5));
  const ageCounts=model=>W.populationAgeLabels.map((label,i)=>[label,model.groups[i]]);

  const R = {
    pop() {
      const {groups,byPurok:grouped}=population;
      const ages=A.map(r=>r.age).filter(Number.isFinite).sort((a,b)=>a-b);
      const mid=Math.floor(ages.length/2);
      const median=ages.length?(ages.length%2?ages[mid]:(ages[mid-1]+ages[mid])/2):'Not recorded';
      const sex=X.countBy(A,r=>r.sex==='Male'||r.sex==='Female'?r.sex:'Other recorded values or not recorded');
      const civil=X.countBy(A,r=>recorded(r.civil));
      const education=X.countBy(A.filter(r=>r.age>=18),r=>recorded(r.education));
      const employment=X.countBy(A,r=>recorded(r.employment));
      const sexShown=disclose(sex,filterPurok);
      const civicCharts=[['Civil status','','c3',civil],['Educational attainment','Residents 18+','c4',education],['Employment status','','c5',employment]];
      const withheld=civicCharts.some(([, , , counts])=>!disclose(counts,filterPurok))||!sexShown;
      return [`<div class="notice"><span>Current verified residents as of ${X.esc(population.asOf)}.${withheld?' Some demographic figures are withheld for privacy.':''}</span></div>
      <div class="stats" style="margin-bottom:20px">${X.stat({ l: "Current verified population", v: A.length, i: "users",link:{page:"residents",query:{scope:"Current verified",purok:filterPurok},fragment:"lists"} })}
      ${ageCounts(population).map(([label,v])=>X.stat({l:label,v,i:"users"})).join("")}
      ${X.stat({l:"Adults 18+ (includes seniors)",v:groups[1]+groups[2],i:"users"})}
      ${X.stat({l:"Median age (known ages)",v:median,i:"cake",tone:"green"})}
      ${sexShown?['Male','Female','Other recorded values or not recorded'].map(l=>X.stat({l,v:sex[l]||0,i:"user"})).join(""):""}</div>
      <div class="grid g-2">${box("Population by purok", "", "c1")}${box("Age distribution", "All current verified residents", "c2")}
      ${civicCharts.map(([title,note,id,counts])=>disclose(counts,filterPurok)?box(title,note,id,1):"").join("")}
      ${box("Special population", "Aggregated", "c6", 1)}</div>`, () => {
        bar("c1", [...grouped.keys()].map(p=>D.PUROKS.includes(p)?X.shortPurok(p):p), [{ label: "Residents", data: [...grouped.values()] }]);
        bar("c2", W.populationAgeLabels, [{ label: "Residents", data: groups }]);
        if(disclose(civil,filterPurok))donut("c3",civil);
        if(disclose(education,filterPurok))bar("c4",Object.keys(education),[{label:"Residents",data:Object.values(education)}],true);
        if(disclose(employment,filterPurok))donut("c5",employment);
        bar("c6", ["Senior citizens"], [{ label: "Residents", data: [groups[2]], backgroundColor: () => X.C.amber }]);
      }];
    },
    voters(asOf) {
      const {counts,byPurok,entries} = W.voterSummary(D.residents,filterPurok,asOf,{ageEvidence:X.can('review-resident')});
      if(!W.canDiscloseVoterCounts(X.can,{counts,byPurok},Boolean(filterPurok))){
        return ['<div class="notice"><span>Recorded voter registration figures are withheld for privacy.</span></div>',()=>{}];
      }
      const classes = Object.entries(W.voterLabels);
      const puroks = Object.keys(byPurok);
      return [`<div class="notice" style="margin-bottom:20px">${X.icon("info")}<span>Reported registration of verified residents by home purok. Official voter eligibility requires separate verification.${X.can('review-resident')&&entries.some(row=>row.ageReview)?' Some recorded claims require age evidence review.':''}</span></div>
      <div class="stats" id="reportVoterCounts" style="margin-bottom:20px">${classes.map(([key,label])=>`<div data-voter-class="${key}">${X.stat({l:label,v:counts[key],i:"vote",link:{page:"residents",query:{view:"directory",category:"voters",detail:key,purok:filterPurok},fragment:"lists"}})}</div>`).join("")}</div>
      <div class="grid g-2">${box("Reported voter registration by purok", "Home purok", "v1")}${box("Reported voter registration", "Verified residents", "v2")}</div>`, () => {
        bar("v1", puroks.map(p=>D.PUROKS.includes(p)?X.shortPurok(p):p), classes.map(([key,label])=>({label,data:puroks.map(p=>byPurok[p][key])})));
        donut("v2", Object.fromEntries(classes.map(([key,label])=>[label,counts[key]])));
      }];
    },
    housing() {
      const occupancies = W.currentOccupancies(W.read().occupancies,households,dwellings);
      const current=inPurok(W.verifiedResidents(D.residents));
      const rental=W.renterSummary(current,occupancies);
      const showRental=X.can('properties')&&disclose({rented:rental.residentRenters,other:current.length-rental.residentRenters},filterPurok);
      return [`${showRental?'<div class="stats">'+X.stat({l:'Current residents in rented households',v:rental.residentRenters})+
        X.stat({l:'Rented household occupancies',v:rental.rentedOccupancies})+'</div>':''}<div class="grid g-2">${box("Occupancy", occupancies.length + " current household occupancies", "h1", 1)}${box("Construction type", "", "h2", 1)}${box("General house condition", "", "h3", 1)}${box("Household size", "Members per household", "h4", 1)}</div>`, () => {
        donut("h1", X.countBy(occupancies, "tenure"));
        const c = X.countBy(dwellings, "construction"); bar("h2", Object.keys(c), [{ label: "Dwellings", data: Object.values(c) }], true);
        const k = ["Good Condition", "Needs Minor Repair", "Needs Major Repair", "Poor Condition", "Unsafe / Needs Inspection"], cc = X.countBy(dwellings, "condition");
        bar("h3", k.map((x) => x.replace(" Condition", "").replace(" / Needs Inspection", "")), [{ label: "Properties", data: k.map((x) => cc[x] || 0), backgroundColor: ({dataIndex}) => [X.C.green, X.C.amber, X.C.orange, X.C.rust, X.C.deep][dataIndex] }]);
        const s = X.countBy(households, "size"); bar("h4", Object.keys(s).map((x) => x + (x === "1" ? " member" : " members")), [{ label: "Households", data: Object.values(s) }]);
      }];
    },
    live() {
      const farmers = A.filter(W.isFarmer);
      const puroks = filterPurok ? [filterPurok] : D.PUROKS;
      const list = X.can("residents") ? '<div class="panel workflow-list" id="farmerList"></div>' : '';
      return [`<div class="workflow-stack">
        <div class="stats">${X.stat({l:"Verified farmers",v:farmers.length,i:"sprout",tone:"green",link:{page:"residents",query:{view:"directory",category:"farmers",purok:filterPurok},fragment:"lists"}})}</div>
        ${box("Farmers by Purok", "By verified resident address", "farmerChart")}
        <div class="panel" id="farmerCounts"></div>
        <div class="panel"><div class="panel-h"><div><h3>Farmers by farming type</h3><p>A resident can appear in more than one type. The verified farmers total counts each resident once.</p></div>
          ${X.can("residents") ? '<a class="btn" href="residents.html?view=directory&category=farmers'+(filterPurok?'&purok='+encodeURIComponent(filterPurok):'')+'">Filter Farmers Directory</a>' : ''}</div>
          <div id="farmTypeCounts"></div></div>
        ${list}
      </div>`, () => {
        const rows = puroks.map(purok => ({purok, count: farmers.filter(r => r.purok === purok).length}));
        bar("farmerChart", rows.map(r => X.shortPurok(r.purok)), [{label:"Farmers", data:rows.map(r => r.count), backgroundColor:()=>X.C.green}]);
        X.table(document.getElementById("farmerCounts"), {rows, search:false, pageSize:D.PUROKS.length,
          cols:[{k:"purok",l:"Purok",lead:true},{k:"count",l:"Farmers"}]});
        const types = farmers.map(W.farmProfile).map(profile=>profile.types);
        X.table(document.getElementById("farmTypeCounts"), {rows:[
          ...W.farmingTypes.map(type=>({type,count:types.filter(choices=>choices.includes(type)).length})),
          {type:"Unspecified",count:types.filter(choices=>!choices.length).length}
        ],search:false,cols:[{k:"type",l:"Farming type",lead:true},{k:"count",l:"Verified farmers"}]});
        if (X.can("residents")) {
          X.table(document.getElementById("farmerList"), {rows:farmers.filter(r=>X.canIdentifyResident(r,false,population?.asOf)), keys:["first","last","occupation","purok"], ph:"Search farmers", sort:"last",
            cols:[
              {k:"last",l:"Resident",lead:true,r:r=>H.residentLink(r)},
              {k:"purok",l:"Home purok"},
              {k:"occupation",l:"Primary occupation"},{k:"types",l:"Farming types",sort:false,r:r=>H.value(W.farmProfile(r).types.join(", "))}
            ]});
        }
      }];
    },
    business() {
      const records = D.businesses.filter(b => W.isLocalEstablishment(b) && (!filterPurok || b.purok === filterPurok));
      const puroks = filterPurok ? [filterPurok] : D.PUROKS;
      const registry = X.can("businesses") ? '<a class="btn" href="businesses.html' + (filterPurok ? '?purok=' + encodeURIComponent(filterPurok) : '') + '">Open Business Registry</a>' : '';
      return [`<div class="workflow-stack">
        <div class="stats">
          ${X.stat({l:"Local establishments",v:records.length,i:"store",link:{page:"businesses",query:{purok:filterPurok,scope:"Local establishments"},fragment:"businessTable"}})}
          ${W.businessStatuses.map(status => X.stat({l:status,v:records.filter(b=>b.status===status).length,i:"store",link:{page:"businesses",query:{status,purok:filterPurok,scope:"Local establishments"},fragment:"businessTable"}})).join("")}
        </div>
        ${registry ? `<div class="workflow-actions">${registry}</div>` : ""}
        ${box("Local establishments by purok", "By establishment location", "businessChart")}
        <div class="panel" id="businessCounts"></div>
      </div>`, () => {
        const rows = puroks.map(purok => {
          const local = records.filter(b => b.purok === purok);
          return {purok, total:local.length, operating:local.filter(b => b.status === "Operating").length};
        });
        bar("businessChart", rows.map(r => X.shortPurok(r.purok)), [{label:"Businesses",data:rows.map(r => r.total),backgroundColor:()=>X.C.navy}]);
        X.table(document.getElementById("businessCounts"), {rows,search:false,pageSize:D.PUROKS.length,
          cols:[{k:"purok",l:"Business purok",lead:true},{k:"total",l:"Total"},{k:"operating",l:"Operating"}]});
      }];
    },

    svc(asOf) {
      if(!canReportDocuments())return ['<p>Document reporting permission is required.</p>',()=>{}];
      const documents=inPurok(D.documents),totals=F.summarize(documents,{...serviceFilters,asOf});
      const types=[...new Set([...F.catalog(W.read()).map(type=>type.name),...documents.map(row=>row.type)])];
      const filters=[{n:'from',l:'From date',t:'date'},{n:'to',l:'To date',t:'date'},
        {n:'month',l:'Month (YYYY-MM)',ph:'2027-01'},{n:'year',l:'Year (YYYY)',ph:'2027'},
        {n:'type',l:'Document type',t:'select',o:types},{n:'status',l:'Request status',t:'select',o:F.STATUSES},
        {n:'source',l:'Request source',t:'select',o:['Online','Walk-in']}];
      const period=[serviceFilters.from&&('From '+serviceFilters.from),serviceFilters.to&&('To '+serviceFilters.to),
        serviceFilters.month,serviceFilters.year,serviceFilters.type,serviceFilters.status,serviceFilters.source].filter(Boolean).join(' · ')||'All dates and document types';
      return ['<form id="service-filters" class="form-section"><div class="grid-form">'+H.fields(filters,serviceFilters)+
        '</div><div class="workflow-actions"><button class="btn primary">Apply document filters</button>'+
        '<button type="button" class="btn" data-clear-services>Clear document filters</button></div><p class="workflow-issue" data-issue role="alert"></p></form>'+
        '<p class="notice"><span>'+X.esc(period)+' · Requests use submission dates. Issuance, release and other transactions use their event dates.</span></p>'+
        '<section class="stats">'+Object.entries(F.reportLabels).map(([key,label])=>X.stat({l:label,
          v:key==='fees'?'PHP '+totals[key].toFixed(2):totals[key],i:'file-text'})).join('')+'</section>'+
        '<div class="grid g-2">'+box('Document requests by type','','s1')+box('Current request status','','s2')+'</div>',()=>{
        const form=document.getElementById('service-filters');
        form.onsubmit=event=>{
          event.preventDefault();const values=H.extract(form);
          if(values.from&&values.to&&values.from>values.to||values.month&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(values.month)||
              values.year&&!/^\d{4}$/.test(values.year)){
            H.issue(form,Error('Enter a valid date range, year and month.'));return;
          }
          serviceFilters=values;show('svc',asOf);
        };
        form.querySelector('[data-clear-services]').onclick=()=>{serviceFilters={};show('svc',asOf);};
        bar('s1',Object.keys(totals.byType),[{label:'Requests',data:Object.values(totals.byType)}],true);
        donut('s2',totals.byStatus);
      }];
    },

    income() {
      const totals=W.incomeSummary();
      if(!totals)return ['<p>Income reporting permission required.</p>',()=>{}];
      const intro='<p class="notice">Barangay-wide provisional ranges. Small groups are suppressed. Individual and linked household figures are displayed separately for authorized in-app review.</p>';
      return [intro+H.section("Individual annual income",H.kv(totals.individual.map(row=>[row.band,row.range])))+
        H.section("Combined annual household income",H.kv(totals.household.map(row=>[row.band,row.range]))),()=>{}];
    },
    census(asOf) {
      selectedCensusReport=null;
      const state=W.read(),cycles=W.censusCycles(state).sort((a,b)=>b.year-a.year);
      const cycle=censusCycle?cycles.find(row=>row.id===censusCycle):cycles.find(row=>row.versions.length)||cycles[0];
      if(!cycle)return ['<p class="muted">The selected Census cycle is unavailable. <a href="reports.html?section=census">Choose a Census cycle</a>.</p>',()=>{}];
      const working=["Draft","Open","Under Review"].includes(cycle.status);
      if(censusRevision&&!((working&&censusRevision==="working")||cycle.versions.some(version=>String(version.number)===censusRevision))){
        return ['<p class="muted">The selected Census revision is unavailable. <a href="reports.html?section=census">Choose a Census revision</a>.</p>',()=>{}];
      }
      const report=W.censusReport(cycle.id,{revision:censusRevision,purok:filterPurok,state});
      if(!report)return ['<p class="muted">Census reporting permission required.</p>',()=>{}];
      selectedCensusReport=report;
      censusCycle=cycle.id;
      const revisions=[...(working?['working']:[]),...cycle.versions.map(row=>String(row.number))];
      const controls=H.fields([{n:'censusCycle',l:'Census cycle',t:'select',o:cycles.map(row=>row.id),
        labels:Object.fromEntries(cycles.map(row=>[row.id,String(row.year)]))}],{censusCycle:cycle.id})+
        (revisions.length?H.fields([{n:'censusRevision',l:'Census results version',t:'select',o:revisions,labels:
          Object.fromEntries(revisions.map(value=>[value,value==='working'?'Draft (working tally)':'Finalized revision '+value]))}],
          {censusRevision:censusRevision??String(report.revision??'working')}):'');
      const puroks=filterPurok?[filterPurok]:D.PUROKS;
      const label=report.revision?'Finalized revision '+report.revision:report.available?'Draft (working tally)':'Census source unavailable';
      return ['<div class="workflow-actions">'+controls+'</div><div class="notice"><span>Census '+report.year+' \u00b7 '+
        H.value(report.cycleId)+' \u00b7 '+H.value(label)+' \u00b7 Reference date '+H.value(report.referenceDate)+
        ' \u00b7 Purok filter '+H.value(filterPurok?X.shortPurok(filterPurok):'All Puroks')+
        ' \u00b7 Generated on '+H.value(asOf)+' (Asia/Manila)</span></div>'+
        (report.available?'<div class="stats" id="reportCensusCounts">'+X.stat({l:'Census residents',v:report.residents,link:{page:'reports',query:{section:'census',cycle:cycle.id,revision:report.revision||'working',purok:filterPurok},fragment:'cy'}})+
        X.stat({l:'Linked Census households',v:report.households,link:{page:'census',query:{year:cycle.year,revision:report.revision||'working',purok:filterPurok},fragment:'censusPurokTotals'}})+'</div><div class="grid g-2">'+
        box('Census residents by purok','Reference-date residence','cy')+box('Census age groups','Recorded at reference date','cs')+'</div>':''),
        ()=>{
          if(report.available){
            bar('cy',puroks.map(X.shortPurok),[{label:'Census residents',data:puroks.map(name=>report.byPurok[name].residents)}]);
            donut('cs',report.ageGroups);
          }
          const cycleSelect=document.querySelector('[name=censusCycle]');
          cycleSelect.onchange=()=>{censusCycle=cycleSelect.value;censusRevision=undefined;show('census');};
          const revisionSelect=document.querySelector('[name=censusRevision]');
          if(revisionSelect)revisionSelect.onchange=()=>{censusRevision=revisionSelect.value||undefined;show('census');};
        }];
    },
  };

  // The current household form uses the Census Form 2027 field order and the shared printable layout.
  const CF_REL={spouse:['Spouse','Partner'],child:['Child','Adopted Child','Stepchild']};
  const CF_COLUMNS=['Relationship','Last name','First name','Middle name','Birth date','Age','Sex','Civil status',
    'Religion','Educational attainment','Occupation','PhilHealth no.','4Ps Yes','4Ps No','IP','Cellphone #','Tribe','Senior citizen #','Health status'];
  const CF_WIDTHS=[20,18,17,15,21,10,10,13,14,19,21,17,11,11,9,17,13,16,19];
  // Allocate room for the Census values that need to stay together at 9 points.
  const CF_PDF_WIDTHS=[21.25,15,17.6,13.4,12.5,8,12.6,16.75,14.95,20.1,19.7,17.65,7.6,7.6,5.4,25.2,14.95,12.25,16.65];
  const allow=restricted=>W.canField({restricted});
  const lock=(restricted,value)=>allow(restricted)?value:'Restricted';
  const tick=value=>value?'X':'';
  let cfPurok=D.PUROKS.find(purok=>D.households.some(household=>household.purok===purok))||D.PUROKS[0];
  const cfFilename=value=>value.replace(/[^A-Za-z0-9 ._-]/g,'').trim();

  function currentHouseholdForm(household,members,occupancy,asOf,purok){
    const head=members.find(member=>member.id===household.head);
    const spouse=members.find(member=>member!==head&&CF_REL.spouse.includes(member.relation));
    const children=members.filter(member=>member!==head&&CF_REL.child.includes(member.relation));
    const others=members.filter(member=>member!==head&&member!==spouse&&!children.includes(member));
    const rows=[['F. HEAD',head],[spouse?.sex==='Male'?'HUSBAND':'WIFE',spouse],
      ...Array.from({length:Math.max(8,children.length)},(_,index)=>[index?(index+1)+'.':'CHILD: 1.',children[index]]),
      ...(others.length?others.map((member,index)=>[(index?'':'OTHERS: ')+(member.relation||'Other'),member]):[['OTHERS: Relatives']])];
    const program=(value,number)=>value==='Yes'&&number?'Yes ? '+number:value;
    return {
      title:'Current Household Form',landscape:true,
      pdfContinuation:'Current Household Form | '+(household.house||household.id)+' | '+X.shortPurok(purok),
      metadata:[['Record source','Current verified residents and current household occupancy'],
        ['Generated on (Asia/Manila)',asOf],['Selected Purok',X.shortPurok(purok)],
        ['Household number',household.house||household.id],['Household ID',household.id],
        ['Address',[household.house,household.street].filter(Boolean).join(' ')]],
      note:'Census Form 2027 layout for current records. Confidential personnel copy.',
      sections:[
        {title:'Household members',columns:CF_COLUMNS,widths:CF_WIDTHS,pdfWidths:CF_PDF_WIDTHS,
          pdfRowLabel:row=>row[0],rows:rows.map(([relation,member])=>{
          if(!member)return [relation,...CF_COLUMNS.slice(1).map(()=> '—')];
          return [relation,member.last,member.first,member.middle,X.fmtDate(member.dob),member.age,member.sex,member.civil,
            lock('sensitive',member.religion==='Other'?member.religionOther:member.religion),member.education,
            member.occupation==='?'?'':member.occupation,lock('health',member.philhealth),
            lock('sensitive',tick(occupancy.fourPs==='Yes')),lock('sensitive',tick(occupancy.fourPs==='No')),
            lock('sensitive',tick(member.ip==='Yes')),member.contact,
            lock('sensitive',member.tribe==='Other'?member.tribeOther:member.tribe),
            lock('sensitive',member.seniorNumber),lock('health',member.healthStatus||member.healthCondition)]
            .map(value=>value==null||value===''?'—':value);
        })},
        {title:'Housing and facilities',pdfRepeatTitle:true,fields:[['Garbage disposal',occupancy.garbage],['Type of toilet',occupancy.toilet],
          ['Type of house',occupancy.construction==='Other'?occupancy.constructionOther:occupancy.construction],
          ['House status',occupancy.condition],['Drinking water',occupancy.water],['Drainage',occupancy.drainage]]},
        {title:'Household programs',fields:[['Family planning',lock('health',occupancy.familyPlanning)],
          ['4Ps',lock('sensitive',program(occupancy.fourPs,occupancy.fourPsNumber))],
          ['IPs',lock('sensitive',program(occupancy.ips,occupancy.ipsNumber))]]},
        {title:'Acknowledgment',signatures:['Enumerator','Respondent','Date of interview']}
      ]
    };
  }

  R.cform=asOf=>{
    const verified=new Map(W.verifiedResidents(D.residents,asOf).map(resident=>[resident.id,resident]));
    const occupancies=new Map(W.currentOccupancies().map(row=>[row.household,row]));
    const includesResident=(household,resident)=>resident?.household===household.id;
    const canOutput=()=>X.can('reports')&&X.can('census-report');
    return [H.section('Current Household Forms',
      '<p class="muted">Current residents and occupancy ? Generated on '+X.esc(asOf)+' (Asia/Manila). '+
      'For a selected Census cycle or revision, open <a href="census.html#census-complete-forms">Complete Census Forms</a>.</p>')+
      '<div class="cf-tools"><div class="grid-form">'+H.fields([
        {n:'cfP',l:'Purok',t:'select',o:D.PUROKS,v:cfPurok},
        {n:'cfH',l:'Household',t:'select',o:[]}])+'</div>'+
      '<div class="cf-actions"><button class="btn" id="cfPrint1">Print this household</button>'+
      '<button class="btn" id="cfPdf1">PDF this household</button>'+
      '<button class="btn" id="cfPrintAll">Print whole Purok</button>'+
      '<button class="btn primary" id="cfPdfAll">PDF whole Purok</button></div></div><div id="cfView"></div>',()=>{
        const rb=document.getElementById('rb'),select=rb.querySelector('[name=cfH]');
        let rows=[],forms=new Map();
        const current=()=>rows.find(row=>row.household.id===select.value);
        function build(row){
          if(!forms.has(row.household.id))forms.set(row.household.id,currentHouseholdForm(row.household,row.members,
            occupancies.get(row.household.id)||{},asOf,cfPurok));
          return forms.get(row.household.id);
        }
        function draw(){
          const row=current();
          rb.querySelector('#cfView').innerHTML=row?H.printableMarkup(build(row)):
            '<div class="empty">No current verified households in '+X.esc(X.shortPurok(cfPurok))+'.</div>';
          for(const button of rb.querySelectorAll('.cf-actions button'))button.disabled=!row;
        }
        function selectPurok(){
          forms=new Map();
          rows=D.households.filter(household=>household.purok===cfPurok).map(household=>{
            const eligible=[...new Set(household.members||[])].map(id=>verified.get(id)).filter(resident=>includesResident(household,resident));
            const members=W.withCurrentAges(eligible.filter(resident=>X.canIdentifyResident(resident,false,asOf)),asOf).map(W.fromRecord);
            return {household,members};
          }).filter(row=>row.members.length).sort((a,b)=>String(a.household.house||a.household.id)
            .localeCompare(String(b.household.house||b.household.id),undefined,{numeric:true}));
          select.replaceChildren(...rows.map(({household,members})=>new Option(
            (household.house||household.id)+' ? '+(members.find(member=>member.id===household.head)?household.headName:'Household'),household.id)));
          select.dispatchEvent(new Event('bims:sync'));draw();
        }
        rb.onchange=event=>{
          if(event.target.name==='cfP'){cfPurok=event.target.value;selectPurok();}
          if(event.target.name==='cfH')draw();
        };
        async function output(list,pdf,button){
          const authorized=()=>canOutput()&&list.every(row=>row.members.every(member=>X.canIdentifyResident(U.byId[member.id],true,asOf)));
          if(!list.length||!authorized()){X.toast('Export permission is required for this form.');return;}
          const filename=cfFilename('BIMS Current Household Forms '+X.shortPurok(cfPurok)+
            (list.length===1?' '+(list[0].household.house||list[0].household.id):'')+' '+asOf);
          const record=list.length===1?{...build(list[0]),filename}:{landscape:true,filename,
            forms:list.map(row=>({build:()=>build(row)}))};
          button.disabled=true;
          try{
            if(pdf)await H.downloadPrintable(record,authorized);
            else H.printPrintable(record,authorized);
            if(authorized())W.commit(state=>W.log(state,pdf?'Exported current household forms (PDF)':'Printed current household forms',
              list.length+' household(s) ? '+cfPurok,'Current household form output',''));
          }catch(error){X.toast('Could not prepare the household form',error.message,'err');}
          finally{button.disabled=!current();}
        }
        rb.querySelector('#cfPrint1').onclick=event=>output([current()].filter(Boolean),false,event.currentTarget);
        rb.querySelector('#cfPdf1').onclick=event=>output([current()].filter(Boolean),true,event.currentTarget);
        rb.querySelector('#cfPrintAll').onclick=event=>output(rows,false,event.currentTarget);
        rb.querySelector('#cfPdfAll').onclick=event=>output(rows,true,event.currentTarget);
        selectPurok();
    }];
  };

  let current = "pop";
  const show = (k,asOf=W.philippineToday(),model) => {
    current = k;
    population=k==='pop'?(model||W.population(D.residents,asOf,filterPurok)):null;
    A=population?.rows||(k==='live'?inPurok(W.verifiedResidents(D.residents,asOf)):[]);
    households=inPurok(D.households);
    dwellings=inPurok(D.properties);
    const income=k==='income', own=income||k==='cform'; // the census form tab has its own print and PDF buttons
    document.getElementById('reportPurokToolbar').hidden=own;
    for(const id of ['printBtn','exportBtn','copyBtn'])document.getElementById(id).disabled=own;
    charts.splice(0).forEach((c) => c && c.destroy());
    const [html, run] = R[k](asOf);
    const currentScope=k!=='census'&&k!=='cform'?'<p class="small muted" data-current-report-scope>Current records · Generated on '+
      X.esc(asOf)+' (Asia/Manila) · '+X.esc(filterPurok?X.shortPurok(filterPurok):'All Puroks')+'</p>':'';
    document.getElementById('rb').innerHTML=currentScope+html;
    X.paint();run();
  };
  document.getElementById("rt").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; [...b.parentElement.children].forEach(x=>x.setAttribute("aria-pressed",String(x===b))); show(b.dataset.r); });
  document.getElementById("reportPurok").onchange=e=>{
    filterPurok=e.target.value;
    show(current);
  };
  show(initialTab);

  /* ---------- Print & PDF export ----------
     Each section is redrawn in light colours at 2× resolution, its figures and
     charts captured as images, then laid out for paper (print) or a PDF file. */
  const reportDateFormat = new Intl.DateTimeFormat("en-PH", { timeZone:"UTC", month:"long", day:"numeric", year:"numeric" });
  const formatReportDate=asOf=>reportDateFormat.format(new Date(asOf+"T00:00:00Z"));
  const baseScope = X.multi ? `All ${D.BARANGAYS.length} barangays, ${D.BARANGAY.city || "configured area"}` : X.brgyName;
  const scopeLabel = (purok=filterPurok)=>baseScope + (purok?" · "+X.shortPurok(purok):" · All Puroks");
  async function capture(keys,asOf,purok) {
    if(!window.Chart) throw Error("Chart renderer is unavailable.");
    const theme0 = document.documentElement.dataset.theme, back = current, previousPurok=filterPurok;
    const model=keys.includes('pop')?W.population(D.residents,asOf,purok):null;
    const cover = document.createElement("div");
    cover.className = "overlay"; cover.innerHTML = `<div class="panel" style="padding:22px 26px;display:flex;gap:12px;align-items:center">${X.icon("loader-circle", "spin")}<b>Preparing your report…</b></div>`;
    document.body.appendChild(cover); X.paint();
    const anim = Chart.defaults.animation, dpr = Chart.defaults.devicePixelRatio;
    Chart.defaults.animation = false; Chart.defaults.devicePixelRatio = 2.5;
    document.documentElement.dataset.theme = "light"; X.refreshColors();
    const out = [];
    try {
      filterPurok=purok;
      for (const k of keys) {
        show(k,asOf,model);
        await new Promise((r) => setTimeout(r, 60));
        const rb = document.getElementById("rb");
        out.push({
          title: TABS[k],
          scope: rb.querySelector('[data-current-report-scope]')?.textContent||'',
          notice: rb.querySelector(".notice span")?.textContent || "",
          stats: [...rb.querySelectorAll(".stat")].map((s) => ({ l: s.querySelector(".k").textContent.trim(), v: s.querySelector(".v").textContent.trim() })),
          charts: [...rb.querySelectorAll(".panel")].filter((p) => p.querySelector("canvas")).map((p) => { const cv = p.querySelector("canvas"); return { t: p.querySelector("h3")?.textContent || "", p: p.querySelector(".panel-h p")?.textContent || "", img: cv.toDataURL("image/png"), w: cv.width, h: cv.height }; }),
        });
      }
    } finally {
      Chart.defaults.animation = anim; Chart.defaults.devicePixelRatio = dpr;
      if (theme0) document.documentElement.dataset.theme = theme0; else delete document.documentElement.dataset.theme;
      X.refreshColors();
      filterPurok=previousPurok;
      show(back); cover.remove();
    }
    return out;
  }

  async function exportPdf(keys, btn, asOf,purok) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = `${X.icon("loader-circle", "spin")}Building PDF…`; X.paint();
    try {
      const [{ jsPDF }, secs] = await Promise.all([X.loadJsPDF(), capture(keys,asOf,purok)]);
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const W = 210, H = 297, M = 14, NAVY = [20, 83, 45], AMBER = [233, 162, 59], INK = [20, 42, 30], MUTED = [95, 111, 100];
      doc.setProperties({ title: `BIMS report — ${scopeLabel(purok)}`, author: X.meName(), creator: "BIMS" });
      // cover band
      doc.setFillColor(...NAVY); doc.rect(0, 0, W, 42, "F");
      doc.setFillColor(...AMBER); doc.rect(0, 42, W, 2.2, "F");
      doc.setFillColor(...AMBER); doc.circle(W - 26, 21, 9, "F"); doc.setFillColor(...NAVY); doc.circle(W - 26, 21, 7.4, "F"); doc.setFillColor(...AMBER); doc.circle(W - 26, 20.4, 2.6, "F");
      doc.setTextColor(255, 250, 242); doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("Reports & analytics", M, 18);
      doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(211, 230, 216);
      doc.text(`${scopeLabel(purok)}  ·  As of ${formatReportDate(asOf)}  ·  ${keys.length > 1 ? "Full report" : TABS[keys[0]]}`, M, 27);
      doc.text(`Prepared by ${X.me.name ? `${X.me.name} (${X.ROLES[X.role].label})` : `${X.ROLES[X.role].label} account`}`, M, 33.5);
      let y = 54;
      const need = (h) => { if (y + h > H - 16) { doc.addPage(); y = 18; } };
      secs.forEach((s, si) => {
        need(30 + (s.stats.length ? 26 : 0) + 80);
        doc.setTextColor(...INK); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(s.title, M, y);
        doc.setDrawColor(...AMBER); doc.setLineWidth(0.8); doc.line(M, y + 2.5, M + 18, y + 2.5); y += 9;
        for(const note of [s.scope,s.notice].filter(Boolean)){
          doc.setFont("helvetica","italic");doc.setFontSize(9);doc.setTextColor(...MUTED);
          const lines=doc.splitTextToSize(note,W-2*M);need(lines.length*4.4+3);doc.text(lines,M,y);y+=lines.length*4.4+3;
        }
        if (s.stats.length) {
          const n = Math.min(4, s.stats.length), gw = (W - 2 * M - (n - 1) * 4) / n;
          for(let i=0;i<s.stats.length;i+=n){
            need(23);
            s.stats.slice(i,i+n).forEach((st,col)=>{
              const x=M+col*(gw+4);
              doc.setFillColor(248,242,231);doc.setDrawColor(231,222,207);doc.setLineWidth(0.3);
              doc.roundedRect(x,y,gw,20,2.5,2.5,"FD");
              doc.setFont("helvetica","normal");doc.setFontSize(8.5);doc.setTextColor(...MUTED);
              doc.text(doc.splitTextToSize(st.l,gw-8),x+4,y+5);
              doc.setFont("helvetica","bold");doc.setFontSize(14);doc.setTextColor(...INK);doc.text(st.v,x+4,y+16.5);
            });
            y+=23;
          }
          y+=3;
        }
        const cw = (W - 2 * M - 6) / 2;
        for (let i = 0; i < s.charts.length; i += 2) {
          const row = s.charts.slice(i, i + 2);
          const hs = row.map((c) => Math.min(70, (cw - 6) * (c.h / c.w)));
          const rh = Math.max(...hs) + 16;
          need(rh);
          row.forEach((c, j) => {
            const x = M + j * (cw + 6);
            doc.setDrawColor(231, 222, 207); doc.setLineWidth(0.3); doc.roundedRect(x, y, cw, rh - 2, 2.5, 2.5, "S");
            doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(c.t, x + 4, y + 6.5);
            if (c.p) { doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(c.p, x + 4, y + 10.5); }
            const ih = hs[j], iw = ih * (c.w / c.h);
            doc.addImage(c.img, "PNG", x + (cw - iw) / 2, y + 12.5, iw, ih, undefined, "FAST");
          });
          y += rh + 2;
        }
        if (si < secs.length - 1) y += 6;
      });
      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text("Workspace figures for internal review. BIMS.", M, H - 8); doc.text(`Page ${i} of ${pages}`, W - M, H - 8, { align: "right" }); }
      const name = cfFilename(`BIMS Report ${keys.length > 1 ? "Full" : TABS[keys[0]]} ${X.multi ? (D.BARANGAY.city || "area") : X.scope} ${purok?X.shortPurok(purok):'All Puroks'} ${asOf}`).replace(/\s+/g," ");
      await X.saveFile(doc.output("blob"), `${name}.pdf`);
    } catch (e) { X.toast("Couldn't build the PDF", "Check your internet connection and try again.", "err"); }
    finally { btn.disabled = false; btn.innerHTML = old; X.paint(); }
  }

  async function printReport(keys,asOf,purok) {
    const secs = await capture(keys,asOf,purok);
    const sheet = document.createElement("div");
    sheet.id = "printSheet";
    sheet.innerHTML = `<header class="ps-head"><div><h1>Reports &amp; analytics</h1><p>${X.esc(scopeLabel(purok))} · As of ${formatReportDate(asOf)} · Prepared by ${X.esc(X.meName())}</p></div>${X.seal("seal")}</header>
      ${secs.map((s) => `<section class="ps-sec"><h2>${X.esc(s.title)}</h2>${s.notice ? `<p class="ps-note">${X.esc(s.notice)}</p>` : ""}${s.stats.length ? `<div class="ps-stats">${s.stats.map((x) => `<div><span>${X.esc(x.l)}</span><b>${X.esc(x.v)}</b></div>`).join("")}</div>` : ""}<div class="ps-charts">${s.charts.map((c) => `<figure><figcaption><b>${X.esc(c.t)}</b>${c.p ? `<small>${X.esc(c.p)}</small>` : ""}</figcaption><img src="${c.img}" alt="${X.esc(c.t)} chart"></figure>`).join("")}</div></section>`).join("")}
      <footer class="ps-foot">Workspace figures for internal review. BIMS.</footer>`;
    document.body.appendChild(sheet);
    const done = () => { sheet.remove(); removeEventListener("afterprint", done); };
    addEventListener("afterprint", done);
    try { window.print(); } catch {}
    setTimeout(() => { if (document.body.contains(sheet) && !matchMedia("print").matches) { done(); } }, 1500);
    X.toast("Print dialog opened", "If nothing appeared, export a PDF instead and print that file.");
  }

  function outputDialog(mode) {
    if(current==='income'||current==='cform'||!X.can('reports'))return;
    const asOf=W.philippineToday();
    const purok=filterPurok, section=current;
    const m = X.modal({ title: mode === "pdf" ? "Export report as PDF" : "Print report", sub: `${X.esc(scopeLabel())} · as of ${formatReportDate(asOf)}`, size: "sm",
      body: `<div class="grid-form">${X.fields([{ n: "what", l: "What to include", t: "chips", o: [`This section (${TABS[current]})`, "Full report (all sections)"], v: `This section (${TABS[current]})`, span: "all" }])}</div>
      <div class="notice">${X.icon("shield-check")}<span>Reports contain counts only. Names and sensitive fields are never included.</span></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn${mode === "pdf" ? "" : " primary"}" id="doPrint">${X.icon("printer")}Print</button><button class="btn${mode === "pdf" ? " primary" : ""}" id="doPdf">${X.icon("file-down")}Download PDF</button>` });
    const keys = () => (String(X.formData(m.el).what).startsWith("Full") ? Object.keys(TABS).filter(key=>key!=='income'&&key!=='cform') : [section]);
    m.$("#doPdf").onclick = async (e) => { if(!X.can('reports'))return; const k = keys(); await exportPdf(k, e.currentTarget,asOf,purok); m.close(); };
    m.$("#doPrint").onclick = async () => { if(!X.can('reports'))return; const k = keys(); m.close(); try{await printReport(k,asOf,purok);}catch(e){X.toast("Cannot print report",e.message,"err");} };
  }
  document.getElementById("exportBtn").onclick = () => outputDialog("pdf");
  document.getElementById("printBtn").onclick = () => outputDialog("print");
  document.getElementById("copyBtn").onclick = async () => {
    if(!X.can('reports'))return;
    const asOf=W.philippineToday();
    if(current==='svc'){
      if(!canReportDocuments())return;
      const totals=F.summarize(inPurok(D.documents),{...serviceFilters,asOf});
      const scope=Object.values(serviceFilters).filter(Boolean).join(' · ')||'All dates and document types';
      try{
        await navigator.clipboard.writeText(['Document Services · '+scopeLabel(),scope,
          ...Object.entries(F.reportLabels).map(([key,label])=>label+': '+totals[key])].join('\n'));
        X.toast('Document summary copied');
      }catch{X.toast("Couldn't copy","Your browser blocked clipboard access.","err");}
      return;
    }
    if(current==='census'){
      const report=selectedCensusReport;
      if(!X.can('census-report')||!report?.available){X.toast('Census source unavailable');return;}
      const roster=report.revision?'Finalized revision '+report.revision:'Draft (working tally)';
      const summary=['Census Summary · '+scopeLabel(),'Cycle: '+report.cycleId,roster,'Reference date: '+report.referenceDate,
        'Generated on (Asia/Manila): '+asOf,'Census residents: '+report.residents,'Linked Census households: '+report.households,
        ...Object.entries(report.ageGroups).map(([age,total])=>age+': '+total)].join('\n');
      try{await navigator.clipboard.writeText(summary);X.toast('Census summary copied');}
      catch{X.toast("Couldn't copy","Your browser blocked clipboard access.","err");}
      return;
    }
    const model=W.population(D.residents,asOf,filterPurok);
    const { counts,byPurok } = W.voterSummary(D.residents,filterPurok,asOf,{ageEvidence:false});
    const voterLines = W.canDiscloseVoterCounts(X.can,{counts,byPurok},Boolean(filterPurok))?
      Object.entries(W.voterLabels).map(([key,label])=>label+": "+counts[key]).join("\n"):"Withheld for privacy";
    const txt = `${scopeLabel()} — population summary · internal workspace (${formatReportDate(asOf)})\nTotal population: ${model.rows.length}\n${ageCounts(model).map(([label,total])=>label+': '+total).join("\n")}\nAdults 18+ (includes seniors): ${model.groups[1]+model.groups[2]}\nHouseholds: ${households.length}\nReported voter registration (verified residents):\n${voterLines}\nFarmers: ${model.rows.filter(W.isFarmer).length}\nLocal establishments: ${D.businesses.filter(b => W.isLocalEstablishment(b) && (!filterPurok || b.purok === filterPurok)).length}`;
    try { await navigator.clipboard.writeText(txt); X.toast("Summary copied", "Paste it into a memo or message."); } catch { X.toast("Couldn't copy", "Your browser blocked clipboard access.", "err"); }
  };
})();

