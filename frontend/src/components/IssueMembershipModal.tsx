import React, { useState, useEffect } from 'react';
import {
  Modal,
  Steps,
  Form,
  Select,
  Radio,
  InputNumber,
  Button,
  Space,
  Descriptions,
  Tag,
  Alert,
  Spin,
  Result,
  Typography,
  Divider,
  DatePicker,
  message,
} from 'antd';
import {
  CreditCardOutlined,
  QrcodeOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  CalendarOutlined,
  IdcardOutlined,
  SafetyOutlined,
  BankOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api/client';
import { Client, Club, Tariff } from '../types';

const { Text, Title } = Typography;

export interface IssueMembershipModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  preselectedClient?: { id: number; name: string; age?: number | null } | null;
  clients?: Client[];
  tariffs: Tariff[];
  clubs: Club[];
}

const isTariffCompatible = (tariff: Tariff, age?: number | null): boolean => {
  if (age === undefined || age === null) return true;
  if (age < 18) return tariff.is_children_only === 1;
  return tariff.is_children_only !== 1;
};

const calcDurationAmount = (basePrice: number, days: number, modeStr: string): number => {
  if (modeStr === '30') {
    return Math.round(basePrice / 12 / 100) * 100 || Math.round(basePrice * 0.12);
  }
  if (modeStr === '90') {
    return Math.round((basePrice * 0.3) / 100) * 100;
  }
  if (modeStr === '180') {
    return Math.round((basePrice * 0.55) / 100) * 100;
  }
  if (modeStr === '365') {
    return basePrice;
  }
  return Math.round(((basePrice * days) / 365) / 100) * 100;
};

