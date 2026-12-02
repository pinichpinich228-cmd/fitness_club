import React, { useEffect, useState } from 'react';
import {
  Card,
  Table,
  Input,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Select,
  Switch,
  Drawer,
  Descriptions,
  Divider,
  DatePicker,
  message,
  Empty,
  Typography,
  Row,
  Col,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ReloadOutlined,
  IdcardOutlined,
  PhoneOutlined,
  MailOutlined,
  UserOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api/client';
import { Client, FamilyMember, Membership, Tariff, Club } from '../types';
import { RenewMembershipModal } from '../components/RenewMembershipModal';
import { IssueMembershipModal } from '../components/IssueMembershipModal';
import { useAuth } from '../context/AuthContext';

const { Text } = Typography;

const formatAge = (age?: number) => {
  if (age === undefined || age === null) return '—';
  const lastTwo = age % 100;
  const lastOne = age % 10;
  if (lastTwo >= 11 && lastTwo <= 19) return `${age} лет`;
  if (lastOne === 1) return `${age} год`;
  if (lastOne >= 2 && lastOne <= 4) return `${age} года`;
  return `${age} лет`;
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

const GENDER_LABELS: Record<string, string> = {
  MALE: 'Мужской',
  FEMALE: 'Женский',
  OTHER: 'Не указан',
};

const RELATION_LABELS: Record<string, string> = {
  PARENT: 'Родитель',
  CHILD: 'Ребёнок',
};

export const ClientsPage: React.FC = () => {
  const { user } = useAuth();
  const canCreateClient = user?.role_code === 'NETWORK_ADMIN' || user?.role_code === 'CLUB_ADMIN';

  const [clients, setClients] = useState<Client[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Create Modal (for Admin and Club Admin)
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selectedCreateTariff, setSelectedCreateTariff] = useState<number | undefined>();
  const [createForm] = Form.useForm();

  // Edit Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [editForm] = Form.useForm();

  // Detail Drawer
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Renew Modal
  const [renewTarget, setRenewTarget] = useState<Membership | null>(null);
  const [renewOpen, setRenewOpen] = useState(false);

  // Issue New Membership Modal (for clients without tariffs or new contracts)
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueTargetClient, setIssueTargetClient] = useState<{ id: number; name: string; age?: number | null } | null>(null);

  const watchedBirthDate = Form.useWatch('birth_date', createForm);
  const createClientAge = watchedBirthDate ? dayjs().diff(dayjs(watchedBirthDate), 'year') : null;

  const handleOpenIssue = (client?: Client | null) => {
    if (client) {
      setIssueTargetClient({
        id: client.id,
        name: `${client.last_name} ${client.first_name} ${client.middle_name || ''}`.trim(),
        age: client.age,
      });
    } else {
      setIssueTargetClient(null);
    }
    setIssueModalOpen(true);
  };

  const loadClients = async (q?: string) => {
    setLoading(true);
    try {
      const res = await api.get<Client[]>('/clients/', {
        params: q ? { search: q } : undefined,
      });
      setClients(res.data);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось загрузить клиентов');
    } finally {
      setLoading(false);
    }
  };

  const loadMeta = async () => {
    try {
      const [tarRes, clRes] = await Promise.all([
        api.get<Tariff[]>('/memberships/tariffs'),
        api.get<Club[]>('/clubs/'),
      ]);
      setTariffs(tarRes.data);
      setClubs(clRes.data);
    } catch {
      // non-blocking
    }
  };

  useEffect(() => {
    loadClients();
    loadMeta();
  }, []);

  const openClientDetail = async (client: Client) => {
    setSelectedClient(client);
    setDrawerLoading(true);
    try {
      const [famRes, memRes] = await Promise.all([
        api.get<FamilyMember[]>(`/clients/${client.id}/family`),
        api.get<Membership[]>(`/clients/${client.id}/memberships`),
      ]);
      setFamily(famRes.data);
      setMemberships(memRes.data);
    } catch {
      message.error('Ошибка загрузки карточки клиента');
    } finally {
      setDrawerLoading(false);
    }
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    editForm.setFieldsValue({
      last_name: client.last_name,
      first_name: client.first_name,
      middle_name: client.middle_name,
      email: client.email,
      phone: client.phone,
      gender: client.profile?.gender || 'MALE',
      birth_date: client.profile?.birth_date ? dayjs(client.profile.birth_date) : undefined,
      medical_clearance: client.profile ? client.profile.medical_clearance === 1 : true,
      medical_notes: client.profile?.medical_notes,
      emergency_contact_name: client.profile?.emergency_contact_name,
      emergency_contact_phone: client.profile?.emergency_contact_phone,
      notes: client.profile?.notes,
      is_active: client.is_active === 1,
    });
    setEditOpen(true);
  };

  const handleCreate = async (values: any) => {
    setCreating(true);
    try {
      const payload: Record<string, any> = {
        first_name: values.first_name?.trim(),
        last_name: values.last_name?.trim(),
        middle_name: values.middle_name?.trim() || null,
        email: values.email?.trim(),
        phone: values.phone?.trim(),
        gender: values.gender || 'OTHER',
        medical_clearance: values.medical_clearance ? 1 : 0,
        medical_notes: values.medical_notes?.trim() || null,
        emergency_contact_name: values.emergency_contact_name?.trim() || null,
        emergency_contact_phone: values.emergency_contact_phone?.trim() || null,
        notes: values.notes?.trim() || null,
      };

      if (values.birth_date) {
        payload.birth_date = dayjs(values.birth_date).format('YYYY-MM-DD');
      }

      if (values.tariff_id) {
        payload.tariff_id = values.tariff_id;
        payload.home_club_id = values.home_club_id;
        if (values.start_date) {
          payload.start_date = dayjs(values.start_date).format('YYYY-MM-DD');
        }
      }

      await api.post('/clients/', payload);
      message.success('Новый клиент успешно зарегистрирован!');
      setCreateOpen(false);
      createForm.resetFields();
      setSelectedCreateTariff(undefined);
      setSearch('');
      loadClients('');
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка регистрации клиента. Проверьте правильность введенных данных.');
    } finally {
      setCreating(false);
    }
  };

  const handleEdit = async (values: any) => {
    if (!editingClient) return;
    setEditing(true);
    try {
      const payload: Record<string, any> = {
        first_name: values.first_name?.trim(),
        last_name: values.last_name?.trim(),
        middle_name: values.middle_name?.trim() || null,
        email: values.email?.trim(),
        phone: values.phone?.trim(),
        gender: values.gender || 'OTHER',
        medical_clearance: values.medical_clearance ? 1 : 0,
        medical_notes: values.medical_notes?.trim() || null,
        emergency_contact_name: values.emergency_contact_name?.trim() || null,
        emergency_contact_phone: values.emergency_contact_phone?.trim() || null,
        notes: values.notes?.trim() || null,
        is_active: values.is_active ? 1 : 0,
      };

      if (values.birth_date) {
        payload.birth_date = dayjs(values.birth_date).format('YYYY-MM-DD');
      } else {
        payload.birth_date = null;
      }

      const res = await api.put<Client>(`/clients/${editingClient.id}`, payload);
      message.success('Данные клиента успешно обновлены!');
      setEditOpen(false);
      editForm.resetFields();

      // If drawer is open with this client, update it
      if (selectedClient && selectedClient.id === editingClient.id) {
        setSelectedClient(res.data);
      }

      setEditingClient(null);
      loadClients(search);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при обновлении данных клиента');
    } finally {
      setEditing(false);
    }
  };

  const handleDeleteClient = async (clientId: number) => {
    try {
      await api.delete(`/clients/${clientId}`);
      message.success('Клиент успешно удален');
      if (selectedClient && selectedClient.id === clientId) {
        setSelectedClient(null);
      }
      loadClients(search);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при удалении клиента');
    }
  };

  return (
    <Card
      title="База клиентов сети"
      extra={
        <Space>
          <Input.Search
            placeholder="Поиск по ФИО, телефону, email..."
            allowClear
            style={{ width: 280 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(val) => loadClients(val)}
            enterButton={<SearchOutlined />}
          />
          <Button icon={<ReloadOutlined />} onClick={() => loadClients(search)}>
            Обновить
          </Button>
          <Button
            type="primary"
            ghost
            icon={<IdcardOutlined />}
            onClick={() => handleOpenIssue(null)}
          >
            Оформить абонемент
          </Button>
          {canCreateClient && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              Новый клиент
            </Button>
          )}
        </Space>
      }
    >
      <Table
        loading={loading}
        dataSource={clients}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        columns={[
          { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
          {
            title: 'ФИО Клиента',
            key: 'name',
            render: (_, r) => (
              <div>
                <b>
                  {r.last_name} {r.first_name} {r.middle_name || ''}
                </b>
                <div style={{ fontSize: 11, color: '#8c8c8c' }}>
                  {r.profile?.gender ? GENDER_LABELS[r.profile.gender] || r.profile.gender : ''}
                </div>
              </div>
            ),
          },
          {
            title: 'Возраст',
            key: 'age',
            width: 110,
            render: (_, r) => (
              <Tag color="cyan" style={{ fontSize: 12 }}>
                {formatAge(r.age)}
              </Tag>
            ),
          },
          {
            title: 'Текущий тариф',
            key: 'tariff',
            render: (_, r) => {
              if (!r.active_tariff_name) {
                return (
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Нет абонемента
                    </Text>
                    <div>
                      <Button
                        type="link"
                        size="small"
                        style={{ padding: 0, height: 'auto', fontSize: 11 }}
                        onClick={() => handleOpenIssue(r)}
                      >
                        + Оформить тариф
                      </Button>
                    </div>
                  </div>
                );
              }
              const isExpired =
                r.membership_status === 'EXPIRED' ||
                (r.days_left !== undefined && r.days_left !== null && r.days_left < 0);
              const daysInfo = formatDaysLeft(r.days_left);

              if (isExpired) {
                return (
                  <Space direction="vertical" size={2}>
                    <Space wrap size={4}>
                      <Tag color="default" icon={<IdcardOutlined />}>
                        {r.active_tariff_name}
                      </Tag>
                      <Tag color="default">Истёк</Tag>
                    </Space>
                    {daysInfo && (
                      <Tag color="default" style={{ fontSize: 11, margin: 0 }}>
                        {daysInfo.text}
                      </Tag>
                    )}
                    <Button
                      type="link"
                      size="small"
                      style={{ padding: 0, height: 'auto', fontSize: 11 }}
                      onClick={() => handleOpenIssue(r)}
                    >
                      + Оформить новый
                    </Button>
                  </Space>
                );
              }

              return (
                <Space direction="vertical" size={2}>
                  <Space wrap size={4}>
                    <Tag color="gold" icon={<IdcardOutlined />}>
                      {r.active_tariff_name}
                    </Tag>
                    {r.membership_status === 'FROZEN' && <Tag color="cyan">Заморожен</Tag>}
                  </Space>
                  {daysInfo && (
                    <Tag color={daysInfo.color} style={{ fontSize: 11, margin: 0 }}>
                      {daysInfo.text}
                    </Tag>
                  )}
                </Space>
              );
            },
          },
          {
            title: 'Мед. допуск',
            key: 'med',
            render: (_, r) =>
              r.profile?.medical_clearance ? (
                <Tag color="green" icon={<SafetyCertificateOutlined />}>
                  Справка есть
                </Tag>
              ) : (
                <Tag color="orange">Нет справки</Tag>
              ),
          },
          {
            title: 'Статус',
            dataIndex: 'is_active',
            key: 'active',
            render: (v: number) => (
              <Tag color={v === 1 ? 'blue' : 'default'}>{v === 1 ? 'Активен' : 'Заблокирован'}</Tag>
            ),
          },
          {
            title: 'Действия',
            key: 'actions',
            render: (_, r) => (
              <Space>
                <Button size="small" icon={<EyeOutlined />} onClick={() => openClientDetail(r)}>
                  Карточка
                </Button>
                <Button size="small" icon={<EditOutlined />} onClick={() => openEditModal(r)}>
                  Редактировать
                </Button>
                <Popconfirm
                  title="Удалить клиента?"
                  description={`Вы уверены, что хотите удалить клиента ${r.last_name} ${r.first_name}?`}
                  onConfirm={() => handleDeleteClient(r.id)}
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
        ]}
      />

      {/* Карточка клиента (Drawer) */}
      <Drawer
        title={
          selectedClient
            ? `Карточка клиента: ${selectedClient.last_name} ${selectedClient.first_name}`
            : 'Карточка клиента'
        }
        width={650}
        open={!!selectedClient}
        onClose={() => setSelectedClient(null)}
        loading={drawerLoading}
        extra={
          selectedClient && (
            <Space>
              <Button
                type="primary"
                icon={<EditOutlined />}
                onClick={() => openEditModal(selectedClient)}
              >
                Редактировать
              </Button>
              <Popconfirm
                title="Удалить клиента?"
                description={`Вы уверены, что хотите удалить клиента ${selectedClient.last_name} ${selectedClient.first_name}?`}
                onConfirm={() => handleDeleteClient(selectedClient.id)}
                okText="Удалить"
                cancelText="Отмена"
                okButtonProps={{ danger: true }}
              >
                <Button danger icon={<DeleteOutlined />}>
                  Удалить
                </Button>
              </Popconfirm>
            </Space>
          )
        }
      >
        {selectedClient && (
          <>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label={<span><UserOutlined /> ФИО</span>}>
                <b>
                  {selectedClient.last_name} {selectedClient.first_name} {selectedClient.middle_name || ''}
                </b>
              </Descriptions.Item>
              <Descriptions.Item label={<span><PhoneOutlined /> Телефон</span>}>
                <b style={{ color: '#1677ff', fontSize: 14 }}>{selectedClient.phone}</b>
              </Descriptions.Item>
              <Descriptions.Item label={<span><MailOutlined /> Email</span>}>
                <b>{selectedClient.email}</b>
              </Descriptions.Item>
              <Descriptions.Item label="Возраст">{formatAge(selectedClient.age)}</Descriptions.Item>
              <Descriptions.Item label="Пол">
                {selectedClient.profile?.gender
                  ? GENDER_LABELS[selectedClient.profile.gender] || selectedClient.profile.gender
                  : 'Не указан'}
              </Descriptions.Item>
              <Descriptions.Item label="Дата рождения">
                {selectedClient.profile?.birth_date || 'Не указана'}
              </Descriptions.Item>
              <Descriptions.Item label="Экстренный контакт">
                {selectedClient.profile?.emergency_contact_name
                  ? `${selectedClient.profile.emergency_contact_name} (${selectedClient.profile.emergency_contact_phone || 'без тел.'})`
                  : 'Не указан'}
              </Descriptions.Item>
              <Descriptions.Item label="Мед. допуск / заметки">
                {selectedClient.profile?.medical_notes ||
                  (selectedClient.profile?.medical_clearance
                    ? 'Допущен без ограничений (справка предоставлена)'
                    : 'Справка отсутствует')}
              </Descriptions.Item>
              <Descriptions.Item label="Заметки менеджера">
                {selectedClient.profile?.notes || 'Заметок нет'}
              </Descriptions.Item>
              <Descriptions.Item label="Статус аккаунта">
                <Tag color={selectedClient.is_active === 1 ? 'green' : 'default'}>
                  {selectedClient.is_active === 1 ? 'Активен' : 'Заблокирован'}
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '24px 0 12px' }}>
              <div style={{ fontSize: 16, fontWeight: 600 }}>
                Абонементы клиента ({memberships.length})
              </div>
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => handleOpenIssue(selectedClient)}
              >
                Оформить абонемент
              </Button>
            </div>
            {memberships.length > 0 ? (
              <Table
                dataSource={memberships}
                rowKey="id"
                size="small"
                pagination={false}
                columns={[
                  { title: '№ Договора', dataIndex: 'contract_number', key: 'contract', render: (v) => <b>{v}</b> },
                  { title: 'Тариф', dataIndex: 'tariff_name', key: 'tariff' },
                  { title: 'Клуб', dataIndex: 'home_club_name', key: 'club' },
                  {
                    title: 'Срок действия',
                    key: 'dates',
                    render: (_, m) => {
                      const daysInfo = formatDaysLeft(m.days_left);
                      return (
                        <div>
                          <div>до <b>{m.end_date}</b></div>
                          {daysInfo && (
                            <Tag color={daysInfo.color} style={{ fontSize: 11, margin: '2px 0 0' }}>
                              {daysInfo.text}
                            </Tag>
                          )}
                        </div>
                      );
                    },
                  },
                  {
                    title: 'Статус',
                    dataIndex: 'status',
                    key: 'status',
                    render: (s: string, m) => {
                      const actualStatus =
                        m.days_left !== undefined && m.days_left !== null && m.days_left < 0 && s === 'ACTIVE'
                          ? 'EXPIRED'
                          : s;
                      return (
                        <Tag
                          color={
                            actualStatus === 'ACTIVE'
                              ? 'green'
                              : actualStatus === 'FROZEN'
                              ? 'cyan'
                              : 'default'
                          }
                        >
                          {actualStatus === 'ACTIVE'
                            ? 'Активен'
                            : actualStatus === 'FROZEN'
                            ? 'Заморожен'
                            : actualStatus === 'EXPIRED'
                            ? 'Истёк'
                            : actualStatus}
                        </Tag>
                      );
                    },
                  },
                  {
                    title: 'Действия',
                    key: 'actions',
                    render: (_, m) => (
                      <Button
                        size="small"
                        type="primary"
                        icon={<DollarOutlined />}
                        style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                        onClick={() => {
                          setRenewTarget(m);
                          setRenewOpen(true);
                        }}
                      >
                        Продлить
                      </Button>
                    ),
                  },
                ]}
              />
            ) : (
              <Empty
                description="Нет оформленных абонементов"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              >
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => handleOpenIssue(selectedClient)}
                >
                  Оформить абонемент
                </Button>
              </Empty>
            )}

            <Divider orientation="left">
              <Space>
                <TeamOutlined />
                Семейный доступ (привязанные дети)
              </Space>
            </Divider>
            {family.length > 0 ? (
              <Table
                dataSource={family}
                rowKey="relation_id"
                size="small"
                pagination={false}
                columns={[
                  { title: 'Ребёнок', dataIndex: 'child_name', key: 'child', render: (v) => <b>{v}</b> },
                  { title: 'Связь', dataIndex: 'relationship_type', key: 'rel', render: (r: string) => RELATION_LABELS[r] || r },
                  {
                    title: 'Права управления',
                    key: 'perms',
                    render: (_, f) => (
                      <Space>
                        {f.can_manage_bookings === 1 && <Tag color="blue">Бронь тренировок</Tag>}
                        {f.can_manage_membership === 1 && <Tag color="purple">Управление картой</Tag>}
                      </Space>
                    ),
                  },
                ]}
              />
            ) : (
              <Empty description="Семейные связи не настроены" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </>
        )}
      </Drawer>

      {/* Модальное окно Регистрации Нового Клиента */}
      <Modal
        title="Регистрация нового клиента"
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          setSelectedCreateTariff(undefined);
        }}
        onOk={() => createForm.submit()}
        confirmLoading={creating}
        okText="Зарегистрировать"
        cancelText="Отмена"
        width={650}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreate}
          initialValues={{
            gender: 'MALE',
            medical_clearance: true,
            start_date: dayjs(),
          }}
        >
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item label="Фамилия" name="last_name" rules={[{ required: true, message: 'Введите фамилию' }]}>
                <Input placeholder="Иванов" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Имя" name="first_name" rules={[{ required: true, message: 'Введите имя' }]}>
                <Input placeholder="Алексей" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Отчество" name="middle_name">
                <Input placeholder="Сергеевич" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Введите email' }]}>
                <Input placeholder="client@mail.ru" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Телефон" name="phone" rules={[{ required: true, message: 'Введите телефон' }]}>
                <Input placeholder="+7 (999) 123-45-67" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Дата рождения" name="birth_date">
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" placeholder="Выберите дату" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Пол" name="gender">
                <Select
                  options={[
                    { label: 'Мужской', value: 'MALE' },
                    { label: 'Женский', value: 'FEMALE' },
                    { label: 'Другой', value: 'OTHER' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '8px 0 16px' }} orientation="left">
            Экстренная и медицинская информация
          </Divider>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Экстренный контакт (ФИО)" name="emergency_contact_name">
                <Input placeholder="Иванова Ольга (супруга)" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Экстренный телефон" name="emergency_contact_phone">
                <Input placeholder="+7 (999) 000-00-00" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Наличие мед. справки / допуска" name="medical_clearance" valuePropName="checked">
            <Switch checkedChildren="Справка есть" unCheckedChildren="Нет справки" />
          </Form.Item>

          <Form.Item label="Медицинские заметки" name="medical_notes">
            <Input.TextArea rows={2} placeholder="Без ограничений, либо травмы/ограничения" />
          </Form.Item>

          <Form.Item label="Заметки / примечания" name="notes">
            <Input.TextArea rows={2} placeholder="Пожелания клиента, корпоративная скидка и др." />
          </Form.Item>

          <Divider style={{ margin: '8px 0 16px' }} orientation="left">
            Оформление абонемента (необязательно)
          </Divider>

          <Row gutter={12}>
            <Col span={14}>
              <Form.Item label="Тариф абонемента" name="tariff_id">
                <Select
                  allowClear
                  placeholder="Без абонемента (оформить позже)"
                  popupMatchSelectWidth={false}
                  onChange={(val) => setSelectedCreateTariff(val)}
                  options={tariffs.map((t) => {
                    const isMinor = createClientAge !== null && createClientAge < 18;
                    const isAdult = createClientAge !== null && createClientAge >= 18;
                    const disabled = (isMinor && t.is_children_only !== 1) || (isAdult && t.is_children_only === 1);
                    const kidsTag = t.is_children_only === 1 ? ' [Детский]' : '';
                    return {
                      label: `${t.name}${kidsTag} — ${t.price.toLocaleString('ru-RU')} ₽`,
                      value: t.id,
                      disabled,
                    };
                  })}
                />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item
                label="Домашний клуб"
                name="home_club_id"
                rules={[{ required: !!selectedCreateTariff, message: 'Выберите клуб' }]}
              >
                <Select
                  placeholder="Выберите клуб"
                  popupMatchSelectWidth={false}
                  options={clubs.map((c) => ({
                    label: `${c.name} (${c.address})`,
                    value: c.id,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>

          {selectedCreateTariff && (
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item label="Дата активации абонемента" name="start_date">
                  <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
                </Form.Item>
              </Col>
            </Row>
          )}
        </Form>
      </Modal>

      {/* Модальное окно Редактирования Клиента */}
      <Modal
        title={
          editingClient
            ? `Редактирование клиента: ${editingClient.last_name} ${editingClient.first_name}`
            : 'Редактирование клиента'
        }
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditingClient(null);
        }}
        onOk={() => editForm.submit()}
        confirmLoading={editing}
        okText="Сохранить изменения"
        cancelText="Отмена"
        width={650}
      >
        <Form form={editForm} layout="vertical" onFinish={handleEdit}>
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item label="Фамилия" name="last_name" rules={[{ required: true, message: 'Введите фамилию' }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Имя" name="first_name" rules={[{ required: true, message: 'Введите имя' }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Отчество" name="middle_name">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Введите email' }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Телефон" name="phone" rules={[{ required: true, message: 'Введите телефон' }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Дата рождения" name="birth_date">
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Пол" name="gender">
                <Select
                  options={[
                    { label: 'Мужской', value: 'MALE' },
                    { label: 'Женский', value: 'FEMALE' },
                    { label: 'Другой', value: 'OTHER' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '8px 0 16px' }} orientation="left">
            Экстренная и медицинская информация
          </Divider>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Экстренный контакт (ФИО)" name="emergency_contact_name">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Экстренный телефон" name="emergency_contact_phone">
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Наличие мед. справки / допуска" name="medical_clearance" valuePropName="checked">
            <Switch checkedChildren="Справка есть" unCheckedChildren="Нет справки" />
          </Form.Item>

          <Form.Item label="Медицинские заметки" name="medical_notes">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item label="Заметки / примечания" name="notes">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item label="Статус активности" name="is_active" valuePropName="checked">
            <Switch checkedChildren="Активен" unCheckedChildren="Заблокирован" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно продления абонемента */}
      <RenewMembershipModal
        membership={renewTarget}
        tariffs={tariffs}
        clientAge={
          clients.find((c) => c.id === renewTarget?.client_id)?.age ?? selectedClient?.age ?? null
        }
        open={renewOpen}
        onClose={() => {
          setRenewOpen(false);
          setRenewTarget(null);
        }}
        onSuccess={() => {
          if (selectedClient) {
            openClientDetail(selectedClient);
          }
          loadClients(search);
        }}
      />

      {/* Модальное окно оформления нового абонемента */}
      <IssueMembershipModal
        open={issueModalOpen}
        onClose={() => {
          setIssueModalOpen(false);
          setIssueTargetClient(null);
        }}
        onSuccess={() => {
          if (selectedClient) {
            openClientDetail(selectedClient);
          }
          loadClients(search);
        }}
        preselectedClient={issueTargetClient}
        clients={clients}
        tariffs={tariffs}
        clubs={clubs}
      />
    </Card>
  );
};
