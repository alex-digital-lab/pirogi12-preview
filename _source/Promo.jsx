import React, {useEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX} from 'lucide-react';
import {ui} from './menu';

export const slides = [
  [null, ui['Сторис'].split(' | ')[0], 'story'],
  ['banner_1_hot','Горячие пироги из печи. Выбрать пирог', 'savory'],
  ['banner_2_preorder','Пироги к празднику. Оформить предзаказ', 'delivery'],
  ['banner_3_zara','Зара о тесте и начинке', 'story'],
  ['banner_4_timur','Тимур о пирогах для компании', 'sets'],
  ['banner_5_hours','Режим работы и доставка', 'delivery'],
  ['banner_6_loyalty','300 баллов на первый заказ', 'points'],
  ['banner_7_review','Подарок за отзыв', 'review'],
];
export const banner = name => './media/banners/'+name+'.png';
const size = slides.length;

export default function Promo({open, blocked}) {
  const [index, setIndex] = useState(0);
  const [silent, setSilent] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [holding, setHolding] = useState(false);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, setVisible] = useState(true);
  const [hidden, setHidden] = useState(document.hidden);
  const [started, setStarted] = useState(false);
  const clip = useRef(null);
  const host = useRef(null);
  const start = useRef(null);
  const suppressClick = useRef(false);
  const stopped = paused || !visible || hidden || blocked;
  const holdSlide = stopped || holding || (index === 0 && (!silent || !playing));

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(host.current);
    const change = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', change);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', change);
    };
  }, []);
  useEffect(() => {
    const video = clip.current;
    if (stopped || index !== 0) video.pause();
    else video.play().catch(error => { if (error.name !== 'AbortError') setPaused(true); });
    if (index !== 0) video.currentTime = 0;
    if (blocked || hidden || !visible) setSilent(true);
  }, [stopped, index, blocked, hidden, visible]);

  function toggleSound() {
    const video = clip.current;
    if (video.muted) document.querySelector('.hint audio')?.pause();
    video.muted = !video.muted;
    setSilent(video.muted);
    if (video.paused) {
      setPaused(false);
      video.play().catch(error => {
        if (error.name !== 'AbortError') {
          setSilent(true);
          setPaused(true);
        }
      });
    }
  }
  function go(next) {
    if (next === index) return;
    setStarted(true);
    setIndex((next + size) % size);
    setSilent(true);
  }
  function finishDrag(e) {
    setHolding(false);
    if (!start.current) return;
    const dx = e.clientX-start.current.x;
    const dy = e.clientY-start.current.y;
    start.current = null;
    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
      suppressClick.current = true;
      go(index + (dx < 0 ? 1 : -1));
    }
  }
  return <section ref={host} className="promo" aria-label="Промо" aria-roledescription="Карусель"
    onKeyDown={e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        go(index + (e.key === 'ArrowRight' ? 1 : -1));
      }
    }}>
    {/* Isolate the burgundy ink in the supplied preorder artwork from warm food tones. */}
    <svg aria-hidden="true" width="0" height="0" style={{position:'absolute'}}>
      <filter id="preorder-ink" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -24 24 0 0" result="wine"/>
        <feFlood floodColor="#0B3B3C"/>
        <feComposite in2="wine" operator="in"/>
        <feComposite in2="SourceGraphic" operator="over"/>
      </filter>
    </svg>
    <div className="stage" onPointerDown={e => {
      setHolding(index === 0);
      suppressClick.current = false;
      start.current = {x:e.clientX, y:e.clientY};
      e.target.closest('button')?.setPointerCapture(e.pointerId);
    }} onPointerUp={finishDrag} onPointerCancel={() => { start.current=null; setHolding(false); }}
      onLostPointerCapture={()=>setHolding(false)}
      onClickCapture={e => {
        if (suppressClick.current && e.detail) { e.stopPropagation(); suppressClick.current=false; }
      }}>
      {slides.map(([name, title, action],i) => {
        const offset = (i-index+size+4)%size-4;
        const active = offset === 0;
        return <div key={i} style={{'--offset':offset}} data-slide={i}
          className={'slide '+(active?'current ':'')+(Math.abs(offset)>2?'far ':'')+([1,2,4,5].includes(i)?'grain':'')}
          inert={Math.abs(offset)>1}>
          <button type="button" className={'cover '+(name?'':'film')}
            aria-label={active ? title : 'Показать: '+title}
            onClick={() => active ? open(action) : go(i)}>
            {name ? (started || Math.abs(offset)<=1) && <img draggable="false" alt={title} src={banner(name)}/> :
              <><video ref={clip} autoPlay={!paused} muted={silent} playsInline loop
                onVolumeChange={e=>setSilent(e.currentTarget.muted)}
                onPlaying={()=>setPlaying(true)} onWaiting={()=>setPlaying(false)} onPause={()=>setPlaying(false)}
                disablePictureInPicture disableRemotePlayback poster="./media/pirogi12_loop_poster.jpg"
                src="./media/pirogi12_site_loop.mp4" aria-hidden="true"/>
              <span>{title}</span></>}
          </button>
          {i === 0 && active && <button className="sound round" aria-label={silent?'Включить звук':'Выключить звук'}
            onClick={toggleSound}>{silent ? <VolumeX/> : <Volume2/>}</button>}
        </div>;
      })}
    </div>
    <button className="prev round" aria-label="Предыдущий слайд" onClick={()=>go(index-1)}><ChevronLeft/></button>
    <button className="next round" aria-label="Следующий слайд" onClick={()=>go(index+1)}><ChevronRight/></button>
    <div className="pages">
      <div className="dots">
      {slides.map(([,title],i) => <button key={i} aria-label={`Слайд ${i+1}: ${title}`}
        aria-current={index===i} onClick={()=>go(i)}>
        <span>{index===i && <i key={String(silent)} style={{animationDuration:i===0?'10s':'7s', animationPlayState:holdSlide?'paused':'running'}}
          onAnimationEnd={()=>{ if (!holdSlide) go(index+1); }}/>}</span>
      </button>)}
      </div>
      <button className="pause" aria-label={paused?'Продолжить показ':'Пауза'} onClick={()=>setPaused(!paused)}>
        {paused?<Play size={16}/>:<Pause size={16}/>}
      </button>
    </div>
  </section>;
}
