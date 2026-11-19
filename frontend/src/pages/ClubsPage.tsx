import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Tag, Space, Typography, Spin, Divider, Descriptions } from 'antd';
import { EnvironmentOutlined, PhoneOutlined, ClockCircleOutlined, AppstoreOutlined } from '@ant-design/icons';
import { api } from '../api/client';
import { Club, Facility } from '../types';

const { Title, Text, Paragraph } = Typography;

export const ClubsPage: React.FC = () => {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [clubsRes, facRes] = await Promise.all([
          api.get<Club[]>('/clubs/'),
          api.get<Facility[]>('/clubs/facilities'),
        ]);
        setClubs(clubsRes.data);
        setFacilities(facRes.data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Title level={4} style={{ marginTop: 0, marginBottom: 16 }}>
        Филиалы сети Prime Fitness ({clubs.length})
      </Title>

      <Row gutter={[16, 16]}>
        {clubs.map((club) => (
          <Col xs={24} lg={8} key={club.id}>
            <Card
              title={club.name}
              extra={<Tag color="green">Открыт</Tag>}
              style={{ height: '100%' }}
            >
              <Paragraph type="secondary" ellipsis={{ rows: 2 }}>
                {club.description}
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
              </Descriptions>

              <Divider orientation="left" style={{ margin: '12px 0' }}>
                <Text style={{ fontSize: 12 }}>Залы и студии ({club.rooms?.length || 0})</Text>
              </Divider>

              <Space wrap size={[6, 6]}>
                {club.rooms?.map((room) => (
                  <Tag key={room.id} color="blue">
                    {room.name} ({room.capacity} мест)
                  </Tag>
                ))}
              </Space>
            </Card>
          </Col>
        ))}
      </Row>

      <Card
        style={{ marginTop: 24 }}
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
              <b>{f.name}</b> — {f.code}
            </Tag>
          ))}
        </Space>
      </Card>
    </div>
  );
};
