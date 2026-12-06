import { flushSync } from 'react-dom';
import { beginChapterPresentation, getChapterPresentation, beforeChapterReveal } from '../presentation/chapterPresentation.js';
import { getBootPhase, subscribeBoot, getBootChapter } from '../boot/experienceBoot.js';
import {
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  useMotionValue,
} from "motion/react";

import StoryNavigation from "./StoryNavigation";
import JourneyControls from "./JourneyControls";
import StoryProgress from "./StoryProgress";
import StoryScene from "./StoryScene";
import ChapterEditorial from "./ChapterEditorial.jsx";
import { STORY_ANCHORS, SCENE_REGISTRY, getSceneFromHash } from "../scenes/sceneRegistry";

import "../styles/story.css";

/*
 * ------------------------------------------------------------
 * STORY ANCHORS
 * ------------------------------------------------------------
 *
 * These are the ONLY presentation states that exist.
 *
 * There are intentionally no intermediate visual states.
 *
 * The particle system will eventually receive these exact
 * semantic states rather than trying to interpret arbitrary
 * scroll percentages.
 */






// Presentation anchors come from the canonical scene registry.
// The existing physical chapter anchors remain; Foundation no longer adds a reading span.

/*
 * ------------------------------------------------------------
 * STORY HEIGHT
 * ------------------------------------------------------------
 *
 * The story remains physically long so each presentation
 * state has meaningful space between it.
 */
const STORY_SCROLL_HEIGHT = "2000vh";

/*
 * ------------------------------------------------------------
 * PHYSICAL SCROLL WEIGHTS
 * ------------------------------------------------------------
 *
 * These determine how much actual page space is allocated
 * between presentation anchors.
 *
 * They do NOT create intermediate visual states.
 */
const ANCHOR_SCROLL_WEIGHTS = SCENE_REGISTRY.slice(1).map(scene => scene.scrollWeight);

const WHEEL_COOLDOWN = 650;
const SCROLL_SETTLE_EPSILON = 2;
const SCROLL_SETTLE_TIMEOUT = 1400;

function createAnchorScrollPositions(weights) {
  const safeWeights = weights.map((weight) =>
    Math.max(0.1, Number(weight) || 0.1),
  );

  const total = safeWeights.reduce(
    (sum, weight) => sum + weight,
    0,
  );

  const positions = [0];

  let accumulated = 0;

  for (const weight of safeWeights) {
    accumulated += weight;

    positions.push(
      accumulated / total,
    );
  }

  return positions;
}

function getAnchorIndexFromHash(hash) {
  return STORY_ANCHORS.findIndex(anchor => anchor.id === getSceneFromHash(hash).id);
}

function waitForScrollToSettle(
  targetY,
  onComplete,
) {
  const startTime =
    performance.now();

  let frameId = null;

  const check = () => {
    const currentY =
      window.scrollY;

    const distance = Math.abs(
      currentY - targetY,
    );

    const elapsed =
      performance.now() -
      startTime;

    if (
      distance <=
        SCROLL_SETTLE_EPSILON ||
      elapsed >=
        SCROLL_SETTLE_TIMEOUT
    ) {
      if (frameId !== null) {
        cancelAnimationFrame(
          frameId,
        );
      }

      onComplete();
      return;
    }

    frameId =
      requestAnimationFrame(
        check,
      );
  };

  frameId =
    requestAnimationFrame(
      check,
    );

  return () => {
    if (frameId !== null) {
      cancelAnimationFrame(
        frameId,
      );
    }
  };
}

