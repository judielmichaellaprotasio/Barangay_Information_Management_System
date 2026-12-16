(function(){
  const {ui:X,data:D,util:U,residentWorkflow:W,workspaceUI:H}=BIMS;
  const page=X.shell({page:'properties',title:'Dwellings & Occupancy',crumbs:['Community Records','Dwellings & Occupancy'],actions:X.can('edit')?'<button class="btn primary" id="new">Add dwelling</button>':''});
  if(!page)return;
  function render(){
    const current=W.currentOccupancies(),{byDwelling}=W.occupancyIndex(current);
    const rows=D.properties.map(p=>({...p,count:byDwelling.get(p.id)?.length||0}));
    page.innerHTML='<div id="dwScope"></div><section class="stats" id="dwStats"></section><section class="panel workflow-list" id="table"></section>';
    // Summary cards follow the purok filter (either table view).
    const dwellingPurok=new Map(rows.map(row=>[row.id,row.purok]));
    const drawStats=(scoped,puroks)=>{
      const purok=puroks.length===1?puroks[0]:'';
      const inScope=p=>!puroks.length||puroks.includes(p);
      const occ=current.filter(o=>inScope(dwellingPurok.get(o.dwelling)));
      page.querySelector('#dwStats').innerHTML=X.stat({l:'Dwellings',v:rows.filter(r=>inScope(r.purok)).length,i:'building-2',link:{page:'properties',query:{purok},fragment:'table'}})+
        X.stat({l:'Current household occupancies',v:occ.length,i:'home',tone:'green',link:{page:'properties',query:{view:'occupancies',purok},fragment:'table'}})+
        X.stat({l:'Rented occupancies',v:occ.filter(o=>o.tenure==='Rented').length,i:'key-round',tone:'gold',link:{page:'properties',query:{view:'occupancies',tenure:'Rented',purok},fragment:'table'}});
      page.querySelector('#dwScope').innerHTML=X.scopeNote(puroks);X.paint();
    };
    const mount=page.querySelector('#table');
    if(new URLSearchParams(location.search).get('view')==='occupancies'){
      const dwellings=new Map(rows.map(row=>[row.id,row]));
      const matches=current.map(entry=>({...entry,purok:dwellings.get(entry.dwelling)?.purok||''}));
      X.table(mount,{rows:matches,onScope:drawStats,summaryFilters:true,emptyTitle:'No current household occupancies',keys:['household','dwelling','purok'],
        filters:[{k:'purok',l:'Purok',o:D.PUROKS},{k:'tenure',l:'Tenure',o:[...new Set(['Rented',...matches.map(entry=>entry.tenure).filter(Boolean)])]}],
        cols:[{k:'dwelling',l:'Dwelling',lead:true},{k:'household',l:'Household'},{k:'purok',l:'Purok'},
          {k:'tenure',l:'Tenure'},{k:'start',l:'Move in'},{k:'action',l:'Details',sort:false,r:row=>
            '<a class="btn sm" href="properties.html#'+encodeURIComponent(row.dwelling)+'">Open dwelling</a>'}]});
      return;
    }
    X.table(mount,{rows,onScope:drawStats,summaryFilters:true,emptyTitle:'No dwelling records',keys:['id','house','street','purok'],filters:[{k:'purok',l:'Purok',o:D.PUROKS}],cols:[{k:'house',l:'Dwelling',lead:true,r:p=>X.person([p.house,p.street].filter(Boolean).join(' '),p.id)},{k:'purok',l:'Purok'},{k:'construction',l:'Type'},{k:'condition',l:'Condition'},{k:'count',l:'Current households'}],onRow:view});
  }
  function view(p){
    const rows=W.read().occupancies.filter(o=>o.dwelling===p.id);
    const m=X.modal({title:'Dwelling '+p.id,sub:H.value(p.purok),size:'lg',body:'<div class="workflow-stack">'+H.kv([['House label',p.house],['Street',p.street],['Purok',p.purok],['Construction',p.construction],['Other type of house',p.constructionOther],['Reported physical condition',p.condition]])+H.section('Occupancy history',rows.length?'<div class="list">'+rows.map(o=>'<div class="list-item"><span class="body"><a href="households.html#'+encodeURIComponent(o.household)+'">'+H.value(o.household)+'</a><br><small>'+H.value(o.tenure+(o.tenureOther?' ('+o.tenureOther+')':'')+' · '+(o.start||'Unknown')+' – '+(o.end||'Current'))+'</small><br><small>'+H.value(o.landlordStatus==='Unknown'?'Landlord unknown':X.can('sensitive')?o.landlord:'')+'</small></span>'+(!o.end&&X.can('edit')?'<button class="btn sm" data-end="'+o.id+'">Move out</button>':'')+'</div>').join('')+'</div>':'<p class="muted">No linked occupancy.</p>')+'</div>',foot:X.can('edit')?'<button class="btn" id="edit">Edit dwelling</button><button class="btn primary" id="move">Link / move in household</button>':''});
    m.$('#edit')?.addEventListener('click',()=>{m.close();edit(p);});m.$('#move')?.addEventListener('click',()=>{m.close();move(p);});
    m.$$('[data-end]').forEach(b=>b.onclick=()=>{const o=rows.find(r=>r.id===b.dataset.end);m.close();end(o);});
  }
  function edit(p){
    const defs=[{n:'house',l:'Dwelling / house label',req:1},{n:'street',l:'Street or sitio'},{n:'purok',l:'Purok',t:'select',o:D.PUROKS,req:1},...W.housingReportFields.filter(f=>['construction','constructionOther','condition'].includes(f.n))];
    const m=X.modal({title:p?'Edit dwelling':'Add residential dwelling',size:'lg',body:'<div class="grid-form">'+H.fields(defs,p||{})+'</div><p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save dwelling</button>'});
    H.conditional(m.el,defs);
    m.$('#save').onclick=()=>{try{const v=H.extract(m.el);
      const active=defs.filter(f=>W.fieldActive(f,v,defs));
      const validate=p ? active.filter(f=>!['construction','constructionOther','condition'].includes(f.n)||v[f.n]!==String(p[f.n]??'')||f.n==='constructionOther'&&v.construction!==p.construction) : active;
      W.check(v,validate);
      const locationKey=record=>['purok','house','street'].map(key=>String(record[key]??'').trim().replace(/\s+/g,' ').toLowerCase()).join('|');
      if(D.properties.some(record=>record.id!==p?.id&&locationKey(record)===locationKey(v))) throw Error('A dwelling already has this label and address. Use its existing record.');
      if(v.construction!=='Other') v.constructionOther='';
      if(p&&W.read().occupancies.some(o=>o.dwelling===p.id&&!o.end)&&['purok','house','street'].some(n=>String(p[n]??'')!==v[n]))throw Error('Do not change an occupied dwelling address; record a new dwelling and move the household.');
      const id=p?.id||W.id('DWL');W.commit(s=>{s.dwellings[id]={...p,...v,id,barangay:D.BARANGAY.name,updated:W.isoToday(),status:p?.status||'Not occupied'};W.log(s,'Saved dwelling',id);});W.applyRecords();m.close();render();
    }catch(e){H.issue(m.el,e);}};
  }

  function move(p){
    const defs=[{n:'household',l:'Household',t:'select',o:D.households.map(h=>h.id+' \u2014 '+h.headName),req:1},
      {n:'start',l:'Move-in date',t:'date',req:1},
      ...W.housingReportFields.filter(f=>['tenure','tenureOther','landlordStatus','landlord'].includes(f.n))];
    const m=X.modal({title:'Link or move in household',size:'lg',body:'<div class="grid-form">'+H.fields(defs,{start:W.isoToday()})+'</div><p class="small muted">Recording a move ends the previous current occupancy on the move-in date.</p><p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Record move-in</button>'});
    H.conditional(m.el,defs);
    m.$('#save').onclick=()=>{try{
      const values=H.extract(m.el);
      W.moveIn(H.chosen(values.household),p.id,values.start,values);
      m.close();render();
    }catch(error){H.issue(m.el,error);}};
  }

  function end(o){
    const m=X.modal({title:'Record move-out',body:H.fields([{n:'end',l:'Move-out date',t:'date',req:1}],{end:W.isoToday()})+'<p data-issue class="workflow-issue"></p>',foot:'<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Record move-out</button>'});
    m.$('#save').onclick=()=>{try{
      W.moveOut(o.id,H.extract(m.el).end);
      m.close();render();
    }catch(error){H.issue(m.el,error);}};
  }
  document.querySelector('#new')?.addEventListener('click',()=>edit());render();const p=D.properties.find(p=>p.id===decodeURIComponent(location.hash.slice(1)));if(p)view(p);
})();

