import React, { useEffect, useState } from 'react';
import {
  Card,
  Table,
  Tag,
  Progress,
  Button,
  Space,
  Select,
  Drawer,
  Tabs,
  Modal,
  Form,
  message,
  Popconfirm,
  Typography,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  ReloadOutlined,
  EyeOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { api } from '../api/client';
import { WorkoutSession, Club, Client, Booking, WaitlistEntry } from '../types';

const { Text } = Typography;

export const SchedulePage: React.FC = () => {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClub, setSelectedClub] = useState<number | undefined>();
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

  const loadSessions = async (clubId?: number) => {
    setLoading(true);
    try {
      const params: Record<string, any> = {};
      if (clubId) params.club_id = clubId;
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
      const [clubsRes, clientsRes] = await Promise.all([
        api.get<Club[]>('/clubs/'),
        api.get<Client[]>('/clients/').catch(() => ({ data: [] as Client[] })),
      ]);
      setClubs(clubsRes.data);
      setClients(clientsRes.data);
    } catch {
      // ignore optional errors
    }
    loadSessions(selectedClub);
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
      message.error('Ошибка загрузки записей сессии');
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
      await loadSessions(selectedClub);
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
          `Запись отменена! Клиент #${res.data.promoted_client_id} из FIFO-очереди получил предложение (OFFERED на 2 часа).`
        );
      } else {
        message.success('Запись успешно отменена');
      }
      await loadSessions(selectedClub);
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

  return (
    <Card
      title="Расписание групповых программ и лист ожидания (FIFO)"
      extra={
        <Space>
          <Select
            allowClear
            placeholder="Все клубы сети"
            style={{ width: 220 }}
            value={selectedClub}
            onChange={(val) => {
              setSelectedClub(val);
              loadSessions(val);
            }}
            options={clubs.map((c) => ({ label: c.name, value: c.id }))}
          />
          <Button icon={<ReloadOutlined />} onClick={() => loadSessions(selectedClub)}>
            Обновить
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              bookForm.resetFields();
              setBookModalOpen(true);
            }}
          >
            Записать клиента
          </Button>
        </Space>
      }
    >
      <Table
        loading={loading}
        dataSource={sessions}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        columns={[
          {
            title: 'Тренировка',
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
          { title: 'Тренер', dataIndex: 'trainer_name', key: 'trainer_name' },
          {
            title: 'Дата и время',
            dataIndex: 'start_time',
            key: 'start_time',
            render: (start: string, record) => (
              <div>
                <div>{start}</div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  до {record.end_time.split(' ')[1] || record.end_time}
                </Text>
              </div>
            ),
          },
          {
            title: 'Заполняемость',
            key: 'capacity',
            width: 190,
            render: (_, record) => {
              const pct = Math.round((record.booked_count / record.capacity) * 100);
              return (
                <div>
                  <Progress
                    percent={pct}
                    size="small"
                    status={pct >= 100 ? 'exception' : 'active'}
                    format={() => `${record.booked_count}/${record.capacity}`}
                  />
                </div>
              );
            },
          },
          {
            title: 'Лист ожидания',
            dataIndex: 'waitlist_count',
            key: 'waitlist_count',
            render: (cnt: number) =>
              cnt > 0 ? (
                <Tag color="orange" icon={<ClockCircleOutlined />}>
                  В очереди: {cnt}
                </Tag>
              ) : (
                <Tag color="default">Нет</Tag>
              ),
          },
          {
            title: 'Действия',
            key: 'actions',
            render: (_, record) => (
              <Space>
                <Button size="small" icon={<EyeOutlined />} onClick={() => openSessionDetails(record)}>
                  Участники
                </Button>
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
              </Space>
            ),
          },
        ]}
      />

      <Drawer
        title={
          activeSession
            ? `${activeSession.workout_name} (${activeSession.booked_count}/${activeSession.capacity})`
            : 'Детали сессии'
        }
        width={620}
        open={!!activeSession}
        onClose={() => setActiveSession(null)}
      >
        {activeSession && (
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
                      { title: 'Клиент', dataIndex: 'client_name', key: 'client_name' },
                      { title: 'Время записи', dataIndex: 'booked_at', key: 'booked_at' },
                      {
                        title: 'Статус',
                        dataIndex: 'status',
                        key: 'status',
                        render: (st: string) => (
                          <Tag color={st === 'CONFIRMED' ? 'green' : 'default'}>{st}</Tag>
                        ),
                      },
                      {
                        title: 'Действие',
                        key: 'action',
                        render: (_, b) =>
                          b.status === 'CONFIRMED' ? (
                            <Popconfirm
                              title="Отменить бронь?"
                              description="Место освободится, и первый клиент в FIFO-очереди получит приглашение."
                              onConfirm={() => handleCancelBooking(b.id)}
                              okText="Да, отменить"
                              cancelText="Нет"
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
                      { title: 'Поз.', dataIndex: 'queue_position', key: 'pos', width: 60 },
                      { title: 'Клиент', dataIndex: 'client_name', key: 'client_name' },
                      {
                        title: 'Статус',
                        dataIndex: 'status',
                        key: 'status',
                        render: (st: string) => (
                          <Tag color={st === 'OFFERED' ? 'gold' : st === 'WAITING' ? 'blue' : 'default'}>
                            {st}
                          </Tag>
                        ),
                      },
                      {
                        title: 'Предложение до',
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
        )}
      </Drawer>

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
            label="Тренировка (сессия)"
            name="session_id"
            rules={[{ required: true, message: 'Выберите сессию' }]}
          >
            <Select
              placeholder="Выберите тренировку"
              options={sessions.map((s) => ({
                label: `${s.workout_name} — ${s.start_time} (${s.booked_count}/${s.capacity})`,
                value: s.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            label="Клиент"
            name="client_id"
            rules={[{ required: true, message: 'Выберите клиента' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Выберите клиента"
              options={clients.map((c) => ({
                label: `${c.last_name} ${c.first_name} (${c.phone})`,
                value: c.id,
              }))}
            />
          </Form.Item>
          <Text type="secondary" style={{ fontSize: 12 }}>
            * Если все места на тренировке уже заняты, система автоматически поставит клиента в конец FIFO листа ожидания.
          </Text>
        </Form>
      </Modal>
    </Card>
  );
};
