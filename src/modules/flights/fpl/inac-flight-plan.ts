import {emptyPlan,wrapFormText,type PlanForm} from './flight-plan';
import {icaoCellCounts,equipmentState,survivalUnavailable} from './icao-flight-plan';
import {inacFlag,inacSnaLogo} from './inac-brand';

// Geometry follows the supplied INAC letter-size form; shared by editor and print.
export const inacFields=[
 ['formNumber',850,164,192,29,'Número del formulario INAC',30],
 ['addressees',251,234,850,57,'Destinatarios ATS',200,'ats'],
 ['filingTime',80,325,170,23,'Hora de depósito UTC · DDHHMM',6,'ats'],
 ['originator',307,325,228,23,'Remitente ATS',8,'ats'],
 ['specificAddress',80,380,1023,10,'Identificación exacta de destinatarios o remitente',200,'ats'],
 ['identification',392,423,199,24,'7 · Identificación de la aeronave',7],
 ['rules',762,423,28,24,'8 · Reglas de vuelo',1],
 ['flightType',932,423,29,24,'8 · Tipo de vuelo',1],
 ['number',137,503,56,19,'9 · Número de aeronaves',2],
 ['aircraftType',279,503,113,19,'9 · Tipo de aeronave OACI',4],
 ['wake',677,503,28,19,'9 · Categoría de estela turbulenta',1],
 ['comNav',790,503,151,19,'10a · Equipo COM NAV',30],
 ['surveillance',951,503,38,19,'10b · Vigilancia',20],
 ['departure',193,566,114,23,'13 · Aeródromo de salida',4],
 ['departureTime',478,566,113,23,'13 · Hora de salida UTC',4],
 ['speed',108,629,142,23,'15 · Velocidad de crucero',5],
 ['level',279,629,142,23,'15 · Nivel de crucero',5],
 ['route',80,629,1023,93,'15 · Ruta',3000,'route'],
 ['destination',165,778,114,23,'16 · Aeródromo de destino',4],
 ['eet',421,778,113,23,'16 · Duración total prevista HHMM',4],
 ['alternate',677,778,113,23,'16 · Primer aeródromo alternativo',4],
 ['alternate2',875,778,114,23,'16 · Segundo aeródromo alternativo',4],
 ['other',80,835,1023,67,'18 · Otros datos',3000,'area'],
 ['endurance',165,984,114,23,'19 E · Autonomía HHMM',4],
 ['persons',421,984,85,23,'19 P · Personas a bordo',3],
 ['dinghyNumber',165,1146,57,23,'19 D · Número de botes',2,'dinghy'],
 ['dinghyCapacity',364,1146,85,23,'19 D · Capacidad total de botes',3,'dinghy'],
 ['dinghyColor',677,1146,170,23,'19 D · Color de botes',80,'dinghy'],
 ['aircraftColor',165,1213,938,22,'19 A · Color y marcas de la aeronave',200],
 ['remarks',165,1268,852,19,'19 N · Observaciones de supervivencia',3000],
 ['pic',137,1306,738,22,'19 C · Piloto al mando',120,'name'],
] as const;
export const inacEquipment=[
 ['radioU','U',762,984,'Radio de emergencia UHF 243 MHz'],
 ['radioV','V',875,984,'Radio de emergencia VHF 121.5 MHz'],
 ['radioE','E',989,984,'Transmisor de localización ELT'],
 ['survivalP','P',250,1062,'Polar'],['survivalD','D',335,1062,'Desierto'],
 ['survivalM','M',421,1062,'Marítimo'],['survivalJ','J',534,1062,'Selva'],
 ['jackets','J',677,1062,'Chalecos salvavidas'],['jacketL','L',762,1062,'Chalecos con luces'],
 ['jacketF','F',819,1062,'Chalecos con fluoresceína'],['jacketU','U',932,1062,'Chalecos con radio UHF'],
 ['jacketV','V',989,1062,'Chalecos con radio VHF'],['dinghies','D',108,1146,'Botes neumáticos'],
 ['dinghyCover','C',563,1146,'Botes cubiertos'],
] as const;
const esc=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function inacFlightPlan(f:PlanForm=emptyPlan(),footer='',showUnknown=true){
 const out:string[]=[];
 const line=(x:number,y:number,x2:number,y2:number)=>out.push(`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="#111" stroke-width="1.5"/>`);
 const rect=(x:number,y:number,w:number,h:number)=>out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="white" stroke="#111" stroke-width="1.5"/>`);
 const text=(x:number,y:number,t:string,size=12,bold=false)=>out.push(`<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="${size}"${bold?' font-weight="700"':''}>${esc(t)}</text>`);
 const center=(x:number,y:number,t:string,size=12,bold=false)=>out.push(`<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${size}"${bold?' font-weight="700"':''}>${esc(t)}</text>`);
 const label=(x:number,y:number,es:string,en:string)=>{text(x,y,es);text(x,y+17,en)};
 const cross=(x:number,y:number,w=28,h=23)=>{line(x+2,y+2,x+w-2,y+h-2);line(x+w-2,y+2,x+2,y+h-2)};
 out.push(`<image href="${inacFlag}" x="74" y="65" width="78" height="64"/><image href="${inacSnaLogo}" x="931" y="43" width="153" height="103"/>`);
 text(166,103,'Gobierno Bolivariano',16);text(166,124,'de Venezuela',16);
 ['MINISTERIO DEL PODER POPULAR PARA EL TRANSPORTE ACUÁTICO Y AÉREO','INSTITUTO NACIONAL DE AERONÁUTICA CIVIL','SERVICIOS A LA NAVEGACIÓN AÉREA','PLAN DE VUELO/FLIGHT PLAN'].forEach((s,i)=>center(592,85+i*22,s,i===0?15:16,true));
 rect(80,157,1023,1272);line(80,202,1103,202);line(80,233,1103,233);
 text(83,186,'NACIONAL/NATIONAL',15,true);rect(279,163,28,31);text(395,186,'INTERNACIONAL/INTERNATIONAL',15,true);rect(677,163,28,31);text(821,186,'No.',16,true);rect(847,163,199,31);
 if(f.scope==='national')cross(279,163,28,31);if(f.scope==='international')cross(677,163,28,31);
 label(81,212,'PRIORIDAD','Priority');label(252,212,'DESTINATARIO(S)','Address(es)');text(95,252,'≪≡ FF ⟶',24);rect(250,233,853,59);line(250,257,1103,257);line(250,275,1103,275);
 label(81,302,'HORA DE DEPÓSITO','Filing Time');label(309,302,'REMITENTE','Originator');text(257,341,'⟶',28);text(548,346,'≪≡',26);
 center(415,359,'IDENTIFICACIÓN EXACTA DEL (DE LOS) DESTINATARIO(S) Y/O DEL REMITENTE');center(415,375,'Specific identification of address(es) And/or Originator');line(80,381,1103,381);line(80,390,1103,390);
 label(98,402,'3 Tipo de Mensaje','message type');text(97,441,'≪≡ (FPL',22,true);label(383,402,'7 IDENTIFICACIÓN AERONAVE','Aircraft Identification');label(724,402,'8 REGLAS DE VUELO','Flight Rules');label(934,402,'TIPO DE VUELO','Type of Flight');text(1008,444,'≪≡',26);
 label(127,481,'9 NÚMERO','NUMBER');label(281,481,'TIPO DE AERONAVE','Type of Aircraft');label(622,481,'CAT. DE ESTELA TURBULENTA','Wake Turbulence Cat');label(860,481,'10 EQUIPO','Equipment');text(656,520,'/',22);
 label(177,543,'13 AERÓDROMO DE SALIDA','Departure Aerodrome');label(519,543,'HORA','Time');text(606,587,'≪≡',26);
 label(93,607,'15 VELOCIDAD CRUCERO','Cruising Speed');label(308,607,'NIVEL','Level');label(451,607,'RUTA','Route');text(429,646,'➜',20);
 rect(449,629,654,23);for(const y of [652,675,699,722])line(80,y,1103,y);text(1000,722,'≪≡',26);
 label(150,739,'16 AERÓDROMO DE DESTINO','Destination Aerodrome');label(447,739,'EET TOTAL','Total EET');text(443,772,'HR       MIN');label(679,757,'AERÓDROMO ALTN','ALTN Aerodrome');label(878,757,'2º AERÓDROMO ALTN','2ND ALTN Aerodrome');text(615,799,'⟶',28);text(817,799,'⟶',28);text(1000,802,'≪≡',26);
 label(93,817,'18 OTROS DATOS','Other Information');for(const y of [835,858,880,902])line(80,y,1103,y);text(990,899,') ≪≡',26);
 center(613,929,'Supplementary information (Not to be transmitted in FPL Messages)');label(178,946,'19 AUTONOMÍA','ENDURANCE');text(194,979,'HR       MIN.');label(422,946,'PERSONAS A BORDO','Persons on Board');label(736,946,'EQUIPO DE RADIO DE EMERGENCIA','Emergency Radio');text(112,1002,'E',20,true);text(395,1002,'P',20,true);text(677,1002,'R /',20,true);text(752,979,'UHF');text(880,979,'VHF');text(990,979,'ELT');
 text(83,1025,'EQUIPO DE SUPERVIVENCIA/Survival Equipment');[['POLAR','Polar',252],['DESÉRTICO','Desert',337],['MARÍTIMO','Maritime',423],['SELVA','Jungle',536]].forEach(([a,b,x])=>label(Number(x),1041,String(a),String(b)));text(678,1025,'CHALECOS/Jackets');label(764,1041,'LUZ','Light');label(821,1041,'FLUOR','Fluores');text(934,1057,'UHF');text(990,1057,'VHF');rect(165,1062,28,23);text(173,1081,'S',17,true);if(survivalUnavailable(f))cross(165,1062);text(230,1081,'/',22);
 text(83,1105,'BOTES NEUMÁTICOS/Dinghies');label(167,1126,'NÚMERO','Number');label(366,1126,'CAPACIDAD','Capacity');label(565,1126,'CUBIERTA','Cover');label(735,1126,'COLOR','Colour');text(144,1166,'/',22);
 label(139,1192,'COLOR Y MARCAS DE LA AERONAVE','Aircraft colour and markings');text(111,1229,'A /',20,true);label(139,1246,'OBSERVACIONES','Remarks');text(111,1285,'N /',20,true);if(f.remarksNone)cross(108,1267);label(139,1301,'PILOTO AL MANDO / Pilot in command','');text(83,1322,'C /',20,true);
 line(80,1328,1103,1328);center(655,1342,'ESPACIO RESERVADO PARA REQUISITOS ADICIONALES/Space Reserved for additional requirements',14);line(80,1347,1103,1347);line(80,1376,1103,1376);line(392,1347,392,1376);line(80,1399,1103,1399);
 ['RECIBIDO POR/Received By','INICIALES/Initials','FIRMA/Signature','SELLO/Stamp - FECHA/Date'].forEach((s,i)=>center(208+i*256,1393,s,15));for(const x of [335,591,847])line(x,1399,x,1429);
 for(const [key,x,y,w,h,,,kind] of inacFields){if(!['route','area'].includes(kind||'')&&key!=='specificAddress'&&key!=='addressees'&&key!=='formNumber')rect(x,y,w,h);const n=icaoCellCounts[key];if(n)for(let i=1;i<n;i++)line(x+i*w/n,y,x+i*w/n,y+h)}
 text(941,519,'/',16);
 for(const [key,letter,x,y] of inacEquipment){rect(x,y,28,23);center(x+14,y+18,letter,17,true);const state=equipmentState(f,key);if(state==='no')cross(x,y);if(showUnknown&&state==='unknown')text(x+25,y+32,'?',10)}
 const overflow:[string,string[]][]=[];
 for(const [key,x,y,w,h,label,,kind] of inacFields){if(kind==='ats'&&!f.delegated||kind==='dinghy'&&f.dinghies==='no')continue;const value=String(f[key]||'');if(!value)continue;const n=icaoCellCounts[key];if(n){Array.from(value).slice(0,n).forEach((c,i)=>out.push(`<text x="${x+(i+.5)*w/n}" y="${y+h/2}" text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-size="16">${esc(c)}</text>`));continue;}
  let rows:string[];if(key==='route'){const initial=wrapFormText(value,85);const first=initial[0]||'';rows=[first,...wrapFormText(initial.slice(1).join(' '),135)];}else rows=wrapFormText(value,Math.max(5,Math.floor(w/7.5)));
  const count=key==='route'?4:key==='other'?3:key==='addressees'?3:1;
  rows.slice(0,count).forEach((row,i)=>text(key==='route'&&i===0?454:x+4,y+16+i*23,row,14));if(rows.length>count)overflow.push([label,rows.slice(count)]);
 }
 if(footer)text(80,1460,footer,10);
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1160 1500" role="img"><rect width="1160" height="1500" fill="white"/>${out.join('')}</svg>`,overflow};
}
