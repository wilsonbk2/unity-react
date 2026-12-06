import { DATABASE_RELATIONSHIPS } from './databaseRelationships.js';
/** Spatial presentation only. Conceptual relationship facts remain unchanged. */
export const DATABASE_VIEWBOX = '0 0 1560 1160';
const node=(x,y,core=false)=>({x,y,w:136,h:136,core});
export const DATABASE_LAYOUT = {
 // Visual guides trace the existing table clusters without implying constraints.
 groupLabels:[
  {id:'core',x:95,y:60,label:'PROJECT DATA BACKBONE',outline:'M92 111H643V290H273V522H92Z'},
  {id:'workflow',x:800,y:60,label:'OPERATIONAL WORKFLOW',outline:'M804 111H1488V280H1240V952H804Z'},
  {id:'people',x:45,y:735,label:'USER & ASSIGNMENT MODEL',outline:'M460 516H643V1140H460V924H39V752H460Z'},
  {id:'communication',x:1295,y:520,label:'COMMUNICATION CONTEXT',outline:'M1294 548H1487V732H1294Z'},
 ],
 tables:{
  FEDUPCPHASE_MASTER:node(180,200,true), LINEITEMS:node(550,200,true),
  GROUPINGSUMMARY:node(180,430), MESSAGECENTER:node(1400,640),
  TASKITEMS:node(900,200), MODFORMS:node(900,420), PEDMAIN:node(900,640),
  FUNDVERMAIN:node(900,860), ACCELPE:node(1150,420), CREATEFEDID:node(1150,200),
  FEDIDPREFIX:node(1400,200), FUNDVERCOM:node(1150,860), PEDJUST:node(1150,640),
  MANAGERASSIGN:node(130,830), USERTABLE:node(350,830), USERROLE:node(550,610),
  USERASSIGN:node(550,830), MODE:node(550,1050),
 },
};
// Explicit, distributed boundary ports. Intermediate points route around modules.
// Solid lines express conceptual relationships; identifying/FK status is unverified.
export const DATABASE_ROUTES={
 1:{from:['right',0],to:['left',0],via:[],label:[365,184]},
 2:{from:['right',-44],to:['left',0],via:[[740,156],[740,200]],label:[756,184]},
 3:{from:['right',-24],to:['left',0],via:[[720,176],[720,420]],label:[744,402]},
 4:{from:['right',-4],to:['left',0],via:[[740,196],[740,640]],label:[764,622]},
 5:{from:['right',16],to:['left',0],via:[[760,216],[760,860]],label:[784,842]},
 6:{from:['right',36],to:['top',0],via:[[680,236],[680,320],[1150,320]],label:[1000,304]},
 7:{from:['top',0],to:['bottom',0],via:[[350,710],[550,710]],label:[430,694]},
 8:{from:['right',0],to:['left',0],via:[],label:[450,814]},
 9:{from:['right',0],to:['left',0],via:[],label:[240,814]},
 10:{from:['top',0],to:['bottom',0],via:[],label:[574,470]},
 11:{from:['bottom',0],to:['top',0],via:[],label:[214,330]},
 12:{from:['top',-20],to:['right',22],via:[[160,90],[1500,90],[1500,662]],label:[1260,78]},
 13:{from:['top',24],to:['right',-22],via:[[574,100],[1528,100],[1528,618]],label:[1370,88]},
 14:{from:['right',56],to:['bottom',0],via:[[652,256],[652,305],[1150,305]],label:[870,289]},
 15:{from:['right',0],to:['left',0],via:[],label:[1275,184]},
 16:{from:['right',0],to:['left',0],via:[],label:[1025,844]},
 17:{from:['right',0],to:['left',0],via:[],label:[1025,624]},
 18:{from:['bottom',0],to:['left',0],via:[[350,1050]],label:[420,1034]},
};
const outward={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1]};
export function boundaryPort(tableId,[side,offset=0]){
 const {x,y,w,h}=DATABASE_LAYOUT.tables[tableId],n=outward[side];
 return {point:[x+n[0]*w/2+(n[1]?offset:0),y+n[1]*h/2+(n[0]?offset:0)],normal:n};
}
function roundedPath(points){
 let d=`M${points[0].join(' ')}`;
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),r=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const k=Math.min(12,l/2,r/2);
  const p=[b[0]+(a[0]-b[0])*k/l,b[1]+(a[1]-b[1])*k/l];
  const q=[b[0]+(c[0]-b[0])*k/r,b[1]+(c[1]-b[1])*k/r];
  d+=` L${p.join(' ')} Q${b.join(' ')} ${q.join(' ')}`;
 }
 return d+` L${points.at(-1).join(' ')}`;
}
export function getRelationshipGeometry(relation){
 const route=DATABASE_ROUTES[relation.id],source=boundaryPort(relation.parent,route.from),target=boundaryPort(relation.child,route.to);
 const at=(port,d,s=0)=>[port.point[0]+port.normal[0]*d-port.normal[1]*s,port.point[1]+port.normal[1]*d+port.normal[0]*s];
 const start=at(source,3),end=at(target,6),points=[start,...route.via,end];
 const line=(a,b)=>`M${a.join(' ')} L${b.join(' ')}`;
 const one=port=>line(at(port,24,-5),at(port,24,5));
 const cardinality=one(source)+' '+(relation.cardinality==='1:N'
  ?[-5,0,5].map(s=>line(at(target,30),at(target,18,s))).join(' '):one(target));
 return {path:roundedPath(points),points,source,target,cardinality,
  arrow:[at(target,6),at(target,13,-3.5),at(target,13,3.5)].map(p=>p.join(',')).join(' '),label:route.label};
}
// Preserve the existing layout interface for consumers and baseline fixtures.
DATABASE_LAYOUT.edges=Object.fromEntries(DATABASE_RELATIONSHIPS.map(r=>[r.id,getRelationshipGeometry(r).path]));
