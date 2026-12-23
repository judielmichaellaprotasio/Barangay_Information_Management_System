/* Shared form and record presentation helpers. */
(function(){
  const {ui:X,residentWorkflow:W,data:D,util:U}=BIMS;
  const value=v=>X.esc(v===true?'Yes':v===false?'No':v==null||v===''?'—':(window.BIMS_CONFIG?.purokLabel?.(v)??v));
  const kv=(pairs)=>'<div class="kv">'+pairs.map(([k,v])=>'<div><span class="k">'+X.esc(k)+'</span><span class="v">'+value(v)+'</span></div>').join('')+'</div>';
  const section=(title,body)=>'<section class="form-section"><h3>'+X.esc(title)+'</h3>'+body+'</section>';
  const identitySections=[
    ['Personal information',['last','first','middle','suffix','dob','pob','sex','civil','citizenship']],
    ['Contact Information',['contactMethod','contact','contactProxy','alternativeContact','contactPerson','contactRelationship','contactPermission','contactException','email']],
    ['Identity evidence',['nationalIdAvailability','identityMethod','identityException']]
  ];
  function presentationGroups(groups){
    return groups.flatMap(([title,list])=>{
      if(title==='Education & livelihood'){
        const business=field=>field.n==='businessOwner'||field.n.startsWith('declaredBusiness');
        return [[title,list.filter(field=>!business(field))],['Business Information',list.filter(business)]]
          .filter(([,fields])=>fields.length);
      }
      if(title==='Address & household'){
        const relationship=new Set(['hhRole','hhHead','relation']);
        const groups=[['Address and residency',list.filter(field=>!relationship.has(field.n))],
          ['Household relationship',list.filter(field=>relationship.has(field.n))]];
        return groups.filter(([,fields])=>fields.length);
      }
      if(title!=='Identity')return [[title,list]];
      const remaining=new Map(list.map(field=>[field.n,field]));
      const sections=identitySections.map(([heading,names])=>[heading,names.flatMap(name=>{
        const field=remaining.get(name);
        remaining.delete(name);
        return field?[field]:[];
      })]);
      if(remaining.size)sections.push([title,[...remaining.values()]]);
      return sections.filter(([,fields])=>fields.length);
    });
  }
  const details=(groups,values)=>presentationGroups(groups).map(([title,fields])=>section(title,kv(fields.filter(W.canField)
    .filter(f=>W.fieldActive(f,values)||values[f.n])
    .map(f=>[f.l,f.t==='multi'?W.selections(values[f.n]).join(', '):W.displayField(f,values)])))).join('');
  const fields=(list,values={},prefix='')=>X.fields(list.filter(W.canField).map(f=>{
    const v=values[f.n];
    const o=f.legacy&&v&&f.o&&!f.o.includes(v)?[...f.o,v]:f.o;
    const l=f.n==='declaredBusinessTypeOther'?'Specify nature of business':f.l;
    return {...f,l,n:prefix+f.n,v,o,req:f.req||f.n==='seniorNumber'&&values.seniorStatus==='Yes'&&!f.optionalWhenShown};
  }));
  const form=(groups,values={},prefix='',extra=()=> '')=>presentationGroups(groups).map(([title,list])=>{
    const educationRow=['earlyEducation','education','employment','individualIncome'];
    const rows=title==='Education & livelihood'?[list.filter(field=>educationRow.includes(field.n)),
      list.filter(field=>!educationRow.includes(field.n))]:
      title==='Business Information'?[list.filter(field=>field.n==='businessOwner'),list.filter(field=>field.n!=='businessOwner')]:[list];
    const grids=rows.filter(row=>row.some(W.canField)).map(row=>'<div class="grid-form workflow-fields">'+fields(row,values,prefix)+'</div>').join('');
    return grids?section(title,grids+extra(title)):'';
  }).join('');
  const sampleImage=(sample,alt)=>'<img class="fictional-sample-image" src="data:image/svg+xml,'+X.esc(encodeURIComponent(sample.content))+'" alt="'+X.esc(alt)+'">';

  const extract=(root,prefix='')=>Object.fromEntries(Object.entries(X.formData(root)).filter(([n])=>n.startsWith(prefix)).map(([n,v])=>[n.slice(prefix.length),typeof v==='string'?v.trim():v]));

  function conditional(root,list,prefix='',context=()=>({})){
    const dependencies=new Set(list.flatMap(field=>[
      ...(field.eligibilityDepends||[]),
      ...(typeof field.when==='function'?field.depends||[]:field.when?[field.when[0]]:[]),
      ...(field.optionUnavailable?['dob']:[])
    ]));
    const lookup = f => root.querySelector('[name="'+prefix+f.n+'"]');
    const optionControls=list.filter(field=>field.optionUnavailable).flatMap(field=>{
      const target=lookup(field);
      return target?[{field,target,feedback:field.choiceFeedback&&root.querySelector('#'+target.id+'_choices')}]:[];
    });
    const multi = list.filter(f=>f.t==='multi').flatMap(field=>{
      const hidden=lookup(field),group=hidden?.closest('[data-multi]');
      if(!group) return [];
      const choices=[...group.querySelectorAll('input[type="checkbox"]')];
      const count=group.querySelector('[data-multi-count]');
      const selectionList=hidden.closest('.field').querySelector('[data-multi-selections]');
      const sync=()=>{
        const selected=choices.filter(choice=>choice.checked);
        hidden.value=selected.map(choice=>choice.value).join('|');
        count.textContent=selected.length?selected.length+' selected':'Choose options';
        for(const button of selectionList?.children||[])button.hidden=!selected.some(choice=>choice.value===button.value);
        if(selectionList)selectionList.hidden=!selected.length;
      };
      group.addEventListener('change',event=>{
        const choice=event.target;
        if(!choices.includes(choice))return;
        if(choice.checked&&field.exclusive?.length) {
          const exclusive=field.exclusive.includes(choice.value);
          for(const other of choices) if(other!==choice&&(exclusive||field.exclusive.includes(other.value))) other.checked=false;
        }
        sync();
      });
      group.querySelector('[data-multi-search]')?.addEventListener('input',event=>{
        const term=event.target.value.trim().toLowerCase();
        for(const choice of choices) choice.closest('[data-multi-option]').hidden=!choice.value.toLowerCase().includes(term);
      });
      selectionList?.addEventListener('click',event=>{
        const button=event.target.closest('button');
        const choice=choices.find(choice=>choice.value===button?.value);
        if(!choice)return;
        choice.checked=false;
        choice.dispatchEvent(new Event('change',{bubbles:true}));
        group.querySelector('summary').focus();
      });
      group.addEventListener('keydown',event=>{
        if(event.key==='Enter'&&event.target.matches('[data-multi-search]'))event.preventDefault();
        if(event.key!=='Escape'||!group.open)return;
        event.stopPropagation();
        group.open=false;
        group.querySelector('summary').focus();
      });
      return [{field,hidden,choices,sync}];
    });

    const refresh=()=>{
      const values={...context(),...extract(root,prefix)};
      for(const {field,target,feedback} of optionControls){
        for(const option of target.options){
          const disabled=field.optionUnavailable(option.value,values);
          if(option.disabled!==disabled)option.disabled=disabled;
          if(field.hideUnavailable&&option.hidden!==disabled)option.hidden=disabled;
        }
        if(target.selectedOptions[0]?.disabled){
          target.value='';
          values[field.n]='';
          target.dispatchEvent(new Event('bims:sync'));
        }
        if(feedback){
          const message=field.choiceFeedback(values);
          if(feedback.textContent!==message)feedback.textContent=message;
          feedback.hidden=!message;
        }
      }
      for(const item of multi.filter(item=>item.field.excludeChoice)){
        const excluded=values[item.field.excludeChoice];
        for(const choice of item.choices){
          choice.disabled=choice.value===excluded;
          if(choice.disabled)choice.checked=false;
        }
        item.sync();
        values[item.field.n]=item.hidden.value;
      }
      for(const f of list.filter(f=>(f.eligible||f.when||f.requiredWhen)&&W.canField(f))){
        const target=lookup(f);
        if(!target)continue;
        const visible=W.fieldActive(f,values,list,f.allowLegacyParent!==false);
        const wrapper=target.closest('.field,.check');
        if(wrapper)wrapper.hidden=!visible;
        target.disabled=!visible;
        target.required=visible&&Boolean(f.req&&(!f.requiredWhen||f.requiredWhen(values))||f.n==='seniorNumber'&&!f.optionalWhenShown&&values.seniorStatus==='Yes');
        const marker=wrapper?.querySelector?.(':scope > label .req, :scope > span > .req, :scope > [data-multi] > summary > .req');
        if(marker)marker.hidden=!target.required;
        const group=multi.find(item=>item.hidden===target);
        if(group) for(const check of group.choices) check.disabled=!visible;
        if(!visible&&target.getAttribute?.('aria-invalid')==='true') X.markField(target,false);
        if(!visible&&target.value){
          if(target.type==='checkbox')target.checked=false;
          else target.value='';
          values[f.n]='';
          if(group) {
            for(const checkbox of group.choices) checkbox.checked=false;
            group.sync();
          }
          target.dispatchEvent(new Event('bims:sync'));
        }
      }
    };
    root.addEventListener('change',refresh);
    root.addEventListener('input',event=>{
      const control=event.target;
      if(control.name?.startsWith(prefix)&&dependencies.has(control.name.slice(prefix.length))&&control.matches('input:not([type=checkbox]),textarea'))refresh();
    });
    refresh();
    return refresh;
  }
  const issueStates=new WeakMap();
  function refreshIssues(root,state){
    const entered=extract(root);
    const values=Object.fromEntries([...state.controls].map(([name,input])=>[name,input.disabled?'':entered[input.name]]));
    const remaining=state.error.recheck(values).filter(issue=>state.names.has(issue.field));
    const active=new Map(remaining.map(({field,message})=>[field,message]));
    for(const name of state.names){
      const input=state.controls.get(name);
      if(input) X.markField(input,active.has(name),active.get(name));
    }
    const alert=root.querySelector('[data-issue]');
    if(alert) alert.textContent=[...new Set(remaining.map(issue=>issue.message))].join(' ');
  }
  function issue(root,error){
    const alert=root.querySelector('[data-issue]');
    if(!alert)return;
    let state=issueStates.get(root);
    if(state?.error){
      for(const name of state.names){
        const input=state.controls.get(name);
        if(input) X.markField(input,false);
      }
      state.error=null;
    }
    alert.textContent=typeof error==='string'?error:error?.message||'';
    if(!error?.recheck)return;
    if(!state){
      state={};issueStates.set(root,state);
      const refresh=()=>{if(state.error)refreshIssues(root,state);};
      root.addEventListener('input',refresh);
      root.addEventListener('change',refresh);
    }
    const controls=new Map();
    const inputs=[...root.querySelectorAll('[name]')];
    const prefixes=error.fieldPrefixes||[];
    const names=new Set(error.fieldIssues.map(entry=>entry.field));
    for(const input of inputs){
      let name=input.name;
      const prefix=prefixes.find(value=>name.startsWith(value));
      if(prefix)name=name.slice(prefix.length);
      if(prefixes.length&&!prefix)continue;
      if(!controls.has(name))controls.set(name,input);
    }
    for(const name of names){
      if(controls.has(name))continue;
      const matching=inputs.filter(input=>input.name.endsWith('_'+name));
      if(matching.length===1)controls.set(name,matching[0]);
    }
    Object.assign(state,{error,controls,names});
    if(!alert.hasAttribute('role'))alert.setAttribute('role','alert');
    refreshIssues(root,state);
  }
  const residentLink=r=>r?'<a href="residents.html#'+encodeURIComponent(r.id)+'">'+value(U.fullName(r))+'</a>':'—';
  const choices=()=>D.residents.map(r=>r.id+' — '+U.fullName(r));
  const chosen=v=>String(v||'').split(' — ')[0];
  const label=id=>{const r=U.byId[id];return r?id+' — '+U.fullName(r):'';};
  const familyLabel=(family,asOf=W.philippineToday())=>family.members.every(member=>
    X.canIdentifyResident(U.byId[member.resident],false,asOf))?family.name:'Family';
  const safeHref=(page,id)=>page+'.html#'+encodeURIComponent(id);

  function verificationForm(saved={},prefix='verification_',routine=null) {
    const guidance={
      identity:'Confirm that the submitted details identify the right person.',
      residency:'Check where the resident actually lives and the basis for that conclusion.',
      duplicates:'Review the possible matches and record how you resolved them. System suggestions do not verify identity.',
      household:'Check the reported household information and this member’s connection to it.',
      evidence:'Check the applicable evidence and record the method and findings.'
    };
    const statusLabels={Pending:'Not Yet Verified',Verified:'Verified',Discrepancy:'Incorrect or Incomplete Information','N/A':'Not Applicable'};
    return '<div class="workflow-stack verification-checks">'+Object.entries(W.verificationSections).map(([key,label])=>{
      const current=saved[key]||{status:routine?.inapplicable.includes(key)?'N/A':'Pending'};
      const choices=W.verificationStatuses.filter(status=>status!=='N/A'||!['identity','residency'].includes(key));
      const name=prefix+key;
      if(routine?.inapplicable.includes(key)&&(!saved[key]||routine.guided&&saved[key].status==='N/A')){
        const explanation=routine.guided&&key==='evidence'?
          'No attached member file needs to be verified for approval. Declarations and evidence to be presented later are shown separately.':
          label+' does not apply to this submission.';
        return '<p class="small muted">'+X.esc(explanation)+'</p>'+
          '<input type="hidden" name="'+name+'_status" value="N/A">';
      }
      const compact=routine&&!routine.guided&&!routine.detailed.includes(key);
      return '<fieldset class="workflow-member" data-verification><legend>'+X.esc(label)+'</legend>'+
        (routine?.guided?'<p class="small muted">'+X.esc(guidance[key])+'</p>':'')+
        (compact?'<div class="workflow-actions"><button type="button" class="btn sm'+(current.status==='Verified'?' primary':'')+
          '" data-check-status="Verified" data-confirm-check aria-pressed="'+String(current.status==='Verified')+'">Confirm '+X.esc(label.toLowerCase())+'</button></div>'+
          '<details><summary>Pending or discrepancy</summary>':'')+
        '<div class="workflow-actions" role="group" aria-label="'+X.esc(label)+' status">'+choices.map(status=>
          '<button type="button" class="btn sm'+(status===current.status?' primary':'')+'" data-check-status="'+status+
            '" aria-pressed="'+String(status===current.status)+'">'+(routine?.guided?statusLabels[status]:status)+'</button>').join('')+'</div>'+
        (compact?'</details>':'')+
        '<input type="hidden" name="'+name+'_status" value="'+X.esc(current.status)+'">'+
        '<div class="grid-form verification-method" data-check-details'+(['Verified','Discrepancy'].includes(current.status)?'':' hidden')+'>'+
          fields([{n:name+'_method',l:label+' method',t:'select',o:W.reviewMethods},{n:name+'_findings',l:label+' findings',t:'textarea',span:'all',max:1000}],
            {[name+'_method']:current.method,[name+'_findings']:current.findings})+'</div></fieldset>';
    }).join('')+'</div>';
  }
  function selectVerification(button) {
    const check=button.closest('[data-verification]');
    const status=button.dataset.checkStatus;
    check.querySelector('input[type="hidden"]').value=status;
    check.querySelector('[data-check-details]').hidden=!['Verified','Discrepancy'].includes(status);
    for (const choice of check.querySelectorAll('[data-check-status]')) {
      const active=choice.dataset.checkStatus===status;
      choice.classList.toggle('primary',active);
      choice.setAttribute('aria-pressed',String(active));
    }
  }
  function verificationValues(values,prefix='verification_') {
    return Object.fromEntries(Object.keys(W.verificationSections).map(key=>[key,{
      status:values[prefix+key+'_status'],method:values[prefix+key+'_method'],findings:values[prefix+key+'_findings']
    }]));
  }
  function verificationHistory(events) {
    return (events||[]).map(event=>'<details class="workflow-member"><summary>'+
      value(event.at+' ? '+event.reviewer)+'</summary>'+Object.entries(event.checks).map(([name,check])=>
        kv([[W.verificationSections[name],check.status],...(check.method?[['Method',check.method],['Findings',check.findings]]:[])])).join('')+
        (event.reason?kv([['Reason',event.reason]]):'')+'</details>').join('');
  }
  function recordDate(input) {
    if(W.validDate(input))return X.fmtDate(input);
    if(!/^\d{4}-\d{2}-\d{2}T/.test(String(input||'')))return input;
    const date=new Date(input);
    return Number.isNaN(date.getTime())?input:new Intl.DateTimeFormat('en-PH',{
      dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Manila'
    }).format(date);
  }
  function documentMetadata(document,{readableDates=false}={}) {
    const showDate=readableDates?recordDate:value=>value;
    return kv([['Document reference',document.id],['Document type',document.type],
      ['Document status',document.status],['Received',showDate(document.receivedAt)]])+
      (document.history?.length?'<details class="workflow-member"><summary>Document review history</summary>'+
        document.history.map(event=>kv([['Status',event.status],['Method',event.method],['Findings',event.findings],
          ['Reviewer',event.reviewer],['Recorded at',showDate(event.at)]])).join('')+'</details>':'');
  }
  function evidencePreview(sample,empty='Preview unavailable.') {
    if(!sample)return '<p role="status">'+X.esc(empty)+'</p>';
    if(sample.mime==='image/svg+xml')return sampleImage(sample,'Fictional supporting image');
    if(sample.mime==='application/pdf'){
      if(!sample.preview)return '<p role="status">PDF preview unavailable.</p>';
      return '<article class="record-sheet" aria-label="Fictional PDF preview"><p class="small">Fictional PDF · Page 1 of 1</p>'+
        '<h3>'+X.esc(sample.preview.title)+'</h3><p>'+X.esc(sample.preview.note)+'</p></article>';
    }
    if(sample.mime==='text/plain')return '<p>'+X.esc(sample.content)+'</p>';
    return '<p role="status">Unsupported file type.</p>';
  }
  function downloadSample(sample) {
    const url=URL.createObjectURL(new Blob([sample.content],{type:sample.mime}));
    const link=document.createElement('a');
    link.href=url;
    link.download=sample.name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }


  const recordValue=answer=>answer==null||typeof answer==='string'&&!answer.trim()?'Not provided':
    answer===true?'Yes':answer===false?'No':String(window.BIMS_CONFIG?.purokLabel?.(answer)??answer);

  function printableMarkup(record,printing=false) {
    if(record.forms){
      return printing?record.forms.map(form=>printableMarkup(form.build(),true)).join(''):
        record.forms.map((form,index)=>'<details class="workflow-member" data-complete-form="'+index+'"><summary>'+
          X.esc(form.label)+'</summary><div></div></details>').join('');
    }
    const cell=answer=>X.esc(recordValue(answer));
    const pairs=fields=>'<dl class="record-sheet-fields">'+
      fields.map(([label,answer])=>'<div><dt>'+cell(label)+'</dt><dd>'+cell(answer)+'</dd></div>').join('')+'</dl>';
    const table=section=>'<table class="record-sheet-table">'+(section.widths?'<colgroup>'+section.widths.map(weight=>
      '<col style="width:'+100*weight/section.widths.reduce((sum,n)=>sum+n,0)+'%">').join('')+'</colgroup>':'')+'<thead><tr>'+
      section.columns.map(label=>'<th scope="col">'+cell(label)+'</th>').join('')+'</tr></thead><tbody>'+
      section.rows.map(row=>'<tr>'+section.columns.map((_,index)=>'<td>'+cell(row[index])+'</td>').join('')+'</tr>').join('')+
      '</tbody></table>';
    return '<article class="record-sheet '+(record.landscape?'record-sheet-wide':'record-sheet-portrait')+
      (record.registrationCopy?' registration-copy':'')+'"'+(printing&&record.registrationCopy?' id="registration-print"':'')+'>'+
      '<header>'+X.seal('record-sheet-seal')+'<div><p>Barangay Southern Davao, Panabo City</p><h2>'+cell(record.title)+'</h2></div></header>'+
      (record.metadata?.length?pairs(record.metadata):'')+(record.note?'<p class="record-sheet-note">'+cell(record.note)+'</p>':'')+
      record.sections.map(item=>section(item.title,item.signatures?
        '<div class="record-signatures">'+item.signatures.map(label=>'<div><span>'+cell(label)+'</span></div>').join('')+'</div>':
        item.columns?item.rows.length?'<div class="record-sheet-scroll"'+(record.landscape?' tabindex="0" role="region" aria-label="'+X.esc(item.title)+'"':'')+'>'+table(item)+'</div>':
          '<p>No records match this selection.</p>':pairs(item.fields))).join('')+'</article>';
  }

  async function downloadPrintable(record,authorized=()=>true) {
    if(!authorized())return;
    const {jsPDF}=await X.loadJsPDF();
    if(!authorized())return;
    const doc=new jsPDF({format:'a4',orientation:record.landscape?'landscape':'portrait'});
    const margin=12,width=doc.internal.pageSize.getWidth()-2*margin;
    const height=doc.internal.pageSize.getHeight(),bottom=height-15;
    let y=margin,lineHeight=4.2,continuation=[];
    doc.setTextColor(20,42,30);
    doc.setDrawColor(125,148,134);
    doc.setLineWidth(.18);
    const font=(size,bold=false)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);};
    const continuationTop=()=>continuation.length?margin+continuation.length*4+4:margin;
    function newPage(continueRecord=true) {
      doc.addPage();
      y=margin;
      if(!continueRecord||!continuation.length)return;
      font(9,true);
      doc.text(continuation,margin,y+3,{lineHeightFactor:4/(9*25.4/72)});
      y=continuationTop();
      doc.line(margin,y-2,margin+width,y-2);
    }
    function textLine(text,size=10,bold=false) {
      font(size,bold);
      const lines=doc.splitTextToSize(String(text),width);
      for(const line of lines){
        if(y+lineHeight>bottom)newPage();
        doc.text(line,margin,y+3);y+=size>13?7:lineHeight;
      }
    }
    function drawTable(item,fieldTable=false,title='') {
      if(!item.rows.length){
        if(title){
          if(y+4+2*lineHeight>bottom)newPage();
          y+=4;textLine(title,12,true);
        }
        textLine('No records match this selection.');return;
      }
      const weights=item.pdfWidths||item.widths||item.columns.map(()=>1);
      const total=weights.reduce((a,b)=>a+b,0);
      const widths=weights.map(weight=>width*weight/total);
      const censusLayout=continuation.length>0;
      const pad=censusLayout ? .85 : 2;
      const rowExtra=censusLayout?2:3;
      const baseline=censusLayout?3.2:4;
      const rowHeight=lines=>lines*lineHeight+rowExtra;
      const wrap=row=>widths.map((w,index)=>doc.splitTextToSize(recordValue(row[index]),w-2*pad));
      function drawChunk(cells,start,count,header=false) {
        let x=margin;
        const h=rowHeight(count);
        cells.forEach((lines,i)=>{
          if(header||fieldTable&&i===0){doc.setFillColor(234,243,236);doc.rect(x,y,widths[i],h,'FD');}
          else doc.rect(x,y,widths[i],h);
          const part=lines.slice(start,start+count);
          if(part.length)doc.text(part,x+pad,y+baseline,{lineHeightFactor:lineHeight/(9*25.4/72)});
          x+=widths[i];
        });
        y+=h;
      }
      font(9,true);
      const headings=wrap(item.columns);
      const count=Math.max(...headings.map(lines=>lines.length));
      const header=()=>{if(!fieldTable){font(9,true);drawChunk(headings,0,count,true);}font(9);};
      font(9);
      const firstLines=Math.max(1,...wrap(item.rows[0]).map(lines=>lines.length));
      const headerHeight=fieldTable?0:rowHeight(count);
      const continuedTitle=item.pdfRepeatTitle&&title?title+' (continued)':'';
      let titleHeight=0;
      let continuedTitleHeight=0;
      if(title){
        font(12,true);
        titleHeight=4+doc.splitTextToSize(title,width).length*lineHeight;
        if(continuedTitle)continuedTitleHeight=4+doc.splitTextToSize(continuedTitle,width).length*lineHeight;
      }
      const freshSpace=bottom-continuationTop();
      const firstFitsFresh=titleHeight+headerHeight+rowHeight(firstLines)<=freshSpace;
      if(y+titleHeight+headerHeight+rowHeight(firstFitsFresh?firstLines:1)>bottom)newPage();
      if(title){y+=4;textLine(title,12,true);}
      header();
      for(const row of item.rows){
        const cells=wrap(row),lines=Math.max(1,...cells.map(cell=>cell.length));
        let start=0;
        while(start<lines){
          let capacity=Math.floor((bottom-y-rowExtra)/lineHeight);
          const freshCapacity=Math.floor((freshSpace-continuedTitleHeight-headerHeight-rowExtra)/lineHeight);
          if(capacity<1||(!start&&lines<=freshCapacity&&lines>capacity)){
            newPage();
            if(continuedTitle){y+=4;textLine(continuedTitle,12,true);}
            header();
            if(censusLayout&&start&&item.pdfRowLabel){
              font(9,true);
              const label=doc.splitTextToSize(item.pdfRowLabel(row)+' - Continued',width-2*pad);
              const h=rowHeight(label.length);
              doc.setFillColor(244,249,245);doc.rect(margin,y,width,h,'FD');
              doc.text(label,margin+pad,y+baseline,{lineHeightFactor:lineHeight/(9*25.4/72)});
              y+=h;font(9);
            }
            capacity=Math.floor((bottom-y-rowExtra)/lineHeight);
          }
          const taking=Math.min(capacity,lines-start);
          drawChunk(cells,start,taking);start+=taking;
        }
      }
    }
    const drawPairs=(fields,title='',pdfRepeatTitle=false)=>drawTable({columns:['Field','Response'],widths:[.43,.57],
      rows:fields,pdfRepeatTitle},true,title);
    function drawRecord(record){
      font(9,true);
      continuation=record.pdfContinuation?doc.splitTextToSize('Barangay Southern Davao | '+record.pdfContinuation,width):[];
      lineHeight=continuation.length&&!record.registrationCopy?3.75:4.2;
      const seal=window.BIMS_SEAL_PNG;
      if(seal)doc.addImage(seal,'PNG',margin,margin,15,15);
      const titleX=seal?margin+20:margin;
      font(10);
      doc.text('Barangay Southern Davao, Panabo City',titleX,y+4);
      font(16,true);
      const title=doc.splitTextToSize(record.title,width-(titleX-margin));
      doc.text(title,titleX,y+12);
      y+=Math.max(20,12+title.length*6);
      doc.line(margin,y-2,margin+width,y-2);
      if(record.metadata?.length)drawPairs(record.metadata);
      if(record.note){y+=2;textLine(record.note);}
      for(const item of record.sections){
        if(item.columns){
          drawTable(item,false,item.title);
          continue;
        }
        if(item.pdfRepeatTitle&&item.fields?.length){
          drawPairs(item.fields,item.title,true);
          continue;
        }
        if(y+(item.signatures?(continuation.length?4+lineHeight+22:32):17)>bottom)newPage();
        y+=4;textLine(item.title,12,true);
        if(item.signatures){
          if(y+22>bottom)newPage();
          const step=width/item.signatures.length;
          item.signatures.forEach((label,index)=>{
            const x=margin+index*step;
            doc.line(x,y+12,x+step-8,y+12);font(9);doc.text(label,x,y+17);
          });
          y+=22;
        }else if(item.fields.length)drawPairs(item.fields);
      }
    }
    if(record.forms){
      for(const [index,form] of record.forms.entries()){
        if(index){
          await new Promise(resolve=>setTimeout(resolve,0));
          if(!authorized())return;
          newPage(false);
        }
        drawRecord(form.build());
      }
    }else drawRecord(record);
    const count=doc.getNumberOfPages();
    for(let page=1;page<=count;page++){
      doc.setPage(page);font(9);
      doc.text('Page '+page+' of '+count,margin+width,height-8,{align:'right'});
    }
    if(authorized())await X.saveFile(doc.output('blob'),record.filename+'.pdf');
  }

  function printPrintable(record,authorized=()=>true) {
    if(!authorized()||document.getElementById('printSheet'))return;
    const sheet=document.createElement('section');
    sheet.id='printSheet';sheet.className='printable-record-output';sheet.innerHTML=printableMarkup(record,true);
    document.body.append(sheet);
    const cleanup=()=>sheet.remove();
    window.addEventListener('afterprint',cleanup,{once:true});
    try{window.print();}
    catch(error){window.removeEventListener('afterprint',cleanup);cleanup();throw error;}
  }

  function prepareRecordPreview(dialog,label='Record content') {
    dialog.el.classList.add('portrait-record-preview');
    const content=dialog.$('.modal-b');
    content.tabIndex=0;
    content.setAttribute('role','region');
    content.setAttribute('aria-label',label);
  }
  function openPrintable(record,authorized,{back,actions=[],outputRecord=()=>record}={}) {
    if(!authorized())return;
    const canOutput=()=>authorized()&&(!record.outputAllowed||record.outputAllowed());
    const dialog=X.modal({title:back?record.title:record.registrationCopy?'Submitted registration copy':'Printable record',size:'lg',body:printableMarkup(record)+
      '<p class="workflow-issue" data-print-issue role="alert"></p>',
      foot:(back?'<button type="button" class="btn" data-close>'+X.esc(back)+'</button>':'')+
        actions.map((action,index)=>'<button type="button" class="btn" data-sheet-action="'+index+'">'+X.esc(action.label)+'</button>').join('')+
        (canOutput()?'<button type="button" class="btn" data-record-print>Print</button><button type="button" class="btn primary" data-record-pdf>Download PDF</button>':'')});
    for(const [index,action] of actions.entries()){
      dialog.$('[data-sheet-action="'+index+'"]').onclick=()=>{
        if(!authorized())return;
        dialog.close();
        action.open();
      };
    }
    for(const disclosure of dialog.$$('[data-complete-form]')){
      disclosure.addEventListener('toggle',()=>{
        if(disclosure.open&&authorized()&&!disclosure.lastElementChild.hasChildNodes()){
          disclosure.lastElementChild.innerHTML=printableMarkup(record.forms[+disclosure.dataset.completeForm].build());
        }
      });
    }
    if(!record.landscape&&!record.forms)prepareRecordPreview(dialog);
    const issue=dialog.$('[data-print-issue]');
    dialog.$('[data-record-print]')?.addEventListener('click',()=>{
      if(!canOutput())return;
      try{
        const printable=outputRecord();
        if(printable)printPrintable(printable,canOutput);
      }
      catch{issue.textContent='Printing is unavailable. Try downloading the PDF.';}
    });
    const pdf=dialog.$('[data-record-pdf]');
    if(pdf)pdf.onclick=async()=>{
      if(!canOutput()||pdf.disabled)return;
      pdf.disabled=true;issue.textContent='';
      try{
        const printable=outputRecord();
        if(printable)await downloadPrintable(printable,canOutput);
      }
      catch{issue.textContent='PDF download is unavailable. Use Print to save a PDF through your browser.';}
      finally{pdf.disabled=false;}
    };
  }


  function listingButtons(allLabel='Print or export all matching') {
    return '<button type="button" class="btn sm" data-record-scope="page">Print current page</button>'+
      '<button type="button" class="btn sm" data-record-scope="all">'+X.esc(allLabel)+'</button>';
  }

  function openListing(table,scope,options) {
    if(!options.allowed())return;
    if(options.sensitiveFilters?.some(key=>table.state.f[key])){
      X.toast('Clear restricted filters before exporting named records.');return;
    }
    const result=table.listing(scope);
    if(!result){X.toast('Correct the date range before printing or downloading.');return;}
    if(result.rows.length>5000){X.toast('Narrow the filters to 5,000 records or fewer, or print the current page.');return;}
    const allowed=()=>{
      if(!options.allowed())return false;
      if(!options.rowAllowed)return true;
      const asOf=W.philippineToday();
      return result.rows.every(row=>options.rowAllowed(row,asOf));
    };
    if(!allowed()){X.toast('Export permission is required for one or more records in this output.');return;}
    const page=scope==='page';
    const pageOnly=page&&Boolean(options.rowAllowed);
    const rows=result.rows.map((record,index)=>[(pageOnly?0:result.offset)+index+1,...options.row(record)]);
    openPrintable({
      title:options.title,filename:options.filename+(page?'-page-'+result.page:'-all-matching'),
      landscape:options.landscape!==false,
      metadata:[...(options.metadata||[]),['Output scope',page?'Current table page '+result.page:'All matching records'],
        ...result.details,...(pageOnly?[]:[['Matching records',result.total]]),['Included records',rows.length]],
      sections:[{title:options.section||'Records',columns:['No.',...options.columns],rows,
        widths:[0.5,...(options.widths||options.columns.map(()=>1.4))]}]
    },allowed);
  }

  function bindListing(root,table,options) {
    if(!table)return;
    root.addEventListener('click',event=>{
      const control=event.target.closest('[data-record-scope]');
      if(control)openListing(table,control.dataset.recordScope,options);
    });
  }

  const trackingHref=reference=>'track-request.html#'+encodeURIComponent(reference);
  function confirmationReference(id,inputId='requestReference') {
    return '<div class="registration-reference"><div class="field"><label for="'+inputId+'">Public request reference</label>'+
      '<input class="input" type="text" id="'+inputId+'" data-confirmation-reference readonly value="'+X.esc(id)+'"></div>'+
      '<button type="button" class="btn" data-copy-reference>Copy reference</button>'+
      '<p data-reference-status role="status" class="muted"></p></div>'+
      '<div class="public-confirmation-actions" data-confirmation-actions><a class="btn primary" href="'+trackingHref(id)+'">Track My Request</a></div>';
  }
  function confirmationNavigation(route,attribute) {
    return '<nav class="public-confirmation-actions confirmation-navigation" aria-label="After submitting">'+
      '<a class="btn ghost" href="index.html">'+X.icon('house')+'Back to Home</a>'+
      '<a class="btn ghost" href="'+route+'" '+attribute+'>'+X.icon('plus')+'Start Another Request</a></nav>';
  }
  function bindConfirmationReference(root) {
    const reference=root.querySelector('[data-confirmation-reference]');
    const status=root.querySelector('[data-reference-status]');
    root.querySelector('[data-copy-reference]').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(reference.value);
        status.textContent='Request reference copied.';
      }catch{
        reference.focus();reference.select();
        status.textContent='The reference is selected. Use your device’s copy command.';
      }
    };
  }
  function credentialMarkup({pin}) {
    if(!pin)return '<p class="small muted">If you need a Private Access PIN, ask authorized staff at the barangay hall.</p>';
    return '<section class="form-section workflow-stack" data-credentials><h3>Private Access Credentials</h3>'+
      '<p>Keep your PIN confidential. Use it with your reference to open private request details. Staff do not need your PIN for physical pickup.</p>'+
      '<div class="field"><label for="requestPrivatePin">Private Access PIN</label><input class="input" id="requestPrivatePin" type="password" readonly autocomplete="off" value="******"></div>'+
      '<p class="small muted">These fictional credentials work in this browser tab.</p>'+
      '<div><button type="button" class="btn" data-toggle-pin aria-controls="requestPrivatePin" aria-pressed="false">Show PIN</button></div>'+
      '<div class="public-confirmation-actions"><button type="button" class="btn" data-copy-credentials>Copy reference and PIN</button>'+
      '<button type="button" class="btn" data-private-receipt>Save confidential receipt</button></div>'+
      '<p data-credential-status class="small muted" role="status"></p></section>';
  }
  function bindCredentials(root,{id,pin},authorized=()=>true) {
    if(!pin)return;
    const area=root.querySelector('[data-credentials]');
    const status=area.querySelector('[data-credential-status]');
    const input=area.querySelector('#requestPrivatePin'),toggle=area.querySelector('[data-toggle-pin]');
    toggle.onclick=()=>{
      const show=input.type==='password'&&authorized();
      input.type=show?'text':'password';
      input.value=show?pin:'******';
      toggle.textContent=show?'Hide PIN':'Show PIN';
      toggle.setAttribute('aria-pressed',String(show));
    };
    area.querySelector('[data-copy-credentials]').onclick=async()=>{
      if(!authorized())return;
      try{
        await navigator.clipboard.writeText('Reference: '+id+'\nPrivate Access PIN: '+pin);
        status.textContent='Reference and PIN copied.';
      }catch{
        status.textContent='Clipboard access is unavailable. Show the PIN to copy it manually, or save the confidential receipt.';
      }
    };
    area.querySelector('[data-private-receipt]').onclick=()=>{
      const receipt={title:'Confidential private credential receipt',filename:id+'-confidential',
        metadata:[['Request reference',id],['Private Access PIN',pin]],sections:[],
        note:'Keep this receipt private. Use both credentials in Track My Request. Your PIN is not required for pickup. If you lose it, ask authorized staff at the barangay hall for help.'};
      openPrintable(receipt,authorized);
    };
  }
  function openRequestRecovery(kind) {
    if(!W.canRecoverRequest(kind))return;
    const searchFields=[
      {n:'name',l:'Full name on request',req:1},{n:'dob',l:'Date of birth',t:'date',req:1},
      {n:'purok',l:'Purok (optional)',t:'select',o:D.PUROKS},{n:'date',l:'Submission date (optional)',t:'date'}
    ];
    const checkFields=[
      {n:'channel',l:'Request made by',t:'select',o:['in person','authorized representative'],req:1},
      {n:'identityChecked',l:'I verified the requester’s identity in person.',t:'check',span:'all'},
      {n:'authorityChecked',l:'I verified the representative’s identity and authority.',t:'check',span:'all'}
    ];
    const modal=X.modal({title:'Staff-assisted request recovery',size:'lg',body:
      '<div class="workflow-stack"><p>Match the original request using verified details. Confirm identity and representative authority before giving out a reference or resetting a PIN.</p>'+
      '<form data-recovery-search class="workflow-stack" novalidate><div class="grid-form">'+fields(searchFields)+'</div>'+
      '<div><button type="submit" class="btn primary">Find requests</button></div></form>'+
      '<div data-recovery-results class="workflow-stack" aria-live="polite"></div></div>'});
    const search=modal.$('[data-recovery-search]'),results=modal.$('[data-recovery-results]');
    search.oninput=()=>results.replaceChildren();
    search.onsubmit=event=>{
      event.preventDefault();
      const criteria=extract(search);
      try{
        const {result,matches}=W.findRecoveryRequests(kind,criteria);
        if(result!=='matches'){
          results.textContent=result==='insufficient'?'Enter the full name and a valid birth date from the request.':'No eligible requests match the verified details.';
          return;
        }
        results.innerHTML='<p>'+matches.length+' eligible '+(matches.length===1?'request':'requests')+'</p>'+
          '<div class="grid-form">'+fields([{n:'choice',l:'Choose the verified request',t:'select',req:1,span:'all',
            o:matches.map(({name,type,date,status},index)=>[String(index+1)+'. '+name,type,date,status].join(' · '))},
            ...checkFields])+'</div><div class="public-confirmation-actions">'+
          '<button type="button" class="btn" data-recovery-action="reference">Disclose reference</button>'+
          '<button type="button" class="btn primary" data-recovery-action="reset">Set a new PIN</button></div>'+
          '<p data-issue class="workflow-issue" role="alert"></p>';
        const channel=results.querySelector('[name=channel]'),authority=results.querySelector('[name=authorityChecked]');
        const sync=()=>{authority.closest('.check').hidden=channel.value!=='authorized representative';};
        channel.onchange=sync;sync();
        for(const button of results.querySelectorAll('[data-recovery-action]')){
          button.onclick=()=>{
            try{
              const options=extract(results);
              const index=results.querySelector('[name=choice]').selectedIndex-1;
              if(!matches[index])throw Error('Choose the verified request.');
              const receipt=W.recoverRequest(matches[index],{...options,action:button.dataset.recoveryAction});
              results.innerHTML=kv([['Recovered public reference',receipt.id]])+
                (receipt.pin?credentialMarkup(receipt):'');
              bindCredentials(results,receipt,()=>W.canRecoverRequest(kind));
              X.paint();
            }catch(error){issue(results,error);}
          };
        }
        X.paint();
      }catch(error){results.textContent=error.message;}
    };
  }

  BIMS.workspaceUI={listingButtons,openListing,bindListing,openPrintable,downloadPrintable,printPrintable,printableMarkup,prepareRecordPreview,recordValue,recordDate,verificationForm,selectVerification,verificationValues,verificationHistory,documentMetadata,downloadSample,value,kv,section,details,presentationGroups,fields,form,sampleImage,extract,conditional,issue,residentLink,choices,chosen,label,familyLabel,safeHref,
    trackingHref,confirmationReference,confirmationNavigation,bindConfirmationReference,credentialMarkup,bindCredentials,openRequestRecovery,evidencePreview};
})();

