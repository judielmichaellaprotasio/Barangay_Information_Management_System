(function () {
  const {ui: X, data: D, util: U, workspaceUI: H, residentWorkflow: W, residentDirectory: directory} = BIMS;

  function exportCounts(report) {
    const csvCell = value => {
      const text = String(value);
      const safe = /^[=+\-@\t\r\n]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    const csv = [['Category','Selection','Purok','Verified residents'],
      ...report.breakdown.map(row => [report.category.label,[report.category.optionLabels?.[report.activeDetail] || report.activeDetail,report.activeProduct,report.activeRole].filter(Boolean).join(' · ') || 'All',X.shortPurok(row.purok),row.count])]
      .map(row => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'BIMS-' + report.category.id + '-' + (report.location || 'all-puroks') + '.csv';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function printCounts(report) {
    if (document.getElementById('printSheet')) return;
    const sheet = document.createElement('section');
    sheet.id = 'printSheet';
    const label = [report.category.label, report.locations?.map(X.shortPurok).join(', ') || (report.location&&X.shortPurok(report.location)) || 'All Puroks', report.category.optionLabels?.[report.activeDetail] || report.activeDetail,report.activeProduct,report.activeRole].filter(Boolean).join(' · ');
    sheet.innerHTML = `<header class="ps-head"><div><h1>Resident Directory</h1><p>${H.value(label)}</p></div></header>
      <p>Verified residents: ${X.num(report.count)}</p>
      <table class="t"><thead><tr><th>Purok</th><th>Count</th></tr></thead><tbody>
      ${report.breakdown.map(row => '<tr><td>' + H.value(row.purok) + '</td><td>' + X.num(row.count) + '</td></tr>').join('')}
      </tbody></table>`;
    document.body.append(sheet);
    const cleanup = () => sheet.remove();
    window.addEventListener('afterprint', cleanup, {once:true});
    try {
      window.print();
    } catch (error) {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
      X.toast('Unable to print', error.message, 'err');
    }
  }

  function renderDirectory(mount, state, openProfile) {
    const can = permission => X.can(permission);
    const categories = directory.access(can);
    if (!categories.length) return;
    const entryHistory=window.history;
    const key='bims-directory:'+(X.reviewAccountId||X.role);
    Object.assign(state,entryHistory?.state?.[key]||{});
    let report,table;
    const census=can('census')?W.latestCensusReport():null;
    mount.innerHTML = `<section class="panel directory">
      <div class="panel-h"><div><h2>Resident Directory</h2><p>Filter current and historical verified resident records by category.</p></div></div>
      <div class="panel-b workflow-stack">
        <div class="directory-categories" id="directoryCategories" aria-label="Resident categories">
          ${categories.map(c => `<button type="button" class="btn" data-category="${c.id}" aria-pressed="false">${X.icon(c.icon)}<span>${H.value(c.label)}</span></button>`).join('')}
        </div>
        <div class="workflow-actions"><div class="field" id="directoryLocation"><label for="directoryPurok">Purok</label>
          <select id="directoryPurok" class="input"><option value="">All Puroks</option>
          ${D.PUROKS.map(p => `<option value="${X.esc(p)}">${H.value(p)}</option>`).join('')}</select></div>
          ${can('view-identifiable-minors')?'<div class="field" id="directoryAgeField"><label for="directoryAge">Age evidence</label><select id="directoryAge" class="input"><option value="">All</option><option value="unknown">Age not verified</option></select></div>':''}
          <div id="directoryOptions" class="workflow-actions"></div>
          <button type="button" class="btn" id="directoryClear">Clear filters</button>
        </div>
        <div id="directoryResult" class="workflow-stack"></div>
        <div id="directoryCensus"></div>
      </div>
    </section>`;
    const buttons = mount.querySelector('#directoryCategories');
    const locationField = mount.querySelector('#directoryLocation');
    const purok = mount.querySelector('#directoryPurok');
    const ageFilter = mount.querySelector('#directoryAge');
    const option = mount.querySelector('#directoryOptions');
    const result = mount.querySelector('#directoryResult');
    purok.value = D.PUROKS.includes(state.purok) ? state.purok : '';
    if(ageFilter)ageFilter.value=state.ageStatus==='unknown'?'unknown':'';

    function update(refreshOptions = true,search=table?.state.q,clearPuroks=false) {
      report = directory.query({...state, can});
      if (!report) {
        state.id = categories[0].id;
        report = directory.query({...state, can});
      }
      const {category, location, count, unit, restricted, rows, options, activeDetail,
        productOptions,roleOptions,activeProduct,activeRole} = report;
      if(ageFilter)ageFilter.closest('.field').hidden=restricted;
      locationField.hidden = category.id === 'lgbtq';
      state.detail = activeDetail || '';
      state.product = activeProduct || '';
      state.role = activeRole || '';
      if(entryHistory&&JSON.stringify(entryHistory.state?.[key])!==JSON.stringify(state))entryHistory.replaceState({...entryHistory.state,[key]:state},'');
      for (const button of buttons.querySelectorAll('button')) {
        const selected = button.dataset.category === category.id;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('primary', selected);
      }
      const filter = (name,label,choices,value,labels) => choices?.length
        ? `<div class="field"><label for="directory-${name}">${H.value(label)}</label>
        <select class="input" id="directory-${name}" data-option="${name}"><option value="">All</option>${choices.map(choice =>
          `<option value="${X.esc(choice)}"${choice === value ? ' selected' : ''}>${H.value(labels?.[choice] || choice)}</option>`).join('')}</select></div>` : '';
      if (refreshOptions) option.innerHTML =
        filter('detail',category.id==='farmers'?'Farming type':category.detailLabel,options,activeDetail,category.optionLabels)
        + filter('product','Product / animal',productOptions,activeProduct)
        + filter('role','Farming role',roleOptions,activeRole);
      const note = [category.note, restricted && !category.unavailable
        ? 'Count shown as a range. Individual names and downloads are hidden for this category.' : ''].filter(Boolean).join(' ');
      result.innerHTML = `<div class="directory-result-header">
        <div><h3>${H.value(category.label)} · ${H.value(location || 'All Puroks')}</h3>
        <p role="status" aria-live="polite">${count == null ? 'Data unavailable' : '<strong data-directory-count>' + H.value(count) + '</strong> ' + H.value(unit) + (restricted?'':' matching')}</p></div>
        ${!restricted && can('reports') ? '<div class="workflow-actions"><button type="button" class="btn" id="directoryPrint">Print counts</button><button type="button" class="btn" id="directoryExport">Export counts (CSV)</button><button type="button" class="btn" data-directory-preview="counts">View printable counts</button><button type="button" class="btn" data-directory-preview="list" title="Print or download all matching records">View printable list</button><button type="button" class="btn" data-directory-page>Print current page</button></div>' : ''}
      </div>${note ? '<p class="muted">' + H.value(note) + '</p>' : ''}`;
      const history=mount.querySelector('#directoryCensus');
      if(census){
        const counts=location?census.byPurok[location]:census;
        history.innerHTML=H.section('Census '+census.year+' history',H.kv([['Results',census.label],
          ['Reference date',census.referenceDate],['Census residents',counts?.residents],['Linked Census households',counts?.households]]));
      }
      if (restricted) {table=null;return;}

      const listing = document.createElement('div');
      listing.className = 'workflow-list';
      result.append(listing);
      const distribution=document.createElement('details');
      distribution.className='workflow-member directory-distribution';
      distribution.innerHTML='<summary>Counts by purok</summary><div class="directory-counts"></div>';
      result.append(distribution);
      const openRecord = row => openProfile(category.id==='voters' ? U.byId[row.id] || row : row);
      table=X.table(listing, {
        rows, puroks:location?[]:D.PUROKS, returnState:['directory',category.id,location,activeDetail,activeProduct,activeRole,state.ageStatus].join(':'), sort:'last', searchDelay:100,sortLabel:'Sort directory',
        onResults:total=>{
          result.querySelector('[data-directory-count]').textContent=X.num(total);
          queueMicrotask(()=>{
            if(!listing.isConnected)return;
            const counts=matchingCounts().breakdown;
            distribution.hidden=counts.length<=1;
            distribution.lastElementChild.innerHTML=counts.map(row=>'<div><span>'+H.value(row.purok)+'</span><strong>'+X.num(row.count)+'</strong></div>').join('');
          });
        },
        sortChoices:[['last',1,'Name A to Z'],['last',-1,'Name Z to A'],['purok',1,'Purok A to Z']],keys:['first','middle','last','id','purok',...(category.detail ? [category.detail] : [])],
        ph:'Search name, resident ID or purok',
        emptyTitle:category.historical?'No historical residents match these directory filters':'No current residents match these directory filters',
        emptyHint:'Choose another category or clear filters.',
        cols:[
          {k:'last',l:'Resident',lead:true,r:r => X.person(U.fullName(r),r.id)},
          {k:'purok',l:'Residential purok'},
          ...(category.detail ? [{k:category.detail,l:category.detailLabel}] : []),
          ...(category.id==='voters'&&can('review-resident')?[{k:'voterAgeEvidence',l:'Age evidence',sort:false}]:[]),
          ...(category.id==='farmers' ? [{k:'farm',l:'Farming types',sort:false,r:r=>H.value(r.farm.types.join(', '))}] : []),
          {k:'action',l:'Profile',sort:false,
            r:r => '<button type="button" class="btn sm" data-profile="' + X.esc(r.id) + '">View profile</button>'}
        ],
        onRow: openRecord
      });
      if(search!==undefined&&(clearPuroks||table.state.q!==search||table.state.page!==1)){
        table.state.q=search;
        table.state.page=1;
        listing.querySelector('input[type="search"]').value=search;
        const clear=clearPuroks&&listing.querySelector('[data-purok-command="clear"]');
        if(clear)clear.click();else table.render();
      }
      X.paint();
    }

    buttons.onclick = e => {
      const button = e.target.closest('[data-category]');
      if (!button) return;
      state.id = button.dataset.category;
      state.detail = state.product = state.role = '';
      update();
    };
    purok.onchange = () => {
      state.purok = purok.value;
      state.detail = state.product = state.role = '';
      update();
    };
    if(ageFilter)ageFilter.onchange=()=>{state.ageStatus=ageFilter.value;update();};
    option.onchange = e => {
      const key = e.target.dataset.option;
      if (!['detail','product','role'].includes(key)) return;
      state[key] = e.target.value;
      if (key === 'detail') {
        state.product = state.role = '';
        update();
        option.querySelector('#directory-detail')?.focus();
      } else {
        update(false);
      }
    };
    const clear = mount.querySelector('#directoryClear');
    if (clear) clear.onclick = () => {
      state.purok = state.detail = state.product = state.role = state.ageStatus = '';
      purok.value = '';
      if(ageFilter)ageFilter.value='';
      purok.dispatchEvent(new Event('bims:sync'));
      update(true,'',true);
    };


    function matchingCounts() {
      const listing=table?.listing('all');
      const searchApplied=listing?.details.some(pair=>pair[0]==='Search');
      const locations=table?.state?.puroks||[];
      if(!searchApplied&&!locations.length)return report;
      const counts=new Map();
      for(const row of listing.rows)counts.set(row.purok,(counts.get(row.purok)||0)+1);
      const breakdown=report.breakdown.filter(row=>!locations.length||locations.includes(row.purok)).map(row=>({purok:row.purok,
        count:row.purok==='Unspecified'?listing.rows.filter(item=>!D.PUROKS.includes(item.purok)).length:counts.get(row.purok)||0}));
      return {...report,count:listing.total,breakdown,searchApplied,locations};
    }
    function countsAllowed() {
      if(!can('reports')||!can('residents')||report.restricted)return false;
      const listing=table?.listing('all');
      return !listing?.details.some(([label])=>label==='Search')||
        listing.rows.every(row=>X.canIdentifyResident(U.byId[row.id]||row,true));
    }

    function previewDirectory(aggregate) {
      const allowed=aggregate?countsAllowed:()=>can('reports')&&can('residents')&&!report.restricted;
      if(!allowed())return;
      const {category,location,activeDetail,activeProduct,activeRole}=report;
      const filters=[category.optionLabels?.[activeDetail]||activeDetail,activeProduct,activeRole].filter(Boolean);
      const metadata=[['Category',category.label],['Purok',location||'All puroks'],['Filters',filters.join(', ')||'All']];
      if(aggregate){
        const scoped=matchingCounts();
        H.openPrintable({title:'Resident Directory counts',filename:'bims-directory-'+category.id+'-counts',
          metadata:[...metadata.map(([label,value])=>[label,label==='Purok'&&scoped.locations?.length?scoped.locations.join(', '):value]),
            ...(scoped.searchApplied?[['Search','Applied']]:[]),['Matching total',scoped.count]],
          sections:[{title:'Counts by purok',columns:['Purok','Count'],rows:scoped.breakdown.map(row=>[row.purok,row.count])}]},allowed);
      }else{
        H.openListing(table,'all',directoryListing());
      }
    }

    function directoryListing() {
      const {category,location,activeDetail,activeProduct,activeRole}=report;
      const filters=[category.optionLabels?.[activeDetail]||activeDetail,activeProduct,activeRole].filter(Boolean);
      return {title:'Resident Directory filtered list',filename:'bims-directory-'+category.id,
        metadata:[['Category',category.label],['Purok',location||'All puroks'],['Filters',filters.join(', ')||'All']],
        allowed:()=>can('reports')&&can('residents')&&!report.restricted,
        rowAllowed:(r,asOf)=>X.canIdentifyResident(U.byId[r.id]||r,true,asOf),
        section:category.historical?'Historical verified residents':'Current verified residents',
        columns:['Resident ID','Resident','Residential purok',...(category.detail?[category.detailLabel]:[]),
          ...(category.id==='farmers'?['Farming types']:[])],
        row:r=>[r.id,r.name||U.fullName(r),r.purok,...(category.detail?[category.optionLabels?.[r[category.detail]]||r[category.detail]]:[]),
          ...(category.id==='farmers'?[r.farm.types.join(', ')]:[])]};
    }

    result.onclick = e => {
      const button = e.target.closest('[data-profile]');
      if (button) {
        const resident = report.rows?.find(r => r.id === button.dataset.profile);
        if (resident) openProfile(report.category.id==='voters' ? U.byId[resident.id] || resident : resident);
        return;
      }
      if (!can('reports') || report.restricted) return;
      if (e.target.closest('[data-directory-page]'))H.openListing(table,'page',directoryListing());
      if (e.target.closest('#directoryPrint')&&countsAllowed()) printCounts(matchingCounts());
      if (e.target.closest('[data-directory-preview]')) previewDirectory(e.target.closest('[data-directory-preview]').dataset.directoryPreview==='counts');
      if (e.target.closest('#directoryExport')&&countsAllowed()) exportCounts(matchingCounts());
    };
    update();
  }

  BIMS.renderResidentDirectory = renderDirectory;
})();

