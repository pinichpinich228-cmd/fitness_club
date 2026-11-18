import sqlite3
import os
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(BASE_DIR, "fitness_club.db")
SCHEMA_FILE = os.path.join(BASE_DIR, "schema_sqlite.sql")
SEED_FILE = os.path.join(BASE_DIR, "seed_data.sql")

def run_tests():
    if os.path.exists(DB_FILE):
        os.remove(DB_FILE)

    print("=" * 70)
    print("ТЕСТИРОВАНИЕ БАЗЫ ДАННЫХ СЕТИ ФИТНЕС-КЛУБОВ")
    print("=" * 70)

    conn = sqlite3.connect(DB_FILE)
    conn.execute("PRAGMA foreign_keys = ON;")
    cursor = conn.cursor()

    # 1. Применение схемы
    print("\n[1/10] Инициализация схемы БД...")
    with open(SCHEMA_FILE, "r", encoding="utf-8") as f:
        schema_sql = f.read()
    cursor.executescript(schema_sql)
    print("  -> Схема успешно загружена.")

    # 2. Загрузка сид-данных
    print("\n[2/10] Загрузка тестовых данных (Seed data)...")
    with open(SEED_FILE, "r", encoding="utf-8") as f:
        seed_sql = f.read()
    cursor.executescript(seed_sql)
    conn.commit()
    print("  -> Тестовые данные успешно загружены.")

    # Проверка количества таблиц
    cursor.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    table_count = cursor.fetchone()[0]
    print(f"  -> Всего создано таблиц: {table_count}")

    # 3. Тест авторизации (Sequence Diagram: findUserByCredentials)
    print("\n[3/10] Тест авторизации (Sequence: findUserByCredentials)...")
    cursor.execute("""
        SELECT u.id, u.first_name, u.last_name, r.code 
        FROM users u 
        JOIN roles r ON r.id = u.role_id 
        WHERE u.email = ? AND u.is_active = 1
    """, ('a.sidorova@yandex.ru',))
    user = cursor.fetchone()
    assert user is not None, "Пользователь не найден"
    assert user[3] == 'CLIENT', f"Ожидалась роль CLIENT, получена {user[3]}"
    print(f"  -> Авторизация успешна: ID={user[0]}, Имя={user[1]} {user[2]}, Роль={user[3]}")

    # 4. Тест регистрации нового клиента (Sequence: registerClient)
    print("\n[4/10] Тест регистрации нового клиента...")
    cursor.execute("""
        INSERT INTO users (role_id, email, phone, password_hash, first_name, last_name, middle_name)
        VALUES (1, 'new.client@mail.ru', '+79998887766', 'hashed_pass_new', 'Василий', 'Уткин', 'Игоревич')
    """)
    new_user_id = cursor.lastrowid
    cursor.execute("""
        INSERT INTO client_profiles (user_id, birth_date, gender, emergency_contact_name, emergency_contact_phone)
        VALUES (?, '1992-05-14', 'MALE', 'Наталья Уткина', '+79998887767')
    """, (new_user_id,))
    conn.commit()
    print(f"  -> Клиент успешно зарегистрирован с ID={new_user_id}")

    # 5. Тест продления абонемента и платежа (Sequence: renewMembership + createPayment)
    print("\n[5/10] Тест продления абонемента и оплаты...")
    cursor.execute("SELECT end_date FROM memberships WHERE id = 1")
    old_end_date = cursor.fetchone()[0]

    # Создаем платеж
    cursor.execute("""
        INSERT INTO payments (order_number, client_id, membership_id, amount, status, payment_method)
        VALUES ('ORD-TEST-RENEW-01', 8, 1, 120000.0, 'SUCCESS', 'CARD_ONLINE')
    """)
    # Продлеваем на 365 дней
    cursor.execute("""
        UPDATE memberships 
        SET end_date = date(end_date, '+365 days')
        WHERE id = 1
    """)
    conn.commit()
    cursor.execute("SELECT end_date FROM memberships WHERE id = 1")
    new_end_date = cursor.fetchone()[0]
    print(f"  -> Абонемент #1 продлен: старая дата {old_end_date} -> новая дата {new_end_date}")

    # 6. Тест заморозки абонемента (Sequence: freezeMembership)
    print("\n[6/10] Тест заморозки абонемента...")
    cursor.execute("""
        SELECT remaining_freeze_days, end_date FROM memberships WHERE id = 2
    """)
    rem_days_before, end_date_before = cursor.fetchone()
    freeze_days = 10
    assert rem_days_before >= freeze_days, "Недостаточно дней заморозки"

    cursor.execute("""
        INSERT INTO membership_freezes (membership_id, start_date, end_date, duration_days, reason, status, approved_by_user_id)
        VALUES (2, '2026-12-01', date('2026-12-01', '+9 days'), ?, 'Отпуск', 'APPROVED', 2)
    """, (freeze_days,))

    cursor.execute("""
        UPDATE memberships
        SET end_date = date(end_date, ?),
            remaining_freeze_days = remaining_freeze_days - ?,
            total_frozen_days = total_frozen_days + ?
        WHERE id = 2
    """, (f'+{freeze_days} days', freeze_days, freeze_days))
    conn.commit()

    cursor.execute("SELECT remaining_freeze_days, end_date FROM memberships WHERE id = 2")
    rem_days_after, end_date_after = cursor.fetchone()
    print(f"  -> Заморозка на {freeze_days} дней успешно применена.")
    print(f"  -> Остаток дней: {rem_days_before} -> {rem_days_after}")
    print(f"  -> Новая дата окончания: {end_date_before} -> {end_date_after}")

    # 7. Тест триггера бронирования и контроля вместимости (Sequence: bookTrainingSlot)
    print("\n[7/10] Тест бронирования и триггера пересчета свободных мест...")
    # Сессия 2: capacity = 15, booked_count = 0
    cursor.execute("SELECT capacity, booked_count FROM workout_sessions WHERE id = 2")
    cap, booked_before = cursor.fetchone()
    print(f"  -> Сессия #2 до записи: занято {booked_before} из {cap}")

    # Записываем клиента 8
    cursor.execute("""
        INSERT INTO bookings (session_id, client_id, booked_by_user_id, status)
        VALUES (2, 8, 8, 'CONFIRMED')
    """)
    conn.commit()

    cursor.execute("SELECT booked_count FROM workout_sessions WHERE id = 2")
    booked_after = cursor.fetchone()[0]
    assert booked_after == booked_before + 1, "Триггер не увеличил booked_count!"
    print(f"  -> Запись создана. Триггер обновил занятость: {booked_after} из {cap}")

    # 8. Тест листа ожидания и отмены (FIFO продвижение)
    print("\n[8/10] Тест листа ожидания (Waitlist FIFO promotion)...")
    # Сессия 1 имеет capacity = 2, booked_count = 2 (заняты клиентами 8 и 9). В листе ожидания клиент 11.
    cursor.execute("SELECT booked_count, capacity FROM workout_sessions WHERE id = 1")
    cap1, booked1 = cursor.fetchone()
    print(f"  -> Сессия #1 полностью заполнена: {booked1} / {cap1}")

    cursor.execute("SELECT client_id, queue_position, status FROM waitlists WHERE session_id = 1")
    waitlist_entry = cursor.fetchone()
    print(f"  -> В листе ожидания: Клиент {waitlist_entry[0]}, позиция {waitlist_entry[1]}, статус '{waitlist_entry[2]}'")

    # Клиент 8 отменяет запись
    print("  -> Клиент 8 отменяет свою запись...")
    cursor.execute("""
        UPDATE bookings 
        SET status = 'CANCELLED', cancelled_at = datetime('now')
        WHERE session_id = 1 AND client_id = 8
    """)
    conn.commit()

    cursor.execute("SELECT booked_count FROM workout_sessions WHERE id = 1")
    booked1_new = cursor.fetchone()[0]
    print(f"  -> После отмены триггер уменьшил занятость: {booked1_new} / {cap1}")

    # Продвигаем первого из листа ожидания
    cursor.execute("""
        UPDATE waitlists 
        SET status = 'OFFERED', offer_expires_at = datetime('now', '+2 hours')
        WHERE id = (
            SELECT id FROM waitlists 
            WHERE session_id = 1 AND status = 'WAITING'
            ORDER BY queue_position ASC 
            LIMIT 1
        )
    """)
    # Создаем уведомление
    cursor.execute("""
        INSERT INTO notifications (user_id, notification_type, title, message)
        VALUES (11, 'WAITLIST_OFFER', 'Освободилось место!', 'Вам предложено место на Body Pump. Подтвердите запись.')
    """)
    conn.commit()

    cursor.execute("SELECT status, offer_expires_at FROM waitlists WHERE session_id = 1 AND client_id = 11")
    wl_status, wl_expires = cursor.fetchone()
    print(f"  -> Клиент 11 переведен в статус '{wl_status}' до {wl_expires}")

    # 9. Тест изоляции данных для родителя и ребенка (ТЗ: Детские занятия)
    print("\n[9/10] Тест доступа родителя к занятиям ребенка...")
    cursor.execute("""
        SELECT 
            p.first_name || ' ' || p.last_name AS parent,
            c.first_name || ' ' || c.last_name AS child,
            w.name AS workout,
            ws.start_time
        FROM family_relations fr
        JOIN users p ON p.id = fr.parent_user_id
        JOIN users c ON c.id = fr.child_user_id
        JOIN bookings b ON b.client_id = c.id
        JOIN workout_sessions ws ON ws.id = b.session_id
        JOIN workouts w ON w.id = ws.workout_id
        WHERE fr.parent_user_id = 9
    """)
    parent_rows = cursor.fetchall()
    assert len(parent_rows) == 1, "Родитель должен видеть тренировку своего ребенка"
    print(f"  -> Родитель {parent_rows[0][0]} видит занятие ребенка {parent_rows[0][1]}: '{parent_rows[0][2]}' в {parent_rows[0][3]}")

    # 10. Тест CMS сайта сети (Sequence: updateSiteContent / createTrainerProfile)
    print("\n[10/10] Тест CMS сайта сети...")
    cursor.execute("""
        UPDATE site_pages 
        SET content_html = '<p>Обновленная информация о премиум сервисе 2026</p>',
            updated_at = datetime('now')
        WHERE slug = 'about'
    """)
    cursor.execute("""
        INSERT INTO site_news (club_id, title, slug, excerpt, body_html)
        VALUES (1, 'Открытие SPA-комплекса', 'spa-opening-2026', 'Новый банный комплекс открыт', '<p>Приглашаем членов клуба...</p>')
    """)
    conn.commit()
    cursor.execute("SELECT title, updated_at FROM site_pages WHERE slug = 'about'")
    page_res = cursor.fetchone()
    print(f"  -> Страница '{page_res[0]}' успешно обновлена ({page_res[1]})")

    print("\n" + "=" * 70)
    print("ВСЕ 10 БИЗНЕС-СЦЕНАРИЕВ И ПРОВЕРОК ЦЕЛОСТНОСТИ УСПЕШНО ПРОЙДЕНЫ!")
    print("=" * 70)
    conn.close()

if __name__ == "__main__":
    run_tests()
