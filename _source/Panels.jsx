import React, {useEffect, useRef, useState} from 'react';
import {Clock3, MapPin, Phone, Square, Volume2, X} from 'lucide-react';
import {club, giftThreshold, money, ui, weight} from './menu';
import {Photo, Stepper} from './Catalog';
import {banner} from './Promo';

export function Hint({hint, close, expire}) {
  const [talking,setTalking] = useState(false);
  const [unavailable,setUnavailable] = useState(false);
  const [duration,setDuration] = useState(0);
  const voice = useRef(null);
  const recorded = __VOICE_FILES__.includes(hint.file);
  useEffect(()=> {
    if (talking) return;
    const timeout = setTimeout(expire, Math.max(8500,Math.ceil(duration*1000)+1000));
    return () => clearTimeout(timeout);
  }, [talking,unavailable,duration]);
  useEffect(()=>{
    const audio = voice.current;
    return () => {
      if (audio) {
        audio.pause();
        audio.currentTime=0;
      }
    };
  }, []);
  function noVoice() {
    setTalking(false);
    setUnavailable(true);
  }
  function speak() {
    const audio = voice.current;
    if (!audio) return noVoice();
    if (talking) {
      audio.pause();
      audio.currentTime=0;
      setTalking(false);
      return;
    }
    const video=document.querySelector('.film video');
    if (video) video.muted=true;
    setTalking(true);
    audio.play().catch(error=>{ if (error.name!=='AbortError') noVoice(); });
  }
  return <aside className="hint">
    <div className={'portrait '+hint.who}><img src={banner(hint.who)} alt={hint.who==='zara'?'Зара':'Тимур'}/></div>
    <div><p role="status">{hint.text}</p>
      {recorded && <audio ref={voice} preload="metadata" src={'./media/audio/'+hint.file}
        onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)}
        onPause={()=>setTalking(false)} onEnded={()=>setTalking(false)} onError={noVoice}/>}
      {unavailable ? <span className="voice-note" role="status">
        {club[hint.who==='zara'?'Голос Зары':'Голос Тимура']}
      </span> : <button className="listen" onClick={speak} aria-pressed={talking}>
        {talking ? <Square size={15}/> : <Volume2 size={17}/>}
        {talking?'Остановить':'Послушать'}
      </button>}
    </div>
    <button className="dismiss round" onClick={close} aria-label="Закрыть подсказку"><X size={18}/></button>
  </aside>;
}

export function Sheet({children, close, type}) {
  const ref = useRef(null);
  useEffect(()=>{
    const dialog = ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} aria-labelledby="sheet-name" className={'sheet panel-'+type}
    onCancel={e=>{ e.preventDefault(); close(); }}
    onClick={e=>{ if(e.target===ref.current) close(); }}>
    <div className="sheet-body">
      <button className="round close" aria-label="Закрыть" onClick={close}><X size={22}/></button>
      {children}
    </div>
  </dialog>;
}

export function CallLink({compact=false,dock=false}) {
  const phone=ui['Телефон'];
  return <a className={'call-link'+(dock?' dock-call':'')} href={'tel:'+phone.replace(/[^+0-9]/g,'')} aria-label={'Позвонить '+phone}>
    <span className="call-icon"><Phone size={20} aria-hidden="true"/></span>
    {dock ? <span>Звонок</span> : !compact && <span>Позвонить <span className="phone-number">{phone}</span></span>}
  </a>;
}

function localTime() {
  const parts = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'});
  return parts.format(new Date()).replace(' ','T');
}
export function Delivery({delivery, save}) {
  const [timed,setTimed] = useState(!!delivery.time);
  return <form onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const time=data.get('time')||'';
    const input=e.currentTarget.elements.time;
    if(time && (time<localTime() || time.slice(-5)<'10:00' || time.slice(-5)>'22:00')){
      input.setCustomValidity('Выберите будущее время с 10:00 до 22:00 по Москве');
      input.reportValidity();
      return;
    }
    save({address:data.get('address').trim(),time});
  }}>
    <h2 id="sheet-name">Доставка</h2>
    <p>{club['Часы']}</p>
    <label><MapPin size={18}/> Адрес доставки
      <input name="address" required pattern=".*\S.*" autoComplete="street-address"
        placeholder="Улица, дом, квартира" defaultValue={delivery.address}/></label>
    <div className="variants">
      <button type="button" aria-pressed={!timed} onClick={()=>setTimed(false)}>Ближайшее время</button>
      <button type="button" aria-pressed={timed} onClick={()=>setTimed(true)}>Ко времени</button>
    </div>
    {timed && <label><Clock3 size={18}/> Дата и время по Москве
      <input type="datetime-local" name="time" required min={localTime()} defaultValue={delivery.time}
        onChange={e=>e.target.setCustomValidity('')}/></label>}
    <button type="submit" className="primary">Сохранить</button>
    <CallLink/>
  </form>;
}

