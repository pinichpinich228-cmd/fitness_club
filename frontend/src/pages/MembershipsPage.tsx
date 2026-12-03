import React, { useEffect, useState } from 'react';
import {
  Card,
  Table,
  Tag,
  Button,
  Space,
  Select,
  Tabs,
  Modal,
  Form,
  DatePicker,
  Input,
  InputNumber,
  Switch,
  Popconfirm,
  message,
  Typography,
  Row,
  Col,
  Dropdown,
  Badge,
  Alert,
} from 'antd';
import {
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  DollarOutlined,
  DownOutlined,
  IdcardOutlined,
  CheckOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Membership, Tariff, Club, Client } from '../types';
import { RenewMembershipModal } from '../components/RenewMembershipModal';
import { IssueMembershipModal } from '../components/IssueMembershipModal';

const { RangePicker } = DatePicker;
const { Text } = Typography;

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  ACTIVE: { label: 'Активен', color: 'green' },
  FROZEN: { label: 'Заморожен', color: 'cyan' },
  EXPIRED: { label: 'Истёк', color: 'default' },
  PENDING: { label: 'Заявка (ожидает)', color: 'gold' },
  TERMINATED: { label: 'Расторгнут / отклонён', color: 'red' },
};

const formatDaysLeft = (days?: number | null) => {
  if (days === undefined || days === null) return null;
  if (days > 0) {
    const lastTwo = days % 100;
    const lastOne = days % 10;
    let word = 'дней';
    if (lastTwo >= 11 && lastTwo <= 19) word = 'дней';
    else if (lastOne === 1) word = 'день';
    else if (lastOne >= 2 && lastOne <= 4) word = 'дня';

    if (days <= 7) return { text: `Истекает: ${days} ${word}`, color: 'volcano' };
    if (days <= 30) return { text: `Осталось: ${days} ${word}`, color: 'orange' };
    return { text: `Осталось: ${days} ${word}`, color: 'green' };
  } else if (days === 0) {
    return { text: 'Истекает сегодня!', color: 'red' };
  } else {
    const abs = Math.abs(days);
    return { text: `Истёк ${abs} дн. назад`, color: 'default' };
  }
};

