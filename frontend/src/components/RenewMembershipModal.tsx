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
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../api/client';
import { Membership, Tariff } from '../types';

const { Text, Title } = Typography;

interface RenewMembershipModalProps {
  membership: Membership | null;
  tariffs: Tariff[];
  clientAge?: number | null;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const RenewMembershipModal: React.FC<RenewMembershipModalProps> = ({
  membership,
  tariffs,
  clientAge,
  open,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState(0);
  const [selectedTariffId, setSelectedTariffId] = useState<number | undefined>();
  const [durationMode, setDurationMode] = useState<string>('365');
  const [durationDays, setDurationDays] = useState<number>(365);
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('CARD_POS');
  const [processing, setProcessing] = useState(false);
  const [paymentResult, setPaymentResult] = useState<any>(null);

  useEffect(() => {
    if (membership && open) {
      setStep(0);
      setPaymentResult(null);
      const initialTariffId = membership.tariff_id;
      setSelectedTariffId(initialTariffId);

      const targetTariff = tariffs.find((t) => t.id === initialTariffId) || tariffs[0];
      const initialPrice = targetTariff ? targetTariff.price : 45000;
      setDurationMode('365');
      setDurationDays(365);
      setAmount(initialPrice);
      setPaymentMethod('CARD_POS');
    }
  }, [membership, open, tariffs]);

  if (!membership) return null;

  const currentTariff = tariffs.find((t) => t.id === selectedTariffId) || tariffs[0];
  const basePrice = currentTariff ? currentTariff.price : 45000;

  // Расчет стоимости от выбранного периода
  const updateDuration = (days: number, modeStr: string) => {
    setDurationMode(modeStr);
    setDurationDays(days);
    if (modeStr === '30') {
      setAmount(Math.round(basePrice / 12 / 100) * 100 || Math.round(basePrice * 0.12));
    } else if (modeStr === '90') {
      setAmount(Math.round((basePrice * 0.3) / 100) * 100);
    } else if (modeStr === '180') {
      setAmount(Math.round((basePrice * 0.55) / 100) * 100);
    } else if (modeStr === '365') {
      setAmount(basePrice);
    } else {
      setAmount(Math.round(((basePrice * days) / 365) / 100) * 100);
    }
  };

  const handleTariffChange = (tariffId: number) => {
    setSelectedTariffId(tariffId);
    const t = tariffs.find((item) => item.id === tariffId);
    if (t) {
      if (durationMode === '30') setAmount(Math.round(t.price / 12 / 100) * 100);
      else if (durationMode === '90') setAmount(Math.round((t.price * 0.3) / 100) * 100);
      else if (durationMode === '180') setAmount(Math.round((t.price * 0.55) / 100) * 100);
      else if (durationMode === '365') setAmount(t.price);
      else setAmount(Math.round(((t.price * durationDays) / 365) / 100) * 100);
    }
  };

  // Расчет новой даты окончания
  const today = dayjs().startOf('day');
  const currEnd = dayjs(membership.end_date).startOf('day');
  const baseDate = currEnd.isAfter(today) ? currEnd : today;
  const newEndDate = baseDate.add(durationDays, 'day').format('YYYY-MM-DD');
  const isExpired = currEnd.isBefore(today);

  const handlePay = async () => {
    setProcessing(true);
    try {
      // Имитация связи с банком/терминалом
      await new Promise((resolve) => setTimeout(resolve, 1400));

      const res = await api.post(`/memberships/${membership.id}/renew`, {
        tariff_id: selectedTariffId,
        duration_days: durationDays,
        amount: amount,
        payment_method: paymentMethod,
      });

      setPaymentResult(res.data);
      setStep(2);
      message.success('Оплата прошла успешно! Абонемент продлен.');
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка проведения оплаты');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal
      title={
        <Space>
          <IdcardOutlined style={{ color: '#1677ff' }} />
          <span>Продление абонемента: {membership.contract_number}</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      footer={null}
      width={680}
      destroyOnClose
    >
      <Steps
        current={step}
        style={{ margin: '16px 0 24px' }}
        items={[
          { title: 'Тариф и срок' },
          { title: 'Оплата на кассе' },
          { title: 'Чек и подтверждение' },
        ]}
      />

      {/* ШАГ 1: ВЫБОР ТАРИФА И ДЛИТЕЛЬНОСТИ */}
      {step === 0 && (
        <div>
          <Descriptions size="small" bordered column={2} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Клиент" span={2}>
              <b>{membership.client_name || `Клиент #${membership.client_id}`}</b>
            </Descriptions.Item>
            <Descriptions.Item label="Договор">{membership.contract_number}</Descriptions.Item>
            <Descriptions.Item label="Текущий статус">
              <Tag color={membership.status === 'ACTIVE' ? 'green' : membership.status === 'FROZEN' ? 'cyan' : 'default'}>
                {membership.status}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Текущий срок">
              <span>до {membership.end_date}</span>{' '}
              {isExpired ? (
                <Tag color="red" style={{ marginLeft: 6 }}>
                  Истёк
                </Tag>
              ) : (
                <Tag color="blue" style={{ marginLeft: 6 }}>
                  Действует
                </Tag>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Домашний клуб">
              {membership.home_club_name || 'Prime Fitness'}
            </Descriptions.Item>
          </Descriptions>

          <Form layout="vertical">
            <Form.Item label="Выберите тариф (программа членства)" required>
              <Select
                value={selectedTariffId}
                onChange={handleTariffChange}
                popupMatchSelectWidth={false}
                options={tariffs.map((t) => {
                  const isMinor = clientAge !== undefined && clientAge !== null && clientAge < 18;
                  const isAdult = clientAge !== undefined && clientAge !== null && clientAge >= 18;
                  const disabled = (isMinor && t.is_children_only !== 1) || (isAdult && t.is_children_only === 1);
                  const kidsBadge = t.is_children_only === 1 ? ' [Детский]' : '';
                  return {
                    label: `${t.name}${kidsBadge} (базово ${t.price.toLocaleString('ru-RU')} ₽, заморозка: ${t.max_freeze_days} дн.)`,
                    value: t.id,
                    disabled,
                  };
                })}
              />
            </Form.Item>

            <Form.Item label="Длительность продления" required>
              <Radio.Group
                value={durationMode}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '30') updateDuration(30, '30');
                  else if (val === '90') updateDuration(90, '90');
                  else if (val === '180') updateDuration(180, '180');
                  else if (val === '365') updateDuration(365, '365');
                  else setDurationMode('custom');
                }}
                style={{ width: '100%', marginBottom: 12 }}
              >
                <Space wrap>
                  <Radio.Button value="30">1 месяц (30 дн.)</Radio.Button>
                  <Radio.Button value="90">3 месяца (90 дн.)</Radio.Button>
                  <Radio.Button value="180">Полгода (180 дн.)</Radio.Button>
                  <Radio.Button value="365">1 год (365 дн.)</Radio.Button>
                  <Radio.Button value="custom">Свой срок</Radio.Button>
                </Space>
              </Radio.Group>

              {durationMode === 'custom' && (
                <Space style={{ marginTop: 8 }}>
                  <Text>Количество дней:</Text>
                  <InputNumber
                    min={7}
                    max={1000}
                    value={durationDays}
                    onChange={(val) => updateDuration(val || 30, 'custom')}
                    style={{ width: 140 }}
                  />
                </Space>
              )}
            </Form.Item>

            <Form.Item label="Стоимость продления (RUB)" required>
              <InputNumber
                min={0}
                step={500}
                value={amount}
                onChange={(val) => setAmount(val || 0)}
                style={{ width: '100%', maxWidth: 240 }}
                addonAfter="₽"
              />
            </Form.Item>
          </Form>

          <Alert
            type="info"
            showIcon
            icon={<CalendarOutlined />}
            style={{ marginBottom: 20 }}
            message={
              <span>
                {isExpired ? 'Абонемент истёк — продление начнется с сегодняшнего дня: ' : 'Продление от даты окончания: '}
                <b>{newEndDate}</b> (+{durationDays} дней)
              </span>
            }
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <Button onClick={onClose}>Отмена</Button>
            <Button type="primary" size="large" onClick={() => setStep(1)}>
              Перейти к оплате ({amount.toLocaleString('ru-RU')} ₽) →
            </Button>
          </div>
        </div>
      )}

      {/* ШАГ 2: ОПЛАТА НА КАССЕ / ЭМУЛЯЦИЯ ТЕРМИНАЛА */}
      {step === 1 && (
        <div>
          <Descriptions size="small" bordered column={1} style={{ marginBottom: 20 }}>
            <Descriptions.Item label="Договор">{membership.contract_number} ({membership.client_name})</Descriptions.Item>
            <Descriptions.Item label="Выбранный тариф">{currentTariff?.name}</Descriptions.Item>
            <Descriptions.Item label="Новая дата окончания">
              <b>{newEndDate}</b> (+{durationDays} дней)
            </Descriptions.Item>
            <Descriptions.Item label="Сумма к оплате">
              <span style={{ fontSize: 18, color: '#52c41a', fontWeight: 700 }}>
                {amount.toLocaleString('ru-RU')} ₽
              </span>
            </Descriptions.Item>
          </Descriptions>

          <Title level={5} style={{ marginBottom: 12 }}>
            Способ приема оплаты:
          </Title>

          <Radio.Group
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            style={{ width: '100%', marginBottom: 24 }}
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <Radio value="CARD_POS" style={{ padding: 10, border: '1px solid #d9d9d9', borderRadius: 8, width: '100%' }}>
                <Space>
                  <CreditCardOutlined style={{ fontSize: 20, color: '#1677ff' }} />
                  <div>
                    <b>Банковский терминал (POS)</b>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Приложить банковскую карту или телефон к терминалу рецепции</div>
                  </div>
                </Space>
              </Radio>

              <Radio value="SBP" style={{ padding: 10, border: '1px solid #d9d9d9', borderRadius: 8, width: '100%' }}>
                <Space>
                  <QrcodeOutlined style={{ fontSize: 20, color: '#722ed1' }} />
                  <div>
                    <b>Система быстрых платежей (СБП)</b>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Оплата по динамическому QR-коду через приложение любого банка</div>
                  </div>
                </Space>
              </Radio>

              <Radio value="CASH" style={{ padding: 10, border: '1px solid #d9d9d9', borderRadius: 8, width: '100%' }}>
                <Space>
                  <DollarOutlined style={{ fontSize: 20, color: '#52c41a' }} />
                  <div>
                    <b>Наличные в кассу клуба</b>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Принять наличные деньги и выдать фискальный чек</div>
                  </div>
                </Space>
              </Radio>

              <Radio value="CARD_ONLINE" style={{ padding: 10, border: '1px solid #d9d9d9', borderRadius: 8, width: '100%' }}>
                <Space>
                  <BankOutlined style={{ fontSize: 20, color: '#13c2c2' }} />
                  <div>
                    <b>Интернет-эквайринг (Ссылка на оплату)</b>
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>Отправить SMS со ссылкой на онлайн-оплату в шлюзе банка</div>
                  </div>
                </Space>
              </Radio>
            </Space>
          </Radio.Group>

          {processing ? (
            <div style={{ textAlign: 'center', padding: '30px 0' }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, fontSize: 15, fontWeight: 500 }}>
                Связь с банком-эквайером... Обработка транзакции...
              </div>
              <Text type="secondary">Пожалуйста, не закрывайте окно</Text>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 24 }}>
              <Button onClick={() => setStep(0)}>← Назад</Button>
              <Button
                type="primary"
                size="large"
                icon={<SafetyOutlined />}
                style={{ backgroundColor: '#52c41a', borderColor: '#52c41a', minWidth: 240 }}
                onClick={handlePay}
              >
                Оплатить {amount.toLocaleString('ru-RU')} ₽
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ШАГ 3: ПОДТВЕРЖДЕНИЕ И ЧЕК */}
      {step === 2 && paymentResult && (
        <div>
          <Result
            status="success"
            title="Оплата успешно проведена и подтверждена!"
            subTitle={
              <div>
                <p style={{ margin: '4px 0', fontSize: 15 }}>
                  Абонемент продлен до <b>{paymentResult.new_end_date}</b>
                </p>
                <p style={{ margin: '4px 0', color: '#8c8c8c' }}>
                  Номер фискального чека: <b>{paymentResult.order_number}</b> • Сумма: <b>{paymentResult.amount.toLocaleString('ru-RU')} ₽</b>
                </p>
              </div>
            }
            extra={[
              <Button
                type="primary"
                key="done"
                size="large"
                onClick={() => {
                  onSuccess();
                  onClose();
                }}
              >
                Готово
              </Button>,
            ]}
          />
        </div>
      )}
    </Modal>
  );
};
