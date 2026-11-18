import sys
import os

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

# Добавляем путь backend в sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def run_api_tests():
    print("=" * 70)
    print("ТЕСТИРОВАНИЕ REST API FASTAPI ДЛЯ СЕТИ ФИТНЕС-КЛУБОВ")
    print("=" * 70)

    # 1. Healthcheck
    print("\n[1/7] Проверка доступности API (/health)...")
    res = client.get("/health")
    assert res.status_code == 200, f"Ошибка health: {res.text}"
    print("  -> Сервер доступен, статус: OK")

    # 2. Авторизация администратора
    print("\n[2/7] Тест входа в систему администратора (POST /api/v1/auth/login-json)...")
    login_res = client.post("/api/v1/auth/login-json", json={
        "email": "admin@primefitness.ru",
        "password": "admin123"
    })
    assert login_res.status_code == 200, f"Ошибка логина: {login_res.text}"
    token_data = login_res.json()
    token = token_data["access_token"]
    role = token_data["role"]
    print(f"  -> Успешная авторизация! Получен JWT токен. Роль: {role}")

    headers = {"Authorization": f"Bearer {token}"}

    # 3. Профиль пользователя
    print("\n[3/7] Получение текущего профиля (GET /api/v1/auth/me)...")
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200, f"Ошибка me: {me_res.text}"
    me = me_res.json()
    print(f"  -> Профиль: {me['first_name']} {me['last_name']}, Email: {me['email']}, Роль: {me['role_name']}")

    # 4. Каталог клубов
    print("\n[4/7] Получение списка клубов (GET /api/v1/clubs/)...")
    clubs_res = client.get("/api/v1/clubs/")
    assert clubs_res.status_code == 200
    clubs = clubs_res.json()
    print(f"  -> Найдено действующих клубов в сети: {len(clubs)}")
    for c in clubs:
        print(f"     * {c['name']} ({c['address']})")

    # 5. Список абонементов и клиентов
    print("\n[5/7] Получение клиентов и абонементов (GET /api/v1/clients/)...")
    clients_res = client.get("/api/v1/clients/", headers=headers)
    assert clients_res.status_code == 200
    clients_list = clients_res.json()
    print(f"  -> Найдено клиентов: {len(clients_list)}")

    memberships_res = client.get("/api/v1/memberships/", headers=headers)
    assert memberships_res.status_code == 200
    memberships = memberships_res.json()
    print(f"  -> Найдено активных абонементов: {len(memberships)}")

    # 6. Расписание и лист ожидания (FIFO)
    print("\n[6/7] Проверка расписания и листа ожидания (GET /api/v1/schedule/sessions)...")
    sched_res = client.get("/api/v1/schedule/sessions")
    assert sched_res.status_code == 200
    sessions = sched_res.json()
    print(f"  -> Занятий в расписании: {len(sessions)}")
    for s in sessions[:3]:
        print(f"     * {s['workout_name']} | Зал: {s['room_name']} | Время: {s['start_time']} | Мест: {s['booked_count']}/{s['capacity']} (Лист ожидания: {s['waitlist_count']})")

    # 7. Аналитика дашборда
    print("\n[7/7] Сводные метрики дашборда (GET /api/v1/analytics/dashboard)...")
    dash_res = client.get("/api/v1/analytics/dashboard", headers=headers)
    assert dash_res.status_code == 200
    kpis = dash_res.json()
    print(f"  -> Активных членов сети: {kpis['total_active_members']}")
    print(f"  -> Замороженных карт: {kpis['frozen_memberships_count']}")
    print(f"  -> В листе ожидания: {kpis['waitlist_active_count']}")
    print(f"  -> Выручка за период: {kpis['total_revenue_month']:,.2f} RUB")

    print("\n" + "=" * 70)
    print("ВСЕ ТЕСТЫ FASTAPI УСПЕШНО ПРОЙДЕНЫ! API ПОЛНОСТЬЮ ГОТОВ К РАБОТЕ.")
    print("=" * 70)

if __name__ == "__main__":
    run_api_tests()
