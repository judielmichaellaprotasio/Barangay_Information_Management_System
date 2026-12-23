/* Browser-session workflow adapter. Replace with authenticated API calls during backend integration. */
(function () {
  const { data: D, util: U } = BIMS;
  const key = 'bims-workspace-v2:' + D.BARANGAY.code + ':' + D.BARANGAY.name;
  const yes = ['Yes','No','Unknown','Not disclosed'];
  const f = (n,l,t,o,extras={}) => ({n,l,t,o,...extras});
  const nondisclosure = 'Prefer not to disclose';
  const publicSexOptions = ['Male','Female','Intersex',nondisclosure];
  const selfDescribe = 'Other / Self-describe';
  const demoIdentityFields = [
    f('gender','Gender identity (optional)','select',['Man','Woman','Transgender Man','Transgender Woman','Non-binary',selfDescribe,nondisclosure],{restricted:'sensitive'}),
    f('genderOther','Self-described gender identity','text',null,{restricted:'sensitive',when:['gender',selfDescribe]}),
    f('orientation','Sexual orientation (optional)','select',['Straight / Heterosexual','Gay','Lesbian','Bisexual','Pansexual','Asexual',selfDescribe,nondisclosure],{restricted:'sensitive'}),
    f('orientationOther','Self-described sexual orientation','text',null,{restricted:'sensitive',when:['orientation',selfDescribe]}),
    f('lgbtqSelfIdentification','Voluntary LGBTQ+ self-identification','select',['Yes','No',nondisclosure],{restricted:'sensitive'})
  ];
  const identityKeys = new Set([...demoIdentityFields.map(field=>field.n.toLowerCase()),
    'genderidentity','sexualorientation','lgbtq','lgbtqidentity','identitydemo']);
  const confidentialIdKey=key=>/^(?:pcn|psn|philsysnumber|philsyscardnumber|nationalidnumber)$/.test(key.toLowerCase().replace(/[^a-z]/g,''));
  const identityKey = key => identityKeys.has(key.toLowerCase().replace(/[^a-z]/g,''));
  // Prototype demo parts (fictional National ID sample, identity preview) were limited to
  // localhost. They now run on any host (GitHub Pages, artifact preview) so reviewers see the
  // full form. Sensitive collection still stays off unless config.js turns it on.
  const isLocalDemo = () => ['http:','https:','file:'].includes(window.location?.protocol);
  const identityPreviewFields = () => isLocalDemo()&&!identityDemoEnabled() ? demoIdentityFields.map(field=>({...field,restricted:undefined,optional:true})) : [];
  const identityDemoEnabled = () => isLocalDemo() && window.BIMS_CONFIG?.demo?.sensitiveIdentityCollection === true;
  const formChoices = window.BIMS_CONFIG?.formChoices || {};
  const extraChoices = key => Array.isArray(formChoices[key])
    ? formChoices[key].filter(value=>typeof value==='string').map(value=>value.trim()).filter(value=>value&&!/[|;]/.test(value)) : [];
  const choicesWith = (base,key) => [...new Set([...base.filter(choice=>choice!=='Other'),...extraChoices(key).filter(choice=>choice!=='Other'),'Other'])];
  const incomeRanges = Object.freeze(extraChoices('annualIncomeRanges').length ? [...new Set(extraChoices('annualIncomeRanges'))] :
    ['No income','Below PHP 50,000','PHP 50,000-99,999','PHP 100,000-199,999','PHP 200,000-499,999','PHP 500,000 and above','Unknown',nondisclosure]);
  const contactLabels = {own:'Resident’s own mobile number',household:'Household member mobile number',guardian:'Parent or guardian mobile number',
    authorized:'Authorized contact person mobile number',none:'No available contact number'};
  const otherContact = values=>['household','guardian','authorized'].includes(values.contactMethod);
  const ownPhoneExpected = values=>values.contactMethod==='own';
  const mobileFormatHelp='Use 11 digits starting with 09 or the equivalent +639 format.';
  const normalizeMobile = value => {
    const input=String(value??'').trim();
    const compact=input.replace(/[\s()-]/g,'');
    return /^09\d{9}$/.test(compact) ? compact : /^\+639\d{9}$/.test(compact) ? '0'+compact.slice(3) : '';
  };
  const evidenceMethods=['National ID or Digital National ID','Other approved government-issued ID','Birth certificate','School ID',
    'Other approved evidence','Present documents at the barangay hall','No available identity document'];
  const birthEvidenceMethods=['Birth certificate','Birth registration in progress','No birth certificate yet',
    'Other approved evidence','Present documents at the barangay hall','Barangay-assisted verification','No available identity document'];
  const idAvailability=['National ID available','Registered but awaiting issuance','No National ID','Unknown'];
  const nationalIdUnavailable=(values={})=>['Registered but awaiting issuance','No National ID'].includes(values.nationalIdAvailability);
  const identityMethodUnavailable=(choice,values)=>choice===evidenceMethods[0]&&nationalIdUnavailable(values);
  const contactFields=[
    f('contactMethod','Primary contact response','select',Object.keys(contactLabels),{labels:contactLabels}),
    f('contactProxy','Contact person’s mobile number','tel',null,{when:otherContact,depends:['contactMethod'],req:1,workflowPhone:true}),
    f('contactPerson','Contact person name','text',null,{when:otherContact,depends:['contactMethod'],req:1}),
    f('contactRelationship','Relationship to contact person','text',null,{when:otherContact,depends:['contactMethod'],req:1}),
    f('contactPermission','The contact person permits use of this number','check',null,{when:otherContact,depends:['contactMethod'],req:1}),
    f('contactException','Explain why no contact number is available','textarea',null,{when:['contactMethod','none'],req:1}),
    f('alternativeContact','Alternative mobile number','tel',null,{workflowPhone:true})
  ];
  const evidenceFields=[
    f('nationalIdAvailability','National ID availability','select',idAvailability),
    f('identityMethod','Identity evidence method','select',[...new Set([...evidenceMethods,...birthEvidenceMethods])]),
    f('identityException','Explain why identity evidence is unavailable','textarea',null,{when:['identityMethod','No available identity document'],
      req:1,requiredWhen:values=>!newborn(values)})
  ];
  const officialSenior=[
    f('seniorRegistration','Official Senior Citizen registration','select',yes),
    f('seniorNumberException','Senior Citizen number exception','select',['Number unavailable for verification'],{req:true,when:values=>values.seniorRegistration==='Yes'&&!String(values.seniorNumber??'').trim(),depends:['seniorRegistration','seniorNumber']})
  ];
  const addressDetailFields=[
    f('householdNumberStatus','Household number response','select',['Assigned and known','Not yet assigned','Unknown'],{req:1}),
    f('streetStatus','Street or sitio response','select',['Street or sitio available','No street or sitio','Unknown'],{req:1}),
    f('landmarkStatus','Landmark response','select',['Landmark available','No landmark available','Unknown'],{req:1})
  ];
  const isAdult=(dob,date=philippineToday())=>age(text(dob),date)>=18;
  const entryAge=values=>age(text(values.dob),referenceDate(values));
  const newborn=values=>entryAge(values)===0;
  const earlyChild=values=>{const years=entryAge(values);return years!==null&&years<5;};
  const personalLivelihood=values=>{const years=entryAge(values);return years!==null&&years>=5;};
  const submitterRoles={self:'Myself',parent:'My child',guardian:'A resident I am a guardian for',
    authorized:'A resident I am authorized to help',barangay_assisted:'A resident with barangay assistance'};
  const submitterRoleUnavailable=(choice,values)=>choice==='self'&&!adultOnReferenceDate(values);
  const submitterFeedback=values=>{
    const eligibility='Public self-registration is available from age 18.';
    if(entryAge(values)!==null) return adultOnReferenceDate(values)?eligibility:
      eligibility+' Choose an assisted option for this resident.';
    return (text(values.dob)?'Enter a valid date of birth on or before today.':'Enter the resident’s date of birth to check eligibility.')+
      ' '+eligibility;
  };
  const assisted=values=>Boolean(values.submitterRole&&values.submitterRole!=='self'&&Object.hasOwn(submitterRoles,values.submitterRole));
  const submitterFields=[
    f('submitterRole','Who are you filling out this form for?','select',Object.keys(submitterRoles),
      {labels:submitterRoles,req:1,optionUnavailable:submitterRoleUnavailable,choiceFeedback:submitterFeedback}),
    f('submitterName','Name of person submitting','text',null,{when:assisted,depends:['submitterRole'],req:1}),
    f('submitterRelationship','Your relationship to this resident','text',null,{when:assisted,depends:['submitterRole'],req:1}),
    f('submitterDeclaration','I declare that I am authorized to submit this resident’s information. Staff will verify my authority.',
      'check',null,{when:assisted,depends:['submitterRole'],req:1})
  ];
  const submitterRelationships={
    parent:['Parent'],
    guardian:['Legal guardian','Guardian'],
    authorized:['Spouse','Child','Sibling','Relative','Caregiver','Authorized representative'],
    barangay_assisted:['Barangay staff','Relative','Caregiver','Authorized representative']
  };
  const publicSubmitterFields=submitterFields.map(field=>field.n==='submitterRelationship'?{
    ...field,t:'select',o:[...new Set(Object.values(submitterRelationships).flat()),'Other'],
    optionUnavailable:(choice,values)=>Boolean(choice&&choice!=='Other'&&!submitterRelationships[values.submitterRole]?.includes(choice)),
    hideUnavailable:true
  }:field).concat([
    f('submitterRelationshipOther','Specify your relationship','text',null,{when:['submitterRelationship','Other'],req:true}),
    f('submitterEmail','Submitter’s email for this request','email',null,{when:assisted,depends:['submitterRole']})
  ]);
  const contactRelationships={
    household:['Parent','Grandparent','Sibling','Relative','Spouse','Partner','Child','Stepchild','Household member','Caregiver'],
    guardian:[...submitterRelationships.parent,...submitterRelationships.guardian,'Grandparent','Relative','Caregiver'],
    authorized:[...submitterRelationships.authorized,'Parent','Grandparent','Legal guardian','Guardian','Partner','Barangay staff','Friend']
  };
  const adultContactRelationships=new Set(['Spouse','Partner']);
  const newbornContactRelationships=new Set(['Child','Stepchild']);
  const contactOrder=['contactMethod','contactPerson','contactRelationship','contactRelationshipOther','contact',
    'contactProxy','alternativeContact','contactPermission','contactException','email','contactEmail'];
  function contactIntakeFields(fields,type) {
    const byName=new Map(fields.map(field=>[field.n,field]));
    byName.set('contactRelationshipOther',f('contactRelationshipOther','Specify the contact person’s relationship','text',null,
      {when:values=>otherContact(values)&&values.contactRelationship==='Other',depends:['contactMethod','contactRelationship'],req:true,span:'all'}));
    byName.set('contactEmail',f('contactEmail','Contact person’s email','email',null,{when:otherContact,depends:['contactMethod']}));
    return contactOrder.map(name=>{
      const field=byName.get(name);
      if(name==='contactMethod')return {...field,span:'all'};
      if(name==='contactRelationship')return {...field,l:"Contact person's relationship to the resident",t:'select',
        o:[...new Set(Object.values(contactRelationships).flat()),'Other'],hideUnavailable:true,
        optionUnavailable:(choice,values)=>Boolean(choice&&choice!=='Other'&&
          (!contactRelationships[values.contactMethod]?.includes(choice)||
          adultContactRelationships.has(choice)&&!adultOnReferenceDate(values)||
          newbornContactRelationships.has(choice)&&newborn(values)))};
      if(name==='alternativeContact')return {...field,when:values=>values.contactMethod!=='none',depends:['contactMethod'],hint:mobileFormatHelp};
      if(field.t==='tel')return {...field,l:name==='contact'?'Resident’s primary mobile number':'Contact person’s primary mobile number',
        hint:mobileFormatHelp};
      if(name==='contactPermission')return {...field,l:'The contact person permits use of these contact details',span:'all'};
      if(name==='email'&&type!=='Update request')return {...field,eligible:values=>!newborn(values),eligibilityDepends:['dob']};
      return field;
    });
  }
  function contactSource(values) {
    const {contactRelationshipOther,contactEmail,...answers}=values;
    if(answers.contactRelationship==='Other')answers.contactRelationship=contactRelationshipOther;
    return {values:answers,contactEmail};
  }
  const exposedChoice=value=>Boolean(value&&!['Not disclosed',nondisclosure,'Unknown','Not yet determined','Not yet assessed',
    'Not recorded','Not applicable'].includes(value));
  const occupations = choicesWith(['Farmer','Farm Worker','Fisherfolk','Livestock / Poultry Worker','Government Employee',
    'Private Employee','Teacher','Healthcare Worker','Construction Worker','Driver','Vendor','Business Owner',
    'Domestic Worker','Service Worker','Skilled Worker','Freelancer','Professional','Other'],'occupations');
  const farmingOccupations = ['Farmer','Farm Worker','Livestock / Poultry Worker'];
  const farmingProducts = {
    'Crop Farming':choicesWith(['Rice','Corn','Banana','Coconut','Vegetables','Fruit Trees','Root Crops','Cacao'],'crops'),
    'Livestock Farming':choicesWith(['Cattle','Carabao','Swine','Goat','Sheep'],'livestock'),
    'Poultry Farming':choicesWith(['Chicken','Duck','Quail'],'poultry'),
    'Aquaculture':choicesWith(['Tilapia','Bangus','Catfish'],'aquaculture')
  };
  const farmingTypes = [...Object.keys(farmingProducts),'Other'];
  const relationships = ['Head','Spouse','Partner','Child','Adopted Child','Stepchild','Parent','Sibling',
    'Grandparent','Grandchild','Uncle or aunt','Nephew or niece','Cousin','In-law','Relative','Non-relative','Other'];
  const businessCategories = [...D.businessCategories, 'Other'].sort();
  const businessLocations = [...D.PUROKS,'Outside barangay','Unknown'];
  const isLocalEstablishment = business => D.PUROKS.includes(business.purok);
  const familyMethods = ['None','Pills','Injectable','Implant','IUD','Condom','Natural method','Permanent method','Other','Unknown','Not disclosed'];
  const exclusiveFamilyMethods = ['None','Unknown','Not disclosed'];
  const text = value => String(value ?? '').trim();

  const voterLabels = Object.freeze({
    registered_local: 'Registered in Barangay ' + D.BARANGAY.name,
    registered_elsewhere: 'Registered elsewhere',
    not_registered: 'Not Registered',
    unknown: 'Unknown',
    registered_location_unknown: 'Registered (location unknown)',
    not_disclosed: 'Not disclosed'
  });
  const voterChoices = ['registered_local','registered_elsewhere','not_registered','unknown','not_disclosed'];
  const voterKey = value => text(value).replace(/\s+/g,' ').toLowerCase();
  const localVoterLocations = new Set(['this barangay',D.BARANGAY.name,'Barangay '+D.BARANGAY.name].map(voterKey));
  const outsideVoterLocations = new Set([
    'other barangay','outside barangay','registered elsewhere','another city or municipality','another province',
    'another barangay in the same city/municipality','another barangay in '+D.BARANGAY.city
  ].map(voterKey));

  function voterChoice(value) {
    const key = voterKey(value);
    if(key==='prefer not to disclose')return 'not_disclosed';
    return voterChoices.find(choice=>choice===key || voterKey(voterLabels[choice])===key);
  }

  function voterClassification(record) {
    const choice = voterChoice(record.voter);
    if (choice) return choice;
    const status = voterKey(record.voter);
    if (status === 'registered') {
      const location = voterKey(record.voterLoc);
      if (localVoterLocations.has(location)) return 'registered_local';
      if (outsideVoterLocations.has(location)) return 'registered_elsewhere';
      return 'registered_location_unknown';
    }
    return !status || ['not disclosed','prefer not to disclose','not recorded'].includes(status) ? 'not_disclosed' : 'unknown';
  }

  function voterReviewNeeded(values) {
    const classification = voterClassification(values);
    return classification==='registered_location_unknown' ||
      classification==='unknown' && voterKey(values.voter)!=='unknown' ||
      classification==='not_disclosed' && Boolean(text(values.voterLoc));
  }

  function displayField(field,values) {
    const answer=values[field.n];
    if(Object.hasOwn(field.labels||{},answer))return field.labels[answer];
    if(field.n!=='voter')return answer;
    const status = text(values.voter);
    const classification = voterClassification(values);
    const label = voterLabels[classification];
    if (voterChoices.includes(status)) return label;
    const review = voterReviewNeeded(values);
    if (!status) return review ? label + ' (review legacy location)' : label;
    return label + ' (legacy: ' + status + (review ? ', review source' : '') + ')';
  }

  function hasVerifiedIdentity(record) {
    return record?.status === 'Verified' || record?.verificationStatus === 'Verified' &&
      ['Inactive','Transferred','Deceased'].includes(record.status);
  }

  function verifiedResidents(records = D.residents,date=philippineToday()) {
    const byId = new Map(records.filter(record=>typeof record?.id==='string' && record.id.trim()).map(record=>[record.id,record]));
    return [...byId.values()].filter(record=>record.status==='Verified'&&(!validDate(record.since)||record.since<=date));
  }

  function voterSummary(records = D.residents,purok = '',asOf=philippineToday(),{ageEvidence=true}={}) {
    const counts = Object.fromEntries(Object.keys(voterLabels).map(key=>[key,0]));
    const byPurok = Object.fromEntries((purok ? [purok] : D.PUROKS).map(name=>[name,{...counts}]));
    const entries = [];
    for (const record of verifiedResidents(records,asOf)) {
      if (purok && record.purok !== purok) continue;
      const classification = voterClassification(record);
      const home = Object.hasOwn(byPurok,record.purok) ? record.purok : 'Unspecified';
      byPurok[home] ??= Object.fromEntries(Object.keys(voterLabels).map(key=>[key,0]));
      byPurok[home][classification]++;
      counts[classification]++;
      if(!ageEvidence)continue;
      const years=age(record.dob,asOf);
      const ageRequirement=years===null?'Age not verified':years>=18?'Meets ordinary age requirement':'Below ordinary age requirement';
      entries.push({record,classification,age:years,ageRequirement,ageReview:classification.startsWith('registered_')&&!(years>=18)});
    }
    return {counts,byPurok,entries};
  }
  function canDiscloseVoterCounts(can,summary,filtered=false) {
    return can('sensitive')&&can('residents')||!filtered&&
      [summary.counts,...Object.values(summary.byPurok)].every(group=>
        Object.values(group).every(count=>count===0||count>=5));
  }

  function voterWrite(values,previous) {
    const status = text(values.voter);
    const location = text(values.voterLoc);
    if (previous && !voterChoices.includes(status) && status === text(previous.voter) && location === text(previous.voterLoc)) {
      const retained = {...values};
      for (const name of ['voter','voterLoc']) {
        if (Object.hasOwn(previous,name)) retained[name]=previous[name];
        else delete retained[name];
      }
      return retained;
    }
    if (status && !voterChoices.includes(status)) throw Error('Select a valid reported voter registration status.');
    const next = {...values};
    const staleLocation = previous && !voterChoices.includes(text(previous.voter)) &&
      location===text(previous.voterLoc) && voterClassification(previous)!=='registered_elsewhere';
    if (status !== 'registered_elsewhere' || staleLocation) delete next.voterLoc;
    if (Object.hasOwn(next,'voter')) next.voter = status;
    return next;
  }

  function clearUnselectedVoterLocation(values,previous,selected) {
    if (selected.includes('voter') && !selected.includes('voterLoc') && values.voter !== previous.voter) delete values.voterLoc;
  }

  const selections = value => (Array.isArray(value) ? value : text(value).split(/[|;]/)).map(text).filter(Boolean);
  const legacyFarm = value => {
    const job = text(value);
    return !/^(?:former|retired|non[- ]|ex[- ])/i.test(job)
      && /\b(?:farmers?|farming|farm (?:workers?|operators?)|magsasaka)\b/i.test(job);
  };
  const isFarmer = resident => {
    const jobs=[resident.occupation,...selections(resident.additionalOccupations)];
    if(jobs.includes('Other')) jobs.push(resident.occupationOther);
    return jobs.some(job => farmingOccupations.includes(job) || legacyFarm(job));
  };
  const isFisherfolk = resident => [resident.occupation,...selections(resident.additionalOccupations)].includes('Fisherfolk');
  const fishingFields = [
    f('fishingType','Type of fishing or livelihood','select',['Inland Fishing','Coastal Fishing','Aquaculture','Other','Not recorded'],
      {when:isFisherfolk, depends:['occupation','additionalOccupations']}),
    f('fishingOther','Specify fishing livelihood','text',null,{when:['fishingType','Other']})
  ];
  function farmProfile(resident) {
    const legacy = D.farmers?.find(record => record.resident === resident.id);
    const previousType = legacy?.type || '';
    const mappedType = /livestock/i.test(previousType) ? 'Livestock Farming'
      : /poultry/i.test(previousType) ? 'Poultry Farming'
      : /aqua/i.test(previousType) ? 'Aquaculture' : /crop|farming/i.test(previousType) ? 'Crop Farming' : '';
    const types = resident.farmingTypes == null && mappedType ? [mappedType] : selections(resident.farmingTypes).filter(type=>type!=='Unknown');
    const productsByType = Object.fromEntries(Object.keys(farmingProducts).map((type,i)=>{
      const field = ['cropProducts','livestockProducts','poultryProducts','aquacultureProducts'][i];
      const products = selections(resident[field]).filter(product=>product!=='Unknown').map(product=>product==='Other'&&resident[field+'Other']?resident[field+'Other']:product);
      return [type,products];
    }));
    if (resident.farmingTypes == null && mappedType && legacy?.products) {
      productsByType[mappedType] = String(legacy.products).split(',').map(text).filter(Boolean);
    }
    const role = resident.farmingRole === 'Other' && resident.farmingRoleOther ? resident.farmingRoleOther
      : resident.farmingRole ?? (legacy?.arrangement === 'Landowner' ? 'Farm Owner' : legacy?.arrangement || '');
    return {types,productsByType,role};
  }
  const familyMethod = f('personFamilyPlanning','Family planning methods','multi',familyMethods,{restricted:'health',exclusive:exclusiveFamilyMethods});
  const livestockFields = [
    f('farmingTypes','Farming types','multi',[...farmingTypes,'Unknown'],{exclusive:['Unknown'],when:isFarmer,depends:['occupation','additionalOccupations','occupationOther']}),
    ...Object.entries(farmingProducts).flatMap(([type,options],i)=>{
      const n=['cropProducts','livestockProducts','poultryProducts','aquacultureProducts'][i];
      return [f(n,type+' products / animals','multi',[...options,'Unknown'],{exclusive:['Unknown'],when:['farmingTypes',type]}),
        f(n+'Other','Other '+type.toLowerCase()+' products / animals','text',null,{when:[n,'Other'],req:1})];
    }),
    f('farmingTypeOther','Other farming type','text',null,{when:['farmingTypes','Other'],req:1}),
    f('farmingRole','Role in farming','select',['Farm Owner','Tenant Farmer','Farm Worker','Farm Operator','Other','Not recorded'],{when:isFarmer,depends:['occupation','additionalOccupations','occupationOther']}),
    f('farmingRoleOther','Other farming role','text',null,{when:['farmingRole','Other']})
  ];
  const conditionMatches = (field,values) => {
    if (!field.when) return true;
    if (typeof field.when === 'function') return field.when(values);
    const [name, expected] = field.when;
    return [values[name],...selections(values[name])].some(value => value === expected);
  };
  const fieldActive = (field, values, fields = staffFields, allowLegacyParent = true) => {
    if(field.eligible&&!field.eligible(values))return false;
    const oldDetail = allowLegacyParent && field.legacyParent && !text(values[field.when[0]]) && text(values[field.n]);
    const legacyDetail = allowLegacyParent && field.legacyWhen?.(values);
    if (!oldDetail && !legacyDetail && !conditionMatches(field, values)) return false;
    const parent = Array.isArray(field.when) ? fields.find(f => f.n === field.when[0]) : null;
    return !parent || fieldActive(parent, values, fields,allowLegacyParent);
  };
  const conditionKeys = (field, fields = staffFields) => {
    const eligibility=field.eligibilityDepends||[];
    if (typeof field.when === 'function') return [...eligibility,...(field.depends||[])];
    if (!field.when) return eligibility;
    const parent = fields.find(f => f.n === field.when[0]);
    return [...eligibility,field.when[0],...(parent ? conditionKeys(parent,fields) : [])];
  };
  function pruneInactive(values, fields) {
    for (const field of fields) if (!fieldActive(field,values,fields)) delete values[field.n];
    return values;
  }

  const publicGroups = [
    ['Personal information', [
      f('last','Last name','text',null,{req:1}),f('first','First name','text',null,{req:1}),f('middle','Middle name (if any)'),f('suffix','Suffix'),
      f('dob','Date of birth','date',null,{req:1}),f('contact','Mobile number (if available)','tel',null,{workflowPhone:true,when:values=>values.contactMethod!=='none',depends:['contactMethod'],req:true,requiredWhen:ownPhoneExpected}),
    ]],
    ['Address & household', [
      f('purok','Purok','select',D.PUROKS,{req:1}),f('house','Household number or house label'),f('street','Street or sitio'),
      f('since','Living at this address since','date'),f('residencyType','Residency type','select',['Permanent','Temporary','Unknown','Not disclosed']),f('hhRole','Role in the household','select',['Household head','Household member']),
      f('hhHead','Household head’s full name'),f('relation','Relationship to household head','select',relationships),
      f('addressNote','Landmark or address details','textarea',null,{span:'all'}),
    ]]
  ];
  const publicFields = publicGroups.flatMap(g=>g[1]);
  const personGroups = [
    ['Identity', [...publicGroups[0][1],f('sex','Sex','select',[...publicSexOptions,'Not recorded'],{legacy:true}),f('civil','Civil status','select',['Single','Married','Widowed','Separated','Annulled','Other','Not recorded','Unknown','Not applicable',nondisclosure]),f('pob','Place of birth'),f('citizenship','Citizenship','select',['Filipino','Dual citizen','Other citizenship','Unknown',nondisclosure]),...contactFields,...evidenceFields,f('email','Email','email')]],
    ['Education & livelihood', [f('earlyEducation','Report applicable early-childhood education','select',['Yes']),
      f('education','Educational attainment','select',['None (pre-school)','Elementary Level','Elementary Graduate','Junior High School Level','Junior High School Graduate','Senior High School Level','Senior High School Graduate','College Level','College Graduate','Vocational / Technical','Postgraduate','Other','Not recorded','Unknown','Not applicable',nondisclosure]),f('employment','Employment status','select',['Employed','Self-Employed','Unemployed','Student','Retired','Homemaker','Unable to work','Other','Not recorded','Unknown','Not applicable',nondisclosure]),f('individualIncome','Individual annual income','select',incomeRanges,{restricted:'sensitive',when:adultOnReferenceDate,depends:['dob']}),f('occupation','Primary occupation','select',['Not applicable',...occupations],{legacy:true}),
      f('additionalOccupations','Additional occupations','multi',occupations,{span:'all',showSelections:true,excludeChoice:'occupation'}),
      f('occupationOther','Specify other occupation','text',null,{when:values => values.occupation === 'Other' || selections(values.additionalOccupations).includes('Other'),depends:['occupation','additionalOccupations'],req:1}),
      ...livestockFields,...fishingFields,f('businessOwner','Owns or operates a business','select',yes),f('declaredBusinessName','Declared business name','text',null,{when:['businessOwner','Yes']}),f('declaredBusinessType','Nature of business','select',businessCategories,{legacy:true,when:['businessOwner','Yes']}),
      f('declaredBusinessTypeOther','Other business type','text',null,{when:['declaredBusinessType','Other']}),
      f('declaredBusinessPurok','Business location','select',businessLocations,{when:['businessOwner','Yes']}),f('declaredBusinessLocation','Business street or address','text',null,{when:['businessOwner','Yes']})]],
    ['Social & demographic information', [f('seniorStatus','Senior citizen (reported status)','select',yes),f('seniorNumber','Senior citizen number','text',null,{restricted:'sensitive',when:values=>values.seniorRegistration==='Yes'||!values.seniorRegistration&&values.seniorStatus==='Yes',depends:['seniorRegistration','seniorStatus']}),...officialSenior,f('soloStatus','Solo parent','select',[...yes,nondisclosure]),f('voter','Voter registration (reported status)','select',voterChoices,{legacy:true,labels:voterLabels}),f('voterLoc','Registration location','text',null,{when:['voter','registered_elsewhere'],legacyWhen:values=>!voterChoices.includes(text(values.voter))&&Boolean(text(values.voterLoc))}),f('religion','Religion','select',['Roman Catholic','Islam','Iglesia ni Cristo','Seventh-day Adventist','Born Again Christian','Other Christian denomination','Other','None','No religion','Unknown','Not yet determined','Not disclosed',nondisclosure],{restricted:'sensitive',legacy:true}),
      f('religionOther','Other religion','text',null,{restricted:'sensitive',when:['religion','Other']}),f('ip','Indigenous affiliation','select',[...yes,'Not yet determined',nondisclosure],{restricted:'sensitive'}),f('tribe','Tribe / indigenous group','select',[...choicesWith(D.TRIBES,'tribes'),'Not disclosed',nondisclosure],{restricted:'sensitive',legacy:true,when:['ip','Yes']}),
      f('tribeOther','Self-described tribe or indigenous group','text',null,{restricted:'sensitive',when:['tribe','Other']}),f('pwdStatus','PWD','select',[...yes,'Not yet assessed',nondisclosure],{restricted:'sensitive'}),f('pwdClass','Reported disability classification','select',['Physical / Orthopedic','Visual','Hearing','Speech and language','Intellectual','Learning','Psychosocial','Mental','Other','Not specified','Not disclosed'],{restricted:'sensitive',legacy:true,when:['pwdStatus','Yes']}),
      f('pwdClassOther','Other reported classification','text',null,{restricted:'sensitive',when:['pwdClass','Other']}),f('pwdNumber','PWD ID number','text',null,{restricted:'sensitive',when:['pwdStatus','Yes']})]],
    ['Health information', [f('philhealthStatus','PhilHealth membership','select',yes,{restricted:'health'}),f('philhealth','PhilHealth number (if available)','text',null,{restricted:'health',when:['philhealthStatus','Yes'],legacyParent:true}),f('yakap','YAKAP member','select',yes,{restricted:'health'}),f('yakapType','YAKAP classification','select',['Private','Government','Unknown'],{restricted:'health',when:['yakap','Yes']}),f('healthCondition','Reported health status','select',['No reported condition','With reported condition','Unknown','Not disclosed'],{restricted:'health'}),
      f('healthStatus','Optional health details','textarea',null,{restricted:'health',span:'all',when:['healthCondition','With reported condition'],legacyParent:true})]],
  ];
  const censusExcluded = new Set(['pob','email',...evidenceFields.map(field=>field.n)]);
  const censusPersonGroups = personGroups.map(([title, fields]) => [title, fields.filter(field => !censusExcluded.has(field.n))]);
  const seniorAgeField = f('seniorAgeStatus','Senior citizen (age-based)','text',null,{readOnly:true});
  const seniorDateField = f('seniorAgeAsOf','Senior classification reference date');
  const withSeniorHistory = ([title, fields]) => [title, title === 'Social & demographic information'
    ? [...fields, seniorAgeField, seniorDateField] : fields];
  const seniorDetails=['seniorRegistration','seniorNumber','seniorNumberException'];
  const referenceDate=values=>values.ageReferenceDate??philippineToday();
  function adultOnReferenceDate(values) {
    return isAdult(values.dob,referenceDate(values));
  }
  const eligibleSenior=values=>seniorAgeStatus(text(values.dob),referenceDate(values))==='Yes';
  const confirmedSenior=values=>eligibleSenior(values)&&values.seniorRegistration==='Yes';
  const seniorIntakeField=(field,required=true)=>{
    if(field.n==='seniorStatus'||field.n==='seniorAgeStatus')return seniorAgeField;
    if(field.n==='seniorRegistration')return {...field,req:required,when:eligibleSenior,depends:['dob']};
    if(field.n==='seniorNumber')return {...field,req:true,optionalWhenShown:true,when:confirmedSenior,
      requiredWhen:values=>!text(values.seniorNumberException),depends:['dob','seniorRegistration','seniorNumberException']};
    if(field.n==='seniorNumberException')return {...field,when:values=>confirmedSenior(values)&&!text(values.seniorNumber),
      depends:['dob','seniorRegistration','seniorNumber']};
    return field;
  };
  function checkSeniorIntake(values,date){
    if(seniorAgeStatus(text(values.dob),date)==='Yes')return;
    const entered=seniorDetails.some(field=>text(values[field])&&
      (field!=='seniorNumber'||!text(values.seniorStatus)||text(values.seniorRegistration)));
    if(entered)throw Error('Official Senior Citizen information requires age 60 or older on the applicable date.');
  }
  const censusPersonFields = [...censusPersonGroups.map(withSeniorHistory).flatMap(([, fields]) => fields),familyMethod];
  const censusIntakeFields = [...censusPersonGroups.flatMap(([, fields]) => fields.map(field=>seniorIntakeField(field))),familyMethod];
  const staffGroups = [...personGroups.slice(0,1),[publicGroups[1][0],[...publicGroups[1][1],...addressDetailFields.map(field=>({...field,req:false}))]],...personGroups.slice(1),['Individual family planning',[familyMethod]]];
  const livelihoodNames=new Set(['employment','occupation','additionalOccupations','occupationOther','businessOwner',
    'declaredBusinessName','declaredBusinessType','declaredBusinessTypeOther','declaredBusinessPurok','declaredBusinessLocation',
    ...livestockFields.map(field=>field.n),...fishingFields.map(field=>field.n)]);
  const isHeadChoice=choice=>['Head','Household head'].includes(choice);
  const headUnavailable=(choice,values)=>isHeadChoice(choice)&&!adultOnReferenceDate(values);
  const ownContactUnavailable=(choice,values)=>choice==='own'&&newborn(values);
  function entryField(field,{publicEntry=false}={}) {
    const {n}=field;
    let eligible,eligibilityDepends=['dob'];
    if(n==='earlyEducation')eligible=values=>earlyChild(values)&&entryAge(values)>0;
    if(n==='education'){
      eligible=values=>personalLivelihood(values)||earlyChild(values)&&entryAge(values)>0&&values.earlyEducation==='Yes';
      eligibilityDepends=['dob','earlyEducation'];
    }
    if(n==='civil'||livelihoodNames.has(n))eligible=personalLivelihood;
    if(n==='soloStatus')eligible=values=>!earlyChild(values);
    if(n==='personFamilyPlanning'){
      eligible=publicEntry?values=>adultOnReferenceDate(values)&&values.submitterRole==='self':adultOnReferenceDate;
      eligibilityDepends=publicEntry?['dob','submitterRole']:['dob'];
    }
    if(['hhRole','relation'].includes(n))return {...field,optionUnavailable:headUnavailable};
    if(n==='contactMethod')return {...field,optionUnavailable:ownContactUnavailable,...(publicEntry?{
      choiceFeedback:values=>newborn(values)?
        'A newborn does not need a personal number. Choose a contact person or select No available contact number.':
        'Use the resident’s own number if they have one, including when someone else submits for them.'
    }:{})};
    if(n==='contact')return {...field,l:'Resident’s own mobile number',when:values=>values.contactMethod==='own'||
      !values.contactMethod&&!newborn(values)&&!assisted(values),depends:['dob','contactMethod','submitterRole'],
      requiredWhen:ownPhoneExpected};
    return eligible?{...field,eligible,eligibilityDepends}:field;
  }
  const primaryOccupationRequired=values=>adultOnReferenceDate(values)&&['Employed','Self-Employed'].includes(values.employment);
  const requiredBusinessFields = ['declaredBusinessName','declaredBusinessType','declaredBusinessTypeOther','declaredBusinessPurok'];
  function intakeField(field) {
    if(field.n==='voter')return {...field,when:adultOnReferenceDate,depends:['dob']};
    if(field.n==='occupation')return {...field,req:true,requiredWhen:primaryOccupationRequired,
      optionUnavailable:(choice,values)=>choice==='Not applicable'&&primaryOccupationRequired(values)};
    if(requiredBusinessFields.includes(field.n))return {...field,req:1,legacy:false};
    if(field.n==='identityMethod')return {...field,optionUnavailable:identityMethodUnavailable};
    return field;
  }
  const staffIntakeGroups=staffGroups.map(([title,fields])=>[title,fields.map(field=>entryField(intakeField(seniorIntakeField(field))))]);
  const staffHistoryGroups = staffGroups.map(withSeniorHistory);
  const staffFields = staffGroups.flatMap(g=>g[1]);
  const censusFieldsForEntry=(historical=false)=>historical
    ? censusPersonFields.map(field=>({...field,req:['first','last'].includes(field.n),
      ...(field.n==='voter'?{l:'Original reported voter status',t:'text',o:undefined}:{}),
      ...(field.n==='voterLoc'?{when:undefined}:{}),
      ...(field.n==='individualIncome'?{when:undefined}:{}),
      ...(field.n==='seniorRegistration'?{when:undefined}:{}),
      ...(field.n==='seniorNumberException'?{req:false}:{})}))
    : censusIntakeFields.map(field=>entryField(field.n==='voter'?intakeField(field):field));
  const censusRelationshipField=()=>entryField(f('relation','Relationship to household head','select',relationships));
  const housingGroups = [
    ['Housing & occupancy', [
      f('construction','Type of house','select',['Concrete','Semi-Concrete','Wood','Light Materials','Bamboo / Nipa','Mixed Materials','Other','Unknown']),
      f('constructionOther','Describe other type of house','text',null,{when:['construction','Other'],format:/\p{L}/u,formatError:'Describe the other type of house.'}),
      f('condition','House status / physical condition (reported)','select',['Good Condition','Needs Minor Repair','Needs Major Repair','Poor Condition','Unsafe / Needs Inspection','Unknown']),
      f('tenure','Housing tenure','select',['Owner-Occupied','Rented','Shared','Family-Owned','Rent-free','Other','Unknown']),
      f('tenureOther','Describe other housing tenure','text',null,{when:['tenure','Other'],format:/\p{L}/u,formatError:'Describe the other housing tenure.'}),
      f('landlordStatus','Landlord / owner response','select',['Name supplied','Unknown'],{when:['tenure','Rented']}),
      f('landlord','Landlord / owner name (reported)','text',null,{restricted:'sensitive',when:['landlordStatus','Name supplied'],
        legacyWhen:values=>values.tenure==='Rented'&&!values.landlordStatus&&Boolean(text(values.landlord)),
        format:/^(?!Unknown$).*?\p{L}/isu,formatError:'Enter the reported name or select Unknown.'}),
    ]],
    ['Household facilities', [
      f('garbage','Garbage disposal','select',['Collected','Composting','Segregation / recycling','Disposal pit','Other','Unknown']),
      f('toilet','Type of toilet','select',['Water-sealed','Flush','Pit latrine','Shared facility','None','Other','Unknown']),
      f('water','Drinking water source','select',['Piped water','Deep well','Shallow well','Water refilling station','Spring','Other','Unknown']),
      f('drainage','Drainage','select',['Closed drainage','Open drainage','None','Other','Unknown']),
    ]],
    ['Social programs', [
      f('fourPs','4Ps membership','select',yes,{restricted:'sensitive'}),f('fourPsNumber','4Ps number','text',null,{restricted:'sensitive',when:['fourPs','Yes']}),
      f('fourPsException','4Ps number exception','select',['Number unavailable for verification'],{restricted:'sensitive',when:values=>values.fourPs==='Yes'&&!text(values.fourPsNumber),depends:['fourPs','fourPsNumber']}),
      f('ips','IPs','select',yes,{restricted:'sensitive'}),f('ipsNumber','IPs number','text',null,{restricted:'sensitive',when:['ips','Yes']}),
      f('ipsException','IPs number exception','select',['Number unavailable for verification'],{restricted:'sensitive',when:values=>values.ips==='Yes'&&!text(values.ipsNumber),depends:['ips','ipsNumber']}),
      f('householdIncome','Combined annual household income','select',incomeRanges,{restricted:'sensitive'})
    ]],
    ['Family planning', [f('familyPlanning','Family planning method','select',['None','Pills','Injectable','Implant','IUD','Condom','Natural method','Permanent method','Other','Unknown','Not disclosed'],{restricted:'health'})]]
  ];
  const housingFields = housingGroups.flatMap(g=>g[1]);
  const isPublicRegistration = record => ['Online census','Public registration'].includes(record?.source?.collection||record?.collection);
  const onlineAddressFields = publicGroups[1][1].filter(field => !['hhRole','hhHead','relation'].includes(field.n));
  function registrationAddressFields(type) {
    if(type==='Update request')return onlineAddressFields;
    return [...onlineAddressFields.map(field=>{
      if(field.n==='house')return {...field,when:['householdNumberStatus','Assigned and known'],req:1};
      if(field.n==='street')return {...field,when:['streetStatus','Street or sitio available'],req:1};
      if(field.n==='addressNote')return {...field,l:'Landmark or directions',when:['landmarkStatus','Landmark available'],req:1};
      if(field.n==='residencyType')return {...field,req:1};
      return field;
    }),...addressDetailFields].sort((left,right)=>{
      const order=['purok','householdNumberStatus','house','streetStatus','street','landmarkStatus','addressNote','residencyType','since'];
      return order.indexOf(left.n)-order.indexOf(right.n);
    });
  }
  const birthplace = personGroups[0][1].find(field=>field.n==='pob');
  const onlinePersonGroups = censusPersonGroups.map(withSeniorHistory).map(([title, original]) => {
    const fields = original.map(field => field.n === 'tribe' ? {...field, when:['ip','Yes']} : field);
    if (title === 'Identity') return [title,[...fields,birthplace,...evidenceFields]];
    if (title !== 'Health information') return [title, fields];
    return [title, [...fields, familyMethod]];
  });
  onlinePersonGroups.push(['Household relationship', publicGroups[1][1].filter(field => !onlineAddressFields.includes(field))]);
  const onlinePersonFields = onlinePersonGroups.flatMap(([, fields]) => fields);
  const onlineHousingGroups = housingGroups.filter(([title]) => title !== 'Family planning');
  const onlineHousingFields = onlineHousingGroups.flatMap(([, fields]) => fields);

  const housingReportFields = onlineHousingFields.map(field=>[
    'construction','constructionOther','condition','tenure','tenureOther','landlordStatus','landlord'
  ].includes(field.n) ? {...field,req:1} : field);
  const housingReportGroups = onlineHousingGroups.map(([title,fields])=>[
    title, fields.map(field=>housingReportFields.find(candidate=>candidate.n===field.n))
  ]);
  function registrationHousingGroups(type,{partial=false}={}) {
    return housingReportGroups.map(([title,fields])=>[title,fields.map(field=>
      partial?{...field,req:false}:type!=='Update request'&&['fourPsException','ipsException','householdIncome'].includes(field.n)?{...field,req:true}:field)]);
  }
  const housingModeLabels = {
    report:'Provide household housing information',
    existing:'Already part of an existing household',
    unchanged:'No housing changes in this request'
  };

  function publicHousingMode(type,mode,values={}) {
    const hasAnswers = onlineHousingFields.some(field=>text(values?.[field.n]));
    if (!mode) return type==='Update request'&&!hasAnswers ? 'unchanged' : 'report';
    if (mode==='report' || mode==='existing'&&type==='New registration' || mode==='unchanged'&&type==='Update request') return mode;
    throw Error('Select an applicable housing response.');
  }

  function sanitizeHousing(values={}, {required=true,publicReport=false,previous={},programReferences=false}={}) {
    const fields = required ? [...housingReportFields,...(publicReport?[]:housingFields.filter(field=>field.n==='familyPlanning'))] : housingFields;
    const input = {...values};
    if (!publicReport) {
      for (const field of fields.filter(field=>!canField(field))) {
        if (Object.hasOwn(previous,field.n)) input[field.n]=previous[field.n];
        else delete input[field.n];
      }
    }
    const active = fields.filter(field=>fieldActive(field,input,fields,!required));
    const cleaned = clean(input,active.filter(field=>Object.hasOwn(input,field.n)));
    check(cleaned,active.map(field=>programReferences&&canField(field)&&['fourPsException','ipsException'].includes(field.n)?{...field,req:true}:field),{prefixes:['h_']});
    return cleaned;
  }

  function censusLinks(state,address,householdId,dwellingId,date) {
    const household = householdId && D.households.find(record=>record.id===householdId);
    const dwelling = dwellingId && D.properties.find(record=>record.id===dwellingId);
    const dated = household ? state.occupancies.filter(row=>row.household===household.id &&
      (!row.start||row.start<=date) && (!row.end||date<row.end)) : [];
    const datedDwellings = new Set(dated.map(row=>row.dwelling));
    const historicalHome = household && household.purok!==address.purok &&
      D.properties.some(record=>datedDwellings.has(record.id)&&record.purok===address.purok);
    if (householdId && household?.purok!==address.purok && !historicalHome) throw Error('Linked household must match the reported purok.');
    if (dwellingId && dwelling?.purok!==address.purok) throw Error('Linked dwelling must match the reported purok.');
    if (household && dwelling && dated.length>1) throw Error('Reconcile conflicting occupancy for this household on the visit date.');
    if (household && dwelling && !datedDwellings.has(dwelling.id)) {
      throw Error('Select the verified household occupancy for this visit date.');
    }
    return {household,dwelling};
  }

  function occupancyIndex(rows) {
    const byDwelling = new Map(), byHousehold = new Map();
    for (const row of rows) {
      if (row.end) continue;
      if (!byDwelling.has(row.dwelling)) byDwelling.set(row.dwelling,[]);
      if (!byHousehold.has(row.household)) byHousehold.set(row.household,[]);
      byDwelling.get(row.dwelling).push(row);
      byHousehold.get(row.household).push(row);
    }
    return {byDwelling,byHousehold};
  }

  function currentOccupancies(rows=read().occupancies,households=D.households,dwellings=D.properties) {
    const verifiedHouseholds = new Set(households.map(record=>record.id));
    const knownDwellings = new Set(dwellings.map(record=>record.id));
    return [...occupancyIndex(rows).byHousehold.values()].flatMap(entries=>
      entries.length===1 && verifiedHouseholds.has(entries[0].household) && knownDwellings.has(entries[0].dwelling) ? entries : []);
  }
  const rentalFields=[
    f('rentalArrangement','Rental arrangement','select',['Entire house','Apartment','Room','Boarding house','Bedspace','Other'],{when:['tenure','Rented']}),
    f('rentalArrangementOther','Specify other rental arrangement','text',null,{when:values=>values.tenure==='Rented'&&values.rentalArrangement==='Other',
      depends:['tenure','rentalArrangement'],req:true}),
    f('rentalUnit','Room or unit (if known)','text',null,{when:['tenure','Rented']}),
    f('livingArrangement','Living arrangement','select',['Alone','With family','With others','Unknown'],{when:['tenure','Rented']})
  ];
  function renterSummary(residents,occupancies) {
    const rented=new Set(occupancies.filter(row=>row.tenure==='Rented').map(row=>row.household));
    return {rentedOccupancies:rented.size,residentRenters:residents.filter(row=>rented.has(row.household)).length};
  }
  const dwellingAddressFields=['purok','house','street','unit'];
  const dwellingAttributeNames=['construction','constructionOther','condition'];
  const dwellingEditComparison=row=>JSON.stringify([...dwellingAddressFields,...dwellingAttributeNames,'buildingId']
    .map(name=>text(row[name])));
  function requireCurrentRegistryRecord(row,expected,compare,label) {
    if(row&&expected!==undefined&&compare(row)!==expected){
      throw Error('The '+label+' changed. Reopen it before saving.');
    }
  }
  function saveDwelling(dwellingId,values,expectedDwelling) {
    if(!BIMS.ui?.can('properties')||!BIMS.ui.can('edit'))throw Error('Dwelling editing permission required.');
    const result=commitShared(state=>{
      const dwellings=new Map([...D.properties,...Object.values(state.dwellings)].map(row=>[row.id,row]));
      const previous=dwellings.get(dwellingId);
      if(dwellingId&&!previous)throw Error('Select a current dwelling.');
      requireCurrentRegistryRecord(previous,expectedDwelling,dwellingEditComparison,'dwelling record');
      const addressFields=dwellingAddressFields;
      const address=Object.fromEntries(addressFields.map(name=>[name,text(values[name])]));
      if(!D.PUROKS.includes(address.purok)||!address.house)throw Error('Enter the dwelling label and purok.');
      const building=values.buildingId==='new'?id('BLD'):text(values.buildingId);
      if(building&&values.buildingId!=='new'&&![...dwellings.values()].some(row=>row.buildingId===building)){
        throw Error('Select a known building reference.');
      }
      if([...dwellings.values()].some(row=>row.id!==dwellingId&&addressFields.every(name=>norm(row[name])===norm(address[name])))){
        throw Error('A dwelling already has this label and address. Use its existing record.');
      }
      if(previous&&state.occupancies.some(row=>row.dwelling===dwellingId&&!row.end)&&
        addressFields.slice(0,3).some(name=>address[name]!==text(previous[name]))){
        throw Error('Do not change an occupied dwelling address. Record a new dwelling and move the household.');
      }
      const attributes=housingReportFields.filter(field=>dwellingAttributeNames.includes(field.n));
      const active=onlineActiveFields(attributes,values);
      check(values,active.filter(field=>!previous||text(previous[field.n])!==text(values[field.n])||
        field.n==='constructionOther'&&previous.construction!==values.construction));
      const dwelling=dwellingId||id('DWL');
      const next={...previous,...address,...clean(values,active),buildingId:building,id:dwelling,barangay:D.BARANGAY.name,
        updated:philippineToday(),status:previous?.status||'Not occupied'};
      if(values.construction!=='Other')next.constructionOther='';
      state.dwellings[dwelling]=next;
      log(state,'Saved dwelling',dwelling);
      return next;
    });
    applyRecords();
    return result;
  }

  function moveIn(householdId,dwellingId,start,answers) {
    if (!BIMS.ui?.can('edit') || !BIMS.ui.can('properties')) throw Error('Occupancy edit permission required.');
    checkIssues({start},current=>validDate(current.start)&&current.start<=philippineToday()?[]:[{field:'start',message:'Enter a valid move-in date.'}]);
    const fields = [...housingReportFields.filter(field=>['tenure','tenureOther','landlordStatus','landlord'].includes(field.n)),...rentalFields];
    const active = fields.filter(field=>fieldActive(field,answers,fields,false));
    if (!BIMS.ui.can('sensitive') && active.some(field=>field.n==='landlord')) throw Error('Landlord name requires sensitive information permission.');
    const housing = clean(answers,active);
    check(housing,active);
    const result = commitShared(state=>{
      const household = state.households[householdId] || D.households.find(record=>record.id===householdId);
      const dwelling = state.dwellings[dwellingId] || D.properties.find(record=>record.id===dwellingId);
      if (!household || !dwelling) throw Error('Select a verified household and an existing dwelling.');
      if (D.households.some(record=>record.id!==householdId && record.purok===dwelling.purok &&
          norm(record.house)===norm(household.house))) throw Error('Household number conflicts in destination purok. Resolve the household number first.');
      const history = state.occupancies.filter(row=>row.household===householdId);
      const current = history.filter(row=>!row.end);
      if (current.length>1) throw Error('Resolve conflicting current occupancies before moving this household.');
      const previous = current[0];
      if (previous?.dwelling===dwellingId) throw Error('This household is already linked to the dwelling.');
      if (history.some(row=>row.end ? row.end>start : row.start && row.start>start)) {
        throw Error('Move-in date overlaps earlier occupancy history.');
      }
      if (previous) previous.end=start;
      const occupancy={id:id('OCC'),dwelling:dwellingId,household:householdId,...housing,start,end:''};
      state.occupancies.push(occupancy);
      state.households[householdId]={...household,purok:dwelling.purok,street:dwelling.street};
      for (const residentId of new Set(household.members)) {
        const resident=state.records[residentId] || U.byId[residentId];
        if (resident?.household!==householdId || resident.status==='Archived') continue;
        state.records[residentId]={...resident,purok:dwelling.purok,street:dwelling.street,house:household.house,
          since:start,...residentUpdate()};
      }
      log(state,'Recorded occupancy',householdId+' / '+dwellingId,'Move in '+start);
      return occupancy;
    });
    applyRecords();
    return result;
  }

  function moveOut(occupancyId,date) {
    if (!BIMS.ui?.can('edit') || !BIMS.ui.can('properties')) throw Error('Occupancy edit permission required.');
    checkIssues({end:date},current=>validDate(current.end)&&current.end<=philippineToday()?[]:[{field:'end',message:'Enter a valid move-out date.'}]);
    commitShared(state=>{
      const occupancy=state.occupancies.find(row=>row.id===occupancyId);
      if (!occupancy || occupancy.end) throw Error('Select a current occupancy.');
      if (occupancy.start && date<occupancy.start) throw Error('Move-out date precedes the move-in date.');
      occupancy.end=date;
      log(state,'Recorded move-out',occupancy.household+' / '+occupancy.dwelling,date);
    });
    applyRecords();
  }

  function reviewHousing(visitId,{household,dwelling,reason,housing,expectedReviewCount}={}) {
    if (!BIMS.ui?.can('review-resident') || !BIMS.ui.can('census')) throw Error('Housing review permission required.');
    if (household!==undefined&&!BIMS.ui.can('households') || dwelling!==undefined&&!BIMS.ui.can('properties')) {
      throw Error('Linked records require the applicable access.');
    }
    if (!text(reason)) throw Error('Record a housing review reason.');
    return commit(state=>{
      const visit=state.visits.find(entry=>entry.id===visitId);
      const approvedReferral=visit&&isPublicRegistration(visit)&&state.requests.some(row=>row.source.visit===visit.id&&
        row.type==='Update request'&&row.residentId&&row.fieldDecisions?.housing?.outcome==='Referred'&&
        row.reviewChecks?.identity?.status==='Verified'&&canViewDecisionNotes(reviewItem(row),state)&&
        identifiableAgeAllowed(age(row.values.dob),BIMS.ui.can));
      if (!visit || visit.status!=='Approved'&&!approvedReferral) throw Error('Complete resident review before reviewing household housing.');
      if (!isPublicRegistration(visit)) {
        const cycle=censusCycles(state).find(row=>row.year===visit.year);
        if (visit.censusReceipt) requireCensus('review');
        if (cycle&&(cycle.versions.length||['Closed / Finalized','Archived'].includes(cycle.status))) {
          throw Error('Use controlled Census correction for finalized records.');
        }
      }
      const reviews=visit.housingReviews??[];
      if(expectedReviewCount!==reviews.length)throw Error('The housing review changed. Reopen it before saving.');
      const prior=reviews.at(-1);
      const linkedHousehold=household??prior?.household??visit.household??'';
      const linkedDwelling=dwelling??prior?.dwelling??visit.dwelling??'';
      if (linkedDwelling && !linkedHousehold) throw Error('Select the household before linking its dwelling.');
      censusLinks(state,visit.address,linkedHousehold,linkedDwelling,visit.date);
      const original=prior?.housing||visit.housing||{};
      const corrected=housing?sanitizeHousing(housing,{previous:original}):prior?.housing;
      if(housing){
        for(const field of housingFields.filter(field=>!canField(field)&&Object.hasOwn(original,field.n))){
          const changedParent=conditionKeys(field,housingFields).some(name=>Object.hasOwn(housing,name)&&text(housing[name])!==text(original[name]));
          if(changedParent&&text(original[field.n])&&!fieldActive(field,corrected,housingFields,false)){
            throw Error('Permission is required to change housing answers that affect restricted information.');
          }
          corrected[field.n]=original[field.n];
        }
      }
      const review={date:philippineToday(),reviewer:actor(),reason:text(reason),household:linkedHousehold,dwelling:linkedDwelling,
        ...(corrected?{housing:corrected}:{})};
      reviews.push(review);
      visit.housingReviews=reviews;
      log(state,'Reviewed housing snapshot',visitId);
      return review;
    });
  }

  const onlineActiveFields = (fields, values) => fields.filter(field => fieldActive(field,values,fields,false));
  const onlineField = field => ({...field, optionalWhenShown: true});
  const requestTypes = ['New registration','Update request','Household registration'];
  const updateField = f('requestedChange','What needs to be updated?','textarea',null,{req:1,span:'all'});
  const requiredResponses=new Set(['sex','pob','civil','citizenship','contactMethod','nationalIdAvailability','identityMethod','education','employment','businessOwner','individualIncome']);
  const registrationField = (field,type) => {
    const newRequest=type!=='Update request';
    if(field.n==='voter')return {...field,legacy:false,req:newRequest,
      labels:{...voterLabels,not_disclosed:nondisclosure},when:adultOnReferenceDate,depends:['dob']};
    if(field.n==='soloStatus')return {...field,req:newRequest};
    if(seniorDetails.includes(field.n)||field.n==='seniorAgeStatus')return seniorIntakeField(field,newRequest);
    if(field.n==='contact')return {...field,req:true};
    field=intakeField(field);
    if(type!=='Update request'&&['farmingTypes','farmingRole','farmingRoleOther','cropProducts','livestockProducts','poultryProducts','aquacultureProducts'].includes(field.n)) {
      return {...field,req:true};
    }
    if(field.n==='relation'&&type==='Household registration')return {...field,req:true};
    if (field.n === 'philhealth') return {...field,format:/^(?:[0-9]{12}|[0-9]{2}-[0-9]{9}-[0-9])$/,
      formatError:'Enter a PhilHealth number with 12 digits or in the format XX-XXXXXXXXX-X.'};
    if (type === 'Update request' || !requiredResponses.has(field.n)) return field;
    return {...field,req:1,...(field.n==='sex'?{o:publicSexOptions,legacy:false}:{})};
  };
  function registrationGroups(type,{existingSource=false,intake=false,contactIntake=intake&&!existingSource}={}) {
    const groups = onlinePersonGroups.map(([title,fields])=>[title,fields
      .filter(field=>!['seniorStatus','seniorAgeAsOf'].includes(field.n))
      .map(field=>{
        const registration=registrationField(field,type);
        if(existingSource)return registration;
        const input=entryField(registration,{publicEntry:true});
        if(input.n==='nationalIdAvailability')return {...input,eligible:values=>!newborn(values),eligibilityDepends:['dob'],
          ...(intake?{labels:{[idAvailability[0]]:'Yes',[idAvailability[1]]:'Waiting or not yet issued',[idAvailability[2]]:'No',
            [idAvailability[3]]:'Not sure'}}:{})};
        if(input.n==='identityMethod')return {...input,
          requiredWhen:values=>!newborn(values),
          optionUnavailable:(choice,values)=>Boolean(choice)&&(newborn(values)?!birthEvidenceMethods.includes(choice):
            !evidenceMethods.includes(choice)||identityMethodUnavailable(choice,values)),
          eligibilityDepends:['dob','nationalIdAvailability'],hideUnavailable:true,choiceFeedback:values=>newborn(values)?
            'You may leave the evidence choice and explanation blank. Staff will verify the newborn’s identity before approval.':''};
        return ['civil','education','employment','businessOwner','farmingTypes','farmingRole','farmingRoleOther',
          'cropProducts','livestockProducts','poultryProducts','aquacultureProducts'].includes(input.n)
          ? {...input,requiredWhen:adultOnReferenceDate}:input;
      })]);
    if(intake){
      const identityIndex=groups.findIndex(([title])=>title==='Identity');
      const identity=groups[identityIndex][1];
      identity.push({...residentEmail,l:'Resident’s email'});
      if(contactIntake){
        const contacts=contactIntakeFields(identity,type);
        groups[identityIndex][1]=identity.filter(field=>!contactOrder.includes(field.n));
        groups.splice(identityIndex+1,0,['Contact Information',contacts]);
      }
    }
    if(!existingSource)groups.unshift(['Person submitting this information',intake?publicSubmitterFields:submitterFields]);
    if (type === 'New registration' && identityDemoEnabled()) {
      groups.push(['Voluntary identity (fictional demo only)',demoIdentityFields.map(field=>({
        ...field, when:values=>adultOnReferenceDate(values)&&conditionMatches(field,values),
        depends:['dob',...(field.when?[field.when[0]]:[])]
      }))]);
    }
    if (type === 'Update request') groups.push(['Update request',[updateField]]);
    return groups;
  }
  const residentEmail=staffFields.find(field=>field.n==='email');
  const matchingFields=['first','middle','last','suffix','dob'];
  const relationshipProposalFields=[
    f('proposedFamily','Reported family grouping','text'),
    f('proposedRental','Reported rental arrangement','select',['Entire house','Apartment','Room','Boarding house','Bedspace','Other']),
    f('proposedResidency','Requested residency change','select',['Address Correction','Change of Address',
      'Temporary Absence','Return from Temporary Absence','Transfer of Residency','Return after Permanent Departure'])
  ];
  const updateCategories={
    'Personal information':['first','middle','last','suffix','dob','pob','sex','civil','citizenship'],
    'Contact information':[...contactFields.map(field=>field.n),'contact','email'],
    'Address':['purok','house','street','since','residencyType','addressNote'],
    'Household relationships':['hhRole','hhHead','relation'],
    'Family relationships':['proposedFamily'],
    'Rental occupancy':['proposedRental'],
    'Residency':['proposedResidency'],
    'Education':['earlyEducation','education'],
    'Employment and occupation':['employment','occupation','additionalOccupations','occupationOther','individualIncome'],
    'Business':['businessOwner','declaredBusinessName','declaredBusinessType','declaredBusinessTypeOther','declaredBusinessPurok','declaredBusinessLocation'],
    'Farming and livelihood':[...livestockFields,...fishingFields].map(field=>field.n),
    'Social and demographic information':['soloStatus','voter','voterLoc','religion','religionOther','ip','tribe','tribeOther'],
    'Special population groups':['pwdStatus','pwdClass','pwdClassOther','pwdNumber','seniorRegistration','seniorNumber','seniorNumberException'],
    'Health and government programs':['philhealthStatus','philhealth','yakap','yakapType','healthCondition','healthStatus','personFamilyPlanning'],
    'Housing':[],
    'Identity information':evidenceFields.map(field=>field.n)
  };
  const addresses=new Set(updateCategories.Address);
  const householdChangeFields=new Set([...updateCategories['Household relationships'],...relationshipProposalFields.map(field=>field.n)]);
  const secretaryFields=new Set([...updateCategories['Personal information'],...householdChangeFields,...updateCategories['Identity information']]);
  const proposedName=name=>matchingFields.includes(name)||name==='purok'?'proposed_'+name:name;
  const updateCategoryChoices=Object.keys(updateCategories);
  function updatePersonGroups(categories,{contactIntake=true}={}) {
    const groups=registrationGroups('Update request',{intake:true,contactIntake});
    const byName=new Map([...groups.flatMap(([,fields])=>fields),...registrationAddressFields('Update request'),...relationshipProposalFields].map(field=>[field.n,field]));
    const identity=matchingFields.map(name=>byName.get(name));
    const proposed=categories.filter(category=>Object.hasOwn(updateCategories,category)).flatMap(category=>{
      const names=category==='Contact information'&&contactIntake?contactOrder:updateCategories[category];
      const fields=names.map(name=>{
        const field=byName.get(name);
        return field&&{...field,n:proposedName(name),l:matchingFields.includes(name)||name==='purok'?'Proposed '+field.l.toLowerCase():field.l,
          req:Boolean(field.req&&(field.when||field.requiredWhen)),readOnly:false};
      }).filter(Boolean);
      return fields.length?[[category,fields]]:[];
    });
    return [['Identity',identity],['Person submitting this information',publicSubmitterFields],...proposed,
      ['Update request',[{...updateField,l:'Additional information about the proposed changes',req:false}]]];
  }
  function prepareUpdate(member,update,matchAddress,date,contactIntake) {
    const categories=[...new Set(selections(update?.categories))];
    if(!categories.length||categories.some(category=>!Object.hasOwn(updateCategories,category)))throw Error('Select the applicable update categories.');
    const residentReference=text(update.residentReference);
    if(residentReference.length>80)throw Error('Enter a resident reference of 80 characters or fewer.');
    const groups=updatePersonGroups(categories,{contactIntake});
    const fields=groups.slice(2,-1).flatMap(([,items])=>items);
    const context={...member,...matchAddress,ageReferenceDate:date};
    const clearFields=[...new Set([...(update.clearEmail===true?['email']:[]),...selections(update.clearFields)])];
    for(const name of clearFields){
      const field=fields.find(field=>field.n===name&&(field.n==='email'||field.t==='multi'));
      if(!field||text(member[name])){
        throw Error(name==='email'?'Choose either to enter a resident email or explicitly clear it.':
          'Choose one applicable change per field: enter a value or request a clear.');
      }
      // Dependent clears are checked again against the current official record during review.
      if(field.eligible&&!field.eligible(context))throw Error('The proposed clear is not applicable at the resident’s age.');
    }
    const entered=fields.filter(field=>text(member[field.n]));
    if(entered.some(field=>!fieldActive(field,context,fields,false))){
      throw Error('Review the choices and supply any required parent answers for the proposed changes.');
    }
    check(context,fields,{allowLegacy:false,asOf:date,today:date});
    const proposed=Object.fromEntries(Object.entries(clean(context,entered)).map(([name,value])=>[name.replace(/^proposed_/,''),value]));
    if(text(proposed.proposedFamily).length>120)throw Error('Use 120 characters or fewer for a proposed family label.');
    const {values,contactEmail}=contactIntake?contactSource(proposed):{values:proposed};
    if(!Object.keys(values).length&&!clearFields.length&&!categories.includes('Housing'))throw Error('Enter a proposed change or request a clear.');
    const matching=clean(member,groups[0][1]);
    check(matching,groups[0][1],{asOf:date,today:date});
    const route=[...Object.keys(values),...clearFields].some(name=>secretaryFields.has(name))?'Secretary':'Resident review';
    return {matching,contactEmail,proposal:{categories,values,clearFields,route,...(residentReference?{residentReference}:{})}};
  }
  const migrationReferences = [
    f('source_household_id','Source household ID'),f('source_family_id','Source family ID'),
    f('source_dwelling_id','Source dwelling ID'),f('source_census_reference','Source census reference')
  ];
  const csvFields = ['source_reference','source_record_id',...migrationReferences.map(f=>f.n),...staffFields.map(x=>x.n)];
  const baseOccupancies=D.properties.filter(p=>p.household).map(p=>({id:'OCC-'+p.id,dwelling:p.id,household:p.household,tenure:p.occupancy,landlord:p.occupancy==='Rented'?p.owner:'',start:D.rentals.find(r=>r.property===p.id&&r.status==='Current')?.moveIn||'',end:''}));
  const blank = () => ({requests:[],records:{},groups:[],visits:[],batches:[],families:{},dwellings:{},households:{},occupancies:structuredClone(baseOccupancies),membershipHistory:[],documents:{},lifeEvents:{},businesses:{},users:{},audit:[],aliases:{},censusYears:[{year:2027,status:'Draft',assignments:{}}],censusLedger:[],identityMerges:[]});
  function read() {
    const raw=sessionStorage.getItem(key);
    const live=window.__BIMS_LIVE_WORKSPACE_STATE__;
    return {requestAccess:{},documentConfigurations:{},...blank(),...(live||raw?JSON.parse(JSON.stringify(live||JSON.parse(raw))):{})};
  }
  const isoToday = () => U.iso(new Date());
  const philippineDateFormat = new Intl.DateTimeFormat('en-PH', {
    timeZone:'Asia/Manila', calendar:'gregory', numberingSystem:'latn', year:'numeric', month:'2-digit', day:'2-digit'
  });
  function philippineToday(instant=new Date()) {
    const {year,month,day}=Object.fromEntries(philippineDateFormat.formatToParts(instant).map(({type,value})=>[type,value]));
    return year.padStart(4,'0')+'-'+month+'-'+day;
  }
  const id = prefix => prefix+'-'+Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
  const requestPrefixes={'New registration':'REG','Household registration':'HREG','Update request':'UPD','Document request':'DOC'};
  const referenceAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const normalizeReference=value=>text(value).toUpperCase();
  function allocateRequestReference(state,type) {
    const prefix=requestPrefixes[type];
    const documents=[...D.documents,...Object.values(state.documents)];
    const occupied=new Set([...state.visits.flatMap(visit=>[visit.id,visit.sourceReference]),
      ...state.requests.flatMap(row=>[row.id,row.group,row.source?.reference]),
      ...documents.flatMap(doc=>[doc.id,doc.publicReference,doc.ref])].map(normalizeReference));
    for(let attempt=0;attempt<40;attempt++){
      const suffix=Array.from(crypto.getRandomValues(new Uint8Array(6)),value=>referenceAlphabet[value%referenceAlphabet.length]).join('');
      const reference=prefix+'-'+suffix;
      if(!occupied.has(reference))return reference;
    }
    throw Error('Could not issue a unique request reference. Please try again.');
  }
  function newPrivatePin(state) {
    const assigned=new Set(Object.values(state.requestAccess).map(access=>access.pin));
    for(let attempt=0;attempt<100;attempt++){
      const value=crypto.getRandomValues(new Uint32Array(1))[0];
      if(value>=4294000000)continue;
      const pin=String(value%1000000).padStart(6,'0');
      if(!assigned.has(pin))return pin;
    }
    throw Error('Could not issue a Private Access PIN. Please try again.');
  }
  function credentialReceipt(state,reference) {
    const access=state.requestAccess[reference];
    return {id:reference,...(access?.version===1?{pin:access.pin}:{})};
  }
  const actor = () => BIMS.ui?.meName() || 'Public form';
  function residentUpdate() {
    const instant=new Date();
    return {updated:U.iso(instant),updatedAt:instant.toISOString(),updatedBy:actor()};
  }
  function log(s,action,record,reason='',residentId='') {
    s.audit.unshift({t:new Date().toISOString(),user:actor(),action,record,reason,residentId,result:'Recorded',ip:'—',kind:'edit'});
  }
  function commit(fn,state=read()) {
    const result = fn(state);
    const saved = JSON.stringify(state);
    try {
      sessionStorage.setItem(key,saved);
    } catch (error) {
      if (!['QuotaExceededError','SecurityError'].includes(error.name)) throw error;
      throw Error('Could not save in this browser tab. Keep this tab open and try again if browser storage becomes available.');
    }
    try {
      if(BIMS.api?.saveWorkspaceState) {
        BIMS.api.saveWorkspaceState(state);
        window.__BIMS_LIVE_WORKSPACE_STATE__=state;
      }
    } catch (error) {
      console.warn('[BIMS] Database workspace save failed; browser storage remains available.', error);
    }
    return result;
  }
  function withoutIdentity(value) {
    if (Array.isArray(value)) return value.map(withoutIdentity);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).filter(([name])=>!identityKey(name)&&!confidentialIdKey(name))
      .map(([name,item])=>[name,withoutIdentity(item)]));
  }
  function preserveIdentity(values, original) {
    const saved = withoutIdentity(values);
    for (const [name,value] of Object.entries(original || {})) {
      if (identityKey(name)) saved[name]=value;
    }
    return saved;
  }
  function identityFootprint(value) {
    const fields = new Map();
    function collect(item,path) {
      if (!item || typeof item !== 'object') return;
      const occurrences = new Map();
      for (const [name,child] of Object.entries(item)) {
        let key = name;
        if (Array.isArray(item)) {
          const stableId = child?.id || (child?.t && child?.action && child?.record
            ? JSON.stringify([child.t,child.user,child.action,child.record]) : '');
          if (stableId) {
            const occurrence = occurrences.get(stableId) || 0;
            occurrences.set(stableId,occurrence+1);
            key = [stableId,occurrence];
          }
        }
        const position = [...path,key];
        if (identityKey(name)||confidentialIdKey(name)) fields.set(JSON.stringify(position),JSON.stringify(child));
        else collect(child,position);
      }
    }
    collect(value,[]);
    return fields;
  }
  function commitShared(fn) {
    return commit(state=>{
      const before = identityFootprint(state);
      const collections = ['censusYears','censusLedger','visits','requests','aliases','identityMerges','requestAccess','documentConfigurations'];
      const originals = collections.map(name=>JSON.stringify(state[name]));
      const documentsBefore=JSON.stringify(state.documents);
      const usersBefore=JSON.stringify(state.users);
      const lifeEventsBefore=JSON.stringify(state.lifeEvents);
      const protectedStatus=status=>['Deceased','Transferred'].includes(status);
      const lifeFields=['deathDate','residencyEndedOn','lifeStatusEvent'];
      const previousRecords=new Map(Object.values(state.records).map(record=>[record.id,
        {status:record.status,...Object.fromEntries(lifeFields.map(field=>[field,record[field]]))}]));
      const result = fn(state);
      const after = identityFootprint(state);
      if (before.size!==after.size || [...before].some(([path,value])=>after.get(path)!==value)) {
        throw Error('Sensitive identity answers cannot be changed through shared record edits.');
      }
      if (collections.some((name,index)=>JSON.stringify(state[name])!==originals[index])) {
        throw Error('Use the authorized registration or Census workflow to change these records.');
      }
      if(JSON.stringify(state.documents)!==documentsBefore){
        const prior=JSON.parse(documentsBefore);
        const ids=new Set([...Object.keys(prior),...Object.keys(state.documents)]);
        if([...ids].some(id=>prior[id]?.publicReference!==state.documents[id]?.publicReference||
          (prior[id]?.publicReference&&prior[id]?.intentId!==state.documents[id]?.intentId)))
          throw Error('Use public document intake to issue or recover a public reference.');
        throw Error('Use the authorized document request workflow to change these records.');
      }
      if (JSON.stringify(state.users)!==usersBefore) throw Error('Use the authorized staff account workflow to change permissions.');
      if (lifeEventsBefore!==JSON.stringify(state.lifeEvents)||Object.values(state.records).some(record=>{
        const prior=previousRecords.get(record.id)||U.byId[record.id];
        return record.status!==prior?.status&&(protectedStatus(record.status)||protectedStatus(prior?.status))||
          lifeFields.some(field=>record[field]!==prior?.[field]);
      })||[...previousRecords].some(([id,record])=>(record.lifeStatusEvent||protectedStatus(record.status))&&!state.records[id])) {
        throw Error('Use the authorized Life Events workflow to change these records.');
      }
      return result;
    });
  }
  const norm = v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const nameMatch=(a,b)=>norm(a.first)===norm(b.first)&&norm(a.last)===norm(b.last)&&norm(a.first)&&norm(a.last);
  const exact=(a,b)=>nameMatch(a,b)&&a.dob&&a.dob===b.dob;
  function compatibleNames(a,b) {
    if (!a||!b||!nameMatch(a,b)) return false;
    const middleA=norm(a.middle), middleB=norm(b.middle);
    const middleConflict=middleA&&middleB&&middleA!==middleB&&
      !(Math.min(middleA.length,middleB.length)===1&&middleA[0]===middleB[0]);
    const suffixA=norm(a.suffix), suffixB=norm(b.suffix);
    return !middleConflict&&!(suffixA&&suffixB&&suffixA!==suffixB);
  }
  const verifiedIdentityMatch=(a,b)=>compatibleNames(a,b)&&validDate(a.dob)&&a.dob===b.dob;
  const matches=(a,rows)=>rows.filter(r=>r.status!=='Archived'&&(nameMatch(a,r)||(a.dob&&a.dob===r.dob&&(norm(a.last)===norm(r.last)||norm(a.first)===norm(r.first)))));

  // Sorted positions allow bounded previews and counts even for dense name/date groups.
  function matchIndex(rows, identity = row => row) {
    const maps=[new Map(),new Map(),new Map(),new Map()];
    const keys=record=>{
      const first=norm(record.first),last=norm(record.last),dob=record.dob;
      const names=first+'|'+last;
      return [first&&last?names:'',dob?dob+'|'+last:'',dob?dob+'|'+first:'',dob?dob+'|'+names:''];
    };
    for (const [position,row] of rows.entries()) {
      const record=identity(row);
      if(record.status==='Archived')continue;
      keys(record).forEach((key,index)=>{
        if(!key)return;
        const group=maps[index].get(key);
        if(group)group.push(position);
        else maps[index].set(key,[position]);
      });
    }
    function after(list,position) {
      if(!list.length||position<list[0])return 0;
      if(position>=list.at(-1))return list.length;
      let low=0,high=list.length;
      while(low<high){
        const midpoint=Math.floor((low+high)/2);
        if(list[midpoint]<=position)low=midpoint+1;
        else high=midpoint;
      }
      return low;
    }
    const groups=record=>keys(record).map((key,index)=>maps[index].get(key)||[]);
    function countFrom(lists,position) {
      const sizes=lists.map(list=>list.length-after(list,position));
      // With DOB and both names all three intersections coincide. A missing
      // name removes the full-name group and leaves one DOB/name intersection.
      const intersections=lists[0].length?2:1;
      return sizes[0]+sizes[1]+sizes[2]-intersections*sizes[3];
    }
    function page(record,offset=0,limit=Infinity,position=-1) {
      const lists=groups(record);
      if(offset){
        const total=countFrom(lists,position);
        if(offset>=total)return [];
        let low=position+1,high=rows.length-1;
        while(low<high){
          const midpoint=Math.floor((low+high)/2);
          if(total-countFrom(lists,midpoint)>offset)high=midpoint;
          else low=midpoint+1;
        }
        position=low-1;
      }
      const candidates=lists.slice(0,3);
      const indexes=candidates.map(list=>after(list,position));
      const selected=[];
      while(selected.length<limit){
        const current=Math.min(...candidates.map((list,i)=>list[indexes[i]]??Infinity));
        if(!Number.isFinite(current))break;
        selected.push(rows[current]);
        candidates.forEach((list,i)=>{if(list[indexes[i]]===current)indexes[i]++;});
      }
      return selected;
    }
    const find=record=>page(record);
    find.count=(record,position=-1)=>countFrom(groups(record),position);
    find.page=page;
    return find;
  }
  function duplicatePairs(rows,index=matchIndex(rows)) {
    let total=0;
    const ends=rows.map((row,position)=>{
      total+=index.count(row,position);
      return total;
    });
    function range(offset,limit) {
      const results=[];
      let low=0,high=ends.length;
      while(low<high){
        const midpoint=Math.floor((low+high)/2);
        if(ends[midpoint]<=offset)low=midpoint+1;
        else high=midpoint;
      }
      for(let position=low;position<ends.length&&results.length<limit;position++){
        const previous=ends[position-1]||0;
        const skip=Math.max(0,offset-previous);
        results.push(...index.page(rows[position],skip,limit-results.length,position).map(other=>[rows[position],other]));
      }
      return results;
    }
    return {total,range};
  }
  const pendingMatches=(a,exclude='',state=read())=>state.requests.filter(r=>r.id!==exclude&&decisionQueue(r)&&
    (matches(a,[r.values]).length||Boolean(r.revisions?.length&&matches(a,[reviewItem(r).values]).length)));
  const canField=field=>!field.restricted||!!BIMS.ui?.can(field.restricted);
  const activeFields=(fields,values)=>fields.filter(f=>canField(f)&&fieldActive(f,values));
  const clean=(values,fields=publicFields)=>Object.fromEntries(fields.map(field=>{
    const value=values[field.n];
    return [field.n,field.t==='multi'?[...new Set(selections(value))].join('|'):field.t==='tel'&&normalizeMobile(value)?normalizeMobile(value):text(value)];
  }));
  function normalizeImport(values) {
    const normalized = {...values};
    for (const field of staffFields.filter(f=>f.o)) {
      const canonical = value => field.n==='voter'
        ? voterChoice(value) || value
        : field.n==='purok'||field.n==='declaredBusinessPurok'
          ? window.BIMS_CONFIG?.purokCode?.(value)||value
          : field.o.find(choice=>norm(choice)===norm(value)) || value;
      normalized[field.n] = field.t === 'multi'
        ? [...new Set(selections(values[field.n]).map(canonical))].join('|') : canonical(text(values[field.n]));
    }
    if (legacyFarm(normalized.occupation) && !occupations.includes(normalized.occupation)) {
      if (/magsasaka|^farmers?$|^farming$/i.test(normalized.occupation)) normalized.occupation='Farmer';
    }
    return normalized;
  }
  function validDate(value) {
    if (typeof value!=='string'||value.length!==10||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year,month,day]=value.split('-').map(Number);
    const leap=year%4===0&&(year%100!==0||year%400===0);
    const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
    return year>0&&day>=1&&day<=days[month-1];
  }
  function validationIssues(values,fields=publicFields,{allowLegacy=true,asOf=philippineToday(),today=isoToday()}={}) {
    const issues=[];
    for(const field of fields) {
      const {n,l,req,t,o,optionalWhenShown,legacy,exclusive,format,formatError}=field;
      if(!fieldActive(field,values)) continue;
      const v=String(values[n]??'').trim();
      if(((req&&(!field.requiredWhen||field.requiredWhen(values)))||n==='seniorNumber'&&values.seniorStatus==='Yes'&&!optionalWhenShown)&&(!v||t==='check'&&v!=='true'||n==='occupation'&&v==='Not applicable')) issues.push({field:n,message:l+' is required.'});
      else if(v&&field.optionUnavailable?.(v,values)) issues.push({field:n,message:l+' has an invalid value for the selected response.'});
      else if(v&&o&&(t==='multi'?selections(values[n]).some(choice=>!o.includes(choice)):!o.includes(v)&&!(legacy&&allowLegacy))) issues.push({field:n,message:l+' has an invalid value.'});
      else if(t==='multi'&&exclusive&&selections(values[n]).length>1&&selections(values[n]).some(choice=>exclusive.includes(choice))) issues.push({field:n,message:l+' has conflicting choices.'});
      else if(n==='additionalOccupations'&&selections(values[n]).includes(values.occupation)) issues.push({field:n,message:'Choose additional occupations that differ from the primary occupation.'});
      else if(v&&format&&!format.test(v)) issues.push({field:n,message:formatError});
      else if(v&&t==='date'&&(!validDate(v)||v>(n==='dob'?asOf:today))) issues.push({field:n,message:l+' must be a valid date on or before today.'});
      else if(v&&t==='tel'&&!normalizeMobile(v)) issues.push({field:n,message:l+' is invalid. '+mobileFormatHelp});
      else if(v&&t==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) issues.push({field:n,message:l+' is invalid.'});
    }
    return issues;
  }
  const validate=(values,fields,options)=>validationIssues(values,fields,options).map(issue=>issue.message);
  function checkIssues(values,evaluate,fieldPrefixes){
    const recheck=updates=>evaluate({...values,...updates});
    const fieldIssues=recheck({});
    if(fieldIssues.length)throw Object.assign(new Error(fieldIssues.map(issue=>issue.message).join(' ')),{fieldIssues,recheck,fieldPrefixes});
  }
  const check=(values,fields,options)=>checkIssues(values,current=>validationIssues(current,fields,options),options?.prefixes);
  function age(dob,date=philippineToday()) {
    if (!validDate(dob)||!validDate(date)||dob>date) return null;
    // A February 29 birthday advances on March 1 in a non-leap year.
    return Number(date.slice(0,4))-Number(dob.slice(0,4))-Number(date.slice(5)<dob.slice(5));
  }
  function seniorAgeStatus(dob,date=philippineToday()) {
    const years=age(dob,date);
    return years===null?'':years>=60?'Yes':'No';
  }
  function withSeniorAge(values,date=philippineToday()) {
    const seniorAge = seniorAgeStatus(text(values.dob),date);
    const next={...values,seniorAgeStatus:seniorAge,seniorAgeAsOf:seniorAge?date:''};
    if(seniorAge!=='Yes')for(const name of seniorDetails)delete next[name];
    return next;
  }
  function withCurrentAges(records,asOf=philippineToday()) {
    return records.map(record=>({...record,age:age(record.dob,asOf)}));
  }
  const populationAgeLabels=['0–17','18–59','60+','Age not verified'];
  function population(records=D.residents,asOf=philippineToday(),purok='') {
    const rows=withCurrentAges(verifiedResidents(records,asOf).filter(record=>!purok||record.purok===purok),asOf);
    const groups=[0,0,0,0], byPurok=new Map((purok?[purok]:D.PUROKS).map(code=>[code,0]));
    for(const row of rows){
      groups[row.age===null?3:row.age<18?0:row.age<60?1:2]++;
      const code=byPurok.has(row.purok)?row.purok:'Unspecified';
      byPurok.set(code,(byPurok.get(code)||0)+1);
    }
    return {rows,asOf,purok,groups,byPurok};
  }
  function identifiableAgeAllowed(years,can,output=false) {
    return Number.isFinite(years)&&years>=18 || can('view-identifiable-minors')&&(!output||can('export-identifiable-minors'));
  }
  const fromRecord=r=>({...r,seniorStatus:r.seniorStatus??(r.senior==null?'':r.senior?'Yes':'No'),soloStatus:r.soloStatus??(r.solo==null?'':r.solo?'Yes':'No'),pwdStatus:r.pwdStatus??(r.pwd==null?'':r.pwd?'Yes':'No')});
  function syncFlags(r) {
    for(const [a,b] of [['seniorStatus','senior'],['soloStatus','solo'],['pwdStatus','pwd']]) if(r[a]) r[b]=r[a]==='Yes'?true:r[a]==='No'?false:null;
    r.age=age(r.dob)??''; return r;
  }
  const request=(type,values,source,group='',submitted=isoToday())=>({id:id('SUB'),type,values:{...values},
    requestedChange:String(values.requestedChange??'').trim(),source,group,submitted,status:'Pending Review'});
  function checkVoterAge(values,date) {
    if (!isAdult(values.dob,date)&&hasOrdinaryVoterAnswer(values)) {
      throw Error('Ordinary voter registration applies from age 18.');
    }
  }
  const hasOrdinaryVoterAnswer=values=>Boolean(text(values.voterLoc)||
    !['','unknown','not_disclosed',nondisclosure].includes(text(values.voter)));
  function entryAgeIssues(values,names,date,{publicEntry=false}={}) {
    const context={...values,ageReferenceDate:date};
    return staffFields.filter(field=>names.includes(field.n)&&text(values[field.n])).flatMap(field=>{
      const entered=entryField(field,{publicEntry});
      const value=text(values[field.n]);
      if(field.n==='contact'&&(otherContact(context)||newborn(context)||assisted(context)&&!context.contactMethod)){
        return [{field:field.n,message:'Use the contact response and contact person’s mobile number for someone other than the resident.'}];
      }
      return entered.eligible&&!entered.eligible(context)||entered.optionUnavailable?.(value,context)
        ? [{field:field.n,message:field.l+' is not applicable to this resident or submission.'}]:[];
    });
  }
  function checkAgeChanges(values,names,date,options) {
    const issues=entryAgeIssues(values,names,date,options);
    if(issues.length)throw Error(issues.map(issue=>issue.message).join(' '));
    if (names.includes('voter')||names.includes('voterLoc')) checkVoterAge(values,date);
    if (names.includes('individualIncome')&&text(values.individualIncome)&&!isAdult(values.dob,date)) {
      throw Error('Individual annual income applies from age 18.');
    }
    const seniorChanges=seniorDetails.filter(name=>names.includes(name));
    if (seniorChanges.length) {
      const answers=Object.fromEntries(seniorChanges.map(name=>[name,values[name]]));
      checkSeniorIntake({dob:values.dob,...answers},date);
    }
  }
  function historicalEligibilityIssues(values,date) {
    const issues=entryAgeIssues(values,Object.keys(values),date).map(issue=>issue.field);
    if(age(values.dob,date)===null)issues.push('dob');
    if(!isAdult(values.dob,date)){
      if(hasOrdinaryVoterAnswer(values))issues.push('voter','voterLoc');
      if(text(values.individualIncome))issues.push('individualIncome');
    }
    if(seniorAgeStatus(values.dob,date)!=='Yes'&&seniorDetails.some(name=>text(values[name])))issues.push(...seniorDetails);
    return [...new Set(issues)].filter(name=>name==='dob'||text(values[name]));
  }
  const householdAddressFields=['purok','house','street'];
  function reviewHouseholdHead(resident,previousHead,reason) {
    if(resident.id===previousHead)return '';
    if(isAdult(resident.dob))return '';
    if(age(resident.dob)===null)throw Error('Verify this resident’s date of birth before appointing a household head.');
    if(!BIMS.ui?.can('review-resident'))throw Error('An authorized reviewer must approve an exceptional minor household head.');
    return requireReason(reason);
  }
  const householdEditFields=()=>housingGroups.filter(([name])=>['Household facilities','Social programs'].includes(name))
    .flatMap(([,fields])=>fields);
  const householdEditComparison=row=>JSON.stringify([
    row.head,row.headReassignmentRequired===true,[...(row.members||[])].sort(),
    ...[...householdAddressFields,...householdEditFields().map(field=>field.n)].map(name=>text(row[name]))
  ]);
  function saveHouseholdHead(householdId,values,head,reason,expectedHousehold) {
    const can=BIMS.ui?.can;
    if(!can?.('households')||!can('edit'))throw Error('Household editing permission is required.');
    const saved=commitShared(state=>{
      const current=state.households[householdId]||D.households.find(row=>row.id===householdId);
      if(householdId&&!current)throw Error('Select an existing household.');
      requireCurrentRegistryRecord(current,expectedHousehold,householdEditComparison,'household record');
      const resident=lifeResident(state,head);
      if(resident?.status!=='Verified'||!identifiableAgeAllowed(age(resident.dob),can)||
        (current?!current.members.includes(head)||resident.household!==current.id:Boolean(resident.household))){
        throw Error('Select an authorized, eligible household member.');
      }
      const exception=reviewHouseholdHead(resident,current?.head,reason);
      const nextAddress=Object.fromEntries(householdAddressFields.map(name=>[name,text(values[name])]));
      if(!D.PUROKS.includes(nextAddress.purok)||!nextAddress.house)throw Error('Enter a household label and purok.');
      const households=new Map([...D.households,...Object.values(state.households)].map(row=>[row.id,row]));
      if([...households.values()].some(row=>row.id!==householdId&&row.purok===nextAddress.purok&&norm(row.house)===norm(nextAddress.house))){
        throw Error('This household label is already used in the selected purok.');
      }
      if(current&&state.occupancies.some(row=>row.household===current.id&&!row.end)&&
        Object.keys(nextAddress).some(name=>text(current[name])!==nextAddress[name])){
        throw Error('Use Dwellings & Occupancy to move a linked household.');
      }
      const household=current?.id||id('HH-'+D.BARANGAY.code);
      const members=current?.members||[head];
      const editable=householdEditFields().filter(canField);
      const supplied=editable.filter(field=>Object.hasOwn(values,field.n));
      const proposed={...current,...clean(values,supplied)};
      const active=supplied.filter(field=>fieldActive(field,proposed,editable,false));
      check(proposed,active);
      const details=clean(proposed,active);
      const changed=new Set(active.filter(field=>details[field.n]!==text(current?.[field.n])).map(field=>field.n));
      for(const field of editable){
        if(current?.[field.n]&&conditionKeys(field,editable).some(name=>changed.has(name))&&
          !fieldActive(field,proposed,editable,false))details[field.n]='';
      }
      const next={...current,...details,...nextAddress,id:household,barangay:D.BARANGAY.name,head,headName:U.fullName(resident),
        headReassignmentRequired:false,members,size:members.length,status:'Active',registered:current?.registered||philippineToday()};
      if(!current||current.head!==head||current.headReassignmentRequired){
        next.headHistory=[...(current?.headHistory||[]),{from:current?.head||'',to:head,date:philippineToday(),reason:exception||text(reason),actor:actor()}];
      }
      state.households[household]=next;
      for(const member of members){
        const before=lifeResident(state,member);
        if(!before)continue;
        const changes={...nextAddress,household,relation:member===head?'Head':before.relation==='Head'?'Other':before.relation};
        if(Object.keys(changes).some(name=>text(before[name])!==text(changes[name])))state.records[member]={...before,...changes,...residentUpdate()};
      }
      if(!current)state.membershipHistory.push({resident:head,from:'',to:household,date:philippineToday(),reason:'Established household'});
      log(state,exception?'Approved exceptional minor household head':current?'Updated household':'Created household',household,exception);
      return next;
    });
    applyRecords();
    return saved;
  }
  const householdTransferComparison=(resident,history)=>JSON.stringify([
    resident.household||'',history.filter(row=>row.resident===resident.id).length
  ]);
  function transferHouseholdMember(householdId,residentId,relation,date,reason,expectedMembership) {
    const can=BIMS.ui?.can;
    if(!can?.('households')||!can('edit'))throw Error('Household editing permission is required.');
    const note=requireReason(reason);
    if(!relationships.includes(relation)||relation==='Head'||!validDate(date)||date>philippineToday())throw Error('Select a relationship and valid effective date.');
    commitShared(state=>{
      const resident=lifeResident(state,residentId);
      const destination=state.households[householdId]||D.households.find(row=>row.id===householdId);
      if(!destination||resident?.status!=='Verified'||!identifiableAgeAllowed(age(resident.dob),can)||resident.household===householdId||
        destination.members.includes(residentId))throw Error('Select an authorized verified resident and a different household.');
      if(expectedMembership!==undefined&&householdTransferComparison(resident,state.membershipHistory)!==expectedMembership){
        throw Error('The resident’s household membership changed. Reopen the transfer before saving.');
      }
      const previous=state.households[resident.household]||D.households.find(row=>row.id===resident.household);
      if(resident.household&&(!previous||!previous.members.includes(residentId)))throw Error('Reconcile the previous membership first.');
      if(previous?.head===residentId)throw Error('Assign a different household head before transferring this resident.');
      if(previous&&Object.values(state.families).some(family=>family.household===previous.id&&family.members.some(member=>member.resident===residentId))){
        throw Error('Review the linked family membership before transferring this resident.');
      }
      const effective=state.membershipHistory.filter(row=>row.resident===residentId).at(-1)?.date||resident.since;
      if(validDate(effective)&&date<effective)throw Error('The transfer precedes current membership.');
      if(previous){
        const members=previous.members.filter(member=>member!==residentId);
        state.households[previous.id]={...previous,members,size:members.length};
      }
      state.membershipHistory.push({resident:residentId,from:previous?.id||'',to:householdId,date,reason:note});
      const members=[...destination.members,residentId];
      state.households[householdId]={...destination,members,size:members.length};
      state.records[residentId]={...resident,household:householdId,purok:destination.purok,house:destination.house,
        street:destination.street,relation,since:date,...residentUpdate()};
      log(state,previous?'Transferred household member':'Linked household member',householdId,note,residentId);
    });
    applyRecords();
  }
  function saveFamilyGroup(familyId,draft,expectedHistoryLength) {
    const can=BIMS.ui?.can;
    if(!can?.('families')||!can('edit'))throw Error('Family editing permission is required.');
    const name=text(draft.name),members=draft.members.map(row=>({
      resident:text(row.resident),relation:text(row.relation),primary:row.primary===true
    }));
    if(!name||new Set(members.map(row=>row.resident)).size!==members.length||
      members.filter(row=>row.relation==='Reference person').length!==1||
      members.some(row=>row.relation!=='Reference person'&&(!relationships.includes(row.relation)||row.relation==='Head'))){
      throw Error('Enter a family label, distinct people and exactly one reference person.');
    }
    return commitShared(state=>{
      const previous=state.families[familyId];
      if(familyId&&!previous)throw Error('Select an existing family group.');
      if(previous&&expectedHistoryLength!==undefined&&expectedHistoryLength!==(previous.history?.length||0)){
        throw Error('The family group changed. Reopen it before saving.');
      }
      const household=state.households[draft.household]||D.households.find(row=>row.id===draft.household);
      if(!household||members.some(member=>{
        const resident=lifeResident(state,member.resident);
        return resident?.status!=='Verified'||resident.household!==household.id||!household.members.includes(resident.id)||
          !identifiableAgeAllowed(age(resident.dob),can);
      })||(previous?.members||[]).some(member=>!identifiableAgeAllowed(age(lifeResident(state,member.resident)?.dob),can))){
        throw Error('Select authorized verified members of the household.');
      }
      const primary=new Set(members.filter(member=>member.primary).map(member=>member.resident));
      if(Object.values(state.families).some(group=>group.id!==familyId&&group.members.some(member=>member.primary&&primary.has(member.resident)))){
        throw Error('Resolve the resident’s current primary family membership first.');
      }
      const family=familyId||id('FAM');
      const history=[...(previous?.history||[])];
      if(previous)history.push({household:previous.household,members:previous.members,superseded:philippineToday(),actor:actor()});
      const next={id:family,name,household:household.id,members,history};
      state.families[family]=next;
      log(state,previous?'Updated family':'Created family',family);
      return next;
    });
  }
  function readSubmitter(member,date,enhanced=false) {
    const values={...member,ageReferenceDate:date};
    check(values,enhanced?publicSubmitterFields:submitterFields,{allowLegacy:false,asOf:date});
    const {submitterRole:role,submitterName,submitterRelationship}=values;
    if(role==='self')return {role};
    const relationship=enhanced&&submitterRelationship==='Other'?member.submitterRelationshipOther:submitterRelationship;
    const email=enhanced?text(member.submitterEmail):'';
    return {role,name:text(submitterName),relationship:text(relationship),authorityDeclared:true,...(email?{email}:{})};
  }
  function checkReviewedSubmitter(item,values,date) {
    if(item.source.channel!=='Public form')return;
    const submitter=item.source.submitter;
    if(submitter){
      readSubmitter({...values,submitterRole:submitter.role,submitterName:submitter.name,
        submitterRelationship:submitter.relationship,submitterDeclaration:submitter.authorityDeclared},date);
    } else if(!isAdult(values.dob,date)){
      throw Error('Obtain a representative declaration before approving a minor’s public submission.');
    }
  }
  function registrationAnswers(member,fields,date=philippineToday()) {
    if(earlyChild({...member,ageReferenceDate:date})&&Object.hasOwn(member,'soloStatus')){
      member={...member};
      delete member.soloStatus;
    }
    checkSeniorIntake(member,date);
    checkVoterAge(member,date);
    const issues=entryAgeIssues(member,Object.keys(member),date,{publicEntry:true});
    if(issues.length)throw Error(issues.map(issue=>issue.message).join(' '));
    member = withSeniorAge({...member,ageReferenceDate:date},date);
    const adult=isAdult(member.dob,date);
    const allowedFields = onlineActiveFields(adult?fields:fields.filter(field=>!identityKey(field.n)),member);
    const values = clean(member,allowedFields);
    check({...member,...values},allowedFields.map(onlineField),{allowLegacy:false,asOf:date});
    if (member.seniorAgeAsOf) values.seniorAgeAsOf=member.seniorAgeAsOf;
    return {values,allowedFields};
  }
  function checkMemberAuthority(member,type,index,values,fields) {
    const hasRestrictedAnswers = fields.some(field=>field.restricted && exposedChoice(values[field.n]));
    if(type==='Household registration' && index>0 && hasRestrictedAnswers && member.restrictedAuthority!==true) {
      throw new Error('Confirm that this member is providing their own restricted answers or that you are authorized to provide them.');
    }
  }
  function submit(type,values,declared,options={}) {
    if(type==='Household registration')throw Error('Use the household registration adapter for household requests.');
    return registerPublic({...values,...options,type,address:values,members:[values],declared},legacyRegistrationResult);
  }
  function submitHousehold(address,members,declared,options={}) {
    const {id,count}=submitRegistration({...address,...options,type:'Household registration',address,members,declared});
    return {id,count};
  }

  const censusStatus = Object.freeze({
    Planning:'Draft', Ongoing:'Open', Completed:'Closed / Finalized',
    Draft:'Draft', Open:'Open', 'Under Review':'Under Review',
    'Closed / Finalized':'Closed / Finalized', Archived:'Archived'
  });
  const censusChannels = ['public','internal'];
  const censusMethods = ['Household enumeration','Paper Census form','Resident verification'];
  const cycleId = year => 'CYCLE-'+year;
  const timestamp = () => new Date().toISOString();
  const censusPermission = action => !!BIMS.ui?.can('census') && !!BIMS.ui.can('census-'+action);
  const requireCensus = action => {
    if (!censusPermission(action)) throw Error('Census '+action.replaceAll('-',' ')+' permission required.');
  };
  const cycleView = row => ({
    ...row,id:row.id||cycleId(row.year),status:Object.hasOwn(censusStatus,row.status)?censusStatus[row.status]:'Draft',
    channels:Object.fromEntries(censusChannels.map(channel=>[channel,{start:'',end:'',open:false,
      ...(row.channels?.[channel]||{})}])),
    periods:row.periods||[],history:row.history||[],versions:row.versions||[]
  });
  const censusCycles = (state=read()) => state.censusYears.map(cycleView);
  const findCycle = (state,id,expectedHistoryLength) => {
    const cycle = censusCycles(state).find(row=>row.id===id);
    if (!cycle) throw Error('Select a configured Census cycle.');
    if (expectedHistoryLength!==undefined&&cycle.history.length!==expectedHistoryLength) {
      throw Error('The Census cycle changed. Reopen the action before saving.');
    }
    return cycle;
  };
  const saveCycle = (state,cycle) => {
    const index = state.censusYears.findIndex(row=>(row.id||cycleId(row.year))===cycle.id);
    if (index<0) state.censusYears.push(cycle);
    else state.censusYears[index]=cycle;
  };
  const validWindow = ({start,end}) => validDate(start) && validDate(end) && start<=end;
  function channelAvailable(cycle,channel,date=philippineToday()) {
    const window = cycle?.channels[channel];
    return cycle?.status==='Open' && window?.open && validWindow(window) && window.start<=date && date<=window.end;
  }
  function publicCensusAvailability(state=read()) {
    const date=philippineToday();
    const cycles = censusCycles(state).filter(cycle=>channelAvailable(cycle,'public',date));
    return cycles.length===1 ? {year:cycles[0].year,referenceDate:cycles[0].referenceDate} : null;
  }
  function censusAudit(state,cycle,action,details={},at=timestamp()) {
    cycle.history.push({action,at,actor:actor(),actorId:BIMS.ui?.reviewAccountId||'',...details});
    log(state,'Census '+action,cycle.id);
  }

  const meaningfulReason=reason=>/[\p{L}\p{N}]{2,}/u.test(text(reason));
  function requireReason(reason) {
    checkIssues({reason},current=>meaningfulReason(current.reason)?[]:[{field:'reason',message:'Enter a meaningful reason or source evidence.'}]);
    return text(reason);
  }
  function censusPeriodIssues({start,end},referenceDate,opening=false) {
    const issues={};
    if (!validDate(start)) issues.start='Enter a valid collection start date.';
    if (!validDate(end)) issues.end='Enter a valid collection end date.';
    else if (validDate(start)&&end<start) issues.end='The collection end date must be on or after the start date.';
    else if (validDate(referenceDate)&&end<referenceDate) issues.end='The collection end date must be on or after the reference date.';
    else if (opening&&end<philippineToday()) issues.end='The collection end date must be today or later.';
    return issues;
  }

  const censusPersonnel=(state=read())=>[...new Map([...D.users,...Object.values(state.users)].map(user=>[user.id,user])).values()];
  const staffAccountComparison=user=>JSON.stringify([user.name,user.email,user.roleKey,user.role,user.status,
    user.mfa,user.enumeratorEnabled!==false,[...BIMS.ui.staffPermissions(user)].sort()]);
  function saveStaffAccount(values, accountId='', expectedAccount) {
    const X=BIMS.ui;
    if(!X?.canManageStaff())throw Error('User Management permission required.');
    return commit(state=>{
      const people=censusPersonnel(state);
      const existing=people.find(user=>user.id===accountId);
      if(accountId&&!existing)throw Error('Select an existing staff account.');
      if(existing&&expectedAccount!==undefined&&staffAccountComparison(existing)!==expectedAccount){
        throw Error('The staff account changed. Reopen it before saving.');
      }
      const {roleKey,status,mfa,grants}=values;
      const name=text(values.name),email=text(values.email);
      checkIssues({name,email,status,role:roleKey},current=>[
        ...(!current.name?[{field:'name',message:'Enter the account name.'}]:[]),
        ...(!current.email?.includes('@')?[{field:'email',message:'Enter the account email.'}]:
          people.some(user=>user.id!==accountId&&text(user.email).toLowerCase()===current.email.toLowerCase())?
            [{field:'email',message:'An account already uses this email.'}]:[]),
        ...(!['Active','Locked','Deactivated'].includes(current.status)?[{field:'status',message:'Select an account status.'}]:[]),
        ...(!Object.hasOwn(X.ROLES,current.role)?[{field:'role',message:'Select a staff role.'}]:[])
      ]);
      if(!grants||typeof grants!=='object'||Array.isArray(grants))throw Error('Select valid account permissions.');
      const known=new Set([...Object.values(X.ROLES).flatMap(role=>role.perms),'health','view-identifiable-minors','export-identifiable-minors']);
      const previous=new Set(X.staffPermissions(existing));
      const permissions=new Set(previous);
      for(const [permission,enabled] of Object.entries(grants)){
        if(!known.has(permission)||typeof enabled!=='boolean')throw Error('Select valid account permissions.');
        if(enabled===previous.has(permission))continue;
        if(!X.canChangeStaffGrant(permission,accountId,enabled))throw Error('You are not authorized to change the requested staff permissions.');
        if(enabled)permissions.add(permission);
        else permissions.delete(permission);
      }
      if(existing&&existing.status!=='Active'&&status==='Active'&&[...permissions].some(permission=>
        !['blotter','voters','farmers','special'].includes(permission)&&!X.canChangeStaffGrant(permission,accountId,true))){
        throw Error('You are not authorized to reactivate all permissions for this account.');
      }
      const added=[...permissions].filter(permission=>!previous.has(permission));
      const removed=[...previous].filter(permission=>!permissions.has(permission));
      const reason=[added.length&&'Granted '+added.join(', '),removed.length&&'Removed '+removed.join(', ')].filter(Boolean).join(' · ');
      const userId=accountId||id('USR');
      const user={last:'Never',...existing,id:userId,name,email,role:X.ROLES[roleKey].label,roleKey,
        permissions:[...permissions],status,mfa:mfa===true,barangay:D.BARANGAY.name};
      state.users[userId]=user;
      log(state,'Saved account permissions',userId,reason);
      return user;
    });
  }
  function canEnumerate(user) {
    const eligible=user?.permissions ? user.permissions.includes('census')&&user.permissions.includes('census-add') :
      ['staff','admin','super','secretary','Staff','Administrator','Secretary'].includes(user?.roleKey||user?.role);
    return Boolean(eligible&&user.status==='Active'&&user.enumeratorEnabled!==false);
  }
  function assignedEnumerator(value,people) {
    if(!value)return null;
    const byId=people.find(user=>user.id===value);
    if(byId)return {id:byId.id,name:byId.name,available:canEnumerate(byId)};
    return {id:'',name:value,available:false};
  }
  function saveEnumerator({id:accountId,name,email,enabled=true}={},expectedAccount) {
    requireCensus('manage');
    if(!BIMS.ui.can('users'))throw Error('User Management permission required.');
    name=text(name);
    if(!/\p{L}/u.test(name)||name.length>160||typeof enabled!=='boolean')throw Error('Enter an eligible enumerator name.');
    return commit(state=>{
      const people=censusPersonnel(state);
      const existing=people.find(user=>user.id===accountId);
      if(accountId&&!existing)throw Error('Select an existing personnel record.');
      if(existing&&staffAccountComparison(existing)!==expectedAccount){
        throw Error('The Census personnel record changed. Reopen it before saving.');
      }
      if(existing&&existing.name===name&&(existing.enumeratorEnabled!==false)===enabled)return existing;
      if(!existing){
        email=text(email);
        if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||people.some(user=>text(user.email).toLowerCase()===email.toLowerCase())){
          throw Error('Enter an unused personnel email.');
        }
      }
      const previous=existing||{id:id('USR'),email,role:'Staff',roleKey:'staff',status:'Active',barangay:D.BARANGAY.name,last:'Never'};
      // Keep historic assignments tied to their stable ID and recorded name.
      const account={...previous,name,enumeratorEnabled:enabled};
      state.users[account.id]=account;
      log(state,existing?'Updated Census personnel':'Added Census personnel',account.id);
      return account;
    });
  }
  function setEnumerator(state,cycle,purok,userId,reason) {
    if(!D.PUROKS.includes(purok))throw Error('Select a configured purok.');
    const people=censusPersonnel(state);
    const user=people.find(person=>person.id===userId);
    if(userId&&!canEnumerate(user))throw Error('Select an active, eligible enumerator.');
    const before=assignedEnumerator(cycle.assignments?.[purok],people);
    if((cycle.assignments?.[purok]||'')===userId)return;
    cycle.assignments={...cycle.assignments,[purok]:userId};
    const event={purok,previousId:before?.id||'',previousName:before?.name||'',
      userId,userName:user?.name||'',reason,at:timestamp(),actor:actor(),actorId:BIMS.ui?.reviewAccountId||''};
    cycle.assignmentHistory=[...(cycle.assignmentHistory||[]),event];
    censusAudit(state,cycle,'enumerator assigned',{previousStatus:cycle.status,reason,
      changes:{[purok]:{before:before?.name,after:user?.name}}});
  }
  function assignEnumerator(key,purok,userId,reason,expectedHistoryLength) {
    requireCensus('manage');
    const note=requireReason(reason);
    return commit(state=>{
      const cycle=findCycle(state,key,expectedHistoryLength);
      if(!['Draft','Open','Under Review'].includes(cycle.status))throw Error('Assignments for finalized and archived cycles are retained.');
      setEnumerator(state,cycle,purok,text(userId),note);
      saveCycle(state,cycle);
      return cycle;
    });
  }

  function configureCensus({year,referenceDate,channels,assignments,expectedHistoryLength}) {
    requireCensus('manage');
    if (!Number.isInteger(year)||year<2000||year>2100||!validDate(referenceDate)) {
      throw Error('Enter a valid Census year and reference date.');
    }
    return commit(state=>{
      const existing = expectedHistoryLength===undefined?censusCycles(state).find(row=>row.id===cycleId(year)):
        findCycle(state,cycleId(year),expectedHistoryLength);
      if (existing && existing.status!=='Draft') throw Error('Only a Draft cycle can be configured.');
      const cycle = existing || cycleView({year,status:'Draft'});
      cycle.referenceDate=referenceDate;
      cycle.assignments ||= {};
      if(assignments)for(const [purok,value] of Object.entries(assignments)){
        const selected=text(value);
        if(selected===(cycle.assignments[purok]||''))continue;
        setEnumerator(state,cycle,purok,selected,'Configured Census cycle');
      }
      for (const channel of censusChannels) {
        const range = {start:text(channels?.[channel]?.start),end:text(channels?.[channel]?.end),open:false};
        if ((range.start||range.end)&&Object.keys(censusPeriodIssues(range,referenceDate)).length) {
          throw Error('Enter a complete collection period ending on or after the reference date.');
        }
        cycle.channels[channel]=range;
      }
      censusAudit(state,cycle,existing?'configured':'created');
      saveCycle(state,cycle);
      return cycle;
    });
  }
  function changeChannel(state,cycle,channel,open,at) {
    const control = cycle.channels[channel];
    if (control.open===open) return;
    if (open) {
      if (!validDate(cycle.referenceDate)) throw Error('Set a valid reference date before opening collection.');
      const issues=Object.values(censusPeriodIssues(control,cycle.referenceDate,true));
      if (issues.length) throw Error(issues.join(' '));
      if (channel==='public' && censusCycles(state).some(row=>row.id!==cycle.id&&row.status==='Open'&&row.channels.public.open)) {
        throw Error('Close public collection in the other cycle before opening this one.');
      }
      const period={id:id('PERIOD'),channel,start:control.start,end:control.end,openedAt:at,closedAt:''};
      cycle.periods.push(period);
      control.periodId=period.id;
    } else {
      const period=cycle.periods.find(row=>row.id===control.periodId);
      if (period&&!period.closedAt) period.closedAt=at;
    }
    control.open=open;
  }
function setCensusChannel(cycleKey,channel,open,{confirmed,reason,dates,expectedHistoryLength}={}) {
    if (!censusChannels.includes(channel)||typeof open!=='boolean') throw Error('Select an applicable collection control.');
    requireCensus('control-'+channel);
    return commit(state=>{
      const cycle=findCycle(state,cycleKey,expectedHistoryLength);
      if (cycle.status!=='Open') throw Error('Only an Open cycle can change collection controls.');
      const control=cycle.channels[channel];
      if (control.open===open) {
        if (dates) throw Error('Close the current collection period before changing its dates.');
        return cycle;
      }
      if (confirmed!==true) throw Error('Confirm the collection change before saving.');
      const note=requireReason(reason);
      const previousStatus=control.open?'Open':'Closed';
      const changes={};
      if (dates) {
        if (!open) throw Error('Collection dates can only be set when opening the channel.');
        const range={start:text(dates.start),end:text(dates.end)};
        for (const key of ['start','end']) {
          if (range[key]!==control[key]) changes[key]={before:control[key],after:range[key]};
        }
        if (Object.keys(changes).length) requireCensus('manage');
        Object.assign(control,range);
      }
      const at=timestamp();
      changeChannel(state,cycle,channel,open,at);
      censusAudit(state,cycle,open?'collection opened':'collection closed',
        {channel,previousStatus,status:open?'Open':'Closed',reason:note,periodId:control.periodId,changes},at);
      saveCycle(state,cycle);
      return cycle;
    });
  }
  const censusTransitions = {
    'Draft':{'Open':'manage'},
    'Open':{'Under Review':'manage'},
    'Under Review':{'Closed / Finalized':'finalize'},
    'Closed / Finalized':{'Archived':'finalize'}
  };
  function transitionCensus(cycleKey,status,reason,expectedHistoryLength) {
    return commit(state=>{
      const cycle=findCycle(state,cycleKey,expectedHistoryLength);
      const previousStatus=cycle.status;
      const permission=Object.hasOwn(censusTransitions[previousStatus]||{},status)
        ? censusTransitions[previousStatus][status] : '';
      if (!permission) throw Error('This Census lifecycle transition is not allowed.');
      requireCensus(permission);
      const at=timestamp();
      if (status==='Open'&&!validDate(cycle.referenceDate)) throw Error('Configure the Census reference date first.');
      if (status==='Closed / Finalized'&&cycle.referenceDate>philippineToday(new Date(at))) {
        throw Error('A Census cycle cannot be finalized before its reference date.');
      }
      const note=status==='Open'?'':requireReason(reason);
      const channels=censusChannels.filter(channel=>cycle.channels[channel].open);
      if (status!=='Open') for (const channel of channels) changeChannel(state,cycle,channel,false,at);
      cycle.status=status;
      if (status==='Closed / Finalized') {
        appendCensusVersion(state,cycle,'Finalization',note,at);
        censusAudit(state,cycle,'finalized',{previousStatus,reason:note,revision:cycle.versions.length},at);
      } else censusAudit(state,cycle,'status changed',{previousStatus,status,reason:note,channels},at);
      saveCycle(state,cycle);
      return cycle;
    });
  }
  function reopenCensus(cycleKey,{channels,reason,expectedHistoryLength}) {
    requireCensus('reopen');
    const why=requireReason(reason);
    const selected=censusChannels.filter(channel=>channels?.[channel]);
    if (!selected.length || Object.keys(channels||{}).some(channel=>!censusChannels.includes(channel))) {
      throw Error('Select public or internal collection to reopen.');
    }
    for (const channel of selected) requireCensus('control-'+channel);
    return commit(state=>{
      const cycle=findCycle(state,cycleKey,expectedHistoryLength);
      const previousStatus=cycle.status;
      if (previousStatus!=='Closed / Finalized') throw Error('Only a finalized Census cycle can be reopened.');
      const at=timestamp();
      cycle.status='Open';
      for (const channel of selected) {
        cycle.channels[channel]={start:text(channels[channel].start),end:text(channels[channel].end),open:false};
        changeChannel(state,cycle,channel,true,at);
      }
      censusAudit(state,cycle,'reopened',{previousStatus,reason:why,channels:selected},at);
      saveCycle(state,cycle);
      return cycle;
    });
  }
  function censusReceipt(cycle,channel,enumeratedOn,receivedOn,receivedAt) {
    return {cycleId:cycle.id,channel,periodId:cycle.channels[channel].periodId,
      enumeratedOn,receivedOn,receivedAt};
  }
  function intakePeriod(cycle,receipt) {
    const period=cycle.periods.find(row=>row.id===receipt.periodId&&row.channel===receipt.channel);
    if (!period || !validDate(receipt.enumeratedOn)||!validDate(receipt.receivedOn)||
        receipt.enumeratedOn<period.start||receipt.enumeratedOn>receipt.receivedOn||
        receipt.receivedOn<period.start||receipt.receivedOn>period.end||
        !receipt.receivedAt||receipt.receivedAt<period.openedAt||
        (period.closedAt&&receipt.receivedAt>period.closedAt)) {
      throw Error('The source does not establish receipt during an authorized collection window.');
    }
    return period;
  }
  function memberCensusReceipt(state,item) {
    const visit=state.visits.find(row=>row.id===item.source.visit);
    const receipt=visit?.censusReceipt;
    if (!receipt) throw Error('No authorized collection receipt is recorded for this source.');
    const cycle=findCycle(state,receipt.cycleId);
    intakePeriod(cycle,receipt);
    if (!['Open','Under Review'].includes(cycle.status)) throw Error('This Census cycle is closed to eligibility review.');
    return {visit,receipt,cycle};
  }
  function checkCensusSourceReview(state,item) {
    if (item.source.channel!=='Census'||isPublicRegistration(item)) return;
    const visit=state.visits.find(row=>row.id===item.source.visit);
    if (visit?.censusReceipt) {
      requireCensus('review');
      memberCensusReceipt(state,item);
    } else {
      const cycle=censusCycles(state).find(row=>row.year===item.source.year);
      if (cycle && ['Closed / Finalized','Archived'].includes(cycle.status)) {
        throw Error('Historical Census entries require a controlled correction.');
      }
    }
  }
  function canonicalResident(residentId,aliases) {
    const seen=new Set();
    while (aliases[residentId]&&!seen.has(residentId)) {
      seen.add(residentId);
      residentId=aliases[residentId];
    }
    return residentId;
  }
  function censusRoster(state,cycle,version) {
    const entries=new Map();
    const ledger=state.censusLedger;
    const through=version?.through ?? ledger.length;
    for (let index=0;index<through;index++) {
      const event=ledger[index];
      if (event.cycleId!==cycle.id) continue;
      if (event.action==='Excluded') entries.delete(event.entry.residentId);
      else if (event.entry) entries.set(event.entry.residentId,event.entry);
    }
    const aliases=version?.aliases ?? state.aliases;
    const residents=new Map();
    for (const entry of entries.values()) {
      const canonical=canonicalResident(entry.residentId,aliases);
      if (!residents.has(canonical)) residents.set(canonical,entry);
    }
    return residents;
  }
  function appendCensusVersion(state,cycle,action,reason,at) {
    cycle.versions.push({number:cycle.versions.length+1,referenceDate:cycle.referenceDate,
      through:state.censusLedger.length,aliases:{...state.aliases},action,reason,at,actor:actor()});
  }
  function confirmCensusEligibility(requestId,{residentConfirmed,effectiveDate,reason}) {
    requireCensus('review');
    const evidence=requireReason(reason);
    if (residentConfirmed!==true||!validDate(effectiveDate)) {
      throw Error('Confirm eligibility and enter the effective residency date supported by the source.');
    }
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if (!item||item.status!=='Approved') throw Error('Complete ordinary resident review first.');
      const {visit,receipt,cycle}=memberCensusReceipt(state,item);
      const referenceDate=cycle.referenceDate;
      const residentId=canonicalResident(item.residentId||'',state.aliases);
      const resident=currentRecords(state).find(row=>row.id===residentId);
      if (!hasVerifiedIdentity(resident)) throw Error('Census eligibility requires a verified identity.');
      const events=lifeEvents(state);
      const ended=events.filter(event=>canonicalResident(event.resident,state.aliases)===residentId&&event.status==='Approved'&&
        residencyEndEvent(event.type)&&validDate(event.date)&&
        (event.workflowVersion||resident.status===(event.type==='Death'?'Deceased':'Transferred'))).map(event=>event.date).sort()[0];
      const residencyEnd=[resident.deathDate,resident.residencyEndedOn,ended].filter(validDate).sort()[0];
      if (['Deceased','Transferred','Inactive'].includes(resident.status)&&!validDate(residencyEnd)) {
        throw Error('Current residency is inactive and no verified end date is available for eligibility review.');
      }
      if (referenceDate>philippineToday()||effectiveDate>referenceDate||effectiveDate>receipt.enumeratedOn||
          (validDate(residencyEnd)&&residencyEnd<=referenceDate)||!validDate(item.values.dob)||
          item.values.dob>referenceDate||!D.PUROKS.includes(visit.address?.purok)) {
        throw Error('Confirm residency, birth date and reported purok as of the Census reference date.');
      }
      const seen=state.censusLedger.find(event=>event.cycleId===cycle.id&&event.requestId===requestId);
      if (seen) throw Error('This source has already been reviewed for Census inclusion.');
      const original=censusRoster(state,cycle).get(residentId);
      const at=timestamp();
      const action=original?'Additional source':'Included';
      const review=visit.housingReviews?.at(-1);
      const household=review?.household??visit.household??'';
      const dwelling=review?.dwelling??visit.dwelling??'';
      const entry=original?null:{residentId,requestId,visitId:visit.id,referenceDate,effectiveDate,
        purok:visit.address.purok,household,dwelling,age:age(item.values.dob,referenceDate)};
      state.censusLedger.push({cycleId:cycle.id,requestId,residentId,action,entry,receipt:{...receipt},
        effectiveDate,reason:evidence,at,actor:actor()});
      censusAudit(state,cycle,action.toLowerCase(),{source:requestId},at);
      saveCycle(state,cycle);
      return {action,cycleId:cycle.id,residentId};
    });
  }
  function censusCorrectionAllowed(state,entry) {
    const resident=state.records[entry.residentId]||U.byId[entry.residentId];
    return identifiableAgeAllowed(age(resident?.dob),BIMS.ui.can)&&identifiableAgeAllowed(entry.age,BIMS.ui.can);
  }
  function correctCensus(cycleKey,residentId,{purok,household,dwelling,exclude=false,reason},expectedRevision) {
    requireCensus('correct');
    const why=requireReason(reason);
    return commit(state=>{
      const cycle=findCycle(state,cycleKey);
      if (cycle.status!=='Closed / Finalized'||!cycle.versions.length) {
        throw Error('A finalized revision is required for controlled historical correction.');
      }
      const version=cycle.versions.at(-1);
      if(expectedRevision!==undefined&&version.number!==expectedRevision){
        throw Error('The finalized Census revision changed. Reopen the correction before saving.');
      }
      const old=[...censusRoster(state,cycle,version).values()].find(entry=>entry.residentId===residentId);
      if (!old) throw Error('Select a verified snapshot in the latest finalized revision.');
      if(!censusCorrectionAllowed(state,old))throw Error('Permission is required to correct this snapshot.');
      const entry={...old};
      if (!exclude) {
        if (!D.PUROKS.includes(purok)) throw Error('Select the corrected reference-date purok.');
        entry.purok=purok;
        entry.household=text(household);
        entry.dwelling=text(dwelling);
        if (entry.dwelling&&!entry.household) throw Error('A dwelling link requires a verified household.');
        if (entry.household!==old.household||entry.dwelling!==old.dwelling||entry.purok!==old.purok) {
          censusLinks(state,{purok},entry.household,entry.dwelling,entry.referenceDate);
        } else throw Error('Record a changed value or explicitly exclude the incorrect inclusion.');
      }
      const at=timestamp();
      const changes=exclude?{inclusion:{before:'Included',after:'Excluded'}}:
        Object.fromEntries(['purok','household','dwelling'].filter(key=>old[key]!==entry[key])
          .map(key=>[key,{before:old[key],after:entry[key]}]));
      state.censusLedger.push({cycleId:cycle.id,residentId,action:exclude?'Excluded':'Corrected',
        entry,changes,reason:why,at,actor:actor()});
      appendCensusVersion(state,cycle,'Historical correction',why,at);
      censusAudit(state,cycle,'historical correction',{residentId,reason:why,changes,revision:cycle.versions.length},at);
      saveCycle(state,cycle);
      return cycle.versions.at(-1).number;
    });
  }
  function censusReport(cycleKey,{revision,purok='',state=read()}={}) {
    if (!BIMS.ui?.can('census-report')) return null;
    const cycle=findCycle(state,cycleKey);
    const version=revision==='working'?null:revision===undefined?cycle.versions.at(-1):
      cycle.versions.find(row=>row.number===Number(revision));
    if (revision!==undefined&&revision!=='working'&&!version) throw Error('Select an existing Census revision.');
    if (revision==='working'&&!['Draft','Open','Under Review'].includes(cycle.status)) {
      throw Error('Select a finalized Census revision.');
    }
    const byPurok=Object.fromEntries(D.PUROKS.map(name=>[name,{residents:0,households:0,ageGroups:{'0-17':0,'18-59':0,'60+':0,Unknown:0}}]));
    const households=new Set(), householdsByPurok=new Map();
    for (const entry of censusRoster(state,cycle,version).values()) {
      const group=byPurok[entry.purok];
      if (!group) continue;
      group.residents++;
      const band=entry.age==null?'Unknown':entry.age<18?'0-17':entry.age<60?'18-59':'60+';
      group.ageGroups[band]++;
      if(entry.household){
        households.add(entry.household);
        if(!householdsByPurok.has(entry.purok))householdsByPurok.set(entry.purok,new Set());
        householdsByPurok.get(entry.purok).add(entry.household);
      }
    }
    for(const [name,linked] of householdsByPurok)byPurok[name].households=linked.size;
    const groups=purok?[byPurok[purok]].filter(Boolean):Object.values(byPurok);
    const ageGroups={'0-17':0,'18-59':0,'60+':0,Unknown:0};
    for (const group of groups) for (const band of Object.keys(ageGroups)) ageGroups[band]+=group.ageGroups[band];
    return {cycleId:cycle.id,year:cycle.year,status:cycle.status,referenceDate:version?.referenceDate||cycle.referenceDate||'',
      label:version?'Finalized revision '+version.number:cycle.status==='Closed / Finalized'||cycle.status==='Archived'
        ?'Legacy cycle without a verified revision':'Working Census tally',
      revision:version?.number,available:!!version||!['Closed / Finalized','Archived'].includes(cycle.status),
      residents:groups.reduce((total,group)=>total+group.residents,0),
      households:purok?(byPurok[purok]?.households||0):households.size,ageGroups,byPurok};
  }
  function censusPrintData(cycleKey,revision,state=read()) {
    if(!BIMS.ui?.can('census')||!BIMS.ui?.can('census-report'))throw Error('Census report permission required.');
    const report=censusReport(cycleKey,{revision,state});
    if(!report.available)return {...report,households:[]};
    const cycle=findCycle(state,cycleKey);
    const version=cycle.versions.find(item=>item.number===report.revision);
    const requests=new Map(state.requests.map(item=>[item.id,item]));
    const groups=new Map();
    for(const entry of censusRoster(state,cycle,version).values()){
      const key=entry.household?'household:'+entry.household:entry.visitId?'source:'+entry.visitId:'resident:'+entry.residentId;
      if(!groups.has(key))groups.set(key,{key,household:entry.household,members:[]});
      const values=requests.get(entry.requestId)?.values||{};
      groups.get(key).members.push({id:entry.residentId,name:[values.first,values.middle,values.last,values.suffix].filter(Boolean).join(' '),
        relation:values.relation,age:entry.age,purok:entry.purok,dwelling:entry.dwelling,visit:entry.visitId,request:entry.requestId});
    }
    return {...report,households:[...groups.values()]};
  }
  function latestCensusReport(state=read()) {
    const cycles=censusCycles(state);
    const latest=cycles.filter(cycle=>cycle.versions.length).sort((a,b)=>b.year-a.year)[0];
    return latest ? censusReport(latest.id,{state}) : null;
  }
  function censusRevisionMembers(cycleKey) {
    requireCensus('correct');
    const state=read(), cycle=findCycle(state,cycleKey);
    return cycle.status==='Closed / Finalized'&&cycle.versions.length
      ? [...censusRoster(state,cycle,cycle.versions.at(-1)).values()].filter(entry=>censusCorrectionAllowed(state,entry)) : [];
  }

  function checkOnlineMember(member, type, index, date=philippineToday()) {
    return preparePublicMember(member,type,index,date).values;
  }
  function preparePublicMember(member,type,index,date,enhanced=false,contactIntake=false) {
    if(!member||typeof member!=='object'||Array.isArray(member))throw Error('Enter a resident’s information.');
    const submitter=readSubmitter(member,date,enhanced);
    const fields = registrationGroups(type,{intake:true,contactIntake}).filter(([title])=>title!=='Person submitting this information').flatMap(([,group])=>group);
    const {values,allowedFields}=registrationAnswers(member,fields,date);
    checkMemberAuthority(member,type,index,values,allowedFields);
    return {...(contactIntake?contactSource(values):{values}),submitter};
  }

  const sampleDocument = Object.freeze({
    name:'bims-fictional-evidence.txt', mime:'text/plain',
    content:'BIMS FICTIONAL SAMPLE\nThis document contains no personal information and is for interface testing only.\n'
  });
  const sampleEvidencePdf=(()=>{
    const title='BIMS FICTIONAL SUPPORTING DOCUMENT';
    const note='For interface testing only. Contains no personal information.';
    const stream='BT /F1 16 Tf 50 740 Td ('+title+') Tj 0 -26 Td /F1 11 Tf ('+note+') Tj ET\n';
    const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
    let content='%PDF-1.4\n';
    const offsets=objects.map((object,index)=>{
      const offset=content.length;
      content+=(index+1)+' 0 obj\n'+object+'\nendobj\n';
      return offset;
    });
    const xref=content.length;
    content+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')+
      'trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n'+xref+'\n%%EOF\n';
    return Object.freeze({name:'bims-fictional-evidence.pdf',mime:'application/pdf',content,preview:Object.freeze({title,note})});
  })();
  const sampleHousePhoto=Object.freeze({
    name:'bims-fictional-house.svg',mime:'image/svg+xml',
    content:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="140" viewBox="0 0 240 140"><rect width="240" height="140" fill="#ebf4f7"/><path d="M35 67 120 22l85 45v55H35z" fill="#20455d"/><rect x="104" y="75" width="32" height="47" fill="#dca248"/><text x="120" y="135" text-anchor="middle" font-size="11">FICTIONAL DWELLING SAMPLE</text></svg>'
  });
  const sampleNationalId=Object.freeze({
    name:'bims-fictional-national-id.svg',mime:'image/svg+xml',
    content:'<svg xmlns="http://www.w3.org/2000/svg" width="360" height="188" viewBox="0 0 360 188"><rect width="360" height="188" rx="12" fill="#ebf4f7"/><path d="M0 90H360V0H0Z" fill="#20455d"/><circle cx="52" cy="132" r="19" fill="#dca248"/><text x="180" y="52" text-anchor="middle" fill="white" font-family="sans-serif" font-size="23">FICTIONAL ID SAMPLE</text><text x="198" y="139" text-anchor="middle" fill="#20455d" font-family="sans-serif" font-size="14">NOT VALID FOR IDENTIFICATION</text></svg>'
  });
  const nationalIdEvidenceType='National ID or Digital National ID';
  const nationalIdApplicable=member=>member?.nationalIdAvailability==='National ID available';
  const supportingExamples = Object.freeze({
    Identity:['National ID or Digital National ID','Other approved government-issued identification','Birth certificate','School ID where applicable'],
    Residency:['Water bill','Electricity bill','Rental agreement','Other approved proof of residency'],
    Income:['Income Tax Return (ITR)','Payslip','Other approved income evidence'],
    'Program participation':['4Ps supporting document','IPs program supporting document','Senior Citizen registration document'],
    'Civil status':['Marriage certificate']
  });
  const evidenceAvailability=['Available','Waiting or not yet issued','No document available','Not sure'];
  const evidencePurpose=type=>Object.entries(supportingExamples).find(([,types])=>types.includes(type))?.[0]||
    ({'Identity evidence (sample)':'Identity','Residency evidence (sample)':'Residency','Other evidence (sample)':'Other'})[type];
  const programEvidence={
    [nationalIdEvidenceType]:member=>!nationalIdUnavailable(member),
    '4Ps supporting document':(member,housing)=>housing.fourPs==='Yes',
    'IPs program supporting document':(member,housing)=>housing.ips==='Yes',
    'Senior Citizen registration document':member=>confirmedSenior(member)
  };
  const isProgramEvidence=type=>supportingExamples['Program participation'].slice(0,2).includes(type);
  function evidenceApplicable(type,member,housing,{type:requestType,housingMode='report',owner='person'}={}) {
    const income=supportingExamples.Income.includes(type);
    const household=owner==='household';
    if(household){
      if(housingMode!=='report'||!(isProgramEvidence(type)||income||supportingExamples.Residency.includes(type)
        ||type==='Residency evidence (sample)'))return false;
      if(income&&!exposedChoice(housing.householdIncome))return false;
    } else {
      if(!member||isProgramEvidence(type))return false;
      if(type==='Marriage certificate'&&!adultOnReferenceDate(member))return false;
      if(newborn(member)&&supportingExamples.Identity.includes(type)&&type!=='Birth certificate')return false;
      if(income&&(!adultOnReferenceDate(member)||requestType==='Update request'&&!exposedChoice(member.individualIncome)))return false;
    }
    return !programEvidence[type]||programEvidence[type](member,housing);
  }
  function registrationSamples(attachment,attachments,members,housing,context) {
    if(attachment!=null&&attachments?.length)throw Error('Use one evidence submission format per request.');
    const legacy=cleanSampleAttachment(attachment,members.length);
    const ids=new Map(members.map((member,index)=>[member.draftMemberId,index]));
    if(attachments!=null&&!Array.isArray(attachments))throw Error('Select fictional sample evidence for a current household member.');
    return [
      ...(legacy?[legacy]:[]),
      ...(attachments||[]).map(value=>{
        const household=value?.owner==='household';
        const owner=household?'household':value?.memberId;
        if(!value||Object.keys(value).some(key=>!['type',household?'owner':'memberId','sample'].includes(key))||
            !supportingDocumentTypes.includes(value.type)||!household&&!ids.has(owner)){
          throw Error('Select a fictional sample type and a current household member.');
        }
        const member=ids.get(owner);
        const sample=value.sample;
        if(Object.hasOwn(value,'sample')&&(!['national-id','pdf','none'].includes(sample)||
          sample==='national-id'&&(!isLocalDemo()||household||value.type!==nationalIdEvidenceType||!nationalIdApplicable(members[member])))){
          throw Error('The fictional National ID sample requires an applicable National ID response for that member.');
        }
        return {type:value.type,...(household?{owner}:{member}),...(sample?{sample}:{})};
      })
    ].map(entry=>{
      const member=members[entry.member];
      const applicable=evidenceApplicable(entry.type,member&&{...member,ageReferenceDate:context.asOf},housing,{...context,owner:entry.owner});
      if(!applicable&&entry.type==='Senior Citizen registration document')throw Error('Senior Citizen evidence requires an eligible member with a confirmed registration response.');
      if(!applicable)throw Error('Select evidence applicable to the request and the resident or household that owns it.');
      return entry;
    });
  }
  function readEvidenceDeclarations(declarations,members,housing,context,samples) {
    if(declarations==null)return [];
    if(!Array.isArray(declarations))throw Error('Select evidence availability for the appropriate owner.');
    const owners=new Map(members.map((member,index)=>[member.draftMemberId,index]));
    const ownerAvailability=new Map();
    return declarations.map(entry=>{
      const household=entry?.owner==='household';
      const owner=household?'household':owners.get(entry?.memberId);
      const type=text(entry?.type);
      if(owner===undefined||ownerAvailability.has(owner)&&
        (entry.availability!=='Available'||ownerAvailability.get(owner)!=='Available')||!evidenceAvailability.includes(entry.availability)||
        household&&context.housingMode!=='report')throw Error('Select evidence availability for the appropriate owner.');
      ownerAvailability.set(owner,entry.availability);
      const purpose=text(entry.purpose);
      if(entry.availability!=='Available'&&(purpose||type||samples.some(sample=>(sample.owner??sample.member)===owner))){
        throw Error('Remove evidence that is not currently available.');
      }
      if(purpose&&!Object.hasOwn(supportingExamples,purpose)&&purpose!=='Other'||
        type&&(!supportingDocumentTypes.includes(type)||purpose!==evidencePurpose(type)||
          !evidenceApplicable(type,household?undefined:{...members[owner],ageReferenceDate:context.asOf},housing,
            {...context,owner:household?'household':'person'}))){
        throw Error('Select an applicable document type for the evidence purpose and owner.');
      }
      if(type&&samples.some(candidate=>(candidate.owner??candidate.member)===owner)&&
        !samples.some(candidate=>(candidate.owner??candidate.member)===owner&&candidate.type===type)){
        throw Error('The attachment must match the declared evidence type.');
      }
      return {owner,availability:entry.availability,...(purpose?{purpose}:{}),...(type?{type}:{})};
    });
  }
  function incomeSummary(state=read()) {
    if(!['reports','residents','sensitive'].every(permission=>BIMS.ui?.can(permission)))return null;
    const linked=new Map();
    for(const visit of state.visits){
      if(visit.status!=='Approved')continue;
      const review=visit.housingReviews?.at(-1),household=review?.household||visit.household;
      const value=(review?.housing||visit.housing)?.householdIncome;
      if(household&&value&&!linked.has(household))linked.set(household,value);
    }
    const bands=values=>{
      const counts=new Map(incomeRanges.map(band=>[band,0]));
      for(const value of values)if(counts.has(value))counts.set(value,counts.get(value)+1);
      return [...counts].map(([band,count])=>({band,range:count>=5?Math.floor(count/5)*5+' to '+(Math.floor(count/5)*5+4):'Suppressed'}));
    };
    return {individual:bands(verifiedResidents(currentRecords(state)).filter(row=>isAdult(row.dob)).map(row=>row.individualIncome)),
      household:bands(linked.values())};
  }
  function housePhotoForSubmission(requestId,state=read()) {
    const item=state.requests.find(row=>row.id===requestId);
    if(!canAccessEvidence(item,state)||!item.source?.visit)return null;
    const visit=state.visits.find(row=>row.id===item.source.visit);
    if(!visit?.housePhoto||!canAccessHouseholdEvidence(visit,state))return null;
    const link=visit.housingReviews?.at(-1);
    return {id:visit.housePhoto.id,household:link?.household||'',dwelling:link?.dwelling||''};
  }
  const supportingDocumentTypes=Object.freeze(['Identity evidence (sample)','Residency evidence (sample)','Other evidence (sample)',...Object.values(supportingExamples).flat()]);
  const documentStatuses = Object.freeze(['Pending Verification','Under Review','Verified','Invalid','Replacement Required']);
  const reviewMethods = Object.freeze(['Authorized existing records','Personal appearance','Household enumeration','Supporting document','Other authorized method']);
  const verificationSections = Object.freeze({
    identity:'Identity',residency:'Residency',duplicates:'Duplicate review',
    household:'Household information',evidence:'Supporting evidence'
  });
  const verificationStatuses = Object.freeze(['Pending','Verified','Discrepancy','N/A']);
  const documentPermissions = Object.freeze({view:'view-supporting-documents',verify:'verify-supporting-documents',download:'download-supporting-documents'});
  const canViewDocuments = () => Boolean(BIMS.ui?.can('residents')&&BIMS.ui.can(documentPermissions.view));
  const decisionQueue = item => ['Pending Review','On Hold'].includes(item.status);
  const memberEvidence=item=>[item?.supportingDocument,...(item?.additionalSupportingDocuments||[])].filter(Boolean);
  const householdEvidence=visit=>[visit?.householdEvidence,...(visit?.additionalHouseholdEvidence||[])].filter(Boolean);
  const hasEvidenceFile=document=>document.sample!=='none';
  function canAccessEvidence(item,state,output=false) {
    if(!item||!canViewDocuments())return false;
    const target=item.residentId||item.verificationTargetId;
    const owner=target&&(state.records[target]||U.byId[target]);
    return [item.values,reviewItem(item).values,...(target?[owner]:[])].every(person=>person&&
      identifiableAgeAllowed(age(person.dob),BIMS.ui.can,output));
  }
  function canAccessHouseholdEvidence(visit,state,output=false) {
    const rows=state.requests.filter(row=>row.source?.visit===visit.id);
    return Boolean(rows.length&&rows.every(row=>canAccessEvidence(row,state,output))&&visit.members?.every(person=>
      identifiableAgeAllowed(age(person.dob),BIMS.ui.can,output)));
  }
  function submissionEvidence(requestId,state=read(),output=false) {
    const item=state.requests.find(row=>row.id===requestId);
    if(!canAccessEvidence(item,state,output))return [];
    const visit=state.visits.find(row=>row.id===item.source?.visit);
    const visible=canViewDecisionNotes(item,state);
    const reviewable=canReviewEvidence(item,state,visible);
    const entries=memberEvidence(item).map(document=>({document,owner:U.fullName(item.values),scope:'member'}));
    if(visit&&canAccessHouseholdEvidence(visit,state,output)){
      for(const document of householdEvidence(visit))entries.push({document,owner:'Household',scope:'household'});
      if(visit.housePhoto){
        const links=visit.housingReviews?.at(-1);
        entries.push({document:{...visit.housePhoto,sample:visit.housePhoto.sample||'house-photo',history:[]},
          owner:links?.dwelling?'Dwelling '+links.dwelling:'Reported dwelling',scope:'dwelling'});
      }
    }
    return entries.map(entry=>({...entry,
      reviewable:reviewable&&entry.scope!=='dwelling'&&Boolean(evidenceSample(entry.document)),
      document:visible?entry.document:{...entry.document,history:[]}}));
  }

  function cleanSampleAttachment(attachment,count) {
    if (attachment==null) return null;
    if (typeof attachment!=='object'||Array.isArray(attachment)||
        Object.keys(attachment).some(key=>!['type','member'].includes(key))||
        !supportingDocumentTypes.includes(attachment.type)||
        !Number.isInteger(attachment.member)||attachment.member<0||attachment.member>=count) {
      throw Error('Select a fictional sample type and a current household member.');
    }
    return {type:attachment.type,member:attachment.member};
  }
  function documentForSubmission(requestId) {
    return submissionEvidence(requestId).find(entry=>entry.scope==='member')?.document||null;
  }
  function profileDocuments(residentId,state=read()) {
    if (!canViewDocuments()||!hasVerifiedIdentity(state.records[residentId]||U.byId[residentId])) return [];
    const current=canonicalResident(residentId,state.aliases);
    return state.requests.filter(item=>memberEvidence(item).length&&item.status!=='Rejected'&&
      (item.status==='Approved'&&item.residentId&&canonicalResident(item.residentId,state.aliases)===current||
       item.type==='Update request'&&item.status!=='Approved'&&item.verificationTargetId&&
        canonicalResident(item.verificationTargetId,state.aliases)===current)&&canAccessEvidence(item,state))
      .flatMap(item=>memberEvidence(item).map(document=>({requestId:item.id,submissionStatus:item.status,
        document:canViewDecisionNotes(item,state)?document:{...document,history:[]}})));
  }
  function canReviewEvidence(item,state,visible=canViewDecisionNotes(item,state)) {
    return Boolean((decisionQueue(item)||item.status==='Approved')&&
      BIMS.ui.can(documentPermissions.verify)&&visible&&!isSelfReview(item)&&
      (!(item.source.channel==='Census'&&!isPublicRegistration(item)&&item.source.cycleId)||censusPermission('review')));
  }
  function canReviewDocuments(item,state,documentId) {
    if(documentId)return Boolean(item&&submissionEvidence(item.id,state).some(entry=>entry.document.id===documentId&&entry.reviewable));
    return canAccessEvidence(item,state)&&memberEvidence(item).some(evidenceSample)&&canReviewEvidence(item,state);
  }
  function supportingSampleForSubmission(requestId,documentId,output=false) {
    if(output&&!BIMS.ui?.can(documentPermissions.download))return null;
    const entries=submissionEvidence(requestId,read(),output);
    const document=(documentId?entries.find(entry=>entry.document.id===documentId):
      entries.find(entry=>entry.scope==='member'))?.document;
    if(!document)return null;
    const sample=evidenceSample(document);
    if(sample===sampleEvidencePdf&&!output)return {name:sample.name,mime:sample.mime,preview:sample.preview};
    return sample;
  }
  function evidenceSample(document) {
    if(!document||!hasEvidenceFile(document))return null;
    const samples={'national-id':sampleNationalId,pdf:sampleEvidencePdf,'house-photo':sampleHousePhoto};
    return Object.hasOwn(samples,document.sample)?samples[document.sample]:!document.sample?sampleDocument:null;
  }
  function previewSupportingDocument(requestId) {
    return supportingSampleForSubmission(requestId)?.content||null;
  }
  function downloadSupportingDocument(requestId,documentId) {
    const sample=supportingSampleForSubmission(requestId,documentId,true);
    if(!sample)throw Error('Supporting document download permission required.');
    return sample;
  }
  function reviewSupportingDocument(requestId,{status,method,findings,expectedStatus,expectedRevision,documentId}={}) {
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if (!canReviewDocuments(item,state,documentId)) throw Error('Supporting document verification permission required.');
      checkCensusSourceReview(state,item);
      const visit=state.visits.find(row=>row.id===item.source?.visit);
      const document=documentId?[...memberEvidence(item),...householdEvidence(visit)].find(entry=>entry.id===documentId):item.supportingDocument;
      if(!evidenceSample(document))throw Error('Select an available supporting document for this submission.');
      const allowed=document.status==='Under Review' ? ['Verified','Invalid','Replacement Required'] : ['Under Review'];
      if (document.status!==expectedStatus||(document.history?.length||0)!==expectedRevision||!allowed.includes(status)) throw Error('Select an allowed document status for the current review.');
      const event={...documentedCheck(status,method,findings),previousStatus:document.status,
        reviewer:actor(),reviewerId:BIMS.ui?.reviewAccountId||'',at:timestamp()};
      document.status=status;
      (document.history??=[]).push(event);
      return document;
    });
  }
  function documentedCheck(status,method,findings) {
    const note=text(findings);
    if (!reviewMethods.includes(method)||note.length<8||note.length>1000||!/[\p{L}\p{N}]{2,}/u.test(note)) {
      throw Error('Select a verification method and record meaningful findings (8 to 1,000 characters).');
    }
    return {status,method,findings:note};
  }
  function normalizedChecks(input) {
    if (!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(key=>!Object.hasOwn(verificationSections,key))) {
      throw Error('Select valid verification sections.');
    }
    return Object.fromEntries(Object.entries(verificationSections).map(([key,label])=>{
      const {status='Pending',method,findings}=input[key]||{};
      if (!verificationStatuses.includes(status)||status==='N/A'&&['identity','residency'].includes(key)) {
        throw Error(label+' cannot use that verification status.');
      }
      return [key,['Verified','Discrepancy'].includes(status) ? documentedCheck(status,method,findings) : {status}];
    }));
  }
  function recordChecks(item,checks) {
    if (JSON.stringify(item.reviewChecks)===JSON.stringify(checks)) return;
    item.reviewChecks=checks;
    item.verificationHistory=[...(item.verificationHistory||[]),{checks,reviewer:actor(),
      reviewerId:BIMS.ui?.reviewAccountId||'',at:timestamp()}];
  }
  function requiredApprovalChecks(item,duplicates) {
    return ['identity','residency',...(duplicates?['duplicates']:[]),
      ...(['Household registration','Census record'].includes(item.type)?['household']:[]),
      ...(memberEvidence(item).some(hasEvidenceFile)?['evidence']:[])];
  }
  function verificationProgress(item,checks,{duplicates=false,duplicatesResolved=true}={}) {
    return requiredApprovalChecks(item,duplicates).map(key=>{
      const check=checks?.[key];
      if(check?.status!=='Verified')return {key,complete:false};
      try{documentedCheck(check.status,check.method,check.findings);}catch{return {key,complete:false};}
      const basis=check.method!=='Supporting document'||memberEvidence(item).some(document=>hasEvidenceFile(document)&&document.status==='Verified');
      return {key,complete:basis&&(key!=='duplicates'||duplicatesResolved)};
    });
  }
  function requireApprovalChecks(item,checks,{duplicates=false}={}) {
    for (const key of requiredApprovalChecks(item,duplicates)) {
      if (checks?.[key]?.status!=='Verified') throw Error(verificationSections[key]+' must be verified before approval.');
    }
    requireDocumentBasis(item,checks);
  }
  function requireDocumentBasis(item,checks) {
    if (Object.values(checks).some(check=>check.status==='Verified'&&check.method==='Supporting document')&&
        !memberEvidence(item).some(document=>hasEvidenceFile(document)&&document.status==='Verified')) {
      throw Error('Verify the supporting document first or record an alternative verification method.');
    }
  }
  function confirmDecision(options) {
    checkIssues(options,current=>current.confirmed===true?[]:[{field:'confirmed',message:'Confirm this review decision before saving.'}]);
  }
  const reviewVerificationComparison=item=>JSON.stringify([
    item.status,item.history?.length||0,item.revisions?.length||0,item.verificationHistory?.length||0,item.verificationTargetId
  ]);
  function assertCurrentVerification(item,expectedVerification) {
    if(expectedVerification!==undefined&&reviewVerificationComparison(item)!==expectedVerification){
      throw Error('The submission verification changed. Reopen the review before saving.');
    }
  }
  function saveReviewChecks(requestId,checks,target='',expectedVerification) {
    if (!BIMS.ui?.can('review-resident')) throw Error('Review permission required.');
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if (!item||!decisionQueue(item)) throw Error('Select an active submission for verification.');
      const effective=reviewItem(item);
      approvalAccess(state,effective);
      checkCensusSourceReview(state,item);
      assertCurrentVerification(item,expectedVerification);
      const selected=normalizedChecks(checks);
      requireDocumentBasis(item,selected);
      if (target) {
        const resident=currentRecords(state).find(row=>row.id===target);
        if (!['Update request','Legacy record'].includes(item.type)||selected.identity.status!=='Verified'||!hasVerifiedIdentity(resident)||
            !identifiableAgeAllowed(age(resident.dob),BIMS.ui.can)||
            !verifiedIdentityMatch(item.linkedIdentity||effective.values,resident)) throw Error('Verify the applicant against the matching official identity.');
        item.verificationTargetId=resident.id;
      } else if (item.verificationTargetId&&selected.identity.status!=='Verified') {
        delete item.verificationTargetId;
      }
      recordChecks(item,selected);
      return item;
    });
  }

  const publicCopyFields = {
    address: new Set('purok householdNumberStatus house streetStatus street landmarkStatus addressNote residencyType since'.split(' ')),
    member: new Set(('first middle last suffix dob pob sex civil citizenship relation hhRole earlyEducation education employment occupation additionalOccupations '+
      'farmingTypes cropProducts livestockProducts poultryProducts aquacultureProducts farmingRole fishingType businessOwner declaredBusinessType '+
      'declaredBusinessPurok seniorAgeStatus seniorRegistration soloStatus nationalIdAvailability identityMethod').split(' ')),
    housing: new Set('construction constructionOther condition tenure tenureOther landlordStatus garbage toilet water drainage'.split(' '))
  };
  const publicCopyAllows = (group,key)=>publicCopyFields[group].has(key);
  function submittedRegistrationCopy(visit,type,rows) {
    // The immediate receipt carries approved display values and evidence flags only.
    const project=(values,group)=>Object.fromEntries([...publicCopyFields[group]]
      .filter(key=>Object.hasOwn(values,key)).map(key=>[key,values[key]]));
    return {
      reference:visit.id,date:visit.date,type,
      address:project(visit.address,'address'),housingMode:visit.housingMode,
      housing:project(visit.housing,'housing'),housePhotoProvided:Boolean(visit.housePhoto),
      householdEvidenceProvided:householdEvidence(visit).some(hasEvidenceFile),
      members:visit.members.map(member=>project(member,'member')),
      evidence:rows.map(row=>({provided:memberEvidence(row).some(hasEvidenceFile),
        identity:memberEvidence(row).some(document=>hasEvidenceFile(document)&&evidencePurpose(document.type)==='Identity')})),
      restrictedDetailsExcluded:true
    };
  }
  function registrationResult(visit,rows,state) {
    return {...credentialReceipt(state,visit.id),count:rows.length,copy:submittedRegistrationCopy(visit,rows[0].type,rows)};
  }
  function legacyRegistrationResult(_visit,[row]) {
    const {id,type,values,requestedChange,source,group,submitted}=row;
    return {id,type,values,requestedChange,source,group,submitted,status:'Pending Review'};
  }
  const validRegistrationIntent=value=>typeof value==='string'&&/^INT-[A-F0-9]{20}$/.test(value);
  const registrationByIntent=(state,intentId)=>state.visits.find(visit=>visit.collection==='Public registration'&&visit.intentId===intentId);
  function registrationRows(state,visit) {
    const byId=new Map(state.requests.map(row=>[row.id,row]));
    const rows=visit.memberIds.map(id=>byId.get(id));
    if(!rows.length||rows.some(row=>!row||row.group!==visit.id))throw Error('Could not recover this registration in this browser tab.');
    return rows;
  }
  function registrationReceipt(intentId) {
    if(!validRegistrationIntent(intentId))return null;
    const state=read();
    const visit=registrationByIntent(state,intentId);
    return visit?registrationResult(visit,registrationRows(state,visit),state):null;
  }
  function residentPublicRequest(state,visit,byId=new Map(state.requests.map(row=>[row.id,row]))) {
    const rows=(visit.memberIds||[]).map(id=>byId.get(id));
    return {reference:visit.id,visit,rows,type:rows[0]?.type,date:visit.date,
      available:Boolean(rows.length&&rows.every(row=>row?.group===visit.id))};
  }
  const publicDocument=doc=>({reference:doc.publicReference||doc.id,type:'Document request',date:doc.date,doc,available:true});
  function documentCalendarDate(value) {
    const day=text(value);
    return /(?:Z|[+-]\d{2}:\d{2})$/.test(day)&&Number.isFinite(Date.parse(day))?
      philippineToday(new Date(day)):day.slice(0,10);
  }
  function findPublicRequest(state,reference) {
    const visit=state.visits.find(visit=>visit.collection==='Public registration'&&
      [visit.id,visit.sourceReference].some(value=>normalizeReference(value)===reference));
    if(visit)return residentPublicRequest(state,visit);
    const doc=Object.values(state.documents).find(doc=>normalizeReference(doc.publicReference||doc.id)===reference);
    return doc?publicDocument(doc):null;
  }
  const documentPublicStatus=status=>({'Preparing Document':'Preparing','Ready for Pickup':'Ready for Release'})[status]||status;
  function publicStatus(request) {
    if(!request.available)return 'Unavailable';
    if(request.doc){
      const status=request.doc.status;
      if(request.doc.invalidation&&status!=='Released')return 'Unavailable';
      return [...D.DOC_STATUSES,'Awaiting Requirements','Resubmitted'].includes(status)?documentPublicStatus(status):'Unavailable';
    }
    const statuses=request.rows.map(publicMemberStatus);
    if(statuses.every(status=>status==='Approved'))return 'Approved';
    if(statuses.every(status=>status==='Rejected'))return 'Rejected';
    if(statuses.every(status=>status==='Cancelled'))return 'Cancelled';
    if(statuses.some(status=>['Approved','Partially Approved','Resolved with partial approval'].includes(status)))return 'Partially Approved';
    return ['Needs Correction','Awaiting Secretary Approval','Resubmitted','Under Review','Pending Review']
      .find(status=>statuses.includes(status))||
      (statuses.some(status=>['On Hold','Held or referred'].includes(status))?'Under Review':'Unavailable');
  }
  function publicMemberStatus(row) {
    if(row.resubmittedAs)return 'Resubmitted';
    const progress=reviewProgress(row);
    return pendingCorrection(row)&&progress==='Pending Review'?'Needs Correction':progress;
  }
  function publicSummary(request,state) {
    const {reference,type,date,doc,rows}=request;
    const reviewed=doc?doc.history?.at(-1)?.at:rows.map(row=>row?.reviewedAt).filter(Boolean).sort().at(-1);
    let status=publicStatus(request);
    if(status==='Ready for Release'&&doc.typeId){
      const configuration=BIMS.docFlow.requestConfiguration(state,doc);
      if(!doc.issuance||!doc.pickup||!configuration||documentPendingRequirements(doc,configuration,'Issuance').length)
        status='Awaiting Requirements';
    }
    const ready=status==='Ready for Release'&&doc?.pickup;
    return {reference,type:type||'Resident request',date,status,
      statusDate:doc?documentCalendarDate(reviewed):reviewed?.slice(0,10),hasPin:Boolean(state.requestAccess[reference]),
      ...(ready?{pickupDate:doc.pickup?.date,pickupGuidance:'Bring your request reference to the barangay hall. Staff will check any remaining requirements before release.'}:{})};
  }
  const validTrackingReference=reference=>/^[A-Z0-9][A-Z0-9-]{0,79}$/.test(reference);
  function trackPublicRequest(input) {
    const reference=normalizeReference(input);
    if(!validTrackingReference(reference))return {result:'invalid'};
    if(/^[0-9A-F]{24}$/.test(reference)&&BIMS.api?.getPublicDocumentStatus){
      try{
        const row=BIMS.api.getPublicDocumentStatus(reference);
        const statuses={pending:'Submitted',requirements_missing:'Needs Correction',in_review:'Under Review',
          approved:'Approved',ready_for_pickup:'Ready for Pickup',released:'Released',rejected:'Rejected',cancelled:'Cancelled'};
        return {result:'found',summary:{reference,type:row.type||'Document request',
          date:(row.updated_at||'').slice(0,10),status:statuses[row.status]||row.status||'Unavailable',
          statusDate:(row.updated_at||'').slice(0,10),hasPin:true}};
      }catch(error){
        if(String(error.message||'').toLowerCase().includes('not found'))return {result:'unavailable'};
      }
    }
    const state=read();
    const request=findPublicRequest(state,reference);
    if(!request||request.doc&&!state.requestAccess[request.reference])return {result:'unavailable'};
    return {result:'found',summary:publicSummary(request,state)};
  }
  const privateSessionKey=key+':private-request';
  const privateAttemptsKey=key+':private-request-attempts';
  const sessionValue=name=>JSON.parse(sessionStorage.getItem(name)||'null');
  const leavePrivateRequest=()=>sessionStorage.removeItem(privateSessionKey);
  const hasPrivateRequestSession=input=>sessionValue(privateSessionKey)?.reference===normalizeReference(input);
  function activePrivateRequest(state,input) {
    const session=sessionValue(privateSessionKey);
    if(!session||session.reference!==normalizeReference(input)||session.until<=Date.now())return null;
    const request=findPublicRequest(state,session.reference);
    const access=state.requestAccess[session.reference];
    return request?.available&&access?.version===session.version?request:null;
  }
  function documentTrackingDetails(doc,ready) {
    return {documentType:doc.type,released:doc.released||'',
      timeline:(doc.history||[]).map(({status,at})=>({status:documentPublicStatus(status),date:documentCalendarDate(at)})),
      ...(ready?{
        pickup:{date:doc.pickup?.date,location:doc.pickup?.location||D.PICKUP.location,hours:doc.pickup?.hours||D.PICKUP.hours,
          ...(doc.pickup?.note?{notice:doc.pickup.note}:{}),
          fee:doc.payment?.status==='Paid'?'Paid':doc.payment?.status==='Exempt'?'Exempt':doc.fee?'PHP '+doc.fee+' (sample amount due)':'No fee'}
      }:{})};
  }
  function openPrivateRequest(input,credential) {
    const reference=normalizeReference(input),candidate=text(credential);
    const now=Date.now();
    const attempts=sessionValue(privateAttemptsKey);
    if(attempts?.until>now)return {result:'limited'};
    leavePrivateRequest();
    if(/^[0-9A-F]{24}$/.test(reference)&&BIMS.api?.verifyPublicDocumentPin){
      try{
        BIMS.api.verifyPublicDocumentPin(reference,candidate);
        sessionStorage.removeItem(privateAttemptsKey);
        sessionStorage.setItem(privateSessionKey,JSON.stringify({reference,version:1,until:now+15*60*1000}));
        return {result:'private',reference};
      }catch(error){
        if(String(error.message||'').toLowerCase().includes('denied')){}
        else throw error;
      }
    }
    const state=read();
    const request=validTrackingReference(reference)?findPublicRequest(state,reference):null;
    const access=request&&state.requestAccess[request.reference];
    if(request?.available&&access&&/^\d{6}$/.test(candidate)&&access.pin===candidate){
      sessionStorage.removeItem(privateAttemptsKey);
      sessionStorage.setItem(privateSessionKey,JSON.stringify({reference:request.reference,version:access.version,until:now+15*60*1000}));
      return {result:'private',reference:request.reference};
    }
    if(request?.doc&&!access&&/^[A-Z2-9]{6}$/i.test(candidate)&&normalizeReference(request.doc.code)===candidate.toUpperCase()){
      sessionStorage.removeItem(privateAttemptsKey);
      const summary=publicSummary(request,state);
      return {result:'legacy',summary,document:documentTrackingDetails(request.doc,summary.status==='Ready for Release')};
    }
    const count=attempts?.until?1:(attempts?.count||0)+1;
    sessionStorage.setItem(privateAttemptsKey,JSON.stringify({count,until:count>=5?now+60000:0}));
    return {result:count>=5?'limited':'denied'};
  }
  function privateRequestDetails(reference) {
    if(/^[0-9A-F]{24}$/.test(reference)&&BIMS.api?.getPublicDocumentStatus){
      try{
        const row=BIMS.api.getPublicDocumentStatus(reference);
        const statuses={pending:'Submitted',requirements_missing:'Needs Correction',in_review:'Under Review',
          approved:'Approved',ready_for_pickup:'Ready for Pickup',released:'Released',rejected:'Rejected',cancelled:'Cancelled'};
        const session=sessionValue(privateSessionKey);
        return {summary:{reference,type:row.type||'Document request',date:(row.updated_at||'').slice(0,10),
          status:statuses[row.status]||row.status||'Unavailable',statusDate:(row.updated_at||'').slice(0,10),hasPin:true},
          expiresAt:session?.until||Date.now()+15*60*1000,document:null,corrections:[]};
      }catch(error){
        if(String(error.message||'').toLowerCase().includes('not found'))return null;
        throw error;
      }
    }
    const state=read(),request=activePrivateRequest(state,reference);
    if(!request)return null;
    const summary=publicSummary(request,state);
    const expiresAt=sessionValue(privateSessionKey).until;
    if(request.doc){
      const doc=request.doc,F=BIMS.docFlow,type=F.requestConfiguration(state,doc);
      const correction=doc.status==='Needs Correction'?doc.correction:null;
      const instructions=['Needs Correction','Awaiting Requirements','Rejected','Cancelled'].includes(doc.status)?doc.applicantInstructions:undefined;
      const ready=summary.status==='Ready for Release';
      const requirements=type&&['Submitted','Under Review','Needs Correction','Awaiting Requirements','Approved','Preparing Document','Ready for Pickup'].includes(doc.status)?
        documentRequirementRows(doc,type).filter(({rule})=>rule.mandatory):[];
      const satisfied=requirements.filter(({rule,check})=>check?.status==='Verified'&&(!rule.originalStage||check.originalVerified)).map(({rule})=>rule.label);
      const outstanding=requirements.filter(({rule,check})=>check?.status!=='Verified'||rule.originalStage&&!check.originalVerified)
        .map(({rule,evidence,check})=>({label:rule.label,status:F.evidenceStatus(check||evidence),
          ...(rule.originalStage&&!check?.originalVerified?{original:F.originalNotice(rule)}:{})}));
      return {summary,expiresAt,document:{...documentTrackingDetails(doc,ready),instructions,satisfied,outstanding,
        ...(correction&&type?{correction:{revision:doc.revision,officeAssisted:correction.officeAssisted,
          fields:documentFieldsFor(type).filter(field=>correction.scope.includes(field.n)&&F.correctionFields.includes(field.n))}}:{})},
        corrections:[]};
    }
    const corrections=request.rows.flatMap(row=>{
      const correction=pendingCorrection(row);
      if(!correction?.applicantInstructions)return [];
      return [{id:row.id,name:U.fullName(row.values),instructions:correction.applicantInstructions,
        fields:publicCorrectionFields(row,correction),...(correction.officeAssisted?{officeAssisted:true}:{})}];
    });
    const members=request.rows.map(row=>{
      const actor=row.source.submitter;
      const permitted=actor?.role==='self'&&row.type!=='Household registration'||
        row.authorityVerification?.privateResidentIdDisclosure===true;
      const residentId=row.residentId&&canonicalResident(row.residentId,state.aliases);
      const record=residentId&&(state.records[residentId]||U.byId[residentId]);
      return {name:U.fullName(row.values),dob:row.values.dob,status:publicMemberStatus(row),
        ...(row.status==='Approved'&&permitted&&hasVerifiedIdentity(record)?{residentId}: {})};
    });
    const officeCorrection=request.rows.some(row=>pendingCorrection(row)&&!corrections.some(entry=>entry.id===row.id&&entry.fields.length));
    const rejections=request.rows.flatMap(row=>(row.rejections||[])
      .filter(entry=>entry.category&&entry.applicantInstructions)
      .map(entry=>({name:U.fullName(row.values),explanation:entry.applicantInstructions})));
    return {summary,expiresAt,members,corrections,officeCorrection,...(rejections.length?{rejections}:{})};
  }
  function canRecoverRequest(kind) {
    const can=BIMS.ui?.can;
    if(kind==='resident')return Boolean(can?.('review-resident')&&can('residents'));
    if(kind==='document')return Boolean(can?.('documents')&&can('edit')&&can('approve'));
    return false;
  }
  function recoverySubjects(state,kind,request) {
    const identifiable=BIMS.ui.canIdentifyResident;
    if(kind==='document'){
      const doc=request.doc;
      const linked=doc.resident&&(state.records[doc.resident]||U.byId[doc.resident]);
      const subjects=[doc.applicant,doc.subject,linked].filter(Boolean);
      if(!subjects.length||!subjects.every(person=>identifiable(person)))return [];
      return doc.typeId?[doc.applicant||linked].filter(Boolean):subjects;
    }
    if(!request.available)return [];
    const subjects=request.rows.map(row=>row.values);
    return request.rows.every(row=>[row.values,reviewItem(row).values,
      ...(row.residentId?[state.records[row.residentId]||U.byId[row.residentId]]:[])].every(person=>identifiable(person)))?subjects:[];
  }
  function recoveryMatches(state,kind,criteria) {
    if(!canRecoverRequest(kind))throw Error('Request recovery permission is required.');
    const {name,dob,reference,purok,date}=criteria||{};
    const query=norm(text(name)),ref=normalizeReference(reference);
    if(!query||!validDate(dob)||ref&&!validTrackingReference(ref)||date&&!validDate(date))return null;
    const byId=new Map(state.requests.map(row=>[row.id,row]));
    const candidates=kind==='document'?Object.values(state.documents).map(publicDocument):state.visits
      .filter(visit=>visit.collection==='Public registration').map(visit=>residentPublicRequest(state,visit,byId));
    return candidates.flatMap(request=>{
      if(ref&&normalizeReference(request.reference)!==ref||date&&request.date!==date)return [];
      const subject=recoverySubjects(state,kind,request).find(person=>norm(U.fullName(person))===query&&
        person.dob===dob&&(!purok||norm(person.purok||request.visit?.address.purok||request.doc?.purok)===norm(purok)));
      return subject?[{request,name:U.fullName(subject)}]:[];
    });
  }
  const recoverySelections=new WeakMap();
  function findRecoveryRequests(kind,criteria) {
    const state=read(),matches=recoveryMatches(state,kind,criteria);
    if(!matches)return {result:'insufficient',matches:[]};
    return {result:matches.length?'matches':'none',matches:matches.map(({request,name})=>{
      const selection={name,type:request.type,date:request.date,status:publicStatus(request)};
      recoverySelections.set(selection,{kind,criteria:{...criteria},id:request.doc?.id||request.visit.id,
        accessVersion:state.requestAccess[request.reference]?.version});
      return selection;
    })};
  }
  function recoverRequest(selection,{action,channel,identityChecked,authorityChecked}={}) {
    const {kind,criteria,id:requestId,accessVersion}=recoverySelections.get(selection)||{};
    if(!canRecoverRequest(kind))throw Error('Request recovery permission is required.');
    if(!['reference','reset'].includes(action)||!['in person','authorized representative'].includes(channel)||
      identityChecked!==true||channel==='authorized representative'&&authorityChecked!==true){
      throw Error('Verify identity and any representative authority before continuing.');
    }
    return commit(state=>{
      const matches=recoveryMatches(state,kind,criteria);
      const match=matches?.find(({request})=>(request.doc?.id||request.visit.id)===requestId);
      if(!match)throw Error('Select a current verified match.');
      const {reference}=match.request;
      const old=state.requestAccess[reference];
      if(action==='reset'&&old?.version!==accessVersion)throw Error('Private access changed. Find the request again before resetting the PIN.');
      const reason=channel==='in person'?'Requester identity verified in person':'Requester identity and representative authority verified in person';
      log(state,action==='reset'?'Private Access PIN reset':'Request reference recovered',reference,reason);
      if(kind==='resident')state.audit[0].kind='resident-review';
      if(action==='reference')return {id:reference};
      const pin=newPrivatePin(state);
      state.requestAccess[reference]={pin,version:(old?.version||1)+1};
      return {id:reference,pin};
    });
  }
  const documentRequestFields=[
    ...publicFields.filter(field=>['first','middle','last','suffix','dob','contact','purok'].includes(field.n)),
    f('type','Document type','select',D.DOC_TYPES.map(type=>type.name),{req:1}),
    f('purpose','Purpose','textarea',null,{req:1,span:'all'})
  ];
  function saveDocumentConfiguration(input,expectedVersion) {
    const X=BIMS.ui,F=BIMS.docFlow;
    if(!X?.can('documents')||!X.can('doc-configure'))throw Error('Document configuration permission is required.');
    const normalized=F.validateConfiguration(input),reason=text(input.reason);
    if(!meaningfulReason(reason)||reason.length>500)throw Error('Record a reason for changing the document policy.');
    return commit(state=>{
      const current=F.configuration(state,normalized.id);
      if((current?.version||0)!==expectedVersion)throw Error('This configuration changed. Open the current version and try again.');
      if(F.catalog(state).some(type=>type.id!==normalized.id&&
          (norm(type.name)===norm(normalized.name)||type.prefix===normalized.prefix)))throw Error('Choose a unique name and numbering prefix.');
      const next={...normalized,version:expectedVersion+1,changedAt:new Date().toISOString(),changedBy:actor(),reason};
      const versions=F.versions(state,normalized.id);
      state.documentConfigurations[normalized.id]=[...versions,next];
      log(state,'Document configuration saved',normalized.id,'Version '+next.version);
      return next;
    });
  }
  function documentReceipt(intentId) {
    if(!validRegistrationIntent(intentId))return null;
    const state=read();
    const doc=Object.values(state.documents).find(row=>row.publicReference&&row.intentId===intentId);
    if(!doc)return null;
    const {type,date,fee,publicReference}=doc;
    return {...credentialReceipt(state,publicReference),type,date,fee};
  }
  const documentIdentityNames=['first','middle','last','suffix','dob'];
  const documentSubjectFields=documentRequestFields.filter(field=>documentIdentityNames.includes(field.n));
  function documentFieldsFor(type) {
    const definitions=[...documentRequestFields,f('address','Street, sitio or house address'),f('business','Business name'),
      f('businessNature','Nature of business'),f('businessLocation','Business location')];
    return definitions.filter(field=>type.allowedFields.includes(field.n)).map(field=>({
      ...field,req:type.requiredFields.includes(field.n),when:undefined,requiredWhen:undefined
    }));
  }
  const maximumDocumentEvidenceBytes=512*1024;
  function documentAttachment(value) {
    const mime=value?.mime,name=text(value?.name),encoded=value?.content;
    const types={'image/jpeg':/\.jpe?g$/i,'image/png':/\.png$/i,'application/pdf':/\.pdf$/i};
    if(!Object.hasOwn(types,mime)||!types[mime].test(name)||name.length>120||/[\\/\u0000-\u001f]/.test(name)||
      typeof encoded!=='string'||encoded.length>Math.ceil(maximumDocumentEvidenceBytes/3)*4||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error('Select a fictional JPG, PNG or PDF up to 512 KB.');
    let data;
    try { data=atob(encoded); } catch { throw Error('The selected file is unreadable.'); }
    const matches=mime==='image/jpeg'?data.startsWith('\xff\xd8\xff')&&data.endsWith('\xff\xd9'):
      mime==='image/png'?data.startsWith('\x89PNG\r\n\x1a\n')&&data.slice(-12).includes('IEND'):
      data.startsWith('%PDF-')&&/%%EOF\s*$/.test(data);
    if(!matches||data.length>maximumDocumentEvidenceBytes)throw Error('The selected file does not match its declared type or size.');
    return {name,mime,bytes:data.length,content:encoded};
  }
  function documentEvidence(input,rules) {
    const selections=input??[];
    if(!Array.isArray(selections)||selections.length>rules.length)throw Error('Check the selected supporting requirements.');
    const evidenceRules=new Map(rules.filter(rule=>rule.kind==='Evidence').map(rule=>[rule.id,rule]));
    const seen=new Set();
    const evidence=selections.map(selection=>{
      const rule=evidenceRules.get(selection?.requirement);
      if(!rule||seen.has(rule.id)||!rule.methods.includes(selection.method))throw Error('Select an allowed method for each applicable requirement.');
      seen.add(rule.id);
      const attached=['Upload','Camera'].includes(selection.method);
      if(attached!==Boolean(selection.file))throw Error('Save the selected file or choose a method without an attachment.');
      if(selection.method==='Camera'&&!['image/jpeg','image/png'].includes(selection.file.mime))
        throw Error('Camera selection requires a fictional JPG or PNG image.');
      const evidenceKind=text(selection.evidenceKind);
      if(evidenceKind&&!rule.acceptedEvidence?.includes(evidenceKind)||attached&&rule.acceptedEvidence?.length&&!evidenceKind)
        throw Error('Choose an accepted evidence type for '+rule.label+'.');
      return {requirement:rule.id,owner:rule.id==='authority'?'Representative':'Document subject',
        type:rule.label,method:selection.method,status:selection.method==='Present Later'?'Awaiting Physical Presentation':'Pending Verification',
        ...(evidenceKind?{evidenceKind}:{}),
        ...(attached?{file:documentAttachment(selection.file)}:{})};
    });
    if(evidence.reduce((bytes,row)=>bytes+(row.file?.bytes||0),0)>maximumDocumentEvidenceBytes)
      throw Error('Keep the combined fictional evidence at or below 512 KB.');
    return evidence;
  }
  function documentPerson(input,fields,date) {
    check(input,fields,{asOf:date,today:date,allowLegacy:false});
    const person=clean(input,fields);
    if(Object.values(person).some(value=>typeof value==='string'&&value.length>500))throw Error('Keep each request answer under 500 characters.');
    return person;
  }
  function documentIntakeValues(input,type,date) {
    const F=BIMS.docFlow;
    const modern=input.requestFor!==undefined||input.registrationStatus!==undefined||input.purposeCategory!==undefined;
    const representative=input.requestFor===undefined?input.representative===true:input.requestFor==='Another person';
    const registrationStatus=text(input.registrationStatus)||'Not sure',purposeCategory=text(input.purposeCategory)||'Other';
    const premises=text(input.premises);
    if(input.requestFor!==undefined&&!['Myself','Another person'].includes(input.requestFor)||
        !F.registrationOptions.includes(registrationStatus)||!F.purposeOptions.includes(purposeCategory)||
        premises&&!['Owned','Rented','Other or not sure'].includes(premises))throw Error('Choose valid request and registration options.');
    const flags={representative,newResident:input.registrationStatus===undefined?input.newResident===true:
      ['Registration pending','Not yet registered'].includes(registrationStatus),
      rentedBusiness:premises?premises==='Rented':input.rentedBusiness===true};
    if(modern){
      flags.registrationStatus=registrationStatus;
      flags.purposeCategory=purposeCategory;
      if(premises)flags.premises=premises;
    }
    if(representative&&(modern||input.relationship!==undefined)){
      const relationship=text(input.relationship),other=text(input.relationshipOther);
      if(!F.relationships.includes(relationship)||relationship==='Other'&&(!other||other.length>120))
        throw Error('Choose your relationship to the person named on the document.');
      flags.relationship=relationship;
      if(relationship==='Other')flags.relationshipOther=other;
    }
    const applicant=documentPerson(input,documentFieldsFor(type),date);
    const subject=representative?documentPerson(input.subject||{},documentSubjectFields,date):applicant;
    const evidence=documentEvidence(input.evidence,F.requirementsFor(type,flags));
    return {flags,applicant,subject,evidence};
  }
  function availableDocumentType(state,value,date) {
    return BIMS.docFlow.catalog(state,date).find(row=>row.id===value||row.name===value);
  }
  function validateDocumentDraft(input) {
    const today=philippineToday(),type=availableDocumentType(read(),input.type,today);
    if(!type?.active||!type.channels.includes('Online')||input.configurationVersion!==type.version)
      throw Error('The requirements changed. Return to document selection and review the current requirements.');
    documentIntakeValues(input,type,today);
  }
  function projectOrdinaryDocumentReceipt(doc,state) {
    const F=BIMS.docFlow,type=F.requestConfiguration(state,doc);
    const applicant=doc.intake?.applicant||doc.applicant||{},subject=doc.intake?.subject||doc.subject;
    const flags=doc.intake?.flags||doc.flags||{},evidence=doc.intake?.evidence||doc.evidence||[];
    const relationship=flags.relationship==='Other'?flags.relationshipOther:flags.relationship;
    const requirements=type?F.requirementsFor(type,flags).map(rule=>{
      const entry=evidence.find(item=>item.requirement===rule.id);
      const status=rule.kind==='Information'?(applicant[rule.field]?'Information declared. Awaiting verification.':'Not provided'):
        F.evidenceStatus(entry?{method:entry.method,file:entry.file}:null);
      return [rule.label,status];
    }):[];
    const reference=doc.publicReference||doc.id;
    return {title:'Document Request Receipt',filename:reference+'-receipt',
      metadata:[['Request reference',reference],['Submission date',doc.date],['Requested document',doc.type],['Status at submission','Submitted']],
      sections:[{title:'Declared information',fields:[['Applicant',U.fullName(applicant)||undefined],
        ...(applicant.address?[['Declared address',applicant.address]]:[]),...(applicant.purok?[['Declared Purok',applicant.purok]]:[]),
        ...(flags.representative&&subject?[['Document subject',U.fullName(subject)]]:[]),
        ...(flags.representative&&relationship?[['Declared representative relationship',relationship]]:[]),
        ...(flags.purposeCategory?[['Purpose category',flags.purposeCategory]]:[])]},
        ...(requirements.length?[{title:'Supporting requirements at submission',fields:requirements}]:[]),
        {title:'Fees and pickup information',fields:[['Provisional fee',F.feeLabel(doc.fee)],
          ...(type?.exemptions?.length?[['Exemption guidance','Ask staff to verify whether an exemption applies.']]:[]),
          ['Pickup',type?.pickup||'Contact the barangay hall for pickup instructions.'],
          ['Verification','Staff must verify identity, authority, eligibility and applicable requirements before release.']]}],
      note:'This receipt acknowledges a request for review. It does not serve as an issued certificate or as proof of identity, residence or payment.'};
  }
  function ordinaryDocumentReceipt({intentId,reference,operation='view'}={}) {
    const state=read();
    let doc;
    if(intentId&&validRegistrationIntent(intentId)){
      const route=location.pathname?.split('/').at(-1);
      const immediate=route==='request-document.html'&&window.history?.state?.documentIntentId===intentId;
      const permission={view:'doc-view',print:'doc-print',pdf:'doc-pdf'}[operation];
      const walkIn=route==='documents.html'&&permission&&BIMS.ui?.can('doc-receive')&&BIMS.ui.can('doc-view')&&BIMS.ui.can(permission);
      if(!immediate&&!walkIn)return null;
      doc=Object.values(state.documents).find(row=>row.intentId===intentId&&
        (immediate&&row.channel==='Online'||walkIn&&row.channel==='Walk-in'&&documentPartiesAllowed(row,state,operation!=='view')));
    }else if(reference&&location.pathname?.endsWith('/track-request.html')){
      doc=activePrivateRequest(state,reference)?.doc;
    }
    return doc?projectOrdinaryDocumentReceipt(doc,state):null;
  }
  function documentPartiesAllowed(doc,state,output=false) {
    const X=BIMS.ui;
    const current=doc.resident&&canonicalResident(doc.resident,state.aliases);
    const linked=current&&(state.records[current]||U.byId[current]);
    if(!X?.can('documents')||doc.resident&&!linked)return false;
    const parties=[doc.applicant,doc.subject,linked].filter(Boolean);
    return parties.length>0&&parties.every(person=>X.canIdentifyResident(person,output))&&
      (!doc.issuance?.person||X.canIdentifyResident(doc.issuance.person,output,doc.issued));
  }
  function intakeDocumentRequest(input,intentId,channel) {
    if(input?.declared!==true||!validRegistrationIntent(intentId))throw Error('Confirm the declaration before submitting.');
    const F=BIMS.docFlow,X=BIMS.ui;
    if(channel==='Walk-in'&&(!X?.can('documents')||!X.can('doc-receive')))throw Error('Walk-in intake permission is required.');
    return commit(state=>{
      const prior=Object.values(state.documents).find(row=>row.publicReference&&row.intentId===intentId);
      if(prior&&prior.channel!==channel)throw Error('Use the original intake channel for this request.');
      const date=prior?.date||philippineToday();
      const type=prior?F.requestConfiguration(state,prior):availableDocumentType(state,input.type,date);
      if(!type||!prior&&(!type.active||!type.channels.includes(channel)))throw Error('Choose an available document type.');
      if(!prior&&input.configurationVersion!==undefined&&input.configurationVersion!==type.version)
        throw Error('The requirements changed. Review the current document configuration.');
      if(![type.id,type.name].includes(input.type))throw Error('This attempt was already submitted for a different document.');
      const {flags,applicant,subject,evidence}=documentIntakeValues(input,type,date);
      const resident=channel==='Walk-in'?text(input.resident):'';
      const current=resident&&canonicalResident(resident,state.aliases);
      const linked=current&&(state.records[current]||U.byId[current]);
      if(resident&&(!hasVerifiedIdentity(linked)||linked.status!=='Verified'||!exact(subject,linked)||
          !X.canIdentifyResident(linked)||!X.canIdentifyResident(applicant)||!X.canIdentifyResident(subject)))
        throw Error('Choose an authorized verified resident whose identity matches the document subject.');
      if(channel==='Walk-in'&&![applicant,subject].every(person=>X.canIdentifyResident(person)))
        throw Error('Applicant and subject viewing permission is required.');
      const envelope={typeId:type.id,applicant,subject,flags,resident:current||'',evidence:evidence.map(({file,...entry})=>({
        ...entry,...(file?{file:{name:file.name,mime:file.mime,bytes:file.bytes}}:{})
      }))};
      const {name:typeName,fee}=type;
      if(prior){
        if(prior.intake&&JSON.stringify(envelope)!==JSON.stringify(prior.intake)||
          !prior.intake&&Object.keys(applicant).some(key=>applicant[key]!==prior.applicant?.[key]))
          throw Error('This attempt was already submitted with different answers.');
        return {...credentialReceipt(state,prior.publicReference),type:prior.type,date,fee:prior.fee};
      }
      const reference=allocateRequestReference(state,'Document request');
      let databaseRequest=null;
      if(BIMS.api?.createDocumentRequest){
        databaseRequest=BIMS.api.createDocumentRequest(
          typeName,
          U.fullName(subject),
          applicant.contact||applicant.email||'',
          applicant.purpose||'',
          1,
          channel==='Walk-in',
          linked?.backendId||null
        );
        if(databaseRequest?.request_ref){
          for(const entry of evidence){
            if(entry.file?.content){
              BIMS.api.uploadEvidence(databaseRequest.request_ref,{
                requirement:entry.requirement,
                file:entry.file,
              });
            }
          }
        }
      }
      const persistentReference=databaseRequest?.request_ref||reference;
      const staff=channel==='Walk-in'?actor():'',who=staff||'Requester (online form)';
      const doc=F.withHistory({id:id('REQ'),publicReference:persistentReference,intentId,barangay:D.BARANGAY.name,
        name:U.fullName(subject),applicant,subject,flags,purok:linked?.purok||applicant.purok, type:typeName,typeId:type.id,
        configurationVersion:type.version,purpose:applicant.purpose,fee,channel,date,status:'Submitted',
        resident:current||'',staff,intake:envelope,evidence,review:{checks:{}},events:[],revision:1,
        ref:'',issued:'',history:[],payment:fee?{status:'Unpaid',amount:fee}:{status:'Not required'}},'Submitted',who);
      doc.history[0].at=new Date().toISOString();
      if(!state.documentConfigurations[type.id]?.some(version=>version.version===type.version))
        state.documentConfigurations[type.id]=F.versions(state,type.id);
      state.documents[doc.id]=doc;
      state.requestAccess[persistentReference]={pin:databaseRequest?.private_pin||newPrivatePin(state),version:1};
      if(staff)log(state,'Document request received',doc.id,'Walk-in request',doc.resident);
      return {...credentialReceipt(state,persistentReference),type:typeName,date,fee};
    });
  }
  const submitDocumentRequest=(input,intentId)=>intakeDocumentRequest(input,intentId,'Online');
  const submitWalkInDocumentRequest=(input,intentId)=>intakeDocumentRequest(input,intentId,'Walk-in');
  const documentCheckStatuses=['Pending Verification','Verified','Needs Correction','Awaiting Physical Presentation','Not Accepted','Not Applicable'];
  const documentDecisions={
    start:['doc-review','Submitted','Under Review'],resume:['doc-review','Awaiting Requirements','Under Review'],
    approve:['doc-approve','Under Review','Approved'],correction:['doc-review','Under Review','Needs Correction'],
    hold:['doc-review','Under Review','Awaiting Requirements'],reject:['doc-approve','Under Review','Rejected'],
    prepare:['doc-prepare','Approved','Preparing Document'],ready:['doc-prepare','Preparing Document','Ready for Pickup'],
    release:['doc-release','Ready for Pickup','Released']
  };
  const documentActionPermissions={'save-review':'doc-review',verify:'doc-verify','save-draft':'doc-prepare',
    pay:'doc-pay',exempt:'doc-exempt',issue:'doc-issue',claim:'doc-claim',reprint:'doc-reprint',
    void:'doc-invalidate',revoke:'doc-invalidate',cancel:'doc-approve','office-correction':'doc-verify'};
  const documentOpen=(doc)=>['Under Review','Awaiting Requirements','Preparing Document','Ready for Pickup'].includes(doc.status);
  function documentRecord(state,requestId) {
    return state.documents[requestId]||D.documents.find(row=>row.id===requestId);
  }
  function documentResident(state,residentId) {
    const resident=residentId&&canonicalResident(residentId,state.aliases);
    return resident&&(state.records[resident]||U.byId[resident]);
  }
  const mayDecideDocument=(type,X=BIMS.ui)=>X.can('approve')&&type?.approval&&
    (type.approval!=='Secretary approval'||X.role==='secretary');
  const isBusinessClearance=doc=>doc.typeId==='business-clearance'||doc.type==='Barangay Business Clearance';
  function documentActions(doc,type=BIMS.docFlow.requestConfiguration(read(),doc)) {
    const X=BIMS.ui;
    if(!X?.can('documents'))return [];
    const actions=Object.entries(documentDecisions).filter(([,rule])=>X.can(rule[0])&&doc.status===rule[1]).map(([action])=>action);
    const canAct=(action,allowed)=>{if(allowed&&X.can(documentActionPermissions[action]))actions.push(action);};
    const validity=BIMS.docFlow.validity(doc,philippineToday());
    if(doc.invalidation)return [];
    canAct('save-review', ['Under Review','Awaiting Requirements'].includes(doc.status));
    canAct('office-correction',doc.status==='Needs Correction'&&Boolean(doc.correction?.officeAssisted));
    canAct('verify',documentOpen(doc));
    const preparing=doc.status==='Preparing Document'&&!doc.issued;
    canAct('save-draft',preparing&&(!isBusinessClearance(doc)||X.can('businesses')));
    canAct('issue',preparing&&(doc.typeId!=='business-clearance'||X.can('businesses')));
    canAct('pay', ['Approved','Preparing Document','Ready for Pickup'].includes(doc.status)&&doc.fee>0);
    canAct('exempt', ['Approved','Preparing Document','Ready for Pickup'].includes(doc.status)&&doc.fee>0);
    canAct('claim',doc.status==='Ready for Pickup');
    canAct('reprint',Boolean(doc.issuance)&&validity!=='Expired');
    canAct('void',Boolean(doc.issued)&&doc.status!=='Released');
    canAct('revoke',Boolean(doc.issued));
    canAct('cancel',['Submitted','Under Review','Needs Correction','Awaiting Requirements','Approved','Preparing Document','Ready for Pickup'].includes(doc.status)&&!doc.issued);
    return mayDecideDocument(type,X)?actions:actions.filter(action=>!['approve','reject','cancel'].includes(action));
  }
  function documentRequirementRows(doc,type) {
    return BIMS.docFlow.requirementsFor(type,doc.flags||{}).map(rule=>({
      rule,evidence:doc.evidence?.find(row=>row.requirement===rule.id),check:doc.review?.checks?.[rule.id]
    }));
  }
  function documentPendingRequirements(doc,type,stage) {
    const stages=BIMS.docFlow.requirementStages;
    const due=stages.slice(0,stages.indexOf(stage)+1);
    return documentRequirementRows(doc,type).flatMap(({rule,check})=>{
      if(!rule.mandatory)return [];
      if(rule.originalStage&&due.includes(rule.originalStage)&&!check?.originalVerified)return [rule.label+' (original)'];
      return due.includes(rule.stage)&&check?.status!=='Verified'?[rule.label]:[];
    });
  }
  function checkDocumentApproval(doc,type,state) {
    const resident=documentResident(state,doc.resident);
    const identity=doc.review?.identity;
    if(!identity||!doc.review?.duplicates||!doc.review?.eligibility)
      throw Error('Verify identity, duplicate review and eligibility before approval.');
    if(doc.flags?.representative&&!doc.review.authority)throw Error('Verify representative authority before approval.');
    if(doc.resident){
      if(!hasVerifiedIdentity(resident)||resident.status!=='Verified'||
        !exact(doc.subject||doc.applicant||resident,resident))throw Error('Link the verified document subject before approval.');
    } else if(type.eligibility!=='Verified resident or approved nonresident'||!doc.review.nonresident)
      throw Error('A verified resident link or the configured nonresident decision is required.');
    if(doc.review.pendingRegistration&&!doc.resident&&!doc.review.nonresident)
      throw Error('The linked registration must be verified first.');
    const values=doc.applicant||doc;
    if(type.requiredFields.some(field=>!text(values[field])&&!(resident&&text(resident[field]))))
      throw Error('Complete the mandatory applicant and request information.');
    const pending=documentPendingRequirements(doc,type,'Approval');
    if(pending.length)throw Error('Verify approval requirements: '+pending.join(', ')+'.');
    return resident;
  }
  function documentFindings(value,label) {
    const reason=text(value);
    if(!meaningfulReason(reason)||reason.length>500)throw Error('Record '+label+' in 500 characters or fewer.');
    return reason;
  }
  function saveDocumentIdentity(doc,input,state) {
    const next={...doc.review};
    const residentId=text(input.resident);
    const resident=documentResident(state,residentId);
    if(residentId&&(!hasVerifiedIdentity(resident)||resident.status!=='Verified'||
        !exact(doc.subject||doc.applicant||resident,resident)||!BIMS.ui.canIdentifyResident(resident)))
      throw Error('Select a verified resident who matches the document subject’s name and birth date.');
    if(residentId)doc.resident=resident.id;
    if(input.pendingRegistration){
      if(!BIMS.ui.can('review-resident')||!BIMS.ui.can('residents'))throw Error('Resident review permission is required to link a registration.');
      const key=normalizeReference(input.pendingRegistration),subject=doc.subject||doc.applicant;
      const row=state.requests.find(item=>[item.id,item.group,item.source?.reference].some(value=>normalizeReference(value)===key)&&
        isPublicRegistration(item)&&exact(subject,reviewItem(item).values)&&BIMS.ui.canIdentifyResident(reviewItem(item).values));
      if(!row)throw Error('Select an authorized registration for the same document subject.');
      next.pendingRegistration=row.id;
    }
    if(input.identity||input.duplicates||input.eligibility||input.authority||input.nonresident){
      if(!BIMS.ui.can('doc-verify'))throw Error('Document verification permission is required.');
      const findings=documentFindings(input.findings,'verification findings');
      const method=text(input.method);
      if(!reviewMethods.includes(method))throw Error('Choose an authorized verification method.');
      if(input.duplicates){
        const resident=documentResident(state,doc.resident);
        const subject=doc.subject||doc.applicant||resident;
        if(subject&&currentRecords(state).some(other=>other.id!==resident?.id&&hasVerifiedIdentity(other)&&exact(subject,other)))
          throw Error('Resolve the matching verified records through Duplicate Review before approving this request.');
      }
      for(const key of ['identity','duplicates','eligibility','authority','nonresident'])
        if(input[key]===true)next[key]={method,findings,at:new Date().toISOString(),by:actor()};
    }
    doc.review=next;
  }
  function verifyDocumentRequirement(doc,type,input,state,now) {
    const rule=BIMS.docFlow.requirementsFor(type,doc.flags||{}).find(row=>row.id===input.requirement);
    const method=text(input.method),status=input.status;
    if(!rule||!documentCheckStatuses.includes(status)||status==='Not Applicable'&&rule.mandatory)
      throw Error('Choose an applicable requirement and a permitted verification outcome.');
    const findings=documentFindings(input.findings,'requirement findings');
    if(!reviewMethods.includes(method))throw Error('Choose an authorized verification method.');
    const evidence=doc.evidence?.find(row=>row.requirement===rule.id);
    const evidenceKind=text(input.evidenceKind)||evidence?.evidenceKind;
    if(evidenceKind&&!rule.acceptedEvidence?.includes(evidenceKind))
      throw Error('Choose evidence accepted by this requirement version.');
    let originalVerified=false;
    if(status==='Verified'){
      if(rule.kind==='Information'&&!text(doc.applicant?.[rule.field]))throw Error('Record the required information before verifying it.');
      if(rule.kind==='Evidence'){
        if(rule.acceptedEvidence?.length&&!evidenceKind)throw Error('Record the accepted evidence used for verification.');
        const resident=documentResident(state,doc.resident);
        const fromRecord=method==='Authorized existing records'&&rule.methods.includes('Existing verified record')&&
          resident?.status==='Verified'&&hasVerifiedIdentity(resident)&&BIMS.ui.canIdentifyResident(resident)&&
          exact(doc.subject||doc.applicant||resident,resident);
        const fromFile=method==='Supporting document'&&rule.onlineAcceptance!==false&&evidence?.file&&
          BIMS.ui.can('view-supporting-documents');
        const physical=['Personal appearance','Other authorized method'].includes(method)&&
          (rule.originalStage||rule.methods.includes('Present Later'))&&input.physical===true;
        originalVerified=Boolean(rule.originalStage&&physical);
        if(!fromRecord&&!physical&&!fromFile)throw Error('Verify an authorized record, an available file or a physically presented requirement.');
      }
    }
    const outcome={status,method,findings,at:now,by:actor(),...(evidenceKind?{evidenceKind}:{}),
      ...(originalVerified?{originalVerified:true}:{})};
    doc.review.checks[rule.id]=outcome;
    if(evidence)evidence.status=status;
    return {requirement:rule.id,...outcome};
  }
  function documentEvidenceFile(requestId,requirement,download=false) {
    const state=read(),doc=documentRecord(state,requestId),X=BIMS.ui;
    if(!doc||!X?.can('doc-view')||!X.can('view-supporting-documents')||
        download&&!X.can('download-supporting-documents')||!documentPartiesAllowed(doc,state,download))return null;
    return doc.evidence?.find(entry=>entry.requirement===requirement)?.file||null;
  }
  function documentSnapshot(doc,type,resident,date) {
    const person=resident||doc.subject||doc.applicant;
    return {name:person?U.fullName(person):doc.name,purok:resident?.purok||doc.purok,
      address:[resident?.house,resident?.street].filter(Boolean).join(' '),
      ...(doc.typeId==='clearance'||doc.type==='Barangay Clearance'?{dob:person?.dob,age:age(person?.dob,date)}:{}),
      ...(doc.typeId==='business-clearance'?{business:doc.review?.business?.name}:{}),
      purpose:doc.purpose,type:doc.type,templateText:type.templateText,signatory:type.signatory,
      configurationVersion:type.version,validityDays:type.validityDays,barangay:doc.barangay,
      person:{dob:person?.dob},subjectId:doc.resident};
  }
  function documentControlNumber(type,state,date) {
    const prefix=type.prefix+'-'+date.slice(0,4)+'-';
    const occupied=[...D.documents,...Object.values(state.documents)].flatMap(row=>[row.issuance?.control,row.ref]).filter(Boolean);
    const sequence=occupied.filter(value=>value.startsWith(prefix)).reduce((max,value)=>Math.max(max,Number(value.slice(prefix.length))||0),0)+1;
    if(!Number.isSafeInteger(sequence))throw Error('The simulated control number range is unavailable.');
    return prefix+String(sequence).padStart(6,'0');
  }
  function changeDocumentRequest(requestId,action,input={},expectedRevision) {
    const X=BIMS.ui,F=BIMS.docFlow;
    return commit(state=>{
      const stored=documentRecord(state,requestId);
      if(!stored||!documentPartiesAllowed(stored,state))
        throw Error('This document action is not available in the current state or under your permissions.');
      const type=F.requestConfiguration(state,stored);
      if(!documentActions(stored,type).includes(action)){
        if(['approve','reject','cancel'].includes(action)&&X.can('doc-approve')&&!mayDecideDocument(type,X))
          throw Error('The applicable approval permission is required. This policy may require the Secretary.');
        throw Error('This document action is not available in the current state or under your permissions.');
      }
      if((stored.revision||0)!==expectedRevision)throw Error('The document request changed. Open it again before taking another action.');
      if(!type)throw Error('The original document configuration is unavailable.');
      let doc=structuredClone(stored);
      const now=new Date(),at=now.toISOString(),date=philippineToday(now),who=actor();
      const event={action,at,date,by:who};
      doc.review={...doc.review,checks:{...doc.review?.checks}};
      if(['approve','reject','cancel','correction','hold','issue','ready','release','void','revoke','reprint','pay','exempt'].includes(action)&&input.confirmed!==true)
        throw Error('Confirm the document action before recording it.');
      if(['issue','ready','release','reprint'].includes(action)&&!documentPartiesAllowed(doc,state,true))
        throw Error('The applicable document export and subject permissions are required.');
      if(['issue','ready','release','save-draft','reprint'].includes(action)){
        const held=X.clearanceHold({...doc,issued:doc.issued||date},documentResident(state,doc.resident)||doc.subject);
        if(held)throw Error(held);
      }
      if(action==='save-review')saveDocumentIdentity(doc,input,state);
      if(action==='verify')event.verification=verifyDocumentRequirement(doc,type,input,state,at);
      if(action==='approve')checkDocumentApproval(doc,type,state);
      if(action==='office-correction'){
        if(input.confirmed!==true)throw Error('Confirm the verified office-assisted correction.');
        event.reason=documentFindings(input.reason,'what was checked in the office');
        const values=input.values||{},fields=documentFieldsFor(type);
        if(Object.keys(values).some(key=>!doc.correction.scope.includes(key)||!type.allowedFields.includes(key)||!text(values[key])))
          throw Error('Enter only information covered by the recorded office correction scope.');
        const identityChanged=Object.keys(values).some(key=>documentIdentityNames.includes(key));
        if(identityChanged){
          const linked=documentResident(state,doc.resident);
          if(!linked||!hasVerifiedIdentity(linked)||Object.keys(values).some(key=>documentIdentityNames.includes(key)&&
            norm(values[key])!==norm(linked[key])))throw Error('Use the existing resident verification workflow for protected identity changes.');
          delete doc.review.identity;
          delete doc.review.duplicates;
        }
        if(Object.keys(values).length){
          const applicant=documentPerson({...doc.applicant,...values},fields,doc.date);
          doc.applicant=applicant;
          if(!doc.flags?.representative)doc.subject=applicant;
          doc.purpose=applicant.purpose;
        }
        for(const rule of type.requirements){
          if(doc.correction.scope.includes(rule.id)||rule.field&&Object.hasOwn(values,rule.field))
            delete doc.review.checks[rule.id];
        }
        doc.revisions=[...(doc.revisions||[]),{at,by:who,officeAssisted:true,scope:doc.correction.scope,changes:values}];
        doc.completedCorrection=doc.correction;
        delete doc.correction;
        delete doc.applicantInstructions;
        doc={...F.withHistory(doc,'Under Review',who),status:'Under Review'};
      }
      if(['correction','hold','reject','cancel','void','revoke','reprint'].includes(action))
        event.reason=documentFindings(input.reason,'an action reason');
      if(['correction','hold','reject','cancel'].includes(action)){
        doc.applicantInstructions=documentFindings(input.instructions,'resident-facing instructions');
        event.applicantInstructions=doc.applicantInstructions;
        if(action==='correction'){
          const options=[...type.allowedFields,...documentRequirementRows(doc,type).map(({rule})=>rule.id)];
          const scope=Array.isArray(input.scope)?[...new Set(input.scope)]:[];
          if(!scope.length||scope.some(key=>!options.includes(key)))throw Error('Choose at least one applicable correction field or requirement.');
          doc.correction={scope,instructions:doc.applicantInstructions,at,by:who,
            officeAssisted:scope.some(key=>!F.correctionFields.includes(key))};
          event.scope=scope;
        }
      }
      if(action==='resume'&&documentPendingRequirements(doc,type,'Approval').length&&input.confirmed!==true)
        throw Error('Confirm that review should resume with outstanding requirements.');
      if(action==='save-draft'){
        const resident=checkDocumentApproval(doc,type,state);
        if(isBusinessClearance(doc)){
          const business=state.businesses[input.business]||D.businesses.find(row=>row.id===input.business);
          if(!X.can('businesses')||!business||business.owner!==doc.resident||business.status!=='Operating')
            throw Error('Select a verified linked business.');
          doc.review.business={id:business.id,name:business.name};
        }
        doc.draft=documentSnapshot(doc,type,resident,date);
      }
      if(action==='issue'){
        const resident=checkDocumentApproval(doc,type,state),draft=documentSnapshot(doc,type,resident,date);
        const pending=documentPendingRequirements(doc,type,'Issuance');
        if(pending.length)throw Error('Verify issuance requirements: '+pending.join(', ')+'.');
        if(draft.business){
          const id=doc.review.business.id,business=state.businesses[id]||D.businesses.find(row=>row.id===id);
          if(!X.can('businesses')||!business||business.owner!==doc.resident||business.status!=='Operating'||business.name!==draft.business)
            throw Error('The verified business changed. Review the current business and prepare the document again.');
        }
        if(!doc.draft||JSON.stringify(doc.draft)!==JSON.stringify(draft))throw Error('Prepare or refresh the document using the current verified information.');
        if(input.signed!==true)throw Error('Confirm the simulated authorized signing step before issuance.');
        const control=documentControlNumber(type,state,date);
        doc.issuance={...draft,control,date,at,by:who};
        doc.issued=date;doc.ref=control;event.control=control;
      }
      if(action==='ready'){
        if(!doc.issuance)throw Error('Record issuance before marking the document ready for pickup.');
        const pending=documentPendingRequirements(doc,type,'Issuance');
        if(pending.length)throw Error('Verify outstanding approval and issuance requirements: '+pending.join(', ')+'.');
        if(!validDate(input.pickupDate)||input.pickupDate<date)throw Error('Enter a pickup date on or after today.');
        doc.pickup={...F.PICKUP,date:input.pickupDate,note:text(input.notice)||type.pickup};
      }
      if(action==='pay'||action==='exempt'){
        const amount=Number(input.amount);
        if(action==='pay'&&(!Number.isFinite(amount)||amount!==doc.fee||!text(input.receipt)||!validDate(input.date)||input.date>date))
          throw Error('Record the full applicable fee, payment date and official receipt reference.');
        if(action==='exempt'&&!type.exemptions.includes(input.authority))throw Error('Choose an authorized exemption under this configuration.');
        if(doc.payment?.status==='Paid'||doc.payment?.status==='Exempt'){
          event.reason=documentFindings(input.reason,'a reason for correcting the previous transaction');
          event.replacesPayment={...doc.payment};
          if(!doc.typeId&&!doc.legacyPayment&&!doc.events?.some(previous=>previous.payment))doc.legacyPayment={...doc.payment};
        }
        doc.payment=action==='pay'?{status:'Paid',amount,receipt:text(input.receipt),date:input.date,at,by:who}:
          {status:'Exempt',amount:0,authority:input.authority,reason:documentFindings(input.reason,'an exemption reason'),date,at,by:who};
        event.payment={...doc.payment};
      }
      if(action==='claim'){
        if(!['Applicant','Authorized representative'].includes(input.relationship)||input.idChecked!==true||
            input.relationship==='Authorized representative'&&input.authorityChecked!==true)
          throw Error('Check claimant identity and applicable representative authority.');
        doc.claim={relationship:input.relationship,identityChecked:true,authorityChecked:input.authorityChecked===true,
          findings:documentFindings(input.findings,'claim verification findings'),at,by:who};
      }
      if(action==='release'){
        const pending=documentPendingRequirements(doc,type,'Release');
        if(!doc.issued||(!doc.issuance&&doc.typeId)||doc.released||!doc.claim?.identityChecked||
            doc.claim.relationship==='Authorized representative'&&!doc.claim.authorityChecked)
          throw Error('Record issuance and verify the claimant before release.');
        if(doc.pickup?.date>date)throw Error('This document is not yet available for pickup.');
        if(pending.length)throw Error('Verify the remaining release requirements: '+pending.join(', ')+'.');
        if(doc.fee>0&&!['Paid','Exempt'].includes(doc.payment?.status))throw Error('Record payment or an authorized exemption before release.');
        doc.released=date;doc.releasedBy=who;doc.releasedTo=doc.claim.relationship;
        doc.release={control:doc.issuance?.control||doc.ref,at,date,by:who,claim:{...doc.claim},payment:{...doc.payment}};
      }
      if(action==='void'||action==='revoke')doc.invalidation={action,at,date,by:who,reason:event.reason};
      if(documentDecisions[action]){
        const status=documentDecisions[action][2];
        doc={...F.withHistory(doc,status,who,event.reason),status,staff:who};
        doc.history.at(-1).at=at;
      } else if(action==='cancel')doc={...F.withHistory(doc,'Cancelled',who,event.reason),status:'Cancelled',staff:who};
      if(['cancel','office-correction'].includes(action))doc.history.at(-1).at=at;
      doc.events=[...(doc.events||[]),event];
      doc.revision=(doc.revision||0)+1;
      state.documents[requestId]=doc;
      log(state,'Document '+action,requestId,event.reason,doc.resident);
      return doc;
    });
  }
  function revisePrivateDocument(reference,input,expectedRevision) {
    return commit(state=>{
      const request=activePrivateRequest(state,reference),doc=request?.doc,F=BIMS.docFlow;
      if(!doc||doc.status!=='Needs Correction'||!doc.correction||doc.correction.officeAssisted||
          doc.revision!==expectedRevision)throw Error('This online correction is no longer available.');
      const type=F.requestConfiguration(state,doc);
      if(!type)throw Error('The original document configuration is unavailable.');
      const values=Object.entries(input||{}),fields=documentFieldsFor(type);
      if(!values.length||values.some(([key,value])=>!doc.correction.scope.includes(key)||
          !F.correctionFields.includes(key)||!text(value)))throw Error('Enter only the requested corrections.');
      const applicant=documentPerson({...doc.applicant,...input},fields,doc.date);
      const changes=Object.fromEntries(values.filter(([key])=>applicant[key]!==doc.applicant[key]).map(([key])=>[key,applicant[key]]));
      if(!Object.keys(changes).length)throw Error('Enter at least one changed value.');
      const at=new Date().toISOString();
      const {correction,applicantInstructions,...retained}=doc;
      const review={...doc.review,checks:{...doc.review.checks}};
      for(const rule of type.requirements)
        if(rule.kind==='Information'&&Object.hasOwn(changes,rule.field))delete review.checks[rule.id];
      const next={...F.withHistory(retained,'Under Review','Requester (private tracking)'),applicant,review,
        purpose:applicant.purpose,status:'Under Review',revision:doc.revision+1,completedCorrection:correction,
        revisions:[...(doc.revisions||[]),{at,scope:correction.scope,changes}],
        events:[...(doc.events||[]),{action:'correction submitted',at,date:philippineToday(),by:'Requester (private tracking)'}]};
      next.history.at(-1).at=at;
      state.documents[doc.id]=next;
      return {reference:request.reference,status:next.status};
    });
  }
  const householdIdentificationFields=[
    f('answer','Is your household already registered?','select',['Yes','No','Not sure']),
    f('reference','Existing household reference (if known)','text',null,{when:values=>['Yes','Not sure'].includes(values.answer),depends:['answer']}),
    f('headName','Reported household head (if known)','text',null,{when:values=>['Yes','Not sure'].includes(values.answer),depends:['answer']})
  ];
  function registrationHouseholdClue(input) {
    if(!input||!text(input.answer))return undefined;
    check(input,householdIdentificationFields,{allowLegacy:false});
    const clue=clean(input,onlineActiveFields(householdIdentificationFields,input));
    if(Object.values(clue).some(value=>value.length>120))throw Error('Use 120 characters or fewer for each household clue.');
    return clue;
  }
  function householdClaim(visit) {
    const heads=visit.members.filter(member=>member.relation==='Head');
    return {clue:visit.householdClue,heads,conflicting:heads.length>1};
  }
  function householdCandidates(visit,can=BIMS.ui?.can) {
    if(!can?.('households')||!can('review-resident')||visit?.collection!=='Public registration'||
      !visit.members.every(member=>identifiableAgeAllowed(age(member.dob),can)))return [];
    const {clue}=householdClaim(visit);
    const purok=visit.address.purok;
    return D.households.filter(row=>row.purok===purok||clue?.reference&&norm(row.id)===norm(clue.reference))
      .map(row=>({id:row.id,purok:row.purok,
        referenceMatch:Boolean(clue?.reference&&norm(row.id)===norm(clue.reference)),
        headMatch:Boolean(clue?.headName&&U.byId[row.head]&&identifiableAgeAllowed(age(U.byId[row.head].dob),can)&&norm(row.headName)===norm(clue.headName)),
        addressMatch:Boolean(visit.address.house&&row.purok===purok&&norm(row.house)===norm(visit.address.house))}))
      .sort((a,b)=>Number(b.referenceMatch)-Number(a.referenceMatch)||Number(b.addressMatch)-Number(a.addressMatch)||Number(b.headMatch)-Number(a.headMatch));
  }
  function reviewHouseholdClaim(visitId,{outcome,household='',head='',reason,expectedReviewCount}={}) {
    const can=BIMS.ui?.can;
    if(!can?.('households')||!can('review-resident'))throw Error('Household review permission required.');
    const note=requireReason(reason);
    if(!['Confirmed existing','Proposed new','Unresolved'].includes(outcome))throw Error('Choose a household review outcome.');
    return commit(state=>{
      const visit=state.visits.find(row=>row.id===visitId);
      if(visit?.collection!=='Public registration'||!visit.members.every(member=>identifiableAgeAllowed(age(member.dob),can))){
        throw Error('Select an authorized public registration.');
      }
      if(expectedReviewCount!==undefined&&expectedReviewCount!==(visit.householdClaimReviews?.length||0)){
        throw Error('The household claim review changed. Reopen it before saving.');
      }
      if(outcome==='Confirmed existing'&&!householdCandidates(visit,can).some(row=>row.id===household)){
        throw Error('Select a verified household candidate.');
      }
      if(outcome!=='Confirmed existing'&&household)throw Error('Select a household only for a confirmed existing match.');
      if(head){
        const candidate=householdClaim(visit).heads.find(member=>member.draftMemberId===head);
        if(!candidate||!identifiableAgeAllowed(age(candidate.dob),can)||!isAdult(candidate.dob)){
          throw Error('Select an authorized adult head claim. Refer exceptional cases to Household Records.');
        }
      }
      const review={outcome,household,head,reason:note,at:timestamp(),reviewer:actor()};
      visit.householdClaimReviews=[...(visit.householdClaimReviews||[]),review];
      log(state,'Reviewed registration household claim',visit.id);
      return review;
    });
  }
  function registrationContent(type,address,housing,housingMode,members,submitters,samples,housePhotoProvided,proposal,declarations,contactEmails,householdClue) {
    const byOwner=new Map();
    for(const sample of samples){
      const owner=sample.owner??sample.member;
      if(!byOwner.has(owner))byOwner.set(owner,[]);
      byOwner.get(owner).push([sample.type,sample.sample||'']);
    }
    return JSON.stringify({type,address,housing,housingMode,members,submitters,housePhotoProvided,proposal,householdClue,
      contactEmails:contactEmails?.some(Boolean)?contactEmails:undefined,
      declarations:declarations?.length?[...declarations].sort((a,b)=>String(a.owner).localeCompare(String(b.owner))):undefined,
      memberEvidence:members.map((_,index)=>byOwner.get(index)),householdEvidence:byOwner.get('household')},
      (_name,value)=>value&&typeof value==='object'&&!Array.isArray(value)
        ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
  }
  function submitRegistration(input) {
    return registerPublic(input,registrationResult);
  }
  function registerPublic({type,address,members,housing,housingMode,declared,attachment,attachments,housePhoto,intentId,
    enhanced=false,update,evidenceDeclarations,householdIdentification},resultFor) {
    if (declared !== true || !requestTypes.includes(type)) throw new Error('Confirm the request details before submitting.');
    if (!Array.isArray(members) || !members.length || type !== 'Household registration' && members.length !== 1) {
      throw new Error('Add the correct number of people for this request.');
    }
    if(housePhoto!=null&&housePhoto!=='fictional-house-sample')throw Error('Select only the provided fictional house photo.');
    if(intentId!=null&&!validRegistrationIntent(intentId))throw Error('Use a valid registration attempt identifier.');
    const instant=new Date(),at=instant.toISOString();
    const state=read();
    const prior=intentId?registrationByIntent(state,intentId):null;
    // Recheck a replay against the date of the original submission, even after a birthday.
    const date=prior?.date||philippineToday(instant);
    const householdClue=registrationHouseholdClue(householdIdentification);
    const contactIntake=prior?prior.contactIntake===true:enhanced;
    const structured=type==='Update request'&&(enhanced||update!=null);
    const addressFields=structured?onlineAddressFields.filter(field=>field.n==='purok'):onlineActiveFields(registrationAddressFields(type),address||{});
    const cleanAddress=clean(address||{},addressFields);
    check(cleanAddress,addressFields,{asOf:date,today:date});
    const preparedUpdate=structured?prepareUpdate(members[0],update,cleanAddress,date,contactIntake):null;
    const mode = publicHousingMode(type,structured?(preparedUpdate.proposal.categories.includes('Housing')?'report':'unchanged'):housingMode,housing);
    if(housePhoto&&(type==='Update request'||mode!=='report'))throw Error('Dwelling photos apply only to new household housing information.');
    const cleanHousing=mode==='report'?sanitizeHousing(housing,{publicReport:true,required:!structured}):{};
    if(mode==='report')check(cleanHousing,onlineActiveFields(registrationHousingGroups(type,{partial:structured}).flatMap(([,fields])=>fields),cleanHousing));
    if(preparedUpdate?.proposal.categories.includes('Housing')&&!Object.values(cleanHousing).some(value=>text(value))&&
      !Object.keys(preparedUpdate.proposal.values).length&&!preparedUpdate.proposal.clearFields.length){
      throw Error('Enter at least one proposed housing change.');
    }
    const submitters=[],contactEmails=[];
    const cleanMembers=members.map((member,index)=>{
      if(member?.draftMemberId!=null&&!/^MEM-[A-F0-9]{20}$/.test(member.draftMemberId))throw Error('Select a current draft member.');
      const {values,submitter,contactEmail}=preparedUpdate?
        {values:{...preparedUpdate.matching,requestedChange:text(member.requestedChange)},
          submitter:readSubmitter(member,date,enhanced),contactEmail:preparedUpdate.contactEmail}:
        preparePublicMember(member,type,index,date,enhanced,contactIntake);
      submitters.push(submitter);
      contactEmails.push(contactEmail||'');
      const proposedFamily=type==='Household registration'?text(member.proposedFamily):'';
      if(proposedFamily.length>120)throw Error('Use 120 characters or fewer for a proposed family label.');
      return {...values,...(proposedFamily?{proposedFamily}:{}),draftMemberId:member.draftMemberId||prior?.members[index]?.draftMemberId||id('MEM')};
    });
    if(new Set(cleanMembers.map(member=>member.draftMemberId)).size!==cleanMembers.length)throw Error('Draft household member references must be unique.');
    const evidenceMembers=preparedUpdate?cleanMembers.map(member=>({...member,...preparedUpdate.proposal.values,dob:member.dob})):cleanMembers;
    const evidenceContext={asOf:date,type,housingMode:mode};
    const samples=registrationSamples(attachment,attachments,evidenceMembers,cleanHousing,evidenceContext);
    const evidenceReports=readEvidenceDeclarations(evidenceDeclarations,evidenceMembers,cleanHousing,evidenceContext,samples);
    if (cleanMembers.some((member, index) => cleanMembers.slice(0, index).some(previous => exact(member, previous)))) {
      throw new Error('A member was entered more than once.');
    }

    if(prior){
      const rows=registrationRows(state,prior);
      const originalSamples=rows.flatMap((row,member)=>memberEvidence(row).map(document=>({...document,member})));
      originalSamples.push(...householdEvidence(prior).map(document=>({...document,owner:'household'})));
      const original=registrationContent(rows[0].type,prior.address,prior.housing,prior.housingMode,prior.members,
        rows.map(row=>row.source.submitter),originalSamples,Boolean(prior.housePhoto),rows[0].source.updateProposal,prior.evidenceDeclarations,
        rows.map(row=>row.source.contactEmail||''),prior.householdClue);
      // Older attempts did not store a public email field.
      const incomingMembers=cleanMembers.map((member,index)=>!member.email&&!Object.hasOwn(prior.members[index]||{},'email')?
        Object.fromEntries(Object.entries(member).filter(([name])=>name!=='email')):member);
      const incoming=registrationContent(type,cleanAddress,cleanHousing,mode,incomingMembers,submitters,samples,Boolean(housePhoto),
        preparedUpdate?.proposal,evidenceReports,contactEmails,householdClue);
      if(original!==incoming)throw Error('This attempt was already submitted with different answers. Start a new request to submit changes.');
      return resultFor(prior,rows,state);
    }

    return commit(state => {
      const open=censusCycles(state).filter(cycle=>channelAvailable(cycle,'public',date));
      const receipt=open.length===1?censusReceipt(open[0],'public',date,date,at):null;
      const reference=allocateRequestReference(state,type);
      const source = {channel:'Public form',collection:'Public registration',visit:reference,reference,receivedAt:at};
      const residentAddress=Object.fromEntries(Object.entries(cleanAddress).filter(([key])=>['purok','house','street','since','residencyType'].includes(key)));
      const rows=cleanMembers.map(({draftMemberId,...member},index)=>({...request(type,{...residentAddress,...member},
        {...source,submitter:submitters[index],eligibilityChecked:true,
          ...(contactEmails[index]?{contactEmail:contactEmails[index]}:{}),
          ...(preparedUpdate?{updateProposal:preparedUpdate.proposal}:{}),
          ...(demoIdentityFields.some(field=>member[field.n])?{identityDemo:true}:{})},reference,date),draftMemberId}));
      const sharedEvidence=[];
      for(const sample of samples){
        const document={id:id('EVID'),type:sample.type,...(sample.sample?{sample:sample.sample}:{}),
          status:'Pending Verification',receivedAt:at,history:[]};
        if(sample.owner==='household'){sharedEvidence.push({...document,owner:'household'});continue;}
        const row=rows[sample.member];
        if(!row.supportingDocument)row.supportingDocument=document;
        else (row.additionalSupportingDocuments??=[]).push(document);
      }
      const visit={
        id: reference,date,receivedAt:at,collection:'Public registration',...(intentId?{intentId}:{}),...(receipt?{censusReceipt:receipt}:{}),
        ...(contactIntake?{contactIntake:true}:{}),
        ...(householdClue?{householdClue}:{}),
        status: 'Pending Review', sourceReference: reference, household: '', dwelling: '',
        address:cleanAddress,housingMode:mode,housing:cleanHousing,members:cleanMembers,memberIds:rows.map(row=>row.id),
        ...(housePhoto?{housePhoto:{id:id('PHOTO'),type:'Fictional dwelling photo'}}:{}),
        ...(sharedEvidence.length?{householdEvidence:sharedEvidence[0]}:{}),
        ...(sharedEvidence.length>1?{additionalHouseholdEvidence:sharedEvidence.slice(1)}:{}),
        ...(evidenceReports.length?{evidenceDeclarations:evidenceReports}:{})
      };
      state.visits.unshift(visit);
      state.requests.unshift(...rows);
      state.requestAccess[reference]={pin:newPrivatePin(state),version:1};
      return resultFor(visit,rows,state);
    },state);
  }

  const submitOnlineCensus = submitRegistration;

  function reviewActor() {
    const accountId=BIMS.ui?.reviewAccountId;
    return {operator:actor(),...(accountId?{operatorId:accountId}:{})};
  }

  function submitStaff(values) {
    if(!BIMS.ui?.can('edit'))throw Error('Staff edit permission required.');
    const instant=new Date(),asOf=philippineToday(instant);
    checkAgeChanges(values,Object.keys(values).filter(name=>name!=='individualIncome'),asOf);
    checkSeniorIntake(values,asOf);
    checkVoterAge(values,asOf);
    values=withSeniorAge(voterWrite({...values,ageReferenceDate:asOf}),asOf);
    const fields=activeFields(staffIntakeGroups.flatMap(([,list])=>list),values),v=clean(values,fields);
    check({...v,ageReferenceDate:asOf},fields,{asOf,today:asOf});
    if(!BIMS.api?.createResident)throw Error('The resident database service is unavailable.');
    BIMS.api.createResident(v);
    const item=request('Staff entry',v,{channel:'Staff entry',...reviewActor(),receivedAt:instant.toISOString(),eligibilityChecked:true},'',asOf);
    return commit(s=>{s.requests.unshift(item);log(s,'Submitted',item.id,'Staff entry');return item;});
  }

  const migrationKinds=['Current resident','Historical resident','Historical Census'];
  const migrationDates=[
    f('source_kind','Source record type','select',migrationKinds),
    f('source_year','Source year'),f('source_date','Source record date','date')
  ];
  function migrationInstant(value) {
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)||
        !validDate(value.slice(0,10)))return NaN;
    return Date.parse(value);
  }
  const historicalMigration=item=>item.source?.channel==='Migration'&&Boolean(
    item.source.kind&&item.source.kind!==migrationKinds[0]||item.source.year&&item.source.year<+philippineToday().slice(0,4));
  function migrationLinkOnly(item,resident) {
    if (item.source?.channel!=='Migration') return false;
    if(historicalMigration(item))return true;
    const sourceDate=item.source.date,sourceInstant=migrationInstant(sourceDate);
    const now=new Date();
    const sourceDay=Number.isFinite(sourceInstant)?philippineToday(new Date(sourceInstant)):validDate(sourceDate)?sourceDate:'';
    if(!sourceDay||sourceDay>philippineToday(now)||sourceInstant>+now)return true;
    const updated=resident?.updated,updatedInstant=migrationInstant(resident?.updatedAt||updated);
    if(Number.isFinite(sourceInstant)&&Number.isFinite(updatedInstant))return sourceInstant<=updatedInstant;
    // The legacy client date has no time zone. The latest possible Manila date is the following day.
    const latestUpdateDay=Number.isFinite(updatedInstant)?philippineToday(new Date(updatedInstant)):
      validDate(updated)?philippineToday(new Date(updated+'T23:59:59Z')):'';
    return !latestUpdateDay||sourceDay<=latestUpdateDay;
  }
  function migrationKey(state) {
    const seen=new Map();
    const key=(reference,record)=>JSON.stringify([text(reference).toLowerCase(),text(record).toLowerCase()]);
    const add=(reference,record,year)=> {
      const k=key(reference,record);
      const years=seen.get(k)||new Set();
      years.add(year||0);
      seen.set(k,years);
    };
    for (const row of state.requests) if(row.source.channel==='Migration') add(row.source.reference,row.source.sourceRecord,row.source.year);
    return (reference,record,year)=>{
      const years=seen.get(key(reference,record));
      if(years&&(years.has(0)||!year||years.has(year))) return true;
      add(reference,record,year);
      return false;
    };
  }
  function prepareMigration(values) {
    const reference=text(values.source_reference),sourceRecord=text(values.source_record_id);
    const kind=text(values.source_kind)||migrationKinds[0],date=text(values.source_date),yearText=text(values.source_year);
    const now=new Date(),today=philippineToday(now),instant=migrationInstant(date);
    const sourceDay=Number.isFinite(instant)?philippineToday(new Date(instant)):validDate(date)?date:'';
    const year=yearText?Number(yearText):sourceDay?+sourceDay.slice(0,4):0;
    const issues=[];
    if(!reference||!sourceRecord) issues.push('Enter the source reference and record ID.');
    if(!migrationKinds.includes(kind)) issues.push('Select a valid source record type.');
    if(date&&(!sourceDay||sourceDay>today||instant>+now)) issues.push('Enter a valid source date or a timestamp with a time zone, on or before today.');
    if(yearText&&(!/^\d{4}$/.test(yearText)||year<1||year>+today.slice(0,4))) issues.push('Enter a valid source year.');
    if(year&&sourceDay&&year!==+sourceDay.slice(0,4)) issues.push('Source year and date must agree.');
    const normalized=normalizeImport(values);
    const fields=activeFields(staffFields,normalized).filter(({n})=>Object.hasOwn(values,n)&&text(values[n]));
    const v=clean(normalized,fields);
    pruneInactive(v,staffFields);
    issues.push(...validate(v,fields.map(field=>({...field,req:false,optionalWhenShown:true}))));
    return {issues,values:v,reference,sourceRecord,kind,date,year};
  }
  function stageImport(rows,filename,sourceType='Spreadsheet',sheet='',batchId='') {
    if(!BIMS.ui?.can('migration'))throw Error('Migration permission required.');
    if(!Array.isArray(rows)||rows.length>500)throw Error('Use batches of up to 500 source records.');
    const batch=batchId||id('BAT');
    const submitted=philippineToday();
    return commit(s=>{
      if(s.batches.some(row=>row.id===batch)) return {batch,count:0};
      const seen=migrationKey(s),staged=[];
      for(const {values,line,raw} of rows) {
        const prepared=prepareMigration(values);
        if(prepared.issues.length) throw Error(prepared.issues.join(' '));
        const {reference,sourceRecord,year,date,kind}=prepared;
        if(seen(reference,sourceRecord,year)) continue;
        const original=raw||values;
        const allowed=['source_reference','source_record_id',...staffFields.filter(canField).map(field=>field.n),...migrationReferences.map(field=>field.n),...migrationDates.map(field=>field.n)];
        const originals=Object.fromEntries(allowed.filter(name=>Object.hasOwn(original,name)).map(name=>[name,original[name]]));
        staged.push(request('Legacy record',prepared.values,{channel:'Migration',batch,filename,sheet,line,reference,sourceRecord,sourceType,kind,year:year||undefined,date:date||undefined,...reviewActor(),relatedReferences:Object.fromEntries(migrationReferences.map(({n})=>[n,text(values[n])]).filter(([,v])=>v)),raw:withoutIdentity(originals)},'',submitted));
      }
      for(const item of staged.reverse()) s.requests.unshift(item);
      if(staged.length) {
        s.batches.unshift({id:batch,filename,sheet,sourceType,date:submitted,count:staged.length,total:rows.length});
        log(s,'Staged',batch,staged.length+' source records');
      }
      return {batch,count:staged.length};
    });
  }
  function eligibleMigrationLinks(batch,state=read()) {
    if(!BIMS.ui?.can('migration')||!BIMS.ui?.can('review-resident')) return [];
    const official=new Map(currentRecords(state).map(row=>[row.id,row]));
    return state.requests.filter(item=>{
      if(item.source.channel!=='Migration'||item.source.batch!==batch||item.status!=='Pending Review'||
          isSelfReview(item)||!canViewDecisionNotes(item,state)) return false;
      const resident=official.get(item.verificationTargetId);
      if(!hasVerifiedIdentity(resident)||!verifiedIdentityMatch(item.values,resident)) return false;
      try { requireApprovalChecks(item,item.reviewChecks,{duplicates:true}); }
      catch { return false; }
      return true;
    });
  }
  function approveMigrationLinks(batch,ids,options={}) {
    if(!Array.isArray(ids)||!ids.length||ids.length>50||new Set(ids).size!==ids.length)throw Error('Select 1 to 50 different reviewed records.');
    confirmDecision(options);
    const reason=requireReason(options.reason);
    return commit(state=>{
      const eligible=new Map(eligibleMigrationLinks(batch,state).map(item=>[item.id,item]));
      if(ids.some(id=>!eligible.has(id))) throw Error('Review eligibility changed. Refresh the batch before approving.');
      const official=new Map(currentRecords(state).map(row=>[row.id,row]));
      const asOf=philippineToday(),can=BIMS.ui.can;
      for(const id of ids){
        const item=eligible.get(id),subject=official.get(item.verificationTargetId);
        if(!identifiableAgeAllowed(age(item.values.dob,asOf),can)||
           !identifiableAgeAllowed(age(subject?.dob,asOf),can))throw Error('An authorized reviewer must approve the selected records.');
      }
      for(const id of ids) {
        const item=eligible.get(id);
        item.residentId=item.reviewedResidentId=item.verificationTargetId;
        recordDecision(state,item,'Approved',reason);
      }
      return ids.length;
    });
  }

  // Include committed records even before the screen refreshes its data array.
  const currentRecords=state=>[...new Map([...D.residents,...Object.values(state.records)].map(r=>[r.id,r])).values()].filter(r=>r.status!=='Archived');
  function identityAggregateEnabled() {
    return isLocalDemo() && window.BIMS_CONFIG?.demo?.sensitiveIdentityAggregates === true
      && ['residents','sensitive','reports'].every(permission=>BIMS.ui?.can(permission));
  }
  function identityAggregate() {
    if (!identityAggregateEnabled()) return null;
    const state = read();
    const verified = new Set(currentRecords(state).filter(r=>r.status==='Verified').map(r=>r.id));
    const responses = new Map();
    for (const item of state.requests) {
      const answer = item.values?.lgbtqSelfIdentification;
      if (item.status==='Approved' && item.source?.identityDemo===true && verified.has(item.residentId)
          && ['Yes','No',nondisclosure].includes(answer) && !responses.has(item.residentId)) {
        responses.set(item.residentId,answer);
      }
    }
    const agreed = [...responses.values()].filter(value=>value==='Yes').length;
    const declined = [...responses.values()].filter(value=>value==='No').length;
    // Suppress small cells and offer one barangay-wide range without filters.
    if (agreed<5 || declined<5) return null;
    const lower = 5*Math.floor(agreed/5);
    return lower+'–'+(lower+4);
  }
  function isSelfReview(item) {
    const {operator,operatorId}=item.source;
    return operatorId ? operatorId===BIMS.ui?.reviewAccountId :
      Boolean(operator&&operator===actor()&&BIMS.ui?.individualAccount);
  }
  function restrictedReviewData(state,item) {
    if (Object.keys(item.values).some(name=>identityKey(name)&&item.values[name])&&!BIMS.ui?.can('sensitive')) return true;
    const proposal=item.source.updateProposal;
    const values=proposal?{...item.values,...proposal.values}:item.values;
    if ([...staffFields,...onlinePersonFields].some(field=>field.restricted&&!canField(field)&&
      (exposedChoice(values[field.n])||proposal?.clearFields.includes(field.n)))) return true;
    const housing=state.visits.find(visit=>visit.id===item.source.visit)?.housing;
    return housingFields.some(field=>field.restricted&&!canField(field)&&housing?.[field.n]);
  }
  function canViewDecisionNotes(item,state=read()) {
    return Boolean(BIMS.ui?.can('review-resident')&&!restrictedReviewData(state,item));
  }
  function approvalAccess(state,item) {
    if (isSelfReview(item)) throw Error('A different authorized account must review this staff entry.');
    if(!identifiableAgeAllowed(age(item.values.dob),BIMS.ui.can))throw Error('An authorized reviewer must review this submission.');
    const original=item.revisions?.length&&state.requests.find(row=>row.id===item.id);
    if(original&&(!identifiableAgeAllowed(age(original.values.dob),BIMS.ui.can)||restrictedReviewData(state,original))){
      throw Error('An authorized reviewer must review the original submission.');
    }
    if (restrictedReviewData(state,item)) throw Error('This submission includes restricted information. Assign the authorized reviewer.');
  }
  function reviewAudit(state,action,record,residentId='') {
    log(state,action,record,'',residentId);
    state.audit[0].kind='resident-review';
  }
  const isReviewAudit=event=>event.kind==='resident-review'||
    ['Approved','Rejected','Needs Correction','On Hold','Verified resident','Reopened submission','Merged pending submissions','Merged duplicate'].includes(event.action)&&
      (event.record?.startsWith('SUB-')||['Verified resident','Merged duplicate'].includes(event.action));
  function canViewReviewAudit(event) {
    if(event.kind==='life-event') return lifePermission()&&(lifePermission('approve')||lifePermission('sensitive'));
    return !isReviewAudit(event)||Boolean(BIMS.ui?.can('review-resident')&&BIMS.ui.can('sensitive')&&BIMS.ui.can('health'));
  }
  const reviewFields=(item,fields)=>isPublicRegistration(item)?fields.map(onlineField):fields;
  const requiresSecretaryReview=item=>item.source.updateProposal?.route==='Secretary';
  const updateNeedsRelationshipWorkflow=(name,resident)=>householdChangeFields.has(name)||Boolean(resident?.household&&addresses.has(name));
  const decisionSnapshots=new WeakMap();
  const finalFieldOutcome=outcome=>['Applied','Verified separately','Rejected'].includes(outcome);
  function reviewItem(item) {
    const revision=item.revisions?.at(-1);
    if(!revision)return item;
    return revision.proposal?{...item,source:{...item.source,updateProposal:revision.proposal}}:{...item,values:revision.values};
  }
  function proposedFields(item) {
    const {updateProposal:proposal}=reviewItem(item).source;
    return proposal?[...new Set([...Object.keys(proposal.values),...proposal.clearFields,...(proposal.categories.includes('Housing')?['housing']:[])])]:[];
  }
  const sensitiveDecision=(item,name)=>secretaryFields.has(name)||name==='housing'&&requiresSecretaryReview(item);
  const mayMergePending=item=>item.status==='Pending Review'&&!item.source.updateProposal&&!item.corrects&&
    !item.resubmittedAs&&!item.revisions?.length&&!Object.keys(item.fieldDecisions||{}).length&&!historicalMigration(item);
  function reviewProgress(item) {
    const fields=proposedFields(item),outcomes=fields.map(name=>item.fieldDecisions?.[name]?.outcome||'Pending');
    if(item.status==='Partially Approved')return 'Resolved with partial approval';
    if(item.status==='Approved'||item.status==='Rejected')return item.status;
    if(item.status==='On Hold'||item.status==='Needs Correction')return item.status;
    if(outcomes.some(finalFieldOutcome))return 'Partially Approved';
    if(outcomes.includes('Referred'))return 'Held or referred';
    if(item.revisions?.length||item.corrects)return 'Resubmitted';
    if(requiresSecretaryReview(item))return 'Awaiting Secretary Approval';
    if(item.reviewChecks&&Object.keys(item.reviewChecks).length)return 'Under Review';
    return item.status;
  }
  function comparisonState(requestId,residentId) {
    if(!BIMS.ui?.can('review-resident')||!BIMS.ui.can('residents'))throw Error('Review permission required.');
    const state=read(),original=state.requests.find(row=>row.id===requestId);
    if(!original||original.status!=='Pending Review')throw Error('Select a pending submission.');
    const item=reviewItem(original);
    approvalAccess(state,item);
    const resident=state.records[residentId]||U.byId[residentId];
    if(!hasVerifiedIdentity(resident)||!identifiableAgeAllowed(age(resident.dob),BIMS.ui.can)||
      !verifiedIdentityMatch(item.linkedIdentity||item.values,resident))throw Error('Select an authorized matching resident.');
    const token={},values=fromRecord(resident);
    decisionSnapshots.set(token,{requestId,residentId,account:BIMS.ui.reviewAccountId||actor(),
      decisions:original.history?.length||0,revision:original.revisions?.length||0,values});
    return {token,values:Object.fromEntries(staffFields.filter(canField).map(field=>[field.n,values[field.n]]))};
  }
  function requireComparison(item,resident,changes,token) {
    const snapshot=decisionSnapshots.get(token);
    if(!snapshot||snapshot.requestId!==item.id||snapshot.residentId!==resident.id||
      snapshot.account!==(BIMS.ui.reviewAccountId||actor())||snapshot.decisions!==(item.history?.length||0)||
      snapshot.revision!==(item.revisions?.length||0))throw Error('Review the current comparison again before applying changes.');
    const names=new Set([...changes,...matchingFields,'status','verificationStatus','household','lifeStatusEvent']);
    for(const field of staffFields){
      const parents=conditionKeys(field);
      if(changes.includes(field.n))for(const parent of parents)names.add(parent);
      if(parents.some(parent=>changes.includes(parent)))names.add(field.n);
    }
    const latest=fromRecord(resident);
    if([...names].some(name=>text(snapshot.values[name])!==text(latest[name]))){
      throw Error('A reviewed value or dependency has changed. Reopen the comparison and verify it again.');
    }
  }
  function fieldDecision(item,name,outcome,reason,extra={}) {
    item.fieldDecisions??={};
    if(finalFieldOutcome(item.fieldDecisions[name]?.outcome))throw Error('This change was already resolved.');
    const decision={outcome,reason,reviewer:actor(),reviewAccountId:BIMS.ui.reviewAccountId||'',at:timestamp(),...extra};
    item.fieldDecisions[name]=decision;
    item.fieldHistory??=[];
    item.fieldHistory.push({field:name,...decision});
  }
  function proposalStatus(item) {
    const outcomes=proposedFields(item).map(name=>item.fieldDecisions?.[name]?.outcome);
    if(!outcomes.length||!outcomes.every(finalFieldOutcome))return 'Pending Review';
    if(outcomes.every(outcome=>outcome==='Applied'||outcome==='Verified separately'))return 'Approved';
    if(outcomes.every(outcome=>outcome==='Rejected'))return 'Rejected';
    return 'Partially Approved';
  }
  function correctionFields(item) {
    const reviewed=reviewItem(item),proposal=reviewed.source.updateProposal;
    const names=proposal?new Set(proposedFields(item)):new Set(Object.keys(reviewed.values));
    return [...staffFields,...relationshipProposalFields].filter(field=>canField(field)&&names.has(field.n)&&
      !finalFieldOutcome(item.fieldDecisions?.[field.n]?.outcome));
  }
  function pendingCorrection(item) {
    const correction=item?.correctionRequests?.at(-1);
    return correction&&!item.resubmittedAs&&['Pending Review','Needs Correction'].includes(item.status)&&
      item.revisions?.at(-1)?.correctionId!==correction.id?correction:null;
  }
  function publicCorrectionFields(item,correction) {
    if(correction.officeAssisted||!correction.applicantInstructions||!correction.fields.length)return [];
    const proposal=reviewItem(item).source.updateProposal;
    const names=new Set(proposal?proposedFields(item):Object.keys(reviewItem(item).values));
    return staffFields.filter(field=>!field.restricted&&!identityKey(field.n)&&!confidentialIdKey(field.n)&&
      field.t!=='check'&&names.has(field.n)&&correction.fields.includes(field.n)&&!finalFieldOutcome(item.fieldDecisions?.[field.n]?.outcome))
      .map(({n,l,t,o,labels,span})=>({n,l,t,o,labels,span,canClear:Boolean(proposal&&(n==='email'||t==='multi'))}));
  }
  function reviseSubmission(requestId,options) {
    if(!BIMS.ui?.can('review-resident'))throw Error('Review permission required.');
    return recordSubmissionRevision(requestId,options);
  }
  function revisePrivateRequest(reference,requestId,options={}) {
    if(!validTrackingReference(normalizeReference(reference)))throw Error('Open private access again to continue.');
    return recordSubmissionRevision(requestId,{values:options.values,clears:options.clears},normalizeReference(reference));
  }
  function recordSubmissionRevision(requestId,{values={},clears=[],reason}={},privateReference) {
    const reviewer=privateReference?'Applicant (private request)':actor();
    const reviewAccountId=privateReference?'':BIMS.ui.reviewAccountId||'';
    const note=privateReference?'Applicant submitted requested corrections':requireReason(reason);
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if(privateReference&&!activePrivateRequest(state,privateReference)?.rows?.includes(item)){
        throw Error('Open private access again to continue.');
      }
      const correction=pendingCorrection(item);
      if(!correction)throw Error('Select a returned submission with an outstanding correction.');
      if(correction.officeTopics?.length&&!correction.fields.length){
        throw Error('Use the applicable office workflow or link a verified corrected submission.');
      }
      checkCensusSourceReview(state,item);
      const reviewed=reviewItem(item);
      if(!privateReference)approvalAccess(state,reviewed);
      const proposal=reviewed.source.updateProposal;
      const names=Object.keys(values);
      const changed=[...new Set([...names,...clears])];
      const fields=privateReference?publicCorrectionFields(item,correction):correctionFields(item);
      const scope=correction.fields.length?correction.fields:fields.map(field=>field.n);
      if(!changed.length||changed.some(name=>!scope.includes(name)||!fields.some(field=>field.n===name))||
        names.some(name=>clears.includes(name)||!text(values[name]))||
        clears.some(name=>!proposal||!fields.some(field=>field.n===name&&(name==='email'||field.t==='multi')))){
        throw Error('Provide only the requested corrected values or supported explicit clears.');
      }
      const date=validDate(item.submitted)?item.submitted:philippineToday();
      const original=proposal?.values||reviewed.values;
      const definitions=proposal?updatePersonGroups(proposal.categories).slice(2,-1).flatMap(([,group])=>group)
        .map(field=>({...field,n:field.n.replace(/^proposed_/,'')})):staffFields.map(field=>entryField(field,{publicEntry:isPublicRegistration(item)}));
      const context={...reviewed.values,...original,...values,ageReferenceDate:date};
      for(const name of clears)delete context[name];
      // Keep the submitted matching DOB for other proposed corrections.
      // A DOB correction itself must be validated and saved as entered.
      if(proposal&&!names.includes('dob'))context.dob=reviewed.values.dob;
      const affected=definitions.filter(field=>changed.includes(field.n)||conditionKeys(field,definitions).some(name=>changed.includes(name)));
      if(affected.some(field=>changed.includes(field.n)&&!fieldActive(field,context,definitions,false))){
        throw Error('Resolve the required related answers before recording this correction.');
      }
      check(context,affected.filter(field=>!clears.includes(field.n)),{allowLegacy:false,asOf:date,today:philippineToday()});
      const corrected={...original,...clean(context,definitions.filter(field=>names.includes(field.n)))};
      for(const name of clears)delete corrected[name];
      if(!privateReference&&changed.includes('dob')&&!identifiableAgeAllowed(age(corrected.dob),BIMS.ui.can))throw Error('An authorized reviewer must review the corrected age.');
      const revision={correctionId:correction.id,changed,reason:note,reviewer,reviewAccountId,at:timestamp()};
      if(proposal)revision.proposal={...proposal,values:corrected,clearFields:[...new Set([
        ...proposal.clearFields.filter(name=>!changed.includes(name)),...clears])]};
      else revision.values=corrected;
      item.revisions=[...(item.revisions||[]),revision];
      for(const name of changed)if(item.fieldDecisions?.[name])delete item.fieldDecisions[name];
      const preserved={...item.reviewChecks};
      const identityChanged=changed.some(name=>[...matchingFields,'sex','pob',...evidenceFields.map(field=>field.n)].includes(name));
      const relationsChanged=changed.some(name=>addresses.has(name)||householdChangeFields.has(name));
      if(identityChanged)for(const key of ['identity','duplicates','evidence'])delete preserved[key];
      if(identityChanged||relationsChanged)for(const key of ['residency','household'])delete preserved[key];
      recordChecks(item,preserved);
      if(identityChanged)delete item.verificationTargetId;
      delete item.authorityVerification;
      recordDecision(state,item,'Pending Review',note,{reviewer,reviewAccountId});
      item.history.at(-1).action='Corrected submission received';
      return privateReference?{reference:privateReference,status:'Resubmitted'}:item;
    });
  }
  function resumeReviewFields(requestId,names,reason) {
    if(!BIMS.ui?.can('review-resident'))throw Error('Review permission required.');
    const note=requireReason(reason);
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if(!item||item.status!=='Pending Review'||!names.length)throw Error('Select held fields in a pending submission.');
      approvalAccess(state,reviewItem(item));
      checkCensusSourceReview(state,item);
      if(names.some(name=>!['On Hold','Referred'].includes(item.fieldDecisions?.[name]?.outcome))){
        throw Error('Select only fields awaiting further review.');
      }
      for(const name of new Set(names))fieldDecision(item,name,'Pending',note);
      recordDecision(state,item,'Pending Review',note);
      item.history.at(-1).action='Resumed field review';
      return item;
    });
  }
  const incompleteLegacyRegistration=item=>item.source.channel==='Public form'&&!isPublicRegistration(item)&&
    ['New registration','Household registration'].includes(item.type);
  function requireCurrentRegistration(item) {
    if(incompleteLegacyRegistration(item))throw Error('Return this older registration for correction and link a complete replacement before applying its answers.');
  }
  function createVerified(state,item,values) {
    requireCurrentRegistration(item);
    // Source-only answers remain in the original submissions and census snapshots.
    const disputed=new Set(item.source.historicalTranscription?item.source.eligibilityReview||[]:[]);
    const v=Object.fromEntries(staffFields.filter(f=>!disputed.has(f.n)&&Object.hasOwn(values,f.n)).map(f=>[f.n,values[f.n]]));
    if (isPublicRegistration(item)||item.source.channel==='Public form'||item.source.channel==='Staff entry') {
      const received=new Date(item.source.receivedAt||'');
      const asOf=Number.isFinite(+received)?philippineToday(received)
        : validDate(item.submitted)?item.submitted:philippineToday();
      checkReviewedSubmitter(item,v,asOf);
      if(earlyChild({...v,ageReferenceDate:asOf}))delete v.soloStatus;
      const context={...v,submitterRole:item.source.submitter?.role};
      checkAgeChanges(context,Object.keys(v),asOf,{publicEntry:Boolean(item.source.submitter)});
      v.ageReferenceDate=asOf;
    }
    if(item.source.channel==='Census'&&item.source.eligibilityChecked){
      checkAgeChanges(v,Object.keys(v),item.source.ageReferenceDate);
    }
    pruneInactive(v,staffFields);
    check(v,reviewFields(item,activeFields(staffFields,v)));
    delete v.ageReferenceDate;
    const next=syncFlags({...v,id:id('RES-'+D.BARANGAY.code),barangay:D.BARANGAY.name,status:'Verified',verificationStatus:'Verified',household:'',...residentUpdate()});
    state.records[next.id]=next;
    return next.id;
  }
  function recordDecision(state,item,status,reason,{reviewer=actor(),reviewAccountId=BIMS.ui?.reviewAccountId||''}={}) {
    const reviewedAt=timestamp();
    const reviewed=philippineToday(new Date(reviewedAt));
    Object.assign(item,{status,reviewer,reviewAccountId,reviewed,reviewedAt,reason});
    item.history=[...(item.history||[]),{status,reason,date:reviewed,at:reviewedAt,reviewer,
      reviewAccountId,...(item.residentId?{residentId:item.residentId}:{})}];
    updateCensusStatus(state,item);
    reviewAudit(state,status,item.id,item.residentId);
    state.audit[0].user=reviewer;
    state.audit[0].reason=reason;
  }
  function resolveReferral(requestId,names,reason) {
    const can=BIMS.ui?.can;
    if(!can?.('review-resident')||!can('residents'))throw Error('Review permission required.');
    const note=requireReason(reason);
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if(!item||item.status!=='Pending Review'||!item.residentId||!names.length)throw Error('Select referred fields in review.');
      const reviewed=reviewItem(item);
      approvalAccess(state,reviewed);
      checkCensusSourceReview(state,item);
      const resident=state.records[item.residentId]||U.byId[item.residentId];
      if(!hasVerifiedIdentity(resident)||!identifiableAgeAllowed(age(resident.dob),can)||
        !verifiedIdentityMatch(reviewed.linkedIdentity||reviewed.values,resident))throw Error('Review the linked identity again.');
      const values=reviewed.source.updateProposal?.values||{};
      const visit=state.visits.find(row=>row.id===item.source.visit);
      const household=state.households[resident.household]||D.households.find(row=>row.id===resident.household);
      const head=household&&(state.records[household.head]||U.byId[household.head]);
      const checks={
        housing:()=>can('census')&&Boolean(visit?.housingReviews?.at(-1)),
        proposedResidency:value=>can('life-events')&&lifeEvents(state).some(row=>row.resident===resident.id&&row.type===value&&row.status==='Approved'&&row.date>=item.submitted),
        proposedFamily:value=>can('families')&&Object.values(state.families).some(row=>row.household===resident.household&&norm(row.name)===norm(value)&&row.members.some(member=>member.resident===resident.id)),
        proposedRental:value=>can('properties')&&currentOccupancies(state.occupancies).some(row=>row.household===resident.household&&row.tenure==='Rented'&&row.rentalArrangement===value),
        hhHead:value=>can('households')&&head&&identifiableAgeAllowed(age(head.dob),can)&&!household.headReassignmentRequired&&norm(U.fullName(head))===norm(value)
      };
      for(const name of new Set(names)){
        if(item.fieldDecisions?.[name]?.outcome!=='Referred'||sensitiveDecision(item,name)&&BIMS.ui.role!=='secretary'){
          throw Error('Select referred fields within your approval authority.');
        }
        const value=text(values[name]);
        const verified=Object.hasOwn(checks,name)?checks[name](value):can('households')&&Boolean(value)&&text(resident[name])===value;
        if(!verified)throw Error('Verify the result in the applicable specialist workflow before resolving this referral.');
        fieldDecision(item,name,'Verified separately',note);
      }
      recordDecision(state,item,proposalStatus(item),note);
      item.history.at(-1).action='Verified referred outcome';
      return item;
    });
  }
  // Two pending rows are source records, not two official residents.
  // Commit both approvals and exactly one identity together.
  function mergePending(primaryId,otherId,options={}) {
    if(!BIMS.ui?.can('review-resident'))throw Error('Review permission required.');
    const reason=String(options.reason??'').trim();
    if(options.verified!==true||!reason)throw Error('Verify that both submissions describe the same person and record a reason.');
    return commit(state=>{
      const first=state.requests.find(r=>r.id===primaryId),second=state.requests.find(r=>r.id===otherId);
      if(!first||!second||primaryId===otherId||[first,second].some(r=>r.status!=='Pending Review'))throw Error('Select two different pending submissions.');
      if([first,second].some(item=>item.source.updateProposal))throw Error('Category-based updates must link to an existing verified resident.');
      if([first,second].some(item=>!mayMergePending(item)))throw Error('Review corrected and partially processed submissions independently.');
      if([first,second].some(historicalMigration)) throw Error('Historical sources must link to an existing verified identity.');
      for (const item of [first,second]) checkCensusSourceReview(state,item);
      if(!verifiedIdentityMatch(first.values,second.values))throw Error('Names and a valid birth date must match for pending merge. Resolve conflicting middle names, suffixes or birth dates first.');
      const primary=first.type==='Update request'?second:first;
      const secondary=primary===first?second:first;
      if(primary.type==='Update request')throw Error('Two update requests must link to an existing resident.');
      approvalAccess(state,primary);approvalAccess(state,secondary);
      const official=currentRecords(state);
      if(official.some(r=>verifiedIdentityMatch(primary.values,r)))throw Error('An official identity already matches. Link both submissions to the existing resident instead.');
      if([primary,secondary].some(r=>matches(r.values,official).length)&&!options.distinct)throw Error('Check possible official matches and confirm they are different people before creating a new identity.');
      const values={...primary.values};
      const selected=[];
      if(options.selected?.length)requireCurrentRegistration(secondary);
      for(const f of staffFields.filter(canField)){
        if(!(options.selected||[]).includes(f.n))continue;
        const value=String(secondary.values[f.n]??'').trim();
        if(value&&value!==String(values[f.n]??'')){values[f.n]=value;selected.push(f.n);}
      }
      if(secondary.type==='Update request'&&selected.some(name=>secretaryFields.has(name))&&BIMS.ui.role!=='secretary'){
        throw Error('Sensitive update fields require Secretary approval.');
      }
      clearUnselectedVoterLocation(values,primary.values,selected);
      if(selected.some(n=>{const f=staffFields.find(f=>f.n===n);return !fieldActive(f,values);}))throw Error('Check dependent field selections before merging.');
      const firstChecks=options.checks?normalizedChecks(options.checks):first.reviewChecks;
      const secondChecks=options.otherChecks?normalizedChecks(options.otherChecks):second.reviewChecks;
      requireApprovalChecks(first,firstChecks,{duplicates:true});
      requireApprovalChecks(second,secondChecks,{duplicates:true});
      confirmDecision(options);
      recordChecks(first,firstChecks);recordChecks(second,secondChecks);
      const residentId=createVerified(state,primary,values);
      primary.residentId=secondary.residentId=residentId;
      primary.reviewedResidentId=secondary.reviewedResidentId=residentId;
      primary.mergedWith=secondary.id;secondary.mergedWith=primary.id;
      primary.mergePrimary=secondary.mergePrimary=primary.id;
      primary.mergeSelectedFields=secondary.mergeSelectedFields=selected;
      for(const item of [primary,secondary])recordDecision(state,item,'Approved',reason);
      reviewAudit(state,'Merged pending submissions',primary.id+' + '+secondary.id,residentId);
      return {residentId,primaryId:primary.id,otherId:secondary.id};
    });
  }
  const correctionReasons=Object.freeze(['Incorrect information','Missing information','Inconsistent information',
    'Outdated information','Unclear information','Missing supporting evidence','Unreadable supporting evidence','Incorrect supporting evidence']);
  const rejectionReasons=Object.freeze(['Confirmed False Information','Confirmed Fraudulent Submission','Confirmed Ineligibility',
    'Unauthorized Submission','Invalid or Abusive Submission','Other Authorized Reason']);
  const officeCorrectionTopics=Object.freeze(['Protected identity or representative authority','Shared dwelling information','Supporting documents']);
  function requestCorrections(requestId,targets,options={}) {
    if(!BIMS.ui?.can('review-resident'))throw new Error('Review permission required.');
    if(!Array.isArray(targets)||!targets.length||!correctionReasons.includes(options.category)){
      throw Error('Select affected information and a correction reason.');
    }
    return commit(state=>{
      const origin=state.requests.find(row=>row.id===requestId);
      if(!origin||origin.status!=='Pending Review'||origin.resubmittedAs)throw Error('This submission is not pending.');
      approvalAccess(state,reviewItem(origin));
      const ids=new Set();
      for(const target of targets){
        const row=state.requests.find(item=>item.id===target?.id);
        const samePacket=origin.type==='Household registration'&&row?.type==='Household registration'&&
          origin.source.visit&&row.source.visit===origin.source.visit&&row.group===origin.group;
        if(!row||ids.has(row.id)||(row!==origin&&!samePacket)||row.status!=='Pending Review'||row.resubmittedAs)throw Error('An affected submission is unavailable for correction.');
        ids.add(row.id);
        if(target.historyLength!==undefined&&target.historyLength!==(row.history?.length||0)){
          throw Error('An affected submission changed. Reopen the review before submitting corrections.');
        }
        if(!Array.isArray(target.fields)||!Array.isArray(target.officeTopics)||
          target.officeTopics.some(topic=>!officeCorrectionTopics.includes(topic))||(!target.fields.length&&!target.officeTopics.length)){
          throw Error('Select specific fields or applicable office-assisted information.');
        }
        const fields=correctionFields(row);
        if(target.fields.some(name=>!fields.some(field=>field.n===name))){
          throw Error('One or more affected fields are unavailable for correction.');
        }
        if(target.officeTopics.includes('Shared dwelling information')&&!state.visits.some(visit=>
          visit.id===row.source.visit&&visit.housingMode==='report'&&visit.memberIds?.includes(row.id))){
          throw Error('Select an applicable shared dwelling report.');
        }
        if(target.officeTopics.includes('Supporting documents')&&!canViewDocuments())throw Error('Supporting document permission is required.');
      }
      return targets.map(target=>decideInState(state,target.id,'Needs Correction',{
        ...options,fields:target.fields,officeTopics:target.officeTopics,
        ...(target.id===requestId?{}:{checks:undefined})
      }));
    });
  }
  function decide(requestId,status,options={}) {
    if(!BIMS.ui?.can('review-resident'))throw new Error('Review permission required.');
    return commit(state=>decideInState(state,requestId,status,options));
  }
  function decideInState(s,requestId,status,options) {
      const item=s.requests.find(r=>r.id===requestId);
      if(!item||item.status!=='Pending Review'||item.resubmittedAs)throw new Error('This submission is not pending.');
      if(options.expectedHistoryLength!==undefined&&options.expectedHistoryLength!==(item.history?.length||0)){
        throw Error('The submission review changed. Reopen it before recording a decision.');
      }
      checkCensusSourceReview(s,item);
      const reason=String(options.reason??'').trim();
      const reviewed=reviewItem(item);
      approvalAccess(s,reviewed);
      assertCurrentVerification(item,options.expectedVerification);
      const proposal=reviewed.source.updateProposal;
      const available=proposedFields(item).filter(name=>!finalFieldOutcome(item.fieldDecisions?.[name]?.outcome));
      const scope=[...new Set(options.fields||[])];
      if(scope.some(name=>!(proposal?available:correctionFields(item).map(field=>field.n)).includes(name))){
        throw Error('Choose unresolved fields on this submission.');
      }
      let priorValues,appliedNow=[],outcome=status;
      if(status!=='Approved') {
        if(!['Needs Correction','On Hold','Rejected'].includes(status)||!reason)throw new Error('A review reason is required.');
        const affected=scope.length||options.officeTopics?.length?scope:available;
        if(status==='Rejected'&&affected.some(name=>sensitiveDecision(item,name))&&BIMS.ui.role!=='secretary'){
          throw Error('Sensitive update fields require Secretary approval.');
        }
        if(status==='Needs Correction'){
          const instructions=text(options.applicantInstructions);
          if((scope.length||!incompleteLegacyRegistration(item))&&!instructions)throw Error('Enter applicant-facing correction instructions.');
          const outstanding=item.correctionRequests?.at(-1);
          if(outstanding&&item.revisions?.at(-1)?.correctionId!==outstanding.id)throw Error('Complete the outstanding correction before opening another.');
          const officeTopics=options.officeTopics||[];
          const officeAssisted=Array.isArray(options.officeTopics)&&(officeTopics.length>0||
            publicCorrectionFields(item,{fields:scope,applicantInstructions:instructions}).length!==scope.length);
          item.correctionRequests=[...(item.correctionRequests||[]),{id:id('COR'),fields:affected,member:item.draftMemberId||item.id,reason,
            ...(options.category?{category:options.category}:{}),...(officeTopics.length?{officeTopics:[...new Set(officeTopics)]}:{}),
            ...(officeAssisted?{officeAssisted:true}:{}),
            applicantInstructions:instructions,reviewer:actor(),reviewAccountId:BIMS.ui.reviewAccountId||'',at:timestamp()}];
        }
        if(status==='On Hold'&&options.referral){
          const nextAction=requireReason(options.nextAction);
          item.referrals=[...(item.referrals||[]),{fields:affected,reason,nextAction,reviewer:actor(),
            reviewAccountId:BIMS.ui.reviewAccountId||'',at:timestamp()}];
        }
        if(status==='Rejected'){
          if(options.category!==undefined&&!rejectionReasons.includes(options.category))throw Error('Choose an authorized rejection reason.');
          const instructions=text(options.applicantInstructions);
          if(isPublicRegistration(item)&&!instructions)throw Error('Enter an applicant-facing explanation for the rejection.');
          item.rejections=[...(item.rejections||[]),{fields:affected,member:item.draftMemberId||item.id,reason,
            ...(options.category?{category:options.category}:{}),
            applicantInstructions:instructions,reviewer:actor(),reviewAccountId:BIMS.ui.reviewAccountId||'',at:timestamp()}];
        }
        for(const name of affected)fieldDecision(item,name,status==='On Hold'&&options.referral?'Referred':status,reason);
        if(proposal&&status==='Rejected')outcome=proposalStatus(item);
        else if(scope.length&&available.some(name=>!scope.includes(name)))outcome='Pending Review';
      } else {
        if(proposal&&(!BIMS.ui.can('residents')||!identifiableAgeAllowed(age(reviewed.values.dob),BIMS.ui.can))){
          throw Error('Permission is required to review this resident’s proposed changes.');
        }
        if(proposal&&item.source.submitter?.authorityDeclared&&options.authorityVerified!==true){
          throw Error('Verify the submitter’s authority before approving the proposed changes.');
        }
        if(options.verified!==true)throw Error('Verify the identity and source first.');
        if(!reason)throw Error('Record a review reason for this approval.');
        const official=currentRecords(s);
        const current=official.find(r=>r.id===options.target);
        const candidates=matches(reviewed.linkedIdentity||reviewed.values,official);
        const pending=pendingMatches(reviewed.linkedIdentity||reviewed.values,item.id,s);
        if([...candidates,...pending.map(row=>reviewItem(row).values)].some(row=>!identifiableAgeAllowed(age(row.dob),BIMS.ui.can))){
          throw Error('An authorized reviewer must check the protected possible matches.');
        }
        const checks=options.checks?normalizedChecks(options.checks):item.reviewChecks;
        let needsDuplicates=options.mode==='link'||candidates.length>0;
        if(options.mode==='link') {
          if(!hasVerifiedIdentity(current))throw Error('Select a verified resident. Complete resident verification before linking a pending record.');
          if(item.residentId&&item.residentId!==current.id)throw Error('Continue reviewing against the already verified resident link.');
          if(!verifiedIdentityMatch(reviewed.linkedIdentity||reviewed.values,current))throw Error('The submission and verified resident identity do not match. Resolve the names and birth date before linking.');
          const next=fromRecord(current);
          if(proposal)priorValues=current;
          // Apply only deliberately selected, nonblank fields. Household and occupancy changes use their own records.
          const requested=new Set(options.selected||[]);
          if(proposal&&!identifiableAgeAllowed(age(current.dob),BIMS.ui.can))throw Error('Permission is required for the linked resident.');
          if(migrationLinkOnly(item,current)&&(requested.size||options.cleared?.length))
            throw Error('Link this source without changing the official record. An authorized reviewer must establish that the source is newer before applying changes.');
          const incomingValues=proposal?.values||reviewed.values;
          if(proposal&&[...requested].some(name=>!Object.hasOwn(incomingValues,name)||updateNeedsRelationshipWorkflow(name,current)||
            !staffFields.some(field=>field.n===name&&canField(field)))){
            throw Error('Choose authorized proposed fields. Linked address and household relationships use their own workflows.');
          }
          const selected=[...requested].filter(name=>{
            const field=staffFields.find(field=>field.n===name);
            return field&&canField(field)&&text(proposal?incomingValues[name]:options.corrections?.[name]??incomingValues[name]);
          });
          const cleared=options.cleared||[];
          for(const name of cleared) {
            const field=staffFields.find(field=>field.n===name&&canField(field)&&
              (proposal?proposal.clearFields.includes(name):field.t==='multi'));
            if(item.type!=='Update request'||!field||requested.has(name)) throw Error('Choose one authorized change per field and confirm the proposed clear.');
            next[name]='';
          }
          const changes=[...new Set([...selected,...cleared])];
          if(proposal&&changes.some(name=>sensitiveDecision(item,name))&&BIMS.ui.role!=='secretary'){
            throw Error('Sensitive update fields require Secretary approval.');
          }
          if(proposal&&changes.some(name=>!available.includes(name)))throw Error('One or more selected fields were already resolved.');
          if(proposal&&changes.some(name=>['Needs Correction','On Hold','Referred'].includes(item.fieldDecisions?.[name]?.outcome))){
            throw Error('Resolve the correction or referral before approving this field.');
          }
          if(!proposal&&item.type==='Update request'&&changes.some(name=>secretaryFields.has(name))&&BIMS.ui.role!=='secretary'){
            throw Error('Sensitive update fields require Secretary approval.');
          }
          if(proposal&&!changes.length&&!proposal.categories.includes('Housing')&&
            !Object.keys(incomingValues).some(name=>updateNeedsRelationshipWorkflow(name,current))){
            throw Error('Select the verified proposed changes or confirm the explicit clear request.');
          }
          if(changes.length)requireCurrentRegistration(item);
          if(changes.length)requireComparison(item,current,changes,options.comparison);
          for(const field of staffFields.filter(f=>selected.includes(f.n)&&canField(f))) {
            const incoming=text(proposal?incomingValues[field.n]:options.corrections?.[field.n]??incomingValues[field.n]);
            if(!incoming)continue;
            if(field.n==='voter' && incoming!==incomingValues.voter && !voterChoices.includes(incoming)) throw Error('Select a valid reported voter registration status.');
            if(current.household&&publicGroups[1][1].some(f=>f.n===field.n)&&String(current[field.n]??'')!==incoming)throw new Error('Manage changes to linked addresses through Households and Occupancy.');
            next[field.n]=incoming;
          }
          if(changes.length) {
            clearUnselectedVoterLocation(next,current,selected);
            if(selected.includes('voterLoc') && next.voter!=='registered_elsewhere' && next.voterLoc!==current.voterLoc) {
              throw Error('Apply Registered elsewhere before changing its location.');
            }
            const asOf=philippineToday();
            const proposedAge=age(next.dob,asOf);
            if(proposal&&!identifiableAgeAllowed(proposedAge,BIMS.ui.can))throw Error('Permission is required for the proposed resident age.');
            if(proposal&&changes.includes('dob')){
              if(next.dob===current.dob)throw Error('The proposed date of birth already matches the verified record. Resolve this proposal without applying a change.');
              const previousAge=age(current.dob,asOf);
              if(proposedAge!==previousAge){
                const previousIssues=new Set(historicalEligibilityIssues(current,asOf));
                if(historicalEligibilityIssues(next,asOf).some(name=>name!=='dob'&&!previousIssues.has(name))){
                  throw Error('Resolve the verified answers affected by the proposed age before approving the date of birth.');
                }
                if(current.household&&previousAge>=18&&proposedAge<18){
                  const household=s.households[current.household]||D.households.find(row=>row.id===current.household);
                  if(household?.head===current.id)throw Error('Review the household head through the authorized household workflow before approving the date of birth.');
                }
              }
            }
            // The submitter role describes the resident at the original submission.
            // A reviewed DOB correction remains available after identity verification.
            const received=new Date(item.source.receivedAt||'');
            checkReviewedSubmitter(reviewed,reviewed.values,Number.isFinite(+received)?philippineToday(received):asOf);
            checkAgeChanges({...next,submitterRole:item.source.submitter?.role},changes,asOf,
              {publicEntry:Boolean(item.source.submitter)});
            const relevant=staffFields.filter(f=>canField(f)&&(changes.includes(f.n)||conditionKeys(f).some(key=>changes.includes(key))));
            for(const field of relevant) {
              if(fieldActive(field,{...next,ageReferenceDate:asOf})) continue;
              if(proposal&&cleared.includes(field.n)||selected.includes(field.n)&&text(next[field.n])&&next[field.n]!==current[field.n]){
                throw Error('Apply the matching parent choice before its details.');
              }
              if(conditionKeys(field).some(key=>key!=='dob'&&changes.includes(key))) next[field.n]='';
            }
            const validated={...next,ageReferenceDate:asOf};
            check(validated,reviewFields(item,activeFields(relevant,validated)),{asOf});
            if(proposal&&relevant.some(field=>finalFieldOutcome(item.fieldDecisions?.[field.n]?.outcome)&&
              text(next[field.n])!==text(current[field.n])))throw Error('Resolve the dependency without changing a previously decided field.');
            if(matches(next,official).some(r=>r.id!==current.id&&verifiedIdentityMatch(next,r))&&['first','middle','last','suffix','dob'].some(n=>next[n]!==current[n]))throw new Error('Selected identity changes would match another record.');
            s.records[current.id]=syncFlags({...next,...residentUpdate()});
            appliedNow=relevant.map(f=>f.n).filter(n=>String(next[n]??'')!==String(current[n]??''));
            item.appliedFields=[...new Set([...(item.appliedFields||[]),...appliedNow])];
            if(proposal&&changes.some(name=>matchingFields.includes(name))){
              item.linkedIdentity=Object.fromEntries(matchingFields.map(name=>[name,next[name]]));
            }
          }
          item.residentId=current.id;
          if(proposal&&item.source.submitter?.authorityDeclared)item.authorityVerification={reviewer:actor(),reviewerId:BIMS.ui.reviewAccountId||'',at:timestamp()};
          if(proposal){
            for(const name of changes)fieldDecision(item,name,'Applied',reason,{residentId:current.id});
            if(!changes.length){
              const delegated=available.filter(name=>name==='housing'||updateNeedsRelationshipWorkflow(name,current));
              if(!delegated.length)throw Error('Choose an unresolved field.');
              if(delegated.some(name=>sensitiveDecision(item,name))&&BIMS.ui.role!=='secretary')throw Error('Sensitive update fields require Secretary approval.');
              for(const name of delegated)fieldDecision(item,name,'Referred',reason,{residentId:current.id,nextAction:'Use the applicable verified workflow.'});
            }
            outcome=proposalStatus(item);
          }
        } else if(options.mode==='new') {
          if(item.type==='Update request')throw new Error('An update request must link to an existing identity.');
          if(historicalMigration(item)) throw Error('Historical sources must link to an existing verified identity.');
          needsDuplicates ||= pending.length>0;
          if(candidates.some(row=>verifiedIdentityMatch(reviewed.values,row))) throw Error('A matching official identity exists. Link the verified ID after review.');
          if(pending.some(row=>verifiedIdentityMatch(reviewed.values,reviewItem(row).values))) throw Error('Compare and resolve the matching pending submission before creating an identity.');
          if((candidates.length||pending.length)&&options.distinct!==true) throw Error('Compare all candidates and document why this is a different person.');
          item.residentId=createVerified(s,reviewed,reviewed.values);
        } else throw new Error('Choose whether to link to an existing record or create a verified identity.');
        requireApprovalChecks(item,checks,{duplicates:needsDuplicates});
        recordChecks(item,checks);
      }
      confirmDecision(options);
      requireReason(reason);
      if(status!=='Approved'&&options.checks){
        const checks=normalizedChecks(options.checks);
        requireDocumentBasis(item,checks);
        recordChecks(item,checks);
      }
      if(status==='Approved') item.reviewedResidentId=item.residentId;
      if(outcome==='Approved'&&isPublicRegistration(item)&&options.privateResidentIdDisclosure===true&&
        (item.type==='Household registration'||item.source.submitter?.authorityDeclared)){
        item.authorityVerification={...item.authorityVerification,reviewer:actor(),reviewerId:BIMS.ui.reviewAccountId||'',
          at:timestamp(),privateResidentIdDisclosure:true};
      }
      recordDecision(s,item,outcome,reason);
      if(item.history?.length&&status!==outcome)item.history.at(-1).action=status==='Approved'?'Field decision recorded':status;
      if(status==='Approved'&&appliedNow.length){
        const audited=values=>withoutIdentity(proposal?
          Object.fromEntries(appliedNow.map(name=>[name,values[name]])):values);
        s.audit[0].before=audited(priorValues||U.byId[item.residentId]||{});
        s.audit[0].after=audited(s.records[item.residentId]);
      }
      return item;
  }
  function updateCensusStatus(state, item) {
    if (!item.source.visit) return;
    const entry = state.visits.find(visit => visit.id === item.source.visit);
    if (!entry) return;
    const rows = state.requests.filter(row => row.source.visit === entry.id);
    if (rows.every(row => row.status === 'Approved')) entry.status = 'Approved';
    else if (rows.every(row => row.status === 'Rejected')) entry.status = 'Rejected';
    else if (rows.some(row => row.status === 'Pending Review')) entry.status = 'Pending Review';
    else if (rows.some(row => row.status === 'On Hold')) entry.status = 'On Hold';
    else if (rows.some(row => row.status === 'Needs Correction')) entry.status = 'Needs Correction';
    else entry.status = 'Partially Approved';
  }

  function reopen(requestId,reason) {
    if (!BIMS.ui?.can('review-resident') || !text(reason)) throw new Error('Review permission and a reason are required.');
    return commit(state => {
      const item = state.requests.find(row => row.id === requestId);
      if (!item || !['Needs Correction','On Hold'].includes(item.status)) throw new Error('Only held or returned records can be reopened.');
      checkCensusSourceReview(state,item);
      approvalAccess(state,item);
      if(item.resubmittedAs)throw Error('Review the linked replacement submission.');
      if(item.status==='Needs Correction'&&item.correctionRequests?.at(-1)?.applicantInstructions){
        throw Error('Record a scoped correction or link the verified replacement.');
      }
      for(const [name,decision] of Object.entries(item.fieldDecisions||{})){
        if(decision.outcome==='On Hold'||decision.outcome==='Referred')delete item.fieldDecisions[name];
      }
      recordDecision(state,item,'Pending Review',requireReason(reason));
      state.audit[0].action='Reopened submission';
    });
  }
  function linkCorrection(returnedId,replacementId,reason,verified) {
    if (!BIMS.ui?.can('review-resident')) throw Error('Review permission required.');
    const note=requireReason(reason);
    if(verified!==true)throw Error('Verify both source references describe the same applicant.');
    return commit(state=>{
      const original=state.requests.find(row=>row.id===returnedId);
      const replacement=state.requests.find(row=>row.id===replacementId);
      if(original?.status!=='Needs Correction'||replacement?.status!=='Pending Review'||original.resubmittedAs||replacement.corrects) {
        throw Error('Select a returned submission and an unlinked pending correction.');
      }
      for (const item of [original,replacement]) {
        approvalAccess(state,item);
        checkCensusSourceReview(state,item);
      }
      if(original.fieldDecisions&&Object.values(original.fieldDecisions).some(decision=>finalFieldOutcome(decision.outcome))){
        throw Error('Record a scoped revision to preserve existing field decisions.');
      }
      const match=verifiedIdentityMatch(original.values,replacement.values)||
        (compatibleNames(original.values,replacement.values)&&!validDate(original.values.dob)&&validDate(replacement.values.dob));
      if(original.type!==replacement.type||!match) {
        throw Error('Confirm matching identity details and request type before linking a corrected source.');
      }
      original.resubmittedAs=replacement.id;
      replacement.corrects=original.id;
      const at=timestamp();
      const event={reason:note,date:philippineToday(new Date(at)),at,reviewer:actor(),action:'Corrected source linked'};
      for(const item of [original,replacement]) item.history=[...(item.history||[]),{...event,status:item.status}];
      reviewAudit(state,'Linked corrected submission',original.id);
      return replacement;
    });
  }

  const verifiedIdentityFields = ['first','middle','last','suffix','dob','sex','pob'];
  const linkedAddressFields = new Set([...publicGroups[1][1],...addressDetailFields].map(field=>field.n));
  function residentEditGroups(record) {
    return staffGroups.map(([title,fields])=>[title,fields.filter(field=>
      (!hasVerifiedIdentity(record)||!verifiedIdentityFields.includes(field.n))&&
      (!record.household||!linkedAddressFields.has(field.n))).map(field=>entryField(intakeField(field)))])
      .filter(([,fields])=>fields.length);
  }
  function saveResident(record,reason='Staff correction',expectedRecord) {
    if(!BIMS.ui?.can('residents')||!BIMS.ui.can('edit'))throw Error('Resident edit permission required.');
    const note=requireReason(reason);
    commit(s=>{
      const previous=s.records[record.id]||U.byId[record.id];
      if(!previous||previous.status==='Archived')throw Error('Select an active resident record. Create identities through Resident Submissions.');
      if(expectedRecord!==undefined&&residentComparison(previous)!==expectedRecord){
        throw Error('The resident record changed. Reopen it before saving.');
      }
      if(!hasVerifiedIdentity(previous)&&hasVerifiedIdentity(record))throw Error('Use the dedicated resident verification workflow.');
      for(const name of ['status','verificationStatus','household','barangay','mergedInto','lifeStatus','deathDate']){
        if(Object.hasOwn(record,name)&&text(record[name])!==text(previous[name])){
          throw Error('Use the dedicated verification, Life Events, or Household and Occupancy workflow.');
        }
      }
      const editable=residentEditGroups(previous).flatMap(([,fields])=>fields).filter(canField);
      const allowed=new Set(editable.map(field=>field.n));
      const baseline=fromRecord(previous);
      for(const field of staffFields.filter(canField)){
        if(!allowed.has(field.n)&&Object.hasOwn(record,field.n)&&text(record[field.n])!==text(baseline[field.n])){
          throw Error(hasVerifiedIdentity(previous)&&verifiedIdentityFields.includes(field.n)
            ?'Submit a reviewed update to change verified identity information.'
            :'Manage linked address changes through Household and Occupancy.');
        }
      }
      const supplied=editable.filter(field=>Object.hasOwn(record,field.n)&&text(record[field.n])!==text(baseline[field.n]));
      const asOf=philippineToday();
      const candidate={...previous,...clean(record,supplied),ageReferenceDate:asOf};
      checkAgeChanges(candidate,supplied.map(field=>field.n),asOf);
      const changes=supplied.filter(field=>fieldActive(field,candidate,editable,false));
      if(!changes.length) return;
      const next={...previous,...clean(record,changes)};
      const names=new Set(changes.map(field=>field.n));
      for(const field of editable){
        if(conditionKeys(field,editable).some(name=>!['dob','earlyEducation'].includes(name)&&names.has(name))&&!fieldActive(field,next,editable,false))next[field.n]='';
      }
      const relevant=editable.filter(field=>names.has(field.n)||conditionKeys(field).some(name=>names.has(name)));
      const validated={...next,ageReferenceDate:asOf};
      check(validated,relevant.filter(field=>fieldActive(field,validated,editable,false)),{asOf});
      if(names.has('purok')&&!D.PUROKS.includes(next.purok))throw Error('Select a valid purok.');
      if(verifiedIdentityFields.some(name=>names.has(name))&&currentRecords(s).some(row=>row.id!==previous.id&&verifiedIdentityMatch(next,row))){
        throw Error('Possible duplicate. Use Duplicate Review.');
      }
      const updated=names.has('voter')||names.has('voterLoc')?voterWrite(next,previous):next;
      const apiValues={};
      if(names.has('purok'))apiValues.purok=updated.purok;
      if(names.has('contact'))apiValues.contact=updated.contact;
      if(names.has('email'))apiValues.email=updated.email;
      if(names.has('dob'))apiValues.dob=updated.dob;
      let backendRevision=previous.backendRevision;
      if(previous.backendId&&Object.keys(apiValues).length){
        if(!BIMS.api?.updateResident)throw Error('The resident database service is unavailable.');
        const result=BIMS.api.updateResident(previous.backendId,backendRevision,apiValues);
        backendRevision=result.revision;
      }
      s.records[previous.id]=syncFlags({...preserveIdentity(updated,previous),...residentUpdate(),
        ...(previous.backendId?{backendId:previous.backendId,backendRevision}:{})});
      log(s,'Updated',previous.id,note,previous.id);
      s.audit[0].before=withoutIdentity(previous);
      s.audit[0].after=withoutIdentity(s.records[previous.id]);
    });
    applyRecords();
  }
  function verifyResident(residentId,checks,reason,confirmed,expectedResident) {
    if (!BIMS.ui?.can('residents')||!BIMS.ui.can('review-resident')||!BIMS.ui.can('edit')) throw Error('Resident verification permission required.');
    const note=requireReason(reason);
    confirmDecision({confirmed});
    return commit(state=>{
      const records=currentRecords(state);
      const resident=records.find(row=>row.id===residentId);
      if (resident?.status!=='Pending Verification') throw Error('Select a record awaiting verification.');
      approvalAccess(state,{source:{},values:resident});
      if (residentComparison(resident)!==expectedResident) throw Error('The resident record changed. Reopen it before verifying.');
      if (!text(resident.first)||!text(resident.last)||age(resident.dob)===null||!D.PUROKS.includes(resident.purok)) {
        throw Error('Correct the identity and address details before verification.');
      }
      const candidates=matches(resident,records.filter(row=>row.id!==residentId));
      if (candidates.some(row=>hasVerifiedIdentity(row)&&verifiedIdentityMatch(resident,row))) {
        throw Error('Resolve the matching verified identity before verification.');
      }
      const proof=normalizedChecks(checks);
      requireApprovalChecks(resident,proof,{duplicates:candidates.length>0});
      const verified={...resident,status:'Verified',verificationStatus:'Verified',...residentUpdate()};
      recordChecks(verified,proof);
      verified.verificationHistory.at(-1).reason=note;
      state.records[residentId]=verified;
      reviewAudit(state,'Verified resident',residentId,residentId);
      return verified;
    });
  }
  function saveVisit(visit,submit=false,expectedDraft) {
    return commit(s=>{
      const prev=s.visits.find(v=>v.id===visit.id);
      requireCensus(prev?'edit':'add');
      if(prev&&prev.status!=='Draft')throw Error('Submitted census snapshots cannot be overwritten.');
      if(visit.id&&!prev)throw Error('Select an existing Census draft.');
      if(prev&&expectedDraft!==undefined&&JSON.stringify(prev)!==expectedDraft){
        throw Error('The Census draft changed. Reopen it before saving or submitting.');
      }
      const cycle=findCycle(s,cycleId(visit.year));
      if(prev && prev.year!==cycle.year) throw Error('A draft cannot be assigned to another Census cycle.');
      const at=timestamp(), today=philippineToday(new Date(at));
      if(cycle.status!=='Open'||((submit||!prev)&&!channelAvailable(cycle,'internal',today))) {
        throw Error('Internal Census collection is closed for this cycle.');
      }
      checkIssues(visit,current=>[
        ...(!censusMethods.includes(current.intakeMethod)?[{field:'intakeMethod',message:'Select the actual Census source.'}]:[]),
        ...((submit||current.date)&&(!validDate(current.date)||current.date>today)?[{field:'date',message:'Enter a valid visit date.'}]:[])
      ],['v_']);
      const receipt=submit?censusReceipt(cycle,'internal',visit.date,today,at):null;
      if(receipt) {
        intakePeriod(cycle,receipt);
        checkIssues(visit,current=>current.intakeMethod==='Paper Census form'&&!text(current.sourceReference)?
          [{field:'sourceReference',message:'Record the paper Census source reference.'}]:[],['v_']);
      }
      const historical=visit.historicalTranscription===true;
      if(historical&&(visit.intakeMethod!=='Paper Census form'||!text(visit.sourceReference))){
        throw Error('Historical transcription requires a paper Census source and its reference.');
      }
      const memberFields=[...censusFieldsForEntry(historical),
        historical?f('relation','Relationship to household head','select',relationships):censusRelationshipField()];
      const source={id:prev?.id||id('Census'),createdBy:prev?.createdBy||actor(),
        ...(prev?.encodedAt||!prev?{encodedAt:prev?.encodedAt||at}:{}),cycleId:cycle.id,
        ...(receipt?{receivedAt:at,censusReceipt:receipt}:{}),collection:'Staff census'};
      const members = visit.members.map(member=>{
        const original=prev?.members.find(previous=>exact(previous,member));
        const linked = visit.household && D.residents.find(record=>record.household===visit.household && exact(record,member));
        const preserved=preserveIdentity(member,original);
        const {seniorStatus,senior,...answers}=historical?preserved:voterWrite(preserved,original||linked);
        for(const field of memberFields.filter(field=>!canField(field))){
          if(Object.hasOwn(original||{},field.n))answers[field.n]=original[field.n];
          else delete answers[field.n];
        }
        if(historical){
          const seniorAge=seniorAgeStatus(answers.dob,visit.date||'');
          const transcribed=Object.fromEntries(memberFields.filter(field=>Object.hasOwn(answers,field.n))
            .map(field=>[field.n,answers[field.n]]));
          return {...transcribed,...(seniorStatus?{seniorStatus}:{}),seniorAgeStatus:seniorAge,
            seniorAgeAsOf:seniorAge?visit.date:'',eligibilityReview:historicalEligibilityIssues(answers,visit.date||'')};
        }
        if(submit)checkAgeChanges({...answers,seniorStatus},Object.keys(answers).filter(name=>name!=='individualIncome'),visit.date||'');
        const classified=withSeniorAge(answers,visit.date || '');
        if(classified.seniorNumber===undefined) delete classified.seniorNumber;
        return Object.fromEntries(Object.entries(classified).filter(([name])=>{
          const field=memberFields.find(item=>item.n===name);
          return name==='seniorAgeAsOf'||field&&(!canField(field)||fieldActive(field,{...classified,ageReferenceDate:visit.date||''},memberFields));
        }));
      });
      visit={...source,year:cycle.year,date:text(visit.date),intakeMethod:visit.intakeMethod,
        sourceReference:text(visit.sourceReference),household:text(visit.household),dwelling:text(visit.dwelling),
        ...(historical?{historicalTranscription:true}:{}),
        address:clean(visit.address||{},onlineAddressFields),housing:visit.housing,members};
      const housingRules = prev ? prev.housingRules : 1;
      let housing = {...visit.housing};
      for (const field of housingFields.filter(field=>!canField(field))) {
        if (Object.hasOwn(prev?.housing||{},field.n)) housing[field.n]=prev.housing[field.n];
        else delete housing[field.n];
      }
      if(!historical)delete housing.familyPlanning;
      if(submit){
        if(!visit.members.length)throw new Error('Add at least one resident.');
        checkIssues(visit.address,current=>D.PUROKS.includes(current.purok)?[]:[{field:'purok',message:'Select a purok.'}],['a_']);
        const {household}=censusLinks(s,visit.address,visit.household,visit.dwelling,visit.date);
        const reuse = household && !housingFields.some(field=>text(housing[field.n]));
        housing = reuse ? {} : sanitizeHousing(housing,{
          required:!historical&&Boolean(housingRules),previous:prev?.housing,programReferences:!historical
        });
        if(!historical)delete housing.familyPlanning;
        const rows=visit.members.map((m,index)=>{
          const context={...m,ageReferenceDate:visit.date};
          const fields = historical?memberFields.filter(canField):activeFields(memberFields,context);
          const member = clean(m,fields);
          if(m.seniorAgeAsOf) member.seniorAgeAsOf=m.seniorAgeAsOf;
          const v={...visit.address,...member,relation:m.relation||''};
          const personPrefixes=['a_','m'+index+'_'];
          if(historical)check(v,publicFields.filter(field=>['purok','first','last'].includes(field.n)),{prefixes:personPrefixes});
          else {
            check(v,publicFields,{today,prefixes:personPrefixes});
            check({...member,ageReferenceDate:visit.date},fields,{today,prefixes:['m'+index+'_']});
            if(member.dob>visit.date)throw new Error('Birth date cannot be after the visit.');
          }
          return request('Census record',v,{channel:'Census',collection:'Staff census',visit:visit.id,year:visit.year,
            cycleId:cycle.id,reference:text(visit.sourceReference),...reviewActor(),receivedAt:at,
            ...(historical?{historicalTranscription:true,eligibilityReview:m.eligibilityReview}:
              {eligibilityChecked:true,ageReferenceDate:visit.date})},visit.id,today);
        });
        if(rows.some((r,i)=>rows.slice(0,i).some(x=>exact(r.values,x.values))))throw new Error('A resident appears twice in this visit.');
        s.requests.unshift(...rows);visit.memberIds=rows.map(r=>r.id);
      }
      visit.status=submit?'Pending Review':'Draft';
      const snapshot = {...visit,housing,...(housingRules ? {housingRules} : {})};
      if(prev)Object.assign(prev,snapshot);else s.visits.unshift(snapshot);
      log(s,submit?'Submitted census':'Saved census draft',visit.id,'Year '+visit.year);return snapshot;
    });
  }
  function residentComparison(record) {
    const values=fromRecord(record);
    return JSON.stringify([record.updatedAt,record.status,record.verificationStatus,record.household,record.lifeStatusEvent,
      ...staffFields.map(({n})=>values[n])]);
  }
  function mergeResidents(keepId,otherId,reason,verified,comparison) {
    if(!BIMS.ui?.can('duplicates')||!BIMS.ui.can('review-resident')||verified!==true||!text(reason)) {
      throw Error('Duplicate merge requires permission, verification and a reason.');
    }
    return commit(s=>{
      const residents=currentRecords(s);
      const keep=residents.find(r=>r.id===keepId),other=residents.find(r=>r.id===otherId);
      if(keepId===otherId||!hasVerifiedIdentity(keep)||!hasVerifiedIdentity(other)) throw Error('Select two different verified identities.');
      const asOf=philippineToday();
      if([keep,other].some(record=>!identifiableAgeAllowed(age(record.dob,asOf),BIMS.ui.can))){
        throw Error('An authorized reviewer must resolve the selected identities.');
      }
      if(comparison&&[keep,other].some(record=>comparison[record.id]!==residentComparison(record))){
        throw Error('The resident records changed. Reopen the comparison before merging.');
      }
      if(keep.status!==other.status||keep.lifeStatusEvent!==other.lifeStatusEvent) throw Error('Resolve conflicting life or residency status before merging these identities.');
      if((keep.household||'')!==(other.household||'')) throw Error('Resolve household links before merging these identities.');
      if(!verifiedIdentityMatch(keep,other))throw Error('Resolve conflicting identity details before merging.');
      if([keep,other].some(record=>staffFields.some(field=>field.restricted&&!canField(field)&&record[field.n]))) {
        throw Error('This merge requires the appropriate restricted information permissions.');
      }
      for (const family of Object.values(s.families)) {
        const first=family.members.find(member=>member.resident===keepId);
        const second=family.members.find(member=>member.resident===otherId);
        if(first&&second&&first.relation!==second.relation) throw Error('Resolve conflicting family relationships before merging.');
      }
      const primaryGroups=Object.values(s.families).filter(family=>family.members.some(member=>
        member.primary&&[keepId,otherId].includes(member.resident)));
      if(primaryGroups.length>1)throw Error('Resolve conflicting primary family memberships before merging.');
      s.records[keepId]={...keep,legacyIds:[...new Set([...(keep.legacyIds||[]),otherId,...(other.legacyIds||[])])]};
      s.records[otherId]={...other,status:'Archived',mergedInto:keepId};
      s.aliases[otherId]=keepId;for(const id of Object.keys(s.aliases))if(s.aliases[id]===otherId)s.aliases[id]=keepId;
      for(const family of Object.values(s.families)){
        family.members=family.members.map(m=>m.resident===otherId?{...m,resident:keepId}:m);
        const members=new Map();
        for(const member of family.members){
          const previous=members.get(member.resident);
          if(!previous||member.primary&&!previous.primary)members.set(member.resident,member);
        }
        family.members=[...members.values()];
      }
      for(const item of s.requests)if(item.residentId===otherId){
        item.reviewedResidentId ??= otherId;
        item.residentId=keepId;
      }
      s.identityMerges.push({primary:keepId,archive:otherId,reason:text(reason),at:timestamp(),reviewer:actor(),reviewAccountId:BIMS.ui?.reviewAccountId||''});
      reviewAudit(s,'Merged duplicate',otherId+' to '+keepId,keepId);
    });
  }
  const businessStatuses = ['Operating', 'Pending Verification', 'Temporarily Closed', 'Permanently Closed'];
  const businessEditFields = ['name', 'category', 'categoryOther', 'purok', 'address', 'status', 'owner', 'ownerName', 'permit'];
  const businessEditComparison = row => JSON.stringify(businessEditFields.map(name => text(row[name])));
  function saveBusiness(values, existingId = '', expectedBusiness) {
    if (!BIMS.ui?.can('businesses') || !BIMS.ui?.can('edit')) throw Error('Business registry edit permission required.');
    const state = read();
    const stored = existingId && (state.businesses[existingId] || D.businesses.find(b => b.id === existingId));
    if (existingId && !stored) throw Error('This business record is unavailable.');
    const currentOwner=stored?.owner&&lifeResident(state,stored.owner);
    const existing=currentOwner&&currentOwner.id!==stored.owner?
      {...stored,owner:currentOwner.id,ownerName:U.fullName(currentOwner)}:stored;
    requireCurrentRegistryRecord(existing,expectedBusiness,businessEditComparison,'business record');
    const record = Object.fromEntries(businessEditFields.map(key => [key, text(values[key])]));
    if (!record.name || !businessLocations.includes(record.purok) ||
        !businessStatuses.includes(record.status) || !businessCategories.includes(record.category)) {
      throw Error('Enter the business name, then select a valid type, location and status.');
    }
    checkIssues(record,current=>current.purok==='Unknown'&&current.status!=='Pending Verification'?
      [{field:'status',message:'An unknown business location must remain pending verification.'}]:[]);
    if (record.category !== 'Other') record.categoryOther = '';
    else if (!Object.hasOwn(values,'categoryOther')) record.categoryOther=existing?.categoryOther || '';
    const priorOwner=currentOwner;
    const asOf=philippineToday(),can=BIMS.ui.can;
    const lockedOwner=existing?.owner&&(!can('residents')||!priorOwner||!identifiableAgeAllowed(age(priorOwner.dob,asOf),can));
    if(lockedOwner&&record.owner!==existing.owner)throw Error('Permission is required to change the linked owner.');
    if (record.owner) {
      if (record.owner !== existing?.owner && !BIMS.ui.can('residents')) {
        throw Error('Resident Records permission is required to link a resident owner.');
      }
      const owner = lifeResident(state,record.owner);
      if (!lockedOwner&&(!owner||owner.id!==record.owner||(owner.status !== 'Verified' && existing?.owner !== owner.id))) {
        throw Error('Select a verified resident as the owner.');
      }
      if(record.owner!==existing?.owner&&!identifiableAgeAllowed(age(owner.dob,asOf),can))throw Error('Permission is required to select this owner.');
      record.ownerName = lockedOwner?existing.ownerName:U.fullName(owner);
    }
    if (!record.ownerName) throw Error('Select a resident owner or enter the name of an unlinked owner.');

    return commit(state => {
      const current = new Map([...D.businesses, ...Object.values(state.businesses)].map(b => [b.id, b]));
      const locationKey = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
      const duplicate = [...current.values()].some(b => {
        if (b.id === existingId || norm(b.name) !== norm(record.name)) return false;
        const sameOwner = b.owner && record.owner ? b.owner === record.owner : norm(b.ownerName) === norm(record.ownerName);
        if ((b.purok === 'Unknown' || record.purok === 'Unknown') && sameOwner) return true;
        if (b.purok !== record.purok) return false;
        const priorAddress = locationKey(b.address);
        const nextAddress = locationKey(record.address);
        return priorAddress && nextAddress ? priorAddress === nextAddress : (!priorAddress && !nextAddress || sameOwner);
      });
      if (duplicate) throw Error('A business with this name and location already exists or needs location verification. Review the existing record.');
      const businessId = existingId || id('BIZ-' + D.BARANGAY.code);
      state.businesses[businessId] = {
        ...existing, ...record, id: businessId, barangay: D.BARANGAY.name,
        updated: asOf, updatedBy: actor()
      };
      log(state, existingId ? 'Updated business' : 'Added business', businessId, '', record.owner);
      return state.businesses[businessId];
    },state);
  }

  const lifeEventTypes=['Birth','Marriage','Death','Transfer of Residency','Temporary Absence','Return from Temporary Absence',
    'Return after Permanent Departure','Change of Address','Address Correction','Change of Civil Status','Separation','Other'];
  const lifeCivilStatuses=['Single','Married','Widowed','Separated','Annulled'];
  const civilEvent=type=>['Marriage','Change of Civil Status','Separation'].includes(type);
  const residencyEndEvent=type=>['Death','Transfer of Residency'].includes(type);
  const addressLifeEvent=type=>['Change of Address','Address Correction','Return after Permanent Departure'].includes(type);
  function residencyStatus(resident) {
    if(resident.status==='Verified')return resident.temporaryAbsence?'Temporarily absent':'Current resident';
    if(resident.status==='Transferred')return 'Permanently departed';
    if(resident.status==='Deceased')return 'Deceased';
    return 'Other recorded status';
  }
  function lifeEvents(state=read()) {
    return [...new Map([...D.lifeEvents,...Object.values(state.lifeEvents)].map(row=>[row.id,row])).values()];
  }
  const lifePermission=permission=>Boolean(BIMS.ui?.can('life-events')&&(!permission||BIMS.ui.can(permission)));
  function canReviewLifeEvent(event) {
    return lifePermission('approve')&&!isSelfReview({source:{operator:event.submittedBy,operatorId:event.submittedById}});
  }
  function lifeResident(state,residentId) {
    const canonical=canonicalResident(residentId,state.aliases);
    return state.records[canonical]||D.residents.find(row=>row.id===canonical);
  }
  function checkLifeEvidence(state,resident,type,date,except='') {
    if(!hasVerifiedIdentity(resident))throw Error('Select an existing verified Resident ID. New births must complete resident registration and verification first.');
    if(!validDate(date)||date>philippineToday()||validDate(resident.dob)&&date<resident.dob)throw Error('Enter the actual event date on or before today and on or after the birth date.');
    if(type==='Birth'&&resident.dob!==date)throw Error('A birth event must match the verified birth date. Resolve discrepancies through resident verification.');
    if(type==='Death'&&validDate(resident.residencyEndedOn)&&date<resident.residencyEndedOn) throw Error('The death date precedes verified relocation. Reconcile the event dates before approval.');
    if(type==='Death'&&resident.status==='Deceased') throw Error('This resident already has a recorded deceased status. Use controlled review for corrections.');
    if(type==='Return after Permanent Departure'){
      if(resident.status!=='Transferred'||resident.household)throw Error('Confirm permanent departure and reconcile any current household link first.');
    } else if((addressLifeEvent(type)||['Transfer of Residency','Temporary Absence','Return from Temporary Absence'].includes(type))&&resident.status!=='Verified'){
      throw Error('Select a current verified resident for this event.');
    }
    if(type==='Temporary Absence'&&resident.temporaryAbsence)throw Error('This resident already has a verified temporary absence.');
    if(type==='Return from Temporary Absence'&&!resident.temporaryAbsence)throw Error('Select a resident with a verified temporary absence.');
    const previousStatus=state.lifeEvents[resident.lifeStatusEvent];
    if(previousStatus?.date&&date<previousStatus.date&&
      (type==='Death'||addressLifeEvent(type)||['Transfer of Residency','Temporary Absence','Return from Temporary Absence'].includes(type))){
      throw Error('The event date precedes the most recent verified residency change.');
    }
    if(['Birth','Death','Transfer of Residency'].includes(type)&&lifeEvents(state).some(row=>row.id!==except&&
        canonicalResident(row.resident,state.aliases)===resident.id&&row.type===type&&
        (['Submitted','Under Review'].includes(row.status)||row.status==='Approved'&&
          (type==='Transfer of Residency'?row.id===resident.lifeStatusEvent:row.workflowVersion||type==='Birth'&&row.date===resident.dob)))) {
      throw Error('This resident already has an active report of this event.');
    }
  }
  function recordLifeEvent(values) {
    if(!lifePermission('edit'))throw Error('Life Events recording permission required.');
    const residentId=text(values.resident),type=text(values.type),date=text(values.date),docs=text(values.docs);
    const civil=civilEvent(type)?text(values.civil):'';
    const purok=addressLifeEvent(type)?text(values.purok):'';
    const street=addressLifeEvent(type)?text(values.street):'';
    checkIssues({type,docs},current=>[
      ...(!lifeEventTypes.includes(current.type)?[{field:'type',message:'Select the event type.'}]:[]),
      ...(!text(current.docs)||text(current.docs).length>200?[{field:'docs',message:'Enter a supporting record reference of up to 200 characters.'}]:[])
    ]);
    if(civilEvent(type)&&!lifeCivilStatuses.includes(civil))throw Error('Select the verified civil status.');
    if(addressLifeEvent(type)&&!D.PUROKS.includes(purok))throw Error('Select the verified address purok.');
    return commit(state=>{
      const resident=lifeResident(state,residentId);
      if(!resident||!identifiableAgeAllowed(age(resident.dob),BIMS.ui.can))throw Error('Select an authorized resident.');
      checkLifeEvidence(state,resident,type,date);
      const event={id:id('EVT'),workflowVersion:1,resident:resident.id,name:U.fullName(resident),type,date,docs,
        civil,purok,street,rem:text(values.rem).slice(0,1000),barangay:D.BARANGAY.name,status:'Submitted',
        submittedBy:actor(),submittedById:BIMS.ui?.reviewAccountId||'',submittedAt:timestamp(),history:[]};
      state.lifeEvents[event.id]=event;
      log(state,'Submitted life event',event.id,'',resident.id);
      state.audit[0].kind='life-event';
      return event;
    });
  }
  function endMembership(state,resident,event,reason) {
    const household=state.households[resident.household]||D.households.find(row=>row.id===resident.household);
    if(!resident.household) return null;
    if(!household||!household.members.includes(resident.id))throw Error('Reconcile the current household link before approving this event.');
    const effective=state.membershipHistory.filter(row=>row.resident===resident.id&&row.to===household.id).at(-1)?.date||resident.since;
    if(validDate(effective)&&event.date<effective)throw Error('The event precedes current membership. Reconcile the historical dates before approval.');
    const members=household.members.filter(id=>id!==resident.id);
    const impact={household:household.id,previousHeadFlag:Boolean(household.headReassignmentRequired),head:household.head};
    if(event.type==='Death')impact.address=Object.fromEntries(householdAddressFields.map(name=>[name,text(household[name])]));
    state.households[household.id]={...household,members,size:members.length,headReassignmentRequired:household.head===resident.id||impact.previousHeadFlag};
    state.membershipHistory.push({resident:resident.id,from:household.id,to:'',date:event.date,reason,event:event.id});
    if(!members.length) {
      const current=state.occupancies.filter(row=>row.household===household.id&&!row.end);
      if(current.length>1||current.some(row=>validDate(row.start)&&event.date<row.start))throw Error('Reconcile conflicting occupancy dates before approval.');
      if(current.length) {
        current[0].end=event.date;
        current[0].endedByEvent=event.id;
        impact.occupancy=current[0].id;
      }
    }
    return impact;
  }
  function eventOutcome(state,event,status,reason,residentId) {
    const review={status,reason,at:timestamp(),reviewer:actor(),reviewerId:BIMS.ui?.reviewAccountId||''};
    state.lifeEvents[event.id]={...event,...review,history:[...(event.history||[]),review]};
    log(state,status+' life event',event.id,reason,residentId);
    state.audit[0].kind='life-event';
    return state.lifeEvents[event.id];
  }
  function endFamilyMemberships(state,resident,event) {
    const ended=[];
    for(const group of Object.values(state.families)){
      const member=group.members.find(row=>row.resident===resident.id);
      if(!member)continue;
      ended.push({id:group.id,member});
      state.families[group.id]={...group,members:group.members.filter(row=>row.resident!==resident.id),
        history:[...(group.history||[]),{household:group.household,members:group.members,superseded:event.date,event:event.id,actor:actor()}]};
    }
    return ended;
  }
  function reviewLifeEvent(eventId,status,options={}) {
    if(!lifePermission('approve'))throw Error('Life Events approval permission required.');
    const reason=requireReason(options.reason);
    checkIssues(options,current=>status==='Approved'&&current.verified!==true?[{field:'verified',message:'Confirm verification.'}]:[]);
    if(!['Approved','Rejected'].includes(status))throw Error('Choose a valid event decision.');
    const result=commit(state=>{
      const event=lifeEvents(state).find(row=>row.id===eventId);
      if(!event||!['Submitted','Under Review'].includes(event.status))throw Error('Select a pending life event.');
      if(!canReviewLifeEvent(event))throw Error('A different authorized account must review this event.');
      const resident=lifeResident(state,event.resident);
      if(!resident||!identifiableAgeAllowed(age(resident.dob),BIMS.ui.can))throw Error('Select an authorized resident.');
      if(status==='Rejected') return eventOutcome(state,event,status,reason,resident?.id||event.resident);
      if(!text(event.docs)||event.docs==='\u2014') throw Error('Record a supporting reference before approving.');
      checkLifeEvidence(state,resident,event.type,event.date,event.id);
      const changes={};
      let impact,families;
      if(residencyEndEvent(event.type)) {
        impact=endMembership(state,resident,event,reason);
        families=endFamilyMemberships(state,resident,event);
        Object.assign(changes,{household:'',relation:'',verificationStatus:'Verified',
          status:event.type==='Death'?'Deceased':'Transferred',
          temporaryAbsence:false,
          [event.type==='Death'?'deathDate':'residencyEndedOn']:event.date,lifeStatusEvent:event.id});
      }
      if(['Temporary Absence','Return from Temporary Absence'].includes(event.type)){
        if(event.type==='Temporary Absence'&&options.usualResidenceConfirmed!==true){
          throw Error('Confirm that the resident’s usual residence remains in the barangay.');
        }
        Object.assign(changes,{temporaryAbsence:event.type==='Temporary Absence',lifeStatusEvent:event.id});
      }
      if(event.type==='Return after Permanent Departure'){
        if(options.addressVerified!==true||!D.PUROKS.includes(event.purok))throw Error('Confirm the current usual address before reactivating the resident.');
        Object.assign(changes,{status:'Verified',verificationStatus:'Verified',temporaryAbsence:false,lifeStatusEvent:event.id,
          purok:event.purok,street:event.street,house:'',since:event.date,residencyEndedOn:''});
      }
      if(civilEvent(event.type)&&event.civil) changes.civil=event.civil;
      if(['Change of Address','Address Correction'].includes(event.type)) {
        if(!D.PUROKS.includes(event.purok)) throw Error('Record the verified new address before approval.');
        if(resident.household) {
          if(resident.purok!==event.purok||text(resident.street)!==event.street)throw Error('Update the linked household address through Dwellings & Occupancy before approval.');
        } else Object.assign(changes,{purok:event.purok,street:event.street,
          ...(event.type==='Change of Address'?{since:event.date,house:''}:{})});
      }
      const before=Object.fromEntries(Object.keys(changes).map(key=>[key,resident[key]??'']));
      if(Object.keys(changes).length)state.records[resident.id]={...resident,...changes,...residentUpdate()};
      return eventOutcome(state,{...event,resident:resident.id,workflowVersion:1,purokAtEvent:resident.purok,
        ...(Object.keys(changes).length?{effects:{before,household:impact,families}}:{})},status,reason,resident.id);
    });
    applyRecords();
    return result;
  }
  function correctDeath(eventId,options={}) {
    if(!lifePermission('approve')||!lifePermission('edit'))throw Error('Life Events correction permission required.');
    const reason=requireReason(options.reason);
    confirmDecision(options);
    const result=commit(state=>{
      const event=state.lifeEvents[eventId];
      if(event?.type!=='Death'||event.status!=='Approved'||!event.effects)throw Error('Select a verified death with recorded effects for correction.');
      const resident=lifeResident(state,event.resident);
      if(!resident||!identifiableAgeAllowed(age(resident.dob),BIMS.ui.can))throw Error('Select an authorized resident.');
      if(resident?.id!==event.resident||resident.status!=='Deceased'||resident.lifeStatusEvent!==event.id||
          resident.deathDate!==event.date||resident.household)throw Error('Reconcile later resident changes before correction.');
      const impact=event.effects.household;
      if(impact) {
        const household=state.households[impact.household]||D.households.find(row=>row.id===impact.household);
        const endedAt=state.membershipHistory.findIndex(row=>row.event===event.id&&row.resident===resident.id&&
          row.from===impact.household&&!row.to);
        if(!household||household.head!==impact.head||household.members.includes(resident.id)||
            state.membershipHistory.some((row,index)=>row.resident===resident.id&&row.to&&row.event!==event.id&&
              (endedAt<0?row.date>=event.date:index>endedAt))) {
          throw Error('Reconcile later household assignments before correction.');
        }
        const laterMove=!impact.address&&state.occupancies.some(row=>row.household===household.id&&validDate(row.start)&&row.start>=event.date);
        const earlierAddress=impact.address||resident;
        if(householdAddressFields.some(name=>{
          const earlier=text(earlierAddress[name]), current=text(household[name]);
          return earlier!==current&&Boolean(impact.address||laterMove||earlier&&current);
        }))throw Error('Reconcile the later household address before correction.');
        if(impact.occupancy) {
          const ended=state.occupancies.find(row=>row.id===impact.occupancy);
          if(!ended||ended.endedByEvent!==event.id||ended.end!==event.date||
            state.occupancies.some(row=>row.id!==ended.id&&(row.household===ended.household||row.dwelling===ended.dwelling)&&(!row.end||row.end>event.date))) {
            throw Error('Reconcile later occupancy before correction.');
          }
          ended.end='';
          ended.endedByEvent='';
        }
        state.households[household.id]={...household,members:[...household.members,resident.id],
          size:household.members.length+1,headReassignmentRequired:impact.previousHeadFlag};
        state.membershipHistory.push({resident:resident.id,from:'',to:household.id,date:event.date,
          reason,event:event.id,action:'Reinstated after correction',recordedAt:timestamp()});
      }
      for(const entry of event.effects.families||[]){
        const group=state.families[entry.id],last=group?.history?.at(-1);
        if(!group||last?.event!==event.id||group.household!==last.household||
          group.members.some(member=>member.resident===resident.id)){
          throw Error('Reconcile later family changes before correcting this death.');
        }
        state.families[group.id]={...group,members:last.members,history:[...group.history,
          {household:group.household,members:group.members,superseded:philippineToday(),event:event.id,actor:actor()}]};
      }
      state.records[resident.id]={...resident,...event.effects.before,...residentUpdate()};
      return eventOutcome(state,event,'Corrected',reason,resident.id);
    });
    applyRecords();
    return result;
  }
  function deceasedRegistry(state=read()) {
    if(!lifePermission()||!BIMS.ui.can('residents'))return [];
    const residents=new Map(currentRecords(state).map(row=>[row.id,row]));
    return lifeEvents(state).flatMap(event=>{
      if(event.type!=='Death'||event.status!=='Approved'||!event.workflowVersion||!validDate(event.date))return [];
      const resident=residents.get(canonicalResident(event.resident,state.aliases));
      return resident?.status==='Deceased'&&resident.lifeStatusEvent===event.id?
        [{id:resident.id,name:U.fullName(resident),date:event.date,year:event.date.slice(0,4),purok:event.purokAtEvent,eventId:event.id}]:[];
    });
  }
  function deceasedCensusHistory(residentId,state=read()) {
    if(!lifePermission()||!BIMS.ui.can('census'))return [];
    return censusCycles(state).flatMap(cycle=>{
      const version=cycle.versions.at(-1);
      const entries=censusRoster(state,cycle,version);
      return [...entries.values()].filter(entry=>canonicalResident(entry.residentId,state.aliases)===residentId)
        .map(entry=>({year:cycle.year,revision:version?.number,referenceDate:entry.referenceDate,purok:entry.purok}));
    });
  }
  function deceasedReport() {
    if(!lifePermission('reports')||!lifePermission('approve')||!lifePermission('residents'))throw Error('Deceased registry report permission required.');
    const years=new Map();
    for(const row of deceasedRegistry()) years.set(row.year,(years.get(row.year)||0)+1);
    return [...years].sort(([a],[b])=>b.localeCompare(a)).map(([year,count])=>({year,count}));
  }

  function applyRecords() {
    const s=read();
    for(const r of Object.values(s.records)) {const prev=U.byId[r.id];if(prev)Object.assign(prev,r);else{D.residents.unshift(r);U.byId[r.id]=r;}}
    const resolve=id=>{let n=id;for(let i=0;i<30&&s.aliases[n];i++)n=s.aliases[n];return n;};
    for(const k of ['households','documents','lifeEvents','users','businesses']) for(const r of Object.values(s[k])){const prev=D[k].find(x=>x.id===r.id);if(prev)Object.assign(prev,r);else D[k].unshift(r);}
    for(const h of D.households){h.members=[...new Set(h.members.map(resolve))];h.head=resolve(h.head);h.size=h.members.length;h.headName=U.byId[h.head]?U.fullName(U.byId[h.head]):h.headName;}
    for(const k of ['documents','lifeEvents','farmers'])for(const r of D[k]){r.resident=resolve(r.resident);if(U.byId[r.resident]&&r.name)r.name=U.fullName(U.byId[r.resident]);}
    for (const business of D.businesses) {
      business.owner = resolve(business.owner);
      const owner = U.byId[business.owner];
      if (owner) business.ownerName = U.fullName(owner);
    }
    D.residents.splice(0,D.residents.length,...D.residents.filter(r=>r.status!=='Archived'));
    const dwellings = new Map(D.properties.map(record=>[record.id,record]));
    for(const record of Object.values(s.dwellings)) {
      const previous=dwellings.get(record.id);
      if(previous) Object.assign(previous,record);
      else D.properties.push(record);
    }
    const {byDwelling}=occupancyIndex(currentOccupancies(s.occupancies));
    for(const dwelling of D.properties){
      const occupancies=byDwelling.get(dwelling.id)||[];
      dwelling.household=occupancies[0]?.household||'';
      dwelling.occupancy=occupancies[0]?.tenure||'Unknown';
      dwelling.status=occupancies.length?'Occupied':'Not occupied';
    }

    D.audit.splice(0,D.audit.length,...s.audit);
  }
  BIMS.residentWorkflow={comparisonState,residentComparison,reviewItem,reviewProgress,mayMergePending,sensitiveDecision,correctionFields,reviseSubmission,resumeReviewFields,resolveReferral,
    normalizeReference,documentRequestFields,documentSubjectFields,documentFieldsFor,saveDocumentConfiguration,
    validateDocumentDraft,ordinaryDocumentReceipt,
    submitDocumentRequest,submitWalkInDocumentRequest,documentPartiesAllowed,documentActions,documentCheckStatuses,
    documentPendingRequirements,documentRequirementRows,documentEvidenceFile,changeDocumentRequest,
    documentReceipt,trackPublicRequest,openPrivateRequest,privateRequestDetails,revisePrivateDocument,
    leavePrivateRequest,hasPrivateRequestSession,revisePrivateRequest,canRecoverRequest,findRecoveryRequests,recoverRequest,
    saveDwelling,dwellingEditComparison,householdEditComparison,businessEditComparison,rentalFields,renterSummary,householdIdentificationFields,householdClaim,householdCandidates,reviewHouseholdClaim,saveHouseholdHead,householdTransferComparison,transferHouseholdMember,saveFamilyGroup,
    lifeEventTypes,addressLifeEvent,residencyStatus,lifeCivilStatuses,lifeEvents,canReviewLifeEvent,recordLifeEvent,reviewLifeEvent,correctDeath,deceasedRegistry,deceasedCensusHistory,deceasedReport,isPublicRegistration,censusPermission,censusCycles,channelAvailable,publicCensusAvailability,
    publicCopyAllows,censusFieldsForEntry,censusRelationshipField,reviewHouseholdHead,submitterRoles,updateCategoryChoices,updatePersonGroups,relationshipProposalFields,requiresSecretaryReview,updateNeedsRelationshipWorkflow,
    censusPersonnel,staffAccountComparison,saveStaffAccount,canEnumerate,assignedEnumerator,saveEnumerator,assignEnumerator,configureCensus,setCensusChannel,transitionCensus,reopenCensus,censusPeriodIssues,meaningfulReason,confirmCensusEligibility,correctCensus,censusMethods,
    censusReport,censusPrintData,latestCensusReport,censusRevisionMembers,submitRegistration,registrationReceipt,onlineAddressFields,registrationAddressFields,registrationHousingGroups,incomeRanges,contactLabels,normalizeMobile,exposedChoice,onlinePersonGroups,onlinePersonFields,onlineHousingGroups,onlineHousingFields,housingReportGroups,housingReportFields,housingModeLabels,publicHousingMode,occupancyIndex,currentOccupancies,moveIn,moveOut,reviewHousing,registrationGroups,checkOnlineMember,submitOnlineCensus,publicGroups,publicFields,staffGroups,staffIntakeGroups,staffHistoryGroups,staffFields,personGroups,censusPersonFields,censusIntakeFields,housingGroups,housingFields,updateField,requestTypes,csvFields,migrationReferences,migrationDates,migrationKinds,prepareMigration,migrationKey,historicalMigration,migrationLinkOnly,eligibleMigrationLinks,approveMigrationLinks,
    identityPreviewFields,residentEditGroups,sampleDocument,sampleEvidencePdf,sampleHousePhoto,sampleNationalId,nationalIdEvidenceType,nationalIdApplicable,nationalIdDemoAvailable:isLocalDemo,supportingExamples,incomeSummary,evidenceAvailability,evidencePurpose,evidenceApplicable,housePhotoForSubmission,submissionEvidence,supportingDocumentTypes,documentStatuses,reviewMethods,verificationSections,verificationStatuses,
    canViewDocuments,canReviewDocuments,documentForSubmission,profileDocuments,supportingSampleForSubmission,previewSupportingDocument,downloadSupportingDocument,
    reviewSupportingDocument,reviewVerificationComparison,saveReviewChecks,verifyResident,decisionQueue,verificationProgress,requestCorrections,correctionReasons,rejectionReasons,officeCorrectionTopics,
    read,commit:commitShared,log,id,age,isAdult,seniorAgeStatus,withSeniorAge,withCurrentAges,philippineToday,population,populationAgeLabels,identifiableAgeAllowed,isoToday,clean,validate,check,matches,matchIndex,duplicatePairs,exact,verifiedIdentityMatch,pendingMatches,canViewDecisionNotes,canViewReviewAudit,isSelfReview,canField,activeFields,fromRecord,submit,submitHousehold,submitStaff,stageImport,checkIssues,decide,mergePending,reopen,linkCorrection,saveResident,saveVisit,mergeResidents,isFarmer,farmProfile,farmingTypes,relationships,selections,fieldActive,normalizeImport,businessStatuses,businessCategories,businessLocations,isLocalEstablishment,saveBusiness,applyRecords,validDate,actor,verifiedResidents,hasVerifiedIdentity,voterLabels,voterClassification,voterReviewNeeded,voterSummary,canDiscloseVoterCounts,displayField,identityAggregateEnabled,identityAggregate};
})();

