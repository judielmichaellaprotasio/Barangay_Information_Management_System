/* Build printable projections from the same field definitions as intake. */
(function () {
  const {data:D,util:U,ui:X,residentWorkflow:W,workspaceUI:H}=BIMS;
  const redacted='Restricted / Redacted', missing='Not provided', inapplicable='Not applicable';
  const contacts=new Set(['contact','contactProxy','email','contactMethod','contactPerson','contactRelationship','contactPermission','contactException','alternativeContact']);
  const identifiers=new Set(['philhealth','seniorNumber','pwdNumber','fourPsNumber','ipsNumber']);
  const householdFields=new Set(['hhRole','hhHead','relation']);
  const name=values=>[values?.first,values?.middle,values?.last,values?.suffix].filter(Boolean).join(' ');
  const presence=provided=>provided?'Provided':missing;
  const identityAttachment=document=>document?.type==='Identity evidence (sample)'||W.supportingExamples.Identity.includes(document?.type);
  const applicable=(field,values,fields)=>W.fieldActive(field,values,fields);
  const individualField=(field,profile=false)=>W.canField(field)&&!identifiers.has(field.n)&&
    (!contacts.has(field.n)||X.can('residents'))&&(!profile||!householdFields.has(field.n)||X.can('households'))&&
    (field.n!=='requestedChange'||X.can('review-resident'));

  const fieldSections=[
    ['Employment and occupations',['employment','occupation','additionalOccupations','occupationOther']],
    ['Individual annual income',['individualIncome']],
    ['Business Information',['businessOwner','declaredBusinessName','declaredBusinessType','declaredBusinessTypeOther','declaredBusinessPurok','declaredBusinessLocation']],
    ['Voter information',['voter','voterLoc']],
    ['Senior Citizen information',['seniorStatus','seniorAgeStatus','seniorAgeAsOf','seniorRegistration','seniorNumber','seniorNumberException']],
    ['PWD information',['pwdStatus','pwdClass','pwdClassOther','pwdNumber']],
    ['Indigenous affiliation',['ip','tribe','tribeOther']],
    ['Household annual income',['householdIncome']]
  ];
  function organize(groups) {
    return H.presentationGroups(groups).flatMap(([title,fields])=>{
      const remaining=new Map(fields.map(field=>[field.n,field]));
      const selected=fieldSections.flatMap(([heading,keys])=>{
        const included=keys.flatMap(key=>{
          const field=remaining.get(key);
          remaining.delete(key);
          return field?[field]:[];
        });
        return included.length?[[heading,included]]:[];
      });
      if(title==='Education & livelihood'){
        const farming=[...remaining.values()].filter(field=>/^(farming|cropProducts|livestockProducts|poultryProducts|aquacultureProducts|fishing)/.test(field.n));
        for(const field of farming)remaining.delete(field.n);
        if(farming.length)selected.push(['Farming and agricultural information',farming]);
      }
      return [
        ...(remaining.size?[[title==='Health information'?'Health and government programs':title,[...remaining.values()]]]:[]),
        ...selected
      ];
    });
  }

  function showAnswer(field,values,fields,allowed,inScope=true) {
    if(!inScope)return inapplicable;
    // Avoid disclosing a restricted parent answer through the state of a dependent field.
    const dependencies=Array.isArray(field.when)?[field.when[0]]:field.depends||[];
    const hidesDependency=dependencies.some(key=>fields.some(parent=>parent.n===key&&!allowed(parent)));
    if(hidesDependency)return redacted;
    if(!applicable(field,values,fields))return inapplicable;
    if(!allowed(field))return redacted;
    const answer=values[field.n];
    if(answer==null||answer===''||typeof answer==='string'&&!answer.trim())return missing;
    if(field.t==='multi')return W.selections(answer).join(', ')||missing;
    if(field.t==='check'&&['true','false'].includes(answer))return answer==='true'?'Yes':'No';
    if(answer==='Not disclosed'||answer==='not_disclosed')return 'Prefer not to disclose';
    return field.labels?.[answer]??W.displayField(field,values);
  }

  const fieldLabel=field=>field.n==='declaredBusinessTypeOther'?'Specify nature of business':field.l;
  function fieldBlocks(groups,values,allowed,options={}) {
    const fields=groups.flatMap(([,group])=>group);
    return organize(groups).map(([title,list])=>({
      title:(options.prefix||'')+title,
      fields:list.filter(field=>!options.suppliedOnly||Object.hasOwn(values,field.n)&&allowed(field))
        .map(field=>[fieldLabel(field),showAnswer(field,values,fields,allowed,options.inScope)])
    })).filter(section=>section.fields.length);
  }

  function submission(copy) {
    const permission=group=>field=>W.publicCopyAllows(group,field.n);
    const memberGroups=W.registrationGroups(copy.type).filter(([title])=>title!=='Person submitting this information');
    const title=copy.type==='Household registration'?'Household Registration Form':
      copy.type==='Update request'?'Information Update Submission Copy':'Registration Submission Copy';
    return {
      title,filename:copy.reference+'-submission-copy',registrationCopy:true,pdfContinuation:title+' | '+copy.reference,
      metadata:[['Submission reference',copy.reference],['Date submitted',copy.date],['Request type',copy.type],['Status','Pending verification']],
      note:copy.type==='Update request'?
        'Proposed changes submitted for review. The official resident record remains subject to staff verification. This submission copy has no certificate status.':
        'Copy of submitted information for verification. This is not an official certificate or a verified resident or Census record.',
      sections:[
        ...fieldBlocks([['Address and residency',W.registrationAddressFields(copy.type)]],copy.address,permission('address')),
        {title:'Housing response',fields:[['Household housing information',W.housingModeLabels[copy.housingMode]],
          ['Dwelling photo evidence',presence(copy.housePhotoProvided)],
          ['Household supporting evidence',presence(copy.householdEvidenceProvided)]]},
        ...fieldBlocks(W.registrationHousingGroups(copy.type),copy.housing,permission('housing'),{inScope:copy.housingMode==='report'}),
        ...copy.members.flatMap((member,index)=>{
          const prefix=copy.members.length>1?'Member '+(index+1)+' · ':'';
          const evidence=copy.evidence[index];
          const sections=fieldBlocks(memberGroups,member,permission('member'),{prefix});
          const personal=sections.find(section=>section.title===prefix+'Personal information');
          const dobIndex=personal?.fields.findIndex(([label])=>label==='Date of birth')??-1;
          if(dobIndex>=0){
            const dob=personal.fields[dobIndex][1];
            const age=W.age(dob,copy.date??'');
            personal.fields.splice(dobIndex+1,0,['Age at submission',age??'Unknown']);
          }
          return [
            ...sections,
            {title:prefix+'Supporting documents and evidence',fields:[
              ['Identity evidence',presence(evidence.identity)],['Supporting evidence',presence(evidence.provided)]
            ]}
          ];
        }),
        {title:'Declaration',fields:[['Declaration confirmed','Yes'],['Submission status','Pending verification']]}
      ]
    };
  }

  function verificationRows(history,showDate=value=>value) {
    return history.flatMap(item=>Object.entries(item.checks||{}).map(([key,check])=>[
      showDate(item.at),item.reviewer,W.verificationSections[key]||key,check.status,check.method
    ]));
  }

  function resident(record,state= W.read()) {
    const asOf=W.philippineToday();
    if(!X.can('residents')||!W.identifiableAgeAllowed(W.age(record.dob,asOf),X.can))return null;
    const values={...W.fromRecord(record),ageReferenceDate:asOf};
    const canReview=X.can('review-resident')&&X.can('sensitive');
    const hasDocuments=W.canViewDocuments();
    const documents=W.profileDocuments(record.id,state);
    const families=X.can('families')?Object.values(state.families)
      .filter(family=>family.members.some(member=>member.resident===record.id)):null;
    const census=X.can('census')&&X.can('census-report')?state.censusLedger.filter(item=>item.residentId===record.id):null;
    return {
      title:'Individual Resident Record',filename:'bims-resident-'+record.id,
      outputAllowed:()=>W.identifiableAgeAllowed(W.age((U.byId[record.id]||record).dob),X.can,true),
      metadata:[['Resident ID',record.id],['Record status',record.status],
        ['Identity verification',record.verificationStatus||(W.hasVerifiedIdentity(record)?'Verified':undefined)],
        ['Age',W.age(record.dob,asOf)],
        ['Last updated',record.updated],['Updated by',record.updatedBy]],
      sections:[
        ...fieldBlocks(W.staffHistoryGroups,values,field=>individualField(field,true)),
        {title:'Record relationships',fields:[['Household ID',X.can('households')?record.household:redacted],
          ['Family groups',families?families.map(family=>{
            const member=family.members.find(entry=>entry.resident===record.id);
            return [family.name+' ('+family.id+')',member?.relation].filter(Boolean).join(' · ');
          }).join(', '):redacted]]},
        {title:'Supporting documents and evidence',fields:[
          ['Identity evidence',hasDocuments?presence(documents.some(entry=>identityAttachment(entry.document))):redacted],
          ['Supporting evidence',hasDocuments?presence(documents.length):redacted],
          ['Recorded verification status',hasDocuments?documents.map(entry=>entry.document.status).join(', '):redacted]
        ]},
        {title:'Record history',fields:[['Prior record references',canReview?(record.legacyIds||[]).join(', '):redacted],
          ['Life status',record.lifeStatus||(record.status==='Deceased'?'Deceased':undefined)],
          ['Date of death',record.status==='Deceased'?record.deathDate:inapplicable],
          ['Census history',census?census.map(event=>[event.cycleId,event.action,event.at].filter(Boolean).join(' · ')).join('; '):redacted]]},
        {title:'Verification history',...(canReview&&record.verificationHistory?.length?
          {columns:['Recorded at','Reviewer','Check','Result','Method'],rows:verificationRows(record.verificationHistory)}:
          {fields:[['Verification checks',canReview?missing:redacted]]})}
      ]
    };
  }

  function staffSubmission(item,state=W.read()) {
    if(!X.can('submissions')||!X.can('residents')||item.source?.channel!=='Staff entry')return null;
    const history=W.canViewDecisionNotes(item,state);
    return {
      title:'Staff Resident Entry Record',filename:'bims-staff-entry-'+item.id,
      metadata:[['Submission reference',item.id],['Date submitted',item.submitted],
        ['Entered by',item.source.operator],['Submission status',item.status],['Resident ID at approval',item.reviewedResidentId]],
      note:'Original staff-submitted information. The submission status records its review outcome.',
      sections:[
        ...fieldBlocks(W.staffIntakeGroups,item.values,individualField),
        {title:'Supporting documents and evidence',fields:[
          ['Identity evidence',W.canViewDocuments()?presence(identityAttachment(item.supportingDocument)):redacted],
          ['Supporting evidence',W.canViewDocuments()?presence(item.supportingDocument):redacted]
        ]},
        {title:'Verification history',...(history&&item.verificationHistory?.length?
          {columns:['Recorded at','Reviewer','Check','Result','Method'],rows:verificationRows(item.verificationHistory)}:
          {fields:[['Verification checks',history?missing:redacted]]})}
      ]
    };
  }

  const submissionTitles={
    'New registration':'Individual Registration Submission',
    'Household registration':'Household Registration Submission',
    'Update request':'Resident Information Update Submission',
    'Staff entry':'Staff Resident Entry Record'
  };
  const personnelSubmissionType=item=>item?.source?.channel==='Staff entry'?'Staff entry':
    item?.source?.channel==='Public form'&&Object.hasOwn(submissionTitles,item.type)?item.type:null;
  function personnelSubmissionSubject(item,output=false) {
    return Boolean(X.can('submissions')&&X.can('residents')&&personnelSubmissionType(item)&&
      X.canIdentifyResident(item.values,output)&&X.canIdentifyResident(W.reviewItem(item).values,output));
  }
  function personnelUpdateSections(item,visit,state,output) {
    if(!W.canViewDecisionNotes(item,state))return [];
    const original=item.source.updateProposal;
    if(!original)return item.requestedChange?[{title:'Original reported change',fields:[['Submitted request',item.requestedChange]]}]:[];
    const revisions=(item.revisions||[]).filter(revision=>revision.proposal);
    const proposals=[original,...revisions.map(revision=>revision.proposal)];
    const names=new Set(proposals.flatMap(proposal=>[...Object.keys(proposal.values),...proposal.clearFields]));
    const linkedId=item.residentId||item.verificationTargetId;
    const linked=linkedId&&(state.records[linkedId]||U.byId[linkedId]);
    const current=W.hasVerifiedIdentity(linked)&&X.canIdentifyResident(linked,output)?W.fromRecord(linked):null;
    const audit=current&&X.can('audit')?state.audit.filter(event=>event.record===item.id&&
      event.residentId===linkedId&&event.before&&event.after&&W.canViewReviewAudit(event)):[];
    const definitions=[...W.staffFields,...W.relationshipProposalFields];
    const proposalValue=(field,proposal)=>proposal.clearFields.includes(field.n)?'Clear requested':
      Object.hasOwn(proposal.values,field.n)?showAnswer(field,{...item.values,...proposal.values},definitions,individualField):undefined;
    const fields=definitions.filter(field=>names.has(field.n)&&individualField(field));
    return [
      {title:'Requested changes',fields:[['Categories',original.categories.join(', ')],['Approval route',original.route]]},
      ...fields.map(field=>{
        const decision=item.fieldDecisions?.[field.n];
        const change=audit.find(event=>Object.hasOwn(event.after,field.n));
        const describe=values=>showAnswer(field,{...item.values,...values},definitions,individualField);
        return {title:fieldLabel(field),fields:[
          ['Original submitted proposal',proposalValue(field,original)],
          ...revisions.filter(revision=>revision.changed.includes(field.n)).map(revision=>[
            'Corrected proposal · '+H.recordDate(revision.at),proposalValue(field,revision.proposal)
          ]),
          ...(change?[['Previous verified official value',describe(change.before)],['Applied official value',describe(change.after)]]:
            current&&decision?.outcome!=='Applied'?[['Current verified official value',describe(current)]]:[]),
          ['Field status',decision?.outcome||'Pending review']
        ]};
      }),
      ...(original.categories.includes('Housing')&&visit?fieldBlocks(W.registrationHousingGroups(item.type),visit.housing,
        individualField,{prefix:'Reported housing · ',suppliedOnly:true}):[])
    ];
  }
  function personnelSubmission(item,state=W.read(),output=false) {
    if(!personnelSubmissionSubject(item,output))return null;
    const type=personnelSubmissionType(item);
    const title=submissionTitles[type];
    const visit=state.visits.find(row=>row.id===item.source.visit);
    const hasPacket=type==='Household registration'&&visit?.memberIds?.includes(item.id);
    const packet=hasPacket?
      visit.memberIds.map(id=>state.requests.find(row=>row.id===id&&row.source.visit===visit.id&&row.type===type)):[item];
    const members=packet.filter(row=>personnelSubmissionSubject(row,output));
    const fullPacket=(type!=='Household registration'||hasPacket)&&members.length===packet.length;
    const shared=fullPacket&&visit&&type!=='Update request'&&type!=='Staff entry';
    const reference=item.source.reference||item.group||item.id;
    const groupOptions={suppliedOnly:true};
    const memberSections=members.flatMap((row,index)=>{
      const prefix=type==='Household registration'?'Member '+(index+1)+' · ':'';
      const status=W.reviewProgress(row);
      const values={...row.values,ageReferenceDate:row.submitted};
      const groups=type==='Staff entry'?W.staffIntakeGroups:type==='Update request'?
        [['Submitted matching information',W.staffFields.filter(field=>['first','middle','last','suffix','dob','purok'].includes(field.n))]]:
        W.registrationGroups(row.type).filter(([title])=>title!=='Person submitting this information');
      const scopedGroups=type==='Household registration'?groups.map(([heading,fields])=>[heading,
        fields.filter(field=>!['purok','house','street','since','residencyType'].includes(field.n)&&
          (fullPacket||field.n!=='hhHead'))]):groups;
      const evidence=W.submissionEvidence(row.id,state,output).filter(entry=>entry.scope==='member');
      const declarations=!output&&W.canViewDocuments()&&visit?.evidenceDeclarations?.filter(entry=>
        visit.memberIds?.[entry.owner]===row.id&&entry.availability!=='Available');
      const submitter=!output&&W.canViewDecisionNotes(row,state)?row.source.submitter:null;
      const id=row.reviewedResidentId;
      const verified=id&&(state.records[id]||U.byId[id]);
      return [
        ...(prefix?[{title:prefix+'Review outcome',fields:[['Submission status',status],
          ...(row.status==='Approved'&&W.hasVerifiedIdentity(verified)&&X.canIdentifyResident(verified,output)?
            [['Resident ID at approval',id]]:[])]}]:[]),
        ...fieldBlocks(scopedGroups,values,individualField,{...groupOptions,prefix}),
        ...(submitter?[{title:prefix+'Reported submitter or representative',fields:[
          ['Submitting as',W.submitterRoles[submitter.role]],['Name',submitter.name],['Relationship',submitter.relationship],
          ['Reported authority',row.authorityVerification?'Verified by '+row.authorityVerification.reviewer:
            submitter.authorityDeclared?'Declared by submitter':'Self-reported'],
          ...(submitter.email?[['Submitter email for this request',submitter.email]]:[]),
          ...(row.source.contactEmail?[['Contact email for this request',row.source.contactEmail]]:[])
        ]}]:[]),
        ...(declarations?.length?[{title:prefix+'Evidence availability',fields:declarations.map(entry=>[
          'Reported availability',entry.availability==='Waiting or not yet issued'?'To be presented later':
            entry.availability==='No document available'?'No supporting documents provided':entry.availability
        ])}]:[]),
        ...(type!=='Update request'&&W.canViewDecisionNotes(row,state)?(row.revisions||[]).flatMap(revision=>
          fieldBlocks(scopedGroups.map(([heading,fields])=>[heading,fields.filter(field=>revision.changed.includes(field.n))]),
            {...values,...revision.values},individualField,{...groupOptions,prefix:prefix+'Corrected · '+H.recordDate(revision.at)+' · '})):[]),
        ...(evidence.length?[{title:prefix+'Supporting document summaries',fields:evidence.map(({document})=>[
          document.type,(document.sample==='none'?'Declaration saved without a file · ':
            document.sample==='missing'?'Attachment unavailable · ':'')+(document.status||'Pending verification')
        ])}]:[])
      ];
    });
    const sharedEvidence=shared?W.submissionEvidence(item.id,state,output).filter(entry=>entry.scope!=='member'):[];
    const history=W.canViewDecisionNotes(item,state)&&item.verificationHistory?.length;
    const packetStatus=members.some(row=>row.status==='Approved')&&members.some(row=>row.status!=='Approved')?
      'Partially Approved':visit?.status;
    const status=type==='Household registration'?
      fullPacket?packetStatus||W.reviewProgress(item):'See authorized member outcomes':
      W.reviewProgress(item);
    const id=item.reviewedResidentId,verified=id&&(state.records[id]||U.byId[id]);
    return {
      title,filename:reference+'-personnel-submission',pdfContinuation:title+' | '+reference,
      metadata:[['Request reference',reference],['Submission type',item.type],['Submission status',status],['Source',item.source.channel],
        ['Original submission date',H.recordDate(visit?.date||item.submitted)],
        ...(type==='Staff entry'?[['Entered by',item.source.operator]]:[]),
        ...(type!=='Household registration'&&item.status==='Approved'&&W.hasVerifiedIdentity(verified)&&X.canIdentifyResident(verified,output)?
          [['Resident ID at approval',id]]:[])],
      note:'Read-only submission record. Submitted and corrected answers are reported information. Official values and approval outcomes are identified separately.'+
        (!fullPacket?' This copy shows the members authorized for this view or output.':''),
      sections:[
        ...(shared?fieldBlocks([['Reported address and residency',W.registrationAddressFields(item.type)]],
          visit.address,individualField,groupOptions):[]),
        ...(shared&&visit.housingMode?[
          {title:'Housing response',fields:[['Reported housing information',W.housingModeLabels[visit.housingMode]]]}
        ]:[]),
        ...(shared&&visit.householdClue&&X.can('households')&&W.canViewDecisionNotes(item,state)?
          fieldBlocks([['Reported household identification',W.householdIdentificationFields]],visit.householdClue,
            field=>field.n!=='headName'&&individualField(field),groupOptions):[]),
        ...(shared&&visit.housingMode==='report'?fieldBlocks(W.registrationHousingGroups(item.type),visit.housing,
          individualField,{...groupOptions,prefix:'Reported dwelling · '}):[]),
        ...(sharedEvidence.length?[{title:'Shared household and dwelling evidence',fields:sharedEvidence.map(({document})=>[
          document.type,document.status||'Provided for review'
        ])}]:[]),
        ...memberSections,
        ...(type==='Update request'?personnelUpdateSections(item,visit,state,output):[]),
        ...(history?[{title:'Selected submission verification history',
          columns:['Recorded at (PHT)','Reviewer','Check','Result','Method'],rows:verificationRows(item.verificationHistory,H.recordDate)}]:[])
      ]
    };
  }

  const memberColumns=['No.','Resident ID','Name','Relationship','Age','Verification status'];
  const memberWidths=[.42,1.15,2,1.3,.55,1.25];
  function householdDetails(household,state) {
    const occupancies=state.occupancies.filter(entry=>entry.household===household.id);
    const current=occupancies.find(entry=>!entry.end);
    const dwelling=current&&(state.dwellings[current.dwelling]||D.properties.find(row=>row.id===current.dwelling));
    const review=state.visits.filter(visit=>visit.status==='Approved')
      .map(visit=>visit.housingReviews?.at(-1)).filter(item=>item?.household===household.id)
      .sort((left,right)=>String(right.date||'').localeCompare(String(left.date||'')))[0];
    const values={...review?.housing,...dwelling,...household,...current};
    return [
      ...fieldBlocks(W.housingGroups,values,individualField),
      {title:'Occupancy history',columns:['Dwelling ID','Tenure','Move in','Move out'],
        rows:occupancies.map(entry=>[entry.dwelling,entry.tenure,entry.start,entry.end||'Current'])}
    ];
  }

  function groupRecord(kind,record,state=W.read()) {
    const family=kind==='family';
    if(!X.can(family?'families':'households'))return null;
    const asOf=W.philippineToday();
    const household=family?state.households[record.household]||D.households.find(row=>row.id===record.household):record;
    const householdAllowed=!family||X.can('households');
    const links=family?record.members:record.members.map(id=>({resident:id,relation:U.byId[id]?.relation}));
    const members=[...new Map(links.filter(member=>member.resident&&U.byId[member.resident]).map(member=>[member.resident,member])).values()]
      .filter(member=>W.identifiableAgeAllowed(W.age(U.byId[member.resident].dob,asOf),X.can));
    const head=U.byId[household?.head];
    const showHead=householdAllowed&&head&&W.identifiableAgeAllowed(W.age(head.dob,asOf),X.can);
    const families=household&&X.can('families')?Object.values(state.families).filter(row=>row.household===household.id):null;
    const info=key=>householdAllowed?household?.[key]:redacted;
    return {
      title:family?'Family Record':'Household Record',filename:'bims-'+kind+'-'+record.id,
      outputAllowed:()=>{
        const date=W.philippineToday();
        return (!showHead||W.identifiableAgeAllowed(W.age(U.byId[head.id]?.dob,date),X.can,true))&&
          members.every(member=>W.identifiableAgeAllowed(W.age(U.byId[member.resident]?.dob,date),X.can,true));
      },
      metadata:[['Record ID',record.id],...(family?[['Family name',members.length===links.length?record.name:redacted],['Household ID',householdAllowed?record.household:redacted]]:
        [['Household type',record.type],['Registered',record.registered]]),
        ['Household number',info('house')],['Purok',info('purok')],['Street or sitio',info('street')],
        ['Household head',showHead?info('headName'):redacted],['Household head verification',showHead?
          (W.hasVerifiedIdentity(U.byId[household?.head])?'Verified':U.byId[household?.head]?.verificationStatus):redacted],
        ['Record status',record.status],...(family?[['Household status',info('status')]]:[])],
      sections:[
        {title:family?'Family members':'Household members',columns:memberColumns,widths:memberWidths,
          rows:members.map((member,index)=>{
            const person=U.byId[member.resident];
            return [index+1,member.resident,name(person),member.relation,
              W.age(person?.dob,asOf),
              person?.verificationStatus||(W.hasVerifiedIdentity(person)?'Verified':person?.status)];
          })},
        ...members.flatMap((member,index)=>{
          const person=U.byId[member.resident];
          const prefix='Member '+(index+1)+' · ';
          return [{title:prefix+'Record information',fields:[
            ['Resident ID',member.resident],['Name',name(person)],['Group relationship',member.relation],
            ['Household relationship',householdAllowed?person?.relation:redacted]
          ]},...fieldBlocks(W.staffHistoryGroups,{...W.fromRecord(person||{}),ageReferenceDate:asOf},
            field=>X.can('residents')&&individualField(field,true),{prefix})];
        }),
        ...(!family?[{title:'Associated families',fields:[
          ['Family groups',families?families.map(row=>(row.members.every(member=>W.identifiableAgeAllowed(W.age(U.byId[member.resident]?.dob,asOf),X.can))?row.name:'Family')+' ('+row.id+')').join(', '):redacted]
        ]}]:[]),
        ...(household&&householdAllowed?householdDetails(household,state):
          fieldBlocks(W.housingGroups,{},()=>householdAllowed))
      ]
    };
  }

  const censusAllowed=()=>X.can('census')&&X.can('census-report');
  const censusRosterLabel=result=>result.revision?'Finalized revision '+result.revision:
    result.available?'Draft (working tally)':'Census source unavailable';
  function censusMetadata(result) {
    return [['Census cycle',result.year],['Cycle ID',result.cycleId],['Roster',censusRosterLabel(result)],
      ['Reference date',result.referenceDate],['Generated on (Asia/Manila)',W.philippineToday()]];
  }
  const censusGroups=[['Identity',W.censusIntakeFields.filter(field=>W.personGroups[0][1].some(item=>item.n===field.n))],
    ...W.personGroups.slice(1).map(([title,fields])=>[title,W.censusIntakeFields.filter(field=>fields.some(item=>item.n===field.n))]),
    ['Senior Citizen information',[...W.censusIntakeFields.filter(field=>field.n==='seniorAgeStatus'),
      {n:'seniorAgeAsOf',l:'Senior classification reference date'}]],
    ['Household relationship',[{n:'relation',l:'Relationship to household head'}]],
    ['Individual family planning',W.censusIntakeFields.filter(field=>field.n==='personFamilyPlanning')]];
  const sourceGroups=(visit,type)=>W.isPublicRegistration(visit)?
    W.registrationGroups(W.requestTypes.includes(type)?type:'New registration',{existingSource:true}):censusGroups;
  const signatureSection={title:'Acknowledgment',signatures:['Enumerator signature','Respondent signature','Reviewer acknowledgment']};
  const reportedRelation=values=>values.relation||(values.hhRole==='Household head'?'Head':undefined);

  function censusMemberSections(title,members) {
    const headings=[...memberColumns];
    headings[2]='Name at source';
    const sections=[{title,columns:[...headings,'Purok','Dwelling ID','Source visit','Submission'],
      widths:[...memberWidths,.7,1.05,1.15,1.2],
      rows:members.map((member,index)=>[index+1,member.id,name(member.values),reportedRelation(member.values),
        member.age,member.status,X.shortPurok(member.purok),member.dwelling,member.visit,member.request])}];
    const groups=new Map();
    const schemas=members.map(member=>new Map(member.groups.flatMap(([,fields])=>fields.map(field=>[field.n,field]))));
    for(const member of members){
      for(const [title,fields] of organize(member.groups)){
        const group=groups.get(title)||new Map();
        for(const field of fields)group.set(field.n,field);
        groups.set(title,group);
      }
    }
    for(const [heading,group] of groups){
      const list=[...group.values()];
      for(let start=0;start<list.length;start+=5){
        const slice=list.slice(start,start+5);
        sections.push({title:heading+(list.length>5?' · '+(Math.floor(start/5)+1):''),
          columns:['No.','Name at source',...slice.map(fieldLabel)],widths:[.42,1.5,...slice.map(()=>1.12)],
          rows:members.map((member,index)=>[index+1,name(member.values),...slice.map(field=>{
            const schema=schemas[index],sourceField=schema.get(field.n);
            return sourceField?showAnswer(sourceField,member.values,[...schema.values()],individualField):inapplicable;
          })])});
      }
    }
    sections.push({title:'Supporting evidence status',columns:['No.','Name at source','Identity evidence','Supporting evidence'],
      widths:[.42,1.5,1.12,1.12],rows:members.map((member,index)=>[index+1,name(member.values),
        W.canViewDocuments()?presence(identityAttachment(member.evidence)):redacted,
        W.canViewDocuments()?presence(member.evidence):redacted])});
    return sections.map(section=>({...section,pdfRowLabel:row=>'Member '+row[0]}));
  }

  function sourceSections(visit,historical=false) {
    const publicSource=W.isPublicRegistration(visit);
    return [
      {title:'Source visit information',fields:[['Source visit',visit.id],['Source reference',visit.sourceReference],
        ['Collection channel',visit.collection],['Intake method',visit.intakeMethod],['Visit or interview date',visit.date],
        ['Household ID at source',visit.household],['Dwelling ID at source',visit.dwelling],
        ...(historical?[]:[['Source status',visit.status]]),
        ['Encoded by',visit.createdBy],['Enumerator',visit.enumerator],['Respondent',visit.respondent],
        ['Dwelling photo evidence',W.canViewDocuments()?presence(visit.housePhoto):redacted]]},
      ...fieldBlocks([['Address and residency',publicSource?W.registrationAddressFields(visit.housingMode==='unchanged'?'Update request':'New registration'):W.onlineAddressFields]],
        visit.address||{},individualField),
      ...fieldBlocks(publicSource?W.onlineHousingGroups:W.housingGroups,visit.housing||{},individualField,
        {inScope:!publicSource||!visit.housingMode||visit.housingMode==='report'})
    ];
  }

  function censusSource(visit,cycle,state=W.read()) {
    if(!censusAllowed())return null;
    const requests=new Map(state.requests.map(item=>[item.id,item]));
    return {
      title:'Census Form '+(cycle?.year||visit.year||'')+' · Original source',filename:'bims-census-source-'+visit.id,landscape:true,
      metadata:[['Census cycle',cycle?.id||visit.cycleId],['Census year',cycle?.year||visit.year],['Record ID',visit.id],
        ['Purok',X.shortPurok(visit.address?.purok)],['Household number',visit.address?.house],
        ['Head reported at source',name(visit.members?.find(member=>reportedRelation(member)==='Head'))],['Revision','Original source'],
        ['Record verification status',visit.status],['Generated on (Asia/Manila)',W.philippineToday()]],
      note:'Saved source answers. Eligibility decisions and controlled corrections are shown in the Census revision.',
      sections:[...sourceSections(visit),...censusMemberSections('Reported household members',(visit.members||[]).map((values,index)=>{
        const request=requests.get(visit.memberIds?.[index]);
        return {values:{...values,ageReferenceDate:visit.date||''},id:request?.residentId,
          age:W.seniorAgeStatus(values.dob,visit.date)?W.age(values.dob,visit.date):undefined,
          status:request?.status,purok:visit.address?.purok,dwelling:visit.dwelling,visit:visit.id,request:request?.id,evidence:request?.supportingDocument,
          groups:sourceGroups(visit,request?.type)};
      })),signatureSection]
    };
  }

  function censusSourceIndex(state){
    const decisions=new Map();
    state.censusLedger.forEach((item,position)=>{
      const id=item.residentId||item.entry?.residentId;
      if(!id)return;
      if(!decisions.has(id))decisions.set(id,[]);
      decisions.get(id).push({item,position});
    });
    return {sources:new Map(state.visits.map(visit=>[visit.id,visit])),
      requests:new Map(state.requests.map(request=>[request.id,request])),decisions};
  }

  function censusHousehold(result,group,state=W.read(),index=censusSourceIndex(state)) {
    if(!censusAllowed())return null;
    const cycle=W.censusCycles(state).find(row=>row.id===result.cycleId);
    const version=cycle?.versions.find(row=>row.number===result.revision);
    const {sources,requests}=index;
    const through=version?.through??state.censusLedger.length;
    const decisions=group.members.flatMap(member=>index.decisions.get(member.id)||[])
      .filter(({item,position})=>item.cycleId===result.cycleId&&position<through)
      .sort((left,right)=>left.position-right.position).map(entry=>entry.item);
    const visits=[...new Set(group.members.map(member=>member.visit))].map(id=>sources.get(id)).filter(Boolean);
    const original=visits.flatMap(visit=>sourceSections(visit,true));
    const unique=values=>[...new Set(values.filter(Boolean))].join(', ');
    const members=group.members.map(member=>{
      const request=requests.get(member.request);
      const visit=sources.get(member.visit);
      const index=visit?.memberIds?.indexOf(member.request)??-1;
      // Submitted visits and request answers are immutable. Current resident rows are never consulted.
      const values={...(visit?.members?.[index]||request?.values),ageReferenceDate:visit?.date||result.referenceDate};
      const groups=sourceGroups(visit||request||{},request?.type);
      return {...member,values,groups,status:'Included',evidence:request?.supportingDocument};
    });
    const puroks=unique(group.members.map(member=>X.shortPurok(member.purok)));
    const houseAtSource=unique(visits.map(visit=>visit.address?.house));
    return {
      title:'Household Census record · Census Form '+result.year,
      pdfContinuation:['Household Census Record','Cycle '+result.year,censusRosterLabel(result),
        group.household||houseAtSource||'Unlinked household',puroks].filter(Boolean).join(' | '),
      filename:['BIMS Census',result.year,result.revision?'Revision '+result.revision:'Draft',puroks]
        .join(' ').replace(/[^A-Za-z0-9 ._-]/g,'').trim(),
      landscape:true,
      metadata:[...censusMetadata(result),['Cycle status',result.status],['Household ID',group.household],
        ['Reference-date Purok',puroks],
        ['Household number at source',houseAtSource],
        ['Visit or interview dates',unique(visits.map(visit=>visit.date))],
        ['Head reported at source',name(members.find(member=>reportedRelation(member.values)==='Head')?.values)],
        ['Included members',members.length],['Revision action',version?.action],['Revision date',version?.at],
        ['Revision recorded by',version?.actor],['Record verification status','Included in '+censusRosterLabel(result)]],
      note:'Member and housing answers are shown as reported in the source. Reference-date ages, puroks, and household links use the selected roster.',
      sections:[...(original.length?original:[{title:'Source visit information',fields:[['Saved visit',missing]]}]),
        ...censusMemberSections('Included household members',members),
        {title:'Census revision history',columns:['Revision','Action','Reference date','Recorded at','Recorded by'],
          rows:(cycle?.versions||[]).filter(item=>!version||item.number<=version.number)
            .map(item=>[item.number,item.action,item.referenceDate,item.at,item.actor])},
        {title:'Census verification and revision history',columns:['Resident ID','Decision','Date recorded','Recorded by','Reason'],
          rows:decisions.map(item=>[item.residentId||item.entry?.residentId,item.action,item.at,item.actor,
            X.can('census-audit')?item.reason:redacted])},signatureSection]
    };
  }

  BIMS.recordSheets={submission,resident,staffSubmission,personnelSubmission,personnelSubmissionSubject,groupRecord,censusSource,censusHousehold,censusSourceIndex,
    censusMetadata,censusRosterLabel};
})();
