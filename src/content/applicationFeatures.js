/** Curated Unity feature library. Screenshot bytes come from the approved public-neutral collection. */
const mediaUrl = path => `${import.meta.env.BASE_URL}unity-features/${path}`;
const mediaSlots = () => [{id:'motion',label:'In motion',type:'video',src:null,poster:null}];

// [published asset path, visible caption, optional selector category]
const screenshots = {
 ped: [
  ["ped/2026-11-23-141708.png", "PED request"],
  ["ped/2026-11-23-141814.png", "District submission review"],
  ["ped/2026-11-23-141847.png", "Assignment work queue"],
  ["ped/2026-11-25-094648.png", "District submission close-up"],
 ],
 routing: [
  ["ped/2026-11-23-141847.png", "Assignment work queue"],
 ],
 mod: [
  ["mod/2026-11-23-141623.png", "MOD Form entry"],
  ["mod/2026-11-23-142000.png", "Submitted MOD Form review"],
  ["mod/2026-11-25-094548.png", "Form questions close-up"],
 ],
 accelerate: [
  ["accelpe/2026-11-23-135845.png", "Readiness and supporting systems"],
  ["accelpe/2026-11-23-140102.png", "Submitted request review"],
  ["accelpe/2026-11-23-140536.png", "Task and alert details"],
  ["accelpe/2026-11-23-140641.png", "Approval message preview"],
  ["accelpe/2026-11-25-094002.png", "Readiness checks close-up"],
 ],
 intelligence: [
  ["accelpe/2026-11-25-094002.png", "Links to other VDOT systems and readiness checks"],
 ],
 fedid: [
  ["fedidcreate/2026-11-23-142241.png", "FedID Creator agreements"],
  ["fedidcreate/2026-11-25-094320.png", "Agreement records close-up"],
 ],
 messages: [
  ["messagecentr/2026-11-23-135507.png", "Messaging in project context"],
  ["messagecentr/2026-11-25-094438.png", "Conversation close-up"],
 ],
 roles: [
  ["userroles/2026-11-23-141441.png", "Roles and district assignments"],
  ["userroles/2026-11-23-141546.png", "New user setup"],
  ["userroles/2026-11-25-094828.png", "District assignments close-up"],
 ],
 bugs: [
  ["bugreport/2026-11-23-140256.png", "Issue reporting and status"],
  ["bugreport/2026-11-25-094130.png", "Ticket entry close-up"],
  ["bugreport/2026-11-25-094150.png", "Resolved ticket list close-up"],
 ],
 history: [
  ["taskhistory/2026-11-23-141239.png", "Line-item history"],
  ["taskhistory/2026-11-23-141313.png", "Task note history"],
  ["taskhistory/2026-11-25-094739.png", "Record history close-up"],
 ],
 display: [
  ["lightdarkmode/2026-11-19-133038.png", "Light home screen", "Light & Dark Mode"],
  ["lightdarkmode/2026-09-14-125724.png", "Dark home screen", "Light & Dark Mode"],
  ["lightdarkmode/2026-11-19-133132.png", "Dark agreement view", "Light & Dark Mode"],
  ["lightdarkmode/2026-11-19-133241.png", "Dark line-item view", "Light & Dark Mode"],
  ["appthemes/4thofjuly.png", "Fourth of July", "Application Themes"],
  ["appthemes/christmas.png", "Christmas", "Application Themes"],
  ["appthemes/fall.png", "Fall", "Application Themes"],
  ["appthemes/halloween.png", "Halloween", "Application Themes"],
  ["appthemes/ogvdot.png", "Original VDOT", "Application Themes"],
  ["appthemes/spring.png", "Spring", "Application Themes"],
  ["appthemes/stpatricks.png", "St. Patrick’s Day", "Application Themes"],
  ["appthemes/summer.png", "Summer", "Application Themes"],
  ["appthemes/thanksgiving.png", "Thanksgiving", "Application Themes"],
  ["appthemes/valentines.png", "Valentine’s Day", "Application Themes"],
  ["appthemes/winter.png", "Winter", "Application Themes"],
 ],
};
const thumbnails = {
 "routing": "ped/2026-11-23-141847.png",
 "ped": "ped/2026-11-25-094648.png",
 "mod": "mod/2026-11-25-094548.png",
 "accelerate": "accelpe/2026-11-25-094002.png",
 "intelligence": "accelpe/2026-11-25-094002.png",
 "fedid": "fedidcreate/2026-11-25-094320.png",
 "messages": "messagecentr/2026-11-25-094438.png",
 "roles": "userroles/2026-11-25-094828.png",
 "bugs": "bugreport/2026-11-25-094130.png",
 "history": "taskhistory/2026-11-25-094739.png",
 "display": "appthemes/ogvdot.png"
};

function featureMedia(id) {
 return {
  thumbnail: thumbnails[id] ? mediaUrl(thumbnails[id]) : null,
  media: [
   ...(screenshots[id] || []).map(([path,label,category]) => ({
    id:path,type:'image',src:mediaUrl(path),label,category,alt:`Unity screenshot: ${label}`,
   })),
   ...mediaSlots(),
  ],
 };
}