function StoryShell() {
  const storyRef =
    useRef(null);


  const activeAnchorIndex =
    useRef(STORY_ANCHORS.findIndex(a=>a.id===getBootChapter().id));

  const snapping =
    useRef(false);

  const lastNavigationTime =
    useRef(0);

  const pendingPhysicalAnchor=useRef(null);

  const cancelScrollWait =
    useRef(null);

  /*
   * One MotionValue is retained so StoryScene,
   * StoryNavigation, and StoryProgress do not need
   * to change yet.
   *
   * IMPORTANT:
   *
   * It is only updated at anchor arrival.
   *
   * Therefore it never contains arbitrary
   * intermediate story states.
   */
  const storyProgress = useMotionValue(
    getBootChapter().progress,
  );

  const physicalAnchorPositions =
    useMemo(
      () =>
        createAnchorScrollPositions(
          ANCHOR_SCROLL_WEIGHTS,
        ),
      [],
    );

  const updateUrlForAnchor = (
    anchor,
  ) => {
    const url =
      new URL(
        window.location.href,
      );

    url.hash =
      anchor.hash
        ? anchor.hash.replace(
            /^#/,
            "",
          )
        : "";

    const nextUrl =
      `${url.pathname}${url.search}${url.hash}`;

    window.history.replaceState(
      null,
      "",
      nextUrl,
    );
  };

  const getStoryScrollMetrics =
    () => {
      const story =
        storyRef.current;

      if (!story) {
        return null;
      }

      const storyTop =
        story.getBoundingClientRect()
          .top +
        window.scrollY;

      const maxStoryScroll =
        Math.max(
          storyTop,
          storyTop +
            story.offsetHeight -
            window.innerHeight,
        );

      return {
        storyTop,
        maxStoryScroll,
        availableScroll:
          Math.max(
            0,
            maxStoryScroll -
              storyTop,
          ),
      };
    };

  const getAnchorY = (
    anchorIndex,
  ) => {
    const metrics =
      getStoryScrollMetrics();

    if (!metrics) {
      return null;
    }

    const normalizedPosition =
      physicalAnchorPositions[
        anchorIndex
      ];

    return (
      metrics.storyTop +
      metrics.availableScroll * normalizedPosition
    );
  };

  const commitAnchor = (
    anchorIndex,
  ) => {
    const safeIndex = Math.max(
      0,
      Math.min(
        STORY_ANCHORS.length - 1,
        anchorIndex,
      ),
    );

    activeAnchorIndex.current =
      safeIndex;

    const anchor =
      STORY_ANCHORS[
        safeIndex
      ];

    /*
     * This is the critical line:
     *
     * The visual system receives ONLY the exact
     * predefined anchor value.
     */
    storyProgress.set(
      anchor.progress,
    );

    if (storyRef.current) storyRef.current.dataset.storyAnchor = anchor.id;
    updateUrlForAnchor(anchor);
  };

  const goToAnchor = (
    requestedIndex,
    {
      behavior = "smooth",
      interrupt = false,
    } = {},
  ) => {
    const now =
      performance.now();

    if (
      !interrupt && now -
        lastNavigationTime.current <
      WHEEL_COOLDOWN
    ) {
      return;
    }

    const anchorIndex =
      Math.max(
        0,
        Math.min(
          STORY_ANCHORS.length - 1,
          requestedIndex,
        ),
      );

    // A settled current-chapter click has no renderer handoff to wait for.
    if(anchorIndex===activeAnchorIndex.current&&getChapterPresentation().ready){
      updateUrlForAnchor(STORY_ANCHORS[anchorIndex]);
      return;
    }

    const targetY = getAnchorY(anchorIndex);
    // Foundation journeys show only the native morph. Synchronize their
    // physical anchor after renderer settlement, never by scrolling the
    // document while an old interface layer may still be composited.
    const foundationRoute=anchorIndex===2||activeAnchorIndex.current===2||pendingPhysicalAnchor.current!==null;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'instant';

    if (
      targetY === null
    ) {
      return;
    }

    pendingPhysicalAnchor.current=null;
    lastNavigationTime.current =
      now;

    // Dispose the old UI (including any focused/scrolling disclosure) before
    // moving the physical document anchor or notifying either renderer.
    flushSync(()=>beginChapterPresentation(STORY_ANCHORS[anchorIndex].id));
    snapping.current = true;

    if (
      cancelScrollWait.current
    ) {
      cancelScrollWait.current();
      cancelScrollWait.current =
        null;
    }

    const isWrap =
      (
        activeAnchorIndex.current ===
          STORY_ANCHORS.length - 1 &&
        anchorIndex === 0
      ) ||
      (
        activeAnchorIndex.current ===
          0 &&
        anchorIndex ===
          STORY_ANCHORS.length - 1
      );

    if(foundationRoute){
      // Keep the document still during the native morph. In particular, do not
      // scroll a compositor-cached Foundation layer while it is being removed.
      pendingPhysicalAnchor.current=anchorIndex;
      commitAnchor(anchorIndex);
      return;
    }
    if (
      isWrap
    ) {
      /*
       * Infinite presentation wrap:
       *
       * ECOSYSTEM -> OPENING
       * OPENING -> ECOSYSTEM
       *
       * The physical scroll jump is intentionally
       * immediate so the user never sees an invalid
       * in-between document position.
       */
      window.scrollTo({
        top: targetY,
        behavior: "instant",
      });

      commitAnchor(anchorIndex);

      snapping.current = false;

      return;
    }

    window.scrollTo({
      top: targetY,
      behavior,
    });

    cancelScrollWait.current =
      waitForScrollToSettle(
        targetY,
        () => {
          cancelScrollWait.current =
            null;

          commitAnchor(
            anchorIndex,
          );

          snapping.current = false;
        },
      );
  };


  // The editorial Opening CTA and Constellation links share one route.
  const navigateToChapter=index=>{
    if(snapping.current&&getChapterPresentation().chapter===STORY_ANCHORS[index]?.id)return;
    const hash=STORY_ANCHORS[index].hash;
    if(window.location.hash!==hash){
      const url=new URL(window.location.href);url.hash=hash;
      window.history.pushState(null,'',url);
    }
    goToAnchor(index,{interrupt:true});
  };

  useEffect(() => {
    const story =
      storyRef.current;

    if (!story) {
      return undefined;
    }

    const positionInitialChapter=()=>{
      const index=getBootPhase()==='entered'?getAnchorIndexFromHash(window.location.hash):STORY_ANCHORS.findIndex(a=>a.id===getBootChapter().id);
      const targetY=index===2?0:getAnchorY(index);
      if(targetY!==null)window.scrollTo({top:targetY,behavior:'instant'});
      commitAnchor(index);snapping.current=false;
    };
    positionInitialChapter();
    const releaseAnchor=beforeChapterReveal(chapter=>{
      const index=pendingPhysicalAnchor.current;
      if(index===null||STORY_ANCHORS[index].id!==chapter)return;
      const top=chapter==='foundation'?0:getAnchorY(index);
      if(top!==null)window.scrollTo({top,behavior:'instant'});
      pendingPhysicalAnchor.current=null;snapping.current=false;
    });
    let entered=getBootPhase()==='entered';
    const unboot=subscribeBoot(()=>{if(!entered&&getBootPhase()==='entered'){entered=true;positionInitialChapter();}});

    const isFoundationReading = () => {
      const view = getChapterPresentation();
      return view.ready && view.chapter === 'foundation';
    };
    const hasReadingOverflow = () => {
      const doc = document.scrollingElement;
      return doc && doc.scrollHeight > doc.clientHeight + 1;
    };

    const handleWheel = (
      event,
    ) => {
      if(getBootPhase()!=="entered")return;
      if (event.target.closest?.('.circuit-popup, .presentation-popup')) return;
      if (event.target.closest?.('.constellation-navigation, .journey-utilities')) { event.preventDefault(); return; }
      // Ignore scrolling inside the Background Editor.
        if (
          event.target instanceof Element &&
          event.target.closest(
            '[data-background-editor-scroll="true"]'
          )
        ) {
          return;
        }
      /*
       * A wheel gesture represents exactly
       * ONE anchor transition.
       */
      if (
        event.deltaY === 0
      ) {
        return;
      }

      if (event.ctrlKey) return;
      // The document, not a nested panel, scrolls during a Foundation read.
      // Keep a wheel burst from advancing a chapter at the end of that read.
      if(isFoundationReading()){
        if(hasReadingOverflow() || story.querySelector('.foundation-pillar.is-open'))return;
        if(event.target.closest?.('.foundation-experience')){event.preventDefault();return;}
      }
      if(event.target.closest?.('[data-chaos-card]')){
        const copy=event.target.closest('[data-chaos-scroll]');
        if(!copy || copy.scrollHeight<=copy.clientHeight)event.preventDefault();
        return;
      }
      event.preventDefault();

      if (
        snapping.current
      ) {
        return;
      }

      const direction =
        event.deltaY > 0
          ? 1
          : -1;

      const current =
        activeAnchorIndex.current;

      let next =
        current +
        direction;

      /*
       * Infinite navigation.
       */
      if (
        next >=
        STORY_ANCHORS.length
      ) {
        next = 0;
      }

      if (
        next < 0
      ) {
        next =
          STORY_ANCHORS.length -
          1;
      }

      goToAnchor(next);
    };

    const handleKeyDown = (
      event,
    ) => {
      if(getBootPhase()!=="entered")return;
      if (event.target.closest?.(".constellation-navigation, .journey-utilities")) return;
      if(event.target.closest?.('[data-chaos-card]')){
        const copy=event.target.closest('[data-chaos-scroll]');
        const activatesButton=event.key===' ' && event.target.closest('button');
        if(!activatesButton && [' ','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key)
          && (!copy || copy.scrollHeight<=copy.clientHeight))event.preventDefault();
        return;
      }
      if(isFoundationReading() && hasReadingOverflow()
        && !event.target.closest?.('.foundation-author-tools'))return;
      if(event.target.closest?.('.chapter-presentation,.foundation-author-tools')){
        if(!event.target.closest?.('button,input,select,textarea')&&[' ','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key))event.preventDefault();
        return;
      }
      const activeElement =
        document.activeElement;

      const isEditable =
        activeElement &&
        (
          activeElement.tagName ===
            "INPUT" ||
          activeElement.tagName ===
            "TEXTAREA" ||
          activeElement.tagName ===
            "SELECT" ||
          activeElement.isContentEditable
        );

      if (
        isEditable
      ) {
        return;
      }

      let direction = 0;

      if (
        event.key ===
        "ArrowDown"
      ) {
        direction = 1;
      }

      if (
        event.key ===
        "ArrowUp"
      ) {
        direction = -1;
      }

      if (
        event.key ===
          "PageDown" ||
        event.key ===
          " "
      ) {
        direction = 1;
      }

      if (
        event.key ===
        "PageUp"
      ) {
        direction = -1;
      }

      if (
        event.key ===
        "Home"
      ) {
        event.preventDefault();

        if (
          snapping.current
        ) {
          return;
        }

        goToAnchor(0);
        return;
      }

      if (
        event.key ===
        "End"
      ) {
        event.preventDefault();

        if (
          snapping.current
        ) {
          return;
        }

        goToAnchor(
          STORY_ANCHORS.length -
            1,
        );
        return;
      }

      if (
        direction === 0
      ) {
        return;
      }

      event.preventDefault();

      if (
        snapping.current
      ) {
        return;
      }

      const current =
        activeAnchorIndex.current;

      let next =
        current +
        direction;

      if (
        next >=
        STORY_ANCHORS.length
      ) {
        next = 0;
      }

      if (
        next < 0
      ) {
        next =
          STORY_ANCHORS.length -
          1;
      }

      goToAnchor(next);
    };

    const handleHashChange =
      () => {
        if(getBootPhase()!=="entered")return;

        const requestedIndex =
          getAnchorIndexFromHash(
            window.location.hash,
          );

        if (
          !snapping.current && requestedIndex ===
          activeAnchorIndex.current
        ) {
          // Canonicalize legacy bookmarks even at the current destination.
          updateUrlForAnchor(STORY_ANCHORS[requestedIndex]);
          return;
        }

        goToAnchor(
          requestedIndex,
          {
            behavior: "smooth",
            interrupt: true,
          },
        );
      };

    window.addEventListener(
      "wheel",
      handleWheel,
      {
        passive: false,
      },
    );

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    window.addEventListener(
      "hashchange",
      handleHashChange,
    );

    return () => {
      unboot();
      releaseAnchor();
      pendingPhysicalAnchor.current=null;

      window.removeEventListener(
        "wheel",
        handleWheel,
      );

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );

      window.removeEventListener(
        "hashchange",
        handleHashChange,
      );

      if (
        cancelScrollWait.current
      ) {
        cancelScrollWait.current();
        cancelScrollWait.current =
          null;
      }
    };
  }, [
    physicalAnchorPositions,
  ]);

  return (
    <main
      ref={storyRef}
      className="story-shell"
      style={{
        minHeight:
          STORY_SCROLL_HEIGHT,
      }}
      data-story-anchor={getBootChapter().id}
    >
      <StoryNavigation
        progress={storyProgress}
        onNavigate={navigateToChapter}
      />
      <JourneyControls progress={storyProgress} />

      <StoryProgress
        progress={storyProgress}
      />

      <section
        className="story-viewport"
        style={{
          position: "sticky",
          top: 0,
          height: "100vh",
        }}
      >
        <StoryScene
          progress={storyProgress}
        />
      </section>
      <ChapterEditorial onNavigate={navigateToChapter} shellRef={storyRef} />
    </main>
  );
}

export default StoryShell;