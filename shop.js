/* ======================= Pawly shops =======================
 * Everything for pets from many sellers: catalog, cart, orders (pay the courier),
 * shop ratings & reviews, and a seller dashboard.
 * Extends LocalAPI / SupaAPI from market.js; loaded after it and before app.js. */
const SHOP_CATS = {food:'foodbag', treats:'bone', toys:'ball', clothes:'shirt', beds:'bed', ammo:'collar', bowls:'bowl', care:'bottle', health:'pill', litter:'litter', aqua:'fish', carriers:'carrier'};   // icon names (ICONS in app.js)
const COMPANY_KINDS = {shop:'bag', vet:'stetho', grooming:'scissors', hotel:'bed', training:'cap', other:'paw'};
const SHOP_PETS = ['all', 'dog', 'cat', 'bird', 'rodent', 'fish', 'reptile'];
const shopPetIcon = k => k === 'all' ? ic('paw') : speciesIcon(k);
const ORDER_FLOW = ['new','confirmed','delivering','delivered'];
const ORDER_PILL = {new:'warn', confirmed:'ok', delivering:'ok', delivered:'ok', cancelled:''};
const CAT_TONE = {food:'cream', treats:'mustard', toys:'red', clothes:'lav', beds:'green', ammo:'olive', bowls:'cream', care:'lav', health:'red', litter:'olive', aqua:'lav', carriers:'green'};
function orderTransition(o, to, me, sellerId){
  const seller = sellerId === me, from = o.status;
  return (seller && from === 'new' && (to === 'confirmed' || to === 'cancelled'))
      || (seller && from === 'confirmed' && (to === 'delivering' || to === 'cancelled'))
      || (seller && from === 'delivering' && to === 'delivered')
      || (o.client_id === me && from === 'new' && to === 'cancelled');
}
const avgRating = rs => ({rating: rs.length ? rs.reduce((a,r) => a + r.rating, 0) / rs.length : 0, review_count: rs.length});

/* ---------------- demo backend ---------------- */
Object.assign(LocalAPI, {
  sdb(){ const d = this.db(); if(!d.shops){ Object.assign(d, demoShops(d)); this.save(); } if(d.accountsV !== 2){ upgradeAccounts(d); this.save(); } return d; },
  // a company's reviews = reviews for its orders + reviews for its bookings
  companyReviews(s){ const d = this.sdb();
    return [...d.shop_reviews.filter(r => r.shop_id === s.id).map(r => ({...r, src:'order'})), ...d.reviews.filter(r => r.specialist_id === s.owner_id).map(r => ({...r, src:'booking'}))]; },
  shopCard(s){ return {...s, ...avgRating(this.companyReviews(s))}; },
  shopReviews(id){ const d = this.sdb(), s = d.shops.find(x => x.id === id); if(!s) return [];
    return this.companyReviews(s).sort((a,b) => b.created_at.localeCompare(a.created_at)).map(r => ({...r, client_name: shortName(d.users.find(u => u.id === r.client_id)?.name)})); },
  companyServices(s){ return this.sdb().services.filter(x => x.specialist_id === s.owner_id); },
  async listShops(){ return this.sdb().shops.filter(s => s.is_listed).map(s => this.shopCard(s)); },
  async listProducts(){ const d = this.sdb(), ok = new Set(d.shops.filter(s => s.is_listed).map(s => s.id)); return d.products.filter(p => p.is_active && ok.has(p.shop_id)); },
  async getShop(id){
    const d = this.sdb(), s = d.shops.find(x => x.id === id), me = this.me();
    if(!s || (!s.is_listed && s.owner_id !== me?.id)) return null;
    return {...this.shopCard(s), services: this.companyServices(s), reviews: this.shopReviews(id)};
  },
  async myShop(){
    const d = this.sdb(), me = this.me(); if(!me) return null;
    const s = d.shops.find(x => x.owner_id === me.id); if(!s) return {none:true};
    return {...this.shopCard(s), products: d.products.filter(p => p.shop_id === s.id), services: this.companyServices(s), reviews: this.shopReviews(s.id)};
  },
  async saveShop(f){
    const d = this.sdb(), me = this.me(); if(me?.role !== 'company') throw new Error('auth');
    let s = d.shops.find(x => x.owner_id === me.id);
    if(!s){ s = {id:newId(), owner_id:me.id, name:me.name, about:'', logo:'', phone:'', districts:[], kinds:['shop'], address:'', hours:'', delivery_fee:0, free_from:null, min_order:0, verified:false, is_listed:false, created_at:nowISO()}; d.shops.push(s); }
    ['name','about','logo','phone','districts','kinds','address','hours','delivery_fee','free_from','min_order','is_listed'].forEach(k => { if(k in f) s[k] = f[k]; });
    this.save();
  },
  async saveProduct(p){
    const d = this.sdb(), me = this.me(), s = d.shops.find(x => x.owner_id === me?.id); if(!s || me.role !== 'company') throw new Error('auth');
    if(p.id){ const x = d.products.find(y => y.id === p.id && y.shop_id === s.id); if(!x) throw new Error('auth'); Object.assign(x, p); }
    else d.products.push({...p, id:newId(), shop_id:s.id, created_at:nowISO()});
    this.save();
  },
  async deleteProduct(id){ const d = this.sdb(), s = d.shops.find(x => x.owner_id === this.me()?.id); d.products = d.products.filter(p => !(p.id === id && p.shop_id === s?.id)); this.save(); },
  async placeOrder(shopId, items, info){
    const d = this.sdb(), me = this.me(); if(!me) throw new Error('auth');
    if(me.role !== 'owner') throw new Error('clientsOnly');
    const s = d.shops.find(x => x.id === shopId && x.is_listed); if(!s) throw new Error('state');
    if(s.owner_id === me.id) throw new Error('own');
    const lines = [];
    for(const it of items){
      const p = d.products.find(x => x.id === it.id && x.shop_id === shopId && x.is_active);
      if(!p) throw new Error('gone');
      if(p.stock != null && p.stock < it.qty) throw new Error('stock');
      lines.push({product_id:p.id, name:p.name, price:p.price, qty:it.qty, size:it.size || '', emoji:p.emoji, unit:p.unit});
    }
    const sub = lines.reduce((a,l) => a + l.price * l.qty, 0);
    if(sub < (s.min_order || 0)) throw new Error('minOrder');
    lines.forEach(l => { const p = d.products.find(x => x.id === l.product_id); if(p.stock != null) p.stock -= l.qty; });
    const fee = s.free_from != null && sub >= s.free_from ? 0 : (s.delivery_fee || 0);
    d.orders.push({id:newId(), client_id:me.id, shop_id:shopId, items:lines, subtotal:sub, delivery_fee:fee, total:sub + fee,
      address:info.address, phone:info.phone, comment:info.comment || '', payment:info.payment, status:'new', created_at:nowISO(), updated_at:nowISO()});
    this.save();
  },
  // sample shops move orders along by themselves so the whole path can be tried on one device
  shopTick(){
    const d = this.sdb(), now = Date.now(); let ch = false;
    d.orders.forEach(o => { const s = d.shops.find(x => x.id === o.shop_id); if(!s?.demo || o.status === 'cancelled' || o.status === 'delivered') return;
      const age = (now - Date.parse(o.created_at)) / 1000, want = age > 14 ? 'delivered' : age > 8 ? 'delivering' : age > 4 ? 'confirmed' : 'new';
      if(ORDER_FLOW.indexOf(want) > ORDER_FLOW.indexOf(o.status)){ o.status = want; o.updated_at = nowISO(); ch = true; } });
    if(ch) this.save();
  },
  orderView(o){
    const d = this.sdb(), s = d.shops.find(x => x.id === o.shop_id), c = d.users.find(u => u.id === o.client_id);
    return {...o, shop_name:s?.name || '—', shop_logo:s?.logo || '', shop_phone:s?.phone || '', client_name:shortName(c?.name), review:d.shop_reviews.find(r => r.order_id === o.id) || null};
  },
  async myOrders(){ this.shopTick(); const me = this.me(); if(!me) return []; return this.sdb().orders.filter(o => o.client_id === me.id).map(o => this.orderView(o)).sort((a,b) => b.created_at.localeCompare(a.created_at)); },
  async shopOrders(){ const d = this.sdb(), s = d.shops.find(x => x.owner_id === this.me()?.id); if(!s) return []; return d.orders.filter(o => o.shop_id === s.id).map(o => this.orderView(o)).sort((a,b) => b.created_at.localeCompare(a.created_at)); },
  async setOrderStatus(id, status){
    const d = this.sdb(), me = this.me(), o = d.orders.find(x => x.id === id); if(!o || !me) throw new Error('auth');
    const s = d.shops.find(x => x.id === o.shop_id);
    if(!orderTransition(o, status, me.id, s?.owner_id)) throw new Error('state');
    if(status === 'cancelled') o.items.forEach(l => { const p = d.products.find(x => x.id === l.product_id); if(p && p.stock != null) p.stock += l.qty; });
    o.status = status; o.updated_at = nowISO(); this.save();
  },
  async addShopReview({order_id, rating, text}){
    const d = this.sdb(), me = this.me(), o = d.orders.find(x => x.id === order_id);
    if(!o || o.client_id !== me?.id || o.status !== 'delivered') throw new Error('state');
    if(d.shop_reviews.some(r => r.order_id === order_id)) throw new Error('dup');
    d.shop_reviews.push({id:newId(), order_id, shop_id:o.shop_id, client_id:me.id, rating, text:text || '', reply:'', created_at:nowISO()}); this.save();
  },
  async replyShopReview(id, text){
    const d = this.sdb(), r = d.shop_reviews.find(x => x.id === id), s = d.shops.find(x => x.id === r?.shop_id);
    if(!r || s?.owner_id !== this.me()?.id) throw new Error('auth');
    r.reply = text; r.replied_at = nowISO(); this.save();
  }
});

