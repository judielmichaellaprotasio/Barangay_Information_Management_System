/* Reports & Analytics — Module 15 */
(function () {
  const { ui: X, data: D, util: U, residentWorkflow: W, workspaceUI: H } = BIMS;
  const page = X.shell({ page: "reports", title: "Reports", crumbs: ["Census & Services", "Reports"], sub: "Aggregated figures for planning. Sensitive fields (religion, tribal affiliation, gender identity, PWD details) never appear in unrestricted reports.", actions: `<button class="btn" id="copyBtn">${X.icon("copy")}Copy summary</button><button class="btn" id="printBtn">${X.icon("printer")}Print</button><button class="btn primary" id="exportBtn">${X.icon("file-down")}Export PDF</button>` });
  if (!page) return;
  const params=new URLSearchParams(location.search);
  const requestedPurok=params.get("purok");
  let filterPurok=params.has("section")&&D.PUROKS.includes(requestedPurok)?requestedPurok:"", censusCycle=params.get("cycle"), censusRevision=params.get("revision")||undefined;
  const inPurok=rows=>rows.filter(row=>!filterPurok||row.purok===filterPurok);
  const population = W.verifiedResidents();
  const recorded=value=>String(value??'').trim()||'Not recorded';
  let A=inPurok(population),adults=A.filter(r=>r.age>=18),households=inPurok(D.households),dwellings=inPurok(D.properties),documents=inPurok(D.documents);
  const TABS = { pop: "Population", voters: "Voters", housing: "Households & dwellings", live: "Farmers", business: "Businesses", svc: "Services", ...(X.can("sensitive")&&X.can("residents")?{income:"Income summaries"}:{}), ...(X.can("census-report") ? {census:"Census", cform:"Census form 2027"} : {}) };

  const initialTab=Object.hasOwn(TABS,params.get("section"))?params.get("section"):"pop";
  page.innerHTML = `
  <div class="notice gold" style="margin-bottom:16px">${X.icon("info")}<span>Workspace figures are for internal review. Official barangay statistics are unavailable.</span></div>
  <section class="panel"><div class="tabs" id="rt">${Object.entries(TABS).map(([k, v]) => `<button type="button" data-r="${k}" class="${k===initialTab?"on":""}">${v}</button>`).join("")}</div>
  <div class="toolbar" id="reportPurokToolbar"><select class="input" aria-label="Purok" id="reportPurok"><option value="">All puroks</option>${D.PUROKS.map((p) => `<option${p===filterPurok?" selected":""}>${p}</option>`).join("")}</select></div>
  <div class="panel-b" id="rb"></div></section>`;

  const charts = [];
  const bar = (id, labels, sets, horiz) => charts.push(X.chart(document.getElementById(id), { type: "bar", data: { labels, datasets: sets.map((s, i) => ({ borderRadius: 6, maxBarThickness: 34, backgroundColor: () => [X.C.navy, X.C.amber, X.C.steel][i] || X.PALETTE[i], ...s })) }, options: { indexAxis: horiz ? "y" : "x", plugins: { legend: { display: sets.length > 1, position: "top", align: "end" } }, scales: { x: { grid: { display: !!horiz }, beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: !horiz }, beginAtZero: true, ticks: { precision: 0 } } } } }));
  const donut = (id, obj) => charts.push(X.chart(document.getElementById(id), { type: "doughnut", data: { labels: Object.keys(obj), datasets: [{ data: Object.values(obj), backgroundColor: X.PALETTE, borderWidth: 2, borderColor: () => X.C.panel }] }, options: { cutout: "62%", plugins: { legend: { position: "bottom" } } } }));
  const box = (t, p, id, sm) => `<div class="panel" style="box-shadow:none"><div class="panel-h"><div><h3>${t}</h3>${p ? `<p>${p}</p>` : ""}</div></div><div class="panel-b"><div class="chart-box${sm ? " sm" : ""}"><canvas id="${id}"></canvas></div></div></div>`;
  const ord = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k]).map((k) => [k, obj[k]]));

  const R = {
    pop() {
      const ages=A.map(r=>r.age).filter(Number.isFinite).sort((a,b)=>a-b);
      const mid=Math.floor(ages.length/2);
      const median=ages.length?(ages.length%2?ages[mid]:(ages[mid-1]+ages[mid])/2):'Not recorded';
      const grouped=new Map(D.PUROKS.map(p=>[p,0]));
      for(const resident of A){const p=grouped.has(resident.purok)?resident.purok:'Unspecified';grouped.set(p,(grouped.get(p)||0)+1);}
      const groups = [["0–4", 0, 4], ["5–12", 5, 12], ["13–17", 13, 17], ["18–29", 18, 29], ["30–44", 30, 44], ["45–59", 45, 59], ["60+", 60, 200]];
      return [`<div class="stats" style="margin-bottom:20px">${X.stat({ l: "Current verified population", v: A.length, i: "users",link:{page:"residents",query:{scope:"Current verified",purok:filterPurok},fragment:"lists"} })}${X.stat({ l: "Male", v: A.filter((r) => r.sex === "Male").length, i: "user", tone: "gold",link:{page:"residents",permission:"sensitive",query:{scope:"Current verified",purok:filterPurok,sex:"Male"},fragment:"lists"} })}${X.stat({ l: "Female", v: A.filter((r) => r.sex === "Female").length, i: "user", tone: "red",link:{page:"residents",permission:"sensitive",query:{scope:"Current verified",purok:filterPurok,sex:"Female"},fragment:"lists"} })}${X.stat({ l: "Median age", v: median, i: "cake", tone: "green" })}</div>
      <div class="grid g-2">${box("Population by purok", "", "c1")}${box("Age distribution", "", "c2")}${box("Civil status", "", "c3", 1)}${box("Educational attainment", "Residents 18+", "c4", 1)}${box("Employment status", "", "c5", 1)}${box("Special population", "Aggregated", "c6", 1)}</div>`, () => {
        bar("c1", [...grouped.keys()].map(p=>D.PUROKS.includes(p)?X.shortPurok(p):p), [{ label: "Residents", data: [...grouped.values()] }]);
        bar("c2", groups.map((g) => g[0]), [{ label: "Male", data: groups.map(([, a, b]) => A.filter((r) => r.sex === "Male" && Number.isFinite(r.age) && r.age >= a && r.age <= b).length) }, { label: "Female", data: groups.map(([, a, b]) => A.filter((r) => r.sex === "Female" && Number.isFinite(r.age) && r.age >= a && r.age <= b).length) }]);
        donut("c3", X.countBy(A, r=>recorded(r.civil)));
        const ed = X.countBy(adults, r=>recorded(r.education)); bar("c4", Object.keys(ed), [{ label: "Residents", data: Object.values(ed) }], true);
        donut("c5", X.countBy(A, r=>recorded(r.employment)));
        bar("c6", ["Senior citizens"], [{ label: "Residents", data: [A.filter((r) => W.seniorAgeStatus(r.dob) === 'Yes').length], backgroundColor: () => X.C.amber }]);
      }];
    },
    voters() {
      const {counts,byPurok} = W.voterSummary(D.residents,filterPurok);
      const classes = Object.entries(W.voterLabels);
      const puroks = Object.keys(byPurok);
      return [`<div class="notice" style="margin-bottom:20px">${X.icon("info")}<span>Reported registration of verified residents by home purok. Official voter eligibility requires separate verification.</span></div>
      <div class="stats" id="reportVoterCounts" style="margin-bottom:20px">${classes.map(([key,label])=>`<div data-voter-class="${key}">${X.stat({l:label,v:counts[key],i:"vote",link:{page:"residents",query:{view:"directory",category:"voters",detail:key,purok:filterPurok},fragment:"lists"}})}</div>`).join("")}</div>
      <div class="grid g-2">${box("Reported voter registration by purok", "Home purok", "v1")}${box("Reported voter registration", "Verified residents", "v2")}</div>`, () => {
        bar("v1", puroks.map(p=>D.PUROKS.includes(p)?X.shortPurok(p):p), classes.map(([key,label])=>({label,data:puroks.map(p=>byPurok[p][key])})));
        donut("v2", Object.fromEntries(classes.map(([key,label])=>[label,counts[key]])));
      }];
    },
    housing() {
      const occupancies = W.currentOccupancies(W.read().occupancies,households,dwellings);
      return [`<div class="grid g-2">${box("Occupancy", occupancies.length + " current household occupancies", "h1", 1)}${box("Construction type", "", "h2", 1)}${box("General house condition", "", "h3", 1)}${box("Household size", "Members per household", "h4", 1)}</div>`, () => {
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
        bar("farmerChart", rows.map(r => r.purok), [{label:"Farmers", data:rows.map(r => r.count), backgroundColor:()=>X.C.green}]);
        X.table(document.getElementById("farmerCounts"), {rows, search:false, pageSize:D.PUROKS.length,
          cols:[{k:"purok",l:"Purok",lead:true},{k:"count",l:"Farmers"}]});
        const types = farmers.map(W.farmProfile).map(profile=>profile.types);
        X.table(document.getElementById("farmTypeCounts"), {rows:[
          ...W.farmingTypes.map(type=>({type,count:types.filter(choices=>choices.includes(type)).length})),
          {type:"Unspecified",count:types.filter(choices=>!choices.length).length}
        ],search:false,cols:[{k:"type",l:"Farming type",lead:true},{k:"count",l:"Verified farmers"}]});
        if (X.can("residents")) {
          X.table(document.getElementById("farmerList"), {rows:farmers, keys:["first","last","occupation","purok"], ph:"Search farmers", sort:"last",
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
        bar("businessChart", rows.map(r => r.purok), [{label:"Businesses",data:rows.map(r => r.total),backgroundColor:()=>X.C.navy}]);
        X.table(document.getElementById("businessCounts"), {rows,search:false,pageSize:D.PUROKS.length,
          cols:[{k:"purok",l:"Business purok",lead:true},{k:"total",l:"Total"},{k:"operating",l:"Operating"}]});
      }];
    },
    svc() {
      return [`<div class="grid g-2">${box("Document requests by type", "", "s1")}${box("Request status", "", "s2")}${box("Online vs walk-in", "", "s4", 1)}</div>`, () => {
        const t = X.countBy(documents, "type"); bar("s1", Object.keys(t).map((x) => x.replace("Certificate of ", "Cert. of ").replace("Barangay ", "Brgy. ")), [{ label: "Requests", data: Object.values(t) }], true);
        donut("s2", X.countBy(documents, "status"));
        donut("s4", X.countBy(documents, "channel"));
      }];
    },

    income() {
      const totals=W.incomeSummary();
      if(!totals)return ['<p>Income reporting permission required.</p>',()=>{}];
      const intro='<p class="notice">Barangay-wide provisional ranges. Small groups are suppressed. Individual and linked household figures are displayed separately for authorized in-app review.</p>';
      return [intro+H.section("Individual annual income",H.kv(totals.individual.map(row=>[row.band,row.range])))+
        H.section("Combined annual household income",H.kv(totals.household.map(row=>[row.band,row.range]))),()=>{}];
    },
    census() {
      const state=W.read(),cycles=W.censusCycles(state).sort((a,b)=>b.year-a.year);
      const cycle=cycles.find(row=>row.id===censusCycle)||cycles.find(row=>row.versions.length)||cycles[0];
      if(!cycle)return ['<p class="muted">No Census cycle is configured.</p>',()=>{}];
      const working=["Draft","Open","Under Review"].includes(cycle.status);
      if(!((working&&censusRevision==="working")||cycle.versions.some(version=>String(version.number)===censusRevision))) censusRevision=undefined;
      const report=W.censusReport(cycle.id,{revision:censusRevision,purok:filterPurok,state});
      if(!report)return ['<p class="muted">Census reporting permission required.</p>',()=>{}];
      censusCycle=cycle.id;
      const revisions=[...(working?['working']:[]),...cycle.versions.map(row=>String(row.number))];
      const controls=H.fields([{n:'censusCycle',l:'Census cycle',t:'select',o:cycles.map(row=>row.id),
        labels:Object.fromEntries(cycles.map(row=>[row.id,String(row.year)]))}],{censusCycle:cycle.id})+
        (revisions.length?H.fields([{n:'censusRevision',l:'Census results version',t:'select',o:revisions,labels:
          Object.fromEntries(revisions.map(value=>[value,value==='working'?'Working Census tally':'Finalized revision '+value]))}],
          {censusRevision:censusRevision??String(report.revision??'working')}):'');
      const puroks=filterPurok?[filterPurok]:D.PUROKS;
      return ['<div class="workflow-actions">'+controls+'</div><div class="notice"><span>Census '+report.year+' \u00b7 '+
        H.value(report.label)+' \u00b7 Reference date '+H.value(report.referenceDate)+'</span></div>'+
        (report.available?'<div class="stats" id="reportCensusCounts">'+X.stat({l:'Census residents',v:report.residents,link:{page:'reports',query:{section:'census',cycle:cycle.id,revision:report.revision||'working',purok:filterPurok},fragment:'cy'}})+
        X.stat({l:'Linked Census households',v:report.households,link:{page:'census',query:{year:cycle.year,revision:report.revision||'working',purok:filterPurok},fragment:'censusPurokTotals'}})+'</div><div class="grid g-2">'+
        box('Census residents by purok','Reference-date residence','cy')+box('Census age groups','Recorded at reference date','cs')+'</div>':''),
        ()=>{
          if(report.available){
            bar('cy',puroks,[{label:'Census residents',data:puroks.map(name=>report.byPurok[name].residents)}]);
            donut('cs',report.ageGroups);
          }
          const cycleSelect=document.querySelector('[name=censusCycle]');
          cycleSelect.onchange=()=>{censusCycle=cycleSelect.value;censusRevision=undefined;show('census');};
          const revisionSelect=document.querySelector('[name=censusRevision]');
          if(revisionSelect)revisionSelect.onchange=()=>{censusRevision=revisionSelect.value||undefined;show('census');};
        }];
    },
  };

  /* ---------- Census Form 2027 (Judiel: paper census form layout) ----------
     One page per household in the barangay's paper format, built from the team
     baseline records: residents (W.fromRecord), households and current occupancy
     (housing and facilities). Restricted fields follow the baseline permission
     rules (W.canField): without permission the cell reads "Restricted".
     Every print or PDF is written to the audit log. */
  const CF_REL={spouse:['Spouse','Partner'],child:['Child','Adopted Child','Stepchild']};
  const tick=b=>b?'✓':'';
  const allow=r=>W.canField({restricted:r});
  const lock=(r,v)=>allow(r)?(v??''):'Restricted';
  const cfOcc=h=>W.currentOccupancies().find(o=>o.household===h.id)||{};
  const cfMembers=h=>(h.members||[]).map(id=>U.byId[id]).filter(Boolean).map(r=>W.fromRecord(r));
  const cfRows=h=>{
    const ms=cfMembers(h);
    const head=ms.find(m=>m.id===h.head)||ms.find(m=>/^head$/i.test(m.relation||''))||ms[0];
    const spouse=ms.find(m=>m!==head&&CF_REL.spouse.includes(m.relation));
    const kids=ms.filter(m=>m!==head&&CF_REL.child.includes(m.relation));
    const others=ms.filter(m=>m!==head&&m!==spouse&&!kids.includes(m));
    const rows=[['F. HEAD',head],[spouse&&spouse.sex==='Male'?'HUSBAND':'WIFE',spouse]];
    for(let i=0;i<Math.max(8,kids.length);i++)rows.push([i===0?'CHILD: 1.':(i+1)+'.',kids[i]]);
    if(others.length)others.forEach((o,i)=>rows.push([(i===0?'OTHERS: ':'')+(o.relation||'Other'),o]));else rows.push(['OTHERS: Relatives',null]);
    return rows;
  };
  const CF_COLS=['Last name','First name','Middle name','Birth date','Age','Sex','Civil status','Religion','Educational attainment','Occupation','PhilHealth no.','4Ps Yes','4Ps No','IP','Cellphone #','Tribe','Senior citizen #','Health status'];
  const cfCells=(r,o)=>r?[r.last,r.first,r.middle,X.fmtDate(r.dob),Number.isFinite(r.age)?r.age:'',r.sex,r.civil,lock('sensitive',r.religion==='Other'?r.religionOther:r.religion),r.education,r.occupation==='—'?'':r.occupation,lock('health',r.philhealth),
    allow('sensitive')?tick(o.fourPs==='Yes'):'—',allow('sensitive')?tick(o.fourPs==='No'):'—',allow('sensitive')?tick(r.ip==='Yes'):'—',r.contact,lock('sensitive',r.tribe==='Other'?r.tribeOther:r.tribe),lock('sensitive',r.seniorNumber),lock('health',r.healthStatus||r.healthCondition)]:CF_COLS.map(()=>'');
  const cfBottom=h=>{const o=cfOcc(h);return [[['Garbage disposal',o.garbage],['Type of toilet',o.toilet],['Type of house',o.construction==='Other'?o.constructionOther:o.construction],['House status',o.condition],['Drinking water',o.water],['Drainage',o.drainage]],
    [['Family planning',lock('health',o.familyPlanning)],['4Ps',lock('sensitive',o.fourPs?(o.fourPs==='Yes'?'Yes'+(o.fourPsNumber?' — '+o.fourPsNumber:''):o.fourPs):'')],['IPs',lock('sensitive',o.ips?(o.ips==='Yes'?'Yes'+(o.ipsNumber?' — '+o.ipsNumber:''):o.ips):'')]]];};
  const cfHtml=h=>`<div class="cf"><div class="cf-head"><h2>CENSUS FORM 2027</h2><p>Brgy. ${X.esc(D.BARANGAY.name)}${D.BARANGAY.city?', '+X.esc(D.BARANGAY.city):''}</p><p class="cf-meta"><span>Purok: <u>${X.esc(h.purok||'')}</u></span><span>Household no.: <u>${X.esc(h.house||h.id)}</u>${h.status==='Pending Verification'?' <span class="cf-pending">Pending verification</span>':''}</span><span>Address: <u>${X.esc([h.house,h.street].filter(Boolean).join(' '))}</u></span></p></div>
    <div class="cf-scroll"><table class="cf-t"><thead><tr><th></th>${CF_COLS.map(c=>`<th>${X.esc(c)}</th>`).join('')}</tr></thead><tbody>${cfRows(h).map(([l,r])=>`<tr><th scope="row">${X.esc(l)}</th>${cfCells(r,cfOcc(h)).map(v=>`<td>${X.esc(v??'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="cf-bot">${cfBottom(h).map(col=>`<div>${col.map(([k,v])=>`<p><span>${k}:</span> <b>${X.esc(v||'')}</b></p>`).join('')}</div>`).join('')}</div>
    <div class="cf-sign"><div>Enumerator</div><div>Respondent</div><div>Date of interview</div></div></div>`;
  const cfHouseholds=purok=>D.households.filter(h=>h.purok===purok).sort((a,b)=>String(a.house||'zz').localeCompare(String(b.house||'zz'),undefined,{numeric:true}));
  let cfPurok=D.PUROKS.find(p=>D.households.some(h=>h.purok===p))||D.PUROKS[0];
  const cfAudit=(action,list)=>{try{W.commit(s=>W.log(s,action,list.length+' household(s) · '+list[0].purok,'Census form output',''));}catch{}};
  R.cform=()=>{
    const opts=()=>cfHouseholds(cfPurok).map(h=>`${h.house||h.id} — ${h.headName||'Household'}${h.status==='Pending Verification'?' (pending)':''}`);
    return [`<div class="cf-tools"><div class="grid-form">${X.fields([{n:'cfP',l:'Purok',t:'select',o:D.PUROKS,v:cfPurok},{n:'cfH',l:'Household',t:'select',o:opts(),v:opts()[0]||''}])}</div>
      <div class="cf-actions"><button class="btn" id="cfPrint1">${X.icon('printer')}Print this household</button><button class="btn" id="cfPdf1">${X.icon('file-down')}PDF this household</button><button class="btn" id="cfPrintAll">${X.icon('printer')}Print whole purok</button><button class="btn primary" id="cfPdfAll">${X.icon('file-down')}PDF whole purok</button></div></div>
      <div class="notice gold">${X.icon('lock')}<span>Contains names and personal details. Restricted fields show only for roles allowed to see them. Every print and PDF is recorded in the audit log. Handle printed copies under the Data Privacy Act.</span></div>
      <div id="cfView"></div>`,()=>{
      const rb=document.getElementById('rb');
      const cur=()=>{const v=rb.querySelector('[name=cfH]').value;return cfHouseholds(cfPurok).find(h=>v.startsWith((h.house||h.id)+' '))||cfHouseholds(cfPurok)[0];};
      const draw=()=>{const h=cur();document.getElementById('cfView').innerHTML=h?cfHtml(h):`<div class="empty">${X.icon('home')}<b>No households recorded in ${X.esc(cfPurok)} yet.</b></div>`;X.paint();};
      rb.onchange=e=>{if(e.target.name==='cfP'){cfPurok=e.target.value;const sel=rb.querySelector('[name=cfH]');const o=opts();sel.innerHTML='<option value="">Select…</option>'+o.map((x,i)=>`<option${i===0?' selected':''}>${X.esc(x)}</option>`).join('');sel.dispatchEvent(new Event('bims:sync'));}if(['cfP','cfH'].includes(e.target.name))draw();};
      rb.querySelector('#cfPrint1').onclick=()=>{const h=cur();if(h)cfPrint([h]);};
      rb.querySelector('#cfPrintAll').onclick=()=>{const l=cfHouseholds(cfPurok);if(l.length)cfPrint(l);else X.toast('No households in this purok','','warn');};
      rb.querySelector('#cfPdf1').onclick=e=>{const h=cur();if(h)cfPdf([h],e.currentTarget);};
      rb.querySelector('#cfPdfAll').onclick=e=>{const l=cfHouseholds(cfPurok);if(l.length)cfPdf(l,e.currentTarget);else X.toast('No households in this purok','','warn');};
      draw();
    }];
  };
  function cfPrint(list){
    const sheet=document.createElement('div');sheet.id='printSheet';sheet.className='cf-print';
    sheet.innerHTML=list.map(h=>`<div class="cf-page">${cfHtml(h)}</div>`).join('');
    document.body.appendChild(sheet);
    const done=()=>{sheet.remove();removeEventListener('afterprint',done);};
    addEventListener('afterprint',done);
    try{window.print();}catch{}
    setTimeout(()=>{if(document.body.contains(sheet)&&!matchMedia('print').matches)done();},1500);
    cfAudit('Printed census forms',list);
  }
  async function cfPdf(list,btn){
    const old=btn.innerHTML;btn.disabled=true;btn.innerHTML=`${X.icon('loader-circle')}Preparing…`;X.paint();
    try{
      const {jsPDF}=await X.loadJsPDF();
      const doc=new jsPDF({unit:'mm',format:'a4',orientation:'landscape'});
      const PW=297,M=8;
      const cw=[20,19,18,16,15,7,9,13,16,22,17,18,7,7,6,18,14,14,25];
      list.forEach((h,pi)=>{
        if(pi)doc.addPage();
        const o=cfOcc(h);
        doc.setFont('helvetica','bold');doc.setFontSize(15);doc.setTextColor(20,20,20);doc.text('CENSUS FORM 2027',PW/2,13,{align:'center'});
        doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.text('Brgy. '+D.BARANGAY.name+(D.BARANGAY.city?', '+D.BARANGAY.city:''),PW/2,18.5,{align:'center'});
        doc.text(`Purok: ${h.purok||''}     Household no.: ${h.house||h.id}${h.status==='Pending Verification'?' (pending verification)':''}     Address: ${[h.house,h.street].filter(Boolean).join(' ')}`,PW/2,24,{align:'center'});
        let y=29,x;const hh=9;
        doc.setDrawColor(60,60,60);doc.setLineWidth(0.2);
        x=M;['',...CF_COLS].forEach((c,i)=>{doc.setFillColor(234,243,236);doc.setTextColor(20,20,20);doc.rect(x,y,cw[i],hh,'FD');doc.setFont('helvetica','bold');doc.setFontSize(5.6);doc.text(doc.splitTextToSize(c.toUpperCase(),cw[i]-1.2),x+cw[i]/2,y+3,{align:'center'});x+=cw[i];});
        y+=hh;
        const rows=cfRows(h),rh=Math.min(7.2,(150-y+29)/rows.length);
        rows.forEach(([l,r])=>{
          x=M;const cells=[l,...cfCells(r,o).map(v=>String(v??''))];
          cells.forEach((v,i)=>{
            if(i===0){doc.setFillColor(244,249,245);doc.rect(x,y,cw[i],rh,'FD');}else doc.rect(x,y,cw[i],rh);
            if(v==='✓'){const cx=x+cw[i]/2,cy=y+rh/2;doc.setLineWidth(0.45);doc.line(cx-1.6,cy,cx-0.4,cy+1.3);doc.line(cx-0.4,cy+1.3,cx+1.8,cy-1.4);doc.setLineWidth(0.2);}
            else{doc.setFont('helvetica',i===0?'bold':'normal');doc.setFontSize(i===0?5.8:6.2);doc.setTextColor(20,20,20);const lines=doc.splitTextToSize(v,cw[i]-1.2).slice(0,2);doc.text(lines,x+0.8,y+(lines.length>1?2.6:rh/2+1.1));}
            x+=cw[i];
          });
          y+=rh;
        });
        y+=6;
        const [L,Rr]=cfBottom(h);
        doc.setFontSize(8.5);
        L.forEach(([k,v],i)=>{doc.setFont('helvetica','bold');doc.text(k.toUpperCase()+':',M,y+i*5.4);doc.setFont('helvetica','normal');doc.text(String(v||''),M+36,y+i*5.4);});
        Rr.forEach(([k,v],i)=>{doc.setFont('helvetica','bold');doc.text(k.toUpperCase()+':',PW/2+10,y+i*5.4);doc.setFont('helvetica','normal');doc.text(String(v||''),PW/2+44,y+i*5.4);});
        const sy=200;doc.setLineWidth(0.3);[['Enumerator',M],['Respondent',M+95],['Date of interview',M+190]].forEach(([t,sx])=>{doc.line(sx,sy,sx+75,sy);doc.setFontSize(7.5);doc.setFont('helvetica','normal');doc.text(t,sx,sy+3.5);});
        doc.setFontSize(6.5);doc.setTextColor(120,120,120);doc.text(`Confidential — contains personal information (Data Privacy Act of 2012). Generated by BIMS from fictional sample data. Page ${pi+1} of ${list.length}`,PW-M,207,{align:'right'});
        doc.setTextColor(20,20,20);
      });
      const name=('Census Form 2027 '+(list.length>1?list[0].purok:(list[0].house||list[0].id))).replace(/[^A-Za-z0-9 ._-]/g,'');
      await X.saveFile(doc.output('blob'),name+'.pdf');
      cfAudit('Exported census forms (PDF)',list);
    }catch(e){console.error(e);X.toast("Couldn't build the PDF",'Check your internet connection and try again.','err');}
    finally{btn.disabled=false;btn.innerHTML=old;X.paint();}
  }

  let current = "pop";
  const show = (k) => {
    current = k;
    const income=k==='income', own=income||k==='cform'; // the census form tab has its own print and PDF buttons
    document.getElementById('reportPurokToolbar').hidden=own;
    for(const id of ['printBtn','exportBtn','copyBtn'])document.getElementById(id).disabled=own;
    charts.splice(0).forEach((c) => c && c.destroy());
    const [html, run] = R[k]();
    document.getElementById('rb').innerHTML=html;
    X.paint();run();
  };
  document.getElementById("rt").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (!b) return; [...b.parentElement.children].forEach((x) => x.classList.toggle("on", x === b)); show(b.dataset.r); });
  document.getElementById("reportPurok").onchange=e=>{
    filterPurok=e.target.value;
    A=inPurok(population);adults=A.filter(r=>r.age>=18);households=inPurok(D.households);dwellings=inPurok(D.properties);documents=inPurok(D.documents);
    show(current);
  };
  show(initialTab);

  /* ---------- Print & PDF export ----------
     Each section is redrawn in light colours at 2× resolution, its figures and
     charts captured as images, then laid out for paper (print) or a PDF file. */
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-PH", { month: "long", day: "numeric", year: "numeric" }).format(now);
  const reportDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const baseScope = X.multi ? `All ${D.BARANGAYS.length} barangays, ${D.BARANGAY.city || "configured area"}` : X.brgyName;
  const scopeLabel = ()=>baseScope + (filterPurok?" · "+filterPurok:"");
  async function capture(keys) {
    if(!window.Chart) throw Error("Chart renderer is unavailable.");
    const theme0 = document.documentElement.dataset.theme, back = current;
    const cover = document.createElement("div");
    cover.className = "overlay"; cover.innerHTML = `<div class="panel" style="padding:22px 26px;display:flex;gap:12px;align-items:center">${X.icon("loader-circle", "spin")}<b>Preparing your report…</b></div>`;
    document.body.appendChild(cover); X.paint();
    const anim = Chart.defaults.animation, dpr = Chart.defaults.devicePixelRatio;
    Chart.defaults.animation = false; Chart.defaults.devicePixelRatio = 2.5;
    document.documentElement.dataset.theme = "light"; X.refreshColors();
    const out = [];
    try {
      for (const k of keys) {
        show(k);
        await new Promise((r) => setTimeout(r, 60));
        const rb = document.getElementById("rb");
        out.push({
          title: TABS[k],
          notice: rb.querySelector(".notice span")?.textContent || "",
          stats: [...rb.querySelectorAll(".stat")].map((s) => ({ l: s.querySelector(".k").textContent.trim(), v: s.querySelector(".v").textContent.trim() })),
          charts: [...rb.querySelectorAll(".panel")].filter((p) => p.querySelector("canvas")).map((p) => { const cv = p.querySelector("canvas"); return { t: p.querySelector("h3")?.textContent || "", p: p.querySelector(".panel-h p")?.textContent || "", img: cv.toDataURL("image/png"), w: cv.width, h: cv.height }; }),
        });
      }
    } finally {
      Chart.defaults.animation = anim; Chart.defaults.devicePixelRatio = dpr;
      if (theme0) document.documentElement.dataset.theme = theme0; else delete document.documentElement.dataset.theme;
      X.refreshColors();
      show(back); cover.remove();
    }
    return out;
  }

  async function exportPdf(keys, btn) {
    const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = `${X.icon("loader-circle", "spin")}Building PDF…`; X.paint();
    try {
      const [{ jsPDF }, secs] = await Promise.all([X.loadJsPDF(), capture(keys)]);
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const W = 210, H = 297, M = 14, NAVY = [20, 83, 45], AMBER = [233, 162, 59], INK = [20, 42, 30], MUTED = [95, 111, 100];
      doc.setProperties({ title: `BIMS report — ${scopeLabel()}`, author: X.meName(), creator: "BIMS" });
      // cover band
      doc.setFillColor(...NAVY); doc.rect(0, 0, W, 42, "F");
      doc.setFillColor(...AMBER); doc.rect(0, 42, W, 2.2, "F");
      doc.setFillColor(...AMBER); doc.circle(W - 26, 21, 9, "F"); doc.setFillColor(...NAVY); doc.circle(W - 26, 21, 7.4, "F"); doc.setFillColor(...AMBER); doc.circle(W - 26, 20.4, 2.6, "F");
      doc.setTextColor(255, 250, 242); doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("Reports & analytics", M, 18);
      doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(211, 230, 216);
      doc.text(`${scopeLabel()}  ·  As of ${today}  ·  ${keys.length > 1 ? "Full report" : TABS[keys[0]]}`, M, 27);
      doc.text(`Prepared by ${X.me.name ? `${X.me.name} (${X.ROLES[X.role].label})` : `${X.ROLES[X.role].label} account`}`, M, 33.5);
      let y = 54;
      const need = (h) => { if (y + h > H - 16) { doc.addPage(); y = 18; } };
      secs.forEach((s, si) => {
        need(30 + (s.stats.length ? 26 : 0) + 80);
        doc.setTextColor(...INK); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(s.title, M, y);
        doc.setDrawColor(...AMBER); doc.setLineWidth(0.8); doc.line(M, y + 2.5, M + 18, y + 2.5); y += 9;
        if (s.notice) { doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(...MUTED); const l = doc.splitTextToSize(s.notice, W - 2 * M); doc.text(l, M, y); y += l.length * 4.4 + 3; }
        if (s.stats.length) {
          const n = Math.min(4, s.stats.length), gw = (W - 2 * M - (n - 1) * 4) / n;
          s.stats.forEach((st, i) => {
            const col = i % n; if (col === 0) { need(22); if (i) y += 22; }
            const x = M + col * (gw + 4);
            doc.setFillColor(248, 242, 231); doc.setDrawColor(231, 222, 207); doc.setLineWidth(0.3); doc.roundedRect(x, y, gw, 18, 2.5, 2.5, "FD");
            doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...MUTED); doc.text(st.l, x + 4, y + 6);
            doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(...INK); doc.text(st.v, x + 4, y + 14.5);
          });
          y += 26;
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
      const name = `BIMS Report ${keys.length > 1 ? "Full" : TABS[keys[0]]} ${X.multi ? (D.BARANGAY.city || "area") : X.scope} ${reportDate}`.replace(/[^A-Za-z0-9 ._-]/g, "").replace(/\s+/g, " ");
      await X.saveFile(doc.output("blob"), `${name}.pdf`);
    } catch (e) { X.toast("Couldn't build the PDF", "Check your internet connection and try again.", "err"); }
    finally { btn.disabled = false; btn.innerHTML = old; X.paint(); }
  }

  async function printReport(keys) {
    const secs = await capture(keys);
    const sheet = document.createElement("div");
    sheet.id = "printSheet";
    sheet.innerHTML = `<header class="ps-head"><div><h1>Reports &amp; analytics</h1><p>${X.esc(scopeLabel())} · As of ${today} · Prepared by ${X.esc(X.meName())}</p></div>${X.seal("seal")}</header>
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
    if(current==='income')return;
    const m = X.modal({ title: mode === "pdf" ? "Export report as PDF" : "Print report", sub: `${X.esc(scopeLabel())} · as of ${today}`, size: "sm",
      body: `<div class="grid-form">${X.fields([{ n: "what", l: "What to include", t: "chips", o: [`This section (${TABS[current]})`, "Full report (all sections)"], v: `This section (${TABS[current]})`, span: "all" }])}</div>
      <div class="notice">${X.icon("shield-check")}<span>Reports contain counts only. Names and sensitive fields are never included.</span></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn${mode === "pdf" ? "" : " primary"}" id="doPrint">${X.icon("printer")}Print</button><button class="btn${mode === "pdf" ? " primary" : ""}" id="doPdf">${X.icon("file-down")}Download PDF</button>` });
    const keys = () => (String(X.formData(m.el).what).startsWith("Full") ? Object.keys(TABS).filter(key=>key!=='income') : [current]);
    m.$("#doPdf").onclick = async (e) => { const k = keys(); await exportPdf(k, e.currentTarget); m.close(); };
    m.$("#doPrint").onclick = async () => { const k = keys(); m.close(); try{await printReport(k);}catch(e){X.toast("Cannot print report",e.message,"err");} };
  }
  document.getElementById("exportBtn").onclick = () => outputDialog("pdf");
  document.getElementById("printBtn").onclick = () => outputDialog("print");
  document.getElementById("copyBtn").onclick = async () => {
    const { counts } = W.voterSummary(D.residents,filterPurok);
    const voterLines = Object.entries(W.voterLabels).map(([key,label])=>label+": "+counts[key]).join("\n");
    const txt = `${X.brgyName} — population summary · internal workspace (${today})\nTotal population: ${A.length}\nHouseholds: ${households.length}\nReported voter registration (verified residents):\n${voterLines}\nSenior citizens: ${A.filter((r) => W.seniorAgeStatus(r.dob) === 'Yes').length}\nFarmers: ${A.filter(W.isFarmer).length}\nLocal establishments: ${D.businesses.filter(b => W.isLocalEstablishment(b) && (!filterPurok || b.purok === filterPurok)).length}`;
    try { await navigator.clipboard.writeText(txt); X.toast("Summary copied", "Paste it into a memo or message."); } catch { X.toast("Couldn't copy", "Your browser blocked clipboard access.", "err"); }
  };
})();