export function Basket({lines, total, change, back, delivery, edit, checkout, children}) {
  return <>
    <div className="cart-content">
    <h2 id="sheet-name">{lines.length ? 'Корзина' : 'Корзина пока пуста'}</h2>
    {children}
    {lines.map(({item,index,variant,count})=>
      <article className="line" key={item.id+':'+index}>
        <Photo item={item} id={variant.photo}/>
        <div><h3>{item.title}</h3><span>{weight(variant.label)}</span>
          <div className="line-actions">
            <Stepper item={item} count={count} update={delta=>change(item,index,delta)}/>
            <strong>{money(count*variant.price)}</strong>
          </div>
        </div>
      </article>)}
    {lines.length>0 && <>
      <div className="reward">{total>=giftThreshold ? ui['Подарок'] : ui['Осталось']+' '+money(giftThreshold-total)}
        <div><span style={{width:Math.min(100,total/giftThreshold*100)+'%'}}/></div>
      </div>
    </>}
    {!lines.length && <button className="soft return-menu" onClick={back}>Вернуться в меню</button>}
    </div>
    {lines.length>0 && <div className="cart-summary">
      <button className="edit" onClick={edit}><MapPin size={20}/>{delivery.address || 'Выбрать адрес и время'}</button>
      <div className="sum"><strong>Итого</strong><strong>{money(total)}</strong></div>
      <button className="primary cart-checkout" onClick={checkout}>{ui['Оформить заказ']}</button>
      <button className="return-menu" onClick={back}>Вернуться в меню</button>
    </div>}
  </>;
}

export function Checkout({delivery,total,back,submit}) {
  const [timed,setTimed]=useState(!!delivery.time);
  const [consent,setConsent]=useState(false);
  return <form className="checkout" autoComplete="off" onSubmit={e=>{
    e.preventDefault();
    if(!consent) return;
    const form=e.currentTarget;
    const phone=form.elements.phone;
    const digits=phone.value.replace(/\D/g,'');
    if(digits.length<10 || digits.length>15 || !/^\+?[\d\s()-]+$/.test(phone.value.trim())){
      phone.setCustomValidity('Введите номер телефона от 10 до 15 цифр');
      phone.reportValidity();
      return;
    }
    const time=form.elements.time;
    if(timed && (time.value<localTime() || time.value.slice(-5)<'10:00' || time.value.slice(-5)>'22:00')){
      time.setCustomValidity('Выберите будущее время с 10:00 до 22:00 по Москве');
      time.reportValidity();
      return;
    }
    submit({
      name:form.elements.name.value.trim(),phone:phone.value.trim(),
      address:form.elements.address.value.trim(),time:timed?time.value:'',
      comment:form.elements.comment.value.trim()
    });
    form.reset();
  }}>
    <div className="checkout-content">
      <button type="button" className="back-link" onClick={back}>{ui['Назад в корзину']}</button>
      <h2 id="sheet-name">{ui['Оформить заказ']}</h2>
      <p className="required-note">{ui['Обязательные поля']}</p>
      <label>{ui['Имя']}<input name="name" required pattern=".*\S.*" autoComplete="off"/></label>
      <label>{ui['Телефон гостя']}<input name="phone" type="tel" inputMode="tel" required autoComplete="off"
        onChange={e=>e.target.setCustomValidity('')}/></label>
      <label>{ui['Адрес']}<input name="address" required pattern=".*\S.*" defaultValue={delivery.address} autoComplete="off"/></label>
      <fieldset className="checkout-time"><legend>{ui['Время']}</legend>
        <div className="variants">
          <button type="button" aria-pressed={!timed} onClick={()=>setTimed(false)}>Ближайшее время</button>
          <button type="button" aria-pressed={timed} onClick={()=>setTimed(true)}>Ко времени</button>
        </div>
        {timed && <input aria-label="Дата и время по Москве" type="datetime-local" name="time" required min={localTime()}
          defaultValue={delivery.time} onChange={e=>e.target.setCustomValidity('')}/>}
      </fieldset>
      <label>{ui['Комментарий']}<textarea name="comment" rows="3" autoComplete="off"/></label>
    </div>
    <div className="checkout-summary">
      <div className="sum"><strong>Итого</strong><strong>{money(total)}</strong></div>
      <label className="consent"><input type="checkbox" name="consent" checked={consent}
        onChange={e=>setConsent(e.target.checked)}/><span>{ui['Согласие']}</span></label>
      <button className="primary pay" type="submit" disabled={!consent}>{ui['Оплатить']}</button>
      <p>{ui['Пробная оплата']}</p>
    </div>
  </form>;
}

export function OrderComplete({receipt,back}) {
  return <>
    <h2 id="sheet-name">{ui['Пробный заказ']}</h2>
    <ul className="receipt">
      {receipt.lines.map((line,i)=><li key={i}>
        <span><strong>{line.title}</strong><small>{weight(line.weight)} · {line.count} шт.</small></span>
        <strong>{money(line.amount)}</strong>
      </li>)}
    </ul>
    {receipt.total>=giftThreshold && <p className="receipt-gift">{ui['Подарок']}</p>}
    <div className="sum"><strong>Итого</strong><strong>{money(receipt.total)}</strong></div>
    <p>{ui['Пробная оплата']}</p>
    <button className="primary" onClick={back}>Вернуться в меню</button>
  </>;
}
