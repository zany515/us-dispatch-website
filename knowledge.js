'use strict';
(() => {
 const form = document.querySelector('#sn-lookup');
 if(form) {
  const kind = document.querySelector('#sn-kind'), input = document.querySelector('#sn-query'), result = document.querySelector('#sn-result'), submit = form.querySelector('button');
  const placeholders = {vin:'e.g. 1FT… (17 characters)',usdot:'e.g. 1234567',mc:'e.g. 123456',company:'Enter legal company name',recall:'Enter 17-character VIN'};
  const create = (tag,text,cls) => {const x=document.createElement(tag); x.textContent=text;if(cls)x.className=cls;return x;};
  const officialLink=(url,label)=>{const a=create('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
  const linksFor=(pairs)=>{const row=create('div','','sn-result-links');pairs.forEach(pair=>row.append(officialLink(...pair)));return row;};
  const reset=()=>{input.placeholder=placeholders[kind.value];input.value='';result.replaceChildren();};
  kind.addEventListener('change', reset); input.placeholder=placeholders[kind.value];
  form.addEventListener('submit',async ev=>{
    ev.preventDefault();let val=input.value.trim(),type=kind.value; result.replaceChildren();
    if(type==='vin'||type==='recall'){
     val=val.toUpperCase().replace(/\s/g,'');
     if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(val)){result.textContent='Enter a valid 17-character VIN (no I, O or Q).';return;}
     const recall='https://www.nhtsa.gov/recalls?vin='+encodeURIComponent(val);
     const api='https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(val)+'?format=json';
     if(type==='recall'){result.append(create('p','Open NHTSA to check current recall information for this VIN.'),linksFor([[recall,'Check recalls on NHTSA']]));return;}
     result.append(create('p','Requesting manufacturer-reported VIN data from NHTSA…'));
     submit.disabled=true;kind.disabled=true;input.disabled=true;
     try{
      const resp=await fetch(api,{signal:AbortSignal.timeout(12000),credentials:'omit',referrerPolicy:'no-referrer'});
      if(!resp.ok)throw Error('Agency unavailable');const data=(await resp.json()).Results?.[0];
      if(!data)throw Error('No result'); result.replaceChildren();
      const list=create('dl','','sn-result-data');
      for(const [key,label] of [['Make','Make'],['Model','Model'],['ModelYear','Year'],['VehicleType','Vehicle type'],['BodyClass','Body style'],['Manufacturer','Manufacturer'],['DriveType','Drive type'],['FuelTypePrimary','Fuel'],['EngineCylinders','Engine cylinders'],['GVWR','GVWR range']]){
        if(data[key]){let d=create('div','');d.append(create('dt',label),create('dd',data[key]));list.append(d);}
      }
      result.append(create('p',data.ErrorCode==='0'?'NHTSA decoded vehicle information.':'NHTSA returned a partial or uncertain result. Verify with the manufacturer.'),list);
      if(data.ErrorText&&data.ErrorCode!=='0')result.append(create('p',data.ErrorText,'sn-note'));
     }catch{result.replaceChildren(create('p','The official VIN service did not return a result here. Use the direct government lookup below.'));}
     finally{submit.disabled=false;kind.disabled=false;input.disabled=false;}
     result.append(linksFor([[api,'Open NHTSA VIN data'],['https://vpic.nhtsa.dot.gov/decoder/','Official VIN decoder'],[recall,'Check recalls']]));
     return;
    }
    let pairs=[];
    if(type==='usdot'||type==='mc'){
      val=val.replace(/^(?:USDOT|DOT|MC|MX)\s*[-#]?\s*/i,'');
      if(!/^\d{1,10}$/.test(val)){result.textContent='Enter the numeric USDOT or MC/MX identifier.';return;}
      // Direct deep link only for documented USDOT parameter; other lookups use official search form.
      if(type==='usdot') pairs.push(['https://safer.fmcsa.dot.gov/query.asp?searchtype=ANY&query_type=queryCarrierSnapshot&query_param=USDOT&query_string='+encodeURIComponent(val),'View SAFER snapshot']);
    }else if(val.length<2){result.textContent='Enter at least two characters.';return;}
    result.append(create('p','Search for '+val+' in the official company records. Confirm current authority in Motus before booking.'));
    pairs.push(['https://safer.fmcsa.dot.gov/CompanySnapshot.aspx','Open SAFER search'],['https://motus.dot.gov/public/search','Check Motus registration']);
    result.append(linksFor(pairs));
  });
 }
 const quiz=document.querySelector('#sn-quiz');
 if(quiz){
  const score=document.querySelector('#sn-score');
  quiz.addEventListener('submit',ev=>{ev.preventDefault();let n=0,total=0;quiz.querySelectorAll('.sn-question').forEach(q=>{total++;const yes=q.querySelector('input:checked')?.value===q.dataset.answer;if(yes)n++;const feedback=q.querySelector('.sn-feedback');feedback.hidden=false;feedback.dataset.correct=String(yes);feedback.textContent=(yes?'Correct. ':'Review. ')+q.dataset.explain;});score.textContent=n+' of '+total+' correct. Review the explanations above.';});
  quiz.addEventListener('reset',()=>{score.textContent='';quiz.querySelectorAll('.sn-feedback').forEach(x=>{x.hidden=true;x.textContent='';});});
 }
})();
