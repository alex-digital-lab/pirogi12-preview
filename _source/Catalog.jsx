import React, {useLayoutEffect, useRef, useState} from 'react';
import {Check, ChevronRight, Gift, Minus, Plus, Search} from 'lucide-react';
import {categories, image, menu, money, setsIntro, ui, weight} from './menu';
import {banner} from './Promo';

export function Photo({item, id, alt=item.title}) {
  if (id) return <img src={image(id)} alt={alt} loading="lazy"/>;
  if (item.id !== 'cranberry') return null;
  return <span className="drink-art grain">
    <img src={banner('timur')} alt="" loading="lazy"/>
    <span className="gift-badge"><Gift aria-hidden="true"/>{ui['Бейдж морса']}</span>
  </span>;
}

export function Stepper({item, count, update}) {
  return <div className="stepper">
    <button aria-label={'Уменьшить количество: '+item.title} onClick={()=>update(-1)}><Minus size={18}/></button>
    <output>{count}</output>
    <button aria-label={'Увеличить количество: '+item.title} onClick={()=>update(1)}><Plus size={18}/></button>
  </div>;
}

function Card({item, cart, change, open}) {
  const quantities = item.variants.map((_,i)=>cart[item.id+':'+i] || 0);
  const index = Math.max(0, quantities.findIndex(Boolean));
  const variant = item.variants[index];
  const count = quantities.reduce((total,n)=>total+n,0);
  const multiple = quantities.filter(Boolean).length>1;
  const card = useRef(null);
  const selected = count > 0;
  const previous = useRef(selected);
  useLayoutEffect(()=>{
    if (selected && !previous.current && matchMedia('(max-width: 768px)').matches) {
      const bottom=card.current.getBoundingClientRect().bottom;
      const limit=document.querySelector('.dock').getBoundingClientRect().top-10;
      if (bottom>limit) window.scrollBy({top:bottom-limit,behavior:'instant'});
    }
    previous.current=selected;
  },[selected]);
  return <article ref={card} className={'product '+(selected?'selected':'')}>
    <button className="product-open" aria-label={item.title}
      aria-description={item.id==='cranberry' ? ui['Бейдж морса'] : undefined} onClick={()=>open('product',item)}>
      <span className="dish"><Photo item={item} id={variant.photo} alt=""/>
        {item.badge && <span className="badge">{item.badge}</span>}
      </span>
      <span className="product-name">{item.title}</span>
    </button>
    <div className="purchase">
      <div className="cost"><span className="weight">{multiple?ui['Разные веса']:weight(variant.label)}</span><strong>{multiple?ui['Цена от']+' '+money(Math.min(...item.variants.map(v=>v.price))):money(variant.price)}</strong></div>
      {multiple ? <button className="multi-count" aria-label={'В корзине '+count+'. Выбрать вес: '+item.title} onClick={()=>open('product',item)}>
        <span>{count} {ui['В корзине']}</span><ChevronRight size={18}/>
      </button> : count ? <Stepper item={item} count={count} update={delta=>change(item,index,delta)}/> :
        <button className="plus round" aria-label={'Добавить: '+item.title} onClick={()=>change(item,0,1)}><Plus/></button>}
    </div>
  </article>;
}

const normalize = s => s.toLowerCase().replaceAll('ё','е');
export function Catalog({group, select, cart, change, open, search, setSearch}) {
  const query = normalize(search.trim());
  const found = menu.filter(item => query ? normalize([item.title,item.composition,item.filling].join(' ')).includes(query) : item.group===group);
  return <main className="catalog wrap" id="menu">
    <div className="filters">
      <label className="search"><Search size={20}/>
        <input type="search" placeholder="Найти пирог" aria-label="Найти пирог" value={search}
          onChange={e=>setSearch(e.target.value)}/>
      </label>
      <nav className="categories" aria-label="Категории">
        {categories.map(({id,label})=><button key={id} aria-pressed={!query && group===id}
          onClick={()=>select(id)}>{label}</button>)}
      </nav>
    </div>
    <h1>{query ? 'Результаты поиска' : group==='sets' ? setsIntro['Заголовок'] : categories.find(c=>c.id===group).label}</h1>
    {!query && group==='sets' && <p className="intro">{setsIntro['Подзаголовок']}</p>}
    <div className="grid">
      {found.map(item=><Card key={item.id} {...{item,cart,change,open}}/>)}
    </div>
    {!found.length && <div className="empty"><p>По этому запросу ничего не нашлось</p>
      <button className="soft" onClick={()=>setSearch('')}>Сбросить поиск</button></div>}
  </main>;
}

export function Details({item, add}) {
  const [selected,setSelected] = useState(0);
  const [photo,setPhoto] = useState(0);
  const variant = item.variants[selected];
  return <>
    <div className="detail-photo"><Photo item={item} id={item.gallery?.[photo] ?? variant.photo}/></div>
    {item.gallery && <div className="thumbs">{item.gallery.map((id,i)=>
      <button key={id} aria-label={'Фото '+(i+1)} aria-pressed={i===photo}
        onClick={()=>setPhoto(i)}><Photo item={item} id={id} alt=""/></button>)}</div>}
    <h2 id="sheet-name">{item.title}</h2>
    {item.filling && <p>Начинка: {item.filling.toLowerCase()}.</p>}
    {item.composition && <p>{item.composition}</p>}
    {item.was && <p className="saving"><del>{item.was}</del> Выгода {item.saving}</p>}
    {item.variants.length > 1 ?
      <div className="variants" role="group" aria-label="Вес">
        {item.variants.map(({label},i)=><button key={label} aria-pressed={i===selected}
          onClick={()=>setSelected(i)}>{weight(label)}{i===selected && <Check size={16}/>}</button>)}
      </div> : <p>{weight(variant.label)}</p>}
    <button className="primary add" onClick={()=>add(selected)}>В КОРЗИНУ <span aria-hidden="true">|</span> {money(variant.price)}</button>
  </>;
}
