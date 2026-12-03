import React, { useEffect, useState } from 'react';
import {
  Card,
  Row,
  Col,
  Tag,
  Button,
  Space,
  Select,
  Modal,
  Form,
  Input,
  InputNumber,
  Avatar,
  Typography,
  Rate,
  message,
  Descriptions,
  Switch,
  Popconfirm,
} from 'antd';
import {
  PlusOutlined,
  UserOutlined,
  ReloadOutlined,
  PhoneOutlined,
  MailOutlined,
  BankOutlined,
  TrophyOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Trainer, Club, Specialization } from '../types';

const { Title, Text, Paragraph } = Typography;

export const TrainersPage: React.FC = () => {
  const { user } = useAuth();
  const canManageTrainers = user?.role_code === 'NETWORK_ADMIN';

  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [selectedClub, setSelectedClub] = useState<number | undefined>();
  const [loading, setLoading] = useState(false);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm] = Form.useForm();

  // Edit Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState<Trainer | null>(null);
  const [editForm] = Form.useForm();

  const loadData = async (clubId?: number) => {
    setLoading(true);
    try {
      const params: Record<string, any> = {};
      if (clubId) params.club_id = clubId;
      const [trainersRes, clubsRes, specsRes] = await Promise.all([
        api.get<Trainer[]>('/trainers/', { params }),
        api.get<Club[]>('/clubs/'),
        api.get<Specialization[]>('/trainers/specializations'),
      ]);
      setTrainers(trainersRes.data);
      setClubs(clubsRes.data);
      setSpecializations(specsRes.data);
    } catch {
      message.error('Не удалось загрузить тренерский состав');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (values: any) => {
    setCreating(true);
    try {
      await api.post('/trainers/', values);
      message.success('Новый тренер успешно добавлен!');
      setCreateOpen(false);
      createForm.resetFields();
      loadData(selectedClub);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при добавлении тренера');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (tr: Trainer) => {
    setEditingTrainer(tr);
    const parts = (tr.full_name || '').split(' ');
    const lastName = parts[0] || '';
    const firstName = parts[1] || '';
    const middleName = parts.slice(2).join(' ') || '';

    editForm.setFieldsValue({
      last_name: lastName,
      first_name: firstName,
      middle_name: middleName,
      email: tr.email,
      phone: tr.phone,
      home_club_id: tr.home_club_id,
      title: tr.title,
      bio: tr.bio,
      experience_years: tr.experience_years,
      rating: tr.rating,
      is_personal: tr.is_personal === 1,
      is_group: tr.is_group === 1,
      is_active: tr.is_active === 1,
      specialization_ids: tr.specializations?.map((s) => s.id) || [],
    });
    setEditOpen(true);
  };

  const handleEdit = async (values: any) => {
    if (!editingTrainer) return;
    setEditing(true);
    try {
      const payload: Record<string, any> = {
        first_name: values.first_name?.trim(),
        last_name: values.last_name?.trim(),
        middle_name: values.middle_name?.trim() || null,
        email: values.email?.trim(),
        phone: values.phone?.trim(),
        home_club_id: values.home_club_id,
        title: values.title?.trim(),
        bio: values.bio?.trim() || null,
        experience_years: values.experience_years,
        rating: values.rating,
        is_personal: values.is_personal ? 1 : 0,
        is_group: values.is_group ? 1 : 0,
        is_active: values.is_active ? 1 : 0,
        specialization_ids: values.specialization_ids || [],
      };

      await api.put(`/trainers/${editingTrainer.user_id}`, payload);
      message.success('Данные тренера успешно обновлены!');
      setEditOpen(false);
      setEditingTrainer(null);
      editForm.resetFields();
      loadData(selectedClub);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при сохранении данных тренера');
    } finally {
      setEditing(false);
    }
  };

  const handleDelete = async (trainerId: number) => {
    try {
      const res = await api.delete(`/trainers/${trainerId}`);
      message.success(res.data?.message || 'Тренер успешно удалён');
      loadData(selectedClub);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Не удалось удалить тренера');
    }
  };

  return (
    <Card
      title="Тренерский состав сети"
      extra={
        <Space>
          <Select
            allowClear
            placeholder="Все клубы сети"
            style={{ width: 260 }}
            popupMatchSelectWidth={false}
            value={selectedClub}
            onChange={(val) => {
              setSelectedClub(val);
              loadData(val);
            }}
            options={clubs.map((c) => ({ label: `${c.name} (${c.address})`, value: c.id }))}
          />
          <Button icon={<ReloadOutlined />} onClick={() => loadData(selectedClub)}>
            Обновить
          </Button>
          {canManageTrainers && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              Добавить тренера
            </Button>
          )}
        </Space>
      }
    >
      <Row gutter={[16, 16]}>
        {trainers.map((tr) => (
          <Col xs={24} md={12} xl={8} key={tr.user_id}>
            <Card
              hoverable
              style={{ height: '100%', borderRadius: 10, display: 'flex', flexDirection: 'column' }}
              bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column' }}
              extra={
                canManageTrainers ? (
                  <Space size={4}>
                    <Button
                      size="small"
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => openEditModal(tr)}
                    >
                      Редактировать
                    </Button>
                    <Popconfirm
                      title={`Удалить тренера «${tr.full_name}»?`}
                      description="Тренер будет скрыт из списка и недоступен для новых занятий."
                      onConfirm={() => handleDelete(tr.user_id)}
                      okText="Удалить"
                      cancelText="Отмена"
                      okButtonProps={{ danger: true }}
                    >
                      <Button size="small" type="text" danger icon={<DeleteOutlined />}>
                        Удалить
                      </Button>
                    </Popconfirm>
                  </Space>
                ) : null
              }
            >
              <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
                <Avatar
                  size={64}
                  src={tr.avatar_url}
                  icon={<UserOutlined />}
                  style={{ backgroundColor: '#1677ff', flexShrink: 0 }}
                />
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <Title level={5} style={{ margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {tr.full_name}
                  </Title>
                  <Tag color="purple" style={{ marginTop: 4 }}>
                    {tr.title}
                  </Tag>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <Rate disabled allowHalf defaultValue={tr.rating} style={{ fontSize: 13 }} />
                    <Text strong style={{ fontSize: 12, color: '#fa8c16' }}>
                      {tr.rating.toFixed(2)}
                    </Text>
                  </div>
                </div>
              </div>

              <Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ fontSize: 13, marginBottom: 12 }}>
                {tr.bio || 'Опытный инструктор сети фитнес-клубов Prime Fitness.'}
              </Paragraph>

              <Descriptions column={1} size="small" style={{ marginBottom: 12 }}>
                <Descriptions.Item label={<span><BankOutlined /> Клуб</span>}>
                  <b>{tr.home_club_name || 'Не назначен'}</b>
                </Descriptions.Item>
                <Descriptions.Item label={<span><TrophyOutlined /> Опыт</span>}>
                  {tr.experience_years} лет
                </Descriptions.Item>
                <Descriptions.Item label={<span><PhoneOutlined /> Тел.</span>}>
                  {tr.phone}
                </Descriptions.Item>
                <Descriptions.Item label={<span><MailOutlined /> Email</span>}>
                  {tr.email}
                </Descriptions.Item>
              </Descriptions>

              <div style={{ marginTop: 'auto' }}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
                  Специализации:
                </Text>
                <Space wrap size={[4, 6]}>
                  {tr.specializations?.map((sp) => (
                    <Tag key={sp.id} color="geekblue" style={{ fontSize: 11 }}>
                      {sp.name}
                    </Tag>
                  ))}
                  {tr.is_personal === 1 && <Tag color="green">Персональные</Tag>}
                  {tr.is_group === 1 && <Tag color="blue">Групповые</Tag>}
                </Space>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Модальное окно Добавления Тренера */}
      <Modal
        title="Добавить нового тренера"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={creating}
        okText="Добавить"
        cancelText="Отмена"
        width={600}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreate}
          initialValues={{
            title: 'Инструктор групповых и персональных программ',
            experience_years: 3,
            is_personal: 1,
            is_group: 1,
            specialization_ids: [1],
          }}
        >
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item label="Фамилия" name="last_name" rules={[{ required: true, message: 'Введите фамилию' }]}>
                <Input placeholder="Смирнов" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Имя" name="first_name" rules={[{ required: true, message: 'Введите имя' }]}>
                <Input placeholder="Алексей" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Отчество" name="middle_name">
                <Input placeholder="Викторович" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Введите email' }]}>
                <Input placeholder="trainer@primefitness.ru" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Телефон" name="phone" rules={[{ required: true, message: 'Введите телефон' }]}>
                <Input placeholder="+79991112233" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={16}>
              <Form.Item label="Домашний клуб" name="home_club_id" rules={[{ required: true, message: 'Выберите клуб' }]}>
                <Select
                  placeholder="Выберите клуб"
                  style={{ width: '100%' }}
                  popupMatchSelectWidth={false}
                  options={clubs.map((c) => ({ label: `${c.name} (${c.address})`, value: c.id }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Опыт (лет)" name="experience_years">
                <InputNumber min={0} max={50} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Должность / Звание" name="title" rules={[{ required: true }]}>
            <Input placeholder="Мастер-тренер / Старший инструктор" />
          </Form.Item>

          <Form.Item label="Специализации" name="specialization_ids">
            <Select
              mode="multiple"
              placeholder="Выберите направления"
              options={specializations.map((s) => ({ label: s.name, value: s.id }))}
            />
          </Form.Item>

          <Form.Item label="О тренере (биография, достижения)" name="bio">
            <Input.TextArea rows={3} placeholder="Мастер спорта, дипломированный специалист..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Модальное окно Редактирования Тренера */}
      <Modal
        title={
          editingTrainer
            ? `Редактирование тренера: ${editingTrainer.full_name}`
            : 'Редактирование тренера'
        }
        open={editOpen}
        onCancel={() => {
          setEditOpen(false);
          setEditingTrainer(null);
        }}
        onOk={() => editForm.submit()}
        confirmLoading={editing}
        okText="Сохранить"
        cancelText="Отмена"
        width={600}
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
            <Col span={16}>
              <Form.Item label="Домашний клуб" name="home_club_id" rules={[{ required: true, message: 'Выберите клуб' }]}>
                <Select
                  placeholder="Выберите клуб"
                  style={{ width: '100%' }}
                  popupMatchSelectWidth={false}
                  options={clubs.map((c) => ({ label: `${c.name} (${c.address})`, value: c.id }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Опыт (лет)" name="experience_years">
                <InputNumber min={0} max={50} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={16}>
              <Form.Item label="Должность / Звание" name="title" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Рейтинг" name="rating">
                <InputNumber min={1} max={5} step={0.1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="Специализации" name="specialization_ids">
            <Select
              mode="multiple"
              placeholder="Выберите направления"
              options={specializations.map((s) => ({ label: s.name, value: s.id }))}
            />
          </Form.Item>

          <Form.Item label="О тренере (биография, достижения)" name="bio">
            <Input.TextArea rows={3} />
          </Form.Item>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="Персональные" name="is_personal" valuePropName="checked">
                <Switch checkedChildren="Да" unCheckedChildren="Нет" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Групповые" name="is_group" valuePropName="checked">
                <Switch checkedChildren="Да" unCheckedChildren="Нет" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Активен" name="is_active" valuePropName="checked">
                <Switch checkedChildren="Да" unCheckedChildren="Нет" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Card>
  );
};
