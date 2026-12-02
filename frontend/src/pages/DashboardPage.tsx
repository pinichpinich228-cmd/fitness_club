import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Table, Tag, Typography, Button, Space, Spin, Alert } from 'antd';
import {
  UserOutlined,
  CalendarOutlined,
  PauseCircleOutlined,
  DollarOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { DashboardKPIs } from '../types';

const { Title } = Typography;

const METHOD_LABELS: Record<string, string> = {
  CARD_ONLINE: 'Онлайн-карта',
  CARD_POS: 'Терминал',
  SBP: 'СБП',
  CASH: 'Наличные',
  BANK_TRANSFER: 'Безнал',
};

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardKPIs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<DashboardKPIs>('/analytics/dashboard');
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Не удалось загрузить данные дашборда');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" tip="Загрузка показателей сети..." />
      </div>
    );
  }

  if (error) {
    return <Alert type="error" message={error} showIcon />;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <Title level={4} style={{ margin: 0 }}>
          Сводные показатели сети
        </Title>
        <Button icon={<ReloadOutlined />} onClick={loadData}>
          Обновить
        </Button>
      </div>

      {(data?.pending_requests_count || 0) > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 20 }}
          message={`Новые заявки на абонемент от клиентов: ${data?.pending_requests_count}`}
          description="Клиенты оставили заявки на оформление абонемента в личном кабинете. Вы можете подтвердить или отклонить их."
          action={
            <Button type="primary" size="small" onClick={() => navigate('/admin/memberships?tab=requests')}>
              Перейти к заявкам
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable onClick={() => navigate('/admin/memberships')}>
            <Statistic
              title="Активные абонементы"
              value={data?.total_active_members || 0}
              prefix={<UserOutlined style={{ color: '#1677ff' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable onClick={() => navigate('/admin/payments')}>
            <Statistic
              title="Выручка (успешные оплаты)"
              value={data?.total_revenue_month || 0}
              precision={0}
              suffix="₽"
              prefix={<DollarOutlined style={{ color: '#52c41a' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable onClick={() => navigate('/admin/schedule')}>
            <Statistic
              title="Сеансов в расписании"
              value={data?.today_sessions_count || 0}
              prefix={<CalendarOutlined style={{ color: '#722ed1' }} />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Space size={24}>
              <Statistic
                title="В очереди (FIFO)"
                value={data?.waitlist_active_count || 0}
                prefix={<ClockCircleOutlined style={{ color: '#fa8c16' }} />}
              />
              <Statistic
                title="Заморожено"
                value={data?.frozen_memberships_count || 0}
                prefix={<PauseCircleOutlined style={{ color: '#13c2c2' }} />}
              />
            </Space>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card
            title="Ближайшие групповые тренировки"
            extra={
              <Button type="link" onClick={() => navigate('/admin/schedule')}>
                Все расписание
              </Button>
            }
          >
            <Table
              dataSource={data?.upcoming_sessions || []}
              rowKey="id"
              pagination={false}
              size="small"
              columns={[
                { title: 'Программа', dataIndex: 'workout', key: 'workout', render: (v) => <b>{v}</b> },
                { title: 'Клуб', dataIndex: 'club', key: 'club' },
                { title: 'Время', dataIndex: 'time', key: 'time' },
                {
                  title: 'Запись',
                  dataIndex: 'capacity',
                  key: 'capacity',
                  render: (val: string) => <Tag color="blue">{val}</Tag>,
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="Последние кассовые операции"
            extra={
              <Button type="link" onClick={() => navigate('/admin/payments')}>
                Журнал оплат
              </Button>
            }
          >
            <Table
              dataSource={data?.recent_payments || []}
              rowKey="id"
              pagination={false}
              size="small"
              columns={[
                { title: 'Заказ', dataIndex: 'order_number', key: 'order_number' },
                { title: 'Клиент', dataIndex: 'client', key: 'client' },
                {
                  title: 'Способ',
                  dataIndex: 'method',
                  key: 'method',
                  render: (m: string) => <Tag>{METHOD_LABELS[m] || m}</Tag>,
                },
                {
                  title: 'Сумма',
                  dataIndex: 'amount',
                  key: 'amount',
                  align: 'right',
                  render: (v: number) => <b>{v.toLocaleString('ru-RU')} ₽</b>,
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};
