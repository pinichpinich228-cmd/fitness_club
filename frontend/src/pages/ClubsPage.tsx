import React, { useEffect, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Tag,
  Space,
  Typography,
  Spin,
  Divider,
  Descriptions,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Popconfirm,
  message,
} from 'antd';
import {
  EnvironmentOutlined,
  PhoneOutlined,
  ClockCircleOutlined,
  AppstoreOutlined,
  PlusOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  MailOutlined,
} from '@ant-design/icons';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Club, Facility } from '../types';

const { Title, Text, Paragraph } = Typography;

const ROOM_TYPES: Record<string, string> = {
  GROUP_STUDIO: 'Зал групповых программ',
  MIND_BODY: 'Студия Йоги и Mind&Body',
  CYCLE: 'Сайкл-студия',
  POOL: 'Бассейн (Аква-зона)',
  CHILDREN: 'Детская студия',
  CROSSFIT: 'Кроссфит-бокс',
  MARTIAL_ARTS: 'Зал единоборств',
};

interface City {
  id: number;
  name: string;
}

export const ClubsPage: React.FC = () => {
  const { user } = useAuth();
  const isNetworkAdmin = user?.role_code === 'NETWORK_ADMIN';

  const [clubs, setClubs] = useState<Club[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm] = Form.useForm();

  // Edit Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const [editForm] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    try {
      const [clubsRes, facRes, citiesRes] = await Promise.all([
        api.get<Club[]>('/clubs/'),
        api.get<Facility[]>('/clubs/facilities'),
        api.get<City[]>('/clubs/cities'),
      ]);
      setClubs(clubsRes.data);
      setFacilities(facRes.data);
      setCities(citiesRes.data);
    } catch {
      message.error('Не удалось загрузить данные филиалов');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateClub = async (values: any) => {
    setCreating(true);
    try {
      await api.post('/clubs/', values);
      message.success('Новый клуб сети успешно открыт и добавлен!');
      setCreateOpen(false);
      createForm.resetFields();
      loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при добавлении клуба');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (club: Club) => {
    setEditingClub(club);
    editForm.setFieldsValue({
      name: club.name,
      city_id: club.city_id,
      address: club.address,
      phone: club.phone,
      email: club.email,
      opening_hours: club.opening_hours,
      description: club.description,
      is_active: club.is_active === 1,
    });
    setEditOpen(true);
  };

  const handleEditClub = async (values: any) => {
    if (!editingClub) return;
    setEditing(true);
    try {
      await api.put(`/clubs/${editingClub.id}`, {
        ...values,
        is_active: values.is_active ? 1 : 0,
      });
      message.success('Данные клуба успешно обновлены!');
      setEditOpen(false);
      setEditingClub(null);
      editForm.resetFields();
      loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при сохранении данных клуба');
    } finally {
      setEditing(false);
    }
  };

  const handleDeleteClub = async (clubId: number) => {
    try {
      const res = await api.delete(`/clubs/${clubId}`);
      message.success(res.data?.message || 'Клуб успешно удалён');
      loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось удалить клуб');
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>
          Филиалы сети Prime Fitness ({clubs.length})
        </Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadData}>
            Обновить
          </Button>
          {isNetworkAdmin && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              Добавить клуб
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        {clubs.map((club) => (
          <Col xs={24} lg={8} key={club.id}>
            <Card
              title={club.name}
              extra={
                <Space>
                  <Tag color={club.is_active === 1 ? 'green' : 'default'}>
                    {club.is_active === 1 ? 'Открыт' : 'Закрыт'}
                  </Tag>
                  {isNetworkAdmin && (
                    <>
                      <Button
                        size="small"
                        type="text"
                        icon={<EditOutlined />}
                        onClick={() => openEditModal(club)}
                      >
                        Редактировать
                      </Button>
                      <Popconfirm
                        title={`Удалить клуб «${club.name}»?`}
                        description="Клуб будет скрыт из списка и недоступен для новых записей и абонементов."
                        onConfirm={() => handleDeleteClub(club.id)}
                        okText="Удалить"
                        cancelText="Отмена"
                        okButtonProps={{ danger: true }}
                      >
                        <Button size="small" type="text" danger icon={<DeleteOutlined />}>
                          Удалить
                        </Button>
                      </Popconfirm>
                    </>
                  )}
                </Space>
              }
              style={{ height: '100%', borderRadius: 10 }}
            >
              <Paragraph type="secondary" ellipsis={{ rows: 2 }}>
                {club.description || 'Премиальный клуб сети Prime Fitness.'}
              </Paragraph>

              <Descriptions column={1} size="small">
                <Descriptions.Item
                  label={
                    <span>
                      <EnvironmentOutlined /> Адрес
                    </span>
                  }
                >
                  {club.address}
                </Descriptions.Item>
                <Descriptions.Item
                  label={
                    <span>
                      <ClockCircleOutlined /> Часы
                    </span>
                  }
                >
                  {club.opening_hours}
                </Descriptions.Item>
                <Descriptions.Item
                  label={
                    <span>
                      <PhoneOutlined /> Телефон
                    </span>
                  }
                >
                  {club.phone}
                </Descriptions.Item>
                <Descriptions.Item
                  label={
                    <span>
                      <MailOutlined /> Email
                    </span>
                  }
                >
                  {club.email}
                </Descriptions.Item>
              </Descriptions>

              <Divider orientation="left" style={{ margin: '12px 0' }}>
                <Text style={{ fontSize: 12 }}>Залы и студии ({club.rooms?.length || 0})</Text>
              </Divider>

              <Space wrap size={[6, 6]}>
                {club.rooms && club.rooms.length > 0 ? (
                  club.rooms.map((room) => (
                    <Tag key={room.id} color="blue" title={ROOM_TYPES[room.room_type] || room.room_type}>
                      {room.name} ({room.capacity} мест)
                    </Tag>
                  ))
                ) : (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Залы пока не добавлены
                  </Text>
                )}
              </Space>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        style={{ marginTop: 24, borderRadius: 10 }}
        title={
          <Space>
            <AppstoreOutlined />
            Справочник инфраструктуры сети
          </Space>
        }
      >
        <Space wrap size={[8, 8]}>
          {facilities.map((f) => (
            <Tag key={f.id} color="geekblue" style={{ padding: '4px 10px', fontSize: 13 }}>
              <b>{f.name}</b> — {f.description || f.code}
            </Tag>
          ))}
        </Space>
      </Card>

      {/* Модальное окно создания клуба */}
      <Modal
        title="Добавить новый филиал клуба"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={creating}
        okText="Добавить клуб"
        cancelText="Отмена"
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreateClub}
          initialValues={{
            city_id: 1,
            opening_hours: '07:00 - 23:00',
          }}
        >
          <Form.Item label="Название клуба" name="name" rules={[{ required: true, message: 'Введите название клуба' }]}>
            <Input placeholder="Prime Fitness Тверская" />
          </Form.Item>

          <Form.Item label="Город" name="city_id" rules={[{ required: true, message: 'Выберите город' }]}>
            <Select
              options={cities.map((ct) => ({ label: ct.name, value: ct.id }))}
              placeholder="Выберите город"
            />
          </Form.Item>

          <Form.Item label="Адрес" name="address" rules={[{ required: true, message: 'Укажите адрес' }]}>
            <Input placeholder="Москва, Тверская ул., 10" />
          </Form.Item>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Телефон" name="phone" rules={[{ required: true, message: 'Укажите телефон' }]} style={{ flex: 1 }}>
              <Input placeholder="+7 (495) 100-20-05" />
            </Form.Item>
            <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Укажите email' }]} style={{ flex: 1 }}>
              <Input placeholder="tverskaya@primefitness.ru" />
            </Form.Item>
          </Space>

          <Form.Item label="Часы работы" name="opening_hours" rules={[{ required: true }]}>
            <Input placeholder="07:00 - 23:00" />
          </Form.Item>

          <Form.Item label="Описание" name="description">
            <Input.TextArea rows={2} placeholder="Премиальный клуб с панорамными видами и термальной спа-зоной" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно редактирования клуба */}
      <Modal
        title={editingClub ? `Редактирование филиала: ${editingClub.name}` : 'Редактирование филиала'}
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditingClub(null);
        }}
        onOk={() => editForm.submit()}
        confirmLoading={editing}
        okText="Сохранить"
        cancelText="Отмена"
      >
        <Form form={editForm} layout="vertical" onFinish={handleEditClub}>
          <Form.Item label="Название клуба" name="name" rules={[{ required: true, message: 'Введите название клуба' }]}>
            <Input />
          </Form.Item>

          <Form.Item label="Город" name="city_id" rules={[{ required: true, message: 'Выберите город' }]}>
            <Select
              options={cities.map((ct) => ({ label: ct.name, value: ct.id }))}
              placeholder="Выберите город"
            />
          </Form.Item>

          <Form.Item label="Адрес" name="address" rules={[{ required: true, message: 'Укажите адрес' }]}>
            <Input />
          </Form.Item>

          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Телефон" name="phone" rules={[{ required: true, message: 'Укажите телефон' }]} style={{ flex: 1 }}>
              <Input />
            </Form.Item>
            <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Укажите email' }]} style={{ flex: 1 }}>
              <Input />
            </Form.Item>
          </Space>

          <Form.Item label="Часы работы" name="opening_hours" rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          <Form.Item label="Описание" name="description">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item label="Статус работы клуба" name="is_active" valuePropName="checked">
            <Switch checkedChildren="Открыт" unCheckedChildren="Временно закрыт" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
