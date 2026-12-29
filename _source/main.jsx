import React, {useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ChevronDown, Gift, MapPin, ShoppingBag, Star, Utensils} from 'lucide-react';
import {menu, money, club, ui, giftThreshold, replies} from './menu';
import Promo, {banner} from './Promo';
import {Catalog, Details} from './Catalog';
import {Basket, CallLink, Checkout, Delivery, Hint, OrderComplete, Sheet} from './Panels';
import {submitTrialOrder} from './order-service';
import './style.css';

const session = 'pirogi12-preview';
function Gate() {
  const [unlocked, unlock] = useState(sessionStorage.getItem(session)==='yes');
  const [error,setError] = useState(false);
  async function check(e) {
    e.preventDefault();
    const bytes = new TextEncoder().encode(e.currentTarget.elements.password.value);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const key = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
    if(key!=='e877af7c2042b7103cd3b103722151e04cfa7c8f05dc735238cae2aeed58f60c') return setError(true);
    sessionStorage.setItem(session,'yes');
    unlock(true);
  }
  return unlocked ? <Shop/> : <main className="gate">
    <form onSubmit={check}>
      <h1 className="brand">ПИРОГИ <b>12</b></h1>
      <label>Пароль для просмотра
        <input type="password" name="password" required autoComplete="current-password" onChange={()=>setError(false)}/>
      </label>
      {error && <p role="alert">Неверный пароль</p>}
      <button className="primary">Открыть</button>
    </form>
  </main>;
}

