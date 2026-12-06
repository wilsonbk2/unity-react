import apps from '../assets/ecosystem/power-apps.svg';
import dataverse from '../assets/ecosystem/dataverse.svg';
import sql from '../assets/ecosystem/brand-sql.webp';
import python from '../assets/ecosystem/python.svg';
import automate from '../assets/ecosystem/power-automate.svg';
import bi from '../assets/ecosystem/brand-bi.webp';

import sqlCardLogo from '../assets/ecosystem/sql-server-classic-mark.svg';
import biCardLogo from '../assets/ecosystem/power-bi-official.svg';
import pythonCardLogo from '../assets/ecosystem/python-official-mark.svg';

// The diagram icons retain the previously approved platform.image assets.
// Dataverse and Power Automate already use Microsoft's exact official SVGs.
const cardLogos = {sql:sqlCardLogo,bi:biCardLogo,python:pythonCardLogo};

// Portfolio descriptions, not live integrations or vendor capability claims.
const platforms = [
 {id:'apps',name:'Power Apps',role:'The application experience',image:apps,tone:'#f44dff',headline:'Where the work comes together.',description:'Unity’s front-end experience brings related tools and responsibilities into a coherent application interface.',capabilities:['Role-based forms and modules','User-facing workflow surfaces','Connected project and operational information']},
 {id:'dataverse',name:'Dataverse',role:'Structured application data',image:dataverse,tone:'#22ffc1',headline:'A shared foundation for the application.',description:'Dataverse is Unity’s modern, centralized platform for structured application data.',capabilities:['Centralized application records','Shared information across modules','A consistent data foundation for the user experience'],evolution:'Platform evolution: SharePoint Lists → Dataverse. SharePoint list storage is historical context, not the current primary application store.'},
 {id:'sql',name:'SQL Server',role:'Backend querying & evolution',image:sql,tone:'#dfe6ef',headline:'Structure behind the experience.',description:'SQL Server supports Unity’s backend querying, reporting and structured-data evolution.',capabilities:['Backend query processing','Structured reporting preparation','Database evolution and data reconciliation'],evolution:'Query evolution: Access-based querying → SQL Server. Older Access procedures describe migration context, not the leading current-state platform.'},
 {id:'python',name:'Python',role:'Automation & backend tooling',image:python,tone:'#2bdcff',headline:'Practical automation behind the scenes.',description:'Python supports the automation and backend tooling that help Unity’s information move through repeatable processes.',capabilities:['Selenium/PyAutoGUI automation and integration scripting','FMIS report processing, file conversion and generation','Workflow support tooling']},
 {id:'automate',name:'Power Automate',role:'Connected workflow',image:automate,tone:'#229eff',headline:'Keep the process moving.',description:'Power Automate supports routing, notifications and process automation around Unity’s operational workflows.',capabilities:['Workflow routing, reminders, escalations and approvals','Notifications and automated communications','Repeatable process coordination'],media:{label:'Workflow demonstration',src:null}},
 {id:'bi',name:'Power BI',role:'Visibility & reporting',image:bi,tone:'#ffc94b',headline:'A clearer view of the work.',description:'Power BI brings reporting, dashboards and analytical visibility into the connected Unity ecosystem.',capabilities:['Dashboards and reporting','Project and operational visibility','Analytics supporting informed review'],media:{label:'Reporting demonstration',src:null}},
];

export const ECOSYSTEM_PLATFORMS=["apps","dataverse","sql","automate","bi","python"].map(id=>({...platforms.find(p=>p.id===id),cardLogo:cardLogos[id],art:new URL(`../assets/ecosystem/art-${id}-hd.webp`,import.meta.url).href}));
