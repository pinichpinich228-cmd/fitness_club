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
  message,
  Typography,
} from 'antd';
import { PauseCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { api } from '../api/client';
import { Membership, Tariff } from '../types';

const { RangePicker } = DatePicker;
const { Text } = Typography;

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'green',
  FROZEN: 'cyan',
  EXPIRED: 'default',
  PENDING: 'gold',
  TERMINATED: 'red',
};

export const MembershipsPage: React.FC = () => {
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  // Freeze modal
  const [freezeTarget, setFreezeTarget] = useState<Membership | null>(null);
  const [freezing, setFreezing] = useState(false);
  const [freezeForm] = Form.useForm();

  const loadData = async (status?: string) => {
    setLoading(true);
    try {
      const [memRes, tarRes] = await Promise.all([
        api.get<Membership[]>('/memberships/', { params: status ? { status } : undefined }),
        api.get<Tariff[]>('/memberships/tariffs'),
      ]);
      setMemberships(memRes.data);
      setTariffs(tarRes.data);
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

  return (
    <Card>
      <Tabs
        items={[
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
                      style={{ width: 200 }}
                      value={statusFilter}
                      onChange={(val) => {
                        setStatusFilter(val);
                        loadData(val);
                      }}
                      options={[
                        { label: 'ACTIVE (Активен)', value: 'ACTIVE' },
                        { label: 'FROZEN (Заморожен)', value: 'FROZEN' },
                        { label: 'EXPIRED (Истек)', value: 'EXPIRED' },
                      ]}
                    />
                    <Button icon={<ReloadOutlined />} onClick={() => loadData(statusFilter)}>
                      Обновить
                    </Button>
                  </Space>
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
                      render: (_, r) => (
                        <span>
                          {r.start_date} → <b>{r.end_date}</b>
                        </span>
                      ),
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
                      render: (st: string) => <Tag color={STATUS_COLORS[st] || 'default'}>{st}</Tag>,
                    },
                    {
                      title: 'Действия',
                      key: 'actions',
                      render: (_, r) => (
                        <Button
                          size="small"
                          icon={<PauseCircleOutlined />}
                          disabled={r.status !== 'ACTIVE' && r.status !== 'FROZEN'}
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
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'tariffs',
            label: 'Тарифная сетка',
            children: (
              <Table
                loading={loading}
                dataSource={tariffs}
                rowKey="id"
                pagination={false}
                columns={[
                  { title: 'Название', dataIndex: 'name', key: 'name', render: (v) => <b>{v}</b> },
                  { title: 'Код', dataIndex: 'code', key: 'code', render: (v) => <Tag>{v}</Tag> },
                  {
                    title: 'Цена',
                    dataIndex: 'price',
                    key: 'price',
                    render: (v: number) => <b>{v.toLocaleString('ru-RU')} ₽</b>,
                  },
                  { title: 'Срок (дн.)', dataIndex: 'duration_days', key: 'duration' },
                  {
                    title: 'Формат',
                    dataIndex: 'is_multiclub',
                    key: 'multi',
                    render: (v: number) =>
                      v === 1 ? <Tag color="gold">Мультикарта</Tag> : <Tag color="blue">Моно-клуб</Tag>,
                  },
                  {
                    title: 'Заморозка',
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
                ]}
              />
            ),
          },
        ]}
      />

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
    </Card>
  );
};
