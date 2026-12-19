/* Pawly Partner translations: Russian, Armenian, English.
 * Language: the choice saved in Pawly Partner → the language of the Pawly app on this
 * device → the browser's language → Russian.
 * t(key, {name: ...}) fills {placeholders}; plurals are objects {one, few, many, other}
 * (Russian uses all four, Armenian and English: one / other).
 * Armenian: no case endings right after a {placeholder} (names and dates come from data).
 * Dates in Armenian are built by hand: many Android Chrome builds have no Armenian date data. */
'use strict';
const PL_LANGS = {hy: 'Հայերեն', ru: 'Русский', en: 'English'};
const PL_SHORT = {hy: 'ՀԱՅ', ru: 'РУС', en: 'ENG'};
const PL_LOCALE = {ru: 'ru-RU', hy: 'hy-AM', en: 'en-GB'};

const PL = {
  ru: {
    tagline: 'Рабочее место клиники и груминг-салона: записи клиентов из приложения Pawly.',
    'd.today': 'Сегодня', 'd.tomorrow': 'Завтра', 'd.yesterday': 'Вчера',
    'u.min': '{n} мин', 'u.h': '{h} ч', 'u.hmin': '{h} ч {m} мин',
    'ago.now': 'только что', 'ago.min': '{n} мин назад', 'ago.h': '{n} ч назад',
    'age.lt1': 'меньше месяца', 'age.m': '{n} мес.', 'age.y': {one: '{n} год', few: '{n} года', many: '{n} лет', other: '{n} года'},
    'sp.dog': 'Собака', 'sp.cat': 'Кошка', 'sp.bird': 'Птица', 'sp.rabbit': 'Кролик', 'sp.fish': 'Рыбка', 'sp.reptile': 'Рептилия', 'sp.rodent': 'Грызун', 'sp.other': 'Питомец',
    'st.requested': 'Новая', 'st.accepted': 'Подтверждена', 'st.declined': 'Отказано', 'st.cancelled': 'Отменена', 'st.completed': 'Выполнена',
    'cat.vet': 'Ветеринар', 'cat.grooming': 'Груминг', 'cat.hotel': 'Передержка', 'cat.training': 'Дрессировка', 'cat.visits': 'Визит на дом', 'cat.other': 'Другое',
    'dr.1': 'Нет свободного времени в этот день', 'dr.2': 'Не оказываем эту услугу', 'dr.3': 'Нужен звонок для уточнения', 'dr.4': 'Клиника закрыта в этот день',
    dow: ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],
    'sex.Male': 'Мальчик', 'sex.Female': 'Девочка',

    'err.notConfirmed': 'Почта не подтверждена. Откройте письмо от Pawly.', 'err.badLogin': 'Неверная почта или пароль.',
    'err.wait': 'Подождите минуту и попробуйте снова.', 'err.offline': 'Нет связи с сервером. Пробуем снова…', 'err.sessionEnded': 'Вход закончился. Войдите снова.',
    'err.changed': 'Запись уже изменилась — обновили список.', 'err.past': 'Эта дата уже прошла.', 'err.generic': 'Не получилось. Проверьте интернет и попробуйте снова.',
    'client.fallback': 'Клиент Pawly', 'demo.name': 'Демо-клиника «Лапа»',

    'alert.title': '● Новая запись ({n})', 'alert.notif': 'Новая запись в Pawly', 'alert.new': 'Новая запись:',
    'ok.confirmed': 'Запись подтверждена. Клиент увидит это в Pawly.', 'ok.completed': 'Визит отмечен как выполненный.',
    'sound.on': 'Звук оповещений включён', 'sound.off': 'Звук выключен', 'sound.onTitle': 'Звук включён', 'sound.offTitle': 'Звук выключен',
    'notif.unsupported': 'Этот браузер не поддерживает уведомления', 'notif.on': 'Готово: оповещения о новых записях включены',
    'notif.denied': 'Уведомления запрещены в браузере. Звук и мигание вкладки остаются.',

    cancel: 'Отмена', back: 'Назад', save: 'Сохранить', del: 'Удалить', optional: '(необязательно)', open: 'Открыть', close: 'Закрыть', hide: 'Скрыть', saved: 'Сохранено',
    'rs.title': 'Перенести запись', 'rs.now': 'сейчас:', 'rs.date': 'Новая дата', 'rs.time': 'Время', 'rs.note': 'Комментарий для клиента',
    'rs.notePh': 'Например: в это время врач на операции', 'rs.hint': 'Клиент увидит новое время в Pawly. Если оно ему не подойдёт, он отменит запись.',
    'rs.btn': 'Перенести', 'rs.busy': 'Уже есть запись', 'rs.same': 'Выберите другую дату или время', 'rs.ok': 'Перенесено: {when}. Клиент увидит это в Pawly.',
    'dc.cancelTitle': 'Отменить запись', 'dc.declineTitle': 'Отказать в записи', 'dc.reason': 'Причина — её увидит клиент', 'dc.other': 'Другое',
    'dc.note': 'Комментарий', 'dc.notePh': 'Например: можем принять в четверг после 14:00',
    'dc.hint': 'Лучше предложить другое время кнопкой «Перенести» — так клиент не уйдёт.', 'dc.cancelBtn': 'Отменить запись', 'dc.declineBtn': 'Отказать',
    'dc.needReason': 'Укажите причину', 'dc.cancelled': 'Запись отменена. Клиент увидит причину.', 'dc.declined': 'Отказ отправлен. Клиент увидит причину.',
    'sv.title': 'Услуга', 'sv.new': 'Новая услуга', 'sv.name': 'Название', 'sv.namePh': 'Например: Осмотр терапевта', 'sv.cat': 'Раздел', 'sv.dur': 'Длительность',
    'sv.price': 'Цена, ֏', 'sv.priceHint': '(пусто — «цена по запросу»)', 'sv.saveErr': 'Не получилось сохранить',
    'sv.delConfirm': 'Удалить услугу? Уже созданные записи останутся.', 'sv.deleted': 'Удалено', 'sv.delErr': 'Не получилось удалить',
    'hr.daily': 'Ежедневно', 'hr.line': '{days} · {from}–{to} · запись каждые {step} мин · одновременно: {cap}', 'hr.none': 'Не указаны: клиенты видят любое время с 07:00 до 21:00',
    'hr.title': 'Часы работы', 'hr.intro': 'Клиенты в Pawly смогут записаться только на свободное время в эти часы.', 'hr.days': 'Рабочие дни',
    'hr.from': 'С', 'hr.to': 'До', 'hr.step': 'Запись каждые, мин', 'hr.cap': 'Клиентов одновременно',
    'hr.capHint': '«Клиентов одновременно» — сколько врачей или мастеров принимают в одно время.',
    'hr.needDay': 'Отметьте хотя бы один рабочий день', 'hr.badRange': 'Время «до» должно быть позже, чем «с»', 'hr.saved': 'Часы работы сохранены', 'hr.saveErr': 'Не получилось сохранить часы',
    'pf.card': 'Карточка в Pawly', 'pf.sub': 'Так вас видят хозяева в Pawly → Сервис.', 'pf.edit': 'Изменить', 'pf.fill': 'Заполнить карточку',
    'pf.missing': 'Не заполнено: {list}', 'pf.hidden': 'Сейчас карточка скрыта из Pawly.', 'pf.open': 'Посмотреть в Pawly', 'pf.title': 'Карточка компании',
    'pf.logo': 'логотип', 'pf.photo': 'фото', 'pf.address': 'адрес', 'pf.phone': 'телефон', 'pf.about': 'описание',
    'pf.photoHint': 'вход, зал или команда, лучше горизонтальное', 'pf.pick': 'Выбрать', 'pf.remove': 'Убрать',
    'pf.name': 'Название', 'pf.nameHint': 'меняет Pawly, позвоните, если нужно исправить', 'pf.addressPh': 'ул. Абовяна 10, Ереван',
    'pf.aboutPh': 'Чем занимаетесь, врачи, оборудование, парковка…', 'pf.saved': 'Карточка сохранена', 'pf.photoErr': 'Не получилось открыть картинку',
    'hr.break': 'Перерыв с', 'hr.breakTo': 'Перерыв до', 'hr.noBreak': 'Без перерыва', 'hr.breakLine': 'перерыв {from}–{to}',
    'hr.breakBad': 'Перерыв должен быть внутри часов работы', 'off.card': 'Выходные и отпуск', 'off.none': 'Нет: клиенты могут записаться на любой рабочий день.',
    'off.needHours': 'Сначала укажите часы работы.', 'off.add': 'Добавить', 'off.title': 'Выходной или отпуск',
    'off.intro': 'В эти дни клиенты не смогут записаться. Записи, которые уже есть, останутся: перенесите или отмените их.',
    'off.from': 'С', 'off.to': 'По (включительно)', 'off.note': 'Причина', 'off.notePh': 'Новый год, ремонт, отпуск…', 'off.bad': 'Дата «по» не может быть раньше даты «с»',
    'off.clash': {one: 'На эти дни уже есть {n} запись: перенесите или отмените её.', few: 'На эти дни уже есть {n} записи: перенесите или отмените их.', many: 'На эти дни уже есть {n} записей: перенесите или отмените их.', other: 'На эти дни уже есть {n} записи: перенесите или отмените их.'},
    'off.today': 'Выходной', 'off.dayNote': 'Клиенты не могут записаться на этот день.',
    'tab.cl': 'Клиенты', 'st.no_show': 'Не пришли', 'dt.noShow': '✕ Не пришли', 'dt.cameAfter': '✓ Всё-таки пришли', 'ok.noShow': 'Отмечено: не пришли',
    'dt.note': 'Заметка о визите', 'dt.noteHint': 'видит только клиника', 'dt.notePh': 'Диагноз, назначения, что сделали, на что обратить внимание в следующий раз…',
    'dt.noteSave': 'Сохранить заметку', 'dt.noteSaved': 'Заметка сохранена', 'dt.phoneBooking': 'записан по телефону',
    'ad.btn': '+ Записать', 'ad.title': 'Запись по телефону', 'ad.intro': 'Для клиентов, которые позвонили или пришли сами. Это время станет занятым и в Pawly.',
    'ad.name': 'Имя клиента', 'ad.phone': 'Телефон', 'ad.pet': 'Кличка питомца', 'ad.species': 'Вид', 'ad.svc': 'Услуга', 'ad.note': 'Комментарий',
    'ad.noSvc': 'Сначала добавьте услуги во вкладке «Услуги».', 'ad.ok': 'Клиент записан', 'ad.needTime': 'Выберите время',
    'cl.title': 'Клиенты', 'cl.sub': 'Все, кто записывался к вам: через Pawly и по телефону.', 'cl.search': 'Имя, телефон или кличка',
    'th.client': 'Клиент', 'th.pets': 'Питомцы', 'th.visits': 'Визиты', 'th.last': 'Последний / ближайший',
    'cl.missed': {one: '{n} неявка', few: '{n} неявки', many: '{n} неявок', other: '{n} неявки'}, 'cl.emptyT': 'Клиентов пока нет', 'cl.emptyS': 'Они появятся после первой записи.',
    'cl.none': 'Никого не нашли', 'cl.again': 'Записать снова', 'cl.phoneTag': 'по телефону',
    'in.bar': 'Установите Pawly Partner на телефон или компьютер: он будет открываться одним нажатием, как приложение, а уведомления станут надёжнее.', 'in.btn': 'Установить', 'in.later': 'Не сейчас',
    'in.menu': 'Установить приложение', 'in.iosTitle': 'Установка на iPhone', 'in.ios1': 'Откройте Pawly Partner в Safari.', 'in.ios2': 'Нажмите «Поделиться» внизу экрана (квадрат со стрелкой вверх).',
    'in.ios3': 'Выберите «На экран „Домой“» и нажмите «Добавить».', 'in.ok': 'Понятно', 'in.done': 'Pawly Partner установлен',
    'tm.theme': 'Тема', 'tm.auto': 'Авто', 'tm.light': 'Светлая', 'tm.dark': 'Тёмная',
    'tab.stats': 'Статистика', 'sx.sub': 'Считается по вашим записям: через Pawly и по телефону.', 'sx.week': 'Неделя', 'sx.month': 'Месяц', 'sx.thisMonth': 'Этот месяц',
    'sx.prev': 'Назад', 'sx.next': 'Вперёд', 'sx.total': 'Записей', 'sx.done': 'Визиты состоялись', 'sx.revenue': 'Выручка', 'sx.revenueHint': 'по состоявшимся визитам',
    'sx.lost': 'Отмены и неявки', 'sx.newCl': 'Новые клиенты', 'sx.phone': 'по телефону: {n}', 'sx.vsWeek': '{d} к прошлой неделе', 'sx.vsMonth': '{d} к прошлому месяцу', 'sx.same': 'как на прошлой неделе', 'sx.sameM': 'как в прошлом месяце',
    'sx.perDay': 'Записи по дням', 'sx.popular': 'Популярные услуги', 'th.count': 'Записей', 'th.rev': 'Выручка', 'sx.cancel': 'Отмены', 'sx.declined': 'Отклонили вы',
    'sx.cancelled': 'Отменены', 'sx.noShow': 'Не пришли', 'sx.ofTotal': '{p}% от записей', 'sx.staff': 'По сотрудникам', 'sx.emptyT': 'За этот период записей нет',
    'sx.emptyS': 'Выберите другой период.', 'sx.busiest': 'Самые загруженные часы', 'sx.max': 'макс. {n}',
    'stf.card': 'Сотрудники', 'stf.none': 'Пока никого. Добавьте врачей или мастеров: у каждого будет свой календарь, а клиенты в Pawly смогут выбрать специалиста.',
    'stf.add': 'Добавить', 'stf.title': 'Сотрудник', 'stf.newTitle': 'Новый сотрудник', 'stf.name': 'Имя', 'stf.role': 'Должность', 'stf.rolePh': 'Например, ветеринар',
    'stf.days': 'Рабочие дни', 'stf.svc': 'Какие услуги делает', 'stf.allSvc': 'Все услуги', 'stf.vac': 'Отпуск', 'stf.vacFrom': 'С', 'stf.vacTo': 'По', 'stf.vacHint': 'Оставьте пустым, если отпуска нет.',
    'stf.del': 'Удалить', 'stf.delConfirm': 'Удалить сотрудника? Его записи останутся, но без сотрудника.', 'stf.deleted': 'Сотрудник удалён',
    'stf.all': 'Все', 'stf.unassigned': 'Без сотрудника', 'stf.who': 'Специалист', 'stf.noOne': '— не назначен —', 'stf.any': 'Любой свободный',
    'stf.moved': 'Запись передана: {name}', 'stf.off': 'В этот день сотрудник не работает.', 'stf.cap': 'по сотрудникам ({n})',
    'stf.capHint': 'Когда есть сотрудники, одновременно принимают столько клиентов, сколько сотрудников свободно.', 'stf.onVac': 'в отпуске до {d}',
    'stf.needName': 'Укажите имя', 'stf.needSvc': 'Выберите хотя бы одну услугу', 'stf.dayAll': 'все дни клиники', 'stf.svcN': {one: '{n} услуга', few: '{n} услуги', many: '{n} услуг', other: '{n} услуги'},
    'hr.card': 'Часы работы', 'hr.change': 'Изменить', 'hr.set': 'Указать',

    pet: 'Питомец', moved: 'перенесена', 'dot.title': 'Новая, ещё не открыта',
    'rq.title': 'Новые заявки', 'rq.sub': 'Ждут ответа клиники. Ответьте как можно скорее — клиент видит статус в Pawly.',
    'rq.emptyT': 'Все заявки разобраны', 'rq.emptyS': 'Новые появятся здесь сразу, со звуком.',
    'dy.prev': 'Предыдущий день', 'dy.next': 'Следующий день', 'f.all': 'Все', 'f.new': 'Новые', 'f.accepted': 'Подтверждены', 'f.completed': 'Выполнены',
    'dy.other': {one: '{n} новая заявка', few: '{n} новые заявки', many: '{n} новых заявок', other: '{n} новой заявки'}, 'dy.otherTail': 'на другие дни ждут ответа', 'dy.open': 'Открыть →',
    'th.time': 'Время', 'th.petSvc': 'Питомец и услуга', 'th.owner': 'Владелец', 'th.status': 'Статус',
    'dy.emptyAll': 'На этот день записей нет', 'dy.emptyF': 'Нет записей с этим статусом', 'dy.emptyS': 'Записи из Pawly появятся здесь автоматически.',
    'wk.prev': 'Предыдущая неделя', 'wk.next': 'Следующая неделя', 'wk.this': 'Эта неделя', 'wk.n': {one: '{n} запись', few: '{n} записи', many: '{n} записей', other: '{n} записи'},
    'sv.head': 'Услуги', 'sv.sub': 'На эти услуги хозяева записываются в Pawly. Цены и длительность видны клиентам.', 'sv.add': '+ Добавить услугу',
    'sv.loading': 'Загрузка…', 'th.svc': 'Услуга', 'th.cat': 'Раздел', 'th.dur': 'Длительность', 'th.price': 'Цена', 'sv.onRequest': 'по запросу',
    'sv.emptyT': 'Пока нет услуг', 'sv.emptyS': 'Добавьте услуги, и клиника появится в Pawly с кнопкой «Записаться».',
    'dt.pickT': 'Выберите запись', 'dt.pickS': 'Здесь будут данные питомца и владельца, и кнопки ответа.',
    'dt.species': 'Вид', 'dt.breed': 'Порода', 'dt.sex': 'Пол', 'dt.age': 'Возраст', 'dt.weight': 'Вес', 'dt.kg': 'кг', 'dt.chip': 'Чип', 'dt.food': 'Питание',
    'dt.allergy': 'Аллергия: {v}', 'dt.meds': 'Лекарства: {v}',
    'dt.confirm': '✓ Подтвердить', 'dt.resched': '↻ Перенести', 'dt.decline': '✕ Отказать', 'dt.done': '✓ Визит состоялся', 'dt.cancel': 'Отменить',
    'dt.req': 'Заявка {ago}', 'dt.movedFrom': 'Перенесена с: {when}', 'dt.yourNote': 'Ваш ответ клиенту', 'dt.ownerNote': 'Комментарий владельца',
    'dt.traits': 'Особенности:', 'dt.noProfile': 'Подробный профиль питомца клиент не заполнил.', 'dt.owner': 'Владелец', 'dt.noPhone': 'Телефон не указан',
    'dt.call': 'Позвонить', 'dt.hist': 'История визитов в вашу клинику', 'dt.first': 'Первый визит через Pawly: {name}.',
    'sy.online': 'Онлайн', 'sy.updated': 'Обновлено {t}', 'sy.off': 'Нет связи', 'sy.rt': 'Новые записи появляются мгновенно', 'sy.poll': 'Список обновляется каждые 20 секунд',
    'tab.day': 'День', 'tab.week': 'Неделя', 'tab.req': 'Заявки', 'tab.svc': 'Услуги', loadingB: 'Загружаем записи…',
    'm.notif': 'Уведомления браузера', 'm.out': 'Выйти', 'm.lang': 'Язык',
    'demo.bar': 'Демо-режим: записи-примеры, хранятся только на этом устройстве. Через несколько секунд «придёт» новая запись.',
    'setup.bar': 'Чтобы не пропустить запись, включите звук и уведомления.', 'setup.on': 'Включить', 'setup.later': 'Позже',
    'lg.email': 'Почта', 'lg.pass': 'Пароль', 'lg.in': 'Войти', 'lg.forgot': 'Забыли пароль?', 'lg.access': 'Доступ выдаёт команда Pawly. Хотите подключить клинику?',
    'lg.demo': 'Посмотреть демо', 'lg.privacy': 'Конфиденциальность', 'lg.needEmail': 'Введите почту, и мы пришлём ссылку для нового пароля.', 'lg.sent': 'Письмо со ссылкой отправлено: {email}',
    'na.title': 'Нет доступа', 'na.text': 'Аккаунт {email} не подключён как партнёр. Pawly Partner — для клиник и салонов, которые подключила команда Pawly.',
    'na.call': 'Чтобы подключиться, позвоните:', 'na.openApp': 'Открыть приложение Pawly'
  },

  hy: {
    tagline: 'Կլինիկայի և գրումինգ սրահի աշխատատեղ․ հաճախորդների գրանցումները Pawly հավելվածից։',
    'd.today': 'Այսօր', 'd.tomorrow': 'Վաղը', 'd.yesterday': 'Երեկ',
    'u.min': '{n} ր', 'u.h': '{h} ժ', 'u.hmin': '{h} ժ {m} ր',
    'ago.now': 'հենց նոր', 'ago.min': '{n} ր առաջ', 'ago.h': '{n} ժ առաջ',
    'age.lt1': '1 ամսից պակաս', 'age.m': '{n} ամս.', 'age.y': {one: '{n} տարի', other: '{n} տարի'},
    'sp.dog': 'Շուն', 'sp.cat': 'Կատու', 'sp.bird': 'Թռչուն', 'sp.rabbit': 'Ճագար', 'sp.fish': 'Ձուկ', 'sp.reptile': 'Սողուն', 'sp.rodent': 'Կրծող', 'sp.other': 'Կենդանի',
    'st.requested': 'Նոր', 'st.accepted': 'Հաստատված', 'st.declined': 'Մերժված', 'st.cancelled': 'Չեղարկված', 'st.completed': 'Կատարված',
    'cat.vet': 'Անասնաբույժ', 'cat.grooming': 'Գրումինգ', 'cat.hotel': 'Ժամանակավոր խնամք', 'cat.training': 'Վարժեցում', 'cat.visits': 'Այց տուն', 'cat.other': 'Այլ',
    'dr.1': 'Այդ օրը ազատ ժամ չկա', 'dr.2': 'Այս ծառայությունը չենք մատուցում', 'dr.3': 'Անհրաժեշտ է զանգ՝ ճշտելու համար', 'dr.4': 'Այդ օրը կլինիկան փակ է',
    dow: ['Երկ','Երք','Չրք','Հնգ','Ուրբ','Շբթ','Կիր'],
    'sex.Male': 'Արու', 'sex.Female': 'Էգ',

    'err.notConfirmed': 'Էլ. փոստը հաստատված չէ։ Բացեք Pawly-ի նամակը։', 'err.badLogin': 'Սխալ էլ. փոստ կամ գաղտնաբառ։',
    'err.wait': 'Սպասեք մեկ րոպե և նորից փորձեք։', 'err.offline': 'Սերվերի հետ կապ չկա։ Նորից փորձում ենք…', 'err.sessionEnded': 'Մուտքի ժամկետն ավարտվել է։ Մուտք գործեք նորից։',
    'err.changed': 'Գրանցումն արդեն փոխվել է․ ցանկը թարմացվեց։', 'err.past': 'Այս ամսաթիվն արդեն անցել է։', 'err.generic': 'Չստացվեց։ Ստուգեք ինտերնետը և նորից փորձեք։',
    'client.fallback': 'Pawly-ի հաճախորդ', 'demo.name': 'Դեմո կլինիկա «Թաթիկ»',

    'alert.title': '● Նոր գրանցում ({n})', 'alert.notif': 'Նոր գրանցում Pawly-ում', 'alert.new': 'Նոր գրանցում․',
    'ok.confirmed': 'Գրանցումը հաստատված է։ Հաճախորդը կտեսնի դա Pawly-ում։', 'ok.completed': 'Այցը նշված է որպես կատարված։',
    'sound.on': 'Ծանուցումների ձայնը միացված է', 'sound.off': 'Ձայնն անջատված է', 'sound.onTitle': 'Ձայնը միացված է', 'sound.offTitle': 'Ձայնն անջատված է',
    'notif.unsupported': 'Այս դիտարկիչը ծանուցումներ չի աջակցում', 'notif.on': 'Պատրաստ է․ նոր գրանցումների ծանուցումները միացված են',
    'notif.denied': 'Ծանուցումներն արգելված են դիտարկիչում։ Ձայնը և ներդիրի թարթումը մնում են։',

    cancel: 'Չեղարկել', back: 'Հետ', save: 'Պահպանել', del: 'Ջնջել', optional: '(ըստ ցանկության)', open: 'Բացել', close: 'Փակել', hide: 'Թաքցնել', saved: 'Պահպանված է',
    'rs.title': 'Տեղափոխել գրանցումը', 'rs.now': 'հիմա՝', 'rs.date': 'Նոր ամսաթիվ', 'rs.time': 'Ժամ', 'rs.note': 'Մեկնաբանություն հաճախորդի համար',
    'rs.notePh': 'Օրինակ՝ այդ ժամին բժիշկը վիրահատության է', 'rs.hint': 'Հաճախորդը Pawly-ում կտեսնի նոր ժամը։ Եթե այն չհամապատասխանի, նա կչեղարկի գրանցումը։',
    'rs.btn': 'Տեղափոխել', 'rs.busy': 'Արդեն կա գրանցում', 'rs.same': 'Ընտրեք այլ ամսաթիվ կամ ժամ', 'rs.ok': 'Տեղափոխված է՝ {when}։ Հաճախորդը կտեսնի դա Pawly-ում։',
    'dc.cancelTitle': 'Չեղարկել գրանցումը', 'dc.declineTitle': 'Մերժել գրանցումը', 'dc.reason': 'Պատճառը․ այն կտեսնի հաճախորդը', 'dc.other': 'Այլ',
    'dc.note': 'Մեկնաբանություն', 'dc.notePh': 'Օրինակ՝ կարող ենք ընդունել հինգշաբթի՝ 14:00-ից հետո',
    'dc.hint': 'Ավելի լավ է առաջարկել այլ ժամ «Տեղափոխել» կոճակով․ այդպես հաճախորդը չի կորչի։', 'dc.cancelBtn': 'Չեղարկել գրանցումը', 'dc.declineBtn': 'Մերժել',
    'dc.needReason': 'Նշեք պատճառը', 'dc.cancelled': 'Գրանցումը չեղարկված է։ Հաճախորդը կտեսնի պատճառը։', 'dc.declined': 'Մերժումն ուղարկված է։ Հաճախորդը կտեսնի պատճառը։',
    'sv.title': 'Ծառայություն', 'sv.new': 'Նոր ծառայություն', 'sv.name': 'Անվանում', 'sv.namePh': 'Օրինակ՝ Թերապևտի զննում', 'sv.cat': 'Բաժին', 'sv.dur': 'Տևողություն',
    'sv.price': 'Գին, ֏', 'sv.priceHint': '(դատարկ՝ «գինը ըստ հարցման»)', 'sv.saveErr': 'Չհաջողվեց պահպանել',
    'sv.delConfirm': 'Ջնջե՞լ ծառայությունը։ Արդեն ստեղծված գրանցումները կմնան։', 'sv.deleted': 'Ջնջված է', 'sv.delErr': 'Չհաջողվեց ջնջել',
    'hr.daily': 'Ամեն օր', 'hr.line': '{days} · {from}–{to} · գրանցում յուրաքանչյուր {step} ր · միաժամանակ՝ {cap}', 'hr.none': 'Նշված չէ․ հաճախորդները տեսնում են ցանկացած ժամ 07:00-ից 21:00',
    'hr.title': 'Աշխատանքային ժամեր', 'hr.intro': 'Pawly-ում հաճախորդները կկարողանան գրանցվել միայն այս ժամերի ազատ ժամանակին։', 'hr.days': 'Աշխատանքային օրեր',
    'hr.from': 'Սկսած', 'hr.to': 'Մինչև', 'hr.step': 'Գրանցում յուրաքանչյուր, ր', 'hr.cap': 'Միաժամանակ հաճախորդներ',
    'hr.capHint': '«Միաժամանակ հաճախորդներ»՝ քանի բժիշկ կամ վարպետ է ընդունում նույն ժամին։',
    'hr.needDay': 'Նշեք առնվազն մեկ աշխատանքային օր', 'hr.badRange': '«Մինչև» ժամը պետք է ավելի ուշ լինի, քան «Սկսած»-ը', 'hr.saved': 'Աշխատանքային ժամերը պահպանված են', 'hr.saveErr': 'Չհաջողվեց պահպանել ժամերը',
    'pf.card': 'Քարտը Pawly-ում', 'pf.sub': 'Այսպես են ձեզ տեսնում տերերը Pawly → Սերվիս բաժնում։', 'pf.edit': 'Փոխել', 'pf.fill': 'Լրացնել քարտը',
    'pf.missing': 'Լրացված չէ՝ {list}', 'pf.hidden': 'Քարտը հիմա թաքցված է Pawly-ից։', 'pf.open': 'Դիտել Pawly-ում', 'pf.title': 'Ընկերության քարտ',
    'pf.logo': 'լոգո', 'pf.photo': 'լուսանկար', 'pf.address': 'հասցե', 'pf.phone': 'հեռախոս', 'pf.about': 'նկարագրություն',
    'pf.photoHint': 'մուտքը, սրահը կամ թիմը, ավելի լավ է՝ հորիզոնական', 'pf.pick': 'Ընտրել', 'pf.remove': 'Հեռացնել',
    'pf.name': 'Անվանում', 'pf.nameHint': 'փոխում է Pawly-ն, զանգահարեք, եթե պետք է ուղղել', 'pf.addressPh': 'Աբովյան 10, Երևան',
    'pf.aboutPh': 'Ինչով եք զբաղվում, բժիշկներ, սարքավորումներ, կայանատեղի…', 'pf.saved': 'Քարտը պահպանված է', 'pf.photoErr': 'Չհաջողվեց բացել նկարը',
    'hr.break': 'Ընդմիջում սկսած', 'hr.breakTo': 'Ընդմիջում մինչև', 'hr.noBreak': 'Առանց ընդմիջման', 'hr.breakLine': 'ընդմիջում {from}–{to}',
    'hr.breakBad': 'Ընդմիջումը պետք է լինի աշխատանքային ժամերի ներսում', 'off.card': 'Հանգստյան օրեր և արձակուրդ', 'off.none': 'Չկան․ հաճախորդները կարող են գրանցվել ցանկացած աշխատանքային օր։',
    'off.needHours': 'Նախ նշեք աշխատանքային ժամերը։', 'off.add': 'Ավելացնել', 'off.title': 'Հանգստյան օր կամ արձակուրդ',
    'off.intro': 'Այս օրերին հաճախորդները չեն կարողանա գրանցվել։ Արդեն եղած գրանցումները կմնան՝ տեղափոխեք կամ չեղարկեք դրանք։',
    'off.from': 'Սկսած', 'off.to': 'Մինչև (ներառյալ)', 'off.note': 'Պատճառ', 'off.notePh': 'Նոր տարի, վերանորոգում, արձակուրդ…', 'off.bad': '«Մինչև» ամսաթիվը չի կարող լինել «Սկսած» ամսաթվից շուտ',
    'off.clash': {one: 'Այս օրերին արդեն կա գրանցում ({n})՝ տեղափոխեք կամ չեղարկեք այն։', other: 'Այս օրերին արդեն կան գրանցումներ ({n})՝ տեղափոխեք կամ չեղարկեք դրանք։'},
    'off.today': 'Հանգստյան օր', 'off.dayNote': 'Հաճախորդները չեն կարող գրանցվել այս օրվա համար։',
    'tab.cl': 'Հաճախորդներ', 'st.no_show': 'Չեն եկել', 'dt.noShow': '✕ Չեն եկել', 'dt.cameAfter': '✓ Այնուամենայնիվ եկել են', 'ok.noShow': 'Նշված է՝ չեն եկել',
    'dt.note': 'Այցի նշում', 'dt.noteHint': 'տեսնում է միայն կլինիկան', 'dt.notePh': 'Ախտորոշում, նշանակումներ, ինչ է արվել, ինչին ուշադրություն դարձնել հաջորդ անգամ…',
    'dt.noteSave': 'Պահպանել նշումը', 'dt.noteSaved': 'Նշումը պահպանված է', 'dt.phoneBooking': 'գրանցված է հեռախոսով',
    'ad.btn': '+ Գրանցել', 'ad.title': 'Գրանցում հեռախոսով', 'ad.intro': 'Զանգահարած կամ ինքնուրույն եկած հաճախորդների համար։ Այս ժամը զբաղված կլինի նաև Pawly-ում։',
    'ad.name': 'Հաճախորդի անունը', 'ad.phone': 'Հեռախոս', 'ad.pet': 'Կենդանու անունը', 'ad.species': 'Տեսակ', 'ad.svc': 'Ծառայություն', 'ad.note': 'Մեկնաբանություն',
    'ad.noSvc': 'Նախ ավելացրեք ծառայություններ «Ծառայություններ» ներդիրում։', 'ad.ok': 'Հաճախորդը գրանցված է', 'ad.needTime': 'Ընտրեք ժամը',
    'cl.title': 'Հաճախորդներ', 'cl.sub': 'Բոլորը, ովքեր գրանցվել են ձեզ մոտ՝ Pawly-ով և հեռախոսով։', 'cl.search': 'Անուն, հեռախոս կամ կենդանու անուն',
    'th.client': 'Հաճախորդ', 'th.pets': 'Կենդանիներ', 'th.visits': 'Այցեր', 'th.last': 'Վերջին / մոտակա',
    'cl.missed': {one: '{n} բացակայություն', other: '{n} բացակայություն'}, 'cl.emptyT': 'Հաճախորդներ դեռ չկան', 'cl.emptyS': 'Կհայտնվեն առաջին գրանցումից հետո։',
    'cl.none': 'Ոչ ոք չգտնվեց', 'cl.again': 'Կրկին գրանցել', 'cl.phoneTag': 'հեռախոսով',
    'in.bar': 'Տեղադրեք Pawly Partner-ը հեռախոսում կամ համակարգչում․ այն կբացվի մեկ սեղմումով, ինչպես հավելվածը, և ծանուցումներն ավելի հուսալի կլինեն։', 'in.btn': 'Տեղադրել', 'in.later': 'Ոչ հիմա',
    'in.menu': 'Տեղադրել հավելվածը', 'in.iosTitle': 'Տեղադրում iPhone-ում', 'in.ios1': 'Բացեք Pawly Partner-ը Safari-ում։', 'in.ios2': 'Սեղմեք «Կիսվել» էկրանի ներքևում (քառակուսի՝ դեպի վեր սլաքով)։',
    'in.ios3': 'Ընտրեք «Ավելացնել հիմնական էկրանին» և սեղմեք «Ավելացնել»։', 'in.ok': 'Պարզ է', 'in.done': 'Pawly Partner-ը տեղադրված է',
    'tm.theme': 'Թեմա', 'tm.auto': 'Ավտո', 'tm.light': 'Բաց', 'tm.dark': 'Մուգ',
    'tab.stats': 'Վիճակագրություն', 'sx.sub': 'Հաշվվում է ձեր գրանցումներով՝ Pawly-ով և հեռախոսով։', 'sx.week': 'Շաբաթ', 'sx.month': 'Ամիս', 'sx.thisMonth': 'Այս ամիս',
    'sx.prev': 'Նախորդ', 'sx.next': 'Հաջորդ', 'sx.total': 'Գրանցումներ', 'sx.done': 'Կայացած այցեր', 'sx.revenue': 'Եկամուտ', 'sx.revenueHint': 'կայացած այցերից',
    'sx.lost': 'Չեղարկումներ և բացակայություններ', 'sx.newCl': 'Նոր հաճախորդներ', 'sx.phone': 'հեռախոսով՝ {n}', 'sx.vsWeek': '{d} նախորդ շաբաթվա համեմատ', 'sx.vsMonth': '{d} նախորդ ամսվա համեմատ', 'sx.same': 'ինչպես նախորդ շաբաթ', 'sx.sameM': 'ինչպես նախորդ ամիս',
    'sx.perDay': 'Գրանցումներն ըստ օրերի', 'sx.popular': 'Հայտնի ծառայություններ', 'th.count': 'Քանակ', 'th.rev': 'Եկամուտ', 'sx.cancel': 'Չեղարկումներ', 'sx.declined': 'Մերժել եք դուք',
    'sx.cancelled': 'Չեղարկված', 'sx.noShow': 'Չեն եկել', 'sx.ofTotal': 'գրանցումների {p}%', 'sx.staff': 'Ըստ աշխատակիցների', 'sx.emptyT': 'Այս ժամանակահատվածում գրանցումներ չկան',
    'sx.emptyS': 'Ընտրեք այլ ժամանակահատված։', 'sx.busiest': 'Ամենածանրաբեռնված ժամերը', 'sx.max': 'առավելագույնը՝ {n}',
    'stf.card': 'Աշխատակիցներ', 'stf.none': 'Դեռ ոչ ոք։ Ավելացրեք բժիշկներին կամ վարպետներին․ յուրաքանչյուրը կունենա իր օրացույցը, իսկ Pawly-ում հաճախորդները կկարողանան ընտրել մասնագետին։',
    'stf.add': 'Ավելացնել', 'stf.title': 'Աշխատակից', 'stf.newTitle': 'Նոր աշխատակից', 'stf.name': 'Անուն', 'stf.role': 'Պաշտոն', 'stf.rolePh': 'Օրինակ՝ անասնաբույժ',
    'stf.days': 'Աշխատանքային օրեր', 'stf.svc': 'Ինչ ծառայություններ է մատուցում', 'stf.allSvc': 'Բոլոր ծառայությունները', 'stf.vac': 'Արձակուրդ', 'stf.vacFrom': 'Սկսած', 'stf.vacTo': 'Մինչև', 'stf.vacHint': 'Թողեք դատարկ, եթե արձակուրդ չկա։',
    'stf.del': 'Հեռացնել', 'stf.delConfirm': 'Հեռացնե՞լ աշխատակցին։ Նրա գրանցումները կմնան, բայց առանց աշխատակցի։', 'stf.deleted': 'Աշխատակիցը հեռացված է',
    'stf.all': 'Բոլորը', 'stf.unassigned': 'Առանց աշխատակցի', 'stf.who': 'Մասնագետ', 'stf.noOne': '— նշանակված չէ —', 'stf.any': 'Ցանկացած ազատ',
    'stf.moved': 'Գրանցումը փոխանցվեց՝ {name}', 'stf.off': 'Այս օրը աշխատակիցը չի աշխատում։', 'stf.cap': 'ըստ աշխատակիցների ({n})',
    'stf.capHint': 'Երբ կան աշխատակիցներ, միաժամանակ ընդունում են այնքան հաճախորդ, որքան աշխատակից ազատ է։', 'stf.onVac': 'արձակուրդում է մինչև {d}',
    'stf.needName': 'Նշեք անունը', 'stf.needSvc': 'Ընտրեք գոնե մեկ ծառայություն', 'stf.dayAll': 'կլինիկայի բոլոր օրերը', 'stf.svcN': {one: '{n} ծառայություն', other: '{n} ծառայություն'},
    'hr.card': 'Աշխատանքային ժամեր', 'hr.change': 'Փոխել', 'hr.set': 'Նշել',

    pet: 'Կենդանի', moved: 'տեղափոխված', 'dot.title': 'Նոր է, դեռ չի բացվել',
    'rq.title': 'Նոր հայտեր', 'rq.sub': 'Սպասում են կլինիկայի պատասխանին։ Պատասխանեք որքան հնարավոր է շուտ․ հաճախորդը կարգավիճակը տեսնում է Pawly-ում։',
    'rq.emptyT': 'Բոլոր հայտերը մշակված են', 'rq.emptyS': 'Նորերը կհայտնվեն այստեղ անմիջապես՝ ձայնով։',
    'dy.prev': 'Նախորդ օր', 'dy.next': 'Հաջորդ օր', 'f.all': 'Բոլորը', 'f.new': 'Նոր', 'f.accepted': 'Հաստատված', 'f.completed': 'Կատարված',
    'dy.other': {one: '{n} նոր հայտ', other: '{n} նոր հայտ'}, 'dy.otherTail': 'այլ օրերի համար սպասում են պատասխանի', 'dy.open': 'Բացել →',
    'th.time': 'Ժամ', 'th.petSvc': 'Կենդանի և ծառայություն', 'th.owner': 'Տեր', 'th.status': 'Կարգավիճակ',
    'dy.emptyAll': 'Այս օրվա համար գրանցումներ չկան', 'dy.emptyF': 'Այս կարգավիճակով գրանցումներ չկան', 'dy.emptyS': 'Pawly-ի գրանցումներն այստեղ կհայտնվեն ինքնաշխատ։',
    'wk.prev': 'Նախորդ շաբաթ', 'wk.next': 'Հաջորդ շաբաթ', 'wk.this': 'Այս շաբաթ', 'wk.n': {one: '{n} գրանցում', other: '{n} գրանցում'},
    'sv.head': 'Ծառայություններ', 'sv.sub': 'Այս ծառայություններին տերերը գրանցվում են Pawly-ում։ Գներն ու տևողությունը տեսանելի են հաճախորդներին։', 'sv.add': '+ Ավելացնել ծառայություն',
    'sv.loading': 'Բեռնվում է…', 'th.svc': 'Ծառայություն', 'th.cat': 'Բաժին', 'th.dur': 'Տևողություն', 'th.price': 'Գին', 'sv.onRequest': 'ըստ հարցման',
    'sv.emptyT': 'Ծառայություններ դեռ չկան', 'sv.emptyS': 'Ավելացրեք ծառայություններ, և կլինիկան կհայտնվի Pawly-ում «Գրանցվել» կոճակով։',
    'dt.pickT': 'Ընտրեք գրանցում', 'dt.pickS': 'Այստեղ կլինեն կենդանու և տիրոջ տվյալները, ինչպես նաև պատասխանի կոճակները։',
    'dt.species': 'Տեսակ', 'dt.breed': 'Ցեղ', 'dt.sex': 'Սեռ', 'dt.age': 'Տարիք', 'dt.weight': 'Քաշ', 'dt.kg': 'կգ', 'dt.chip': 'Չիպ', 'dt.food': 'Սնունդ',
    'dt.allergy': 'Ալերգիա՝ {v}', 'dt.meds': 'Դեղեր՝ {v}',
    'dt.confirm': '✓ Հաստատել', 'dt.resched': '↻ Տեղափոխել', 'dt.decline': '✕ Մերժել', 'dt.done': '✓ Այցը կայացել է', 'dt.cancel': 'Չեղարկել',
    'dt.req': 'Հայտ՝ {ago}', 'dt.movedFrom': 'Տեղափոխված է․ նախկինում՝ {when}', 'dt.yourNote': 'Ձեր պատասխանը հաճախորդին', 'dt.ownerNote': 'Տիրոջ մեկնաբանությունը',
    'dt.traits': 'Առանձնահատկություններ․', 'dt.noProfile': 'Հաճախորդը կենդանու մանրամասն տվյալները չի լրացրել։', 'dt.owner': 'Տեր', 'dt.noPhone': 'Հեռախոսը նշված չէ',
    'dt.call': 'Զանգել', 'dt.hist': 'Այցերի պատմությունը ձեր կլինիկայում', 'dt.first': 'Առաջին այցը Pawly-ի միջոցով՝ {name}։',
    'sy.online': 'Առցանց', 'sy.updated': 'Թարմացվել է՝ {t}', 'sy.off': 'Կապ չկա', 'sy.rt': 'Նոր գրանցումները հայտնվում են ակնթարթորեն', 'sy.poll': 'Ցանկը թարմացվում է 20 վայրկյանը մեկ',
    'tab.day': 'Օր', 'tab.week': 'Շաբաթ', 'tab.req': 'Հայտեր', 'tab.svc': 'Ծառայություններ', loadingB: 'Բեռնում ենք գրանցումները…',
    'm.notif': 'Դիտարկիչի ծանուցումներ', 'm.out': 'Ելք', 'm.lang': 'Լեզու',
    'demo.bar': 'Դեմո ռեժիմ․ օրինակ գրանցումներ, պահվում են միայն այս սարքում։ Մի քանի վայրկյանից նոր գրանցում «կգա»։',
    'setup.bar': 'Որպեսզի գրանցում բաց չթողնեք, միացրեք ձայնը և ծանուցումները։', 'setup.on': 'Միացնել', 'setup.later': 'Ավելի ուշ',
    'lg.email': 'Էլ. փոստ', 'lg.pass': 'Գաղտնաբառ', 'lg.in': 'Մուտք', 'lg.forgot': 'Մոռացե՞լ եք գաղտնաբառը', 'lg.access': 'Մուտքը տրամադրում է Pawly-ի թիմը։ Ցանկանո՞ւմ եք միացնել ձեր կլինիկան։',
    'lg.demo': 'Դիտել դեմոն', 'lg.privacy': 'Գաղտնիություն', 'lg.needEmail': 'Մուտքագրեք էլ. փոստը, և մենք կուղարկենք նոր գաղտնաբառի հղումը։', 'lg.sent': 'Հղումով նամակն ուղարկված է՝ {email}',
    'na.title': 'Մուտք չկա', 'na.text': '{email} հաշիվը միացված չէ որպես գործընկեր։ Pawly Partner-ը կլինիկաների և սրահների համար է, որոնց միացրել է Pawly-ի թիմը։',
    'na.call': 'Միանալու համար զանգահարեք՝', 'na.openApp': 'Բացել Pawly հավելվածը'
  },

  en: {
    tagline: 'Workspace for vet clinics and grooming salons: client bookings from the Pawly app.',
    'd.today': 'Today', 'd.tomorrow': 'Tomorrow', 'd.yesterday': 'Yesterday',
    'u.min': '{n} min', 'u.h': '{h} h', 'u.hmin': '{h} h {m} min',
    'ago.now': 'just now', 'ago.min': '{n} min ago', 'ago.h': '{n} h ago',
    'age.lt1': 'under a month', 'age.m': '{n} mo', 'age.y': {one: '{n} yr', other: '{n} yrs'},
    'sp.dog': 'Dog', 'sp.cat': 'Cat', 'sp.bird': 'Bird', 'sp.rabbit': 'Rabbit', 'sp.fish': 'Fish', 'sp.reptile': 'Reptile', 'sp.rodent': 'Rodent', 'sp.other': 'Pet',
    'st.requested': 'New', 'st.accepted': 'Confirmed', 'st.declined': 'Declined', 'st.cancelled': 'Cancelled', 'st.completed': 'Done',
    'cat.vet': 'Vet', 'cat.grooming': 'Grooming', 'cat.hotel': 'Pet boarding', 'cat.training': 'Training', 'cat.visits': 'Home visit', 'cat.other': 'Other',
    'dr.1': 'No free time on this day', 'dr.2': 'We don’t offer this service', 'dr.3': 'We need to call you to clarify', 'dr.4': 'The clinic is closed on this day',
    dow: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
    'sex.Male': 'Male', 'sex.Female': 'Female',

    'err.notConfirmed': 'Email not confirmed. Open the email from Pawly.', 'err.badLogin': 'Wrong email or password.',
    'err.wait': 'Wait a minute and try again.', 'err.offline': 'No connection to the server. Retrying…', 'err.sessionEnded': 'Your sign-in has ended. Please sign in again.',
    'err.changed': 'This booking has already changed — the list is updated.', 'err.past': 'This date has already passed.', 'err.generic': 'Something went wrong. Check the internet and try again.',
    'client.fallback': 'Pawly client', 'demo.name': 'Demo clinic “Paw”',

    'alert.title': '● New booking ({n})', 'alert.notif': 'New booking in Pawly', 'alert.new': 'New booking:',
    'ok.confirmed': 'Booking confirmed. The client will see it in Pawly.', 'ok.completed': 'Visit marked as done.',
    'sound.on': 'Alert sound on', 'sound.off': 'Sound off', 'sound.onTitle': 'Sound on', 'sound.offTitle': 'Sound off',
    'notif.unsupported': 'This browser doesn’t support notifications', 'notif.on': 'Done: new booking alerts are on',
    'notif.denied': 'Notifications are blocked in the browser. The sound and the blinking tab still work.',

    cancel: 'Cancel', back: 'Back', save: 'Save', del: 'Delete', optional: '(optional)', open: 'Open', close: 'Close', hide: 'Hide', saved: 'Saved',
    'rs.title': 'Reschedule booking', 'rs.now': 'now:', 'rs.date': 'New date', 'rs.time': 'Time', 'rs.note': 'Note for the client',
    'rs.notePh': 'For example: the vet is in surgery at that time', 'rs.hint': 'The client will see the new time in Pawly. If it doesn’t suit them, they will cancel.',
    'rs.btn': 'Reschedule', 'rs.busy': 'Already booked', 'rs.same': 'Choose another date or time', 'rs.ok': 'Moved to {when}. The client will see it in Pawly.',
    'dc.cancelTitle': 'Cancel booking', 'dc.declineTitle': 'Decline booking', 'dc.reason': 'Reason — the client will see it', 'dc.other': 'Other',
    'dc.note': 'Note', 'dc.notePh': 'For example: we can see you on Thursday after 14:00',
    'dc.hint': 'Better offer another time with “Reschedule” — that way you keep the client.', 'dc.cancelBtn': 'Cancel booking', 'dc.declineBtn': 'Decline',
    'dc.needReason': 'Give a reason', 'dc.cancelled': 'Booking cancelled. The client will see the reason.', 'dc.declined': 'Declined. The client will see the reason.',
    'sv.title': 'Service', 'sv.new': 'New service', 'sv.name': 'Name', 'sv.namePh': 'For example: General check-up', 'sv.cat': 'Section', 'sv.dur': 'Duration',
    'sv.price': 'Price, ֏', 'sv.priceHint': '(empty = “price on request”)', 'sv.saveErr': 'Couldn’t save',
    'sv.delConfirm': 'Delete this service? Existing bookings will stay.', 'sv.deleted': 'Deleted', 'sv.delErr': 'Couldn’t delete',
    'hr.daily': 'Every day', 'hr.line': '{days} · {from}–{to} · a booking every {step} min · at once: {cap}', 'hr.none': 'Not set: clients see any time from 07:00 to 21:00',
    'hr.title': 'Opening hours', 'hr.intro': 'Clients in Pawly can book only free time within these hours.', 'hr.days': 'Working days',
    'hr.from': 'From', 'hr.to': 'To', 'hr.step': 'A booking every, min', 'hr.cap': 'Clients at once',
    'hr.capHint': '“Clients at once” is how many vets or groomers see clients at the same time.',
    'hr.needDay': 'Tick at least one working day', 'hr.badRange': '“To” must be later than “From”', 'hr.saved': 'Opening hours saved', 'hr.saveErr': 'Couldn’t save the hours',
    'pf.card': 'Your card in Pawly', 'pf.sub': 'This is how pet owners see you in Pawly → Services.', 'pf.edit': 'Edit', 'pf.fill': 'Fill in the card',
    'pf.missing': 'Missing: {list}', 'pf.hidden': 'The card is hidden from Pawly right now.', 'pf.open': 'View in Pawly', 'pf.title': 'Company card',
    'pf.logo': 'logo', 'pf.photo': 'photo', 'pf.address': 'address', 'pf.phone': 'phone', 'pf.about': 'description',
    'pf.photoHint': 'entrance, room or team, landscape works best', 'pf.pick': 'Choose', 'pf.remove': 'Remove',
    'pf.name': 'Name', 'pf.nameHint': 'Pawly changes it, call us if it needs fixing', 'pf.addressPh': '10 Abovyan St, Yerevan',
    'pf.aboutPh': 'What you do, vets, equipment, parking…', 'pf.saved': 'Card saved', 'pf.photoErr': 'Could not open the picture',
    'hr.break': 'Break from', 'hr.breakTo': 'Break until', 'hr.noBreak': 'No break', 'hr.breakLine': 'break {from}–{to}',
    'hr.breakBad': 'The break must be inside working hours', 'off.card': 'Days off and holidays', 'off.none': 'None: clients can book any working day.',
    'off.needHours': 'Set your opening hours first.', 'off.add': 'Add', 'off.title': 'Day off or holiday',
    'off.intro': 'Clients can’t book on these days. Existing bookings stay: move or cancel them.',
    'off.from': 'From', 'off.to': 'To (inclusive)', 'off.note': 'Reason', 'off.notePh': 'New Year, renovation, holiday…', 'off.bad': 'The end date can’t be before the start date',
    'off.clash': {one: 'There is already {n} booking on these days: move or cancel it.', other: 'There are already {n} bookings on these days: move or cancel them.'},
    'off.today': 'Day off', 'off.dayNote': 'Clients can’t book this day.',
    'tab.cl': 'Clients', 'st.no_show': 'No-show', 'dt.noShow': '✕ No-show', 'dt.cameAfter': '✓ They came after all', 'ok.noShow': 'Marked as no-show',
    'dt.note': 'Visit note', 'dt.noteHint': 'only your clinic sees it', 'dt.notePh': 'Diagnosis, treatment, what was done, what to watch next time…',
    'dt.noteSave': 'Save note', 'dt.noteSaved': 'Note saved', 'dt.phoneBooking': 'booked by phone',
    'ad.btn': '+ New booking', 'ad.title': 'Booking by phone', 'ad.intro': 'For clients who called or walked in. The time becomes busy in Pawly too.',
    'ad.name': 'Client name', 'ad.phone': 'Phone', 'ad.pet': 'Pet name', 'ad.species': 'Species', 'ad.svc': 'Service', 'ad.note': 'Comment',
    'ad.noSvc': 'Add services in the Services tab first.', 'ad.ok': 'Client booked', 'ad.needTime': 'Choose a time',
    'cl.title': 'Clients', 'cl.sub': 'Everyone who booked with you: through Pawly and by phone.', 'cl.search': 'Name, phone or pet',
    'th.client': 'Client', 'th.pets': 'Pets', 'th.visits': 'Visits', 'th.last': 'Last / next',
    'cl.missed': {one: '{n} no-show', other: '{n} no-shows'}, 'cl.emptyT': 'No clients yet', 'cl.emptyS': 'They appear after the first booking.',
    'cl.none': 'Nobody found', 'cl.again': 'Book again', 'cl.phoneTag': 'by phone',
    'in.bar': 'Install Pawly Partner on your phone or computer: it opens in one tap like an app, and notifications are more reliable.', 'in.btn': 'Install', 'in.later': 'Not now',
    'in.menu': 'Install the app', 'in.iosTitle': 'Install on iPhone', 'in.ios1': 'Open Pawly Partner in Safari.', 'in.ios2': 'Tap Share at the bottom of the screen (the square with an arrow up).',
    'in.ios3': 'Choose “Add to Home Screen” and tap Add.', 'in.ok': 'Got it', 'in.done': 'Pawly Partner installed',
    'tm.theme': 'Theme', 'tm.auto': 'Auto', 'tm.light': 'Light', 'tm.dark': 'Dark',
    'tab.stats': 'Stats', 'sx.sub': 'Counted from your bookings: through Pawly and by phone.', 'sx.week': 'Week', 'sx.month': 'Month', 'sx.thisMonth': 'This month',
    'sx.prev': 'Back', 'sx.next': 'Forward', 'sx.total': 'Bookings', 'sx.done': 'Visits done', 'sx.revenue': 'Revenue', 'sx.revenueHint': 'from completed visits',
    'sx.lost': 'Cancellations and no-shows', 'sx.newCl': 'New clients', 'sx.phone': 'by phone: {n}', 'sx.vsWeek': '{d} vs last week', 'sx.vsMonth': '{d} vs last month', 'sx.same': 'same as last week', 'sx.sameM': 'same as last month',
    'sx.perDay': 'Bookings per day', 'sx.popular': 'Popular services', 'th.count': 'Bookings', 'th.rev': 'Revenue', 'sx.cancel': 'Cancellations', 'sx.declined': 'Declined by you',
    'sx.cancelled': 'Cancelled', 'sx.noShow': 'No-show', 'sx.ofTotal': '{p}% of bookings', 'sx.staff': 'By staff', 'sx.emptyT': 'No bookings in this period',
    'sx.emptyS': 'Pick another period.', 'sx.busiest': 'Busiest hours', 'sx.max': 'max {n}',
    'stf.card': 'Staff', 'stf.none': 'No one yet. Add your vets or groomers: each gets their own calendar, and clients in Pawly can pick who they see.',
    'stf.add': 'Add', 'stf.title': 'Staff member', 'stf.newTitle': 'New staff member', 'stf.name': 'Name', 'stf.role': 'Role', 'stf.rolePh': 'For example, vet',
    'stf.days': 'Working days', 'stf.svc': 'Services they do', 'stf.allSvc': 'All services', 'stf.vac': 'Vacation', 'stf.vacFrom': 'From', 'stf.vacTo': 'To', 'stf.vacHint': 'Leave empty if there is no vacation.',
    'stf.del': 'Delete', 'stf.delConfirm': 'Delete this staff member? Their bookings stay, without a staff member.', 'stf.deleted': 'Staff member deleted',
    'stf.all': 'All', 'stf.unassigned': 'Unassigned', 'stf.who': 'Specialist', 'stf.noOne': '— not assigned —', 'stf.any': 'Anyone free',
    'stf.moved': 'Booking moved to {name}', 'stf.off': 'This staff member does not work that day.', 'stf.cap': 'by staff ({n})',
    'stf.capHint': 'With staff added, as many clients can come at once as there are free staff members.', 'stf.onVac': 'on vacation until {d}',
    'stf.needName': 'Enter a name', 'stf.needSvc': 'Pick at least one service', 'stf.dayAll': 'all clinic days', 'stf.svcN': {one: '{n} service', other: '{n} services'},
    'hr.card': 'Opening hours', 'hr.change': 'Change', 'hr.set': 'Set',

    pet: 'Pet', moved: 'moved', 'dot.title': 'New, not opened yet',
    'rq.title': 'New requests', 'rq.sub': 'Waiting for the clinic’s answer. Reply as soon as you can — the client sees the status in Pawly.',
    'rq.emptyT': 'All requests answered', 'rq.emptyS': 'New ones will show up here at once, with a sound.',
    'dy.prev': 'Previous day', 'dy.next': 'Next day', 'f.all': 'All', 'f.new': 'New', 'f.accepted': 'Confirmed', 'f.completed': 'Done',
    'dy.other': {one: '{n} new request', other: '{n} new requests'}, 'dy.otherTail': 'for other days waiting for an answer', 'dy.open': 'Open →',
    'th.time': 'Time', 'th.petSvc': 'Pet and service', 'th.owner': 'Owner', 'th.status': 'Status',
    'dy.emptyAll': 'No bookings on this day', 'dy.emptyF': 'No bookings with this status', 'dy.emptyS': 'Bookings from Pawly will appear here automatically.',
    'wk.prev': 'Previous week', 'wk.next': 'Next week', 'wk.this': 'This week', 'wk.n': {one: '{n} booking', other: '{n} bookings'},
    'sv.head': 'Services', 'sv.sub': 'Pet owners book these services in Pawly. Clients see the prices and durations.', 'sv.add': '+ Add service',
    'sv.loading': 'Loading…', 'th.svc': 'Service', 'th.cat': 'Section', 'th.dur': 'Duration', 'th.price': 'Price', 'sv.onRequest': 'on request',
    'sv.emptyT': 'No services yet', 'sv.emptyS': 'Add services and the clinic will appear in Pawly with a “Book” button.',
    'dt.pickT': 'Choose a booking', 'dt.pickS': 'The pet’s and owner’s details and the answer buttons will be here.',
    'dt.species': 'Species', 'dt.breed': 'Breed', 'dt.sex': 'Sex', 'dt.age': 'Age', 'dt.weight': 'Weight', 'dt.kg': 'kg', 'dt.chip': 'Microchip', 'dt.food': 'Food',
    'dt.allergy': 'Allergy: {v}', 'dt.meds': 'Medication: {v}',
    'dt.confirm': '✓ Confirm', 'dt.resched': '↻ Reschedule', 'dt.decline': '✕ Decline', 'dt.done': '✓ Visit done', 'dt.cancel': 'Cancel',
    'dt.req': 'Requested {ago}', 'dt.movedFrom': 'Moved from {when}', 'dt.yourNote': 'Your reply to the client', 'dt.ownerNote': 'Owner’s note',
    'dt.traits': 'Notes:', 'dt.noProfile': 'The client hasn’t filled in the pet’s profile.', 'dt.owner': 'Owner', 'dt.noPhone': 'No phone number',
    'dt.call': 'Call', 'dt.hist': 'Visits to your clinic', 'dt.first': 'First visit through Pawly: {name}.',
    'sy.online': 'Online', 'sy.updated': 'Updated {t}', 'sy.off': 'Offline', 'sy.rt': 'New bookings appear instantly', 'sy.poll': 'The list refreshes every 20 seconds',
    'tab.day': 'Day', 'tab.week': 'Week', 'tab.req': 'Requests', 'tab.svc': 'Services', loadingB: 'Loading bookings…',
    'm.notif': 'Browser notifications', 'm.out': 'Sign out', 'm.lang': 'Language',
    'demo.bar': 'Demo mode: sample bookings, stored only on this device. A new booking will “arrive” in a few seconds.',
    'setup.bar': 'To never miss a booking, turn on the sound and notifications.', 'setup.on': 'Turn on', 'setup.later': 'Later',
    'lg.email': 'Email', 'lg.pass': 'Password', 'lg.in': 'Sign in', 'lg.forgot': 'Forgot password?', 'lg.access': 'Access is given by the Pawly team. Want to add your clinic?',
    'lg.demo': 'See the demo', 'lg.privacy': 'Privacy', 'lg.needEmail': 'Enter your email and we’ll send a link for a new password.', 'lg.sent': 'Email with a link sent to {email}',
    'na.title': 'No access', 'na.text': 'The account {email} is not connected as a partner. Pawly Partner is for clinics and salons added by the Pawly team.',
    'na.call': 'To join, call:', 'na.openApp': 'Open the Pawly app'
  }
};

