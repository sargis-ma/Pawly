# Тесты Pawly

Тесты ничего не трогают в настоящей базе Supabase и не ходят в интернет.

## 1. Безопасность базы (`tests/sql`)
Собирает копию базы из настоящих файлов `supabase/*.sql` в локальном PostgreSQL
(в порядке из SUPABASE.md) и проверяет от лица разных людей: аноним, хозяин, чужой хозяин,
клиника, чужая клиника — кто что видит и что может сделать.

    pip install psycopg2-binary
    bash tests/sql/run.sh

Нужен локальный PostgreSQL (`sudo apt install postgresql`). FAIL = дыра, которую надо закрыть.

## 2. Приложение на экране iPhone (`tests/e2e`)
Открывает Pawly в демо-режиме в Chromium с размером iPhone 13 / iPhone SE / iPad и проходит
сценарии: первый запуск, добавить питомца, напоминание, регистрация, запись к мастеру,
ответ мастера на Главной, корзина и заказ, Pawly Partner — подтверждение записи, переводы.

    npm i -D playwright && npx playwright install chromium
    node tests/e2e/smoke.js

Скриншоты — в `tests/e2e/out/`.
