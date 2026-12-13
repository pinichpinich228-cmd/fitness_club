import React, { useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Tag, Space, Typography, Button } from 'antd';
import {
  DashboardOutlined,
  CalendarOutlined,
  TeamOutlined,
  IdcardOutlined,
  BankOutlined,
  DollarOutlined,
  LogoutOutlined,
  UserOutlined,
  TrophyOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const ROLE_COLORS: Record<string, string> = {
  NETWORK_ADMIN: 'blue',
  CLUB_ADMIN: 'geekblue',
  SALES_MANAGER: 'green',
  ACCOUNTANT: 'gold',
  TRAINER: 'purple',
  CLIENT: 'default',
};

const PAGE_TITLES: Record<string, string> = {
  '/admin': 'Дашборд сети',
  '/admin/schedule': 'Расписание и записи (FIFO)',
  '/admin/clients': 'Клиенты и семейный доступ',
  '/admin/trainers': 'Тренерский состав',
  '/admin/memberships': 'Абонементы и заморозки',
  '/admin/clubs': 'Клубы и инфраструктура',
  '/admin/payments': 'Финансы и касса',
};

export const AdminLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isSales = user?.role_code === 'SALES_MANAGER';

  const allMenuItems = [
    { key: '/admin', icon: <DashboardOutlined />, label: 'Дашборд' },
    { key: '/admin/schedule', icon: <CalendarOutlined />, label: 'Расписание' },
    { key: '/admin/clients', icon: <TeamOutlined />, label: 'Клиенты' },
    { key: '/admin/trainers', icon: <TrophyOutlined />, label: 'Тренеры' },
    { key: '/admin/memberships', icon: <IdcardOutlined />, label: 'Абонементы' },
    { key: '/admin/clubs', icon: <BankOutlined />, label: 'Клубы сети' },
    { key: '/admin/payments', icon: <DollarOutlined />, label: 'Финансы' },
  ];

  const menuItems = allMenuItems.filter((item) => {
    if (isSales && item.key === '/admin/payments') return false;
    return true;
  });

  const userMenu = {
    items: [
      {
        key: 'info',
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>
              {user?.first_name} {user?.last_name}
            </div>
            <div style={{ fontSize: 12, color: '#8c8c8c' }}>{user?.email}</div>
          </div>
        ),
        disabled: true,
      },
      { type: 'divider' as const },
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: 'Выйти из системы',
        danger: true,
        onClick: () => {
          logout();
          navigate('/', { replace: true });
        },
      },
    ],
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={240}
        theme="dark"
        style={{
          position: 'sticky',
          top: 0,
          height: '100vh',
          left: 0,
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? '0' : '0 20px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: '#1677ff',
              color: '#fff',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
              flexShrink: 0,
            }}
          >
            PF
          </div>
          {!collapsed && (
            <div style={{ marginLeft: 12, overflow: 'hidden', whiteSpace: 'nowrap' }}>
              <div style={{ color: '#fff', fontWeight: 600, fontSize: 15, lineHeight: 1.2 }}>
                Prime Fitness
              </div>
              <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11 }}>
                CRM / Админ-панель
              </div>
            </div>
          )}
        </div>

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ marginTop: 8 }}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            padding: '0 24px',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f0f0f0',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          <Space size={16}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              style={{ fontSize: 16, width: 40, height: 40 }}
            />
            <Text strong style={{ fontSize: 16 }}>
              {PAGE_TITLES[location.pathname] || 'Панель управления'}
            </Text>
          </Space>

          <Space size={12}>
            {user && (
              <Tag color={ROLE_COLORS[user.role_code] || 'default'}>
                {user.role_name}
              </Tag>
            )}
            <Dropdown menu={userMenu} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar style={{ backgroundColor: '#1677ff' }} icon={<UserOutlined />} />
                <Text>{user ? `${user.first_name} ${user.last_name}` : ''}</Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ margin: '24px', minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};