/* Demo data in each language (the demo clinic, its clients and their pets). */
const PL_DEMO = {
  ru: {
    staff: [['Ани Мартиросян','Ветеринар'],['Гаяне Петросян','Грумер']],
    clients: ['Анна Петросян','Давид Саргсян','Мария Акопян','Арам Григорян','Елена Ованнисян','Тигран Манукян','Нарине Арутюнян','Лилит Карапетян'],
    pets: [['Луна','Золотистый ретривер','Курица','Боится фена'],['Мило','Табби','','Кастрирован'],['Бублик','Мопс','','Храпит, одышка при жаре'],['Симба','Мейн-кун'],['Рокки','Джек-рассел-терьер'],['Ника','Карликовый'],['Тоша','Шпиц','Говядина'],['Персик','Британская короткошёрстная','','Нервничает в переноске']],
    svc: ['Осмотр терапевта','Вакцинация (комплексная)','Комплексный груминг','Стрижка когтей','УЗИ брюшной полости','Чипирование'],
    c1: 'Вторая прививка по графику', c2: 'Кашляет третий день, ест хорошо', c3: 'Первый визит, не ест второй день', c4: 'Плохо ест, вялая со вчерашнего дня',
    moved: 'Перенесли на 12:00 — в 11:00 занят мастер.'
  },
  hy: {
    staff: [['Անի Մարտիրոսյան','Անասնաբույժ'],['Գայանե Պետրոսյան','Գրումեր']],
    clients: ['Աննա Պետրոսյան','Դավիթ Սարգսյան','Մարիա Հակոբյան','Արամ Գրիգորյան','Ելենա Հովհաննիսյան','Տիգրան Մանուկյան','Նարինե Հարությունյան','Լիլիթ Կարապետյան'],
    pets: [['Լունա','Ոսկեգույն ռետրիվեր','Հավի միս','Վախենում է ֆենից'],['Միլո','Թաբի','','Ամորձատված է'],['Բուբլիկ','Մոպս','','Խռմփացնում է, շոգին՝ հևոց'],['Սիմբա','Մեյն-քուն'],['Ռոքի','Ջեք-ռասել-տերիեր'],['Նիկա','Թզուկ'],['Տոշա','Շպից','Տավարի միս'],['Դեղձիկ','Բրիտանական կարճամազ','','Նյարդայնանում է տեղափոխման պայուսակում']],
    svc: ['Թերապևտի զննում','Պատվաստում (համալիր)','Համալիր գրումինգ','Եղունգների կտրում','Որովայնի ՈւՁՀ','Չիպավորում'],
    c1: 'Երկրորդ պատվաստումը՝ ըստ ժամանակացույցի', c2: 'Երրորդ օրն է հազում, լավ է ուտում', c3: 'Առաջին այցն է, երկրորդ օրն է չի ուտում', c4: 'Վատ է ուտում, երեկվանից թուլացած է',
    moved: 'Տեղափոխեցինք 12:00․ 11:00-ին վարպետը զբաղված է։'
  },
  en: {
    staff: [['Ani Martirosyan','Vet'],['Gayane Petrosyan','Groomer']],
    clients: ['Anna Petrosyan','David Sargsyan','Maria Hakobyan','Aram Grigoryan','Elena Hovhannisyan','Tigran Manukyan','Narine Harutyunyan','Lilit Karapetyan'],
    pets: [['Luna','Golden Retriever','Chicken','Scared of the hair dryer'],['Milo','Tabby','','Neutered'],['Bublik','Pug','','Snores, short of breath in the heat'],['Simba','Maine Coon'],['Rocky','Jack Russell Terrier'],['Nika','Dwarf'],['Tosha','Pomeranian','Beef'],['Peach','British Shorthair','','Nervous in the carrier']],
    svc: ['General check-up','Vaccination (combined)','Full grooming','Nail trim','Abdominal ultrasound','Microchipping'],
    c1: 'Second shot, as scheduled', c2: 'Coughing for three days, eating well', c3: 'First visit, not eating for two days', c4: 'Eating poorly, sluggish since yesterday',
    moved: 'Moved to 12:00 — the groomer is busy at 11:00.'
  }
};

