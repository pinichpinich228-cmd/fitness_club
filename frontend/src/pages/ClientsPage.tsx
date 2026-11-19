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
  message,
  Empty,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EyeOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { api } from '../api/client';
import { Client, FamilyMember, Membership } from '../types';

export const ClientsPage: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  // Detail Drawer
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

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

  useEffect(() => {
    loadClients();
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

  const handleCreate = async (values: any) => {
    setCreating(true);
    try {
      await api.post('/clients/', {
        ...values,
        medical_clearance: values.medical_clearance ? 1 : 0,
      });
      message.success('Новый клиент успешно зарегистрирован!');
      setCreateOpen(false);
      form.resetFields();
      loadClients(search);
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка регистрации клиента');
    } finally {
      setCreating(false);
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
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Новый клиент
          </Button>
        </Space>
      }
    >
      <Table
        loading={loading}
        dataSource={clients}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        columns={[
          { title: 'ID', dataIndex: 'id', key: 'id', width: 65 },
          {
            title: 'ФИО',
            key: 'name',
            render: (_, r) => (
              <b>
                {r.last_name} {r.first_name} {r.middle_name || ''}
              </b>
            ),
          },
          { title: 'Телефон', dataIndex: 'phone', key: 'phone' },
          { title: 'Email', dataIndex: 'email', key: 'email' },
          {
            title: 'Мед. допуск',
            key: 'med',
            render: (_, r) =>
              r.profile?.medical_clearance ? (
                <Tag color="green" icon={<SafetyCertificateOutlined />}>
                  Допущен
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
              <Button size="small" icon={<EyeOutlined />} onClick={() => openClientDetail(r)}>
                Карточка
              </Button>
            ),
          },
        ]}
      />

      <Drawer
        title={
          selectedClient
            ? `Карточка клиента: ${selectedClient.last_name} ${selectedClient.first_name}`
            : 'Карточка клиента'
        }
        width={600}
        open={!!selectedClient}
        onClose={() => setSelectedClient(null)}
        loading={drawerLoading}
      >
        {selectedClient && (
          <>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="Email">{selectedClient.email}</Descriptions.Item>
              <Descriptions.Item label="Телефон">{selectedClient.phone}</Descriptions.Item>
              <Descriptions.Item label="Дата рождения">
                {selectedClient.profile?.birth_date || 'Не указана'}
              </Descriptions.Item>
              <Descriptions.Item label="Экстренный контакт">
                {selectedClient.profile?.emergency_contact_name
                  ? `${selectedClient.profile.emergency_contact_name} (${selectedClient.profile.emergency_contact_phone})`
                  : 'Не указан'}
              </Descriptions.Item>
              <Descriptions.Item label="Мед. заметки">
                {selectedClient.profile?.medical_notes || 'Без ограничений'}
              </Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">Абонементы клиента</Divider>
            {memberships.length > 0 ? (
              <Table
                dataSource={memberships}
                rowKey="id"
                size="small"
                pagination={false}
                columns={[
                  { title: 'Договор', dataIndex: 'contract_number', key: 'contract' },
                  { title: 'Тариф', dataIndex: 'tariff_name', key: 'tariff' },
                  { title: 'Действует до', dataIndex: 'end_date', key: 'end' },
                  {
                    title: 'Статус',
                    dataIndex: 'status',
                    key: 'status',
                    render: (s: string) => (
                      <Tag color={s === 'ACTIVE' ? 'green' : s === 'FROZEN' ? 'cyan' : 'default'}>
                        {s}
                      </Tag>
                    ),
                  },
                ]}
              />
            ) : (
              <Empty description="Нет оформленных абонементов" image={Empty.PRESENTED_IMAGE_SIMPLE} />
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
                  { title: 'Ребёнок', dataIndex: 'child_name', key: 'child' },
                  { title: 'Связь', dataIndex: 'relationship_type', key: 'rel' },
                  {
                    title: 'Права',
                    key: 'perms',
                    render: (_, f) => (
                      <Space>
                        {f.can_manage_bookings === 1 && <Tag color="blue">Бронь занятий</Tag>}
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

      <Modal
        title="Регистрация нового клиента"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={creating}
        okText="Создать"
        cancelText="Отмена"
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} initialValues={{ gender: 'MALE', medical_clearance: true }}>
          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Фамилия" name="last_name" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Input placeholder="Иванов" />
            </Form.Item>
            <Form.Item label="Имя" name="first_name" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Input placeholder="Алексей" />
            </Form.Item>
          </Space>
          <Form.Item label="Отчество" name="middle_name">
            <Input placeholder="Сергеевич" />
          </Form.Item>
          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Email" name="email" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Input placeholder="client@mail.ru" />
            </Form.Item>
            <Form.Item label="Телефон" name="phone" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Input placeholder="+79991234567" />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size={12}>
            <Form.Item label="Дата рождения (YYYY-MM-DD)" name="birth_date" style={{ flex: 1 }}>
              <Input placeholder="1995-05-12" />
            </Form.Item>
            <Form.Item label="Пол" name="gender" style={{ width: 150 }}>
              <Select
                options={[
                  { label: 'Мужской', value: 'MALE' },
                  { label: 'Женский', value: 'FEMALE' },
                  { label: 'Другой', value: 'OTHER' },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item label="Наличие мед. справки / допуска" name="medical_clearance" valuePropName="checked">
            <Switch checkedChildren="Есть" unCheckedChildren="Нет" />
          </Form.Item>
          <Form.Item label="Медицинские заметки" name="medical_notes">
            <Input.TextArea rows={2} placeholder="Например: Без ограничений" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