// Older local data → three account types: sample sellers become companies, every company card gets kinds/address/hours,
// a shop opened earlier from a client or master account is hidden (it now needs a company account), sample clinic & salon are added.
function upgradeAccounts(d){
  d.shops.forEach(s => { s.kinds ||= ['shop']; s.address ??= ''; s.hours ??= '';
    const o = d.users.find(u => u.id === s.owner_id);
    if(o?.demo){ o.role = 'company'; o.name = s.name; } else if(o && o.role !== 'company') s.is_listed = false; });
  if(!d.shops.some(s => s.id === 'demo-shop4')) addDemoCompanies(d);
  d.accountsV = 2;
}
function addDemoCompanies(d){
  const ago = n => new Date(Date.now() - n*864e5).toISOString(), clients = d.users.filter(u => u.id.startsWith('demo-c'));
  const list = [
    ['demo-shop4','Ветцентр «Добрый доктор»',['vet','shop'],'Ветеринарная клиника: приём, вакцинация, анализы, УЗИ. При клинике — аптека и лечебные корма.','ул. Примерная, 12','Ежедневно 9:00–21:00',['Арабкир','Кентрон'],true,
      [['vet','Приём ветеринара',6000,30],['vet','Вакцинация (с вакциной)',9000,30],['vet','Чипирование',7000,15],['vet','УЗИ брюшной полости',12000,30]],
      [['Лечебный корм для чувствительного пищеварения','food','dog',8900,null,'2 кг','🍖'],['Витамины для кошек','health','cat',3800,4500,'60 таблеток','💊'],['Пелёнки впитывающие','care','all',2600,null,'30 шт.','🧻']],
      [[5,'Врачи внимательные, всё объяснили. Привились без стресса.'],[5,'Сделали УЗИ в тот же день, очень благодарны.'],[4,'Хорошая клиника, но пришлось подождать 20 минут.']]],
    ['demo-shop5','Груминг-салон «Пушистик»',['grooming'],'Стрижки собак и кошек, SPA, экспресс-линька. Работаем без седации, с любовью к каждому хвосту.','пр. Демо, 5','Вт–Вс 10:00–19:00',['Давташен','Аджапняк'],false,
      [['grooming','Комплексный груминг (малые породы)',12000,120],['grooming','Экспресс-линька',9000,90],['grooming','Стрижка когтей',2000,15],['grooming','Груминг кошки',10000,90]],
      [],
      [[5,'Шпиц после груминга — как игрушка! Мастера очень бережные.'],[5,'Кот спокойно перенёс стрижку, спасибо!']]]
  ];
  list.forEach(([id, name, kinds, about, address, hours, districts, verified, svcs, prods, revs], i) => {
    const owner = id + '-owner';
    d.users.push({id:owner, demo:true, role:'company', name, avatar:'', about:'', districts:[], verified:false, is_listed:false, phone:`+374 00 000 2${10+i}`, created_at:ago(450)});
    d.shops.push({id, demo:true, owner_id:owner, name, about, logo:'', phone:`+374 00 000 2${10+i}`, districts, kinds, address, hours, delivery_fee:700, free_from:15000, min_order:2000, verified, is_listed:true, created_at:ago(450)});
    svcs.forEach(([category, sname, price, duration], j) => d.services.push({id:`${id}-s${j}`, specialist_id:owner, category, name:sname, price, duration, created_at:ago(300)}));
    prods.forEach(([pname, category, pet, price, old_price, unit, emoji], j) => d.products.push({id:`${id}-p${j}`, shop_id:id, name:pname, category, pet, price, old_price, unit, emoji, stock:null, sizes:[], image:'', description:'', is_active:true, created_at:ago(100)}));
    revs.forEach(([rating, text], j) => { const c = clients[(i*3 + j) % Math.max(1, clients.length)], bid = `${id}-b${j}`, when = ago(6 + j*11), sv = d.services.find(x => x.specialist_id === owner);
      if(!c) return;
      d.bookings.push({id:bid, client_id:c.id, specialist_id:owner, service_id:sv.id, service_name:sv.name, price:sv.price, pet_name:'', pet_species:'', date:when.slice(0,10), time:'11:00', comment:'', status:'completed', created_at:when, updated_at:when});
      d.reviews.push({id:`${id}-r${j}`, booking_id:bid, specialist_id:owner, client_id:c.id, rating, text, reply:'', created_at:when}); });
  });
}

