// Schnellprüfung KNN (KfW 296): Wohnfläche und modifizierte Lebenszykluskosten.
// Rechenweg nach dem KNN-Berechnungstool der KfW, Version 1.05 (Stand August 2025), ohne Wärmenetz.
// Ersetzt nicht das Tool: Der Nachweis für den Antrag ist mit dem offiziellen Tool zu führen.
(function(root){
  var K={bkEinfach:2350,bkMittel:3275,bpiBasis:128.5,jahre:50,mwst:1.19,bpiGrenze:140,flaeche0:25,flaecheRolli0:40,proRaum:15,
         warmwasserDirekt:2,jazRef:4,minAnteil:0.7};
  K.zuschlag=0.75*(K.bkMittel-K.bkEinfach);
  var tab=null;
  function laden(){
    if(tab) return tab;
    var D=root.KNN_DATA;if(!D) return null;
    tab={};var p=0;
    for(var i=0;i<D.plzD.length;i++){p+=D.plzD[i];tab[p]=D.pairs[D.idx[i]]}
    return tab;
  }
  function plzInfo(plz){
    var t=laden(),n=parseInt(String(plz||'').replace(/\D/g,''),10);
    if(!t||!n||!t[n]) return null;
    return {rf:t[n][0],gtz:t[n][1]};
  }
  function num(v){
    var s=String(v==null?'':v).trim().replace(/\s/g,'').replace('€','');
    if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s=s.replace(/\./g,'');
    var x=parseFloat(s.replace(',','.'));return isNaN(x)?0:x;
  }
  function raeumeMin(wfl,rolli){
    if(!(wfl>0)) return 0;
    var b=rolli?K.flaecheRolli0:K.flaeche0,n=0;
    while(b+n*K.proRaum<wfl&&n<80) n++;
    return n;
  }
  // i: plz, bpi, wfl, nrf, raeume, rolli, r10, kg300, kg400, kg550, eH, eW, wH, wW, jazH, jazW, ap, gp
  function rechne(i){
    var r={fehler:[],hinweise:[]};
    var wfl=i.wfl,nrf=i.nrf;
    var pi=plzInfo(i.plz);
    if(!pi) r.fehler.push('Postleitzahl nicht in der Tabelle des Tools. Ohne PLZ gibt es keinen Regional- und Klimafaktor.');
    if(!(wfl>0)) r.fehler.push('Wohnfläche fehlt.');
    if(!(nrf>0)) r.fehler.push('Netto-Raumfläche (beheizt) fehlt.');
    if(!(i.bpi>0)) r.fehler.push('Baupreisindex fehlt.');
    // Teil 1: Wohnfläche
    var maxW=(i.rolli?K.flaecheRolli0:K.flaeche0)+i.raeume*K.proRaum;
    r.flaeche={max:maxW,raeumeMin:raeumeMin(wfl,i.rolli),ok:(wfl>0&&i.raeume>=1&&wfl<=maxW&&!!i.r10)};
    if(!(i.raeume>=1)) r.hinweise.push('Zahl der Aufenthaltsräume eintragen.');
    // Teil 2: Lebenszykluskosten
    var bauNetto=i.kg300+i.kg400+i.kg550,bauBrutto=bauNetto*K.mwst;
    var sum=i.eH+i.eW+i.wH+i.wW;
    if(!(i.ap>0)||!(i.gp>0)) r.fehler.push('Arbeits- und Grundpreis für Strom eintragen.');
    if(!(bauNetto>0)) r.fehler.push('Bauwerkskosten (KG 300, 400, ggf. 550) eintragen.');
    if(!(sum>0)) r.fehler.push('Endenergiebedarf für Heizung und Warmwasser eintragen.');
    if(i.ap>3) r.hinweise.push('Arbeitspreis in €/kWh angeben (zum Beispiel 0,32), nicht in Cent.');
    if(i.kg300>0&&!(i.kg400>0)) r.hinweise.push('KG 300 und KG 400 müssen beide befüllt sein.');
    if(i.bpi>0&&(i.bpi<10||i.bpi>999)) r.hinweise.push('Baupreisindex prüfen, Format zum Beispiel 141,7.');
    if(wfl>0){
      var qH=(i.eH+i.wH*i.jazH)/wfl,qW=(i.eW+i.wW*i.jazW)/wfl,rd=function(x){return String(Math.round(x)).replace('.',',')};
      if(qH>120) r.hinweise.push('Heizung: '+rd(qH)+' kWh Wärme je m² Wohnfläche ist unplausibel hoch (üblich 30 bis 60). Strom direkt und Wärmepumpe nicht doppelt eintragen, bei Klimasplit nur Wärmepumpe.');
      if(qW>62.5) r.hinweise.push('Warmwasser: '+rd(qW)+' kWh Wärme je m² Wohnfläche ist unplausibel hoch (üblich 10 bis 25). Strom direkt und Wärmepumpe nicht doppelt eintragen.');
    }
    if(r.fehler.length||!pi) return r;
    var iH=i.eH/nrf,iW=i.eW/nrf,jH=i.wH/nrf,jW=i.wW/nrf;
    // Ist: Energie
    var c64=i.ap*(jH+jW)+i.ap*(iH+iW);
    var d64=(iH+iW+jH+jW>0)?i.gp/nrf:0;
    var c66=c64/pi.gtz+d64,c67=c66*nrf;
    var c50=bauBrutto/K.jahre,e80=c50+c67;
    // Anforderungswert
    var c57=(K.bkEinfach/K.bpiBasis)*i.bpi,f57=c57*wfl*pi.rf;
    var c60=f57*(1+K.zuschlag/K.bkEinfach),d84=c60/K.jahre;
    var c71=((jH*i.jazH+jW*i.jazW)/K.jazRef)*i.ap+((iH+iW*K.warmwasserDirekt)/K.jazRef)*i.ap;
    var d71=i.gp/nrf,c73=c71/pi.gtz+d71,d85=c73*nrf,d86=d84+d85;
    var g84=((K.bkEinfach+K.zuschlag)*root.KNN_DATA.rfMax*K.bpiGrenze/K.bpiBasis)/K.jahre*1.15*1.25,g86=g84*wfl;
    var ok=(d86>=e80&&e80>=K.minAnteil*d86&&d86<g86);
    var maxBrutto=K.jahre*(d86-c67),minBrutto=K.jahre*(K.minAnteil*d86-c67);
    r.lcc={ist:{bau:c50,energie:c67,summe:e80},soll:{bau:d84,energie:d85,summe:d86},kappe:g86,
           zuHoch:e80>d86,zuNiedrig:e80<K.minAnteil*d86,ok:ok,
           bauNettoMax:maxBrutto/K.mwst,bauNettoMin:Math.max(0,minBrutto/K.mwst),bauNetto:bauNetto,
           proM2:{max:maxBrutto/K.mwst/wfl,ist:bauNetto/wfl},rf:pi.rf,gtz:pi.gtz,
           spielraum:(maxBrutto/K.mwst)-bauNetto};
    if(r.lcc.kappe<=d86) r.hinweise.push('Anforderungswert über dem höchsten möglichen Grenzwert des Tools.');
    return r;
  }
  var api={rechne:rechne,plzInfo:plzInfo,num:num,raeumeMin:raeumeMin,K:K};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  root.KNN=api;
})(typeof window!=='undefined'?window:globalThis);
