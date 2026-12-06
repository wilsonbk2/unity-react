import './PowerAppsWorkflowDiagram.css';

const modules=[
 {id:'ped',label:'PED',icon:'M5 2.5h8l2 2V16H5z M8 7h4m-4 3h4m-4 3h3'},
 {id:'mod',label:'MOD Forms',icon:'M5 2.5h7l2 2V9M5 2.5V16h5 M7.5 6h3m-3 3h2m2 5.5 1-3 3.4-3.4 2 2-3.4 3.4z'},
 {id:'pe',label:'Accelerate PE',icon:'m10.5 2-6 8h4l-1 6 6-8h-4z'},
 {id:'fedid',label:'FedID Creator',icon:'M3 5h12v9H3z M5.5 11.5c.5-1.5 3.5-1.5 4 0m-1-3.5a1 1 0 1 0-2 0 1 1 0 0 0 2 0zm3.5 1h1m-1 2h1'},
 {id:'stip',label:'STIP Groupings',icon:'m9 2.5-6 3.3 6 3.3 6-3.3z M3 9l6 3.3L15 9 M3 12.2l6 3.3 6-3.3'},
 {id:'message',label:'Message Center',icon:'M3 4h12v8H8l-3 2.5V12H3z M6 7h6m-6 2.5h4'},
];

export default function PowerAppsWorkflowDiagram({logo,active}){
 return <figure className="eco-workflow" data-active={active?'true':undefined}>
  <figcaption>One Platform, Many Workflows</figcaption>
  <div className="eco-workflow-map">
   <div className="eco-workflow-hub">
    <img src={logo} alt="" width="21" height="21"/>
    <strong>Unity</strong><span>Power Apps</span>
   </div>
   <div className="eco-workflow-modules" role="list" aria-label="Connected operational modules">
    {modules.map(({id,label,icon},i)=>{
     const right=i>=3,row=i%3,y=15+30*row;
     const d=right?`M 183 45 C 192 45 192 ${y} 201 ${y}`:`M 117 45 C 108 45 108 ${y} 99 ${y}`;
     return <div key={id} className="eco-workflow-module" role="listitem" tabIndex={0}
      style={{'--row':row+1,'--column':right?3:1,'--delay':`${i*75}ms`}} data-side={right?'right':'left'}>
      <svg className="eco-workflow-connection" viewBox={`${right?183:99} 0 18 90`} preserveAspectRatio="none" aria-hidden="true">
       <path className="eco-workflow-link" d={d} vectorEffect="non-scaling-stroke"/>
       <path className="eco-workflow-signal" d={d} pathLength="100" vectorEffect="non-scaling-stroke"/>
      </svg>
      <svg className="eco-workflow-icon" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon}/></svg>
      <span>{label}</span>
     </div>;
    })}
   </div>
  </div>
  <p>Unity connects these modules in one app, with role-based workflows for Districts, Central Office staff, and Managers.</p>
 </figure>;
}
