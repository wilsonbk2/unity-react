import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import '../presentation/journeyMusic.css';

// Import URL strings only. Even small MP3s stay separate from the JS bundle.
const files = import.meta.glob('../assets/music/*.[mM][pP]3', {
  eager: true,
  import: 'default',
  query: '?url&no-inline',
});
const tracks = Object.entries(files)
  .map(([id, url]) => ({ id, url, title: id.slice(id.lastIndexOf('/') + 1, -4) }))
  .sort((a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }) ||
    a.title.localeCompare(b.title, 'en'));
const openingTrack = tracks.find(track => track.title === 'Dreamstate Logic - Etheric Echoes');
const initialTrack = openingTrack ?? tracks[0];
// The displayed library stays alphabetical. An opening-track start queues the
// rest in that order, even when the opening track sorts last.
const openingOrder = openingTrack
  ? [openingTrack, ...tracks.filter(track => track !== openingTrack)]
  : tracks;

function timestamp(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export default function JourneyMusic({ open, onToggle, onClose }) {
  const audio = useRef(null);
  const selected = useRef(null);
  const openingFirst = useRef(false);
  const attempt = useRef(0);
  const [trackId, setTrackId] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [timeline, setTimeline] = useState({ time: 0, duration: 0 });
  const [volume, setVolume] = useState(1);
  const [message, setMessage] = useState('');
  const [needsManualPlay, setNeedsManualPlay] = useState(false);
  const currentTrack = tracks.find(track => track.id === trackId);
  const position = Math.min(timeline.time, timeline.duration);

  function syncTimeline(player) {
    setTimeline({
      time: Number.isFinite(player.currentTime) ? player.currentTime : 0,
      duration: Number.isFinite(player.duration) ? player.duration : 0,
    });
  }

  function syncPlaying(event) {
    const player = event.currentTarget;
    setPlaying(!player.paused && !player.ended);
  }

  const playTrack = useCallback((track, start = true) => {
    const player = audio.current;
    const request = ++attempt.current;
    setMessage('');
    setNeedsManualPlay(false);
    if (!selected.current) openingFirst.current = track === openingTrack;
    if (selected.current !== track.id || player.getAttribute('src') !== track.url || player.error) {
      selected.current = track.id;
      setTrackId(track.id);
      setTimeline({ time: 0, duration: 0 });
      setPlaying(false);
      player.pause();
      player.src = track.url;
    }
    if (!start) return;
    if (player.ended) player.currentTime = 0;
    player.play().catch(error => {
      if (request !== attempt.current || error.name === 'AbortError') return;
      const blocked = error.name === 'NotAllowedError';
      setPlaying(false);
      setNeedsManualPlay(blocked);
      setMessage(blocked
        ? 'Playback was blocked. Select Play to try again.'
        : 'This MP3 could not be played. Try another track.');
    });
  }, []);

  useLayoutEffect(() => {
    const player = audio.current;
    const playOnEntry = () => { if (initialTrack && !selected.current) playTrack(initialTrack); };
    document.addEventListener('unity:entry-music', playOnEntry);
    return () => {
      document.removeEventListener('unity:entry-music', playOnEntry);
      attempt.current++;
      if (!player.hasAttribute('src')) return;
      player.pause();
      player.removeAttribute('src');
      player.load();
    };
  }, [playTrack]);

  function togglePlayback() {
    const player = audio.current;
    if (!player.paused && !player.ended) {
      attempt.current++;
      player.pause();
    } else {
      const track = currentTrack ?? initialTrack;
      if (track) playTrack(track);
    }
  }

  function skip(step) {
    const order = openingFirst.current ? openingOrder : tracks;
    if (!order.length) return;
    const index = order.findIndex(track => track.id === selected.current);
    const next = index < 0 ? (step > 0 ? 0 : order.length - 1)
      : (index + step + order.length) % order.length;
    playTrack(order[next], !audio.current.paused && !audio.current.ended);
  }

  function nextOnEnd() {
    const order = openingFirst.current ? openingOrder : tracks;
    const index = order.findIndex(track => track.id === selected.current);
    if (audio.current.ended && index >= 0 && index + 1 < order.length) {
      playTrack(order[index + 1]);
    }
  }

  function seek(event) {
    const player = audio.current;
    if (player.readyState === 0 || !Number.isFinite(player.duration)) return;
    player.currentTime = Math.min(Number(event.currentTarget.value), player.duration);
    syncTimeline(player);
  }

  function changeVolume(event) {
    const value = Number(event.currentTarget.value);
    audio.current.volume = value;
    setVolume(value);
  }

  return <>
    <div className="journey-audio">
      <button type="button" aria-label="Music library" aria-expanded={open} aria-controls="journey-audio-status" onClick={onToggle}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Zm13 0 4 4m0-4-4 4" /></svg>
        <span>Sound</span><small className="journey-music-status">{playing ? 'On' : needsManualPlay ? 'Play' : 'Off'}</small>
      </button>
    </div>

    <audio ref={audio} preload="none" aria-hidden="true"
      onPlay={syncPlaying} onPause={syncPlaying} onEnded={event => { syncPlaying(event); nextOnEnd(); }}
      onEmptied={event => { syncPlaying(event); syncTimeline(event.currentTarget); }}
      onLoadedMetadata={event => syncTimeline(event.currentTarget)}
      onDurationChange={event => syncTimeline(event.currentTarget)}
      onTimeUpdate={event => syncTimeline(event.currentTarget)}
      onVolumeChange={event => setVolume(event.currentTarget.volume)}
      onError={event => {
        if (!event.currentTarget.error || !selected.current) return;
        setPlaying(false);
        setMessage('This MP3 could not be played. Try another track.');
      }} />

    <section className="presentation-popup journey-music-popup" id="journey-audio-status" aria-labelledby="journey-music-heading"
      hidden={!open} onWheel={event => event.stopPropagation()}>
      <h2 id="journey-music-heading">Music library</h2>
      {!tracks.length ? <p className="presentation-note">No tracks yet. Add MP3s to <code>src/assets/music/</code>.</p> : <>
        <p className="journey-music-current" aria-live="polite">{currentTrack ? currentTrack.title : 'Choose a track'}</p>
        <div className="journey-music-controls">
          <button type="button" aria-label="Previous track" onClick={() => skip(-1)}>Previous</button>
          <button type="button" className="journey-music-play" onClick={togglePlayback}>{playing ? 'Pause' : 'Play'}</button>
          <button type="button" aria-label="Next track" onClick={() => skip(1)}>Next</button>
        </div>
        <label className="journey-music-slider">
          <span>Position</span>
          <input type="range" min="0" max={timeline.duration || 1} step="any" value={position} disabled={!timeline.duration}
            aria-valuetext={`${timestamp(position)} of ${timestamp(timeline.duration)}`} onChange={seek} />
          <span className="journey-music-time" aria-hidden="true">{timestamp(position)} / {timestamp(timeline.duration)}</span>
        </label>
        <label className="journey-music-slider">
          <span>Volume</span>
          <input type="range" min="0" max="1" step=".01" value={volume} aria-valuetext={`${Math.round(volume * 100)}%`}
            onChange={changeVolume} />
          <span className="journey-music-volume" aria-hidden="true">{Math.round(volume * 100)}%</span>
        </label>
        {message && <p className="presentation-note" role="status">{message}</p>}
        <ul className="journey-music-list" aria-label="Playlist">
          {tracks.map(track => <li key={track.id}>
            <button type="button" aria-current={track.id === currentTrack?.id ? 'true' : undefined}
              onClick={() => playTrack(track)}>{track.title}</button>
          </li>)}
        </ul>
      </>}
      <button type="button" className="presentation-close" onClick={onClose}>Close</button>
    </section>
  </>;
}