// Sample shops and products for demo mode only (marked "Демо-режим" in the UI). No real brands.
function demoShops(d){
  const ago = n => new Date(Date.now() - n*864e5).toISOString();
  const shops = [
    ['Лапки и Хвостики', 'Всё для собак: корм, лакомства, игрушки, уход. Доставка в день заказа до 21:00.', ['Арабкир','Кентрон','Давташен'], 700, 15000, 2000, true],
    ['КотоМаркет', 'Магазин для кошек и их людей: корм, наполнители, когтеточки, домики.', ['Кентрон','Аджапняк','Малатия-Себастия'], 600, 12000, 2000, true],
    ['Pet Style', 'Одежда и аксессуары для собак и кошек: комбинезоны, свитера, шлейки, лежанки.', ['Кентрон','Арабкир','Нор-Норк'], 1000, 20000, 3000, false],
    ['Аква и Птицы', 'Аквариумы, корм и оборудование для рыб, всё для птиц, грызунов и рептилий.', ['Шенгавит','Эребуни','Кентрон'], 800, 18000, 1500, false]
  ].map(([name, about, districts, delivery_fee, free_from, min_order, verified], i) => ({id:'demo-shop'+i, demo:true, owner_id:'demo-shop-owner'+i, name, about, logo:'', phone:`+374 00 000 1${10+i}`,
      districts, delivery_fee, free_from, min_order, verified, is_listed:true, created_at:ago(500 - i*60)}));
  // [shop, name, category, pet, price, oldPrice, unit, emoji, stock, sizes, description]
  const P = [
    [0,'Сухой корм для взрослых собак, курица с рисом','food','dog',9800,11500,'3 кг','🍖',null,'','Полнорационный корм для собак средних пород от 1 года. Курица — первый ингредиент, без искусственных красителей.'],
    [0,'Сухой корм для щенков, ягнёнок','food','dog',7400,null,'2 кг','🍖',null,'','Для щенков до 12 месяцев: мелкая гранула, кальций и DHA для роста.'],
    [0,'Влажный корм для собак, говядина','food','dog',5400,null,'12 × 85 г','🥫',null,'','Кусочки в соусе. Подходит как самостоятельное питание или дополнение к сухому корму.'],
    [0,'Жевательные палочки из говядины','treats','dog',1900,null,'200 г','🦴',null,'','Натуральные сушёные палочки, помогают чистить зубы.'],
    [0,'Лакомство для дрессировки, курица','treats','dog',1200,1500,'100 г','🍗',null,'','Маленькие мягкие кусочки — удобно носить на прогулке.'],
    [0,'Теннисные мячи для собак','toys','dog',1500,null,'3 шт.','🎾',null,'','Прочные мячи без токсичных красителей.'],
    [0,'Канат для перетягивания','toys','dog',1800,null,'40 см','🪢',12,'','Хлопковый канат с узлами, для игр и чистки зубов.'],
    [0,'Миска керамическая','bowls','all',2900,null,'0,8 л','🥣',null,'','Тяжёлая, не скользит, можно мыть в посудомоечной машине.'],
    [0,'Шампунь для собак с алоэ','care','dog',3200,null,'250 мл','🧴',null,'','Мягкий шампунь для чувствительной кожи.'],
    [0,'Капли от блох и клещей, 10–20 кг','health','dog',4500,null,'3 пипетки','💊',8,'','Защита до 4 недель. Перед применением посоветуйтесь с ветеринаром.'],
    [0,'Витамины для суставов','health','dog',6200,null,'60 таблеток','💊',null,'','Глюкозамин и хондроитин для активных и пожилых собак.'],
    [1,'Сухой корм для стерилизованных кошек, лосось','food','cat',8600,9900,'2 кг','🐟',null,'','Контроль веса и здоровье мочевыводящих путей.'],
    [1,'Влажный корм для кошек, тунец','food','cat',9600,null,'24 × 85 г','🥫',null,'','Нежные кусочки в желе.'],
    [1,'Лакомство-пюре для кошек, курица','treats','cat',1600,null,'4 × 15 г','🍗',null,'','Кремовое лакомство — можно давать с руки.'],
    [1,'Комкующийся наполнитель','litter','cat',3900,null,'10 л','🪣',null,'','Бентонит, хорошо держит запах, плотные комки.'],
    [1,'Древесный наполнитель','litter','cat',2400,null,'5 кг','🌲',null,'','Натуральные гранулы, можно смывать в унитаз небольшими порциями.'],
    [1,'Удочка-дразнилка с перьями','toys','cat',1300,null,'','🪶',null,'','Любимая игрушка для активной игры с кошкой.'],
    [1,'Когтеточка-столбик','toys','cat',6900,null,'60 см','🪵',5,'','Сизаль, устойчивое основание, игрушка на пружинке.'],
    [1,'Домик-лежанка для кошек','beds','cat',12900,14900,'40 × 40 см','🏠',3,'','Мягкий домик со съёмной подушкой.'],
    [1,'Переноска пластиковая','carriers','cat',11500,null,'48 × 32 × 30 см','🧳',null,'','Для кошек и маленьких собак до 8 кг, металлическая дверца.'],
    [1,'Лоток с высоким бортиком','care','cat',3500,null,'','🧺',null,'','Не даёт рассыпать наполнитель.'],
    [2,'Комбинезон-дождевик','clothes','dog',8900,null,'','🧥',null,'XS,S,M,L,XL','Не промокает, светоотражающие полосы, капюшон.'],
    [2,'Свитер вязаный','clothes','dog',6500,7900,'','🧶',null,'XS,S,M,L','Тёплый свитер из мягкой акриловой пряжи.'],
    [2,'Пуховик для собак','clothes','dog',14900,null,'','🧥',3,'S,M,L,XL','Для холодной зимы: утеплитель и водоотталкивающая ткань.'],
    [2,'Свитшот для кошек','clothes','cat',5200,null,'','👕',null,'XS,S,M','Мягкий трикотаж — для лысых и мёрзнущих кошек.'],
    [2,'Ботинки для собак','clothes','dog',7800,null,'4 шт.','👢',null,'1,2,3,4,5','Защищают лапы от реагентов и горячего асфальта.'],
    [2,'Шлейка светоотражающая','ammo','dog',5900,null,'','🦺',null,'S,M,L','Не давит на шею, видно в темноте.'],
    [2,'Поводок-рулетка','ammo','dog',6800,null,'5 м','🦮',null,'','Для собак до 25 кг, кнопка блокировки.'],
    [2,'Ошейник кожаный с адресником','ammo','dog',4200,null,'','🏷️',null,'S,M,L','Гравировка имени и телефона бесплатно — напишите в комментарии к заказу.'],
    [2,'Лежанка-пончик','beds','all',11900,null,'','🛏️',null,'S,M,L','Мягкие бортики, съёмный чехол.'],
    [2,'Бандана хлопковая','clothes','all',1900,null,'','🎀',null,'','Яркая бандана для фото и прогулок.'],
    [3,'Аквариум 60 л с крышкой и светом','aqua','fish',32000,36000,'60 л','🐠',2,'','Комплект: крышка, LED-свет, фильтр.'],
    [3,'Корм для рыб, хлопья','food','fish',1400,null,'100 мл','🐟',null,'','Для всех тропических рыб.'],
    [3,'Фильтр внутренний','aqua','fish',6500,null,'300 л/ч','⚙️',null,'','Для аквариумов до 100 л.'],
    [3,'Корм для волнистых попугаев','food','bird',2200,null,'1 кг','🌾',null,'','Зерновая смесь с витаминами.'],
    [3,'Клетка для птиц','carriers','bird',18500,null,'50 × 30 × 60 см','🦜',null,'','Кормушки, жёрдочки и выдвижной поддон в комплекте.'],
    [3,'Минеральный камень для птиц','health','bird',600,null,'','🪨',null,'','Кальций и минералы, стачивает клюв.'],
    [3,'Корм для хомяков и мышей','food','rodent',1800,null,'800 г','🌻',null,'','Зерна, семена и сушёные овощи.'],
    [3,'Беговое колесо','toys','rodent',3200,null,'20 см','🎡',null,'','Бесшумное колесо для хомяков и мышей.'],
    [3,'Сено луговое','food','rodent',1500,null,'1 кг','🌿',null,'','Для кроликов, морских свинок и шиншилл.'],
    [3,'Террариумная лампа','aqua','reptile',7900,null,'UVB','💡',null,'','Ультрафиолет для черепах и ящериц.']
  ];
  const products = P.map(([si, name, category, pet, price, old_price, unit, emoji, stock, sizes, description], i) =>
    ({id:'demo-p'+i, shop_id:'demo-shop'+si, name, category, pet, price, old_price, unit, emoji, stock, sizes: sizes ? sizes.split(',') : [], image:'', description, is_active:true, created_at:ago(200 - i)}));
  const owners = shops.map((s,i) => ({id:'demo-shop-owner'+i, demo:true, role:'owner', name:'Продавец '+(i+1), avatar:'', about:'', districts:[], verified:false, is_listed:false, created_at:ago(500)}));
  d.users.push(...owners);
  const clients = d.users.filter(u => u.id.startsWith('demo-c')), orders = [], shop_reviews = [];
  const revs = [[0,5,'Привезли через 2 часа, всё свежее. Курьер вежливый.'],[0,5,'Хорошие цены и бесплатная доставка от 15 000.'],[0,4,'Всё отлично, только палочки закончились — предложили замену.'],
    [1,5,'Наполнитель — лучший, что пробовали. Доставили быстро.'],[1,5,'Кошка в восторге от домика!'],[1,4,'Хороший выбор кормов.'],[2,5,'Комбинезон село идеально, помогли с размером по телефону.'],[2,4,'Красивые вещи, доставка чуть дороже.'],[3,5,'Помогли собрать аквариум, всё работает.']];
  revs.forEach(([si, rating, text], j) => { const c = clients[j % clients.length] || owners[0], oid = 'demo-o'+j, when = ago(10 + j*9), p = products.find(x => x.shop_id === 'demo-shop'+si);
    orders.push({id:oid, client_id:c.id, shop_id:'demo-shop'+si, items:[{product_id:p.id, name:p.name, price:p.price, qty:1, size:'', emoji:p.emoji, unit:p.unit}], subtotal:p.price, delivery_fee:0, total:p.price,
      address:'—', phone:'—', comment:'', payment:'cash', status:'delivered', created_at:when, updated_at:when});
    shop_reviews.push({id:'demo-sr'+j, order_id:oid, shop_id:'demo-shop'+si, client_id:c.id, rating, text, reply: j === 0 ? 'Спасибо! Ждём вас снова 🐾' : '', created_at:when}); });
  return {shops, products, orders, shop_reviews};
}

/* ---------------- Supabase backend ---------------- */
const SHOP_LIST_COLS = 'id,owner_id,name,about,logo,phone,districts,delivery_fee,free_from,min_order,verified,is_listed,created_at,kinds,address,hours,rating,review_count';
const shopErr = e => { const m = String(e?.message || e); return new Error(/clients only/i.test(m) ? 'clientsOnly' : /stock/i.test(m) ? 'stock' : /minimum/i.test(m) ? 'minOrder' : /own shop/i.test(m) ? 'own' : /not available/i.test(m) ? 'gone' : m); };
Object.assign(SupaAPI, {
  // the big photo is loaded only on the company's own page (keeps the catalog light)
  async listShops(){ await this.init(); return this.ok(await this.sb.from('shop_cards').select(SHOP_LIST_COLS).eq('is_listed', true)); },
  async listProducts(){
    await this.init(); const ids = new Set((await this.listShops()).map(s => s.id));
    return this.ok(await this.sb.from('products').select('*').eq('is_active', true)).filter(p => ids.has(p.shop_id));
  },
  async shopReviews(id, ownerId){
    const a = this.ok(await this.sb.from('shop_reviews').select('*').eq('shop_id', id)).map(r => ({...r, src:'order'}));
    const b = ownerId ? this.ok(await this.sb.from('reviews').select('*').eq('specialist_id', ownerId)).map(r => ({...r, src:'booking'})) : [];
    const rv = [...a, ...b].sort((x,y) => y.created_at.localeCompare(x.created_at));
    const nm = await this.names(rv.map(r => r.client_id)); return rv.map(r => ({...r, client_name: shortName(nm[r.client_id]?.name)}));
  },
  async companyServices(ownerId){ return this.ok(await this.sb.from('services').select('*').eq('specialist_id', ownerId)); },
  async getShop(id){
    await this.init(); const s = this.ok(await this.sb.from('shop_cards').select('*').eq('id', id).maybeSingle());
    return s ? {...s, services: await this.companyServices(s.owner_id), reviews: await this.shopReviews(id, s.owner_id)} : null;
  },
  async myShop(){
    const me = await this.uid(); if(!me) return null;
    const s = this.ok(await this.sb.from('shop_cards').select('*').eq('owner_id', me).maybeSingle()); if(!s) return {none:true};
    const products = this.ok(await this.sb.from('products').select('*').eq('shop_id', s.id));
    return {...s, products, services: await this.companyServices(me), reviews: await this.shopReviews(s.id, me)};
  },
  async saveShop(f){
    const me = await this.uid(); if(!me) throw new Error('auth');
    const row = Object.fromEntries(Object.entries(f).filter(([k]) => ['name','about','logo','phone','districts','kinds','address','hours','delivery_fee','free_from','min_order','is_listed'].includes(k)));
    const ex = this.ok(await this.sb.from('shops').select('id').eq('owner_id', me).maybeSingle());
    if(ex) this.ok(await this.sb.from('shops').update(row).eq('id', ex.id)); else this.ok(await this.sb.from('shops').insert({...row, owner_id: me}));
  },
  async saveProduct(p){
    const s = await this.myShop(); if(!s || s.none) throw new Error('auth');
    const row = {shop_id:s.id, name:p.name, category:p.category, pet:p.pet, price:p.price, old_price:p.old_price, unit:p.unit, sizes:p.sizes, stock:p.stock, emoji:p.emoji || '', image:p.image || null, description:p.description, is_active:p.is_active};
    if(p.id) this.ok(await this.sb.from('products').update(row).eq('id', p.id)); else this.ok(await this.sb.from('products').insert(row));
  },
  async deleteProduct(id){ await this.init(); this.ok(await this.sb.from('products').delete().eq('id', id)); },
  async placeOrder(shopId, items, info){
    await this.init();
    const {error} = await this.sb.rpc('place_order', {p_shop:shopId, p_items:items.map(i => ({id:i.id, qty:i.qty, size:i.size || ''})), p_address:info.address, p_phone:info.phone, p_comment:info.comment || '', p_payment:info.payment});
    if(error) throw shopErr(error);
  },
  async ordersWhere(col, val){
    const os = this.ok(await this.sb.from('orders').select('*').eq(col, val).order('created_at', {ascending:false}));
    const shopIds = [...new Set(os.map(o => o.shop_id))];
    const shops = shopIds.length ? this.ok(await this.sb.from('shop_cards').select('id,name,logo,phone').in('id', shopIds)) : [];
    const nm = await this.names(os.map(o => o.client_id));
    const rv = os.length ? this.ok(await this.sb.from('shop_reviews').select('*').in('order_id', os.map(o => o.id))) : [];
    return os.map(o => { const s = shops.find(x => x.id === o.shop_id); return {...o, shop_name:s?.name || '—', shop_logo:s?.logo || '', shop_phone:s?.phone || '', client_name:shortName(nm[o.client_id]?.name), review:rv.find(r => r.order_id === o.id) || null}; });
  },
  async myOrders(){ const me = await this.uid(); return me ? this.ordersWhere('client_id', me) : []; },
  async shopOrders(){ const s = await this.myShop(); return s && !s.none ? this.ordersWhere('shop_id', s.id) : []; },
  async setOrderStatus(id, status){ await this.init(); const {error} = await this.sb.rpc('set_order_status', {p_order:id, p_status:status}); if(error) throw shopErr(error); },
  async addShopReview({order_id, rating, text}){ await this.init(); this.ok(await this.sb.rpc('add_shop_review', {p_order:order_id, p_rating:rating, p_text:text})); },
  async replyShopReview(id, text){ await this.init(); this.ok(await this.sb.rpc('reply_shop_review', {p_review:id, p_text:text})); }
});

