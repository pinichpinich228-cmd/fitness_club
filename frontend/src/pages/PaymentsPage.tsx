import React, { useEffect, useState } from 'react';
import { Card, Table, Tag, Button, Space, Modal, Form, Select, InputNumber, message, Alert } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { api } from '../api/client';
import { Payment, Client } from '../types';

const METHOD_LABELS: Record<string, { label: string; color: string }> = {
  CARD_ONLINE: { label: 'Онлайн-карта', color: 'blue' },
  CARD_POS: { label: 'Терминал POS', color: 'geekblue' },
  SBP: { label: 'СБП', color: 'purple' },
  CASH: { label: 'Наличные', color: 'green' },
  BANK_TRANSFER: { label: 'Безнал', color: 'cyan' },
};

export const PaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(false);
  const [forbiddenMsg, setForbiddenMsg] = useState<string | null>(null);

  // Create payment modal
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const loadData = async () => {
    setLoading(true);
    setForbiddenMsg(null);
    try {
      const [payRes, clRes] = await Promise.all([
        api.get<Payment[]>('/payments/'),
        api.get<Client[]>('/clients/').catch(() => ({ data: [] as Client[] })),
      ]);
      setPayments(payRes.data);
      setClients(clRes.data);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setForbiddenMsg(err.response.data?.detail || 'Доступ к финансовому журналу ограничен для вашей роли (RBAC).');
      } else {
        message.error('Не удалось загрузить журнал платежей');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (values: { client_id: number; amount: number; payment_method: string }) => {
    setSubmitting(true);
    try {
      await api.post('/payments/', values);
      message.success('Платеж успешно проведен и зарегистрирован на кассе!');
      setModalOpen(false);
      form.resetFields();
      loadData();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при проведении платежа');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card
      title="Журнал платежей и кассовые операции"
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadData}>
            Обновить
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            Принять оплату
          </Button>
        </Space>
      }
    >
      {forbiddenMsg ? (
        <Alert type="warning" showIcon message="Ограничение прав доступа (RBAC)" description={forbiddenMsg} />
      ) : (
        <Table
          loading={loading}
          dataSource={payments}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          columns={[
            { title: '№ Заказа', dataIndex: 'order_number', key: 'order', render: (v) => <b>{v}</b> },
            { title: 'Клиент', dataIndex: 'client_name', key: 'client' },
            {
              title: 'Сумма',
              dataIndex: 'amount',
              key: 'amount',
              render: (val: number, r) => (
                <b>
                  {val.toLocaleString('ru-RU')} {r.currency}
                </b>
              ),
            },
            {
              title: 'Способ оплаты',
              dataIndex: 'payment_method',
              key: 'method',
              render: (m: string) => {
                const cfg = METHOD_LABELS[m] || { label: m, color: 'default' };
                return <Tag color={cfg.color}>{cfg.label}</Tag>;
              },
            },
            {
              title: 'Статус',
              dataIndex: 'status',
              key: 'status',
              render: (st: string) => (
                <Tag color={st === 'SUCCESS' ? 'green' : st === 'FAILED' ? 'red' : 'gold'}>{st}</Tag>
              ),
            },
            { title: 'Дата оплаты', dataIndex: 'paid_at', key: 'paid_at', render: (v) => v || '—' },
          ]}
        />
      )}

      <Modal
        title="Регистрация оплаты на кассе"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
        okText="Провести оплату"
        cancelText="Отмена"
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} initialValues={{ payment_method: 'CARD_POS', amount: 15000 }}>
          <Form.Item label="Клиент" name="client_id" rules={[{ required: true, message: 'Выберите клиента' }]}>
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
          <Form.Item label="Сумма (RUB)" name="amount" rules={[{ required: true, message: 'Введите сумму' }]}>
            <InputNumber min={100} step={500} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="Способ оплаты" name="payment_method" rules={[{ required: true }]}>
            <Select
              options={[
                { label: 'Терминал POS (Карта)', value: 'CARD_POS' },
                { label: 'СБП (QR-код)', value: 'SBP' },
                { label: 'Наличные', value: 'CASH' },
                { label: 'Онлайн-карта', value: 'CARD_ONLINE' },
                { label: 'Банковский перевод', value: 'BANK_TRANSFER' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