export const MembershipsPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManageTariffs = user?.role_code === 'NETWORK_ADMIN';
  const activeTab = searchParams.get('tab') || 'contracts';

  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Membership[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  // Freeze modal
  const [freezeTarget, setFreezeTarget] = useState<Membership | null>(null);
  const [freezing, setFreezing] = useState(false);
  const [freezeForm] = Form.useForm();

  // Renew modal
  const [renewTarget, setRenewTarget] = useState<Membership | null>(null);
  const [renewOpen, setRenewOpen] = useState(false);

  // Issue modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);

  // Create Tariff Modal
  const [tariffModalOpen, setTariffModalOpen] = useState(false);
  const [tariffSubmitting, setTariffSubmitting] = useState(false);
  const [tariffForm] = Form.useForm();

  // Edit Tariff Modal
  const [editTariffModalOpen, setEditTariffModalOpen] = useState(false);
  const [editingTariff, setEditingTariff] = useState<Tariff | null>(null);
  const [tariffUpdating, setTariffUpdating] = useState(false);
  const [editTariffForm] = Form.useForm();

  const loadData = async (status?: string) => {
    setLoading(true);
    try {
      const [memRes, pendingRes, tarRes, clubRes, clientRes] = await Promise.all([
        api.get<Membership[]>('/memberships/', { params: status ? { status } : undefined }),
        api.get<Membership[]>('/memberships/', { params: { status: 'PENDING' } }),
        api.get<Tariff[]>('/memberships/tariffs'),
        api.get<Club[]>('/clubs/'),
        api.get<Client[]>('/clients/'),
      ]);
      setMemberships(memRes.data);
      setPendingRequests(pendingRes.data);
      setTariffs(tarRes.data);
      setClubs(clubRes.data);
      setClients(clientRes.data);
    } catch {
      message.error('Не удалось загрузить абонементы');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFreeze = async (values: { range: [Dayjs, Dayjs]; reason: string }) => {
    if (!freezeTarget) return;
    setFreezing(true);
    try {
      const res = await api.post(`/memberships/${freezeTarget.id}/freeze`, {
        start_date: values.range[0].format('YYYY-MM-DD'),
        end_date: values.range[1].format('YYYY-MM-DD'),
        reason: values.reason,
      });
      message.success(
        `${res.data.message}. Новая дата окончания: ${res.data.new_end_date} (остаток: ${res.data.remaining_freeze_days} дн.)`
      );
      setFreezeTarget(null);
      freezeForm.resetFields();
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка оформления заморозки');
    } finally {
      setFreezing(false);
    }
  };

  const handleUnfreeze = async (membershipId: number) => {
    try {
      const res = await api.post(`/memberships/${membershipId}/unfreeze`);
      message.success(res.data.message || 'Абонемент успешно разморожен!');
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось разморозить абонемент');
    }
  };

  const handleApproveRequest = async (membershipId: number, withPayment = false, amount = 0) => {
    try {
      const res = await api.post(`/memberships/${membershipId}/approve`, {
        with_payment: withPayment,
        amount,
        payment_method: 'CASH',
      });
      message.success(res.data.message || 'Заявка одобрена, абонемент активирован!');
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось одобрить заявку');
    }
  };

  const handleRejectRequest = async (membershipId: number) => {
    try {
      const res = await api.post(`/memberships/${membershipId}/reject`);
      message.success(res.data.message || 'Заявка отклонена');
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось отклонить заявку');
    }
  };

  const handleCreateTariff = async (values: any) => {
    setTariffSubmitting(true);
    try {
      await api.post('/memberships/tariffs', {
        ...values,
        is_multiclub: values.is_multiclub ? 1 : 0,
        is_freeze_allowed: values.is_freeze_allowed ? 1 : 0,
        is_children_only: values.is_children_only ? 1 : 0,
      });
      message.success('Новый тариф успешно создан и добавлен в каталог!');
      setTariffModalOpen(false);
      tariffForm.resetFields();
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при создании тарифа');
    } finally {
      setTariffSubmitting(false);
    }
  };

  const openEditTariffModal = (tariff: Tariff) => {
    setEditingTariff(tariff);
    editTariffForm.setFieldsValue({
      name: tariff.name,
      price: tariff.price,
      duration_days: tariff.duration_days,
      is_multiclub: tariff.is_multiclub === 1,
      is_freeze_allowed: tariff.is_freeze_allowed === 1,
      is_children_only: tariff.is_children_only === 1,
      max_freeze_days: tariff.max_freeze_days,
      min_freeze_duration: tariff.min_freeze_duration,
      description: tariff.description,
      is_active: tariff.is_active === 1,
    });
    setEditTariffModalOpen(true);
  };

  const handleEditTariff = async (values: any) => {
    if (!editingTariff) return;
    setTariffUpdating(true);
    try {
      await api.put(`/memberships/tariffs/${editingTariff.id}`, {
        ...values,
        is_multiclub: values.is_multiclub ? 1 : 0,
        is_freeze_allowed: values.is_freeze_allowed ? 1 : 0,
        is_children_only: values.is_children_only ? 1 : 0,
        is_active: values.is_active ? 1 : 0,
      });
      message.success('Данные тарифа успешно обновлены!');
      setEditTariffModalOpen(false);
      setEditingTariff(null);
      editTariffForm.resetFields();
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при сохранении тарифа');
    } finally {
      setTariffUpdating(false);
    }
  };

  const handleDeleteTariff = async (tariffId: number) => {
    try {
      const res = await api.delete(`/memberships/tariffs/${tariffId}`);
      message.success(res.data?.message || 'Тариф успешно удалён');
      loadData(statusFilter);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось удалить тариф');
    }
  };

  return (
    <Card>
      <Tabs
        activeKey={activeTab}
        onChange={(key) => setSearchParams(key === 'contracts' ? {} : { tab: key })}
        items={[
          {
            key: 'requests',
            label: (
              <Badge count={pendingRequests.length} offset={[10, 0]} size="small">
                <span>Заявки клиентов</span>
              </Badge>
            ),
            children: (
              <>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message="Входящие заявки на оформление абонемента из личного кабинета"
                  description="Вы можете подтвердить заявку (абонемент активируется в системе) или отклонить её."
                />
                <Table
                  loading={loading}
                  dataSource={pendingRequests}
                  rowKey="id"
                  locale={{ emptyText: 'Новых заявок на оформление нет' }}
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: '№ Заявки', dataIndex: 'contract_number', key: 'contract', render: (v) => <b>{v}</b> },
                    { title: 'Клиент', dataIndex: 'client_name', key: 'client' },
                    { title: 'Тариф', dataIndex: 'tariff_name', key: 'tariff' },
                    { title: 'Клуб', dataIndex: 'home_club_name', key: 'club' },
                    {
                      title: 'Запрошенный срок',
                      key: 'dates',
                      render: (_, r) => `${r.start_date} → ${r.end_date}`,
                    },
                    { title: 'Дата заявки', dataIndex: 'purchased_at', key: 'purchased_at' },
                    {
                      title: 'Действия',
                      key: 'actions',
                      render: (_, r) => (
                        <Space>
                          <Popconfirm
                            title="Одобрить заявку и активировать абонемент?"
                            onConfirm={() => handleApproveRequest(r.id, false, 0)}
                            okText="Одобрить"
                            cancelText="Отмена"
                          >
                            <Button type="primary" size="small" icon={<CheckOutlined />}>
                              Одобрить
                            </Button>
                          </Popconfirm>
                          <Popconfirm
                            title="Отклонить заявку клиента?"
                            onConfirm={() => handleRejectRequest(r.id)}
                            okText="Отклонить"
                            cancelText="Назад"
                          >
                            <Button danger size="small" icon={<CloseOutlined />}>
                              Отклонить
                            </Button>
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'contracts',
            label: 'Договоры и абонементы клиентов',
            children: (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                  <Space>
                    <Select
                      allowClear
                      placeholder="Фильтр по статусу"
                      style={{ width: 220 }}
                      value={statusFilter}
                      onChange={(val) => {
                        setStatusFilter(val);
                        loadData(val);
                      }}
                      options={[
                        { label: 'Заявка / ожидает (PENDING)', value: 'PENDING' },
                        { label: 'Активен (ACTIVE)', value: 'ACTIVE' },
                        { label: 'Заморожен (FROZEN)', value: 'FROZEN' },
                        { label: 'Истёк (EXPIRED)', value: 'EXPIRED' },
                        { label: 'Отклонён / Расторгнут', value: 'TERMINATED' },
                      ]}
                    />
                    <Button icon={<ReloadOutlined />} onClick={() => loadData(statusFilter)}>
                      Обновить
                    </Button>
                  </Space>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setIssueModalOpen(true)}
                  >
                    Оформить абонемент
                  </Button>
                </div>

                <Table
                  loading={loading}
                  dataSource={memberships}
                  rowKey="id"
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: '№ Договора', dataIndex: 'contract_number', key: 'contract', render: (v) => <b>{v}</b> },
                    { title: 'Клиент', dataIndex: 'client_name', key: 'client' },
                    { title: 'Тариф', dataIndex: 'tariff_name', key: 'tariff' },
                    { title: 'Домашний клуб', dataIndex: 'home_club_name', key: 'club' },
                    {
                      title: 'Срок действия',
                      key: 'dates',
                      render: (_, r) => {
                        const daysInfo = formatDaysLeft(r.days_left);
                        return (
                          <div>
                            <div>
                              {r.start_date} → <b>{r.end_date}</b>
                            </div>
                            {daysInfo && (
                              <Tag color={daysInfo.color} style={{ fontSize: 11, marginTop: 3 }}>
                                {daysInfo.text}
                              </Tag>
                            )}
                          </div>
                        );
                      },
                    },
                    {
                      title: 'Остаток заморозки',
                      dataIndex: 'remaining_freeze_days',
                      key: 'freeze_days',
                      render: (days: number, r) => (
                        <div>
                          <Tag color={days > 0 ? 'blue' : 'default'}>{days} дн.</Tag>
                          {r.total_frozen_days > 0 && (
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              (исп. {r.total_frozen_days})
                            </Text>
                          )}
                        </div>
                      ),
                    },
                    {
                      title: 'Статус',
                      dataIndex: 'status',
                      key: 'status',
                      render: (st: string, r) => {
                        const actualStatus =
                          r.days_left !== undefined && r.days_left !== null && r.days_left < 0 && st === 'ACTIVE'
                            ? 'EXPIRED'
                            : st;
                        const info = STATUS_MAP[actualStatus] || { label: actualStatus, color: 'default' };
                        return <Tag color={info.color}>{info.label}</Tag>;
                      },
                    },
                    {
                      title: 'Действия',
                      key: 'actions',
                      render: (_, r) =>
                        r.status === 'PENDING' ? (
                          <Space>
                            <Popconfirm
                              title="Одобрить заявку и активировать абонемент?"
                              onConfirm={() => handleApproveRequest(r.id, false, 0)}
                              okText="Одобрить"
                              cancelText="Отмена"
                            >
                              <Button size="small" type="primary" icon={<CheckOutlined />}>
                                Одобрить
                              </Button>
                            </Popconfirm>
                            <Popconfirm
                              title="Отклонить заявку клиента?"
                              onConfirm={() => handleRejectRequest(r.id)}
                              okText="Отклонить"
                              cancelText="Отмена"
                            >
                              <Button size="small" danger icon={<CloseOutlined />}>
                                Отклонить
                              </Button>
                            </Popconfirm>
                          </Space>
                        ) : (
                          <Space>
                            <Button
                              size="small"
                              type="primary"
                              icon={<DollarOutlined />}
                              style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                              onClick={() => {
                                setRenewTarget(r);
                                setRenewOpen(true);
                              }}
                            >
                              Продлить
                            </Button>
                            {r.status === 'FROZEN' ? (
                              <Popconfirm
                                title="Разморозить абонемент?"
                                description="Неиспользованные дни заморозки вернутся на баланс клиента, а срок окончания будет пересчитан."
                                onConfirm={() => handleUnfreeze(r.id)}
                                okText="Разморозить"
                                cancelText="Отмена"
                              >
                                <Button size="small" type="primary" icon={<PlayCircleOutlined />}>
                                  Разморозить
                                </Button>
                              </Popconfirm>
                            ) : (
                              <Button
                                size="small"
                                icon={<PauseCircleOutlined />}
                                disabled={r.status !== 'ACTIVE' || r.remaining_freeze_days <= 0}
                                onClick={() => {
                                  setFreezeTarget(r);
                                  freezeForm.setFieldsValue({
                                    range: [dayjs(), dayjs().add(7, 'day')],
                                    reason: 'Отпуск / командировка',
                                  });
                                }}
                              >
                                Заморозить
                              </Button>
                            )}
                          </Space>
                        ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'tariffs',
            label: 'Тарифная сетка сети',
            children: (
              <>
                {canManageTariffs && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setTariffModalOpen(true)}>
                      Создать тариф
                    </Button>
                  </div>
                )}

                <Table
                  loading={loading}
                  dataSource={tariffs}
                  rowKey="id"
                  pagination={false}
                  expandable={{
                    expandedRowRender: (record) => {
                      const p1m = Math.round(record.price / 12 / 100) * 100 || Math.round(record.price * 0.12);
                      const p3m = Math.round((record.price * 0.3) / 100) * 100;
                      const p6m = Math.round((record.price * 0.55) / 100) * 100;
                      const p1y = record.price;
                      return (
                        <div style={{ padding: '12px 16px', background: '#fafafa', borderRadius: 8, border: '1px solid #f0f0f0' }}>
                          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10 }}>
                            Прейскурант тарифа «{record.name}» по срокам действия:
                          </div>
                          <Row gutter={16}>
                            <Col xs={24} sm={12} md={6}>
                              <Card size="small" title="1 месяц" style={{ marginBottom: 8 }}>
                                <div style={{ fontSize: 16, fontWeight: 700, color: '#262626' }}>
                                  {p1m.toLocaleString('ru-RU')} ₽
                                </div>
                                <div style={{ fontSize: 11, color: '#8c8c8c' }}>30 дней (пробный)</div>
                              </Card>
                            </Col>
                            <Col xs={24} sm={12} md={6}>
                              <Card size="small" title="3 месяца" style={{ marginBottom: 8 }}>
                                <div style={{ fontSize: 16, fontWeight: 700, color: '#262626' }}>
                                  {p3m.toLocaleString('ru-RU')} ₽
                                </div>
                                <div style={{ fontSize: 11, color: '#8c8c8c' }}>90 дней (сезонный)</div>
                              </Card>
                            </Col>
                            <Col xs={24} sm={12} md={6}>
                              <Card size="small" title="6 месяцев" style={{ marginBottom: 8 }}>
                                <div style={{ fontSize: 16, fontWeight: 700, color: '#262626' }}>
                                  {p6m.toLocaleString('ru-RU')} ₽
                                </div>
                                <div style={{ fontSize: 11, color: '#8c8c8c' }}>180 дней (полугодовой)</div>
                              </Card>
                            </Col>
                            <Col xs={24} sm={12} md={6}>
                              <Card size="small" title="1 год (12 мес.)" style={{ borderColor: '#1677ff', marginBottom: 8 }}>
                                <div style={{ fontSize: 16, fontWeight: 700, color: '#1677ff' }}>
                                  {p1y.toLocaleString('ru-RU')} ₽
                                </div>
                                <div style={{ fontSize: 11, color: '#1677ff' }}>365 дней (базовый годовой)</div>
                              </Card>
                            </Col>
                          </Row>
                        </div>
                      );
                    },
                    rowExpandable: () => true,
                  }}
                  columns={[
                    { title: 'Название тарифа', dataIndex: 'name', key: 'name', render: (v) => <b>{v}</b> },
                    { title: 'Код', dataIndex: 'code', key: 'code', render: (v) => <Tag>{v}</Tag> },
                    {
                      title: 'Стоимость (раскрывающийся список)',
                      key: 'price',
                      render: (_, r) => {
                        const p1m = Math.round(r.price / 12 / 100) * 100 || Math.round(r.price * 0.12);
                        const p3m = Math.round((r.price * 0.3) / 100) * 100;
                        const p6m = Math.round((r.price * 0.55) / 100) * 100;
                        const p1y = r.price;

                        const items = [
                          {
                            key: '1m',
                            label: (
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
                                <span>1 месяц (30 дн.):</span>
                                <b>{p1m.toLocaleString('ru-RU')} ₽</b>
                              </div>
                            ),
                          },
                          {
                            key: '3m',
                            label: (
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
                                <span>3 месяца (90 дн.):</span>
                                <b>{p3m.toLocaleString('ru-RU')} ₽</b>
                              </div>
                            ),
                          },
                          {
                            key: '6m',
                            label: (
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
                                <span>6 месяцев (180 дн.):</span>
                                <b>{p6m.toLocaleString('ru-RU')} ₽</b>
                              </div>
                            ),
                          },
                          {
                            key: '1y',
                            label: (
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: '#1677ff' }}>
                                <span>1 год (365 дн.):</span>
                                <b>{p1y.toLocaleString('ru-RU')} ₽</b>
                              </div>
                            ),
                          },
                        ];

                        return (
                          <div>
                            <Dropdown menu={{ items }} trigger={['click', 'hover']}>
                              <Button size="small" type="dashed">
                                от {p1m.toLocaleString('ru-RU')} ₽ / мес <DownOutlined style={{ fontSize: 10 }} />
                              </Button>
                            </Dropdown>
                            <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 3 }}>
                              год: <b>{p1y.toLocaleString('ru-RU')} ₽</b>
                            </div>
                          </div>
                        );
                      },
                    },
                    {
                      title: 'Формат посещения',
                      dataIndex: 'is_multiclub',
                      key: 'multi',
                      render: (v: number, t: Tariff) => (
                        <Space wrap size={4}>
                          {v === 1 ? <Tag color="gold">Мультикарта (все клубы)</Tag> : <Tag color="blue">Моно-клуб</Tag>}
                          {t.is_children_only === 1 && <Tag color="purple">Детский</Tag>}
                        </Space>
                      ),
                    },
                    {
                      title: 'Условия заморозки',
                      key: 'freeze_info',
                      render: (_, t) =>
                        t.is_freeze_allowed === 1 ? (
                          <span>
                            До <b>{t.max_freeze_days} дн.</b> (мин. {t.min_freeze_duration} дн.)
                          </span>
                        ) : (
                          <Tag color="red">Запрещена</Tag>
                        ),
                    },
                    ...(canManageTariffs
                      ? [
                          {
                            title: 'Действия',
                            key: 'actions',
                            render: (_: any, t: Tariff) => (
                              <Space>
                                <Button
                                  size="small"
                                  icon={<EditOutlined />}
                                  onClick={() => openEditTariffModal(t)}
                                >
                                  Редактировать
                                </Button>
                                <Popconfirm
                                  title={`Удалить тариф «${t.name}»?`}
                                  description="Тариф будет убран из каталога для новых продаж и заявок."
                                  onConfirm={() => handleDeleteTariff(t.id)}
                                  okText="Удалить"
                                  cancelText="Отмена"
                                  okButtonProps={{ danger: true }}
                                >
                                  <Button size="small" danger icon={<DeleteOutlined />}>
                                    Удалить
                                  </Button>
                                </Popconfirm>
                              </Space>
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              </>
            ),
          },
        ]}
      />

      {/* Модальное окно Заморозки */}
      <Modal
        title={
          freezeTarget
            ? `Заморозка абонемента ${freezeTarget.contract_number} (${freezeTarget.client_name})`
            : 'Заморозка абонемента'
        }
        open={!!freezeTarget}
        onCancel={() => setFreezeTarget(null)}
        onOk={() => freezeForm.submit()}
        confirmLoading={freezing}
        okText="Применить заморозку"
        cancelText="Отмена"
      >
        {freezeTarget && (
          <div style={{ marginBottom: 16 }}>
            <Text type="secondary">
              Тариф: <b>{freezeTarget.tariff_name}</b> • Остаток дней заморозки:{' '}
              <b>{freezeTarget.remaining_freeze_days} дн.</b>
            </Text>
          </div>
        )}
        <Form form={freezeForm} layout="vertical" onFinish={handleFreeze}>
          <Form.Item
            label="Период заморозки (начало — окончание)"
            name="range"
            rules={[{ required: true, message: 'Выберите даты заморозки' }]}
          >
            <RangePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item
            label="Причина заморозки"
            name="reason"
            rules={[{ required: true, message: 'Укажите причину' }]}
          >
            <Input.TextArea rows={2} placeholder="Например: Командировка / Отпуск" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно Создания Тарифа */}
      <Modal
        title="Создать новый тариф членства"
        open={tariffModalOpen}
        onCancel={() => setTariffModalOpen(false)}
        onOk={() => tariffForm.submit()}
        confirmLoading={tariffSubmitting}
        okText="Создать тариф"
        cancelText="Отмена"
        width={560}
      >
        <Form
          form={tariffForm}
          layout="vertical"
          onFinish={handleCreateTariff}
          initialValues={{
            duration_days: 365,
            price: 60000,
            is_multiclub: false,
            is_freeze_allowed: true,
            max_freeze_days: 30,
            min_freeze_duration: 7,
            access_start_time: '07:00:00',
            access_end_time: '23:00:00',
          }}
        >
          <Form.Item label="Название тарифа" name="name" rules={[{ required: true, message: 'Введите название' }]}>
            <Input placeholder="Платиновый безлимит" />
          </Form.Item>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Код тарифа (системный)" name="code" rules={[{ required: true, message: 'Введите код' }]} style={{ flex: 1 }}>
              <Input placeholder="PLATINUM" />
            </Form.Item>
            <Form.Item label="Стоимость (RUB)" name="price" rules={[{ required: true, message: 'Укажите цену' }]} style={{ width: 180 }}>
              <InputNumber min={0} step={1000} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Срок действия (дней)" name="duration_days" rules={[{ required: true }]} style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Мультикарта (доступ во все клубы)" name="is_multiclub" valuePropName="checked" style={{ width: 220 }}>
              <Switch checkedChildren="Да" unCheckedChildren="Нет" />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Разрешена ли заморозка" name="is_freeze_allowed" valuePropName="checked" style={{ flex: 1 }}>
              <Switch checkedChildren="Разрешена" unCheckedChildren="Запрещена" />
            </Form.Item>
            <Form.Item label="Только для детей (до 18 лет)" name="is_children_only" valuePropName="checked" style={{ flex: 1 }}>
              <Switch checkedChildren="Детский" unCheckedChildren="Нет" />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Лимит заморозки (дней)" name="max_freeze_days" style={{ flex: 1 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Мин. срок одной заморозки" name="min_freeze_duration" style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Form.Item label="Описание условий" name="description">
            <Input.TextArea rows={2} placeholder="Безлимитный доступ, бассейн, банный комплекс..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно Редактирования Тарифа */}
      <Modal
        title={editingTariff ? `Редактирование тарифа: ${editingTariff.name}` : 'Редактирование тарифа'}
        open={editTariffModalOpen}
        onCancel={() => {
          setEditTariffModalOpen(false);
          setEditingTariff(null);
        }}
        onOk={() => editTariffForm.submit()}
        confirmLoading={tariffUpdating}
        okText="Сохранить"
        cancelText="Отмена"
        width={560}
      >
        <Form form={editTariffForm} layout="vertical" onFinish={handleEditTariff}>
          <Form.Item label="Название тарифа" name="name" rules={[{ required: true, message: 'Введите название' }]}>
            <Input />
          </Form.Item>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Стоимость (RUB)" name="price" rules={[{ required: true, message: 'Укажите цену' }]} style={{ flex: 1 }}>
              <InputNumber min={0} step={1000} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Срок действия (дней)" name="duration_days" rules={[{ required: true }]} style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Мультикарта (доступ во все клубы)" name="is_multiclub" valuePropName="checked" style={{ flex: 1 }}>
              <Switch checkedChildren="Да" unCheckedChildren="Нет" />
            </Form.Item>
            <Form.Item label="Только для детей (до 18 лет)" name="is_children_only" valuePropName="checked" style={{ flex: 1 }}>
              <Switch checkedChildren="Детский" unCheckedChildren="Нет" />
            </Form.Item>
          </Space>

          <Form.Item label="Разрешена ли заморозка" name="is_freeze_allowed" valuePropName="checked">
            <Switch checkedChildren="Разрешена" unCheckedChildren="Запрещена" />
          </Form.Item>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Лимит заморозки (дней)" name="max_freeze_days" style={{ flex: 1 }}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Мин. срок одной заморозки" name="min_freeze_duration" style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          </Space>

          <Form.Item label="Описание условий" name="description">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item label="Статус тарифа" name="is_active" valuePropName="checked">
            <Switch checkedChildren="Активен (доступен для покупки)" unCheckedChildren="В архиве" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно продления абонемента */}
      <RenewMembershipModal
        membership={renewTarget}
        tariffs={tariffs}
        clientAge={clients.find((c) => c.id === renewTarget?.client_id)?.age ?? null}
        open={renewOpen}
        onClose={() => {
          setRenewOpen(false);
          setRenewTarget(null);
        }}
        onSuccess={() => {
          loadData(statusFilter);
        }}
      />

      {/* Модальное окно оформления нового абонемента */}
      <IssueMembershipModal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        onSuccess={() => loadData(statusFilter)}
        clients={clients}
        tariffs={tariffs}
        clubs={clubs}
      />
    </Card>
  );
};