/* ---------------- state ---------------- */
let shopSel = null;
const SF = {pet:'all', cat:'all', q:'', sort:'popular', sale:false};
Object.assign(M, {products:null, shops:null, store:{}, myShop:null, orders:null, shopOrders:null});
function shReset(){ Object.assign(M, {products:null, shops:null, store:{}, myShop:null, orders:null, shopOrders:null}); }
const shErrText = e => ({stock:t('sh.errStock'), minOrder:t('sh.errMin'), own:t('sh.errOwn'), gone:t('sh.errGone')})[e?.message] || errText(e);
async function shRun(fn, okMsg){
  try { await fn(); shReset(); if(okMsg) toast(okMsg); render(); return true; }
  catch(e){ console.error(e); toast(shErrText(e)); return false; }
}

/* ---------------- cart (kept on this device) ---------------- */
const CKEY = 'pawly-cart-v1';
let CART = (() => { try { return JSON.parse(localStorage.getItem(CKEY)) || []; } catch(e){ return []; } })();
function saveCart(){ try { localStorage.setItem(CKEY, JSON.stringify(CART)); } catch(e){} }
const cartCount = () => CART.reduce((a,l) => a + l.qty, 0);
const cartLine = (id, size='') => CART.find(l => l.id === id && (l.size || '') === (size || ''));
function addToCart(p, size = '', qty = 1){
  if(clientOnly()) return false;
  const l = cartLine(p.id, size), max = p.stock ?? 99;
  if(l) l.qty = Math.min(max, l.qty + qty); else CART.push({id:p.id, shop_id:p.shop_id, size, qty:Math.min(max, qty)});
  saveCart(); navigator.vibrate?.(8); return true;
}
function setCartQty(id, size, q){
  const l = cartLine(id, size); if(!l) return;
  const p = (M.products || []).find(x => x.id === id), max = p?.stock ?? 99;
  if(q <= 0) CART = CART.filter(x => x !== l); else l.qty = Math.min(max, q);
  saveCart(); render();
}
function quickAdd(id){
  const p = (M.products || []).find(x => x.id === id); if(!p) return;
  if(p.sizes?.length) return go('product', id);
  if(addToCart(p) !== false){ toast(t('sh.added', {name: p.name})); render(); }
}

/* ---------------- small UI pieces ---------------- */
const pct = p => p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
const productImg = (p, cls='') => isImg(p.image) ? `<img src="${p.image}" alt="" class="${cls}">` : `<span class="pemoji ${cls}">${ic(SHOP_CATS[p.category])}</span>`;
const shopLogo = (s, cls='') => isImg(s.logo) ? `<div class="avatar ${cls} photo"><img src="${s.logo}" alt=""></div>` : `<div class="avatar ${cls} tone-lav">${icon('store', cls === 'lg' ? 30 : 22)}</div>`;
const shopById = id => (Array.isArray(M.shops) ? M.shops : []).find(s => s.id === id);
const stepper = (id, size, qty, max) => `<div class="stepper" onclick="event.stopPropagation()"><button aria-label="−" onclick="setCartQty('${id}','${esc(size)}',${qty-1})">${icon('minus',18)}</button><b>${qty}</b><button aria-label="+" ${qty >= max ? 'disabled' : ''} onclick="setCartQty('${id}','${esc(size)}',${qty+1})">${icon('plus',18)}</button></div>`;
const priceBlock = p => `<b class="pprice">${mkPrice(p.price)}</b>${pct(p) ? ` <s class="muted">${mkPrice(p.old_price)}</s>` : ''}`;
const deliveryText = s => s.free_from != null && s.delivery_fee ? t('sh.deliveryFree', {fee: mkPrice(s.delivery_fee), from: mkPrice(s.free_from)}) : s.delivery_fee ? t('sh.deliveryFee', {fee: mkPrice(s.delivery_fee)}) : t('sh.deliveryZero');
const orderPill = s => `<span class="pill ${ORDER_PILL[s]}">${t('os.' + s)}</span>`;
const shopHead = (title, sub) => `<div class="head"><div><h1>${title}</h1><p class="sub">${sub}</p></div>
  <div class="row"><button class="iconbtn" onclick="go('orders')" aria-label="${t('sh.myOrders')}">${icon('box')}</button>
  <button class="iconbtn" onclick="go('cart')" aria-label="${t('sh.cart')}">${icon('bag')}${cartCount() ? `<i class="cartcount">${cartCount()}</i>` : ''}</button></div></div>`;

