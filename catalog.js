// Footprints are half-width / half-depth in a one-metre building cell.
export const FURNITURE = [
  {type:'armstand',label:'Стенд с оружием',category:'arsenal',footprint:[.46,.22],activity:'supply',hint:'Два пистолета, автомат и дробовик'},
  {type:'veststand',label:'Стенд с бронёй',category:'arsenal',footprint:[.4,.23],activity:'supply',hint:'Каска и бронежилет'},
  {type:'supplytable',label:'Стол с патронами',category:'arsenal',footprint:[.45,.32],activity:'supply',hint:'Пополнить запас патронов'},
  {type:'charger',label:'Зарядная станция',category:'transport',footprint:[.47,.36],hint:'Остановись рядом на байке или багги для зарядки'},
  {type:'sofa',label:'Диван',category:'interior',footprint:[.44,.38],activity:'sit',seatHeight:.55,seatFront:.33},
  {type:'table',label:'Круглый стол',category:'interior',footprint:[.42,.42]},
  {type:'diningtable',label:'Обеденный стол',category:'interior',footprint:[.46,.34],hint:'Соседние секции соединяются в один стол'},
  {type:'bed',label:'Кровать',category:'interior',footprint:[.42,.47],activity:'rest',seatHeight:.535},
  {type:'plant',label:'Комнатный цветок',category:'interior',footprint:[.28,.28]},
  {type:'chair',label:'Кресло',category:'interior',footprint:[.33,.34],activity:'sit',seatHeight:.52,seatFront:.275},
  {type:'wardrobe',label:'Гардеробный шкаф',category:'interior',footprint:[.44,.32],activity:'wardrobe',openable:true},
  {type:'bookshelf',label:'Книжный стеллаж',category:'interior',footprint:[.42,.24],activity:'read'},
  {type:'lamp',label:'Торшер',category:'interior',footprint:[.26,.26],interactive:'power',defaultOn:true,hint:'Включить или выключить свет'},
  {type:'ceilingfan',label:'Люстра с вентилятором',category:'interior',mount:'ceiling',footprint:[.48,.48],blocking:false,interactive:'power',defaultOn:true,defaultFanOn:true,hint:'Свет и вентилятор включаются отдельно'},
  {type:'fridge',label:'Холодильник',category:'kitchen',footprint:[.33,.41],interactive:'power',activity:'food',openable:true,defaultOn:false,hint:'Открыть холодильник и взять еду'},
  {type:'stove',label:'Плита с духовкой',category:'kitchen',footprint:[.41,.40],interactive:'power',openable:true,defaultOn:false,hint:'Открыть духовку или включить плиту'},
  {type:'sink',label:'Кухонная мойка',category:'kitchen',footprint:[.44,.39],interactive:'water',openable:true,defaultOn:false,hint:'Открыть тумбу или включить воду'},
  {type:'microwave',label:'Микроволновка',category:'kitchen',footprint:[.40,.32],interactive:'power',openable:true,defaultOn:false,hint:'Открыть или включить микроволновку'},
  {type:'washer',label:'Стиральная машина',category:'kitchen',footprint:[.38,.42],interactive:'power',openable:true,defaultOn:false,hint:'Открыть люк или запустить стирку'},
  {type:'dishwasher',label:'Посудомойка',category:'kitchen',footprint:[.38,.40],interactive:'power',openable:true,defaultOn:false,hint:'Открыть или включить посудомойку'},
  {type:'toilet',label:'Унитаз',category:'bathroom',footprint:[.28,.40],activity:'toilet',seatHeight:.555,seatFront:.35,interactive:'water',defaultOn:false,hint:'Сходить в туалет или включить смыв'},
  {type:'basin',label:'Умывальник',category:'bathroom',footprint:[.37,.31],interactive:'water',defaultOn:false,hint:'Открыть или закрыть кран'},
  {type:'shower',label:'Душевая кабина',category:'bathroom',footprint:[.44,.44],interactive:'water',openable:true,defaultOn:false,hint:'Открыть дверцу или включить душ'},
  {type:'bathtub',label:'Ванна',category:'bathroom',footprint:[.46,.43],interactive:'water',defaultOn:false,hint:'Наполнить или опустошить ванну'},
  {type:'tv',label:'Телевизор',category:'electronics',footprint:[.45,.31],activity:'play',interactive:'power',defaultOn:true,hint:'Поставь два экрана бок о бок для большого телевизора'},
  {type:'console',label:'Игровая приставка',category:'electronics',footprint:[.45,.32],activity:'play',interactive:'power',defaultOn:true,hint:'Поиграть на приставке'},
  {type:'retroconsole',label:'Ретро-приставка',category:'electronics',footprint:[.45,.32],activity:'play',interactive:'power',defaultOn:true,hint:'Поиграть в ретро-игру'},
  {type:'computer',label:'Компьютер',category:'electronics',footprint:[.44,.34],activity:'play',interactive:'power',defaultOn:true,hint:'Поиграть на компьютере'},
  {type:'speakers',label:'Аудиосистема',category:'electronics',footprint:[.43,.29],interactive:'power',defaultOn:true,hint:'Включить или выключить аудиосистему'},
  {type:'robotvacuum',label:'Робот-пылесос',category:'electronics',footprint:[.24,.24],blocking:false,interactive:'power',defaultOn:false,hint:'Запустить или остановить уборку'},
  {type:'iphone',label:'iPhone',category:'electronics',mount:'surface',footprint:[0,0],blocking:false,activity:'gadget',hint:'Взять телефон'},
  {type:'headphones',label:'Наушники',category:'electronics',mount:'surface',footprint:[0,0],blocking:false,activity:'gadget',hint:'Послушать музыку'},
  {type:'tvremote',label:'Пульт от телевизора',category:'electronics',mount:'surface',footprint:[0,0],blocking:false,activity:'gadget',hint:'Взять в руки и переключать каналы для всех зрителей'},
  {type:'tablet',label:'Планшет',category:'electronics',mount:'surface',footprint:[0,0],blocking:false,activity:'gadget',hint:'Взять планшет'},
  {type:'cat',label:'Котик',category:'pets',footprint:[.22,.39]},
  {type:'dog',label:'Собачка',category:'pets',footprint:[.25,.43]},
  {type:'foodbowl',label:'Миска с кормом',category:'pets',footprint:[.29,.29],interactive:'food',defaultOn:true,hint:'Насыпать корм'},
  {type:'waterbowl',label:'Миска с водой',category:'pets',footprint:[.29,.29],interactive:'water',defaultOn:true,hint:'Налить свежую воду'},
  {type:'litterbox',label:'Лоток',category:'pets',footprint:[.36,.32],interactive:'clean',defaultOn:true,hint:'Почистить лоток'},
  {type:'scratchingpost',label:'Когтеточка',category:'pets',footprint:[.34,.31]},
  {type:'catwalk',label:'Котоход',category:'pets',footprint:[.44,.43]},
  {type:'petbed',label:'Лежанка',category:'pets',footprint:[.42,.37]},
  {type:'pettoy',label:'Игрушки',category:'pets',footprint:[.31,.30]}
];

export const FURNITURE_BY_TYPE = Object.fromEntries(FURNITURE.map(item => [item.type,item]));

// The seat is measured at the contact surface. Keep the shins just beyond
// the front lip even for shorter avatars, for each quarter turn of the item.
export function furnitureSeat(item,scale=1){
 const info=FURNITURE_BY_TYPE[item.type];
 const forward=info.seatFront?info.seatFront+.088-.23*scale:0;
 const yaw=(item.rotation||0)*Math.PI/180;
 return {x:item.x+.5+Math.sin(yaw)*forward,z:item.z+.5+Math.cos(yaw)*forward,
  y:.13+info.seatHeight,facing:yaw+Math.PI};
}