export const APPLICATION_FEATURES=[
 {id:'ped',name:'PED Workflow',category:'PROJECT DELIVERY',visual:'workflow',summary:'Bring PED requests, review activity and related actions into one connected workflow.',description:'PED records connect project context with the people responsible for the next action. The library will present the actual screens used to submit, review and follow the work.',points:['Project-linked PED records','Review and assigned actions','Status and supporting context'],...featureMedia('ped')},
 {id:'mod',name:'MOD Forms',category:'MODIFICATION WORKFLOW',visual:'form',summary:'Follow modification requests from submission into review and assigned work.',description:'Unity connects modification form records to operational line items. Curated views will show the request, its supporting information and the review path without exposing live agency records.',points:['Modification form entry','Related line-item context','District and team review'],...featureMedia('mod')},
 {id:'accelerate',name:'Accelerate PE',category:'AUTHORIZATION & REVIEW',visual:'accelerate',summary:'Coordinate Accelerated PE submissions, supporting attachments and review decisions.',description:'Accelerate PE brings readiness checks, supporting material and assignment into a deliberate review workflow. Its screens will illustrate submission and review using approved example content.',points:['Readiness checks and attachments','Assigned review responsibilities','Approval and denial communications'],...featureMedia('accelerate')},
 {id:'fedid',name:'FedID Creator',category:'CONNECTED IDENTIFIERS',visual:'identifier',summary:'Create Federal IDs within Unity’s shared project-data context.',description:'FedID creation connects identifier preparation with the project backbone and prefix information. This feature view is reserved for the real creation interface and its supporting context.',points:['Federal-ID creation workflow','Prefix information','Shared project identifiers'],...featureMedia('fedid')},
 {id:'messages',name:'Message Center',category:'CONTEXTUAL COMMUNICATION',visual:'message',summary:'Keep communication connected to the project or operational line item it concerns.',description:'Message Center provides a place for communication in the context of the work. The gallery will show approved views of project and line-item communication, rather than live messages.',points:['Project-related communication','Line-item communication context','Shared workflow visibility'],...featureMedia('messages')},
 {id:'roles',name:'Role-Based Access',category:'PEOPLE & RESPONSIBILITY',visual:'access',summary:'Present the work and responsibilities relevant to each user’s roles and assignments.',description:'Unity’s user model supports multiple role and district assignments. A district-and-role combination is not assigned to two different users. Future screen views will explain that model without displaying personal account information.',points:['Role and district context','Multiple assignments per user','Clear responsibility boundaries'],...featureMedia('roles')},
 {id:'display',name:'Themes & Display',category:'PERSONAL PRESENTATION',visual:'display',summary:'Explore Unity light mode, dark mode and application display options.',description:'The application’s theme and display options offer different ways to view the same connected work. These views can complement the React site’s palette; this gallery does not change production app settings or synchronize the two systems.',points:['Light and dark application views','App theme and display preferences','Complementary website presentation'],...featureMedia('display')},
 {id:'bugs',name:'Bug Reporting',category:'UNITY-NATIVE IT WORKFLOW',visual:'ticket',summary:'Report an issue directly in Unity and follow its status through resolution.',description:'Users can enter an IT ticket in the system, which automatically emails Brad. The reporting user can track status as the issue moves through resolution and a production update.',points:['In-system ticket entry','Automatic email notification to Brad','Reporter status, resolution and production updates'],...featureMedia('bugs')},
 {id:'routing',name:'Workflow Routing',category:'CONNECTED HANDOFFS',visual:'routing',summary:'Move work between districts, team members and managers with the right context.',description:'Routing connects responsibilities to the next appropriate participant. Examples include district to team member, team member to district, and district to manager to team member; the route depends on the workflow.',points:['District ↔ team member','District → manager → team member','Workflow-specific assignment logic'],...featureMedia('routing')},
 {id:'history',name:'Task Notes / Record History',category:'WORKFLOW CONTEXT',visual:'history',summary:'Keep task notes connected to the record and its review context.',description:'Task notes retain supporting context alongside the work being reviewed. Approved screen views will show record-related notes without exposing live records or personal information.',points:['Record-linked task notes','Supporting review context','Sanitized record-history views reserved'],...featureMedia('history')},
 {id:'intelligence',name:'Cross-System Intelligence',category:'CONNECTED PROJECT CONTEXT',visual:'intelligence',summary:'Bring relevant project information together without repetitive searches.',description:'Unity connects project information across organizational systems, automatically locating the relevant records and presenting the context users need without repetitive searches or switching between multiple applications. This allows users to review connected information and make informed decisions directly within Unity.',points:['Context-aware project information retrieval.','Automatic matching of relevant project records across connected systems.','Reduced manual searching and system switching.','Convenient access to information from multiple organizational platforms.','Faster review and decision-making within the Unity experience.'],...featureMedia('intelligence')},
];
export const APPLICATION_FILM={title:'Unity in action',src:null,poster:null,description:'The cinematic Unity application film will be connected here. This is separate from the guided walkthrough and the feature library.'};