/* ---------------- catalog ---------------- */
function filterProducts(all){
  const q = SF.q.trim().toLowerCase(), shops = M.shops || [];
  const score = p => { const s = shops.find(x => x.id === p.shop_id); return (s ? bayes(s) : 4) + (pct(p) ? .3 : 0); };
  return all.filter(p => (SF.pet === 'all' || p.pet === SF.pet || p.pet === 'all') && (SF.cat === 'all' || p.category === SF.cat) && (!SF.sale || pct(p))
      && (!q || [p.name, p.description, p.unit, t('sc.' + p.category), shopById(p.shop_id)?.name].join(' ').toLowerCase().includes(q)))
    .sort((a,b) => SF.sort === 'cheap' ? a.price - b.price : SF.sort === 'dear' ? b.price - a.price : SF.sort === 'new' ? b.created_at.localeCompare(a.created_at) : score(b) - score(a));
}
function vShop(){
  const head = shopHead(t('sh.title'), t('sh.sub')) + demoNote();
  const all = mkNeed('products', () => API.listProducts()), shops = mkNeed('shops', () => API.listShops());
  if(!all || !shops) return head + loadingCard();
  if(all.error || shops.error) return head + errorCard();
  const nF = shopFilterCount();
  // Only the essentials stay on screen: search + «Фильтры». Pet / category / sort / sale live in a sheet;
  // the filters that are on show as small removable pills so it's always clear why the list is shorter.
  const pills = [
    SF.pet !== 'all' && [t('sp.' + SF.pet), `SF.pet='all'`],
    SF.cat !== 'all' && [t('sc.' + SF.cat), `SF.cat='all'`],
    SF.sort !== 'popular' && [t(SORT_KEYS[SF.sort]), `SF.sort='popular'`],
    SF.sale && [t('sh.sale'), `SF.sale=false`],
  ].filter(Boolean);
  return head + `
  <div class="search">${icon('search')}<input id="shopSearch" type="search" placeholder="${esc(t('sh.search'))}" value="${esc(SF.q)}" oninput="SF.q=this.value;renderShopList()" autocomplete="off">
    <button class="filterbtn shopfb" onclick="openShopFilters()" aria-haspopup="dialog" aria-label="${esc(t('services.filters'))}${nF ? ` (${nF})` : ''}">${icon('sliders',20)}<span>${t('services.filters')}</span>${nF ? `<i class="fcount">${nF}</i>` : ''}</button></div>
  <div class="row shopbar">${pills.length ? `<div class="fpills">${pills.map(([l, act]) => `<button class="fpill" onclick="${act};render()" aria-label="${esc(t('sh.fRemove'))}: ${esc(l)}">${esc(l)}<span aria-hidden="true">✕</span></button>`).join('')}</div>` : ''}<span class="muted sm" id="shopCount"></span></div>
  <div class="prodgrid" id="shopList"></div>
`;
}
const SORT_KEYS = {popular:'sh.sortPopular', cheap:'sh.sortCheap', dear:'sh.sortDear', new:'sh.sortNew'};
function shopFilterCount(){ return (SF.pet !== 'all') + (SF.cat !== 'all') + (SF.sort !== 'popular') + SF.sale; }
/** Filter sheet: each tap applies at once (the list behind updates), «Показать N» just closes it. */
function openShopFilters(){
  const m = document.getElementById('modal'), old = m.querySelector('.fsheet'), top = old ? old.scrollTop : 0;
  const n = Array.isArray(M.products) ? filterProducts(M.products).length : 0;
  const chip = (on, act, label) => `<button class="chip ${on?'on':''}" onclick="${act};shopFilterTap()" aria-pressed="${on}">${label}</button>`;
  const sec = (title, body) => `<div class="fsec"><div class="fsec-t">${title}</div><div class="fchips">${body}</div></div>`;
  m.innerHTML = `<div class="sheet fsheet" role="dialog" aria-modal="true" aria-label="${esc(t('services.filters'))}">
    <div class="row fhead"><h2 class="grow">${t('services.filters')}</h2><button class="iconbtn sm" onclick="closeModal()" aria-label="${esc(t('common.cancel'))}">✕</button></div>
    ${sec(t('sh.fPet'), SHOP_PETS.map(k => chip(SF.pet===k, `SF.pet='${k}'`, `${shopPetIcon(k)} ${esc(t('sp.'+k))}`)).join(''))}
    ${sec(t('sh.fCat'), chip(SF.cat==='all', `SF.cat='all'`, `${ic('grid')} ${esc(t('sh.allCats'))}`) + Object.keys(SHOP_CATS).map(k => chip(SF.cat===k, `SF.cat='${k}'`, `${ic(SHOP_CATS[k])} ${esc(t('sc.'+k))}`)).join(''))}
    ${sec(t('sh.fSort'), Object.keys(SORT_KEYS).map(k => chip(SF.sort===k, `SF.sort='${k}'`, esc(t(SORT_KEYS[k])))).join('') + chip(SF.sale, 'SF.sale=!SF.sale', esc(t('sh.sale'))))}
    <div class="ffoot"><button class="btn" onclick="Object.assign(SF,{pet:'all',cat:'all',sort:'popular',sale:false});shopFilterTap()" ${shopFilterCount() ? '' : 'disabled'}>${t('sh.fReset')}</button>
      <button class="btn primary grow" onclick="closeModal()">${t('sh.fShow', {c: t('sh.count', {n})})}</button></div></div>`;
  m.classList.add('open');
  const sh = m.querySelector('.fsheet'); if(sh) sh.scrollTop = top;
}
function shopFilterTap(){ render(); openShopFilters(); }
function productCard(p){
  const s = shopById(p.shop_id), inCart = CART.filter(l => l.id === p.id).reduce((a,l) => a + l.qty, 0), out = p.stock === 0;
  return `<div class="prod" role="button" tabindex="0" onclick="go('product','${p.id}')" onkeydown="if(event.key==='Enter')go('product','${p.id}')">
    <div class="pimg tone-${CAT_TONE[p.category] || 'cream'}">${productImg(p)}${pct(p) ? `<span class="sale">−${pct(p)}%</span>` : ''}${out ? `<span class="soldout">${t('sh.outOfStock')}</span>` : ''}${favBtn('product', p.id, 'on-img')}</div>
    <div class="pname">${esc(p.name)}</div>
    <div class="muted sm">${esc(p.unit || '')}${p.sizes?.length ? `${p.unit ? ' · ' : ''}${t('sh.sizes')}: ${p.sizes.map(esc).join(', ')}` : ''}</div>
    <div class="pprices">${priceBlock(p)}</div>
    <div class="muted sm pshop">${esc(s?.name || '')}${s?.review_count ? ` · ★ ${rate1(s.rating)}` : ''}</div>
    ${out ? '' : inCart && !p.sizes?.length ? stepper(p.id, '', inCart, p.stock ?? 99)
      : `<button class="btn ${inCart ? '' : 'primary'} sm full" onclick="event.stopPropagation();quickAdd('${p.id}')">${inCart ? `✓ ${t('sh.inCart')} · ${inCart}` : p.sizes?.length ? t('sh.chooseSize') : t('sh.toCart')}</button>`}
  </div>`;
}
function renderShopList(){
  const el = document.getElementById('shopList'); if(!el || !Array.isArray(M.products)) return;
  const list = filterProducts(M.products);
  document.getElementById('shopCount').textContent = t('sh.count', {n:list.length});
  el.innerHTML = list.map(productCard).join('')
    || (M.products.length ? `<div class="card empty" style="grid-column:1/-1"><div class="e">${ic('search')}</div><p>${t('sh.noMatch')}</p><button class="btn sm" onclick="Object.assign(SF,{q:'',pet:'all',cat:'all',sale:false});render()">${t('services.clear')}</button></div>`
        : `<div class="card empty" style="grid-column:1/-1"><div class="e">${ic('bag')}</div><p>${t('sh.emptyCatalog')}</p></div>`);
}

/* ---------------- product page ---------------- */
let pickSize = '', pickQty = 1;
function vProduct(){
  const back = backBtn(t('sh.back'), 'shop');
  const all = mkNeed('products', () => API.listProducts()), shops = mkNeed('shops', () => API.listShops());
  if(!all || !shops) return back + loadingCard();
  const p = Array.isArray(all) && all.find(x => x.id === shopSel); if(!p) return back + errorCard();
  const s = shopById(p.shop_id) || {}, out = p.stock === 0, max = p.stock ?? 99;
  if(p.sizes?.length && !p.sizes.includes(pickSize)) pickSize = '';
  const similar = all.filter(x => x.id !== p.id && x.category === p.category && (x.pet === p.pet || x.pet === 'all' || p.pet === 'all')).slice(0, 4);
  return `${back}
  <div class="grid g2">
    <div class="pbig tone-${CAT_TONE[p.category] || 'cream'}">${productImg(p, 'big')}${pct(p) ? `<span class="sale">−${pct(p)}%</span>` : ''}${favBtn('product', p.id, 'on-img')}</div>
    <div>
      <div class="row wrap" style="gap:6px;margin-bottom:8px"><span class="pill white">${ic(SHOP_CATS[p.category])} ${t('sc.'+p.category)}</span><span class="pill white">${shopPetIcon(p.pet)} ${t('sp.'+p.pet)}</span></div>
      <h1 style="font-size:28px">${esc(p.name)}</h1>
      ${p.unit ? `<p class="muted" style="margin:0 0 10px">${esc(p.unit)}</p>` : ''}
      <div class="pprices big">${priceBlock(p)}</div>
      <p class="sm ${out ? 'late' : p.stock != null && p.stock <= 5 ? 'late' : 'muted'}" style="margin:6px 0 16px">${out ? t('sh.outOfStock') : p.stock != null && p.stock <= 5 ? t('sh.left', {n:p.stock}) : t('sh.inStock')}</p>
      ${p.sizes?.length ? `<fieldset class="fld"><legend>${t('sh.size')}</legend><div class="checks">${p.sizes.map(z => `<label class="chk"><input type="radio" name="psize" value="${esc(z)}" ${pickSize===z?'checked':''} onchange="pickSize=this.value;render()"><span>${esc(z)}</span></label>`).join('')}</div></fieldset>` : ''}
      ${out ? '' : `<div class="row wrap" style="gap:12px;margin-bottom:16px">
        <div class="stepper big"><button aria-label="−" onclick="pickQty=Math.max(1,pickQty-1);render()">${icon('minus',20)}</button><b>${pickQty}</b><button aria-label="+" ${pickQty >= max ? 'disabled' : ''} onclick="pickQty=Math.min(${max},pickQty+1);render()">${icon('plus',20)}</button></div>
        <button class="btn primary big grow buybtn" onclick="addFromPage('${p.id}')">${icon('bag',20)} ${t('sh.toCart')} · ${mkPrice(p.price * pickQty)}</button></div>`}
      ${p.description ? `<div class="card" style="margin-bottom:14px"><h2>${t('sh.description')}</h2><p style="margin:0;white-space:pre-line">${esc(p.description)}</p></div>` : ''}
      <div class="card row" style="gap:14px;cursor:pointer" onclick="go('store','${s.id}')">${shopLogo(s)}<div class="grow"><b>${esc(s.name || '')}</b> ${s.verified ? verifiedBadge() : ''}
        <div class="sm">${ratingLine(s)}</div><div class="muted sm">${ic('truck')} ${deliveryText(s)}</div></div>${icon('chevR')}</div>
    </div>
  </div>
  ${similar.length ? `<h2 style="margin-top:24px">${t('sh.similar')}</h2><div class="prodgrid">${similar.map(productCard).join('')}</div>` : ''}`;
}
function addFromPage(id){
  const p = (M.products || []).find(x => x.id === id); if(!p) return;
  if(p.sizes?.length && !pickSize) return toast(t('sh.pickSize'));
  if(addToCart(p, pickSize, pickQty) !== false){ toast(t('sh.added', {name: p.name})); pickQty = 1; render(); }
}

