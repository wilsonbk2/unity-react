import { useSyncExternalStore } from 'react';
import { getChapterPresentation,subscribeChapterPresentation } from '../presentation/chapterPresentation.js';
import { CHAPTER_INTRODUCTIONS } from '../content/chapterIntroductions.js';
import FoundationStory from './FoundationStory.jsx';
import ETLChapter from './ETLInspection.jsx';
import DatabaseChapter from './DatabaseInspection.jsx';
import EcosystemChapter from './EcosystemInterface.jsx';
import ApplicationShowcase from './ApplicationShowcase.jsx';
import ChaosJourney from './ChaosJourney.jsx';
import './ChapterEditorial.css';

import { EditorialText,EditorialCTA } from './EditorialElements.jsx';

export default function ChapterEditorial({onNavigate,shellRef}){
  const state=useSyncExternalStore(subscribeChapterPresentation,getChapterPresentation);
  if(!state.ready)return null;
  const intro=CHAPTER_INTRODUCTIONS[state.chapter];
  if(!intro)return null;
  if(state.chapter==='chaos')return <ChaosJourney key={state.visit} intro={intro} onNavigate={onNavigate} shellRef={shellRef}/>;
  if(state.chapter==='etl')return <ETLChapter key={`${state.chapter}-${state.visit}`} intro={intro}/>;
  if(state.chapter==='database')return <DatabaseChapter key={`${state.chapter}-${state.visit}`} intro={intro}/>;
  if(state.chapter==='application')return <ApplicationShowcase key={`${state.chapter}-${state.visit}`} intro={intro} onNavigate={onNavigate}/>;
  if(state.chapter==='ecosystem')return <EcosystemChapter key={`${state.chapter}-${state.visit}`} intro={intro}/>;
  if(state.chapter==='foundation')return <FoundationStory key={`${state.chapter}-${state.visit}`}/>;
  return <section key={`${state.chapter}-${state.visit}`} className={`chapter-presentation chapter-editorial editorial-${intro.placement}`}
    aria-label={`${intro.eyebrow.split('/').at(-1).trim()} introduction`} data-chapter-intro={state.chapter} data-no-particle-burst>
    <EditorialText {...intro}><EditorialCTA preview={state.chapter!=='home'} onClick={state.chapter==='home'?()=>onNavigate(1):undefined}>{intro.cta}</EditorialCTA></EditorialText>
  </section>;
}
