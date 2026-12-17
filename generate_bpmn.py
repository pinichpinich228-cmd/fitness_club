# -*- coding: utf-8 -*-
"""
Генератор упрощённой и наглядной BPMN 2.0 диаграммы
для администраторской части ИС «Prime Fitness».

Создаёт три согласованных артефакта из единой модели:
  - docs/bpmn_admin.bpmn — валидный BPMN 2.0 XML с координатами BPMNDI
  - docs/bpmn_admin.svg  — векторная диаграмма в нотации BPMN 2.0
  - docs/bpmn_admin.png  — высокочёткое растровое изображение (рендер через headless Chromium)
"""

import html
import math
import os
import subprocess
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple


CANVAS_W = 2240
CANVAS_H = 1320

CHROME_CANDIDATES = [
    r"C:\Users\pinic\AppData\Local\ms-playwright\chromium-1234\chrome-win64\chrome.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


@dataclass
class Node:
    id: str
    kind: str  # start, messageStart, end, errorEnd, userTask, serviceTask, businessRuleTask, sendTask, receiveTask, exclusiveGateway, dataStore
    name: str
    x: float
    y: float
    w: float
    h: float
    process_id: str
    lane_id: Optional[str] = None
    label_pos: str = "bottom"  # bottom, top, left, right, none
    label_dx: float = 0.0
    label_dy: float = 0.0


@dataclass
class Flow:
    id: str
    kind: str  # sequence, message, data
    source: str
    target: str
    waypoints: List[Tuple[float, float]]
    label: str = ""
    label_pos: Optional[Tuple[float, float]] = None
    process_id: Optional[str] = None


@dataclass
class Lane:
    id: str
    name: str
    x: float
    y: float
    w: float
    h: float
    fill: str
    header_fill: str
    header_text: str = "#0F172A"
    stroke: str = "#94A3B8"


@dataclass
class Pool:
    id: str
    process_id: str
    name: str
    x: float
    y: float
    w: float
    h: float
    header_fill: str
    header_text: str
    stroke: str
    fill: str = "#FFFFFF"
    lanes: List[Lane] = field(default_factory=list)


def port(node: Node, side: str, offset: float = 0.0) -> Tuple[float, float]:
    """Возвращает точку подключения стрелки на границе элемента."""
    cx = node.x + node.w / 2.0
    cy = node.y + node.h / 2.0
    if side == "left":
        return (node.x, cy + offset)
    if side == "right":
        return (node.x + node.w, cy + offset)
    if side == "top":
        return (cx + offset, node.y)
    if side == "bottom":
        return (cx + offset, node.y + node.h)
    return (cx, cy)


def wrap_text(text: str, max_px: float, font_size: float = 12.2) -> List[str]:
    """Аккуратно переносит русский текст по ширине контейнера."""
    if not text:
        return []
    avg_char = font_size * 0.56
    max_chars = max(8, int(max_px / avg_char))
    paragraphs = text.split("\n")
    lines: List[str] = []
    for para in paragraphs:
        words = para.split(" ")
        cur = ""
        for w in words:
            if not cur:
                cur = w
            elif len(cur) + 1 + len(w) <= max_chars:
                cur += " " + w
            else:
                lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
    return lines


class BpmnModel:
    def __init__(self) -> None:
        self.pools: List[Pool] = []
        self.nodes: Dict[str, Node] = {}
        self.flows: List[Flow] = []
        self._flow_seq = 0

    def add_pool(self, pool: Pool) -> Pool:
        self.pools.append(pool)
        return pool

    def add_node(self, node: Node) -> Node:
        self.nodes[node.id] = node
        return node

    def add_flow(
        self,
        kind: str,
        src_id: str,
        dst_id: str,
        waypoints: List[Tuple[float, float]],
        label: str = "",
        label_pos: Optional[Tuple[float, float]] = None,
        process_id: Optional[str] = None,
    ) -> Flow:
        self._flow_seq += 1
        fid = f"Flow_{self._flow_seq}"
        fl = Flow(
            id=fid,
            kind=kind,
            source=src_id,
            target=dst_id,
            waypoints=waypoints,
            label=label,
            label_pos=label_pos,
            process_id=process_id,
        )
        self.flows.append(fl)
        return fl

    def seq(
        self,
        src_id: str,
        dst_id: str,
        src_side: str = "right",
        dst_side: str = "left",
        src_off: float = 0.0,
        dst_off: float = 0.0,
        via: Optional[List[Tuple[float, float]]] = None,
        label: str = "",
        label_pos: Optional[Tuple[float, float]] = None,
    ) -> Flow:
        s = self.nodes[src_id]
        t = self.nodes[dst_id]
        p0 = port(s, src_side, src_off)
        p1 = port(t, dst_side, dst_off)
        pts = [p0]
        if via:
            pts.extend(via)
        else:
            if src_side in ("left", "right") and dst_side in ("left", "right"):
                if abs(p0[1] - p1[1]) > 1.0:
                    mx = (p0[0] + p1[0]) / 2.0
                    pts.extend([(mx, p0[1]), (mx, p1[1])])
            elif src_side in ("top", "bottom") and dst_side in ("top", "bottom"):
                if abs(p0[0] - p1[0]) > 1.0:
                    my = (p0[1] + p1[1]) / 2.0
                    pts.extend([(p0[0], my), (p1[0], my)])
            elif src_side in ("left", "right") and dst_side in ("top", "bottom"):
                pts.append((p1[0], p0[1]))
            elif src_side in ("top", "bottom") and dst_side in ("left", "right"):
                pts.append((p0[0], p1[1]))
        pts.append(p1)
        return self.add_flow("sequence", src_id, dst_id, pts, label=label, label_pos=label_pos, process_id=s.process_id)

    def msg(
        self,
        src_id: str,
        dst_id: str,
        src_side: str = "bottom",
        dst_side: str = "top",
        src_off: float = 0.0,
        dst_off: float = 0.0,
        via: Optional[List[Tuple[float, float]]] = None,
        label: str = "",
        label_pos: Optional[Tuple[float, float]] = None,
    ) -> Flow:
        s = self.nodes[src_id]
        t = self.nodes[dst_id]
        p0 = port(s, src_side, src_off)
        p1 = port(t, dst_side, dst_off)
        pts = [p0]
        if via:
            pts.extend(via)
        else:
            if src_side in ("top", "bottom") and dst_side in ("top", "bottom"):
                if abs(p0[0] - p1[0]) > 1.0:
                    my = (p0[1] + p1[1]) / 2.0
                    pts.extend([(p0[0], my), (p1[0], my)])
            elif src_side in ("left", "right") and dst_side in ("top", "bottom"):
                pts.append((p1[0], p0[1]))
            elif src_side in ("top", "bottom") and dst_side in ("left", "right"):
                pts.append((p0[0], p1[1]))
        pts.append(p1)
        return self.add_flow("message", src_id, dst_id, pts, label=label, label_pos=label_pos)

    def data_assoc(
        self,
        src_id: str,
        dst_id: str,
        src_side: str = "bottom",
        dst_side: str = "top",
        src_off: float = 0.0,
        dst_off: float = 0.0,
        via: Optional[List[Tuple[float, float]]] = None,
    ) -> Flow:
        s = self.nodes[src_id]
        t = self.nodes[dst_id]
        p0 = port(s, src_side, src_off)
        p1 = port(t, dst_side, dst_off)
        pts = [p0]
        if via:
            pts.extend(via)
        elif src_side in ("left", "right") and dst_side in ("top", "bottom"):
            pts.append((p1[0], p0[1]))
        elif src_side in ("top", "bottom") and dst_side in ("left", "right"):
            pts.append((p0[0], p1[1]))
        pts.append(p1)
        return self.add_flow("data", src_id, dst_id, pts, process_id=s.process_id)


def build_simple_admin_bpmn() -> BpmnModel:
    m = BpmnModel()
    n = m.add_node

    # =========================================================================
    # 1. ВЕРХНИЙ ПУЛ: КЛИЕНТ (Внешний участник)
    # =========================================================================
    m.add_pool(Pool(
        id="Pool_Client",
        process_id="Proc_Client",
        name="Клиент",
        x=32, y=112, w=2176, h=104,
        header_fill="#475569", header_text="#FFFFFF", stroke="#64748B", fill="#F8FAFC",
    ))
    n(Node("cl_req", "userTask", "Обращение на кассу или\nзаявка через личный кабинет", 760, 132, 240, 64, "Proc_Client"))
    n(Node("cl_pay", "userTask", "Оплата абонемента\n(карта, СБП, наличные)", 1280, 132, 225, 64, "Proc_Client"))
    n(Node("cl_notif", "receiveTask", "Получение договора, чека\nи уведомлений о статусе", 1685, 132, 240, 64, "Proc_Client"))
    m.seq("cl_req", "cl_pay")
    m.seq("cl_pay", "cl_notif")

    # =========================================================================
    # 2. ГЛАВНЫЙ ПУЛ: АДМИНИСТРАТИВНАЯ ЧАСТЬ ИС «PRIME FITNESS» (CRM)
    # =========================================================================
    m.add_pool(Pool(
        id="Pool_CRM",
        process_id="Proc_CRM",
        name="Административная часть ИС «Prime Fitness» (CRM)",
        x=32, y=236, w=2176, h=822,
        header_fill="#1E3A8A", header_text="#FFFFFF", stroke="#2563EB",
        lanes=[
            Lane("Lane_Club", "Администратор клуба /\nОтдел продаж / Бухгалтер", 68, 236, 2140, 606, "#FFFFFF", "#EFF6FF", "#1E3A8A"),
            Lane("Lane_Net", "Администратор сети", 68, 842, 2140, 216, "#FEFCF3", "#FEF3C7", "#92400E"),
        ],
    ))

    # --- Левая входная группа: Авторизация и маршрутизация по роли (RBAC) ---
    n(Node("start", "start", "Начало\nработы", 116, 520, 36, 36, "Proc_CRM", "Lane_Club", "bottom", label_dy=2))
    n(Node("auth_u", "userTask", "Вход в админ-панель\n(логин и пароль)", 182, 504, 170, 68, "Proc_CRM", "Lane_Club"))
    n(Node("auth_s", "serviceTask", "Проверка доступа и\nроли (RBAC)", 380, 504, 165, 68, "Proc_CRM", "Lane_Club"))
    n(Node("gw_auth", "exclusiveGateway", "Доступ\nразрешён?", 580, 516, 44, 44, "Proc_CRM", "Lane_Club", "top", label_dy=-4))
    n(Node("err_auth", "errorEnd", "Отказ\nв доступе", 584, 624, 36, 36, "Proc_CRM", "Lane_Club", "bottom", label_dy=2))
    n(Node("gw_role", "exclusiveGateway", "Выбор задачи\nпо роли", 698, 516, 44, 44, "Proc_CRM", "Lane_Club", "top", label_dx=-36, label_dy=-2))

    # --- Ветка 1 (y ~ 260): Оформление и продление абонемента ---
    n(Node("t1_client", "userTask", "Поиск / регистрация клиента\nи выбор тарифа (срока)", 805, 256, 225, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t1_rule", "businessRuleTask", "Проверка возраста (<18)\nи расчёт стоимости", 1070, 256, 200, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t1_pay", "userTask", "Приём оплаты на кассе\n(POS / СБП / наличные)", 1310, 256, 205, 68, "Proc_CRM", "Lane_Club"))
    n(Node("gw_paid", "exclusiveGateway", "Оплачено?", 1550, 268, 44, 44, "Proc_CRM", "Lane_Club", "top", label_dy=-4))
    n(Node("t1_err", "errorEnd", "Отмена\nоформления", 1554, 344, 36, 36, "Proc_CRM", "Lane_Club", "right", label_dx=6))
    n(Node("t1_save", "serviceTask", "Активация абонемента,\nсохранение и выдача чека", 1650, 256, 215, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t1_end", "end", "Абонемент\nоформлен", 1915, 272, 36, 36, "Proc_CRM", "Lane_Club", "right", label_dx=6))

    # --- Ветка 2 (y ~ 410): Заявки из ЛК и заморозка абонемента ---
    n(Node("t2_req", "userTask", "Обработка заявки из ЛК\n(одобрить / отклонить)", 805, 404, 225, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t2_frz", "userTask", "Заморозка / разморозка\n(выбор периода и причины)", 1070, 404, 220, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t2_rule", "businessRuleTask", "Проверка условий тарифа\nи пересчёт срока", 1330, 404, 205, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t2_save", "serviceTask", "Обновление статуса\nи уведомление клиента", 1650, 404, 215, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t2_end", "end", "Заявка\nобработана", 1915, 420, 36, 36, "Proc_CRM", "Lane_Club", "right", label_dx=6))

    # --- Ветка 3 (y ~ 560): Расписание, запись клиентов и лист ожидания (FIFO) ---
    n(Node("t3_sched", "userTask", "Создание / перенос / отмена\nзанятия в расписании", 805, 554, 225, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t3_rule", "businessRuleTask", "Проверка прав клуба и\nконфликтов зала / тренера", 1070, 554, 210, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t3_book", "userTask", "Запись или отмена брони\nклиента на тренировку", 1320, 554, 205, 68, "Proc_CRM", "Lane_Club"))
    n(Node("gw_seats", "exclusiveGateway", "Есть\nместа?", 1560, 566, 44, 44, "Proc_CRM", "Lane_Club", "top", label_dx=-28, label_dy=-2))
    n(Node("t3_conf", "serviceTask", "Подтверждение брони\n(или перевод из очереди)", 1650, 514, 215, 64, "Proc_CRM", "Lane_Club"))
    n(Node("t3_wl", "serviceTask", "Постановка в лист\nожидания (FIFO)", 1650, 602, 215, 64, "Proc_CRM", "Lane_Club"))
    n(Node("t3_end", "end", "Расписание /\nзапись готовы", 1900, 570, 36, 36, "Proc_CRM", "Lane_Club", "right", label_dx=6))

    # --- Ветка 4 (y ~ 725): Финансовый журнал и касса (Бухгалтер / Админ клуба) ---
    n(Node("t4_rbac", "businessRuleTask", "Контроль доступа к финансам\n(закрыто для Отдела продаж)", 805, 720, 235, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t4_pay", "userTask", "Просмотр финансового\nжурнала и приём оплаты", 1100, 720, 225, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t4_save", "serviceTask", "Регистрация платежа\nи сохранение чека", 1385, 720, 205, 68, "Proc_CRM", "Lane_Club"))
    n(Node("t4_end", "end", "Платёж\nучтён", 1645, 736, 36, 36, "Proc_CRM", "Lane_Club", "right", label_dx=6))

    # --- Хранилище данных (PostgreSQL / SQLite) ---
    n(Node("db_sql", "dataStore", "База данных\n(PostgreSQL /\nSQLite)", 1995, 476, 72, 60, "Proc_CRM", "Lane_Club", "right", label_dx=6))

    # --- Дорожка 2 (y = 842..1058): Администратор сети ---
    n(Node("net_gw", "exclusiveGateway", "Выбор\nсправочника", 830, 922, 44, 44, "Proc_CRM", "Lane_Net", "top", label_dy=-4))
    n(Node("net_clubs", "userTask", "Управление клубами,\nзалами и тарифами", 940, 866, 215, 66, "Proc_CRM", "Lane_Net"))
    n(Node("net_trainers", "userTask", "Добавление и обновление\nпрофилей тренеров и программ", 940, 958, 240, 66, "Proc_CRM", "Lane_Net"))
    n(Node("net_save", "serviceTask", "Проверка уникальности\nи сохранение в БД", 1280, 910, 225, 68, "Proc_CRM", "Lane_Net"))
    n(Node("net_pub", "sendTask", "Обновление каталога\nна сайте и в ЛК", 1560, 910, 215, 68, "Proc_CRM", "Lane_Net"))
    n(Node("net_end", "end", "Сеть\nобновлена", 1830, 926, 36, 36, "Proc_CRM", "Lane_Net", "right", label_dx=6))

    # =========================================================================
    # 3. НИЖНИЕ ВНЕШНИЕ ПУЛЫ: ПЛАТЁЖНЫЙ ШЛЮЗ И ТРЕНЕР
    # =========================================================================
    m.add_pool(Pool(
        id="Pool_PG",
        process_id="Proc_PG",
        name="Платёжный\nшлюз",
        x=32, y=1086, w=1075, h=96,
        header_fill="#0F766E", header_text="#FFFFFF", stroke="#0D9488", fill="#F0FDFA",
    ))
    n(Node("pg_proc", "serviceTask", "Проведение оплаты и фискализация чека\n(терминал POS, СБП, онлайн-эквайринг)", 430, 1102, 340, 64, "Proc_PG"))

    m.add_pool(Pool(
        id="Pool_Trainer",
        process_id="Proc_Trainer",
        name="Тренер",
        x=1132, y=1086, w=1076, h=96,
        header_fill="#047857", header_text="#FFFFFF", stroke="#10B981", fill="#ECFDF5",
    ))
    n(Node("tr_data", "userTask", "Предоставление данных профиля\nи согласование расписания занятий", 1420, 1102, 320, 64, "Proc_Trainer"))

    # =========================================================================
    # ПОТОКИ УПРАВЛЕНИЯ (SEQUENCE FLOWS)
    # =========================================================================
    # Вход и RBAC
    m.seq("start", "auth_u")
    m.seq("auth_u", "auth_s")
    m.seq("auth_s", "gw_auth")
    m.seq("gw_auth", "err_auth", "bottom", "top", label="Нет", label_pos=(624, 594))
    m.seq("gw_auth", "gw_role", "right", "left", label="Да", label_pos=(658, 524))

    # Разветвление по задачам (чистая вертикальная шина на x = 720)
    m.seq("gw_role", "t1_client", "top", "left", via=[(720, 290)], label="Абонемент", label_pos=(762, 274))
    m.seq("gw_role", "t2_req", "top", "left", via=[(720, 438)], label="Заявка / Заморозка", label_pos=(740, 422))
    m.seq("gw_role", "t3_sched", "bottom", "left", via=[(720, 588)], label="Расписание", label_pos=(762, 574))
    m.seq("gw_role", "t4_rbac", "bottom", "left", via=[(720, 754)], label="Финансы", label_pos=(762, 738))
    m.seq("gw_role", "net_gw", "bottom", "left", via=[(720, 944)], label="Админ сети", label_pos=(768, 928))

    # Ветка 1: Абонемент
    m.seq("t1_client", "t1_rule")
    m.seq("t1_rule", "t1_pay")
    m.seq("t1_pay", "gw_paid")
    m.seq("gw_paid", "t1_err", "bottom", "top", label="Нет", label_pos=(1594, 326))
    m.seq("gw_paid", "t1_save", "right", "left", label="Да", label_pos=(1620, 276))
    m.seq("t1_save", "t1_end")

    # Ветка 2: Заявки и заморозка
    m.seq("t2_req", "t2_frz", "right", "left", label="или")
    m.seq("t2_frz", "t2_rule")
    m.seq("t2_rule", "t2_save")
    m.seq("t2_save", "t2_end")

    # Ветка 3: Расписание и запись (FIFO)
    m.seq("t3_sched", "t3_rule")
    m.seq("t3_rule", "t3_book")
    m.seq("t3_book", "gw_seats")
    m.seq("gw_seats", "t3_conf", "top", "left", via=[(1582, 546)], label="Да", label_pos=(1616, 534))
    m.seq("gw_seats", "t3_wl", "bottom", "left", via=[(1582, 634)], label="Нет", label_pos=(1616, 622))
    m.seq("t3_conf", "t3_end", "right", "top", via=[(1918, 546)])
    m.seq("t3_wl", "t3_end", "right", "bottom", via=[(1918, 634)])

    # Ветка 4: Финансы
    m.seq("t4_rbac", "t4_pay")
    m.seq("t4_pay", "t4_save")
    m.seq("t4_save", "t4_end")

    # Дорожка 2: Админ сети (строго ортогональные углы!)
    m.seq("net_gw", "net_clubs", "top", "left", via=[(852, 899)])
    m.seq("net_gw", "net_trainers", "bottom", "left", via=[(852, 991)])
    m.seq("net_clubs", "net_save", "right", "left", via=[(1225, 899), (1225, 944)])
    m.seq("net_trainers", "net_save", "right", "left", via=[(1225, 991), (1225, 944)])
    m.seq("net_save", "net_pub")
    m.seq("net_pub", "net_end")

    # Связи с БД (Data Associations) — чётко в левый/верхний/нижний порты, правый свободен для подписи!
    m.data_assoc("t1_save", "db_sql", "right", "top", via=[(2031, 290)])
    m.data_assoc("t2_save", "db_sql", "right", "top", via=[(2031, 438)])
    m.data_assoc("t3_conf", "db_sql", "right", "left", via=[(1960, 546), (1960, 506)])
    m.data_assoc("t4_save", "db_sql", "bottom", "bottom", src_off=40, via=[(1527, 804), (2031, 804)])
    m.data_assoc("net_save", "db_sql", "bottom", "bottom", via=[(1392, 1030), (2031, 1030)])

    # =========================================================================
    # ПОТОКИ СООБЩЕНИЙ (MESSAGE FLOWS) — чистые коридоры без пересечений!
    # =========================================================================
    m.msg("cl_req", "t1_client", "bottom", "top", src_off=-20, via=[(860, 218), (917, 218)], label="Запрос / данные", label_pos=(890, 218))
    m.msg("cl_pay", "t1_pay", "bottom", "top", label="Оплата", label_pos=(1412, 218))
    m.msg("t1_save", "cl_notif", "top", "bottom", src_off=30, via=[(1787, 218), (1805, 218)], label="Договор и чек", label_pos=(1796, 218))

    m.msg("t2_save", "cl_notif", "top", "bottom", src_off=65, via=[(1822, 368), (1888, 368), (1888, 218)], label="Уведомления", label_pos=(1888, 336))

    m.msg("t4_save", "pg_proc", "bottom", "top", src_off=-60, via=[(1427, 822), (668, 822), (668, 1072), (600, 1072)], label="Транзакция и чек", label_pos=(668, 920))

    m.msg("tr_data", "t3_sched", "top", "bottom", src_off=-80, via=[(1500, 1072), (1245, 1072), (1245, 684), (917, 684)], label="Согласование слотов", label_pos=(1135, 684))
    m.msg("tr_data", "net_trainers", "top", "bottom", src_off=20, via=[(1600, 1072), (1060, 1072)], label="Анкета тренера", label_pos=(1330, 1072))

    m.msg("net_pub", "cl_notif", "top", "right", src_off=65, via=[(1732, 880), (2174, 880), (2174, 164)], label="Акции, тренеры,\nрасписание", label_pos=(2055, 164))

    return m


# =============================================================================
# ЭКСПОРТ В BPMN 2.0 XML (.bpmn)
# =============================================================================
def export_bpmn_xml(model: BpmnModel, out_path: str) -> None:
    ns = {
        "bpmn": "http://www.omg.org/spec/BPMN/20100524/MODEL",
        "bpmndi": "http://www.omg.org/spec/BPMN/20100524/DI",
        "dc": "http://www.omg.org/spec/DD/20100524/DC",
        "di": "http://www.omg.org/spec/DD/20100524/DI",
        "bioc": "http://bpmn.io/schema/bpmn/biocolor/1.0",
        "color": "http://www.omg.org/spec/BPMN/non-normative/color/1.0",
    }
    for prefix, uri in ns.items():
        ET.register_namespace(prefix, uri)

    defs = ET.Element(
        f"{{{ns['bpmn']}}}definitions",
        {
            "id": "Definitions_PrimeFitness_Admin_Simple",
            "targetNamespace": "http://primefitness.ru/bpmn/admin",
            "exporter": "PrimeFitness BPMN Generator",
            "exporterVersion": "2.1",
        },
    )

    collab = ET.SubElement(defs, f"{{{ns['bpmn']}}}collaboration", {"id": "Collaboration_Admin"})
    for pool in model.pools:
        ET.SubElement(
            collab,
            f"{{{ns['bpmn']}}}participant",
            {"id": pool.id, "name": pool.name.replace("\n", " "), "processRef": pool.process_id},
        )
    for fl in model.flows:
        if fl.kind == "message":
            attrs = {"id": fl.id, "sourceRef": fl.source, "targetRef": fl.target}
            if fl.label:
                attrs["name"] = fl.label
            ET.SubElement(collab, f"{{{ns['bpmn']}}}messageFlow", attrs)

    procs: Dict[str, ET.Element] = {}
    for pool in model.pools:
        proc = ET.SubElement(
            defs,
            f"{{{ns['bpmn']}}}process",
            {"id": pool.process_id, "name": pool.name.replace("\n", " "), "isExecutable": "false"},
        )
        procs[pool.process_id] = proc
        if pool.lanes:
            lset = ET.SubElement(proc, f"{{{ns['bpmn']}}}laneSet", {"id": f"LaneSet_{pool.id}"})
            for lane in pool.lanes:
                ln_el = ET.SubElement(
                    lset,
                    f"{{{ns['bpmn']}}}lane",
                    {"id": lane.id, "name": lane.name.replace("\n", " ")},
                )
                for node in model.nodes.values():
                    if node.process_id == pool.process_id and node.lane_id == lane.id:
                        ref = ET.SubElement(ln_el, f"{{{ns['bpmn']}}}flowNodeRef")
                        ref.text = node.id

    kind_to_tag = {
        "start": "startEvent",
        "messageStart": "startEvent",
        "end": "endEvent",
        "errorEnd": "endEvent",
        "userTask": "userTask",
        "serviceTask": "serviceTask",
        "businessRuleTask": "businessRuleTask",
        "sendTask": "sendTask",
        "receiveTask": "receiveTask",
        "exclusiveGateway": "exclusiveGateway",
        "dataStore": "dataStoreReference",
    }

    node_elements: Dict[str, ET.Element] = {}
    for node in model.nodes.values():
        proc = procs[node.process_id]
        tag = kind_to_tag[node.kind]
        el = ET.SubElement(
            proc,
            f"{{{ns['bpmn']}}}{tag}",
            {"id": node.id, "name": node.name.replace("\n", " ")},
        )
        if node.kind == "errorEnd":
            ET.SubElement(el, f"{{{ns['bpmn']}}}errorEventDefinition", {"id": f"ErrDef_{node.id}"})
        node_elements[node.id] = el

    for fl in model.flows:
        if fl.kind == "sequence":
            proc = procs[fl.process_id]  # type: ignore[index]
            attrs = {"id": fl.id, "sourceRef": fl.source, "targetRef": fl.target}
            if fl.label:
                attrs["name"] = fl.label
            ET.SubElement(proc, f"{{{ns['bpmn']}}}sequenceFlow", attrs)
            inc = ET.SubElement(node_elements[fl.target], f"{{{ns['bpmn']}}}incoming")
            inc.text = fl.id
            out = ET.SubElement(node_elements[fl.source], f"{{{ns['bpmn']}}}outgoing")
            out.text = fl.id
        elif fl.kind == "data":
            assoc = ET.SubElement(
                node_elements[fl.source],
                f"{{{ns['bpmn']}}}dataOutputAssociation",
                {"id": fl.id},
            )
            tr = ET.SubElement(assoc, f"{{{ns['bpmn']}}}targetRef")
            tr.text = fl.target

    diag = ET.SubElement(defs, f"{{{ns['bpmndi']}}}BPMNDiagram", {"id": "BPMNDiagram_Admin"})
    plane = ET.SubElement(diag, f"{{{ns['bpmndi']}}}BPMNPlane", {"id": "BPMNPlane_Admin", "bpmnElement": "Collaboration_Admin"})

    for pool in model.pools:
        sh = ET.SubElement(
            plane,
            f"{{{ns['bpmndi']}}}BPMNShape",
            {
                "id": f"{pool.id}_di",
                "bpmnElement": pool.id,
                "isHorizontal": "true",
                f"{{{ns['bioc']}}}stroke": pool.stroke,
                f"{{{ns['bioc']}}}fill": pool.fill,
            },
        )
        ET.SubElement(sh, f"{{{ns['dc']}}}Bounds", {"x": str(pool.x), "y": str(pool.y), "width": str(pool.w), "height": str(pool.h)})
        for lane in pool.lanes:
            lsh = ET.SubElement(
                plane,
                f"{{{ns['bpmndi']}}}BPMNShape",
                {
                    "id": f"{lane.id}_di",
                    "bpmnElement": lane.id,
                    "isHorizontal": "true",
                    f"{{{ns['bioc']}}}stroke": lane.stroke,
                    f"{{{ns['bioc']}}}fill": lane.fill,
                },
            )
            ET.SubElement(lsh, f"{{{ns['dc']}}}Bounds", {"x": str(lane.x), "y": str(lane.y), "width": str(lane.w), "height": str(lane.h)})

    bioc_map = {
        "start": ("#16A34A", "#DCFCE7"),
        "messageStart": ("#16A34A", "#DCFCE7"),
        "end": ("#991B1B", "#FEE2E2"),
        "errorEnd": ("#DC2626", "#FEE2E2"),
        "userTask": ("#2563EB", "#EFF6FF"),
        "serviceTask": ("#D97706", "#FFFBEB"),
        "businessRuleTask": ("#7C3AED", "#F5F3FF"),
        "sendTask": ("#059669", "#ECFDF5"),
        "receiveTask": ("#0284C7", "#E0F2FE"),
        "exclusiveGateway": ("#CA8A04", "#FEF9C3"),
        "dataStore": ("#16A34A", "#ECFDF5"),
    }

    for node in model.nodes.values():
        st, fl = bioc_map[node.kind]
        attrs = {
            "id": f"{node.id}_di",
            "bpmnElement": node.id,
            f"{{{ns['bioc']}}}stroke": st,
            f"{{{ns['bioc']}}}fill": fl,
        }
        if node.kind == "exclusiveGateway":
            attrs["isMarkerVisible"] = "true"
        sh = ET.SubElement(plane, f"{{{ns['bpmndi']}}}BPMNShape", attrs)
        ET.SubElement(sh, f"{{{ns['dc']}}}Bounds", {"x": str(node.x), "y": str(node.y), "width": str(node.w), "height": str(node.h)})

    for flow in model.flows:
        ed = ET.SubElement(plane, f"{{{ns['bpmndi']}}}BPMNEdge", {"id": f"{flow.id}_di", "bpmnElement": flow.id})
        for wx, wy in flow.waypoints:
            ET.SubElement(ed, f"{{{ns['di']}}}waypoint", {"x": str(round(wx, 1)), "y": str(round(wy, 1))})

    ET.indent(defs, space="  ")
    tree = ET.ElementTree(defs)
    tree.write(out_path, encoding="utf-8", xml_declaration=True)


# =============================================================================
# ЭКСПОРТ В SVG (.svg)
# =============================================================================
def rounded_poly_path(pts: List[Tuple[float, float]], radius: float = 8.0) -> str:
    if len(pts) < 2:
        return ""
    if len(pts) == 2:
        return f"M {pts[0][0]:.1f} {pts[0][1]:.1f} L {pts[1][0]:.1f} {pts[1][1]:.1f}"
    parts = [f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"]
    for i in range(1, len(pts) - 1):
        p_prev = pts[i - 1]
        p_curr = pts[i]
        p_next = pts[i + 1]
        v1 = (p_curr[0] - p_prev[0], p_curr[1] - p_prev[1])
        v2 = (p_next[0] - p_curr[0], p_next[1] - p_curr[1])
        l1 = math.hypot(*v1)
        l2 = math.hypot(*v2)
        if l1 < 1e-3 or l2 < 1e-3:
            parts.append(f"L {p_curr[0]:.1f} {p_curr[1]:.1f}")
            continue
        r = min(radius, l1 * 0.45, l2 * 0.45)
        a = (p_curr[0] - v1[0] / l1 * r, p_curr[1] - v1[1] / l1 * r)
        b = (p_curr[0] + v2[0] / l2 * r, p_curr[1] + v2[1] / l2 * r)
        parts.append(f"L {a[0]:.1f} {a[1]:.1f}")
        parts.append(f"Q {p_curr[0]:.1f} {p_curr[1]:.1f} {b[0]:.1f} {b[1]:.1f}")
    parts.append(f"L {pts[-1][0]:.1f} {pts[-1][1]:.1f}")
    return " ".join(parts)


def render_task_icon(kind: str, x: float, y: float) -> str:
    ix, iy = x + 9, y + 7
    if kind == "userTask":
        return (
            f'<g transform="translate({ix},{iy})" fill="none" stroke="#1D4ED8" stroke-width="1.5">'
            f'<circle cx="7" cy="4.2" r="3" fill="#DBEAFE"/>'
            f'<path d="M 1.5 13.5 C 1.5 9.5 12.5 9.5 12.5 13.5 Z" fill="#DBEAFE"/>'
            f'</g>'
        )
    if kind == "serviceTask":
        return (
            f'<g transform="translate({ix},{iy})" fill="none" stroke="#B45309" stroke-width="1.4">'
            f'<circle cx="7" cy="7" r="2.6" fill="#FDE68A"/>'
            f'<path d="M7 1.2V2.8M7 11.2V12.8M1.2 7H2.8M11.2 7H12.8M2.9 2.9L4.0 4.0M10.0 10.0L11.1 11.1M11.1 2.9L10.0 4.0M4.0 10.0L2.9 11.1"/>'
            f'</g>'
        )
    if kind == "businessRuleTask":
        return (
            f'<g transform="translate({ix},{iy})" stroke="#6D28D9" stroke-width="1.25">'
            f'<rect x="1" y="1.5" width="12.5" height="11" rx="1.2" fill="#EDE9FE"/>'
            f'<rect x="1" y="1.5" width="12.5" height="3.5" fill="#7C3AED"/>'
            f'<line x1="1" y1="8.2" x2="13.5" y2="8.2"/>'
            f'<line x1="5.5" y1="5" x2="5.5" y2="12.5"/>'
            f'</g>'
        )
    if kind == "sendTask":
        return (
            f'<g transform="translate({ix},{iy})">'
            f'<rect x="1" y="2.5" width="13" height="9.5" rx="1" fill="#047857" stroke="#065F46" stroke-width="1"/>'
            f'<path d="M 1.5 3 L 7.5 8 L 13.5 3" fill="none" stroke="#FFFFFF" stroke-width="1.3"/>'
            f'</g>'
        )
    if kind == "receiveTask":
        return (
            f'<g transform="translate({ix},{iy})">'
            f'<rect x="1" y="2.5" width="13" height="9.5" rx="1" fill="#FFFFFF" stroke="#0284C7" stroke-width="1.3"/>'
            f'<path d="M 1.5 3 L 7.5 8 L 13.5 3" fill="none" stroke="#0284C7" stroke-width="1.3"/>'
            f'</g>'
        )
    return ""


def render_svg(model: BpmnModel, out_path: str) -> None:
    svg: List[str] = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{CANVAS_W}" height="{CANVAS_H}" viewBox="0 0 {CANVAS_W} {CANVAS_H}" font-family="Segoe UI, Inter, Arial, sans-serif">',
        "<defs>",
        '  <linearGradient id="hdrGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0F172A"/><stop offset="55%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#1D4ED8"/></linearGradient>',
        '  <filter id="cardShadow" x="-4%" y="-4%" width="108%" height="112%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#0F172A" flood-opacity="0.08"/></filter>',
        '  <marker id="arrowSeq" viewBox="0 0 10 10" refX="8.8" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse"><path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#334155"/></marker>',
        '  <marker id="arrowMsgEnd" viewBox="0 0 12 12" refX="10.5" refY="6" markerWidth="8.5" markerHeight="8.5" orient="auto"><path d="M 1 2 L 10.5 6 L 1 10 Z" fill="#FFFFFF" stroke="#0284C7" stroke-width="1.5"/></marker>',
        '  <marker id="circleMsgStart" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><circle cx="5" cy="5" r="3.4" fill="#FFFFFF" stroke="#0284C7" stroke-width="1.6"/></marker>',
        '  <marker id="arrowData" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M 1 2 L 8.5 5 L 1 8" fill="none" stroke="#16A34A" stroke-width="1.6"/></marker>',
        "</defs>",
        f'<rect x="0" y="0" width="{CANVAS_W}" height="{CANVAS_H}" fill="#F1F5F9"/>',
    ]

    # Заголовок
    svg.append('<rect x="32" y="18" width="2176" height="76" rx="12" fill="url(#hdrGrad)" filter="url(#cardShadow)"/>')
    svg.append('<text x="60" y="50" fill="#FFFFFF" font-size="24" font-weight="700">BPMN 2.0 — Бизнес-процессы администраторской части ИС «Prime Fitness»</text>')
    svg.append('<text x="60" y="76" fill="#CBD5E1" font-size="14" font-weight="500">Авторизация и RBAC · Абонементы, заявки и заморозки · Расписание и очередь FIFO · Финансы · Сетевое управление</text>')

    # Пулы и дорожки
    for pool in model.pools:
        svg.append(f'<rect x="{pool.x}" y="{pool.y}" width="{pool.w}" height="{pool.h}" rx="6" fill="{pool.fill}" stroke="{pool.stroke}" stroke-width="2" filter="url(#cardShadow)"/>')
        svg.append(f'<rect x="{pool.x}" y="{pool.y}" width="36" height="{pool.h}" fill="{pool.header_fill}" stroke="{pool.stroke}" stroke-width="1.2"/>')
        plines = pool.name.split("\n")
        cx_p = pool.x + 18
        cy_p = pool.y + pool.h / 2.0
        for idx, pl in enumerate(plines):
            offset = (idx - (len(plines) - 1) / 2.0) * 14
            fs = "11.5" if pool.id == "Pool_PG" else "13.5"
            svg.append(
                f'<text x="{cx_p + offset:.1f}" y="{cy_p:.1f}" text-anchor="middle" dominant-baseline="middle" '
                f'transform="rotate(-90 {cx_p + offset:.1f} {cy_p:.1f})" fill="{pool.header_text}" font-size="{fs}" font-weight="700">{html.escape(pl)}</text>'
            )

        for lane in pool.lanes:
            svg.append(f'<rect x="{lane.x}" y="{lane.y}" width="{lane.w}" height="{lane.h}" fill="{lane.fill}" stroke="{lane.stroke}" stroke-width="1.2"/>')
            svg.append(f'<rect x="{lane.x}" y="{lane.y}" width="36" height="{lane.h}" fill="{lane.header_fill}" stroke="{lane.stroke}" stroke-width="1.2"/>')
            llines = lane.name.split("\n")
            cx_l = lane.x + 18
            cy_l = lane.y + lane.h / 2.0
            for idx, ll in enumerate(llines):
                offset = (idx - (len(llines) - 1) / 2.0) * 14
                svg.append(
                    f'<text x="{cx_l + offset:.1f}" y="{cy_l:.1f}" text-anchor="middle" dominant-baseline="middle" '
                    f'transform="rotate(-90 {cx_l + offset:.1f} {cy_l:.1f})" fill="{lane.header_text}" font-size="12.5" font-weight="600">{html.escape(ll)}</text>'
                )

    # Subtle horizontal row guides in Lane_Club for clean visual grouping
    for gy in (370, 502, 688):
        svg.append(f'<line x1="775" y1="{gy}" x2="1995" y2="{gy}" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="4,4"/>')

    # Элементы
    node_styles = {
        "userTask": ("#EFF6FF", "#2563EB", 1.8),
        "serviceTask": ("#FFFBEB", "#D97706", 1.8),
        "businessRuleTask": ("#F5F3FF", "#7C3AED", 1.8),
        "sendTask": ("#ECFDF5", "#059669", 1.8),
        "receiveTask": ("#F0F9FF", "#0284C7", 1.8),
    }

    for node in model.nodes.values():
        cx = node.x + node.w / 2.0
        cy = node.y + node.h / 2.0
        if node.kind in node_styles:
            fill, stroke, sw = node_styles[node.kind]
            svg.append(f'<rect x="{node.x}" y="{node.y}" width="{node.w}" height="{node.h}" rx="9" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" filter="url(#cardShadow)"/>')
            svg.append(render_task_icon(node.kind, node.x, node.y))
            lines = wrap_text(node.name, node.w - 28, font_size=12.0)
            line_h = 15.0
            top_pad = 16
            avail_h = node.h - top_pad - 4
            start_y = node.y + top_pad + (avail_h - len(lines) * line_h) / 2.0 + 10.5
            for idx, ln in enumerate(lines):
                svg.append(f'<text x="{cx:.1f}" y="{start_y + idx*line_h:.1f}" text-anchor="middle" fill="#0F172A" font-size="12.2" font-weight="600">{html.escape(ln)}</text>')

        elif node.kind in ("start", "messageStart"):
            r = node.w / 2.0
            svg.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#DCFCE7" stroke="#16A34A" stroke-width="2.4" filter="url(#cardShadow)"/>')

        elif node.kind in ("end", "errorEnd"):
            r = node.w / 2.0
            if node.kind == "errorEnd":
                svg.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#FEE2E2" stroke="#DC2626" stroke-width="3.8" filter="url(#cardShadow)"/>')
                svg.append(f'<path d="M {cx-4} {cy+5} L {cx-1} {cy-1} L {cx+1} {cy+1} L {cx+4} {cy-5} L {cx+1} {cy+1} L {cx-1} {cy-1} Z" fill="#DC2626" stroke="#DC2626" stroke-width="1.2"/>')
            else:
                svg.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#F0FDF4" stroke="#991B1B" stroke-width="3.8" filter="url(#cardShadow)"/>')

        elif node.kind == "exclusiveGateway":
            pts = f"{cx},{node.y} {node.x+node.w},{cy} {cx},{node.y+node.h} {node.x},{cy}"
            svg.append(f'<polygon points="{pts}" fill="#FEF9C3" stroke="#CA8A04" stroke-width="2.2" filter="url(#cardShadow)"/>')
            d = 7.5
            svg.append(f'<line x1="{cx-d}" y1="{cy-d}" x2="{cx+d}" y2="{cy+d}" stroke="#92400E" stroke-width="2.8" stroke-linecap="round"/>')
            svg.append(f'<line x1="{cx+d}" y1="{cy-d}" x2="{cx-d}" y2="{cy+d}" stroke="#92400E" stroke-width="2.8" stroke-linecap="round"/>')

        elif node.kind == "dataStore":
            x, y, w, h = node.x, node.y, node.w, node.h
            rx, ry = w / 2.0, 8.5
            svg.append(
                f'<path d="M {x} {y+ry} L {x} {y+h-ry} A {rx} {ry} 0 0 0 {x+w} {y+h-ry} L {x+w} {y+ry} Z" '
                f'fill="#ECFDF5" stroke="#16A34A" stroke-width="2" filter="url(#cardShadow)"/>'
            )
            svg.append(f'<ellipse cx="{cx}" cy="{y+ry}" rx="{rx}" ry="{ry}" fill="#D1FAE5" stroke="#16A34A" stroke-width="2"/>')
            svg.append(f'<path d="M {x} {y+ry+7} A {rx} {ry} 0 0 0 {x+w} {y+ry+7}" fill="none" stroke="#16A34A" stroke-width="1.3"/>')
            svg.append(f'<path d="M {x} {y+ry+14} A {rx} {ry} 0 0 0 {x+w} {y+ry+14}" fill="none" stroke="#16A34A" stroke-width="1.3"/>')
            svg.append(f'<text x="{cx}" y="{y+h-13}" text-anchor="middle" fill="#14532D" font-size="11.5" font-weight="700">БД</text>')

        if node.kind in ("start", "messageStart", "end", "errorEnd", "exclusiveGateway", "dataStore") and node.name and node.label_pos != "none":
            llines = node.name.split("\n")
            lh = 13.5
            if node.label_pos == "bottom":
                lx, ly = cx + node.label_dx, node.y + node.h + 14 + node.label_dy
                anchor = "middle"
            elif node.label_pos == "top":
                lx, ly = cx + node.label_dx, node.y - 7 - (len(llines) - 1) * lh + node.label_dy
                anchor = "middle"
            elif node.label_pos == "left":
                lx, ly = node.x - 7 + node.label_dx, cy - ((len(llines) - 1) * lh) / 2.0 + 4 + node.label_dy
                anchor = "end"
            else:
                lx, ly = node.x + node.w + 7 + node.label_dx, cy - ((len(llines) - 1) * lh) / 2.0 + 4 + node.label_dy
                anchor = "start"

            max_lw = max(len(l) for l in llines) * 6.5 + 10
            bh = len(llines) * lh + 5
            if anchor == "middle":
                bx = lx - max_lw / 2.0
            elif anchor == "end":
                bx = lx - max_lw + 2
            else:
                bx = lx - 2
            by = ly - 11
            svg.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{max_lw:.1f}" height="{bh:.1f}" rx="3" fill="#FFFFFF" fill-opacity="0.92"/>')
            for idx, ln in enumerate(llines):
                svg.append(f'<text x="{lx:.1f}" y="{ly + idx*lh:.1f}" text-anchor="{anchor}" fill="#334155" font-size="11.2" font-weight="600">{html.escape(ln)}</text>')

    # Стрелки
    for fl in model.flows:
        d = rounded_poly_path(fl.waypoints, radius=8.0)
        if fl.kind == "sequence":
            svg.append(f'<path d="{d}" fill="none" stroke="#334155" stroke-width="1.85" marker-end="url(#arrowSeq)"/>')
        elif fl.kind == "message":
            svg.append(f'<path d="{d}" fill="none" stroke="#0284C7" stroke-width="1.8" stroke-dasharray="7,4" marker-start="url(#circleMsgStart)" marker-end="url(#arrowMsgEnd)"/>')
        elif fl.kind == "data":
            svg.append(f'<path d="{d}" fill="none" stroke="#16A34A" stroke-width="1.65" stroke-dasharray="4,3" marker-end="url(#arrowData)"/>')

        if fl.label:
            lx, ly = fl.label_pos if fl.label_pos else fl.waypoints[len(fl.waypoints) // 2]
            llines = fl.label.split("\n")
            max_w = max(len(l) for l in llines) * 6.5 + 12
            bh = len(llines) * 13.5 + 6
            bx = lx - max_w / 2.0
            by = ly - bh / 2.0 - 2
            border_c = "#BAE6FD" if fl.kind == "message" else "#E2E8F0"
            txt_c = "#0369A1" if fl.kind == "message" else "#334155"
            svg.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{max_w:.1f}" height="{bh:.1f}" rx="4" fill="#FFFFFF" fill-opacity="0.96" stroke="{border_c}" stroke-width="1"/>')
            for idx, ln in enumerate(llines):
                ty = by + 13.5 + idx * 13.5
                svg.append(f'<text x="{lx:.1f}" y="{ty:.1f}" text-anchor="middle" fill="{txt_c}" font-size="11.2" font-weight="600">{html.escape(ln)}</text>')

    # =========================================================================
    # НИЖНЯЯ ЛЕГЕНДА BPMN 2.0 (y = 1194 .. 1298)
    # =========================================================================
    svg.append('<rect x="32" y="1194" width="2176" height="106" rx="10" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5" filter="url(#cardShadow)"/>')
    svg.append('<text x="56" y="1220" fill="#0F172A" font-size="13.5" font-weight="700">Условные обозначения BPMN 2.0:</text>')

    # Row 1
    svg.append('<circle cx="290" cy="1216" r="12" fill="#DCFCE7" stroke="#16A34A" stroke-width="2.2"/>')
    svg.append('<text x="310" y="1220" fill="#1E293B" font-size="12" font-weight="600">Начало</text>')

    svg.append('<circle cx="385" cy="1216" r="12" fill="#F0FDF4" stroke="#991B1B" stroke-width="3.2"/>')
    svg.append('<text x="405" y="1220" fill="#1E293B" font-size="12" font-weight="600">Завершение</text>')

    svg.append('<circle cx="510" cy="1216" r="12" fill="#FEE2E2" stroke="#DC2626" stroke-width="3.2"/>')
    svg.append('<path d="M 507 1220 L 509.5 1215 L 511 1217 L 513 1212 L 510.5 1217 L 509 1215 Z" fill="#DC2626" stroke="#DC2626" stroke-width="1"/>')
    svg.append('<text x="530" y="1220" fill="#1E293B" font-size="12" font-weight="600">Ошибка / отказ</text>')

    svg.append('<rect x="655" y="1201" width="42" height="28" rx="5" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.6"/>')
    svg.append(render_task_icon("userTask", 661, 1201))
    svg.append('<text x="705" y="1220" fill="#1E293B" font-size="12" font-weight="600">Задача пользователя (CRM)</text>')

    svg.append('<rect x="910" y="1201" width="42" height="28" rx="5" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>')
    svg.append(render_task_icon("serviceTask", 916, 1201))
    svg.append('<text x="960" y="1220" fill="#1E293B" font-size="12" font-weight="600">Автоматическая операция системы</text>')

    svg.append('<rect x="1205" y="1201" width="42" height="28" rx="5" fill="#F5F3FF" stroke="#7C3AED" stroke-width="1.6"/>')
    svg.append(render_task_icon("businessRuleTask", 1211, 1201))
    svg.append('<text x="1255" y="1220" fill="#1E293B" font-size="12" font-weight="600">Проверка бизнес-правил</text>')

    svg.append('<rect x="1450" y="1201" width="42" height="28" rx="5" fill="#ECFDF5" stroke="#059669" stroke-width="1.6"/>')
    svg.append(render_task_icon("sendTask", 1456, 1201))
    svg.append('<text x="1500" y="1220" fill="#1E293B" font-size="12" font-weight="600">Отправка / получение сообщения</text>')

    svg.append('<polygon points="1750,1201 1765,1215 1750,1229 1735,1215" fill="#FEF9C3" stroke="#CA8A04" stroke-width="1.8"/>')
    svg.append('<line x1="1745" y1="1210" x2="1755" y2="1220" stroke="#92400E" stroke-width="2"/>')
    svg.append('<line x1="1755" y1="1210" x2="1745" y2="1220" stroke="#92400E" stroke-width="2"/>')
    svg.append('<text x="1775" y="1220" fill="#1E293B" font-size="12" font-weight="600">Шлюз выбора (XOR)</text>')

    # Row 2
    svg.append('<line x1="56" y1="1268" x2="112" y2="1268" stroke="#334155" stroke-width="1.8" marker-end="url(#arrowSeq)"/>')
    svg.append('<text x="122" y="1272" fill="#1E293B" font-size="12" font-weight="600">Поток управления</text>')

    svg.append('<line x1="275" y1="1268" x2="335" y2="1268" stroke="#0284C7" stroke-width="1.8" stroke-dasharray="7,4" marker-start="url(#circleMsgStart)" marker-end="url(#arrowMsgEnd)"/>')
    svg.append('<text x="345" y="1272" fill="#1E293B" font-size="12" font-weight="600">Обмен сообщениями между участниками</text>')

    svg.append('<line x1="640" y1="1268" x2="692" y2="1268" stroke="#16A34A" stroke-width="1.65" stroke-dasharray="4,3" marker-end="url(#arrowData)"/>')
    svg.append('<text x="702" y="1272" fill="#1E293B" font-size="12" font-weight="600">Сохранение данных в БД</text>')

    svg.append('<rect x="895" y="1250" width="1290" height="32" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1"/>')
    svg.append('<text x="912" y="1270" fill="#334155" font-size="11.8" font-weight="600">Роли (RBAC):  <tspan fill="#1E40AF">Администратор сети</tspan> — полный доступ (клубы, тарифы, тренеры)  ·  <tspan fill="#0369A1">Администратор клуба</tspan> — клиенты, абонементы, расписание, касса  ·  <tspan fill="#059669">Отдел продаж</tspan> — клиенты и абонементы  ·  <tspan fill="#B45309">Бухгалтер</tspan> — финансы и касса</text>')

    svg.append("</svg>")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(svg))


def render_png_from_svg(svg_path: str, png_path: str) -> None:
    chrome = next((p for p in CHROME_CANDIDATES if os.path.exists(p)), None)
    if not chrome:
        raise RuntimeError("Не найден бинарник Chromium/Chrome для рендеринга PNG.")

    abs_svg = os.path.abspath(svg_path)
    abs_png = os.path.abspath(png_path)
    html_path = os.path.join(os.path.dirname(abs_png), "_bpmn_render_tmp.html")
    with open(abs_svg, "r", encoding="utf-8") as f:
        svg_content = f.read()

    html_doc = (
        "<!DOCTYPE html><html><head><meta charset='utf-8'>"
        "<style>html,body{margin:0;padding:0;background:#F1F5F9;overflow:hidden;}</style>"
        f"</head><body>{svg_content}</body></html>"
    )
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html_doc)

    try:
        file_url = "file:///" + html_path.replace(os.sep, "/")
        cmd = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--force-device-scale-factor=1",
            f"--window-size={CANVAS_W},{CANVAS_H}",
            "--hide-scrollbars",
            f"--screenshot={abs_png}",
            file_url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if res.returncode != 0 or not os.path.exists(abs_png):
            raise RuntimeError(f"Ошибка рендеринга PNG: {res.stderr}")
    finally:
        if os.path.exists(html_path):
            os.remove(html_path)


def main() -> None:
    os.makedirs("docs", exist_ok=True)
    model = build_simple_admin_bpmn()

    bpmn_path = os.path.join("docs", "bpmn_admin.bpmn")
    svg_path = os.path.join("docs", "bpmn_admin.svg")
    png_path = os.path.join("docs", "bpmn_admin.png")

    export_bpmn_xml(model, bpmn_path)
    render_svg(model, svg_path)
    render_png_from_svg(svg_path, png_path)

    print(f"Generated: {bpmn_path} ({os.path.getsize(bpmn_path)} bytes)")
    print(f"Generated: {svg_path} ({os.path.getsize(svg_path)} bytes)")
    print(f"Generated: {png_path} ({os.path.getsize(png_path)} bytes)")


if __name__ == "__main__":
    main()