/* ---------------- shop page ---------------- */
const kindPills = s => (s.kinds || ['shop']).map(k => `<span class="pill white">${ic(COMPANY_KINDS[k])} ${t('ck.' + k)}</span>`).join('');
function openCompanyBooking(shopId, svcId){
  const s = M.store[shopId]; if(!s || s.error) return;
  openBooking(s.owner_id, svcId, {id: s.owner_id, name: s.name, services: s.services || []});
}
function vStore(){
  const back = backBtn(t('sh.back'), 'shop');
  const s = mkNeed('store', () => API.getShop(shopSel), shopSel), all = mkNeed('products', () => API.listProducts());
  mkNeed('shops', () => API.listShops());
  if(!s || !all) return back + loadingCard();
  if(s.error || s.missing) return back + errorCard();
  const items = (Array.isArray(all) ? all : []).filter(p => p.shop_id === s.id), svcs = s.services || [];
  return `${back}${demoNote()}
  ${isImg(s.photo) ? `<div class="store-cover"><img src="${s.photo}" alt=""></div>` : ''}
  <div class="card mhero tone-lav">${shopLogo(s, 'xl')}<div class="grow">${favBtn('company', s.id, 'corner')}<h1 style="margin:0">${esc(s.name)}</h1>${s.verified ? verifiedBadge() : ''}
    <div class="row wrap" style="gap:6px;margin-top:8px">${kindPills(s)}</div>
    <div class="row wrap" style="gap:8px;margin-top:8px">${s.review_count ? `${stars(s.rating,'lg')}<b>${rate1(s.rating)}</b><span class="muted">${t('mk.reviews',{n:s.review_count})}</span>` : `<span class="muted">${t('mk.noReviews')}</span>`}</div>
    ${s.address ? `<p style="margin:10px 0 0">${ic('pin')} ${esc(s.address)}</p>` : ''}${s.hours ? `<p style="margin:4px 0 0">${ic('clock')} ${esc(s.hours)}</p>` : ''}
    ${items.length ? `<p class="muted sm" style="margin:4px 0 0">${ic('truck')} ${deliveryText(s)}${s.min_order ? ` · ${t('sh.minOrder',{p:mkPrice(s.min_order)})}` : ''}</p>` : ''}</div></div>
  <div class="actions">${svcs.length ? `<button class="btn primary big" onclick="openCompanyBooking('${s.id}')">${ic('calendar')} ${t('mk.book')}</button>` : ''}${s.phone ? `<a class="btn" href="tel:${esc(s.phone.replace(/[^\d+]/g,''))}">${ic('phone')} ${t('mk.call')}</a>` : ''}</div>
  ${s.about ? `<div class="card" style="margin-bottom:16px"><h2>${t('mk.about')}</h2><p style="margin:0;white-space:pre-line">${esc(s.about)}</p></div>` : ''}
  ${svcs.length ? `<div class="card" style="margin-bottom:16px"><h2>${t('co.services')}</h2><div class="list">${svcs.map(x => `<div class="li"><div class="ic">${ic(SPEC_CATS[x.category])}</div><div class="grow"><div class="t">${esc(x.name)}</div><div class="muted sm">${t('cat.'+x.category)}${x.duration ? ` · ⏱ ${fmtDuration(x.duration)}` : ''}</div></div>
      <div style="text-align:right"><b class="price">${x.price != null ? mkPrice(x.price) : t('place.priceOnRequest')}</b><div><button class="btn sm" style="margin-top:6px" onclick="openCompanyBooking('${s.id}','${x.id}')">${t('mk.choose')}</button></div></div></div>`).join('')}</div></div>` : ''}
  ${items.length ? `<h2>${t('sh.products')} · ${items.length}</h2><div class="prodgrid" style="margin-bottom:20px">${items.map(productCard).join('')}</div>` : ''}
  <div class="card"><h2>${t('mk.reviewsTitle')}</h2><div class="list">${s.reviews.map(r => reviewRow(r, false)).join('') || `<p class="muted">${t('co.noReviews')}</p>`}</div></div>`;
}

/* ---------------- cart & checkout ---------------- */
function cartGroups(){
  const all = Array.isArray(M.products) ? M.products : [], shops = Array.isArray(M.shops) ? M.shops : [];
  const groups = {};
  CART.forEach(l => { const p = all.find(x => x.id === l.id); (groups[l.shop_id] ||= {shop: shops.find(s => s.id === l.shop_id), lines: []}).lines.push({...l, p}); });
  return Object.values(groups).map(g => {
    const ok = g.lines.filter(l => l.p && l.p.stock !== 0), sub = ok.reduce((a,l) => a + l.p.price * l.qty, 0), s = g.shop || {};
    const fee = s.free_from != null && sub >= s.free_from ? 0 : (s.delivery_fee || 0), below = sub < (s.min_order || 0);
    return {...g, ok, sub, fee, total: sub + fee, below, toFree: s.free_from != null && sub < s.free_from ? s.free_from - sub : 0};
  });
}
function vCart(){
  const back = backBtn(t('sh.back'), 'shop');
  const all = mkNeed('products', () => API.listProducts()), shops = mkNeed('shops', () => API.listShops());
  if(!CART.length) return `${back}<h1>${t('sh.cart')}</h1><div class="card empty"><div class="e">${ic('bag')}</div><p>${t('sh.cartEmpty')}</p><button class="btn primary" onclick="go('shop')">${t('sh.goShopping')}</button></div>`;
  if(!all || !shops) return back + loadingCard();
  const gs = cartGroups(), grand = gs.reduce((a,g) => a + (g.ok.length ? g.total : 0), 0), blocked = gs.some(g => g.below && g.ok.length) || !gs.some(g => g.ok.length);
  return `${back}<h1>${t('sh.cart')}</h1><p class="sub">${t('sh.cartSub', {n: gs.length})}</p>
  <div class="grid g2"><div class="grid">${gs.map(g => `<div class="card">
    <div class="row" style="margin-bottom:6px">${shopLogo(g.shop || {})}<b class="grow">${esc(g.shop?.name || '—')}</b></div>
    <div class="list">${g.lines.map(l => !l.p ? `<div class="li"><div class="grow muted">${t('sh.errGone')}</div><button class="btn sm ghost" onclick="setCartQty('${l.id}','${esc(l.size)}',0)" aria-label="${t('common.delete')}">${icon('trash',18)}</button></div>`
      : `<div class="li cartline"><div class="cimg tone-${CAT_TONE[l.p.category] || 'cream'}" onclick="go('product','${l.p.id}')">${productImg(l.p)}</div><div class="grow"><div class="t">${esc(l.p.name)}</div>
        <div class="muted sm">${l.size ? `${t('sh.size')}: ${esc(l.size)} · ` : ''}${mkPrice(l.p.price)}${l.p.stock === 0 ? ` · <span class="late">${t('sh.outOfStock')}</span>` : ''}</div>
        <div class="row" style="margin-top:8px">${stepper(l.id, l.size, l.qty, l.p.stock ?? 99)}<span class="grow"></span><b>${mkPrice(l.p.price * l.qty)}</b></div></div></div>`).join('')}</div>
    <div class="sumrow"><span>${t('sh.subtotal')}</span><b>${mkPrice(g.sub)}</b></div>
    <div class="sumrow"><span>${t('sh.delivery')}</span><b>${g.fee ? mkPrice(g.fee) : t('sh.free')}</b></div>
    ${g.toFree ? `<p class="hint">${ic('truck')} ${t('sh.toFree', {p: mkPrice(g.toFree)})}</p>` : ''}
    ${g.below ? `<p class="hint bad">${t('sh.belowMin', {p: mkPrice(g.shop.min_order)})}</p>` : ''}
  </div>`).join('')}</div>
  <div><div class="card sticky-sum"><h2>${t('sh.total')}</h2><div class="bigtotal">${mkPrice(grand)}</div>
    <p class="muted sm">${t('sh.payCourier')}</p>
    <button class="btn primary big full" onclick="checkout()" ${blocked ? 'aria-describedby="coWhy"' : ''}>${t('sh.checkout')}</button>
    ${blocked ? `<p class="hint bad" id="coWhy">${t(gs.some(g => g.ok.length) ? 'sh.fixMin' : 'sh.nothingToOrder')}</p>` : ''}</div></div></div>`;
}
function checkout(){
  if(!M.me) return openAuth('signup', () => checkout());
  if(clientOnly()) return;
  const all = cartGroups(), low = all.find(g => g.below && g.ok.length);
  // the button stays active: say what is missing instead of being a grey dead end
  if(low){ toast(t('sh.belowMin', {p: mkPrice(low.shop.min_order)})); document.querySelector('.hint.bad')?.scrollIntoView({behavior: 'smooth', block: 'center'}); return; }
  const gs = all.filter(g => g.ok.length && !g.below);
  if(!gs.length){ toast(t('sh.nothingToOrder')); return; }
  openForm({ title: t('sh.checkoutTitle'), submitLabel: t('sh.placeOrder'), data: {phone: M.me.phone || '', payment: 'cash', address: mainAddress()},
    intro: `<div class="card tone-cream" style="margin:-6px 0 16px;box-shadow:none">${gs.map(g => `<div class="sumrow"><span>${esc(g.shop?.name || '')}</span><b>${mkPrice(g.total)}</b></div>`).join('')}
      <div class="sumrow" style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><span>${t('sh.total')}</span><b>${mkPrice(gs.reduce((a,g) => a + g.total, 0))}</b></div>
      ${gs.length > 1 ? `<p class="muted sm" style="margin:6px 0 0">${t('sh.splitNote', {n: gs.length})}</p>` : ''}</div>`,
    fields: [{k:'address', l:t('sh.address'), type:'textarea', req:1, ph:t('sh.addressPh')}, {k:'phone', l:t('mk.phone'), type:'tel', req:1, ac:'tel', ph:'+374 …'},
      {k:'payment', l:t('sh.payment'), type:'select', opts:{cash:t('sh.payCash'), card:t('sh.payCard')}}, {k:'comment', l:t('mk.comment'), type:'textarea', ph:t('sh.commentPh')}],
    onSubmit: async d => {
      let okCount = 0;
      for(const g of gs){
        try { await API.placeOrder(g.shop.id, g.ok.map(l => ({id:l.id, qty:l.qty, size:l.size})), d);
          CART = CART.filter(l => l.shop_id !== g.shop.id || !g.ok.some(o => o.id === l.id && o.size === l.size)); okCount++; }
        catch(e){ console.error(e); toast(`${g.shop?.name}: ${shErrText(e)}`); }
      }
      saveCart(); rememberAddress(d.address); save();
      if(!okCount) return false;
      shReset(); toast(t('sh.ordered', {n: okCount})); setTimeout(() => go('orders'), 0);
      if(!LIVE) [4600, 8600, 14600].forEach(ms => setTimeout(() => { M.orders = null; if(view === 'orders') render(); }, ms));
      return true;
    }});
}

