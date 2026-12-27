import raw from './COPY.md?raw';
import photos from './photos.json';

const copy = raw.replaceAll('\r','');
const block = title => copy.split('## ' + title + '\n')[1].split('\n## ')[0];
function fields(text) {
  return Object.fromEntries(text.trim().split('\n').filter(Boolean).map(line => {
    const i = line.indexOf(':');
    return [line.slice(0, i), line.slice(i+1).trim()];
  }));
}
function entries(block) {
  return block.split('### ').slice(1).map(text => {
    const [title, ...rest] = text.trim().split('\n');
    return {title, ...fields(rest.join('\n'))};
  });
}
export const ui = fields(block('Витрина'));
export const club = fields(block('Клуб'));
export const replies = {};
for (const [file,text] of Object.entries(fields(block('Реплики')))) {
  const [,who,scenario] = file.match(/^(zara|timur)_([a-z_]+)_\d+\.mp3$/);
  (replies[scenario] ??= []).push({who,file,text});
}
export const setsIntro = fields(block('Наборы').split('### ')[0]);
export const categories = ['sets','savory','sweet','drinks'].map((id,i) =>
  ({id, label:ui['Категории'].split(' | ')[i]}));
const fillings = {
  meat:'Мясо', cheese:'Сыр', spinach:'Шпинат и сыр', 'potato-cheese':'Картофель и сыр',
  potato:'Картофель', cabbage:'Капуста и сыр', pumpkin:'Тыква и сыр', cherry:'Вишня',
};
const products = entries(block('Товары')).map(row => ({
  id:row.ID, title:row.title, group:row['Категория'], filling:fillings[row.ID],
  variants:row['Варианты'].split('; ').map(v => {
    const [label, price, photo] = v.split('|');
    return {label, price:Number(price), photo};
  }),
}));
const sets = entries(block('Наборы')).map((row, i) => {
  const gallery = row['Фото'].split(' | ');
  return {
    id:'set'+i, title:row.title, group:'sets', composition:row['Состав'], gallery,
    badge:row['Бейдж'], was:row['Старая цена'], saving:row['Выгода'],
    variants:[{label:row['Вес'], price:Number(row['Цена'].replace(/\D/g,'')), photo:gallery[0]}],
  };
});
export const menu = [...products,...sets];
export const image = photo => './media/photos/'+photos[photo];
export const money = n => n.toLocaleString('ru-RU')+'\u00a0₽';
export const weight = label => label.replace(/^(1,5|1) кг(?= |$)/, (_,kg) =>
  (kg === '1,5' ? '1500' : '1000') + '\u00a0г').replace(/ (г|мл|кг|л)(?= |$)/g,'\u00a0$1');
export const giftThreshold = 3000;