/* ---------- language choice ---------- */
let LANG = (() => {
  const ok = l => l && PL[l] ? l : null;
  try { const p = JSON.parse(localStorage.getItem('pawly-partner-prefs')); if(ok(p?.lang)) return p.lang; } catch(e){}
  try { const s = JSON.parse(localStorage.getItem('pawly-v1')); if(ok(s?.settings?.lang)) return s.settings.lang; } catch(e){}   // the Pawly app on this device
  for(const l of navigator.languages || [navigator.language || '']){ const b = ok(String(l).slice(0, 2).toLowerCase()); if(b) return b; }
  return 'ru';
})();
document.documentElement.lang = LANG;
const locale = () => PL_LOCALE[LANG];

function pluralCat(n){
  if(LANG !== 'ru') return n === 1 ? 'one' : 'other';
  const m = n % 10, h = n % 100;
  return m === 1 && h !== 11 ? 'one' : m >= 2 && m <= 4 && (h < 12 || h > 14) ? 'few' : 'many';
}
/** Translate `key`, filling {placeholders} from `p`; picks the plural form by p.n. Missing keys fall back to Russian. */
function t(key, p = {}){
  let v = PL[LANG][key] ?? PL.ru[key] ?? String(key).replace(/[<>&"']/g, '');   // an unknown key is shown as is: never as HTML
  if(v && typeof v === 'object' && !Array.isArray(v)) v = v[pluralCat(p.n ?? 0)] ?? v.other;
  return Array.isArray(v) ? v : String(v).replace(/\{(\w+)\}/g, (_, k) => p[k] ?? '');
}

/* ---------- dates ---------- */
const HY_DATE = {
  m: ['հունվարի','փետրվարի','մարտի','ապրիլի','մայիսի','հունիսի','հուլիսի','օգոստոսի','սեպտեմբերի','հոկտեմբերի','նոյեմբերի','դեկտեմբերի'],
  mn: ['հունվար','փետրվար','մարտ','ապրիլ','մայիս','հունիս','հուլիս','օգոստոս','սեպտեմբեր','հոկտեմբեր','նոյեմբեր','դեկտեմբեր'],
  ms: ['հնվ','փտվ','մրտ','ապր','մյս','հնս','հլս','օգս','սեպ','հոկ','նոյ','դեկ'],
  wd: ['կիրակի','երկուշաբթի','երեքշաբթի','չորեքշաբթի','հինգշաբթի','ուրբաթ','շաբաթ'],
  ws: ['կիր','երկ','երք','չրք','հնգ','ուրբ','շբթ']
};
/** Like toLocaleDateString(o) for weekday / day / month / year; Armenian is built by hand. */
function fmtDate(d, o = {}){
  if(LANG !== 'hy') return d.toLocaleDateString(locale(), o);
  const H = HY_DATE, wd = o.weekday ? (o.weekday === 'long' ? H.wd : H.ws)[d.getDay()] : '';
  if(!o.day && !o.month) return wd;
  if(!o.day) return `${H.mn[d.getMonth()]}${o.year ? ` ${d.getFullYear()} թ.` : ''}`;   // a month on its own: «դեկտեմբեր 2026 թ.»
  const date = o.month === 'long' ? `${H.m[d.getMonth()]} ${d.getDate()}` : `${d.getDate()} ${H.ms[d.getMonth()]}`;
  return [wd, date + (o.year ? `, ${d.getFullYear()} թ.` : '')].filter(Boolean).join(', ');
}
const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