/* ---------------- my orders ---------------- */
function orderSteps(st){
  if(st === 'cancelled') return '';
  const i = ORDER_FLOW.indexOf(st);
  return `<div class="steps">${ORDER_FLOW.map((k,j) => `<div class="step ${j <= i ? 'on' : ''}"><i></i><span>${t('os.' + k)}</span></div>`).join('')}</div>`;
}
function orderCard(o, asSeller){
  const items = o.items.map(l => `<div class="oline"><span>${ic('box')}</span><span class="grow">${esc(l.name)}${l.size ? ` · ${esc(l.size)}` : ''} × ${l.qty}</span><b>${mkPrice(l.price * l.qty)}</b></div>`).join('');
  const acts = [];
  if(asSeller){
    if(o.status === 'new') acts.push(`<button class="btn sm primary" onclick="setOrder('${o.id}','confirmed')">${t('sh.confirm')}</button>`, `<button class="btn sm danger" onclick="setOrder('${o.id}','cancelled')">${t('sh.reject')}</button>`);
    if(o.status === 'confirmed') acts.push(`<button class="btn sm primary" onclick="setOrder('${o.id}','delivering')">${t('sh.toCourier')}</button>`, `<button class="btn sm ghost" onclick="setOrder('${o.id}','cancelled')">${t('mk.cancel')}</button>`);
    if(o.status === 'delivering') acts.push(`<button class="btn sm primary" onclick="setOrder('${o.id}','delivered')">${t('sh.markDelivered')}</button>`);
    if(o.phone && o.phone !== '—') acts.push(`<a class="btn sm" href="tel:${esc(o.phone.replace(/[^\d+]/g,''))}">${ic('phone')} ${t('mk.call')}</a>`);
  } else {
    if(o.status === 'new') acts.push(`<button class="btn sm ghost" onclick="setOrder('${o.id}','cancelled')">${t('mk.cancel')}</button>`);
    if(o.status === 'delivered' && !o.review) acts.push(`<button class="btn sm primary" onclick="openShopReview('${o.id}')">${t('mk.leaveReview')}</button>`);
    if(o.status === 'delivered' || o.status === 'cancelled') acts.push(`<button class="btn sm" onclick="reorder('${o.id}')">↻ ${t('sh.reorder')}</button>`);
    if(o.shop_phone && ['confirmed','delivering'].includes(o.status)) acts.push(`<a class="btn sm" href="tel:${esc(o.shop_phone.replace(/[^\d+]/g,''))}">${ic('phone')} ${t('mk.call')}</a>`);
  }
  return `<div class="card order">
    <div class="row wrap" style="gap:8px"><b class="grow">${asSeller ? `${t('mk.client')}: ${esc(o.client_name)}` : esc(o.shop_name)}</b>${orderPill(o.status)}</div>
    <div class="muted sm">${fmtDate(new Date(o.created_at), {day:'numeric', month:'long', hour:'numeric', minute:'2-digit'})} · ${t(o.payment === 'card' ? 'sh.payCard' : 'sh.payCash')}</div>
    ${orderSteps(o.status)}
    <div class="olines">${items}</div>
    <div class="sumrow"><span>${t('sh.delivery')}</span><b>${o.delivery_fee ? mkPrice(o.delivery_fee) : t('sh.free')}</b></div>
    <div class="sumrow total"><span>${t('sh.total')}</span><b>${mkPrice(o.total)}</b></div>
    ${asSeller ? `<p class="sm" style="margin:8px 0 0">${ic('pin')} ${esc(o.address)}${o.comment ? `<br>${ic('chat')} ${esc(o.comment)}` : ''}</p>` : ''}
    ${o.review ? `<div class="sm" style="margin-top:8px">${t('mk.yourReview')}: ${stars(o.review.rating)}</div>` : ''}
    ${acts.length ? `<div class="row wrap" style="gap:6px;margin-top:12px">${acts.join('')}</div>` : ''}</div>`;
}
function vOrders(){
  const back = backBtn(t('sh.back'), 'shop');
  if(M.me === undefined) return back + loadingCard();
  if(!M.me) return `${back}<h1>${t('sh.myOrders')}</h1>${accountCard()}`;
  const os = mkNeed('orders', () => API.myOrders());
  if(!os) return back + loadingCard();
  if(os.error) return back + errorCard();
  const active = os.filter(o => !['delivered','cancelled'].includes(o.status) || (o.status === 'delivered' && !o.review)), past = os.filter(o => !active.includes(o));
  return `${back}<h1>${t('sh.myOrders')}</h1><p class="sub">${t('sh.ordersSub')}</p>
  ${os.length ? `<div class="grid g2">${active.map(o => orderCard(o, false)).join('')}</div>
    ${past.length ? `<details class="past"><summary>${t('mk.history')} (${past.length})</summary><div class="grid g2" style="margin-top:10px">${past.map(o => orderCard(o, false)).join('')}</div></details>` : ''}`
  : `<div class="card empty"><div class="e">${ic('box')}</div><p>${t('sh.noOrders')}</p><button class="btn primary" onclick="go('shop')">${t('sh.goShopping')}</button></div>`}`;
}
async function setOrder(id, status){
  if(status === 'cancelled' && !await ask({text:t('sh.cancelConfirm'), ok:t('sh.cancelOk'), cancel:t('ask.keep'), danger:true})) return;
  await shRun(() => API.setOrderStatus(id, status), t('os.' + status));
}
function openShopReview(orderId){
  openForm({ title: t('sh.reviewTitle'), submitLabel: t('mk.sendReview'), data: {rating:'5'},
    fields: [{k:'rating', l:t('mk.yourRating'), type:'stars'}, {k:'text', l:t('mk.reviewText'), type:'textarea', ph:t('sh.reviewPh')}],
    onSubmit: d => shRun(() => API.addShopReview({order_id: orderId, rating: +d.rating || 5, text: d.text}), t('mk.thanks')) });
}
function reorder(orderId){
  const o = (M.orders || []).find(x => x.id === orderId), all = M.products || []; if(!o) return;
  let n = 0; o.items.forEach(l => { const p = all.find(x => x.id === l.product_id); if(p && p.stock !== 0){ addToCart(p, l.size, l.qty); n++; } });
  toast(n ? t('sh.reordered') : t('sh.errGone')); if(n) go('cart');
}