export const IssueMembershipModal: React.FC<IssueMembershipModalProps> = ({
  open,
  onClose,
  onSuccess,
  preselectedClient,
  clients = [],
  tariffs,
  clubs,
}) => {
  const [step, setStep] = useState(0);
  const [form] = Form.useForm();
  const [selectedClientId, setSelectedClientId] = useState<number | undefined>();
  const [selectedTariffId, setSelectedTariffId] = useState<number | undefined>();
  const [selectedClubId, setSelectedClubId] = useState<number | undefined>();
  const [startDate, setStartDate] = useState<dayjs.Dayjs>(dayjs());
  const [durationMode, setDurationMode] = useState<string>('365');
  const [durationDays, setDurationDays] = useState<number>(365);
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('CARD_POS');
  const [processing, setProcessing] = useState(false);
  const [createdMembership, setCreatedMembership] = useState<any>(null);

  useEffect(() => {
    if (open) {
      setStep(0);
      setCreatedMembership(null);
      const cId = preselectedClient?.id || (clients.length > 0 ? clients[0].id : undefined);
      setSelectedClientId(cId);

      const clientAge =
        preselectedClient?.age ?? clients.find((c) => c.id === cId)?.age ?? null;

      const compatibleTariff =
        tariffs.find((t) => isTariffCompatible(t, clientAge)) || tariffs[0];
      const tId = compatibleTariff?.id;
      setSelectedTariffId(tId);

      const clId = clubs.length > 0 ? clubs[0].id : undefined;
      setSelectedClubId(clId);

      const initialPrice = compatibleTariff ? compatibleTariff.price : 45000;

      setStartDate(dayjs());
      setDurationMode('365');
      setDurationDays(365);
      setAmount(initialPrice);
      setPaymentMethod('CARD_POS');

      form.setFieldsValue({
        client_id: cId,
        tariff_id: tId,
        home_club_id: clId,
        start_date: dayjs(),
        duration_mode: '365',
        amount: initialPrice,
        payment_method: 'CARD_POS',
      });
    }
  }, [open, preselectedClient, clients, tariffs, clubs, form]);

  const activeClientAge =
    preselectedClient?.age ?? clients.find((c) => c.id === selectedClientId)?.age ?? null;
  const isMinorClient = activeClientAge !== null && activeClientAge < 18;

  const currentTariff = tariffs.find((t) => t.id === selectedTariffId) || tariffs[0];
  const basePrice = currentTariff ? currentTariff.price : 45000;

  const updateDuration = (days: number, modeStr: string) => {
    setDurationMode(modeStr);
    setDurationDays(days);
    const calculated = calcDurationAmount(basePrice, days, modeStr);
    setAmount(calculated);
    form.setFieldsValue({ amount: calculated });
  };

  const handleTariffChange = (tariffId: number) => {
    setSelectedTariffId(tariffId);
    const t = tariffs.find((item) => item.id === tariffId);
    const newBase = t ? t.price : 45000;
    const newAmount = calcDurationAmount(newBase, durationDays, durationMode);
    setAmount(newAmount);
    form.setFieldsValue({ amount: newAmount });
  };

  const handleClientChange = (cId: number) => {
    setSelectedClientId(cId);
    form.setFieldsValue({ client_id: cId });
    const nextAge = clients.find((c) => c.id === cId)?.age ?? null;
    if (currentTariff && !isTariffCompatible(currentTariff, nextAge)) {
      const compatible = tariffs.find((t) => isTariffCompatible(t, nextAge));
      if (compatible) {
        setSelectedTariffId(compatible.id);
        const nextAmount = calcDurationAmount(compatible.price, durationDays, durationMode);
        setAmount(nextAmount);
        form.setFieldsValue({ tariff_id: compatible.id, amount: nextAmount });
      }
    }
  };

  const handleExecutePayment = async () => {
    if (!selectedClientId) {
      message.error('Выберите клиента');
      return;
    }
    if (!selectedTariffId) {
      message.error('Выберите тариф');
      return;
    }
    if (!selectedClubId) {
      message.error('Выберите домашний клуб');
      return;
    }

    setProcessing(true);
    try {
      // Имитация задержки процессинга шлюза
      await new Promise((resolve) => setTimeout(resolve, 900));

      const payload = {
        client_id: selectedClientId,
        tariff_id: selectedTariffId,
        home_club_id: selectedClubId,
        start_date: startDate.format('YYYY-MM-DD'),
        duration_days: durationDays,
        amount,
        payment_method: paymentMethod,
      };

      const res = await api.post('/memberships/', payload);
      setCreatedMembership(res.data);
      setStep(2);
      message.success('Абонемент успешно оформлен и оплачен!');
      onSuccess();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при оформлении абонемента');
    } finally {
      setProcessing(false);
    }
  };

  const calculatedEndDate = startDate.add(durationDays, 'day').format('YYYY-MM-DD');

  const selectedClientDisplay =
    preselectedClient?.name ||
    (() => {
      const found = clients.find((c) => c.id === selectedClientId);
      return found ? `${found.last_name} ${found.first_name} (${found.phone})` : 'Клиент';
    })();

  const selectedClubDisplay = clubs.find((c) => c.id === selectedClubId)?.name || 'Клуб сети';

  return (
    <Modal
      title={
        <Space>
          <IdcardOutlined style={{ color: '#1677ff' }} />
          <span>Оформление нового абонемента</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={700}
      footer={null}
      destroyOnClose
    >
      <Steps
        current={step}
        style={{ marginBottom: 24, marginTop: 8 }}
        items={[
          { title: 'Тариф и период', icon: <CalendarOutlined /> },
          { title: 'Оплата и касса', icon: <DollarOutlined /> },
          { title: 'Подтверждение', icon: <CheckCircleOutlined /> },
        ]}
      />

      {/* ШАГ 0: Выбор параметров */}
      {step === 0 && (
        <Form form={form} layout="vertical">
          {preselectedClient ? (
            <div
              style={{
                background: '#f6ffed',
                border: '1px solid #b7eb8f',
                padding: '10px 14px',
                borderRadius: 6,
                marginBottom: 16,
              }}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>Клиент:</Text>
              <div style={{ fontWeight: 600, fontSize: 15, color: '#389e0d' }}>
                <UserOutlined style={{ marginRight: 6 }} />
                {preselectedClient.name}
              </div>
            </div>
          ) : (
            <Form.Item label="Клиент" required>
              <Select
                showSearch
                placeholder="Выберите или найдите клиента"
                value={selectedClientId}
                onChange={handleClientChange}
                filterOption={(input, option) =>
                  (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                }
                options={clients.map((c) => {
                  const ageNote =
                    c.age !== undefined && c.age !== null
                      ? c.age < 18
                        ? ` [Ребёнок, ${c.age} лет]`
                        : ` [${c.age} лет]`
                      : '';
                  return {
                    value: c.id,
                    label: `${c.last_name} ${c.first_name} ${c.middle_name || ''}${ageNote} — ${c.phone}`,
                  };
                })}
              />
            </Form.Item>
          )}

          {isMinorClient && (
            <Alert
              type="info"
              showIcon
              message={`Клиенту ${activeClientAge} лет (младше 18) — доступен детский тариф`}
              style={{ marginBottom: 14 }}
            />
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item label="Тариф абонемента" required>
              <Select
                value={selectedTariffId}
                onChange={handleTariffChange}
                options={tariffs.map((t) => {
                  const allowed = isTariffCompatible(t, activeClientAge);
                  const kidsBadge = t.is_children_only === 1 ? ' [Детский]' : '';
                  const blockHint = !allowed
                    ? isMinorClient
                      ? ' (только для взрослых)'
                      : ' (только до 18 лет)'
                    : '';
                  return {
                    value: t.id,
                    disabled: !allowed,
                    label: `${t.name}${kidsBadge} (базовый: ${t.price.toLocaleString('ru-RU')} ₽)${blockHint}`,
                  };
                })}
              />
            </Form.Item>

            <Form.Item label="Домашний клуб" required>
              <Select
                value={selectedClubId}
                onChange={(val) => {
                  setSelectedClubId(val);
                  form.setFieldsValue({ home_club_id: val });
                }}
                options={clubs.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
              />
            </Form.Item>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Form.Item label="Дата начала действия">
              <DatePicker
                style={{ width: '100%' }}
                value={startDate}
                onChange={(d) => d && setStartDate(d)}
                format="YYYY-MM-DD"
                allowClear={false}
              />
            </Form.Item>

            <Form.Item label="Период / Срок действия" required>
              <Radio.Group
                value={durationMode}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    setDurationMode('custom');
                  } else {
                    updateDuration(parseInt(val, 10), val);
                  }
                }}
                buttonStyle="solid"
                style={{ width: '100%' }}
              >
                <Radio.Button value="30">1 мес</Radio.Button>
                <Radio.Button value="90">3 мес</Radio.Button>
                <Radio.Button value="180">6 мес</Radio.Button>
                <Radio.Button value="365">1 год</Radio.Button>
                <Radio.Button value="custom">Свой</Radio.Button>
              </Radio.Group>
            </Form.Item>
          </div>

          {durationMode === 'custom' && (
            <Form.Item label="Количество дней абонемента">
              <InputNumber
                min={1}
                max={1500}
                value={durationDays}
                onChange={(v) => v && updateDuration(v, 'custom')}
                style={{ width: 160 }}
                addonAfter="дней"
              />
            </Form.Item>
          )}

          {/* Карточка расчета стоимости */}
          <div
            style={{
              background: '#f5f7fa',
              padding: 16,
              borderRadius: 8,
              border: '1px solid #e8e8e8',
              marginTop: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <Text type="secondary" style={{ fontSize: 13 }}>Срок действия:</Text>
                <div style={{ fontWeight: 600, fontSize: 14 }}>
                  {startDate.format('YYYY-MM-DD')} → <Text strong style={{ color: '#1677ff' }}>{calculatedEndDate}</Text> ({durationDays} дн.)
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <Text type="secondary" style={{ fontSize: 13 }}>К оплате:</Text>
                <div style={{ fontSize: 22, fontWeight: 700, color: '#52c41a' }}>
                  {amount.toLocaleString('ru-RU')} ₽
                </div>
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right', marginTop: 20 }}>
            <Space>
              <Button onClick={onClose}>Отмена</Button>
              <Button
                type="primary"
                onClick={() => setStep(1)}
                disabled={!selectedClientId || !selectedTariffId || !selectedClubId}
              >
                Перейти к оплате →
              </Button>
            </Space>
          </div>
        </Form>
      )}

      {/* ШАГ 1: Оплата */}
      {step === 1 && (
        <div>
          <Alert
            type="info"
            showIcon
            message="Проведение платежа в кассе"
            description="Выберите способ оплаты и подтвердите транзакцию для выпуска клубного контракта."
            style={{ marginBottom: 20 }}
          />

          <Descriptions bordered column={1} size="small" style={{ marginBottom: 20 }}>
            <Descriptions.Item label="Клиент">
              <b>{selectedClientDisplay}</b>
            </Descriptions.Item>
            <Descriptions.Item label="Тариф">
              <Tag color="gold">{currentTariff.name}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Домашний клуб">
              <Tag color="blue">{selectedClubDisplay}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Период">
              {startDate.format('YYYY-MM-DD')} → <b>{calculatedEndDate}</b> ({durationDays} дн.)
            </Descriptions.Item>
            <Descriptions.Item label="Сумма к списанию">
              <b style={{ fontSize: 16, color: '#52c41a' }}>{amount.toLocaleString('ru-RU')} ₽</b>
            </Descriptions.Item>
          </Descriptions>

          <Divider orientation="left">Способ оплаты</Divider>
          <Radio.Group
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            style={{ width: '100%', marginBottom: 24 }}
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <Radio value="CARD_POS" style={{ padding: '8px 12px', border: '1px solid #d9d9d9', borderRadius: 6, width: '100%' }}>
                <Space>
                  <CreditCardOutlined style={{ color: '#1890ff', fontSize: 18 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>Банковская карта (POS-терминал на рецепции)</div>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Оплата через терминал эквайринга Сбербанк / Тинькофф</div>
                  </div>
                </Space>
              </Radio>

              <Radio value="SBP" style={{ padding: '8px 12px', border: '1px solid #d9d9d9', borderRadius: 6, width: '100%' }}>
                <Space>
                  <QrcodeOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>СБП (Система быстрых платежей / QR)</div>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Динамический QR-код на экране терминала или печать на чеке</div>
                  </div>
                </Space>
              </Radio>

              <Radio value="CASH" style={{ padding: '8px 12px', border: '1px solid #d9d9d9', borderRadius: 6, width: '100%' }}>
                <Space>
                  <DollarOutlined style={{ color: '#fa8c16', fontSize: 18 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>Наличные денежные средства</div>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Внесение в кассу клуба с фискализацией через онлайн-кассу</div>
                  </div>
                </Space>
              </Radio>
            </Space>
          </Radio.Group>

          {processing ? (
            <div style={{ textAlign: 'center', padding: '30px 0' }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, fontSize: 15, fontWeight: 500, color: '#1677ff' }}>
                Связь с банком-эквайером... Формирование договора...
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button onClick={() => setStep(0)}>← Назад</Button>
              <Button
                type="primary"
                size="large"
                icon={<SafetyOutlined />}
                style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                onClick={handleExecutePayment}
              >
                Оплатить {amount.toLocaleString('ru-RU')} ₽ и выпустить карту
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ШАГ 2: Успех */}
      {step === 2 && createdMembership && (
        <div>
          <Result
            status="success"
            title="Абонемент успешно оформлен!"
            subTitle={`Договор № ${createdMembership.contract_number} активирован. Кассовый чек сформирован.`}
            extra={[
              <Button type="primary" key="done" onClick={onClose}>
                Закрыть
              </Button>,
            ]}
          />

          <Descriptions bordered size="small" column={1} style={{ marginTop: 12 }}>
            <Descriptions.Item label="Номер договора">
              <b>{createdMembership.contract_number}</b>
            </Descriptions.Item>
            <Descriptions.Item label="Клиент">{selectedClientDisplay}</Descriptions.Item>
            <Descriptions.Item label="Тариф">{createdMembership.tariff_name}</Descriptions.Item>
            <Descriptions.Item label="Домашний клуб">{createdMembership.home_club_name}</Descriptions.Item>
            <Descriptions.Item label="Срок действия">
              {createdMembership.start_date} → <b>{createdMembership.end_date}</b>
            </Descriptions.Item>
            <Descriptions.Item label="Статус">
              <Tag color="green">Активен</Tag>
            </Descriptions.Item>
          </Descriptions>
        </div>
      )}
    </Modal>
  );
};
