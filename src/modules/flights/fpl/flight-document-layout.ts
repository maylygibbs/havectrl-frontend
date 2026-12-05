import type {PlanForm} from './flight-plan';
export type DocumentField={key:keyof PlanForm|'registration',label:string,x:number,y:number,w:number,h:number,max:number,cells?:number,area?:boolean,ats?:boolean};
export const messageFields:DocumentField[]=[
 {key:'addressees',label:'Destinatarios ATS',x:100,y:113,w:969,h:28,max:200,ats:true},
 {key:'filingTime',label:'Fecha y hora de depósito UTC',x:46,y:181,w:173,h:28,max:6,ats:true},
 {key:'originator',label:'Originador ATS',x:301,y:181,w:288,h:28,max:8,ats:true},
 {key:'identification',label:'Identificación de aeronave en mensaje',x:500,y:276,w:273,h:35,max:7,cells:7},
 {key:'departure',label:'Aeródromo de salida del mensaje',x:60,y:366,w:148,h:35,max:4,cells:4},
 {key:'departureTime',label:'Hora UTC del mensaje',x:470,y:366,w:148,h:35,max:4,cells:4},
 {key:'destination',label:'Aeródromo de destino del mensaje',x:810,y:366,w:148,h:35,max:4,cells:4},
 {key:'other',label:'18 · Otros datos del mensaje',x:80,y:418,w:990,h:24,max:3000,area:true},
 {key:'changes',label:'22 · Modificaciones del mensaje',x:80,y:454,w:990,h:48,max:3000,area:true},
 {key:'filedBy',label:'Piloto o despachador solicitante',x:50,y:582,w:430,h:29,max:120},
 {key:'filedLicense',label:'Licencia del solicitante del mensaje',x:165,y:614,w:314,h:26,max:40},
 {key:'company',label:'Empresa solicitante',x:50,y:658,w:255,h:21,max:150},
];
export const messageChoices=[['DLA',150],['CNL',260],['CHG',370]] as const;
export const manifestFields:DocumentField[]=[
 {key:'departure',label:'AP salida del manifiesto',x:115,y:240,w:70,h:29,max:4},
 {key:'destination',label:'AP destino del manifiesto',x:115,y:269,w:70,h:29,max:4},
 {key:'manifestFlight',label:'Vuelo número del manifiesto',x:270,y:240,w:85,h:29,max:50},
 {key:'registration',label:'Matrícula del manifiesto',x:270,y:269,w:85,h:29,max:30},
 {key:'pic',label:'Piloto del manifiesto',x:420,y:240,w:190,h:29,max:120},
 {key:'fo',label:'Copiloto del manifiesto',x:420,y:269,w:190,h:29,max:120},
 {key:'picLicense',label:'Licencia del piloto del manifiesto',x:670,y:240,w:105,h:29,max:40},
 {key:'foLicense',label:'Licencia del copiloto del manifiesto',x:670,y:269,w:105,h:29,max:40},
 {key:'manifestRemarks',label:'Observaciones del manifiesto',x:25,y:1035,w:580,h:44,max:3000,area:true},
];
export const passengerColumns=[['name','Nombres',65,180],['surname','Apellidos',245,180],['document','Cédula o pasaporte',425,200],['nationality','Nacionalidad',625,150]] as const;
export const blankPassenger=()=>({name:'',surname:'',document:'',nationality:''});
export {populatedPassengers} from './flight-plan';
