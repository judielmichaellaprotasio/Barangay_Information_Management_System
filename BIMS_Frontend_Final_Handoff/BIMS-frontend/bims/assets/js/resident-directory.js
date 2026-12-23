(function () {
  const {data: D, residentWorkflow: W} = BIMS;
  const selected = value => typeof value === 'string' && value.trim() !== ''
    && !/^(?:unknown|not recorded|not disclosed|prefer not to answer|none|n\/?a|—|-)$/i.test(value.trim());
  const yes = value => value === true || /^yes$/i.test(String(value??'').trim());
  const householdSource = 'Reported household participation from approved housing sources. Includes authorized housing review corrections. Linked households are counted once using the latest entry. Unlinked entries remain provisional.';
  const categories = [
    {id:'all', label:'All Residents', icon:'users', matches:() => true},
    {id:'temporarily-absent',label:'Temporarily absent',icon:'users',matches:r=>W.residencyStatus(r)==='Temporarily absent'},
    {id:'departed',label:'Permanently departed',icon:'users',historical:true,matches:r=>W.residencyStatus(r)==='Permanently departed'},
    {id:'deceased',label:'Deceased residents',icon:'users',historical:true,matches:r=>W.residencyStatus(r)==='Deceased'},
    {id:'farmers', label:'Farmers', icon:'sprout', matches:W.isFarmer, detail:'occupation', detailLabel:'Occupation'},
    {id:'voters', label:'Reported voter registration', icon:'vote', detail:'voterLabel', detailLabel:'Reported voter registration',
      optionLabels:W.voterLabels, note:'Reported by verified residents, grouped by home purok. Official voter eligibility is separate.'},
    {id:'minors', label:'Minors', icon:'baby', matches:r=>r.age!==null&&r.age<18},
    {id:'adults', label:'Adults', icon:'user-round', matches:r=>r.age>=18},
    {id:'seniors', label:'Senior Citizens', icon:'user-round', matches:r=>r.age>=60},
    {id:'solo', label:'Solo Parents', icon:'baby', permission:'sensitive', matches:r => yes(W.fromRecord(r).soloStatus)},
    {id:'renters', label:'Renters', icon:'house', permission:'properties',
      matches:(r, index) => Boolean(r.household && index.rented.has(r.household)),
      note:'Based on current rental occupancy linked to the resident’s household.'},
    {id:'owners', label:'Business Owners', icon:'store', permission:'businesses',
      matches:(r, index) => index.owners.has(r.id) || r.businessOwner === 'Yes',
      note:'Includes declared owners and owners linked in the Business Registry; declarations are not business registrations. Purok refers to residence.'},
    {id:'employment', label:'Employment', icon:'briefcase-business', matches:r => selected(r.employment),
      detail:'employment', detailLabel:'Employment status', filter: true},
    {id:'education', label:'Education', icon:'graduation-cap', matches:r => selected(r.education),
      detail:'education', detailLabel:'Educational attainment', filter: true},
    {id:'philhealth', label:'PhilHealth', icon:'heart-pulse', permission:'health',
      matches:r => r.philhealthStatus === 'Yes' || (!r.philhealthStatus && /^[\d -]*[1-9][\d -]*$/.test(String(r.philhealth ?? ''))),
      note:'Counts recorded membership, or legacy records with a number and no membership status. Membership verification is separate.'},
    {id:'yakap', label:'YAKAP', icon:'hospital', permission:'health',
      matches:r => r.yakap === 'Yes', note:'Counts verified residents with recorded YAKAP membership.'},
    {id:'tribes', label:'Tribes', icon:'users-round', permission:'sensitive', matches:r => selected(r.tribe)},
    {id:'ip', label:'Indigenous Affiliation', icon:'users-round', permission:'sensitive', matches:r => r.ip === 'Yes'},
    {id:'pwd', label:'PWD', icon:'accessibility', permission:'sensitive', matches:r => yes(W.fromRecord(r).pwdStatus)},
    {id:'religion', label:'Religion', icon:'landmark', permission:'sensitive',
      matches:r => selected(r.religion) && W.exposedChoice(r.religion)},
    {id:'fourps', label:'4Ps', icon:'hand-heart', permission:'sensitive', householdField:'fourPs', note:householdSource},
    {id:'ips', label:'IPs (household reports)', icon:'users-round', permission:'sensitive', householdField:'ips', note:householdSource},
    {id:'lgbtq', label:'LGBTQ+', icon:'rainbow', permission:'sensitive'}
  ];

  function access(can) {
    if (!can('residents')) return [];
    return categories.filter(category => (!category.permission || can(category.permission))&&
      (category.id!=='minors'||can('view-identifiable-minors')));
  }

  function approvedHouseholds(visits) {
    const latest = new Map();
    // Stored order breaks ties for visits with the same year and date.
    const approved = visits.filter(v => v.status === 'Approved')
      .sort((a, b) => b.year - a.year || String(b.date ?? '').localeCompare(String(a.date ?? '')));
    for (const visit of approved) {
      const review=visit.housingReviews?.at(-1);
      const household=review?.household || visit.household;
      const key=household ? 'household:'+household : 'visit:'+visit.id;
      if (!latest.has(key)) latest.set(key,{...visit,housing:review?.housing||visit.housing});
    }
    return [...latest.values()];
  }

  function interval(count) {
    if (!count) return '0';
    if (count < 5) return '1–4';
    const low = 5 * Math.floor(count / 5);
    return low + '–' + (low + 4);
  }

  function query({id, purok = '', detail = '', product = '', role = '', ageStatus = '', can, asOf = W.philippineToday()}) {
    const category = access(can).find(item => item.id === id);
    if (!category) return null;
    if (id==='lgbtq') {
      const enabled = can('reports') && W.identityAggregateEnabled();
      return {
        category: {...category,unavailable:!enabled,
          note:enabled?'Approved fictional demo responses only. Small groups are suppressed.':'Voluntary identity reporting is disabled.'},
        location:'',unit:'voluntary Yes responses',restricted:true,count:enabled?W.identityAggregate():null
      };
    }
    const location = D.PUROKS.includes(purok) ? purok : '';
    const unit = category.householdField ? 'approved household reports' : 'verified residents';
    const restricted = ['health','sensitive'].includes(category.permission);
    const scope=record=>!location||record.purok===location;
    const unknownOnly=ageStatus==='unknown'&&can('view-identifiable-minors')&&!restricted;
    const permitted=years=>W.identifiableAgeAllowed(years,can)&&(!unknownOnly||years===null);

    if (id==='voters') {
      const summary=W.voterSummary(D.residents,location,asOf);
      if(!W.canDiscloseVoterCounts(can,summary,Boolean(location))){
        return {category:{...category,unavailable:true,note:'Reported voter figures are withheld for privacy.'},
          location,unit,restricted:true,count:null};
      }
      const {entries}=summary;
      const options = Object.keys(W.voterLabels);
      const activeDetail = options.includes(detail) ? detail : '';
      const rows = entries.filter(({classification,age})=>permitted(age)&&(!activeDetail||classification===activeDetail))
        .map(({record,classification,age,ageRequirement,ageReview})=>({...record,age,voterLabel:W.voterLabels[classification],
          voterAgeEvidence:can('review-resident')?ageRequirement+(ageReview?' · Review recorded claim':''):undefined}));
      return ordinary({category,location,unit,restricted,rows,options,activeDetail});
    }
    if (category.householdField) {
      const visits = approvedHouseholds(W.read().visits);
      const count = visits.filter(v => (!location || v.address?.purok === location)
        && v.housing?.[category.householdField] === 'Yes').length;
      return {category, location, unit, restricted, count:interval(count)};
    }

    const index = {};
    if (category.id === 'renters') {
      index.rented = new Set(W.currentOccupancies().filter(o => o.tenure === 'Rented').map(o => o.household));
    }
    if (category.id === 'owners') {
      index.owners = new Set(D.businesses.filter(b => b.owner).map(b => b.owner));
    }
    const population=(category.historical?D.residents.filter(W.hasVerifiedIdentity):W.verifiedResidents(D.residents,asOf)).filter(scope);
    if (restricted) {
      const count = population.filter(r=>category.matches(r,index,asOf)).length;
      return {category, location, unit, restricted, count:interval(count)};
    }
    const scoped = W.withCurrentAges(population,asOf).filter(r=>permitted(r.age)&&category.matches(r,index,asOf));
    if (category.id === 'farmers') {
      const farmers = scoped.map(resident => ({...resident, farm:W.farmProfile(resident)}));
      const options = W.farmingTypes;
      const activeDetail = options.includes(detail) ? detail : '';
      const typed = farmers.filter(r => !activeDetail || r.farm.types.includes(activeDetail));
      const products = r => activeDetail ? r.farm.productsByType[activeDetail] || [] : Object.values(r.farm.productsByType).flat();
      const productOptions = [...new Set(typed.flatMap(products).filter(Boolean))].sort();
      const roleOptions = [...new Set(typed.map(r=>r.farm.role).filter(selected))].sort();
      const activeProduct = productOptions.includes(product) ? product : '';
      const activeRole = roleOptions.includes(role) ? role : '';
      const rows = typed.filter(r => (!activeProduct || products(r).includes(activeProduct)) && (!activeRole || r.farm.role===activeRole));
      return ordinary({category,location,unit,restricted,rows,options,activeDetail,productOptions,roleOptions,activeProduct,activeRole});
    }
    const options = category.filter ? [...new Set(scoped.map(r => r[category.detail]).filter(selected))].sort() : [];
    const activeDetail = options.includes(detail) ? detail : '';
    const rows = activeDetail ? scoped.filter(r => r[category.detail] === activeDetail) : scoped;
    return ordinary({category,location,unit,restricted,rows,options,activeDetail});
  }

  function ordinary(report) {
    const {location,rows} = report;
    const counts = new Map();
    for (const row of rows) counts.set(row.purok, (counts.get(row.purok) || 0) + 1);
    const breakdown = (location ? [location] : D.PUROKS).map(p => ({purok:p, count:counts.get(p) || 0}));
    const other = rows.length - breakdown.reduce((sum, row) => sum + row.count, 0);
    if (other) breakdown.push({purok:'Unspecified', count:other});
    return {...report,count:rows.length,breakdown};
  }

  BIMS.residentDirectory = { access, query };
})();