function Shop() {
  const [group,setGroup]=useState('savory');
  const [search,setSearch]=useState('');
  const [panel,setPanel]=useState(null);
  const [delivery,setDelivery]=useState(()=>{
    let previous={address:'',time:''};
    try { previous=JSON.parse(sessionStorage.getItem('delivery')) || previous; } catch {}
    sessionStorage.removeItem('delivery');
    return previous;
  });
  const [cart,setCart]=useState({});
  const [receipt,setReceipt]=useState(null);
  const [hint,setHint]=useState(null);
  const rotation=useRef({});
  const lines=menu.flatMap(item=>item.variants.map((variant,index)=>({
    item, variant, index, count:cart[item.id+':'+index] || 0
  }))).filter(row=>row.count);
  const total=lines.reduce((sum,row)=>sum+row.count*row.variant.price,0);
  const count=lines.reduce((sum,row)=>sum+row.count,0);
  const type=panel?.type;
  function showHint(scenario,followUp) {
    if (!scenario) return setHint(null);
    const options=replies[scenario];
    const index=rotation.current[scenario] ?? 0;
    rotation.current[scenario]=(index+1)%options.length;
    setHint({...options[index],followUp});
  }
  function change(item,index,delta) {
    const key=item.id+':'+index;
    setCart(current=>({...current,[key]:Math.max(0,(current[key]||0)+delta)}));
    const next=total+delta*item.variants[index].price;
    let reward;
    if (total<giftThreshold && next>=giftThreshold) reward='gift_unlocked';
    else if (next>=2000 && next<giftThreshold && (total<2000 || total>=giftThreshold)) reward='near_gift';
    if (delta<0) return showHint(reward);

    const hasSavory=lines.some(row=>row.item.group==='savory');
    const scenario={sets:'combo',sweet:'sweet',drinks:'drink',savory:hasSavory?'two_savory':'first_pie'}[item.group];
    showHint(scenario,reward);
  }
  function select(id) {
    setHint(null);
    setPanel(null);
    setGroup(id);
    setSearch('');
    requestAnimationFrame(()=>document.getElementById('menu')?.scrollIntoView({block:'start'}));
  }
  function open(type, item) {
    setHint(null);
    if(type==='sets' || type==='savory') return select(type);
    if(type==='points' || (type==='cart' && count>0)) showHint(type);
    if(type==='offers') showHint('promo');
    setPanel({type,item});
  }
  function close() {
    setHint(null);
    if (type==='complete') {
      setReceipt(null);
      setCart({});
      setDelivery({address:'',time:''});
    }
    setPanel(panel?.item==='from-cart' || type==='checkout' ? {type:'cart'} : null);
  }
  const time=delivery.time ? new Date(delivery.time).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : 'Ближайшее время';
  const toast=hint && <Hint key={hint.file} hint={hint} close={()=>setHint(null)}
    expire={()=>showHint(hint.followUp)}/>;
  const points=<button className="points" onClick={()=>open('points')} aria-label="Баллы, 300 Б"><Star size={18}/>{club['Баллы']} Б</button>;
  const promos=<button className="offers" onClick={()=>open('offers')}><Gift/>Акции</button>;
  const bag=<button className="bag grain" onClick={()=>open('cart')} aria-label={`Корзина, товаров: ${count}, ${money(total)}`}>
    <ShoppingBag/><span>Корзина</span><strong key={total}>{money(total)}</strong>
  </button>;

  return <>
    <header className="wrap">
      <a className="brand" href="./" onClick={e=>{ e.preventDefault(); window.scrollTo({top:0}); }}>ПИРОГИ <b>12</b></a>
      <button className="address" onClick={()=>open('delivery')}>
        <MapPin size={22}/><span><span>{delivery.address || 'Выбрать адрес'}</span><small>{time}</small></span><ChevronDown size={16}/>
      </button>
      <div className="header-actions">
        <CallLink compact/>
        {promos}
      </div>
      {points}{bag}
    </header>
    <Promo open={open} blocked={!!panel}/>
    <Catalog {...{group,select,cart,change,open,search,setSearch}}/>
    <footer className="wrap"><CallLink/></footer>
    <nav className="dock" aria-label="Основное меню">
      <button className="menu-link" onClick={()=>select(group)}><Utensils/>Меню</button>
      <button onClick={()=>open('points')}><Star/>Баллы</button>
      {promos}<CallLink dock/>{bag}
    </nav>
    {!panel && toast}
    {panel && <Sheet type={type} key={type} close={close}>
      {type==='product' && <Details item={panel.item} add={index=>{
        change(panel.item,index,1);
        setPanel(null);
      }}/>}
      {type==='delivery' && <Delivery delivery={delivery} save={value=>{
        setDelivery(value);
        close();
      }}/>}
      {type==='cart' && <Basket {...{lines,total,change,delivery}} edit={()=>open('delivery','from-cart')} back={close}
        checkout={()=>open('checkout')}>{toast}</Basket>}
      {type==='checkout' && <Checkout {...{delivery,total}} back={()=>setPanel({type:'cart'})} submit={guest=>{
        setReceipt(submitTrialOrder({lines,total,guest}));
        setDelivery({address:'',time:''});
        setPanel({type:'complete'});
      }}/>}
      {type==='complete' && <OrderComplete receipt={receipt} back={close}/>}
      {type==='points' && <>
        <h2 id="sheet-name">Баллы</h2>
        <div className="balance grain"><Star/>{club['Баллы']} Б</div>
        <p>{club['Условия']}</p>
        {toast}
        <button className="primary" onClick={()=>select('savory')}>Выбрать пирог</button>
      </>}
      {type==='offers' && <>
        <h2 id="sheet-name">Акции</h2>
        <button className="offer" onClick={()=>open('points')}><Star/>300 баллов на первый заказ</button>
        <button className="offer" onClick={()=>select('sets')}><Gift/>{ui['История морса']}</button>
        <button className="offer" onClick={()=>open('review')}><Gift/>Подарок за отзыв</button>
        {toast}
      </>}
      {type==='review' && <>
        <h2 id="sheet-name">Подарок за отзыв</h2>
        <p>{club['Отзыв']}</p>
      </>}
      {type==='story' && <>
        <h2 id="sheet-name">{ui['Сторис'].split(' | ')[0]}</h2>
        <div className="duo"><img src={banner('timur')} alt="Тимур"/><img src={banner('zara')} alt="Зара"/></div>
        <p>{ui['История пары']}</p><p>{ui['История печи']}</p>
      </>}
    </Sheet>}
  </>;
}

createRoot(document.getElementById('root')).render(<Gate/>);
