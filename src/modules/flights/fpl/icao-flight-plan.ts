import {emptyPlan, wrapFormText, type PlanForm} from './flight-plan';

export const icaoCellCounts:Partial<Record<keyof PlanForm,number>>={filingTime:6,originator:8,identification:7,rules:1,flightType:1,number:2,aircraftType:4,wake:1,departure:4,departureTime:4,speed:5,level:5,destination:4,eet:4,alternate:4,alternate2:4,endurance:4,persons:3,dinghyNumber:2,dinghyCapacity:3};

// Coordinates follow the ICAO model form (Doc 4444, Appendix 2, page A2-2).
// The editor and printed sheet share this geometry and the existing PlanForm data.
export const icaoFields = [
  ['addressees',154,67,745,75,'Destinatarios ATS',200,'ats'],
  ['filingTime',1,166,149,26,'Hora de depósito UTC · DDHHMM',6,'ats'],
  ['originator',179,166,199,26,'Remitente ATS',8,'ats'],
  ['specificAddress',410,193,489,26,'Identificación exacta de destinatarios o remitente',200,'ats'],
  ['identification',251,269,174,26,'7 · Identificación de la aeronave',7],
  ['rules',595,269,28,26,'8 · Reglas de vuelo',1],
  ['flightType',795,269,28,26,'8 · Tipo de vuelo',1],
  ['number',27,316,49,26,'9 · Número de aeronaves',2],
  ['aircraftType',201,316,98,26,'9 · Tipo de aeronave OACI',4],
  ['wake',497,316,28,26,'9 · Categoría de estela turbulenta',1],
  ['comNav',673,316,103,26,'10a · Equipo COM NAV',30],
  ['surveillance',787,316,37,26,'10b · Vigilancia',20],
  ['departure',100,367,99,26,'13 · Aeródromo de salida',4],
  ['departureTime',325,367,99,26,'13 · Hora de salida UTC',4],
  ['speed',25,416,123,25,'15 · Velocidad de crucero',5],
  ['level',176,416,123,25,'15 · Nivel de crucero',5],
  ['route',0,416,900,126,'15 · Ruta',3000,'route'],
  ['destination',100,589,99,26,'16 · Aeródromo de destino',4],
  ['eet',321,589,100,26,'16 · Duración total prevista HHMM',4],
  ['alternate',522,589,99,26,'16 · Primer aeródromo alternativo',4],
  ['alternate2',723,589,99,26,'16 · Segundo aeródromo alternativo',4],
  ['other',0,638,900,100,'18 · Otros datos',3000,'area'],
  ['endurance',75,814,99,26,'19 E · Autonomía HHMM',4],
  ['persons',296,814,75,26,'19 P · Personas a bordo',3],
  ['dinghyNumber',75,961,49,26,'19 D · Número de botes',2,'dinghy'],
  ['dinghyCapacity',148,961,75,26,'19 D · Capacidad total de botes',3,'dinghy'],
  ['dinghyColor',296,961,225,26,'19 D · Color de botes',80,'dinghy'],
  ['aircraftColor',75,1011,825,26,'19 A · Color y marcas de la aeronave',200],
  ['remarks',75,1061,749,26,'19 N · Observaciones de supervivencia',3000],
  ['pic',75,1110,446,26,'19 C · Piloto al mando',120,'name'],
  ['filedBy',1,1159,272,74,'Presentado por',120,'name'],
] as const;

