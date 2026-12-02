import React, { useState } from 'react';
import { Card, Form, Input, Button, Typography, Alert, Divider, Space, Tag } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const { Title, Text } = Typography;

export const LoginPage: React.FC = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    setError(null);
    try {
      await login(values.email, values.password);
      navigate('/admin');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Ошибка подключения к серверу API (проверьте, запущен ли бэкенд на порту 8000)');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email: string, password: string) => {
    form.setFieldsValue({ email, password });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #001529 0%, #003a8c 100%)',
        padding: 16,
      }}
    >
      <Card style={{ width: 420, borderRadius: 12, boxShadow: '0 12px 36px rgba(0,0,0,0.25)' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: '#1677ff',
              color: '#fff',
              fontWeight: 700,
              fontSize: 20,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 12,
            }}
          >
            PF
          </div>
          <Title level={3} style={{ margin: 0 }}>
            Prime Fitness CRM
          </Title>
          <Text type="secondary">Вход в админ-панель сети клубов</Text>
        </div>

        <Link to="/client/login" style={{ display: 'block', marginBottom: 18 }}>
          <Button type="primary" block size="large" style={{ background: '#0f766e', borderColor: '#0f766e' }}>
            Войти в личный кабинет
          </Button>
        </Link>

        {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}

        <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ email: 'admin@primefitness.ru', password: 'admin123' }}>
          <Form.Item
            label="Email"
            name="email"
            rules={[{ required: true, message: 'Введите email' }]}
          >
            <Input prefix={<MailOutlined />} placeholder="admin@primefitness.ru" size="large" />
          </Form.Item>

          <Form.Item
            label="Пароль"
            name="password"
            rules={[{ required: true, message: 'Введите пароль' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Пароль" size="large" />
          </Form.Item>

          <Button type="primary" htmlType="submit" block size="large" loading={loading}>
            Войти
          </Button>

          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Клиент клуба? <Link to="/client/login">Войти в личный кабинет</Link> · <Link to="/register">Регистрация</Link>
            </Text>
          </div>
        </Form>

        <Divider plain style={{ fontSize: 12, color: '#8c8c8c' }}>
          Быстрый вход (демо-аккаунты)
        </Divider>

        <Space wrap style={{ width: '100%', justifyContent: 'center' }}>
          <Tag
            color="blue"
            style={{ cursor: 'pointer', padding: '4px 10px' }}
            onClick={() => fillDemo('admin@primefitness.ru', 'admin123')}
          >
            Админ сети
          </Tag>
          <Tag
            color="geekblue"
            style={{ cursor: 'pointer', padding: '4px 10px' }}
            onClick={() => fillDemo('reception.city@primefitness.ru', 'reception123')}
          >
            Рецепция клуба
          </Tag>
          <Tag
            color="green"
            style={{ cursor: 'pointer', padding: '4px 10px' }}
            onClick={() => fillDemo('sales.city@primefitness.ru', 'sales123')}
          >
            Отдел продаж
          </Tag>
        </Space>
      </Card>
    </div>
  );
};
