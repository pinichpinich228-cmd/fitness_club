import React, { useEffect, useState } from 'react';
import {
  Card,
  Table,
  Tag,
  Progress,
  Button,
  Space,
  Select,
  DatePicker,
  Drawer,
  Tabs,
  Modal,
  Form,
  Input,
  InputNumber,
  message,
  Popconfirm,
  Typography,
  Badge,
  Segmented,
  Descriptions,
} from 'antd';
import {
  PlusOutlined,
  ReloadOutlined,
  EyeOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  CalendarOutlined,
  AppstoreAddOutlined,
  EditOutlined,
  TableOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { WorkoutSession, Club, Client, Booking, WaitlistEntry, Trainer, Workout, Room } from '../types';
import { ScheduleCalendar } from '../components/ScheduleCalendar';
import { SessionCreateCalendarModal } from '../components/SessionCreateCalendarModal';

const { Text } = Typography;

const SESSION_STATUS_MAP: Record<string, { label: string; color: string }> = {
  SCHEDULED: { label: 'Запланировано', color: 'blue' },
  IN_PROGRESS: { label: 'Идёт сейчас', color: 'green' },
  COMPLETED: { label: 'Завершено', color: 'default' },
  CANCELLED: { label: 'Отменено', color: 'red' },
};

const BOOKING_STATUS_MAP: Record<string, { label: string; color: string }> = {
  CONFIRMED: { label: 'Подтверждено', color: 'green' },
  CANCELLED: { label: 'Отменено', color: 'default' },
  ATTENDED: { label: 'Посетил', color: 'blue' },
  NO_SHOW: { label: 'Не явился', color: 'red' },
};

const WAITLIST_STATUS_MAP: Record<string, { label: string; color: string }> = {
  WAITING: { label: 'В очереди (FIFO)', color: 'blue' },
  OFFERED: { label: 'Место предложено', color: 'gold' },
  CONVERTED: { label: 'Записан', color: 'green' },
  EXPIRED: { label: 'Истекло', color: 'default' },
  CANCELLED: { label: 'Отменено', color: 'red' },
};

export const SchedulePage: React.FC = () => {
  const { user } = useAuth();
  const canManageSchedule = user?.role_code === 'NETWORK_ADMIN' || user?.role_code === 'CLUB_ADMIN';
  const lockedClubId = user?.role_code === 'CLUB_ADMIN' ? user.home_club_id : undefined;

  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  // Filters & view mode
  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');
  const [selectedClub, setSelectedClub] = useState<number | undefined>(lockedClubId);
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [loading, setLoading] = useState(false);

  // Drawer details
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(null);
  const [sessionBookings, setSessionBookings] = useState<Booking[]>([]);
  const [sessionWaitlist, setSessionWaitlist] = useState<WaitlistEntry[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Book Modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookForm] = Form.useForm();
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Create Session Calendar Modal
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [createInitialStart, setCreateInitialStart] = useState<Dayjs | null>(null);
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);

  // Create Workout Program Modal
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [workoutSubmitting, setWorkoutSubmitting] = useState(false);
  const [workoutForm] = Form.useForm();

  // Reschedule Session Modal
  const [rescheduleTarget, setRescheduleTarget] = useState<WorkoutSession | null>(null);
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleForm] = Form.useForm();

  // Cancel Session Modal
  const [cancelTarget, setCancelTarget] = useState<WorkoutSession | null>(null);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelForm] = Form.useForm();

  const loadSessions = async (clubId?: number, date?: Dayjs | null, order: 'asc' | 'desc' = 'asc') => {
    setLoading(true);
    try {
      const params: Record<string, any> = { sort_order: order };
      if (clubId) params.club_id = clubId;
      if (date) params.date = date.format('YYYY-MM-DD');

      const res = await api.get<WorkoutSession[]>('/schedule/sessions', { params });
      setSessions(res.data);
    } catch {
      message.error('Не удалось загрузить расписание');
    } finally {
      setLoading(false);
    }
  };

  const loadInitial = async () => {
    try {
      const [clubsRes, clientsRes, trainersRes, workoutsRes] = await Promise.all([
        api.get<Club[]>('/clubs/'),
        api.get<Client[]>('/clients/').catch(() => ({ data: [] as Client[] })),
        api.get<Trainer[]>('/trainers/').catch(() => ({ data: [] as Trainer[] })),
        api.get<Workout[]>('/schedule/workouts').catch(() => ({ data: [] as Workout[] })),
      ]);
      setClubs(clubsRes.data);
      setClients(clientsRes.data);
      setTrainers(trainersRes.data);
      setWorkouts(workoutsRes.data);
    } catch {
      // ignore
    }
    loadSessions(selectedClub, selectedDate, sortOrder);
  };

  useEffect(() => {
    loadInitial();
  }, []);

  const openSessionDetails = async (session: WorkoutSession) => {
    setActiveSession(session);
    setDrawerLoading(true);
    try {
      const [bookingsRes, waitlistRes] = await Promise.all([
        api.get<Booking[]>(`/schedule/sessions/${session.id}/bookings`),
        api.get<WaitlistEntry[]>('/schedule/waitlist', { params: { session_id: session.id } }),
      ]);
      setSessionBookings(bookingsRes.data);
      setSessionWaitlist(waitlistRes.data);
    } catch {
      message.error('Ошибка загрузки участников сессии');
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleBookSubmit = async (values: { session_id: number; client_id: number }) => {
    setBookingSubmitting(true);
    try {
      const res = await api.post(`/schedule/sessions/${values.session_id}/book`, {
        session_id: values.session_id,
        client_id: values.client_id,
      });
      if (res.data.type === 'WAITLIST') {
        message.warning(res.data.message);
      } else {
        message.success(res.data.message);
      }
      setBookModalOpen(false);
      bookForm.resetFields();
      await loadSessions(selectedClub, selectedDate, sortOrder);
      if (activeSession && activeSession.id === values.session_id) {
        const updated = (await api.get<WorkoutSession[]>('/schedule/sessions')).data.find(
          (s) => s.id === activeSession.id
        );
        if (updated) openSessionDetails(updated);
      }
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при записи клиента');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    try {
      const res = await api.post(`/schedule/bookings/${bookingId}/cancel`, null, {
        params: { reason: 'Отменено администратором клуба' },
      });
      if (res.data.promoted_client_id) {
        message.success(
          `Запись отменена. Клиент #${res.data.promoted_client_id} был первым в FIFO-очереди и записан на освободившееся место автоматически.`
        );
      } else {
        message.success('Запись успешно отменена');
      }
      await loadSessions(selectedClub, selectedDate, sortOrder);
      if (activeSession) {
        const updated = (await api.get<WorkoutSession[]>('/schedule/sessions')).data.find(
          (s) => s.id === activeSession.id
        );
        if (updated) openSessionDetails(updated);
      }
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось отменить запись');
    }
  };

  const openCreateSessionAt = (start?: Dayjs | null) => {
    setCreateInitialStart(start || null);
    setSessionModalOpen(true);
  };

  const handleCreateWorkout = async (values: any) => {
    setWorkoutSubmitting(true);
    try {
      await api.post('/schedule/workouts', values);
      message.success('Новая программа тренировок успешно добавлена в каталог!');
      setWorkoutModalOpen(false);
      workoutForm.resetFields();
      const updatedWorkouts = await api.get<Workout[]>('/schedule/workouts');
      setWorkouts(updatedWorkouts.data);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при добавлении программы');
    } finally {
      setWorkoutSubmitting(false);
    }
  };

  const openRescheduleModal = (session: WorkoutSession) => {
    setRescheduleTarget(session);
    const club = clubs.find((c) => c.id === session.club_id);
    setAvailableRooms(club?.rooms || []);
    rescheduleForm.setFieldsValue({
      time_range: [dayjs(session.start_time), dayjs(session.end_time)],
      room_id: session.room_id,
      trainer_id: session.trainer_id,
      reason: '',
    });
  };

  const handleRescheduleSession = async (values: any) => {
    if (!rescheduleTarget) return;
    setRescheduleSubmitting(true);
    try {
      await api.post(`/schedule/sessions/${rescheduleTarget.id}/reschedule`, {
        start_time: dayjs(values.time_range[0]).format('YYYY-MM-DD HH:mm:00'),
        end_time: dayjs(values.time_range[1]).format('YYYY-MM-DD HH:mm:00'),
        room_id: values.room_id,
        trainer_id: values.trainer_id,
        reason: values.reason || undefined,
      });
      message.success('Тренировка успешно перенесена! Клиенты получили уведомление.');
      const rescheduledId = rescheduleTarget.id;
      setRescheduleTarget(null);
      rescheduleForm.resetFields();
      if (activeSession?.id === rescheduledId) {
        setActiveSession(null);
      }
      loadSessions(selectedClub, viewMode === 'calendar' ? null : selectedDate, sortOrder);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось перенести тренировку');
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const handleCancelSession = async (values: any) => {
    if (!cancelTarget) return;
    setCancelSubmitting(true);
    try {
      const res = await api.post(`/schedule/sessions/${cancelTarget.id}/cancel`, {
        reason: values.reason || 'Отменено администратором клуба',
      });
      message.success(res.data?.message || 'Тренировка отменена');
      const cancelledId = cancelTarget.id;
      setCancelTarget(null);
      cancelForm.resetFields();
      if (activeSession?.id === cancelledId) {
        setActiveSession(null);
      }
      loadSessions(selectedClub, viewMode === 'calendar' ? null : selectedDate, sortOrder);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось отменить тренировку');
    } finally {
      setCancelSubmitting(false);
    }
  };

  return (
    <Card
      title="Расписание групповых программ и лист ожидания (FIFO)"
      extra={
        <Space wrap>
          <Segmented
            value={viewMode}
            onChange={(val) => {
              const nextMode = val as 'calendar' | 'table';
              setViewMode(nextMode);
              if (nextMode === 'calendar' && selectedDate) {
                setSelectedDate(null);
                loadSessions(selectedClub, null, sortOrder);
              }
            }}
            options={[
              { label: 'Календарь', value: 'calendar', icon: <CalendarOutlined /> },
              { label: 'Таблица', value: 'table', icon: <TableOutlined /> },
            ]}
          />
          <Select
            allowClear
            placeholder="Все клубы сети"
            style={{ width: 220 }}
            value={selectedClub}
            onChange={(val) => {
              setSelectedClub(val);
              loadSessions(val, viewMode === 'calendar' ? null : selectedDate, sortOrder);
            }}
            options={clubs.map((c) => ({ label: c.name, value: c.id }))}
          />
          {viewMode === 'table' && (
            <>
              <DatePicker
                placeholder="Фильтр по дате"
                allowClear
                value={selectedDate}
                onChange={(d) => {
                  setSelectedDate(d);
                  loadSessions(selectedClub, d, sortOrder);
                }}
                format="YYYY-MM-DD"
              />
              <Select
                value={sortOrder}
                style={{ width: 180 }}
                onChange={(ord) => {
                  setSortOrder(ord);
                  loadSessions(selectedClub, selectedDate, ord);
                }}
                options={[
                  { label: 'Сначала ближайшие ↑', value: 'asc' },
                  { label: 'Сначала поздние ↓', value: 'desc' },
                ]}
              />
            </>
          )}
          <Button
            icon={<ReloadOutlined />}
            onClick={() => loadSessions(selectedClub, viewMode === 'calendar' ? null : selectedDate, sortOrder)}
          >
            Обновить
          </Button>
          {canManageSchedule && (
            <>
              <Button icon={<AppstoreAddOutlined />} onClick={() => setWorkoutModalOpen(true)}>
                + Программа
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreateSessionAt(null)}>
                + Тренировка
              </Button>
              <Button
                type="primary"
                ghost
                onClick={() => {
                  bookForm.resetFields();
                  setBookModalOpen(true);
                }}
              >
                Записать клиента
              </Button>
            </>
          )}
        </Space>
      }
    >
      {viewMode === 'calendar' ? (
        <ScheduleCalendar
          sessions={sessions}
          clubs={clubs}
          selectedClub={selectedClub}
          lockedClubId={lockedClubId}
          canManageSchedule={canManageSchedule}
          onSelectSession={openSessionDetails}
          onCreateAtDateTime={(dt) => openCreateSessionAt(dt)}
        />
      ) : (
      <Table
        loading={loading}
        dataSource={sessions}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        columns={[
          {
            title: 'Программа тренировки',
            dataIndex: 'workout_name',
            key: 'workout_name',
            render: (name: string, record) => (
              <div>
                <b>{name}</b>
                <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.club_name}</div>
              </div>
            ),
          },
          { title: 'Зал / Студия', dataIndex: 'room_name', key: 'room_name' },
          { title: 'Инструктор', dataIndex: 'trainer_name', key: 'trainer_name' },
          {
            title: 'Дата и время',
            dataIndex: 'start_time',
            key: 'start_time',
            sorter: (a, b) => a.start_time.localeCompare(b.start_time),
            defaultSortOrder: 'ascend',
            render: (start: string, record) => (
              <div>
                <div>
                  <CalendarOutlined style={{ marginRight: 6, color: '#1677ff' }} />
                  <b>{start}</b>
                </div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  до {record.end_time.split(' ')[1] || record.end_time}
                </Text>
              </div>
            ),
          },
          {
            title: 'Заполняемость зала',
            key: 'capacity',
            width: 190,
            render: (_, record) => {
              const pct = Math.round((record.booked_count / record.capacity) * 100);
              const isClosed = record.status === 'COMPLETED' || record.status === 'CANCELLED';
              return (
                <div>
                  <Progress
                    percent={pct}
                    size="small"
                    status={isClosed ? 'normal' : pct >= 100 ? 'exception' : 'active'}
                    format={() => `${record.booked_count} из ${record.capacity}`}
                  />
                  <div style={{ fontSize: 11, color: '#8c8c8c' }}>
                    {record.status === 'COMPLETED'
                      ? 'Занятие завершено'
                      : record.status === 'CANCELLED'
                      ? 'Занятие отменено'
                      : `Свободно: ${Math.max(0, record.capacity - record.booked_count)} мест`}
                  </div>
                </div>
              );
            },
          },
          {
            title: 'Лист ожидания',
            dataIndex: 'waitlist_count',
            key: 'waitlist_count',
            render: (cnt: number, record) => {
              if (record.status === 'COMPLETED' || record.status === 'CANCELLED') {
                return <Tag color="default">Закрыта</Tag>;
              }
              return cnt > 0 ? (
                <Tag color="orange" icon={<ClockCircleOutlined />}>
                  В очереди: {cnt} чел.
                </Tag>
              ) : (
                <Tag color="default">Очередь пуста</Tag>
              );
            },
          },
          {
            title: 'Статус',
            dataIndex: 'status',
            key: 'status',
            render: (st: string) => {
              const info = SESSION_STATUS_MAP[st] || { label: st, color: 'default' };
              return <Tag color={info.color}>{info.label}</Tag>;
            },
          },
          {
            title: 'Действия',
            key: 'actions',
            render: (_, record) => {
              const canModifySession =
                canManageSchedule &&
                record.status !== 'COMPLETED' &&
                record.status !== 'CANCELLED' &&
                (!lockedClubId || record.club_id === lockedClubId);
              return (
                <Space wrap size={[6, 6]}>
                  <Button size="small" icon={<EyeOutlined />} onClick={() => openSessionDetails(record)}>
                    Участники
                  </Button>
                  {canModifySession && (
                    <>
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        onClick={() => {
                          bookForm.setFieldsValue({ session_id: record.id });
                          setBookModalOpen(true);
                        }}
                      >
                        + Запись
                      </Button>
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => openRescheduleModal(record)}
                      >
                        Перенести
                      </Button>
                      <Button
                        size="small"
                        danger
                        icon={<CloseCircleOutlined />}
                        onClick={() => {
                          setCancelTarget(record);
                          cancelForm.setFieldsValue({ reason: 'Отменено администратором клуба' });
                        }}
                      >
                        Отменить
                      </Button>
                    </>
                  )}
                </Space>
              );
            },
          },
        ]}
      />
      )}

      {/* Drawer участников и листа ожидания */}
      <Drawer
        title={
          activeSession
            ? `${activeSession.workout_name} (${activeSession.booked_count}/${activeSession.capacity} мест)`
            : 'Детали сессии'
        }
        width={680}
        open={!!activeSession}
        onClose={() => setActiveSession(null)}
        extra={
          activeSession &&
          canManageSchedule &&
          activeSession.status !== 'COMPLETED' &&
          activeSession.status !== 'CANCELLED' ? (
            <Space>
              <Button
                size="small"
                type="primary"
                ghost
                onClick={() => {
                  bookForm.setFieldsValue({ session_id: activeSession.id });
                  setBookModalOpen(true);
                }}
              >
                + Запись
              </Button>
              {(!lockedClubId || activeSession.club_id === lockedClubId) && (
                <>
                  <Button size="small" icon={<EditOutlined />} onClick={() => openRescheduleModal(activeSession)}>
                    Перенести
                  </Button>
                  <Button
                    size="small"
                    danger
                    icon={<CloseCircleOutlined />}
                    onClick={() => {
                      setCancelTarget(activeSession);
                      cancelForm.setFieldsValue({ reason: 'Отменено администратором клуба' });
                    }}
                  >
                    Отменить
                  </Button>
                </>
              )}
            </Space>
          ) : null
        }
      >
        {activeSession && (
          <>
            <Descriptions size="small" bordered column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Клуб">{activeSession.club_name || '—'}</Descriptions.Item>
              <Descriptions.Item label="Зал">{activeSession.room_name || '—'}</Descriptions.Item>
              <Descriptions.Item label="Инструктор">{activeSession.trainer_name || '—'}</Descriptions.Item>
              <Descriptions.Item label="Статус">
                <Tag color={(SESSION_STATUS_MAP[activeSession.status] || { color: 'default' }).color}>
                  {(SESSION_STATUS_MAP[activeSession.status] || { label: activeSession.status }).label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Время" span={2}>
                {activeSession.start_time} — {activeSession.end_time.slice(11, 16) || activeSession.end_time}
              </Descriptions.Item>
            </Descriptions>
            <Tabs
            items={[
              {
                key: 'bookings',
                label: (
                  <Space>
                    Записанные клиенты
                    <Badge count={sessionBookings.filter((b) => b.status === 'CONFIRMED').length} color="#1677ff" />
                  </Space>
                ),
                children: (
                  <Table
                    loading={drawerLoading}
                    dataSource={sessionBookings}
                    rowKey="id"
                    size="small"
                    pagination={false}
                    columns={[
                      { title: 'Клиент', dataIndex: 'client_name', key: 'client_name', render: (v) => <b>{v}</b> },
                      { title: 'Время бронирования', dataIndex: 'booked_at', key: 'booked_at' },
                      {
                        title: 'Статус',
                        dataIndex: 'status',
                        key: 'status',
                        render: (st: string) => {
                          const info = BOOKING_STATUS_MAP[st] || { label: st, color: 'default' };
                          return <Tag color={info.color}>{info.label}</Tag>;
                        },
                      },
                      {
                        title: 'Действие',
                        key: 'action',
                        render: (_, b) =>
                          b.status === 'CONFIRMED' ? (
                            <Popconfirm
                              title="Отменить бронь клиента?"
                              description="Место освободится, и первый клиент из FIFO-очереди получит предложение."
                              onConfirm={() => handleCancelBooking(b.id)}
                              okText="Отменить бронь"
                              cancelText="Назад"
                            >
                              <Button size="small" danger icon={<CloseCircleOutlined />}>
                                Отменить
                              </Button>
                            </Popconfirm>
                          ) : null,
                      },
                    ]}
                  />
                ),
              },
              {
                key: 'waitlist',
                label: (
                  <Space>
                    Лист ожидания (FIFO)
                    <Badge count={sessionWaitlist.length} color="#fa8c16" />
                  </Space>
                ),
                children: (
                  <Table
                    loading={drawerLoading}
                    dataSource={sessionWaitlist}
                    rowKey="id"
                    size="small"
                    pagination={false}
                    columns={[
                      {
                        title: 'Позиция',
                        dataIndex: 'queue_position',
                        key: 'pos',
                        width: 90,
                        render: (p: number) => <Tag color="blue">#{p}</Tag>,
                      },
                      { title: 'Клиент', dataIndex: 'client_name', key: 'client_name', render: (v) => <b>{v}</b> },
                      {
                        title: 'Статус в очереди',
                        dataIndex: 'status',
                        key: 'status',
                        render: (st: string) => {
                          const info = WAITLIST_STATUS_MAP[st] || { label: st, color: 'default' };
                          return <Tag color={info.color}>{info.label}</Tag>;
                        },
                      },
                      {
                        title: 'Срок подтверждения',
                        dataIndex: 'offer_expires_at',
                        key: 'expires',
                        render: (v) => v || '—',
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
          </>
        )}
      </Drawer>

      {/* Модалка: Записать клиента */}
      <Modal
        title="Записать клиента на тренировку"
        open={bookModalOpen}
        onCancel={() => setBookModalOpen(false)}
        onOk={() => bookForm.submit()}
        confirmLoading={bookingSubmitting}
        okText="Записать"
        cancelText="Отмена"
      >
        <Form form={bookForm} layout="vertical" onFinish={handleBookSubmit}>
          <Form.Item
            label="Тренировка (сессия в расписании)"
            name="session_id"
            rules={[{ required: true, message: 'Выберите сессию' }]}
          >
            <Select
              placeholder="Выберите тренировку"
              options={sessions.map((s) => ({
                label: `${s.workout_name} — ${s.start_time} (${s.booked_count}/${s.capacity} мест)`,
                value: s.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            label="Клиент клуба"
            name="client_id"
            rules={[{ required: true, message: 'Выберите клиента' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Поиск клиента по ФИО или телефону"
              options={clients.map((c) => ({
                label: `${c.last_name} ${c.first_name} (${c.phone})`,
                value: c.id,
              }))}
            />
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>
            * Если все места на занятии уже заняты, система автоматически поставит клиента в конец FIFO листа ожидания.
          </Text>
        </Form>
      </Modal>

      {/* Модалка: Поставить тренировку в календарь */}
      <SessionCreateCalendarModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        onSuccess={() => loadSessions(selectedClub, viewMode === 'calendar' ? null : selectedDate, sortOrder)}
        clubs={clubs}
        workouts={workouts}
        trainers={trainers}
        sessions={sessions}
        initialClubId={selectedClub}
        lockedClubId={lockedClubId}
        initialStart={createInitialStart}
      />

      {/* Модалка: Создать программу тренировок */}
      <Modal
        title="Создать новую программу тренировок (вид занятий)"
        open={workoutModalOpen}
        onCancel={() => setWorkoutModalOpen(false)}
        onOk={() => workoutForm.submit()}
        confirmLoading={workoutSubmitting}
        okText="Создать программу"
        cancelText="Отмена"
      >
        <Form
          form={workoutForm}
          layout="vertical"
          onFinish={handleCreateWorkout}
          initialValues={{
            category_id: 1,
            duration_minutes: 55,
            intensity_level: 3,
          }}
        >
          <Form.Item
            label="Название программы на русском"
            name="name"
            rules={[{ required: true, message: 'Введите название программы' }]}
          >
            <Input placeholder="Сайкл-марафон / Пилатес на реформерах / Стретчинг" />
          </Form.Item>

          <Form.Item label="Категория" name="category_id" rules={[{ required: true }]}>
            <Select
              options={[
                { label: 'Силовой и функциональный тренинг', value: 1 },
                { label: 'Mind & Body (Йога, пилатес, стретчинг)', value: 2 },
                { label: 'Водные программы и плавание', value: 3 },
                { label: 'Детские программы (Kids)', value: 4 },
              ]}
            />
          </Form.Item>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Длительность (минут)" name="duration_minutes" rules={[{ required: true }]} style={{ flex: 1 }}>
              <InputNumber min={15} max={180} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Уровень интенсивности (1-5)" name="intensity_level" rules={[{ required: true }]} style={{ flex: 1 }}>
              <InputNumber min={1} max={5} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Form.Item label="Описание программы" name="description">
            <Input.TextArea rows={2} placeholder="Подробное описание упражнений, пользы и целевой аудитории" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модалка: Перенос тренировки */}
      <Modal
        title={rescheduleTarget ? `Перенести тренировку: ${rescheduleTarget.workout_name}` : 'Перенести тренировку'}
        open={!!rescheduleTarget}
        onCancel={() => {
          setRescheduleTarget(null);
          rescheduleForm.resetFields();
        }}
        onOk={() => rescheduleForm.submit()}
        confirmLoading={rescheduleSubmitting}
        okText="Сохранить перенос"
        cancelText="Назад"
        width={520}
      >
        <Form form={rescheduleForm} layout="vertical" onFinish={handleRescheduleSession}>
          <Form.Item
            label="Новые дата и время (Начало — Окончание)"
            name="time_range"
            rules={[{ required: true, message: 'Выберите новое время тренировки' }]}
          >
            <DatePicker.RangePicker
              showTime={{ format: 'HH:mm' }}
              format="YYYY-MM-DD HH:mm"
              style={{ width: '100%' }}
              placeholder={['Новое начало', 'Новое окончание']}
            />
          </Form.Item>
          <Form.Item label="Зал / Студия" name="room_id" rules={[{ required: true, message: 'Выберите зал' }]}>
            <Select
              options={availableRooms.map((r) => ({
                label: `${r.name} (вместимость ${r.capacity} чел.)`,
                value: r.id,
              }))}
            />
          </Form.Item>
          <Form.Item label="Инструктор" name="trainer_id" rules={[{ required: true, message: 'Выберите инструктора' }]}>
            <Select
              options={trainers.map((t) => ({
                label: `${t.full_name} (${t.title})`,
                value: t.user_id,
              }))}
            />
          </Form.Item>
          <Form.Item label="Причина / комментарий для клиентов" name="reason">
            <Input placeholder="Например: замена инструктора или техническое обслуживание зала" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модалка: Отмена тренировки */}
      <Modal
        title={cancelTarget ? `Отменить тренировку: ${cancelTarget.workout_name}` : 'Отменить тренировку'}
        open={!!cancelTarget}
        onCancel={() => {
          setCancelTarget(null);
          cancelForm.resetFields();
        }}
        onOk={() => cancelForm.submit()}
        confirmLoading={cancelSubmitting}
        okText="Подтвердить отмену"
        okButtonProps={{ danger: true }}
        cancelText="Назад"
      >
        <p>
          Все активные записи клиентов ({cancelTarget?.booked_count || 0}) и лист ожидания ({cancelTarget?.waitlist_count || 0})
          будут автоматически отменены, а клиенты получат уведомление.
        </p>
        <Form form={cancelForm} layout="vertical" onFinish={handleCancelSession}>
          <Form.Item
            label="Причина отмены"
            name="reason"
            rules={[{ required: true, message: 'Укажите причину отмены' }]}
          >
            <Input placeholder="Например: болезнь инструктора или закрытие зала" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