export const icaoEquipment = [
  ['radioU','U',644,815,'Radio de emergencia UHF 243 MHz'],
  ['radioV','V',720,815,'Radio de emergencia VHF 121.5 MHz'],
  ['radioE','E',795,815,'Transmisor de localización ELT'],
  ['survivalP','P',147,888,'Polar'],
  ['survivalD','D',223,888,'Desierto'],
  ['survivalM','M',298,888,'Marítimo'],
  ['survivalJ','J',374,888,'Selva'],
  ['jackets','J',497,888,'Chalecos salvavidas'],
  ['jacketL','L',573,888,'Chalecos con luces'],
  ['jacketF','F',648,888,'Chalecos con fluoresceína'],
  ['jacketU','U',723,888,'Chalecos con radio UHF'],
  ['jacketV','V',798,888,'Chalecos con radio VHF'],
  ['dinghies','D',36,961,'Botes neumáticos'],
  ['dinghyCover','C',245,961,'Botes cubiertos'],
] as const;
export type EquipmentKey = typeof icaoEquipment[number][0];
export function equipmentState(f:PlanForm,key:EquipmentKey) {
  if (key.startsWith('jacket') && f.jackets === 'no') return 'no';
  if (key === 'dinghyCover' && f.dinghies === 'no') return 'no';
  return f[key];
}
export function toggleEquipment(f:PlanForm,key:EquipmentKey):PlanForm {
  return {...f,[key]:f[key] === 'no' ? 'yes' : 'no'};
}
export function survivalUnavailable(f:PlanForm) {
  return [f.survivalP,f.survivalD,f.survivalM,f.survivalJ].every(v=>v==='no');
}
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function icaoFlightPlan(f:PlanForm=emptyPlan(),footer='',showUnknown=true) {
  const out:string[]=[];
  const line=(x:number,y:number,x2:number,y2:number)=>out.push(`<path d="M${x} ${y}L${x2} ${y2}" stroke="#111" stroke-width="1" fill="none"/>`);
  const rect=(x:number,y:number,w:number,h:number,fill='white')=>out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#111"/>`);
  const text=(x:number,y:number,t:string,size=10,bold=false)=>out.push(`<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}"${bold?' font-weight="700"':''}>${esc(t)}</text>`);
  const label=(x:number,y:number,en:string,es:string)=>{text(x,y,en);text(x,y+11,es,9)};
  const arrow=(x:number,y:number)=>text(x,y,'➜',24);
  const end=(x:number,y:number)=>text(x,y,'≪≡',25);
  const cross=(x:number,y:number,w=27,h=27)=>{line(x+1,y+1,x+w-1,y+h-1);line(x+w-1,y+1,x+1,y+h-1)};
  rect(0,0,900,1234,'#dedede');rect(0,0,900,41);
  text(399,18,'FLIGHT PLAN',16,true);text(383,35,'PLAN DE VUELO',15);
  label(30,55,'PRIORITY','Prioridad');text(12,86,'≪≡ FF ➜',22,true);
  label(156,55,'ADDRESSEE(S)','Destinatarios');rect(154,67,746,75);line(154,92,900,92);line(154,117,900,117);
  label(43,153,'FILING TIME','Hora de depósito');label(210,153,'ORIGINATOR','Remitente');
  rect(0,166,150,26,'#dedede');rect(179,166,199,26,'#dedede');arrow(154,188);end(385,188);
  label(28,204,'SPECIFIC IDENTIFICATION OF ADDRESSEE(S) AND/OR ORIGINATOR','Identificación exacta de los destinatarios o del remitente');
  line(0,219,900,219);line(0,241,900,241);end(833,137);
  label(30,253,'3  MESSAGE TYPE','Tipo de mensaje');text(12,286,'≪≡ (FPL',23,true);
  label(265,253,'7  AIRCRAFT IDENTIFICATION','Identificación de la aeronave');
  label(560,253,'8  FLIGHT RULES','Reglas de vuelo');label(783,253,'TYPE OF FLIGHT','Tipo de vuelo');end(833,287);
  label(30,303,'9  NUMBER','Número');label(200,303,'TYPE OF AIRCRAFT','Tipo de aeronave');label(448,303,'WAKE TURBULENCE CAT.','Cat. de estela turbulenta');label(706,303,'10  EQUIPMENT','Equipo');text(480,339,'/',22);end(833,338);
  label(45,354,'13  DEPARTURE AERODROME','Aeródromo de salida');label(358,354,'TIME','Hora');end(435,387);
  label(27,403,'15  CRUISING SPEED','Velocidad de crucero');label(219,403,'LEVEL','Nivel');label(335,403,'ROUTE','Ruta');arrow(302,435);
  rect(321,416,579,25);rect(0,441,900,101);for(let y=466;y<542;y+=25)line(0,y,900,y);end(832,564);
  label(81,576,'16  DESTINATION AERODROME','Aeródromo de destino');label(326,555,'TOTAL EET','EET Total');text(353,584,'HR. MIN');label(522,576,'ALTN AERODROME','Aeródromo alt.');label(702,576,'2ND ALTN AERODROME','2° aeródromo alt.');arrow(488,609);arrow(688,609);end(833,609);
  label(27,625,'18  OTHER INFORMATION','Otros datos');rect(0,638,900,100);for(let y=663;y<738;y+=25)line(0,y,900,y);text(831,732,')≪≡',25);
  text(252,754,'SUPPLEMENTARY INFORMATION (NOT TO BE TRANSMITTED IN FPL MESSAGES)',10);
  text(225,766,'Información suplementaria (EN LOS MENSAJES FPL NO HAY QUE TRANSMITIR ESTOS DATOS)',9);
  label(30,781,'19  ENDURANCE','Autonomía');text(107,808,'HR/MIN',10);text(44,835,'E /',22,true);
  label(287,800,'PERSONS ON BOARD','Personas a bordo');text(265,835,'P /',22,true);arrow(240,834);
  label(690,788,'EMERGENCY RADIO','Equipo radio de emergencia');text(615,835,'R /',22,true);arrow(575,834);text(646,810,'UHF');text(722,810,'VHF');text(798,810,'ELT');
  text(74,852,'SURVIVAL EQUIPMENT/Equipo de supervivencia');text(121,910,'/',22);arrow(34,909);
  [['POLAR','Polar'],['DESERT','Desértico'],['MARITIME','Marítimo'],['JUNGLE','Selva']].forEach(([en,es],i)=>label(145+i*76,872,en,es));
  text(494,859,'JACKETS/Chalecos');text(548,910,'/',22);arrow(467,909);
  [['LIGHT','Luz'],['FLUORES','Fluor.'],['UHF',''],['VHF','']].forEach(([en,es],i)=>label(567+i*76,872,en,es));
  text(74,925,'DINGHIES/Botes neumáticos');label(80,947,'NUMBER','Número');label(163,947,'CAPACITY','Capacidad');label(248,947,'COVER','Cubierta');label(390,947,'COLOUR','Color');arrow(6,983);text(63,983,'/',22);arrow(126,984);arrow(272,984);end(533,984);
  label(75,998,'AIRCRAFT COLOUR AND MARKINGS','Color y marcas de la aeronave');text(40,1032,'A /',22,true);
  label(75,1049,'REMARKS','Observaciones');rect(36,1061,27,27);text(40,1083,'N',22,true);text(65,1083,'/',22);arrow(6,1083);end(833,1083);
  label(75,1098,'PILOT-IN-COMMAND','Piloto al mando');text(40,1132,'C',22,true);text(525,1132,')≪≡',25);
  text(89,1151,'FILED BY / Presentado por',10);rect(0,1159,900,75);line(273,1159,273,1234);label(280,1172,'SPACE RESERVED FOR ADDITIONAL REQUIREMENTS','Espacio reservado para requisitos adicionales');
  for(const [key,x,y,w,h,,max,kind] of icaoFields){
    if(kind!=='route'&&kind!=='area'&&kind!=='ats'&&key!=='filedBy')rect(x,y,w,h);
    const count=icaoCellCounts[key];
    if(count){
      for(let i=1;i<count;i++)line(x+i*w/count,y,x+i*w/count,y+h);
    }
  }
  // One equipment field with two editable code groups separated by a slash.
  text(777,337,'/',20);rect(72,888,27,27);text(77,910,'S',22,true);
  if(survivalUnavailable(f))cross(72,888);
  if(f.remarksNone)cross(36,1061);
  for(const [key,letter,x,y] of icaoEquipment){rect(x,y,27,27);text(x+5,y+22,letter,22,true);const state=equipmentState(f,key);if(state==='no')cross(x,y);if(showUnknown&&state==='unknown')text(x+23,y+34,'?',9);}
  const overflow:[string,string[]][]=[];
  for(const [key,x,y,w,h,,max,kind] of icaoFields){
    if(kind==='ats'&&!f.delegated||kind==='dinghy'&&f.dinghies==='no')continue;
    const value=String(f[key]??'');if(!value)continue;
    const cells=icaoCellCounts[key];
    if(cells){Array.from(value).slice(0,cells).forEach((char,i)=>out.push(`<text x="${x+(i+.5)*w/cells}" y="${y+h/2}" dominant-baseline="central" text-anchor="middle" font-family="Arial, sans-serif" font-size="16">${esc(char)}</text>`));continue;}
    let lines:string[];
    if(key==='route'){
      const words=value.split(/\s+/);lines=[];let current='';let width=72;
      for(let word of words){
        if(current&&current.length+word.length+1>width){lines.push(current);current='';width=112;}
        while(word.length>width){lines.push(word.slice(0,width));word=word.slice(width);width=112;}
        current+=(current?' ':'')+word;
      }if(current)lines.push(current);
    } else lines=wrapFormText(value,kind==='area'?112:kind==='ats'&&key==='addressees'?94:Math.max(3,Math.floor(w/7.5)));
    const count=kind==='route'?5:kind==='area'?4:key==='addressees'?3:key==='filedBy'?3:1;
    lines.slice(0,count).forEach((s,i)=>text(key==='route'&&i===0?326:x+5,y+19+i*25,s,kind==='ats'?12:14));
    if(lines.length>count)overflow.push([key==='route'?'15 RUTA':key==='other'?'18 OTROS DATOS':key==='remarks'?'19 N/ OBSERVACIONES':String(key),lines.slice(count)]);
  }
  if(footer)text(5,1255,footer,9);
  return {svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1265" role="img"><rect width="900" height="1265" fill="white"/>${out.join('')}</svg>`,overflow};
}
