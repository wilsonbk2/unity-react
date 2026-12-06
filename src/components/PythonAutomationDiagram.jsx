import {useSyncExternalStore} from 'react';
import './PythonAutomationDiagram.css';

const icons={
 sources:'M3 3h12v4H3z M3 11h12v4H3z M5.5 5h.2m-.2 8h.2',
 outputs:'M4 2.5h7l3 3V16H4z M7 8h4m-4 2.5h4m-4 2.5h4',
 fmis:'M4 3h10v12H4z M6.5 7h5m-5 3h5m-5 3h3',
 uei:'M3 4.5h12v9H3z M5.5 11c.5-1.5 3.5-1.5 4 0m-1-3a1 1 0 1 0-2 0 1 1 0 0 0 2 0zm3 0h1.5m-1.5 2.5h1.5',
 repeat:'M4 7a5 5 0 0 1 8.6-2.1L15 7m0-3v3h-3M14 11a5 5 0 0 1-8.6 2.1L3 11m0 3v-3h3',
};

const examples=[
 {id:'fmis',title:'FMIS Data Acquisition',description:'Prepares federal project and transaction data.'},
 {id:'uei',title:'SAM.gov / UEI Processing',description:'Looks up entities and processes UEIs.'},
 {id:'repeat',title:'Recurring Data Preparation',description:'Builds datasets and reporting spreadsheets.'},
];

function DiagramIcon({id}){
 return <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.25"
  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[id]}/></svg>;
}

function PipelineLink(){
 return <span className="eco-python-link" aria-hidden="true">
  <svg viewBox="0 0 18 10" fill="none"><path className="eco-python-track" d="M1 5h15m-4-3 4 3-4 3"/></svg>
  <i className="eco-python-pulse"/>
 </span>;
}

const subscribeVisibility=fn=>{
 document.addEventListener('visibilitychange',fn);
 return()=>document.removeEventListener('visibilitychange',fn);
};
const getHidden=()=>document.hidden;

export default function PythonAutomationDiagram({logo,active}){
 const paused=useSyncExternalStore(subscribeVisibility,getHidden,()=>true);
 return <figure className="eco-python" data-active={active?'true':undefined} data-paused={paused?'true':undefined}>
  <figcaption>Intelligent Data Automation Pipeline</figcaption>
  <ol className="eco-python-stages" aria-label="Data pipeline stages">
   <li className="eco-python-stage" tabIndex={0}>
    <div className="eco-python-stage-title"><DiagramIcon id="sources"/><strong>Data Sources</strong></div>
    <span>FMIS · SAM.gov<br/> Operational systems</span>
    <PipelineLink/>
   </li>
   <li className="eco-python-stage" tabIndex={0}>
    <div className="eco-python-stage-title"><img src={logo} width="15" height="15" alt=""/><strong>Python Automation</strong></div>
    <span>Extract · Validate<br/> Transform · Normalize<br/> Repeatable runs</span>
    <PipelineLink/>
   </li>
   <li className="eco-python-stage" tabIndex={0}>
    <div className="eco-python-stage-title"><DiagramIcon id="outputs"/><strong>Prepared Outputs</strong></div>
    <span>Datasets · Reports<br/> Spreadsheets<br/> Downstream data</span>
   </li>
  </ol>
  <ul className="eco-python-examples" aria-label="Python automation examples">
   {examples.map(({id,title,description})=><li key={id} tabIndex={0}>
    <DiagramIcon id={id}/><div><strong>{title}</strong><span> — {description}</span></div>
   </li>)}
  </ul>
  <p>Python makes collection, validation, and preparation repeatable for Unity.</p>
 </figure>;
}
