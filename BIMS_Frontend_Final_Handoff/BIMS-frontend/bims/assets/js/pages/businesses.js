(function () {
  const { ui: X, data: D, util: U, residentWorkflow: W, workspaceUI: H } = BIMS;
  const canEdit = X.can('businesses') && X.can('edit');
  const page = X.shell({
    page: 'businesses',
    title: 'Business Registry',
    crumbs: ['Community Records', 'Businesses'],
    actions: canEdit ? '<button class="btn primary" id="addBusiness">Add business</button>' : ''
  });
  if (!page) return;

  page.innerHTML = '<section class="stats" id="businessStats"></section><section class="panel workflow-list" id="businessTable"></section>';
  const params = new URLSearchParams(location.search);
  const resident = U.byId[params.get('declaration')];
  const ownerVisible=record=>!record.owner||X.canIdentifyResident(U.byId[record.owner]);
  const registryRows=()=>{
    const asOf=W.philippineToday();
    return D.businesses.map(record=>record.owner&&!X.canIdentifyResident(U.byId[record.owner],false,asOf)?
      {...record,ownerName:'Restricted',owner:undefined}:record);
  };
  const declaration = canEdit && X.can('residents') && resident?.status==='Verified' && resident.businessOwner==='Yes' && X.canIdentifyResident(resident) ? resident : null;
  const mount = page.querySelector('#businessTable');
  const table = X.table(mount, {
    rows: registryRows(),
    summaryFilters:true,
    emptyTitle:'No business records',
    keys: ['id', 'name', 'category', 'ownerName', 'address', 'purok'],
    ph: 'Search business, owner or address',
    filters: [
      {k: 'purok', l: 'Business location', o: W.businessLocations},
      {k: 'category', l: 'Business type', o: W.businessCategories},
      {k: 'status', l: 'Status', o: W.businessStatuses},
      {k:'scope',l:'Record scope',o:['Local establishments'],test:W.isLocalEstablishment}
    ],
    sort: 'name',
    cols: [
      {k: 'name', l: 'Business', lead: true, r: b => X.person(b.name, b.id)},
      {k: 'category', l: 'Type'},
      {k: 'purok', l: 'Business location'},
      {k: 'ownerName', l: 'Owner'},
      {k: 'status', l: 'Status', r: b => X.badge(b.status)}
    ],
    onRow: row=>view(D.businesses.find(record=>record.id===row.id))
  });
  function renderStats() {
    const purok = table.state.f.purok;
    const records = D.businesses.filter(b => !purok || b.purok === purok);
    page.querySelector('#businessStats').innerHTML = [
      X.stat({l: 'Registry records', v: records.length, i: 'store',link:{page:'businesses',query:{purok},fragment:'businessTable'}}),
      X.stat({l: 'Local establishments', v: records.filter(W.isLocalEstablishment).length, i: 'store',link:{page:'businesses',query:{purok,scope:'Local establishments'},fragment:'businessTable'}}),
      ...W.businessStatuses.map(status => X.stat({l: status, v: records.filter(b => b.status === status).length, i: 'store',link:{page:'businesses',query:{purok,status},fragment:'businessTable'}}))
    ].join('');
    table.render();
  }
  const purok = params.get('purok');
  if (W.businessLocations.includes(purok)) {
    mount.querySelector('[data-f="purok"]').value = purok;
    mount.querySelector('[data-f="purok"]').dispatchEvent(new Event('change', {bubbles: true}));
  }
  mount.addEventListener('change', event => {
    if (event.target.dataset.f === 'purok') renderStats();
  });

  function view(record) {
    if(!record||!X.can('businesses'))return;
    const linked = U.byId[record.owner];
    const canSeeOwner=ownerVisible(record);
    const owner=!canSeeOwner?'Restricted':linked&&X.can('residents')?U.fullName(linked):record.ownerName;
    const canLink = declaration && !record.owner;
    const sheet={title:'Business Registry Record',filename:'business-'+record.id,
      metadata:[['Business reference',record.id],['Business name',record.name],['Status',record.status],['Source','Business Registry']],
      sections:[{title:'Business details',fields:[['Business type',record.category],['Other business type',record.categoryOther],
        ['Business location',record.purok],['Business address',record.address],['Clearance reference',record.permit],
        ['Last updated',W.validDate(record.updated)?X.fmtDate(record.updated):record.updated]]},
        {title:'Owner',fields:[['Owner name',owner],['Association',linked?'Linked resident':'Unlinked owner']]}]};
    const m = X.modal({
      title: record.name,
      sub: H.value(record.id),
      size: 'lg',
      body: H.printableMarkup(sheet)+(canSeeOwner&&linked&&X.can('residents')?
        H.section('Linked resident',H.residentLink(linked)):''),
      foot: '<button class="btn" data-close>Close</button>' + (canEdit ? '<button class="btn primary" id="editBusiness">Edit business</button>' : '')
        + (canLink ? '<button class="btn" id="linkDeclaration">Review link to declared owner</button>' : '')
    });
    H.prepareRecordPreview(m);
    m.$('#editBusiness')?.addEventListener('click', () => { m.close(); edit(record); });
    m.$('#linkDeclaration')?.addEventListener('click', () => { m.close(); edit(record,declaration); });
  }

  function edit(record,preselectedOwner) {
    if(!X.can('businesses')||!X.can('edit')||preselectedOwner&&!X.canIdentifyResident(preselectedOwner))return;
    const expectedBusiness=record?W.businessEditComparison(record):undefined;
    const draft = record || (preselectedOwner ? {
      name:preselectedOwner.declaredBusinessName,
      category:W.businessCategories.includes(preselectedOwner.declaredBusinessType)?preselectedOwner.declaredBusinessType:'',
      categoryOther:preselectedOwner.declaredBusinessTypeOther,
      purok:W.businessLocations.includes(preselectedOwner.declaredBusinessPurok)?preselectedOwner.declaredBusinessPurok:'',
      address:preselectedOwner.declaredBusinessLocation
    } : {});
    const ownerId = preselectedOwner?.id || record?.owner;
    const lockedOwner=Boolean(record?.owner&&(!ownerVisible(record)||!X.can('residents')));
    const asOf=W.philippineToday();
    const owners = X.can('residents')?D.residents.filter(r => (r.id === record?.owner || r.status === 'Verified')&&X.canIdentifyResident(r,false,asOf)).map(r => H.label(r.id)):[];
    const fields = [
      {n: 'name', l: 'Business name', req: 1, span: 'all'},
      {n: 'category', l: 'Business type', t: 'select', o: W.businessCategories, req: 1},
      {n: 'categoryOther', l: 'Other business type', when:['category','Other']},
      {n: 'status', l: 'Status', t: 'select', o: W.businessStatuses, req: 1},
      {n: 'purok', l: 'Business location', t: 'select', o: W.businessLocations, req: 1},
      {n: 'address', l: 'Business address', optional: true},
      ...(lockedOwner?[]:[
        {n: 'owner', l: 'Link resident owner', t: 'select', o: owners, span: 'all'},
        {n: 'ownerName', l: 'Unlinked owner name', span: 'all'}
      ]),
      {n: 'permit', l: 'Clearance reference (optional)', span: 'all'}
    ];
    const m = X.modal({
      title: record ? 'Edit business' : 'Add business',
      size: 'lg',
      body: '<div class="grid-form">' + H.fields(fields, {...draft, status: record?.status || 'Pending Verification', owner: lockedOwner?'':H.label(ownerId), ownerName: ownerId ? '' : draft.ownerName}) + '</div>'+
        (lockedOwner?'<p class="muted">The linked owner is preserved. Changing the owner requires permission.</p>':'')+'<p role="alert" class="workflow-issue" data-issue></p>',
      foot: '<button class="btn" data-close>Cancel</button><button class="btn primary" id="saveBusiness">Save business</button>'
    });
    H.conditional(m.el,fields);
    const ownerField = m.$('[name="ownerName"]');
    function syncOwner() {
      const linked = Boolean(m.$('[name="owner"]').value);
      ownerField.closest('.field').hidden = linked;
      ownerField.disabled = linked;
      ownerField.required = !linked;
      if(linked&&ownerField.getAttribute?.('aria-invalid')==='true') X.markField(ownerField,false);
    }
    if(ownerField){m.$('[name="owner"]').addEventListener('change', syncOwner);syncOwner();}
    m.$('#saveBusiness').onclick = () => {
      if (!X.validate(m.el)) return;
      try {
        const values = H.extract(m.el);
        const owner=lockedOwner?record.owner:H.chosen(values.owner);
        if(owner!==record?.owner&&owner&&!X.canIdentifyResident(U.byId[owner]))throw Error('Permission is required to select this owner.');
        const saved = W.saveBusiness({...values, owner}, record?.id, expectedBusiness);
        W.applyRecords();
        table.set(registryRows());
        renderStats();
        m.close();
        X.toast('Business saved', saved.id);
      } catch (error) {
        H.issue(m.el, error);
      }
    };
  }

  document.querySelector('#addBusiness')?.addEventListener('click', () => edit());
  renderStats();
  if (declaration) {
    const panel=document.createElement('section');
    panel.className='panel workflow-member';
    panel.innerHTML='<h2>Review business declaration</h2>'+H.kv([
      ['Resident',U.fullName(declaration)],['Name',declaration.declaredBusinessName],
      ['Type',declaration.declaredBusinessTypeOther||declaration.declaredBusinessType],
      ['Business location',declaration.declaredBusinessPurok],['Address',declaration.declaredBusinessLocation]
    ])+'<p class="muted">Search existing businesses first. To link an existing record, open it and review the owner before saving. Unknown locations must remain pending verification.</p>'
      +'<div class="workflow-actions"><button type="button" class="btn" id="findDeclaration">Search existing</button>'
      +'<button type="button" class="btn primary" id="addDeclaration">Review as new business</button></div>';
    page.insertBefore(panel,mount);
    panel.querySelector('#findDeclaration').onclick=()=>{
      const search=mount.querySelector('[data-q]');
      search.value=declaration.declaredBusinessName||'';
      search.dispatchEvent(new Event('input',{bubbles:true}));
      search.focus();
    };
    panel.querySelector('#addDeclaration').onclick=()=>edit(null,declaration);
  }
  const selected = D.businesses.find(b => encodeURIComponent(b.id) === location.hash.slice(1));
  if (selected) view(selected);
})();

