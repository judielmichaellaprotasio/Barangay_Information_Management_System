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
  const contactLabels = {own:'Own mobile number',household:'Household member mobile number',guardian:'Parent or guardian mobile number',
    authorized:'Authorized contact person mobile number',none:'No available contact number'};
  const otherContact = values=>['household','guardian','authorized'].includes(values.contactMethod);
  const phoneExpected = values=>Boolean(values.contactMethod&&values.contactMethod!=='none');
  const normalizeMobile = value => {
    const input=String(value??'').trim();
    const compact=input.replace(/[\s()-]/g,'');
    return /^09\d{9}$/.test(compact) ? compact : /^\+639\d{9}$/.test(compact) ? '0'+compact.slice(3) : '';
  };
  const evidenceMethods=['National ID or Digital National ID','Other approved government-issued ID','Birth certificate','School ID',
    'Other approved evidence','Present documents at the barangay hall','No available identity document'];
  const idAvailability=['National ID available','Registered but awaiting issuance','No National ID','Unknown'];
  const contactFields=[
    f('contactMethod','Primary contact response','select',Object.keys(contactLabels),{labels:contactLabels}),
    f('contactPerson','Contact person name','text',null,{when:otherContact,depends:['contactMethod'],req:1}),
    f('contactRelationship','Relationship to contact person','text',null,{when:otherContact,depends:['contactMethod'],req:1}),
    f('contactPermission','The contact person permits use of this number','check',null,{when:otherContact,depends:['contactMethod'],req:1}),
    f('contactException','Explain why no contact number is available','textarea',null,{when:['contactMethod','none'],req:1}),
    f('alternativeContact','Alternative mobile number','tel',null,{workflowPhone:true})
  ];
  const evidenceFields=[
    f('nationalIdAvailability','National ID availability','select',idAvailability),
    f('identityMethod','Identity evidence method','select',evidenceMethods),
    f('identityException','Explain why identity evidence is unavailable','textarea',null,{when:['identityMethod','No available identity document'],req:1})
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
  const isAdult=(dob,date=isoToday())=>{
    const dateOfBirth=text(dob);
    return validDate(dateOfBirth)&&dateOfBirth<=date&&age(dateOfBirth,date)>=18;
  };
  const exposedChoice=value=>Boolean(value&&!['Not disclosed',nondisclosure,'Unknown','Not recorded','Not applicable'].includes(value));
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
    if (field.n !== 'voter') return values[field.n];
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

  function verifiedResidents(records = D.residents,date=isoToday()) {
    const byId = new Map(records.filter(record=>typeof record?.id==='string' && record.id.trim()).map(record=>[record.id,record]));
    return [...byId.values()].filter(record=>record.status==='Verified'&&(!validDate(record.since)||record.since<=date));
  }

  function voterSummary(records = D.residents,purok = '') {
    const counts = Object.fromEntries(Object.keys(voterLabels).map(key=>[key,0]));
    const byPurok = Object.fromEntries((purok ? [purok] : D.PUROKS).map(name=>[name,{...counts}]));
    const entries = [];
    for (const record of verifiedResidents(records)) {
      if (purok && record.purok !== purok) continue;
      const classification = voterClassification(record);
      const home = Object.hasOwn(byPurok,record.purok) ? record.purok : 'Unspecified';
      byPurok[home] ??= Object.fromEntries(Object.keys(voterLabels).map(key=>[key,0]));
      byPurok[home][classification]++;
      counts[classification]++;
      entries.push({record,classification});
    }
    return {counts,byPurok,entries};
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
    const oldDetail = allowLegacyParent && field.legacyParent && !text(values[field.when[0]]) && text(values[field.n]);
    const legacyDetail = allowLegacyParent && field.legacyWhen?.(values);
    if (!oldDetail && !legacyDetail && !conditionMatches(field, values)) return false;
    const parent = Array.isArray(field.when) ? fields.find(f => f.n === field.when[0]) : null;
    return !parent || fieldActive(parent, values, fields,allowLegacyParent);
  };
  const conditionKeys = (field, fields = staffFields) => {
    if (typeof field.when === 'function') return field.depends || [];
    if (!field.when) return [];
    const parent = fields.find(f => f.n === field.when[0]);
    return [field.when[0],...(parent ? conditionKeys(parent,fields) : [])];
  };
  function pruneInactive(values, fields) {
    for (const field of fields) if (!fieldActive(field,values,fields)) delete values[field.n];
    return values;
  }

  const publicGroups = [
    ['Personal information', [
      f('last','Last name','text',null,{req:1}),f('first','First name','text',null,{req:1}),f('middle','Middle name (if any)'),f('suffix','Suffix'),
      f('dob','Date of birth','date',null,{req:1}),f('contact','Mobile number (if available)','tel',null,{workflowPhone:true,when:values=>values.contactMethod!=='none',depends:['contactMethod'],req:true,requiredWhen:phoneExpected}),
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
    ['Education & livelihood', [f('education','Educational attainment','select',['None (pre-school)','Elementary Level','Elementary Graduate','Junior High School Level','Junior High School Graduate','Senior High School Level','Senior High School Graduate','College Level','College Graduate','Vocational / Technical','Postgraduate','Other','Not recorded','Unknown','Not applicable',nondisclosure]),f('employment','Employment status','select',['Employed','Self-Employed','Unemployed','Student','Retired','Homemaker','Unable to work','Other','Not recorded','Unknown','Not applicable',nondisclosure]),f('individualIncome','Individual annual income','select',incomeRanges,{restricted:'sensitive',when:values=>isAdult(values.dob),depends:['dob']}),f('occupation','Primary occupation','select',['Not applicable',...occupations],{legacy:true}),
      f('additionalOccupations','Additional occupations','multi',occupations),
      f('occupationOther','Specify other occupation','text',null,{when:values => values.occupation === 'Other' || selections(values.additionalOccupations).includes('Other'),depends:['occupation','additionalOccupations'],req:1}),
      ...livestockFields,...fishingFields,f('businessOwner','Owns or operates a business','select',yes),f('declaredBusinessName','Declared business name','text',null,{when:['businessOwner','Yes']}),f('declaredBusinessType','Nature of business','select',businessCategories,{legacy:true,when:['businessOwner','Yes']}),
      f('declaredBusinessTypeOther','Other business type','text',null,{when:['declaredBusinessType','Other']}),
      f('declaredBusinessPurok','Business location','select',businessLocations,{when:['businessOwner','Yes']}),f('declaredBusinessLocation','Business street or address','text',null,{when:['businessOwner','Yes']})]],
    ['Social & demographic information', [f('seniorStatus','Senior citizen (reported status)','select',yes),f('seniorNumber','Senior citizen number','text',null,{restricted:'sensitive',when:values=>values.seniorRegistration==='Yes'||!values.seniorRegistration&&values.seniorStatus==='Yes',depends:['seniorRegistration','seniorStatus']}),...officialSenior,f('soloStatus','Solo parent','select',[...yes,nondisclosure]),f('voter','Voter registration (reported status)','select',voterChoices,{legacy:true,labels:voterLabels}),f('voterLoc','Registration location','text',null,{when:['voter','registered_elsewhere'],legacyWhen:values=>!voterChoices.includes(text(values.voter))&&Boolean(text(values.voterLoc))}),f('religion','Religion','select',['Roman Catholic','Islam','Iglesia ni Cristo','Seventh-day Adventist','Born Again Christian','Other Christian denomination','Other','None','No religion','Unknown','Not disclosed',nondisclosure],{restricted:'sensitive',legacy:true}),
      f('religionOther','Other religion','text',null,{restricted:'sensitive',when:['religion','Other']}),f('ip','Indigenous affiliation','select',[...yes,nondisclosure],{restricted:'sensitive'}),f('tribe','Tribe / indigenous group','select',[...choicesWith(D.TRIBES,'tribes'),'Not disclosed',nondisclosure],{restricted:'sensitive',legacy:true,when:['ip','Yes']}),
      f('tribeOther','Self-described tribe or indigenous group','text',null,{restricted:'sensitive',when:['tribe','Other']}),f('pwdStatus','PWD','select',[...yes,nondisclosure],{restricted:'sensitive'}),f('pwdClass','Reported disability classification','select',['Physical / Orthopedic','Visual','Hearing','Speech and language','Intellectual','Learning','Psychosocial','Mental','Other','Not specified','Not disclosed'],{restricted:'sensitive',legacy:true,when:['pwdStatus','Yes']}),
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
  const referenceDate=values=>values.ageReferenceDate??isoToday();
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
  const staffIntakeGroups=staffGroups.map(([title,fields])=>[title,fields.map(field=>seniorIntakeField(field))]);
  const staffHistoryGroups = staffGroups.map(withSeniorHistory);
  const staffFields = staffGroups.flatMap(g=>g[1]);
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
  function registrationHousingGroups(type) {
    return housingReportGroups.map(([title,fields])=>[title,fields.map(field=>
      type!=='Update request'&&['fourPsException','ipsException','householdIncome'].includes(field.n)?{...field,req:true}:field)]);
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

  function moveIn(householdId,dwellingId,start,answers) {
    if (!BIMS.ui?.can('edit') || !BIMS.ui.can('properties')) throw Error('Occupancy edit permission required.');
    checkIssues({start},current=>validDate(current.start)&&current.start<=isoToday()?[]:[{field:'start',message:'Enter a valid move-in date.'}]);
    const fields = housingReportFields.filter(field=>['tenure','tenureOther','landlordStatus','landlord'].includes(field.n));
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
          since:start,updated:isoToday(),updatedBy:actor()};
      }
      log(state,'Recorded occupancy',householdId+' / '+dwellingId,'Move in '+start);
      return occupancy;
    });
    applyRecords();
    return result;
  }

  function moveOut(occupancyId,date) {
    if (!BIMS.ui?.can('edit') || !BIMS.ui.can('properties')) throw Error('Occupancy edit permission required.');
    checkIssues({end:date},current=>validDate(current.end)&&current.end<=isoToday()?[]:[{field:'end',message:'Enter a valid move-out date.'}]);
    commitShared(state=>{
      const occupancy=state.occupancies.find(row=>row.id===occupancyId);
      if (!occupancy || occupancy.end) throw Error('Select a current occupancy.');
      if (occupancy.start && date<occupancy.start) throw Error('Move-out date precedes the move-in date.');
      occupancy.end=date;
      log(state,'Recorded move-out',occupancy.household+' / '+occupancy.dwelling,date);
    });
    applyRecords();
  }

  function reviewHousing(visitId,{household='',dwelling='',reason,housing}={}) {
    if (!BIMS.ui?.can('review-resident') || !BIMS.ui.can('census')) throw Error('Housing review permission required.');
    if (household && !BIMS.ui.can('households') || dwelling && !BIMS.ui.can('properties')) throw Error('Linked records require the applicable access.');
    if (!text(reason)) throw Error('Record a housing review reason.');
    return commit(state=>{
      const visit=state.visits.find(entry=>entry.id===visitId);
      if (!visit || visit.status!=='Approved') throw Error('Complete resident review before reviewing household housing.');
      if (!isPublicRegistration(visit)) {
        const cycle=censusCycles(state).find(row=>row.year===visit.year);
        if (visit.censusReceipt) requireCensus('review');
        if (cycle&&(cycle.versions.length||['Closed / Finalized','Archived'].includes(cycle.status))) {
          throw Error('Use controlled Census correction for finalized records.');
        }
      }
      if (dwelling && !household) throw Error('Select the household before linking its dwelling.');
      censusLinks(state,visit.address,household,dwelling,visit.date);
      const original=visit.housingReviews?.at(-1)?.housing || visit.housing;
      const corrected = housing ? sanitizeHousing(housing,{previous:original}) : visit.housingReviews?.at(-1)?.housing;
      const review={date:isoToday(),reviewer:actor(),reason:text(reason),household,dwelling,...(corrected?{housing:corrected}:{})};
      visit.housingReviews ??= [];
      visit.housingReviews.push(review);
      log(state,'Reviewed housing snapshot',visitId);
      return review;
    });
  }

  const onlineActiveFields = (fields, values) => fields.filter(field => fieldActive(field,values,fields,false));
  const onlineField = field => ({...field, optionalWhenShown: true});
  const requestTypes = ['New registration','Update request','Household registration'];
  const updateField = f('requestedChange','What needs to be updated?','textarea',null,{req:1,span:'all'});
  const requiredResponses=new Set(['sex','pob','civil','citizenship','contactMethod','nationalIdAvailability','identityMethod','education','employment','businessOwner','individualIncome']);
  const isPublicIdentity = field => ['sex','pob'].includes(field.n);
  const requiredBusinessFields = ['declaredBusinessName','declaredBusinessType','declaredBusinessTypeOther','declaredBusinessPurok'];
  const registrationField = (field,type) => {
    const newRequest=type!=='Update request';
    if(field.n==='voter')return {...field,legacy:false,req:newRequest,
      labels:{...voterLabels,not_disclosed:nondisclosure},...(newRequest?{when:values=>isAdult(text(values.dob),referenceDate(values)),depends:['dob']}: {})};
    if(['pwdStatus','soloStatus','ip','religion','tribe'].includes(field.n)){
      const options=[...new Set([...field.o,...(field.n==='religion'?['No religion','Unknown']:[]),nondisclosure])];
      return {...field,o:options,req:newRequest&&field.n!=='tribe'};
    }
    if (requiredBusinessFields.includes(field.n)) return {...field,req:1,legacy:false};
    if(seniorDetails.includes(field.n)||field.n==='seniorAgeStatus')return seniorIntakeField(field,newRequest);
    if(field.n==='contact')return {...field,l:'Primary mobile number',when:values=>phoneExpected(values)||type==='Update request'&&!values.contactMethod,depends:['contactMethod'],req:true,requiredWhen:type==='Update request'?phoneExpected:undefined};
    if(field.n==='occupation'&&type!=='Update request')return {...field,req:true,requiredWhen:values=>['Employed','Self-Employed'].includes(values.employment)};
    if(type!=='Update request'&&['farmingTypes','farmingRole','farmingRoleOther','cropProducts','livestockProducts','poultryProducts','aquacultureProducts'].includes(field.n)) {
      return {...field,req:true};
    }
    if(field.n==='relation'&&type==='Household registration')return {...field,req:true};
    if (field.n === 'philhealth') return {...field,format:/^(?:[0-9]{12}|[0-9]{2}-[0-9]{9}-[0-9])$/,
      formatError:'Enter a PhilHealth number with 12 digits or in the format XX-XXXXXXXXX-X.'};
    if (type === 'Update request' || !requiredResponses.has(field.n)) return field;
    return {...field,req:1,...(field.n==='sex'?{o:publicSexOptions,legacy:false}:{})};
  };
  function registrationGroups(type) {
    const groups = onlinePersonGroups.map(([title,fields])=>[title,fields.filter(field=>!['seniorStatus','seniorAgeAsOf'].includes(field.n)).map(field=>registrationField(field,type))]);
    if (type === 'New registration' && identityDemoEnabled()) groups.push(['Voluntary identity (fictional demo only)',demoIdentityFields]);
    if (type === 'Update request') groups.push(['Update request',[updateField]]);
    return groups;
  }
  const migrationReferences = [
    f('source_household_id','Source household ID'),f('source_family_id','Source family ID'),
    f('source_dwelling_id','Source dwelling ID'),f('source_census_reference','Source census reference')
  ];
  const csvFields = ['source_reference','source_record_id',...migrationReferences.map(f=>f.n),...staffFields.map(x=>x.n)];
  const baseOccupancies=D.properties.filter(p=>p.household).map(p=>({id:'OCC-'+p.id,dwelling:p.id,household:p.household,tenure:p.occupancy,landlord:p.occupancy==='Rented'?p.owner:'',start:D.rentals.find(r=>r.property===p.id&&r.status==='Current')?.moveIn||'',end:''}));
  const blank = () => ({requests:[],records:{},groups:[],visits:[],batches:[],families:{},dwellings:{},households:{},occupancies:structuredClone(baseOccupancies),membershipHistory:[],documents:{},lifeEvents:{},businesses:{},users:{},audit:[],aliases:{},censusYears:[{year:2027,status:'Draft',assignments:{}}],censusLedger:[],identityMerges:[]});
  function read() { const raw=sessionStorage.getItem(key); return raw ? {...blank(),...JSON.parse(raw)} : blank(); }
  const isoToday = () => U.iso(new Date());
  const id = prefix => prefix+'-'+Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
  const actor = () => BIMS.ui?.meName() || 'Public form';
  function log(s,action,record,reason='',residentId='') {
    s.audit.unshift({t:new Date().toISOString(),user:actor(),action,record,reason,residentId,result:'Recorded',ip:'—',kind:'edit'});
  }
  function commit(fn) {
    const state = read();
    const result = fn(state);
    const saved = JSON.stringify(state);
    try {
      sessionStorage.setItem(key,saved);
    } catch (error) {
      if (!['QuotaExceededError','SecurityError'].includes(error.name)) throw error;
      throw Error('Could not save in this browser tab. Keep this tab open and try again if browser storage becomes available.');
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
      const collections = ['censusYears','censusLedger','visits','requests','aliases','identityMerges'];
      const originals = collections.map(name=>JSON.stringify(state[name]));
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
  const pendingMatches=(a,exclude='',state=read())=>state.requests.filter(r=>r.id!==exclude&&decisionQueue(r)&&matches(a,[r.values]).length);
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
        : field.o.find(choice=>norm(choice)===norm(value)) || value;
      normalized[field.n] = field.t === 'multi'
        ? [...new Set(selections(values[field.n]).map(canonical))].join('|') : canonical(text(values[field.n]));
    }
    if (legacyFarm(normalized.occupation) && !occupations.includes(normalized.occupation)) {
      if (/magsasaka|^farmers?$|^farming$/i.test(normalized.occupation)) normalized.occupation='Farmer';
    }
    return normalized;
  }
  const validDate=value=>{const date=new Date(value+'T00:00:00');return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(+date)&&U.iso(date)===value;};
  function validationIssues(values,fields=publicFields,{allowLegacy=true}={}) {
    const issues=[];
    for(const field of fields) {
      const {n,l,req,t,o,optionalWhenShown,legacy,exclusive,format,formatError}=field;
      if(!fieldActive(field,values)) continue;
      const v=String(values[n]??'').trim();
      if(((req&&(!field.requiredWhen||field.requiredWhen(values)))||n==='seniorNumber'&&values.seniorStatus==='Yes'&&!optionalWhenShown)&&(!v||t==='check'&&v!=='true'||n==='occupation'&&v==='Not applicable')) issues.push({field:n,message:l+' is required.'});
      else if(v&&o&&(t==='multi'?selections(values[n]).some(choice=>!o.includes(choice)):!o.includes(v)&&!(legacy&&allowLegacy))) issues.push({field:n,message:l+' has an invalid value.'});
      else if(t==='multi'&&exclusive&&selections(values[n]).length>1&&selections(values[n]).some(choice=>exclusive.includes(choice))) issues.push({field:n,message:l+' has conflicting choices.'});
      else if(n==='additionalOccupations'&&selections(values[n]).includes(values.occupation)) issues.push({field:n,message:'Choose additional occupations that differ from the primary occupation.'});
      else if(v&&format&&!format.test(v)) issues.push({field:n,message:formatError});
      else if(v&&t==='date'&&(!validDate(v)||v>isoToday())) issues.push({field:n,message:l+' must be a valid date on or before today.'});
      else if(v&&t==='tel'&&!normalizeMobile(v)) issues.push({field:n,message:l+' must use 11 digits starting with 09 or the equivalent +639 format.'});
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
  const age=(dob,date=isoToday())=>Number(date.slice(0,4))-Number(dob.slice(0,4))-Number(date.slice(5)<dob.slice(5));
  const seniorAgeStatus = (dob,date=isoToday()) => validDate(dob) && validDate(date) && dob<=date
    ? (age(dob,date)>=60?'Yes':'No') : '';
  function withSeniorAge(values,date=isoToday()) {
    const seniorAge = seniorAgeStatus(text(values.dob),date);
    const next={...values,seniorAgeStatus:seniorAge,seniorAgeAsOf:seniorAge?date:''};
    if(seniorAge!=='Yes')for(const name of seniorDetails)delete next[name];
    return next;
  }
  const fromRecord=r=>({...r,seniorStatus:r.seniorStatus??(r.senior==null?'':r.senior?'Yes':'No'),soloStatus:r.soloStatus??(r.solo==null?'':r.solo?'Yes':'No'),pwdStatus:r.pwdStatus??(r.pwd==null?'':r.pwd?'Yes':'No')});
  function syncFlags(r) {
    for(const [a,b] of [['seniorStatus','senior'],['soloStatus','solo'],['pwdStatus','pwd']]) if(r[a]) r[b]=r[a]==='Yes'?true:r[a]==='No'?false:null;
    r.age=validDate(r.dob)&&r.dob<=isoToday()?age(r.dob):''; return r;
  }
  const request=(type,values,source,group='')=>({id:id('SUB'),type,values:{...values},requestedChange:String(values.requestedChange??'').trim(),source,group,submitted:isoToday(),status:'Pending Review'});
  const basicRegistrationFields = type => [
    ...publicFields,...personGroups[0][1].filter(isPublicIdentity).map(field=>registrationField(field,type)),
    ...(type==='Update request'?[updateField]:[])
  ];
  function registrationAnswers(member,fields,date) {
    checkSeniorIntake(member,date??isoToday());
    member = withSeniorAge({...member,ageReferenceDate:date??isoToday()},date);
    const adult=isAdult(member.dob,date);
    const allowedFields = onlineActiveFields(adult?fields:fields.filter(field=>!identityKey(field.n)),member);
    const values = clean(member,allowedFields);
    check({...member,...values},allowedFields.map(onlineField),{allowLegacy:false});
    if (member.seniorAgeAsOf) values.seniorAgeAsOf=member.seniorAgeAsOf;
    return {values,allowedFields};
  }
  const livelihoodRegistrationFields = type => registrationGroups(type).flatMap(([,fields])=>fields).filter(field=>
    requiredBusinessFields.includes(field.n) || ['businessOwner','declaredBusinessLocation','seniorAgeStatus','seniorNumber','philhealthStatus','philhealth','voter','voterLoc'].includes(field.n))
      .map(field=>['businessOwner','voter'].includes(field.n)?{...field,req:false}:field);
  function checkMemberAuthority(member,type,index,values,fields) {
    const hasRestrictedAnswers = fields.some(field=>field.restricted && exposedChoice(values[field.n]));
    if(type==='Household registration' && index>0 && hasRestrictedAnswers && member.restrictedAuthority!==true) {
      throw new Error('Confirm that this member is providing their own restricted answers or that you are authorized to provide them.');
    }
  }
  function submit(type,values,declared) {
    if(!declared||!requestTypes.includes(type)||type==='Household registration') throw new Error('Confirm the request details.');
    const fields=basicRegistrationFields(type);
    const v=clean(values,fields); check(v,fields);
    Object.assign(v,registrationAnswers(values,livelihoodRegistrationFields(type)).values);
    const item=request(type,v,{channel:'Public form'});
    return commit(s=>{s.requests.unshift(item);return item;});
  }
  function submitHousehold(address,members,declared) {
    if(!declared||!members.length)throw new Error('Confirm the household and its members.');
    const group=id('HHREQ');
    const fields=basicRegistrationFields('Household registration');
    const rows=members.map((member,index)=>{
      const type='Household registration';
      const v=clean({...address,...member},fields);check(v,fields);
      const {values,allowedFields}=registrationAnswers(member,livelihoodRegistrationFields(type));
      checkMemberAuthority(member,type,index,values,allowedFields);
      return request(type,{...v,...values},{channel:'Public form'},group);
    });
    if(rows.some((r,i)=>rows.slice(0,i).some(x=>exact(r.values,x.values))))throw new Error('A member was entered more than once.');
    return commit(s=>{s.groups.unshift({id:group,source:'Public form',address:withoutIdentity(address),memberIds:rows.map(r=>r.id),submitted:isoToday()});s.requests.unshift(...rows);return {id:group,count:rows.length};});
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
  const findCycle = (state,id) => {
    const cycle = censusCycles(state).find(row=>row.id===id);
    if (!cycle) throw Error('Select a configured Census cycle.');
    return cycle;
  };
  const saveCycle = (state,cycle) => {
    const index = state.censusYears.findIndex(row=>(row.id||cycleId(row.year))===cycle.id);
    if (index<0) state.censusYears.push(cycle);
    else state.censusYears[index]=cycle;
  };
  const validWindow = ({start,end}) => validDate(start) && validDate(end) && start<=end;
  function channelAvailable(cycle,channel,date=isoToday()) {
    const window = cycle?.channels[channel];
    return cycle?.status==='Open' && window?.open && validWindow(window) && window.start<=date && date<=window.end;
  }
  function publicCensusAvailability(state=read()) {
    const cycles = censusCycles(state).filter(cycle=>channelAvailable(cycle,'public'));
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
    else if (opening&&end<isoToday()) issues.end='The collection end date must be today or later.';
    return issues;
  }

  const censusPersonnel=(state=read())=>[...new Map([...D.users,...Object.values(state.users)].map(user=>[user.id,user])).values()];
  function canEnumerate(user) {
    const eligible=user?.permissions ? user.permissions.includes('census-add') :
      ['staff','admin','super','secretary','Staff','Administrator','Secretary'].includes(user?.roleKey||user?.role);
    return Boolean(eligible&&user.status==='Active'&&user.enumeratorEnabled!==false);
  }
  function assignedEnumerator(value,people) {
    if(!value)return null;
    const byId=people.find(user=>user.id===value);
    if(byId)return {id:byId.id,name:byId.name,available:canEnumerate(byId)};
    return {id:'',name:value,available:false};
  }
  function saveEnumerator({id:accountId,name,email,enabled=true}={}) {
    requireCensus('manage');
    if(!BIMS.ui.can('users'))throw Error('User Management permission required.');
    name=text(name);
    if(!/\p{L}/u.test(name)||name.length>160||typeof enabled!=='boolean')throw Error('Enter an eligible enumerator name.');
    return commit(state=>{
      const people=censusPersonnel(state);
      const existing=people.find(user=>user.id===accountId);
      if(accountId&&!existing)throw Error('Select an existing personnel record.');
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
  function assignEnumerator(key,purok,userId,reason) {
    requireCensus('manage');
    const note=requireReason(reason);
    return commit(state=>{
      const cycle=findCycle(state,key);
      if(!['Draft','Open','Under Review'].includes(cycle.status))throw Error('Assignments for finalized and archived cycles are retained.');
      setEnumerator(state,cycle,purok,text(userId),note);
      saveCycle(state,cycle);
      return cycle;
    });
  }

  function configureCensus({year,referenceDate,channels,assignments}) {
    requireCensus('manage');
    if (!Number.isInteger(year)||year<2000||year>2100||!validDate(referenceDate)) {
      throw Error('Enter a valid Census year and reference date.');
    }
    return commit(state=>{
      const existing = censusCycles(state).find(row=>row.id===cycleId(year));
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
function setCensusChannel(cycleKey,channel,open,{confirmed,reason,dates}={}) {
    if (!censusChannels.includes(channel)||typeof open!=='boolean') throw Error('Select an applicable collection control.');
    requireCensus('control-'+channel);
    return commit(state=>{
      const cycle=findCycle(state,cycleKey);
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
  function transitionCensus(cycleKey,status,reason) {
    return commit(state=>{
      const cycle=findCycle(state,cycleKey);
      const previousStatus=cycle.status;
      const permission=Object.hasOwn(censusTransitions[previousStatus]||{},status)
        ? censusTransitions[previousStatus][status] : '';
      if (!permission) throw Error('This Census lifecycle transition is not allowed.');
      requireCensus(permission);
      const at=timestamp();
      if (status==='Open'&&!validDate(cycle.referenceDate)) throw Error('Configure the Census reference date first.');
      if (status==='Closed / Finalized'&&cycle.referenceDate>isoToday()) {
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
  function reopenCensus(cycleKey,{channels,reason}) {
    requireCensus('reopen');
    const why=requireReason(reason);
    const selected=censusChannels.filter(channel=>channels?.[channel]);
    if (!selected.length || Object.keys(channels||{}).some(channel=>!censusChannels.includes(channel))) {
      throw Error('Select public or internal collection to reopen.');
    }
    for (const channel of selected) requireCensus('control-'+channel);
    return commit(state=>{
      const cycle=findCycle(state,cycleKey);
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
      if (referenceDate>isoToday()||effectiveDate>referenceDate||effectiveDate>receipt.enumeratedOn||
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
      const household=review?.household||visit.household||'';
      const dwelling=review?.dwelling||visit.dwelling||'';
      const entry=original?null:{residentId,requestId,visitId:visit.id,referenceDate,effectiveDate,
        purok:visit.address.purok,household,dwelling,age:age(item.values.dob,referenceDate)};
      state.censusLedger.push({cycleId:cycle.id,requestId,residentId,action,entry,receipt:{...receipt},
        effectiveDate,reason:evidence,at,actor:actor()});
      censusAudit(state,cycle,action.toLowerCase(),{source:requestId},at);
      saveCycle(state,cycle);
      return {action,cycleId:cycle.id,residentId};
    });
  }
  function correctCensus(cycleKey,residentId,{purok,household,dwelling,exclude=false,reason}) {
    requireCensus('correct');
    const why=requireReason(reason);
    return commit(state=>{
      const cycle=findCycle(state,cycleKey);
      if (cycle.status!=='Closed / Finalized'||!cycle.versions.length) {
        throw Error('A finalized revision is required for controlled historical correction.');
      }
      const old=[...censusRoster(state,cycle,cycle.versions.at(-1)).values()].find(entry=>entry.residentId===residentId);
      if (!old) throw Error('Select a verified snapshot in the latest finalized revision.');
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
    const households=new Map();
    for (const entry of censusRoster(state,cycle,version).values()) {
      const group=byPurok[entry.purok];
      if (!group) continue;
      group.residents++;
      const band=entry.age==null?'Unknown':entry.age<18?'0-17':entry.age<60?'18-59':'60+';
      group.ageGroups[band]++;
      if (entry.household&&!households.has(entry.household)) households.set(entry.household,entry.purok);
    }
    for (const name of households.values()) byPurok[name].households++;
    const groups=purok?[byPurok[purok]].filter(Boolean):Object.values(byPurok);
    const ageGroups={'0-17':0,'18-59':0,'60+':0,Unknown:0};
    for (const group of groups) for (const band of Object.keys(ageGroups)) ageGroups[band]+=group.ageGroups[band];
    return {cycleId:cycle.id,year:cycle.year,status:cycle.status,referenceDate:version?.referenceDate||cycle.referenceDate||'',
      label:version?'Finalized revision '+version.number:cycle.status==='Closed / Finalized'||cycle.status==='Archived'
        ?'Legacy cycle without a verified revision':'Working Census tally',
      revision:version?.number,available:!!version||!['Closed / Finalized','Archived'].includes(cycle.status),
      residents:groups.reduce((total,group)=>total+group.residents,0),
      households:groups.reduce((total,group)=>total+group.households,0),ageGroups,byPurok};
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
      ? [...censusRoster(state,cycle,cycle.versions.at(-1)).values()] : [];
  }

  function checkOnlineMember(member, type, index, date=isoToday()) {
    const fields = registrationGroups(type).flatMap(([,group])=>group);
    if(type!=='Update request'&&validDate(text(member.dob))&&text(member.dob)<=(date??isoToday())&&
        !isAdult(text(member.dob),date)&&!['','unknown','not_disclosed',nondisclosure].includes(text(member.voter))){
      throw Error('Ordinary voter registration applies from age 18.');
    }
    const {values,allowedFields}=registrationAnswers(member,fields,date);
    checkMemberAuthority(member,type,index,values,allowedFields);
    return values;
  }

  const sampleDocument = Object.freeze({
    name:'bims-fictional-evidence.txt', mime:'text/plain',
    content:'BIMS FICTIONAL SAMPLE\nThis document contains no personal information and is for interface testing only.\n'
  });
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
    'Program participation':['4Ps supporting document','IPs program supporting document','Senior Citizen registration document']
  });
  const programEvidence={
    '4Ps supporting document':(member,housing)=>housing.fourPs==='Yes',
    'IPs program supporting document':(member,housing)=>housing.ips==='Yes',
    'Senior Citizen registration document':member=>confirmedSenior(member)
  };
  const evidenceApplicable=(type,member,housing)=>!programEvidence[type]||programEvidence[type](member,housing);
  function registrationSamples(attachment,attachments,members,housing) {
    if(attachment!=null&&attachments?.length)throw Error('Use one evidence selection per member.');
    const legacy=cleanSampleAttachment(attachment,members.length);
    const ids=new Map(members.map((member,index)=>[member.draftMemberId,index]));
    const seen=new Set();
    if(attachments!=null&&!Array.isArray(attachments))throw Error('Select fictional sample evidence for a current household member.');
    return [
      ...(legacy?[legacy]:[]),
      ...(attachments||[]).map(value=>{
        if(!value||Object.keys(value).some(key=>!['type','memberId','sample'].includes(key))||
            !supportingDocumentTypes.includes(value.type)||!ids.has(value.memberId)||seen.has(value.memberId)){
          throw Error('Select a fictional sample type and a current household member.');
        }
        const member=ids.get(value.memberId);
        const hasSample=Object.hasOwn(value,'sample');
        if(hasSample&&(!isLocalDemo()||value.sample!=='national-id'||value.type!==nationalIdEvidenceType||!nationalIdApplicable(members[member]))){
          throw Error('The fictional National ID sample requires an applicable National ID response for that member.');
        }
        seen.add(value.memberId);
        return {type:value.type,member,...(hasSample?{sample:'national-id'}:{})};
      })
    ].filter(entry=>{
      const applicable=evidenceApplicable(entry.type,members[entry.member],housing);
      if(!applicable&&entry.type==='Senior Citizen registration document')throw Error('Senior Citizen evidence requires an eligible member with a confirmed registration response.');
      return applicable;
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
    if(!canViewDocuments())return null;
    const item=state.requests.find(row=>row.id===requestId);
    if(!item?.source?.visit)return null;
    const visit=state.visits.find(row=>row.id===item.source.visit);
    if(!visit?.housePhoto)return null;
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
    if (!canViewDocuments()) return null;
    return read().requests.find(item=>item.id===requestId)?.supportingDocument||null;
  }
  function profileDocuments(residentId,state=read()) {
    if (!canViewDocuments()||!hasVerifiedIdentity(state.records[residentId]||U.byId[residentId])) return [];
    const current=canonicalResident(residentId,state.aliases);
    return state.requests.filter(item=>item.supportingDocument&&item.status!=='Rejected'&&
      (item.status==='Approved'&&item.residentId&&canonicalResident(item.residentId,state.aliases)===current||
       item.type==='Update request'&&item.status!=='Approved'&&item.verificationTargetId&&
        canonicalResident(item.verificationTargetId,state.aliases)===current))
      .map(item=>({requestId:item.id,submissionStatus:item.status,document:item.supportingDocument}));
  }
  function canReviewDocuments(item,state) {
    return Boolean(item?.supportingDocument&&(decisionQueue(item)||item.status==='Approved')&&canViewDocuments()&&
      BIMS.ui.can(documentPermissions.verify)&&canViewDecisionNotes(item,state)&&!isSelfReview(item)&&
      (!(item.source.channel==='Census'&&!isPublicRegistration(item)&&item.source.cycleId)||censusPermission('review')));
  }
  function supportingSampleForSubmission(requestId) {
    const document=documentForSubmission(requestId);
    if(!document)return null;
    return document.sample==='national-id'?sampleNationalId:sampleDocument;
  }
  function previewSupportingDocument(requestId) {
    return supportingSampleForSubmission(requestId)?.content||null;
  }
  function downloadSupportingDocument(requestId) {
    const sample=BIMS.ui?.can(documentPermissions.download)&&supportingSampleForSubmission(requestId);
    if(!sample)throw Error('Supporting document download permission required.');
    return sample;
  }
  function reviewSupportingDocument(requestId,{status,method,findings,expectedStatus,expectedRevision}={}) {
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if (!canReviewDocuments(item,state)) throw Error('Supporting document verification permission required.');
      checkCensusSourceReview(state,item);
      const document=item.supportingDocument;
      const allowed=document.status==='Under Review' ? ['Verified','Invalid','Replacement Required'] : ['Under Review'];
      if (document.status!==expectedStatus||document.history.length!==expectedRevision||!allowed.includes(status)) throw Error('Select an allowed document status for the current review.');
      const event={...documentedCheck(status,method,findings),previousStatus:document.status,
        reviewer:actor(),reviewerId:BIMS.ui?.reviewAccountId||'',at:timestamp()};
      document.status=status;
      document.history.push(event);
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
  function requireApprovalChecks(item,checks,{duplicates=false}={}) {
    const required=['identity','residency',...(duplicates?['duplicates']:[]),
      ...(['Household registration','Census record'].includes(item.type)?['household']:[]),
      ...(item.supportingDocument?['evidence']:[])];
    for (const key of required) {
      if (checks?.[key]?.status!=='Verified') throw Error(verificationSections[key]+' must be verified before approval.');
    }
    requireDocumentBasis(item,checks);
  }
  function requireDocumentBasis(item,checks) {
    if (Object.values(checks).some(check=>check.status==='Verified'&&check.method==='Supporting document')&&
        item.supportingDocument?.status!=='Verified') {
      throw Error('Verify the supporting document first or record an alternative verification method.');
    }
  }
  function confirmDecision(options) {
    checkIssues(options,current=>current.confirmed===true?[]:[{field:'confirmed',message:'Confirm this review decision before saving.'}]);
  }
  function saveReviewChecks(requestId,checks,target='') {
    if (!BIMS.ui?.can('review-resident')) throw Error('Review permission required.');
    return commit(state=>{
      const item=state.requests.find(row=>row.id===requestId);
      if (!item||!decisionQueue(item)) throw Error('Select an active submission for verification.');
      approvalAccess(state,item);
      checkCensusSourceReview(state,item);
      const selected=normalizedChecks(checks);
      requireDocumentBasis(item,selected);
      if (target) {
        const resident=currentRecords(state).find(row=>row.id===target);
        if (!['Update request','Legacy record'].includes(item.type)||selected.identity.status!=='Verified'||!hasVerifiedIdentity(resident)||
            !verifiedIdentityMatch(item.values,resident)) throw Error('Verify the applicant against the matching official identity.');
        item.verificationTargetId=resident.id;
      } else if (item.verificationTargetId&&selected.identity.status!=='Verified') {
        delete item.verificationTargetId;
      }
      recordChecks(item,selected);
      return item;
    });
  }

  function submittedRegistrationCopy(visit,type) {
    // This projection is returned only to the browser action that just saved this household.
    const allowed=(values,keys)=>Object.fromEntries(keys.filter(key=>values[key]).map(key=>[key,values[key]]));
    return {
      reference:visit.id,date:visit.date,type,
      address:allowed(visit.address,['purok','house','householdNumberStatus','street','streetStatus','landmarkStatus','addressNote','residencyType']),
      housing:allowed(visit.housing,['construction','constructionOther','condition','tenure','tenureOther']),
      members:visit.members.map(member=>allowed(member,['first','middle','last','suffix','dob','sex','civil','relation'])),
      restrictedDetailsExcluded:true
    };
  }
  function submitRegistration({type, address, members, housing, housingMode, declared, attachment, attachments, housePhoto}) {
    if (declared !== true || !requestTypes.includes(type)) throw new Error('Confirm the request details before submitting.');
    if (!Array.isArray(members) || !members.length || type !== 'Household registration' && members.length !== 1) {
      throw new Error('Add the correct number of people for this request.');
    }
    if(housePhoto!=null&&housePhoto!=='fictional-house-sample')throw Error('Select only the provided fictional house photo.');
    const addressFields=onlineActiveFields(registrationAddressFields(type),address||{});
    const cleanAddress=clean(address||{},addressFields);
    check(cleanAddress,addressFields);
    const mode = publicHousingMode(type,housingMode,housing);
    const cleanHousing=mode==='report'?sanitizeHousing(housing,{publicReport:true}):{};
    if(mode==='report')check(cleanHousing,onlineActiveFields(registrationHousingGroups(type).flatMap(([,fields])=>fields),cleanHousing));
    const date=isoToday();
    const cleanMembers=members.map((member,index)=>{
      if(member.draftMemberId!=null&&!/^MEM-[A-F0-9]{20}$/.test(member.draftMemberId))throw Error('Select a current draft member.');
      return {...checkOnlineMember(member,type,index,date),draftMemberId:member.draftMemberId||id('MEM')};
    });
    if(new Set(cleanMembers.map(member=>member.draftMemberId)).size!==cleanMembers.length)throw Error('Draft household member references must be unique.');
    const samples=registrationSamples(attachment,attachments,cleanMembers,cleanHousing);
    if (cleanMembers.some((member, index) => cleanMembers.slice(0, index).some(previous => exact(member, previous)))) {
      throw new Error('A member was entered more than once.');
    }

    return commit(state => {
      const open=censusCycles(state).filter(cycle=>channelAvailable(cycle,'public',date));
      const at=timestamp();
      const receipt=open.length===1?censusReceipt(open[0],'public',date,date,at):null;
      const reference = id('REG');
      const source = {channel:'Public form',collection:'Public registration',visit:reference,reference,receivedAt:at};
      const residentAddress=Object.fromEntries(Object.entries(cleanAddress).filter(([key])=>['purok','house','street','since','residencyType'].includes(key)));
      const rows=cleanMembers.map(({draftMemberId,...member})=>({...request(type,{...residentAddress,...member},
        demoIdentityFields.some(field=>member[field.n])?{...source,identityDemo:true}:source,reference),draftMemberId}));
      for(const sample of samples){
        const row=rows[sample.member];
        row.supportingDocument={id:id('EVID'),type:sample.type,...(sample.sample?{sample:sample.sample}:{}),status:'Pending Verification',receivedAt:at,history:[]};
      }
      const visit={
        id: reference,date,receivedAt:at,collection:'Public registration',...(receipt?{censusReceipt:receipt}:{}),
        status: 'Pending Review', sourceReference: reference, household: '', dwelling: '',
        address:cleanAddress,housingMode:mode,housing:cleanHousing,members:cleanMembers,memberIds:rows.map(row=>row.id),
        ...(housePhoto?{housePhoto:{id:id('PHOTO'),type:'Fictional dwelling photo'}}:{})
      };
      state.visits.unshift(visit);
      state.requests.unshift(...rows);
      return {id:reference,count:rows.length,copy:submittedRegistrationCopy(visit,type)};
    });
  }

  const submitOnlineCensus = submitRegistration;

  function reviewActor() {
    const accountId=BIMS.ui?.reviewAccountId;
    return {operator:actor(),...(accountId?{operatorId:accountId}:{})};
  }

  function submitStaff(values) {
    if(!BIMS.ui?.can('edit'))throw Error('Staff edit permission required.');
    checkSeniorIntake(values,isoToday());
    values=withSeniorAge(voterWrite({...values,ageReferenceDate:isoToday()}));
    const fields=activeFields(staffIntakeGroups.flatMap(([,list])=>list),values),v=clean(values,fields);check({...v,ageReferenceDate:isoToday()},fields);
    const item=request('Staff entry',v,{channel:'Staff entry',...reviewActor(),receivedAt:timestamp()});
    return commit(s=>{s.requests.unshift(item);log(s,'Submitted',item.id,'Staff entry');return item;});
  }

  const migrationKinds=['Current resident','Historical resident','Historical Census'];
  const migrationDates=[
    f('source_kind','Source record type','select',migrationKinds),
    f('source_year','Source year'),f('source_date','Source record date','date')
  ];
  const historicalMigration=item=>item.source?.channel==='Migration'&&Boolean(
    item.source.kind&&item.source.kind!==migrationKinds[0]||item.source.year&&item.source.year<+isoToday().slice(0,4));
  function migrationLinkOnly(item,resident) {
    if (item.source?.channel!=='Migration') return false;
    return historicalMigration(item)||Boolean(item.source.date&&resident?.updated&&item.source.date<resident.updated);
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
    const year=yearText?Number(yearText):date&&validDate(date)?+date.slice(0,4):0;
    const issues=[];
    if(!reference||!sourceRecord) issues.push('Enter the source reference and record ID.');
    if(!migrationKinds.includes(kind)) issues.push('Select a valid source record type.');
    if(date&&(!validDate(date)||date>isoToday())) issues.push('Enter a valid source date on or before today.');
    if(yearText&&(!/^\d{4}$/.test(yearText)||year<1||year>+isoToday().slice(0,4))) issues.push('Enter a valid source year.');
    if(year&&date&&validDate(date)&&year!==+date.slice(0,4)) issues.push('Source year and date must agree.');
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
        staged.push(request('Legacy record',prepared.values,{channel:'Migration',batch,filename,sheet,line,reference,sourceRecord,sourceType,kind,year:year||undefined,date:date||undefined,...reviewActor(),relatedReferences:Object.fromEntries(migrationReferences.map(({n})=>[n,text(values[n])]).filter(([,v])=>v)),raw:withoutIdentity(originals)}));
      }
      for(const item of staged.reverse()) s.requests.unshift(item);
      if(staged.length) {
        s.batches.unshift({id:batch,filename,sheet,sourceType,date:isoToday(),count:staged.length,total:rows.length});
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
    if ([...staffFields,...onlinePersonFields].some(field=>field.restricted&&!canField(field)&&exposedChoice(item.values[field.n]))) return true;
    const housing=state.visits.find(visit=>visit.id===item.source.visit)?.housing;
    return housingFields.some(field=>field.restricted&&!canField(field)&&housing?.[field.n]);
  }
  function canViewDecisionNotes(item,state=read()) {
    return Boolean(BIMS.ui?.can('review-resident')&&!restrictedReviewData(state,item));
  }
  function approvalAccess(state,item) {
    if (isSelfReview(item)) throw Error('A different authorized account must review this staff entry.');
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
  function createVerified(state,item,values) {
    // Source-only answers remain in the original submissions and census snapshots.
    const v=Object.fromEntries(staffFields.filter(f=>Object.hasOwn(values,f.n)).map(f=>[f.n,values[f.n]]));
    pruneInactive(v,staffFields);
    check(v,reviewFields(item,activeFields(staffFields,v)));
    const next=syncFlags({...v,id:id('RES-'+D.BARANGAY.code),barangay:D.BARANGAY.name,status:'Verified',verificationStatus:'Verified',household:'',updated:isoToday(),updatedBy:actor()});
    state.records[next.id]=next;
    return next.id;
  }
  function recordDecision(state,item,status,reason) {
    const reviewedAt=timestamp(), reviewAccountId=BIMS.ui?.reviewAccountId || '';
    Object.assign(item,{status,reviewer:actor(),reviewAccountId,reviewed:isoToday(),reviewedAt,reason});
    item.history=[...(item.history||[]),{status,reason,date:isoToday(),at:reviewedAt,reviewer:actor(),
      reviewAccountId,...(item.residentId?{residentId:item.residentId}:{})}];
    updateCensusStatus(state,item);
    reviewAudit(state,status,item.id,item.residentId);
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
      for(const f of staffFields.filter(canField)){
        if(!(options.selected||[]).includes(f.n))continue;
        const value=String(secondary.values[f.n]??'').trim();
        if(value&&value!==String(values[f.n]??'')){values[f.n]=value;selected.push(f.n);}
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
  function decide(requestId,status,options={}) {
    if(!BIMS.ui?.can('review-resident'))throw new Error('Review permission required.');
    return commit(s=>{
      const item=s.requests.find(r=>r.id===requestId);
      if(!item||item.status!=='Pending Review')throw new Error('This submission is not pending.');
      checkCensusSourceReview(s,item);
      const reason=String(options.reason??'').trim();
      approvalAccess(s,item);
      if(status!=='Approved') {
        if(!['Needs Correction','On Hold','Rejected'].includes(status)||!reason)throw new Error('A review reason is required.');
      } else {
        if(options.verified!==true)throw Error('Verify the identity and source first.');
        if(!reason)throw Error('Record a review reason for this approval.');
        const official=currentRecords(s);
        const current=official.find(r=>r.id===options.target);
        const candidates=matches(item.values,official);
        const checks=options.checks?normalizedChecks(options.checks):item.reviewChecks;
        let needsDuplicates=options.mode==='link'||candidates.length>0;
        if(options.mode==='link') {
          if(!hasVerifiedIdentity(current))throw Error('Select a verified resident. Complete resident verification before linking a pending record.');
          if(!verifiedIdentityMatch(item.values,current))throw Error('The submission and verified resident identity do not match. Resolve the names and birth date before linking.');
          const next=fromRecord(current);
          // Apply only deliberately selected, nonblank fields. Household and occupancy changes use their own records.
          const requested=new Set(options.selected||[]);
          if(migrationLinkOnly(item,current)&&(requested.size||options.cleared?.length)) throw Error('An older or historical source can be linked without changing the official record.');
          const selected=[...requested].filter(name=>{
            const field=staffFields.find(field=>field.n===name);
            return field&&canField(field)&&text(options.corrections?.[name]??item.values[name]);
          });
          const cleared=options.cleared||[];
          for(const name of cleared) {
            const field=staffFields.find(field=>field.n===name&&field.t==='multi'&&canField(field));
            if(item.type!=='Update request'||!field||requested.has(name)) throw Error('Choose one change per field. Only authorized multi-select fields can be explicitly cleared.');
            next[name]='';
          }
          const changes=[...new Set([...selected,...cleared])];
          for(const field of staffFields.filter(f=>selected.includes(f.n)&&canField(f))) {
            const incoming=String(options.corrections?.[field.n]??item.values[field.n]??'').trim();
            if(!incoming)continue;
            if(field.n==='voter' && incoming!==item.values.voter && !voterChoices.includes(incoming)) throw Error('Select a valid reported voter registration status.');
            if(current.household&&publicGroups[1][1].some(f=>f.n===field.n)&&String(current[field.n]??'')!==incoming)throw new Error('Manage changes to linked addresses through Households and Occupancy.');
            next[field.n]=incoming;
          }
          if(changes.length) {
            clearUnselectedVoterLocation(next,current,selected);
            if(selected.includes('voterLoc') && next.voter!=='registered_elsewhere' && next.voterLoc!==current.voterLoc) {
              throw Error('Apply Registered elsewhere before changing its location.');
            }
            const relevant=staffFields.filter(f=>canField(f)&&(changes.includes(f.n)||conditionKeys(f).some(key=>changes.includes(key))));
            for(const field of relevant) {
              if(fieldActive(field,next)) continue;
              if(selected.includes(field.n) && text(next[field.n]) && next[field.n]!==current[field.n]) throw Error('Apply the matching parent choice before its details.');
              if(conditionKeys(field).some(key=>changes.includes(key))) next[field.n]='';
            }
            check(next,reviewFields(item,activeFields(relevant,next)));
            if(matches(next,official).some(r=>r.id!==current.id&&verifiedIdentityMatch(next,r))&&['first','middle','last','suffix','dob'].some(n=>next[n]!==current[n]))throw new Error('Selected identity changes would match another record.');
            s.records[current.id]=syncFlags({...next,updated:isoToday(),updatedBy:actor()});item.appliedFields=relevant.map(f=>f.n).filter(n=>String(next[n]??'')!==String(current[n]??''));
          }
          item.residentId=current.id;
        } else if(options.mode==='new') {
          if(item.type==='Update request')throw new Error('An update request must link to an existing identity.');
          if(historicalMigration(item)) throw Error('Historical sources must link to an existing verified identity.');
          const pending=pendingMatches(item.values,item.id,s);
          needsDuplicates ||= pending.length>0;
          if(candidates.some(row=>verifiedIdentityMatch(item.values,row))) throw Error('A matching official identity exists. Link the verified ID after review.');
          if(pending.some(row=>verifiedIdentityMatch(item.values,row.values))) throw Error('Compare and resolve the matching pending submission before creating an identity.');
          if((candidates.length||pending.length)&&options.distinct!==true) throw Error('Compare all candidates and document why this is a different person.');
          item.residentId=createVerified(s,item,item.values);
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
      recordDecision(s,item,status,reason);
      if(status==='Approved'&&item.appliedFields?.length){s.audit[0].before=withoutIdentity(U.byId[item.residentId]||{});s.audit[0].after=withoutIdentity(s.records[item.residentId]);}
      return item;
    });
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
      const match=verifiedIdentityMatch(original.values,replacement.values)||
        (compatibleNames(original.values,replacement.values)&&!validDate(original.values.dob)&&validDate(replacement.values.dob));
      if(original.type!==replacement.type||!match) {
        throw Error('Confirm matching identity details and request type before linking a corrected source.');
      }
      original.resubmittedAs=replacement.id;
      replacement.corrects=original.id;
      const event={reason:note,date:isoToday(),at:timestamp(),reviewer:actor(),action:'Corrected source linked'};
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
      (!record.household||!linkedAddressFields.has(field.n)))])
      .filter(([,fields])=>fields.length);
  }
  function saveResident(record,reason='Staff correction') {
    if(!BIMS.ui?.can('residents')||!BIMS.ui.can('edit'))throw Error('Resident edit permission required.');
    const note=requireReason(reason);
    commit(s=>{
      const previous=s.records[record.id]||U.byId[record.id];
      if(!previous||previous.status==='Archived')throw Error('Select an active resident record. Create identities through Resident Submissions.');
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
      const candidate={...previous,...clean(record,supplied)};
      const changes=supplied.filter(field=>fieldActive(field,candidate,staffFields,false));
      if(!changes.length) return;
      const next={...previous,...clean(record,changes)};
      const names=new Set(changes.map(field=>field.n));
      for(const field of editable){
        if(conditionKeys(field).some(name=>names.has(name))&&!fieldActive(field,next,staffFields,false))next[field.n]='';
      }
      const relevant=editable.filter(field=>names.has(field.n)||conditionKeys(field).some(name=>names.has(name)));
      check(next,relevant.filter(field=>fieldActive(field,next,staffFields,false)));
      if(names.has('purok')&&!D.PUROKS.includes(next.purok))throw Error('Select a valid purok.');
      if(verifiedIdentityFields.some(name=>names.has(name))&&currentRecords(s).some(row=>row.id!==previous.id&&verifiedIdentityMatch(next,row))){
        throw Error('Possible duplicate. Use Duplicate Review.');
      }
      const updated=names.has('voter')||names.has('voterLoc')?voterWrite(next,previous):next;
      s.records[previous.id]=syncFlags({...preserveIdentity(updated,previous),updated:isoToday(),updatedBy:actor()});
      log(s,'Updated',previous.id,note,previous.id);
      s.audit[0].before=withoutIdentity(previous);
      s.audit[0].after=withoutIdentity(s.records[previous.id]);
    });
    applyRecords();
  }
  function verifyResident(residentId,checks,reason,confirmed) {
    if (!BIMS.ui?.can('review-resident')||!BIMS.ui.can('edit')) throw Error('Resident verification permission required.');
    const note=requireReason(reason);
    confirmDecision({confirmed});
    return commit(state=>{
      const records=currentRecords(state);
      const resident=records.find(row=>row.id===residentId);
      if (resident?.status!=='Pending Verification') throw Error('Select a record awaiting verification.');
      approvalAccess(state,{source:{},values:resident});
      if (!text(resident.first)||!text(resident.last)||!validDate(resident.dob)||!D.PUROKS.includes(resident.purok)) {
        throw Error('Correct the identity and address details before verification.');
      }
      const candidates=matches(resident,records.filter(row=>row.id!==residentId));
      if (candidates.some(row=>hasVerifiedIdentity(row)&&verifiedIdentityMatch(resident,row))) {
        throw Error('Resolve the matching verified identity before verification.');
      }
      const proof=normalizedChecks(checks);
      requireApprovalChecks(resident,proof,{duplicates:candidates.length>0});
      const verified={...resident,status:'Verified',verificationStatus:'Verified',updated:isoToday(),updatedBy:actor()};
      recordChecks(verified,proof);
      verified.verificationHistory.at(-1).reason=note;
      state.records[residentId]=verified;
      reviewAudit(state,'Verified resident',residentId,residentId);
      return verified;
    });
  }
  function saveVisit(visit,submit=false) {
    return commit(s=>{
      const prev=s.visits.find(v=>v.id===visit.id);
      requireCensus(prev?'edit':'add');
      if(prev&&prev.status!=='Draft')throw Error('Submitted census snapshots cannot be overwritten.');
      if(visit.id&&!prev)throw Error('Select an existing Census draft.');
      const cycle=findCycle(s,cycleId(visit.year));
      if(prev && prev.year!==cycle.year) throw Error('A draft cannot be assigned to another Census cycle.');
      const today=isoToday(), at=timestamp();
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
      const source={id:prev?.id||id('Census'),createdBy:prev?.createdBy||actor(),
        ...(prev?.encodedAt||!prev?{encodedAt:prev?.encodedAt||at}:{}),cycleId:cycle.id,
        ...(receipt?{receivedAt:at,censusReceipt:receipt}:{}),collection:'Staff census'};
      const members = visit.members.map(member=>{
        const original=prev?.members.find(previous=>exact(previous,member));
        const linked = visit.household && D.residents.find(record=>record.household===visit.household && exact(record,member));
        const {seniorStatus,senior,...answers}=voterWrite(preserveIdentity(member,original),original||linked);
        for(const field of censusIntakeFields.filter(field=>!canField(field))){
          if(Object.hasOwn(original||{},field.n))answers[field.n]=original[field.n];
          else delete answers[field.n];
        }
        if(submit)checkSeniorIntake({...answers,seniorStatus},visit.date||'');
        const classified=withSeniorAge(answers,visit.date || '');
        if(classified.seniorNumber===undefined) delete classified.seniorNumber;
        return classified;
      });
      visit={...source,year:cycle.year,date:text(visit.date),intakeMethod:visit.intakeMethod,
        sourceReference:text(visit.sourceReference),household:text(visit.household),dwelling:text(visit.dwelling),
        address:clean(visit.address||{},onlineAddressFields),housing:visit.housing,members};
      const housingRules = prev ? prev.housingRules : 1;
      let housing = {...visit.housing};
      for (const field of housingFields.filter(field=>!canField(field))) {
        if (Object.hasOwn(prev?.housing||{},field.n)) housing[field.n]=prev.housing[field.n];
        else delete housing[field.n];
      }
      if(submit){
        if(!visit.members.length)throw new Error('Add at least one resident.');
        checkIssues(visit.address,current=>D.PUROKS.includes(current.purok)?[]:[{field:'purok',message:'Select a purok.'}],['a_']);
        const {household}=censusLinks(s,visit.address,visit.household,visit.dwelling,visit.date);
        const reuse = household && !housingFields.some(field=>text(housing[field.n]));
        housing = reuse ? {} : sanitizeHousing(housing,{required:Boolean(housingRules),previous:prev?.housing,programReferences:true});
        const rows=visit.members.map((m,index)=>{
          const context={...m,ageReferenceDate:visit.date};
          const fields = activeFields(censusIntakeFields,context);
          const member = clean(m,fields);
          if(m.seniorAgeAsOf) member.seniorAgeAsOf=m.seniorAgeAsOf;
          const v={...visit.address,...member,relation:m.relation||''};check(v,publicFields,{prefixes:['a_','m'+index+'_']});
          check({...member,ageReferenceDate:visit.date},fields,{prefixes:['m'+index+'_']});
          if(member.dob>visit.date)throw new Error('Birth date cannot be after the visit.');
          return request('Census record',v,{channel:'Census',collection:'Staff census',visit:visit.id,year:visit.year,
            cycleId:cycle.id,reference:text(visit.sourceReference),...reviewActor(),receivedAt:at},visit.id);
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
  function mergeResidents(keepId,otherId,reason,verified) {
    if(!BIMS.ui?.can('duplicates')||!BIMS.ui.can('review-resident')||verified!==true||!text(reason)) {
      throw Error('Duplicate merge requires permission, verification and a reason.');
    }
    return commit(s=>{
      const residents=currentRecords(s);
      const keep=residents.find(r=>r.id===keepId),other=residents.find(r=>r.id===otherId);
      if(keepId===otherId||!hasVerifiedIdentity(keep)||!hasVerifiedIdentity(other)) throw Error('Select two different verified identities.');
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
      s.records[keepId]={...keep,legacyIds:[...new Set([...(keep.legacyIds||[]),otherId,...(other.legacyIds||[])])]};
      s.records[otherId]={...other,status:'Archived',mergedInto:keepId};
      s.aliases[otherId]=keepId;for(const id of Object.keys(s.aliases))if(s.aliases[id]===otherId)s.aliases[id]=keepId;
      for(const family of Object.values(s.families)){
        family.members=family.members.map(m=>m.resident===otherId?{...m,resident:keepId}:m);
        family.members=family.members.filter((m,i,a)=>a.findIndex(x=>x.resident===m.resident)===i);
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
  function saveBusiness(values, existingId = '') {
    if (!BIMS.ui?.can('businesses') || !BIMS.ui?.can('edit')) throw Error('Business registry edit permission required.');
    const existing = existingId && D.businesses.find(b => b.id === existingId);
    if (existingId && !existing) throw Error('This business record is unavailable.');
    const fields = ['name', 'category', 'categoryOther', 'purok', 'address', 'status', 'owner', 'ownerName', 'permit'];
    const record = Object.fromEntries(fields.map(key => [key, String(values[key] ?? '').trim()]));
    if (!record.name || !businessLocations.includes(record.purok) ||
        !businessStatuses.includes(record.status) || !businessCategories.includes(record.category)) {
      throw Error('Enter the business name, then select a valid type, location and status.');
    }
    checkIssues(record,current=>current.purok==='Unknown'&&current.status!=='Pending Verification'?
      [{field:'status',message:'An unknown business location must remain pending verification.'}]:[]);
    if (record.category !== 'Other') record.categoryOther = '';
    else if (!Object.hasOwn(values,'categoryOther')) record.categoryOther=existing?.categoryOther || '';
    if (record.owner) {
      if (record.owner !== existing?.owner && !BIMS.ui.can('residents')) {
        throw Error('Resident Records permission is required to link a resident owner.');
      }
      const owner = D.residents.find(r => r.id === record.owner);
      if (!owner || (owner.status !== 'Verified' && existing?.owner !== owner.id)) {
        throw Error('Select a verified resident as the owner.');
      }
      record.ownerName = U.fullName(owner);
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
        updated: isoToday(), updatedBy: actor()
      };
      log(state, existingId ? 'Updated business' : 'Added business', businessId, '', record.owner);
      return state.businesses[businessId];
    });
  }

  const lifeEventTypes=['Birth','Marriage','Death','Transfer of Residency','Change of Address','Change of Civil Status','Separation','Other'];
  const lifeCivilStatuses=['Single','Married','Widowed','Separated','Annulled'];
  const civilEvent=type=>['Marriage','Change of Civil Status','Separation'].includes(type);
  const residencyEndEvent=type=>['Death','Transfer of Residency'].includes(type);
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
    if(!validDate(date)||date>isoToday()||validDate(resident.dob)&&date<resident.dob)throw Error('Enter the actual event date on or before today and on or after the birth date.');
    if(type==='Birth'&&resident.dob!==date)throw Error('A birth event must match the verified birth date. Resolve discrepancies through resident verification.');
    if(type==='Death'&&validDate(resident.residencyEndedOn)&&date<resident.residencyEndedOn) throw Error('The death date precedes verified relocation. Reconcile the event dates before approval.');
    if(type==='Death'&&resident.status==='Deceased') throw Error('This resident already has a recorded deceased status. Use controlled review for corrections.');
    if(['Change of Address','Transfer of Residency'].includes(type)&&resident.status!=='Verified') throw Error('Only current verified residents may record a relocation.');
    if(['Birth','Death','Transfer of Residency'].includes(type)&&lifeEvents(state).some(row=>row.id!==except&&
        canonicalResident(row.resident,state.aliases)===resident.id&&row.type===type&&
        (['Submitted','Under Review'].includes(row.status)||row.status==='Approved'&&(row.workflowVersion||type==='Birth'&&row.date===resident.dob)))) {
      throw Error('This resident already has an active report of this event.');
    }
  }
  function recordLifeEvent(values) {
    if(!lifePermission('edit'))throw Error('Life Events recording permission required.');
    const residentId=text(values.resident),type=text(values.type),date=text(values.date),docs=text(values.docs);
    const civil=civilEvent(type)?text(values.civil):'';
    const purok=type==='Change of Address'?text(values.purok):'';
    const street=type==='Change of Address'?text(values.street):'';
    checkIssues({type,docs},current=>[
      ...(!lifeEventTypes.includes(current.type)?[{field:'type',message:'Select the event type.'}]:[]),
      ...(!text(current.docs)||text(current.docs).length>200?[{field:'docs',message:'Enter a supporting record reference of up to 200 characters.'}]:[])
    ]);
    if(civilEvent(type)&&!lifeCivilStatuses.includes(civil))throw Error('Select the verified civil status.');
    if(type==='Change of Address'&&!D.PUROKS.includes(purok))throw Error('Select the verified destination purok.');
    return commit(state=>{
      const resident=lifeResident(state,residentId);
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
      if(status==='Rejected') return eventOutcome(state,event,status,reason,resident?.id||event.resident);
      if(!text(event.docs)||event.docs==='\u2014') throw Error('Record a supporting reference before approving.');
      checkLifeEvidence(state,resident,event.type,event.date,event.id);
      const changes={};
      let impact;
      if(residencyEndEvent(event.type)) {
        impact=endMembership(state,resident,event,reason);
        Object.assign(changes,{household:'',relation:'',verificationStatus:'Verified',
          status:event.type==='Death'?'Deceased':'Transferred',
          [event.type==='Death'?'deathDate':'residencyEndedOn']:event.date,lifeStatusEvent:event.id});
      }
      if(civilEvent(event.type)&&event.civil) changes.civil=event.civil;
      if(event.type==='Change of Address') {
        if(!D.PUROKS.includes(event.purok)) throw Error('Record the verified new address before approval.');
        if(resident.household) {
          if(resident.purok!==event.purok||text(resident.street)!==event.street)throw Error('Update the linked household address through Dwellings & Occupancy before approval.');
        } else Object.assign(changes,{purok:event.purok,street:event.street,since:event.date,house:''});
      }
      const before=Object.fromEntries(Object.keys(changes).map(key=>[key,resident[key]??'']));
      if(Object.keys(changes).length)state.records[resident.id]={...resident,...changes,updated:isoToday(),updatedBy:actor()};
      return eventOutcome(state,{...event,resident:resident.id,workflowVersion:1,purokAtEvent:resident.purok,
        ...(residencyEndEvent(event.type)?{effects:{before,household:impact}}:{})},status,reason,resident.id);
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
      if(resident?.id!==event.resident||resident.status!=='Deceased'||resident.lifeStatusEvent!==event.id||
          resident.deathDate!==event.date||resident.household)throw Error('Reconcile later resident changes before correction.');
      const impact=event.effects.household;
      if(impact) {
        const household=state.households[impact.household]||D.households.find(row=>row.id===impact.household);
        if(!household||household.head!==impact.head||household.members.includes(resident.id)||
            state.membershipHistory.some(row=>row.resident===resident.id&&row.to&&row.date>=event.date&&row.event!==event.id)) {
          throw Error('Reconcile later household assignments before correction.');
        }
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
      state.records[resident.id]={...resident,...event.effects.before,updated:isoToday(),updatedBy:actor()};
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
  BIMS.residentWorkflow={lifeEventTypes,lifeCivilStatuses,lifeEvents,canReviewLifeEvent,recordLifeEvent,reviewLifeEvent,correctDeath,deceasedRegistry,deceasedCensusHistory,deceasedReport,isPublicRegistration,censusPermission,censusCycles,channelAvailable,publicCensusAvailability,
    censusPersonnel,canEnumerate,assignedEnumerator,saveEnumerator,assignEnumerator,configureCensus,setCensusChannel,transitionCensus,reopenCensus,censusPeriodIssues,meaningfulReason,confirmCensusEligibility,correctCensus,censusMethods,
    censusReport,censusPrintData,latestCensusReport,censusRevisionMembers,submitRegistration,onlineAddressFields,registrationAddressFields,registrationHousingGroups,incomeRanges,contactLabels,normalizeMobile,exposedChoice,onlinePersonGroups,onlinePersonFields,onlineHousingGroups,onlineHousingFields,housingReportGroups,housingReportFields,housingModeLabels,publicHousingMode,occupancyIndex,currentOccupancies,moveIn,moveOut,reviewHousing,registrationGroups,checkOnlineMember,submitOnlineCensus,publicGroups,publicFields,staffGroups,staffIntakeGroups,staffHistoryGroups,staffFields,personGroups,censusPersonFields,censusIntakeFields,housingGroups,housingFields,updateField,requestTypes,csvFields,migrationReferences,migrationDates,migrationKinds,prepareMigration,migrationKey,historicalMigration,migrationLinkOnly,eligibleMigrationLinks,approveMigrationLinks,
    identityPreviewFields,residentEditGroups,sampleDocument,sampleHousePhoto,sampleNationalId,nationalIdEvidenceType,nationalIdApplicable,nationalIdDemoAvailable:isLocalDemo,supportingExamples,incomeSummary,evidenceApplicable,housePhotoForSubmission,supportingDocumentTypes,documentStatuses,reviewMethods,verificationSections,verificationStatuses,
    canViewDocuments,canReviewDocuments,documentForSubmission,profileDocuments,supportingSampleForSubmission,previewSupportingDocument,downloadSupportingDocument,
    reviewSupportingDocument,saveReviewChecks,verifyResident,decisionQueue,
    read,commit:commitShared,log,id,age,seniorAgeStatus,withSeniorAge,isoToday,clean,validate,check,matches,matchIndex,duplicatePairs,exact,verifiedIdentityMatch,pendingMatches,canViewDecisionNotes,canViewReviewAudit,isSelfReview,canField,activeFields,fromRecord,submit,submitHousehold,submitStaff,stageImport,checkIssues,decide,mergePending,reopen,linkCorrection,saveResident,saveVisit,mergeResidents,isFarmer,farmProfile,farmingTypes,relationships,selections,fieldActive,normalizeImport,businessStatuses,businessCategories,businessLocations,isLocalEstablishment,saveBusiness,applyRecords,validDate,actor,verifiedResidents,hasVerifiedIdentity,voterLabels,voterClassification,voterReviewNeeded,voterSummary,displayField,identityAggregateEnabled,identityAggregate};
})();