/* ---------------- company dashboard ---------------- */
function vSeller(home = false){
  const back = home ? '' : backBtn(t('profile.back'), 'profile');
  if(M.me === undefined) return back + loadingCard();
  if(!M.me) return `${back}<h1>${t('co.cabinet')}</h1>${accountCard()}`;
  if(M.me.role !== 'company') return `${back}<h1>${t('co.cabinet')}</h1><div class="card cta tone-cream"><div class="grow">${t('co.onlyCompanies')}</div><button class="btn primary" onclick="go('help')">${t('help.title')}</button></div>`;
  const s = mkNeed('myShop', () => API.myShop());
  if(!s) return back + loadingCard();
  if(s.error) return back + errorCard();
  if(s.none) return `${back}${demoNote()}<h1>${t('sh.openTitle')}</h1><p class="sub">${t('sh.openSub')}</p>
    <div class="card tone-cream"><ol class="steps-list"><li>${t('sh.open1')}</li><li>${t('sh.open2')}</li><li>${t('sh.open3')}</li></ol><button class="btn primary big" onclick="editShop()">${icon('store',20)} ${t('sh.editShop')}</button></div>`;
  const os = mkNeed('shopOrders', () => API.shopOrders()), inc = mkNeed('inc', () => API.incomingBookings());
  if(!os || !inc) return back + loadingCard();
  if(os.error || inc.error) return back + errorCard();
  const fresh = os.filter(o => o.status === 'new'), work = os.filter(o => ['confirmed','delivering'].includes(o.status)), hist = os.filter(o => ['delivered','cancelled'].includes(o.status)).slice(0, 12);
  const req = inc.filter(b => b.status === 'requested'), upB = inc.filter(b => b.status === 'accepted'), histB = inc.filter(b => !ACTIVE.includes(b.status)).slice(0, 10);
  const revenue = os.filter(o => o.status === 'delivered').reduce((a,o) => a + o.subtotal, 0), svcs = s.services || [];
  const replyBtn = r => r.src === 'booking' ? reviewRow(r, true) : reviewRow(r, true).replace(`openReply('${r.id}')`, `openShopReply('${r.id}')`);
  return `${back}${demoNote()}${dashHead(t('co.cabinet'), t('co.cabinetSub'))}
  <div class="card" style="margin-bottom:16px"><div class="row" style="gap:14px;align-items:flex-start">${shopLogo(s,'lg')}<div class="grow"><b style="font-size:18px">${esc(s.name)}</b> ${s.verified ? verifiedBadge() : ''}
      <div class="row wrap" style="gap:6px;margin:6px 0">${kindPills(s)}</div><div class="sm">${ratingLine(s)}</div>
      ${s.address ? `<div class="muted sm">${ic('pin')} ${esc(s.address)}</div>` : ''}${s.hours ? `<div class="muted sm">${ic('clock')} ${esc(s.hours)}</div>` : ''}</div></div>
    <label class="switch"><input type="checkbox" ${s.is_listed ? 'checked' : ''} onchange="toggleShopListed(this)"><span class="knob"></span><span class="grow"><b>${t('sh.listed')}</b><span class="muted sm" style="display:block">${t(s.is_listed ? 'sh.listedOn' : 'sh.listedOff')}</span></span></label>
    <div class="row wrap" style="margin-top:12px"><button class="btn" onclick="editShop()">${icon('pencil',18)} ${t('sh.editShop')}</button>${s.is_listed ? `<button class="btn ghost" onclick="go('store','${s.id}')">${t('mk.viewAsClient')}</button>` : ''}</div></div>
  <div class="grid g4" style="margin-bottom:16px">${stat(req.length, t('co.statBookings'))}${stat(fresh.length, t('sh.statNew'))}${stat(mkPrice(revenue), t('sh.statRevenue'))}${stat(s.review_count ? '★ ' + rate1(s.rating) : '—', t('mk.statRating'))}</div>
  <div class="grid g2" style="margin-bottom:16px">
    <div class="grid">
      <div class="card ${req.length ? 'tone-red' : ''}"><h2>${t('co.newBookings')} ${req.length ? `<span class="badge">${req.length}</span>` : ''}</h2><div class="list">${req.map(b => bookingRow(b, true)).join('') || `<p class="muted" style="margin:0">${t('mk.noRequests')}</p>`}</div></div>
      <div class="card"><h2>${t('mk.reqUpcoming')}</h2><div class="list">${upB.map(b => bookingRow(b, true)).join('') || `<p class="muted" style="margin:0">${t('mk.noRequests')}</p>`}</div>
        ${histB.length ? `<details class="past"><summary>${t('mk.history')} (${histB.length})</summary><div class="list">${histB.map(b => bookingRow(b, true)).join('')}</div></details>` : ''}</div>
    </div>
    <div class="grid"><h2 style="margin:0">${t('sh.newOrders')} ${fresh.length ? `<span class="badge">${fresh.length}</span>` : ''}</h2>${fresh.map(o => orderCard(o, true)).join('') || `<div class="card muted">${t('mk.noRequests')}</div>`}
      ${work.length ? `<h2 style="margin:8px 0 0">${t('sh.inWork')}</h2>${work.map(o => orderCard(o, true)).join('')}` : ''}
      ${hist.length ? `<details class="past"><summary>${t('mk.history')} (${hist.length})</summary><div class="grid" style="margin-top:10px">${hist.map(o => orderCard(o, true)).join('')}</div></details>` : ''}</div>
  </div>
  <div class="card" style="margin-bottom:16px"><div class="row" style="margin-bottom:8px"><h2 class="grow" style="margin:0">${t('co.services')} · ${svcs.length}</h2><button class="btn sm primary" onclick="editService()">${t('mk.addService')}</button></div>
    <div class="list">${svcs.map(x => `<div class="li click" onclick="editService('${x.id}')"><div class="ic">${ic(SPEC_CATS[x.category])}</div><div class="grow"><div class="t">${esc(x.name)}</div><div class="muted sm">${t('cat.'+x.category)}${x.duration ? ' · ' + fmtDuration(x.duration) : ''}</div></div><b class="price">${x.price != null ? mkPrice(x.price) : '—'}</b></div>`).join('')
      || `<p class="muted" style="margin:0">${t('co.noServicesYet')}</p>`}</div></div>
  <div class="row" style="margin-bottom:10px"><h2 class="grow" style="margin:0">${t('sh.products')} · ${s.products.length}</h2><button class="btn primary sm" onclick="editProduct()">${t('sh.addProduct')}</button></div>
  <div class="prodgrid" style="margin-bottom:16px">${s.products.map(p => `<div class="prod" role="button" tabindex="0" onclick="editProduct('${p.id}')">
      <div class="pimg tone-${CAT_TONE[p.category] || 'cream'}">${productImg(p)}${!p.is_active ? `<span class="soldout">${t('sh.hidden')}</span>` : p.stock === 0 ? `<span class="soldout">${t('sh.outOfStock')}</span>` : ''}</div>
      <div class="pname">${esc(p.name)}</div><div class="pprices">${priceBlock(p)}</div><div class="muted sm">${p.stock != null ? t('sh.stockN', {n:p.stock}) : t('sh.stockAny')}</div></div>`).join('')
    || `<div class="card muted" style="grid-column:1/-1">${t('co.noProductsYet')}</div>`}</div>
  <div class="card"><h2>${t('co.reviews')}</h2><div class="list">${s.reviews.map(replyBtn).join('') || `<p class="muted" style="margin:0">${t('co.noReviews')}</p>`}</div></div>`;
}
async function toggleShopListed(cb){
  const s = M.myShop;
  if(cb.checked && !(s?.products?.length || s?.services?.length)){ cb.checked = false; return toast(t('co.needItem')); }
  await shRun(() => API.saveShop({is_listed: cb.checked}), t(cb.checked ? 'co.nowListed' : 'mk.nowHidden'));
}
function openShopReply(id){
  openForm({ title: t('mk.replyTitle'), submitLabel: t('mk.replyBtn'), fields: [{k:'text', l:t('mk.reply'), type:'textarea', req:1}],
    onSubmit: d => shRun(() => API.replyShopReview(id, d.text), t('common.saved')) });
}
function editShop(){
  if(!M.me) return openAuth('signup', () => go('seller'), 'company');
  const s = M.myShop && !M.myShop.none && !M.myShop.error ? M.myShop : null;
  openForm({ title: t('sh.editShop'), submitLabel: t('common.save'),
    data: s ? {photo: isImg(s.logo) ? s.logo : '', name: s.name, kinds: s.kinds || ['shop'], address: s.address, hours: s.hours, about: s.about, phone: s.phone, delivery_fee: s.delivery_fee, free_from: s.free_from ?? '', min_order: s.min_order, districts: s.districts}
            : {name: M.me.name, kinds: ['shop'], delivery_fee: 700, free_from: 15000, min_order: 2000, phone: M.me.phone || '', districts: []},
    fields: [{k:'photo', l:t('sh.logo'), type:'photo', icon:ic('store')}, {k:'name', l:t('sh.shopName'), req:1, ph:t('sh.shopNamePh')},
      {k:'kinds', l:t('co.kinds'), type:'checks', opts:Object.keys(COMPANY_KINDS), labels:Object.fromEntries(Object.keys(COMPANY_KINDS).map(k => [k, t('ck.'+k)]))},
      {k:'address', l:t('co.address'), ph:t('co.addressPh')}, {k:'hours', l:t('co.hours'), ph:t('co.hoursPh')},
      {k:'about', l:t('mk.about'), type:'textarea', ph:t('sh.aboutPh')}, {k:'phone', l:t('mk.phone'), type:'tel', req:1, ph:'+374 …'},
      [{k:'delivery_fee', l:t('sh.deliveryFeeL'), type:'number'}, {k:'free_from', l:t('sh.freeFromL'), type:'number'}], {k:'min_order', l:t('sh.minOrderL'), type:'number'},
      {k:'districts', l:t('sh.deliveryAreas'), type:'checks', opts:DISTRICTS, labels:distLabels()}],
    intro: `<p class="muted" style="margin:-8px 0 16px">${t('co.cardIntro')}</p>`,
    after: f => wirePhoto(f, ic('store')),
    onSubmit: d => { if(!d.kinds.length){ toast(t('co.pickKind')); return false; }
      return shRun(() => API.saveShop({logo: d.photo || null, name: d.name, kinds: d.kinds, address: d.address, hours: d.hours, about: d.about, phone: d.phone, delivery_fee: Math.round(d.delivery_fee || 0),
        free_from: d.free_from == null ? null : Math.round(d.free_from), min_order: Math.round(d.min_order || 0), districts: d.districts}), t('common.saved')).then(ok => { if(ok) setTimeout(() => go('seller'), 0); return ok; }); } });
}
function editProduct(id){
  const s = M.myShop, p = id ? s.products.find(x => x.id === id) : null;
  openForm({ title: t(p ? 'sh.editProduct' : 'sh.newProduct'), submitLabel: t('common.save'),
    data: p ? {...p, photo: isImg(p.image) ? p.image : '', old_price: p.old_price ?? '', stock: p.stock ?? '', sizes: (p.sizes || []).join(', '), active: p.is_active ? '1' : '0'}
            : {category:'food', pet:'dog', active:'1'},
    fields: [{k:'photo', l:t('form.photo'), type:'photo', icon:ic('box')}, {k:'name', l:t('sh.productName'), req:1, ph:t('sh.productNamePh')},
      [{k:'category', l:t('mk.category'), type:'select', opts:Object.fromEntries(Object.keys(SHOP_CATS).map(k => [k, t('sc.'+k)]))},
       {k:'pet', l:t('sh.forPet'), type:'select', opts:Object.fromEntries(SHOP_PETS.map(k => [k, t('sp.'+k)]))}],
      [{k:'price', l:t('mk.price'), type:'number', req:1}, {k:'old_price', l:t('sh.oldPrice'), type:'number'}],
      [{k:'unit', l:t('sh.unit'), ph:t('sh.unitPh')}, {k:'stock', l:t('sh.stockL'), type:'number', ph:t('sh.stockPh')}],
      {k:'sizes', l:t('sh.sizesL'), ph:'S, M, L'}, {k:'description', l:t('sh.description'), type:'textarea'},
      {k:'active', l:t('sh.status'), type:'select', opts:{'1':t('sh.onSale'), '0':t('sh.hidden')}}],
    after: f => wirePhoto(f, ic('box')),
    onDelete: p ? () => shRun(() => API.deleteProduct(p.id), t('common.saved')) : null,
    onSubmit: async d => {
      if(!(d.price > 0)) { toast(t('sh.errPrice')); return false; }
      const first = !s.products.length;
      const ok = await shRun(() => API.saveProduct({id: p?.id, name: d.name, category: d.category, pet: d.pet, price: Math.round(d.price), old_price: d.old_price > d.price ? Math.round(d.old_price) : null,
        unit: d.unit, stock: d.stock == null ? null : Math.max(0, Math.round(d.stock)), sizes: d.sizes ? d.sizes.split(',').map(x => x.trim()).filter(Boolean).slice(0, 12) : [],
        image: d.photo || null, emoji: p?.emoji || '', description: d.description, is_active: d.active === '1'}), t('common.saved'));
      if(ok && first && !(s.services || []).length && !M.myShop?.is_listed){ try { await API.saveShop({is_listed:true}); shReset(); toast(t('co.nowListed')); render(); } catch(e){} }
      return ok;
    }});
}
