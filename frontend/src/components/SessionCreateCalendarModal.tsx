import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Col,
  DatePicker,
  Form,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { CalendarOutlined, ClockCircleOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { api } from '../api/client';
import { Club, Room, Trainer, Workout, WorkoutSession } from '../types';

const { Text } = Typography;

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const SLOT_HOURS = Array.from({ length: 15 }, (_, idx) => idx + 7); // 07:00 .. 21:00

interface SessionCreateCalendarModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  clubs: Club[];
  workouts: Workout[];
  trainers: Trainer[];
  sessions: WorkoutSession[];
  initialClubId?: number;
  lockedClubId?: number;
  initialStart?: Dayjs | null;
}

const getMonday = (d: Dayjs): Dayjs => {
  const offset = (d.day() + 6) % 7;
  return d.startOf('day').subtract(offset, 'day');
};

export const SessionCreateCalendarModal: React.FC<SessionCreateCalendarModalProps> = ({
  open,
  onClose,
  onSuccess,
  clubs,
  workouts,
  trainers,
  sessions,
  initialClubId,
  lockedClubId,
  initialStart,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const [selectedClubId, setSelectedClubId] = useState<number | undefined>();
  const [selectedRoomId, setSelectedRoomId] = useState<number | undefined>();
  const [selectedTrainerId, setSelectedTrainerId] = useState<number | undefined>();
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<number | undefined>();
  const [calendarMonth, setCalendarMonth] = useState<Dayjs>(() => dayjs().startOf('month'));
  const [pickedDay, setPickedDay] = useState<Dayjs>(() => dayjs().startOf('day'));
  const [pickedRange, setPickedRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [allSessions, setAllSessions] = useState<WorkoutSession[]>(sessions);

  useEffect(() => {
    setAllSessions(sessions);
    if (!open) return;
    api
      .get<WorkoutSession[]>('/schedule/sessions')
      .then((res) => setAllSessions(res.data))
      .catch(() => setAllSessions(sessions));
  }, [open, sessions]);

  // Инициализация значений при открытии модального окна
  useEffect(() => {
    if (!open) return;

    const defaultClub = lockedClubId || initialClubId || clubs[0]?.id;
    const defaultStart =
      initialStart && initialStart.isAfter(dayjs())
        ? initialStart
        : dayjs().add(1, 'day').hour(10).minute(0).second(0);
    const defaultDuration = workouts[0]?.duration_minutes || 55;
    const defaultEnd = defaultStart.add(defaultDuration, 'minute');

    const clubObj = clubs.find((c) => c.id === defaultClub);
    const defaultRoom = clubObj?.rooms?.[0]?.id;

    setSelectedClubId(defaultClub);
    setSelectedRoomId(defaultRoom);
    setSelectedWorkoutId(workouts[0]?.id);
    setSelectedTrainerId(undefined);
    setCalendarMonth(defaultStart.startOf('month'));
    setPickedDay(defaultStart.startOf('day'));
    setPickedRange([defaultStart, defaultEnd]);

    form.setFieldsValue({
      club_id: defaultClub,
      room_id: defaultRoom,
      workout_id: workouts[0]?.id,
      trainer_id: undefined,
      time_range: [defaultStart, defaultEnd],
      capacity: undefined,
    });
  }, [open, initialClubId, lockedClubId, initialStart, clubs, workouts, form]);

  const availableRooms: Room[] = useMemo(() => {
    return clubs.find((c) => c.id === selectedClubId)?.rooms || [];
  }, [clubs, selectedClubId]);

  const selectedDuration = useMemo(() => {
    return workouts.find((w) => w.id === selectedWorkoutId)?.duration_minutes || 55;
  }, [workouts, selectedWorkoutId]);

  // Сессии выбранного клуба (если клуб не выбран — все активные)
  const clubSessions = useMemo(() => {
    return allSessions.filter(
      (s) => s.status !== 'CANCELLED' && (!selectedClubId || s.club_id === selectedClubId),
    );
  }, [allSessions, selectedClubId]);

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    clubSessions.forEach((s) => {
      const key = s.start_time.slice(0, 10);
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    });
    map.forEach((list) => list.sort((a, b) => a.start_time.localeCompare(b.start_time)));
    return map;
  }, [clubSessions]);

  const monthCells = useMemo(() => {
    const start = getMonday(calendarMonth.startOf('month'));
    return Array.from({ length: 42 }, (_, idx) => start.add(idx, 'day'));
  }, [calendarMonth]);

  const pickedDayKey = pickedDay.format('YYYY-MM-DD');
  const daySessions = sessionsByDay.get(pickedDayKey) || [];
  const todayDay = dayjs().startOf('day');

  const findConflictReason = (slotStart: Dayjs, slotEnd: Dayjs): string | null => {
    for (const s of allSessions) {
      if (s.status !== 'SCHEDULED' && s.status !== 'IN_PROGRESS') continue;
      const sStart = dayjs(s.start_time);
      const sEnd = dayjs(s.end_time);
      if (!(slotStart.isBefore(sEnd) && slotEnd.isAfter(sStart))) continue;

      if (selectedRoomId && s.room_id === selectedRoomId) {
        return `В зале «${s.room_name || 'выбранный зал'}» уже стоит «${s.workout_name}» (${s.start_time.slice(11, 16)}–${s.end_time.slice(11, 16)})`;
      }
      if (selectedTrainerId && s.trainer_id === selectedTrainerId) {
        return `У тренера в это время уже назначена тренировка «${s.workout_name}» (${s.start_time.slice(11, 16)}–${s.end_time.slice(11, 16)}, ${s.club_name || ''})`;
      }
    }
    return null;
  };

  const currentRangeConflict = useMemo(() => {
    if (!pickedRange) return null;
    return findConflictReason(pickedRange[0], pickedRange[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedRange, selectedRoomId, selectedTrainerId, allSessions]);

  const applyStartToForm = (start: Dayjs, durationMins = selectedDuration) => {
    const end = start.add(durationMins, 'minute');
    setPickedDay(start.startOf('day'));
    setPickedRange([start, end]);
    form.setFieldsValue({ time_range: [start, end] });
  };

  const handleSelectDay = (day: Dayjs) => {
    if (day.isBefore(todayDay, 'day')) return;
    const prevHour = pickedRange ? pickedRange[0].hour() : 10;
    const prevMinute = pickedRange ? pickedRange[0].minute() : 0;
    let nextStart = day.hour(prevHour).minute(prevMinute).second(0);
    if (nextStart.isBefore(dayjs())) {
      nextStart = dayjs().add(1, 'hour').minute(0).second(0);
    }
    applyStartToForm(nextStart);
  };

  const handleSlotClick = (hour: number) => {
    const slotStart = pickedDay.hour(hour).minute(0).second(0);
    if (slotStart.isBefore(dayjs())) {
      message.warning('Нельзя поставить тренировку на уже прошедшее время');
      return;
    }
    applyStartToForm(slotStart);
  };

  const handleSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      await api.post('/schedule/sessions', {
        club_id: values.club_id,
        room_id: values.room_id,
        workout_id: values.workout_id,
        trainer_id: values.trainer_id,
        start_time: dayjs(values.time_range[0]).format('YYYY-MM-DD HH:mm:00'),
        end_time: dayjs(values.time_range[1]).format('YYYY-MM-DD HH:mm:00'),
        capacity: values.capacity,
      });
      message.success('Тренировка поставлена в календарь!');
      onClose();
      onSuccess();
    } catch (err: any) {
      message.error(err?.response?.data?.detail || 'Ошибка при добавлении тренировки в календарь');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        <Space>
          <CalendarOutlined style={{ color: '#1677ff' }} />
          <span>Поставить тренировку в календарь</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      okButtonProps={{ disabled: !!currentRangeConflict }}
      okText="Поставить в календарь"
      cancelText="Отмена"
      width={940}
      destroyOnClose
    >
      <Row gutter={24}>
        {/* Левая колонка: Календарь выбора даты и свободных часов */}
        <Col xs={24} md={12}>
          <div
            style={{
              border: '1px solid #f0f0f0',
              borderRadius: 8,
              padding: 12,
              background: '#fafafa',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Button
                size="small"
                icon={<LeftOutlined />}
                onClick={() => setCalendarMonth((m) => m.subtract(1, 'month'))}
              />
              <Text strong style={{ textTransform: 'capitalize' }}>
                {calendarMonth.format('MMMM YYYY')}
              </Text>
              <Button
                size="small"
                icon={<RightOutlined />}
                onClick={() => setCalendarMonth((m) => m.add(1, 'month'))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 6 }}>
              {WEEKDAYS.map((wd) => (
                <div key={wd} style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: '#8c8c8c' }}>
                  {wd}
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
              {monthCells.map((day) => {
                const key = day.format('YYYY-MM-DD');
                const isSelected = key === pickedDayKey;
                const isPast = day.isBefore(todayDay, 'day');
                const isCurrentMonth = day.month() === calendarMonth.month();
                const cnt = (sessionsByDay.get(key) || []).length;

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isPast}
                    onClick={() => handleSelectDay(day)}
                    style={{
                      border: isSelected ? '2px solid #1677ff' : '1px solid #e8e8e8',
                      borderRadius: 6,
                      padding: '5px 2px',
                      background: isSelected ? '#e6f4ff' : isPast ? '#f5f5f5' : '#ffffff',
                      color: isPast ? '#bfbfbf' : isCurrentMonth ? '#262626' : '#8c8c8c',
                      cursor: isPast ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 2,
                      minHeight: 42,
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: isSelected ? 700 : 500 }}>{day.date()}</span>
                    {cnt > 0 && <Badge count={cnt} size="small" style={{ backgroundColor: '#1677ff', fontSize: 10 }} />}
                  </button>
                );
              })}
            </div>

            {/* Выбор времени на выбранный день */}
            <div style={{ marginTop: 14 }}>
              <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                <ClockCircleOutlined style={{ marginRight: 6, color: '#1677ff' }} />
                Время на {pickedDay.format('D MMMM YYYY')}
              </Text>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                {SLOT_HOURS.map((hour) => {
                  const slotStart = pickedDay.hour(hour).minute(0).second(0);
                  const slotEnd = slotStart.add(selectedDuration, 'minute');
                  const isPastSlot = slotStart.isBefore(dayjs());
                  const isActiveSlot =
                    pickedRange &&
                    pickedRange[0].format('YYYY-MM-DD HH') === slotStart.format('YYYY-MM-DD HH');
                  const conflictMsg = findConflictReason(slotStart, slotEnd);

                  return (
                    <Tooltip key={hour} title={conflictMsg || undefined}>
                      <Button
                        size="small"
                        disabled={isPastSlot || !!conflictMsg}
                        type={isActiveSlot ? 'primary' : 'default'}
                        danger={!!conflictMsg}
                        onClick={() => handleSlotClick(hour)}
                      >
                        {String(hour).padStart(2, '0')}:00
                      </Button>
                    </Tooltip>
                  );
                })}
              </div>

              <div style={{ marginTop: 12 }}>
                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                  Уже стоят в этот день ({daySessions.length}):
                </Text>
                {daySessions.length === 0 ? (
                  <Tag color="green">Весь день свободен</Tag>
                ) : (
                  <Space direction="vertical" size={4} style={{ width: '100%' }}>
                    {daySessions.map((s) => (
                      <div
                        key={s.id}
                        style={{
                          fontSize: 11,
                          padding: '4px 8px',
                          borderRadius: 4,
                          background: '#ffffff',
                          border: '1px solid #f0f0f0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span>
                          <b>
                            {s.start_time.slice(11, 16)}–{s.end_time.slice(11, 16)}
                          </b>{' '}
                          {s.workout_name}
                        </span>
                        <span style={{ color: '#8c8c8c' }}>{s.room_name}</span>
                      </div>
                    ))}
                  </Space>
                )}
              </div>
            </div>
          </div>
        </Col>

        {/* Правая колонка: Параметры тренировки */}
        <Col xs={24} md={12}>
          <Form form={form} layout="vertical" onFinish={handleSubmit}>
            <Form.Item
              label="Клуб"
              name="club_id"
              rules={[{ required: true, message: 'Выберите клуб' }]}
              extra={lockedClubId ? 'Рецепция может ставить тренировки только в своём клубе' : undefined}
            >
              <Select
                placeholder="Выберите клуб"
                disabled={!!lockedClubId}
                options={clubs.map((c) => ({ label: c.name, value: c.id }))}
                onChange={(val) => {
                  setSelectedClubId(val);
                  const clubRooms = clubs.find((c) => c.id === val)?.rooms || [];
                  const firstRoom = clubRooms[0]?.id;
                  setSelectedRoomId(firstRoom);
                  form.setFieldsValue({ room_id: firstRoom });
                }}
              />
            </Form.Item>

            <Form.Item label="Зал / Студия" name="room_id" rules={[{ required: true, message: 'Выберите зал' }]}>
              <Select
                placeholder="Сначала выберите клуб"
                options={availableRooms.map((r) => ({
                  label: `${r.name} (вместимость ${r.capacity} чел.)`,
                  value: r.id,
                }))}
                onChange={(val) => setSelectedRoomId(val)}
              />
            </Form.Item>

            <Form.Item
              label="Программа тренировки"
              name="workout_id"
              rules={[{ required: true, message: 'Выберите программу' }]}
            >
              <Select
                placeholder="Выберите программу"
                options={workouts.map((w) => ({
                  label: `${w.name} (${w.duration_minutes} мин)`,
                  value: w.id,
                }))}
                onChange={(val) => {
                  setSelectedWorkoutId(val);
                  const dur = workouts.find((w) => w.id === val)?.duration_minutes || 55;
                  if (pickedRange) {
                    applyStartToForm(pickedRange[0], dur);
                  }
                }}
              />
            </Form.Item>

            <Form.Item
              label="Инструктор"
              name="trainer_id"
              rules={[{ required: true, message: 'Выберите инструктора' }]}
            >
              <Select
                placeholder="Выберите инструктора"
                options={trainers.map((t) => ({
                  label: `${t.full_name} (${t.title})`,
                  value: t.user_id,
                }))}
                onChange={(val) => setSelectedTrainerId(val)}
              />
            </Form.Item>

            <Form.Item
              label="Выбранное время (Начало — Окончание)"
              name="time_range"
              rules={[{ required: true, message: 'Выберите дату и время на календаре' }]}
            >
              <DatePicker.RangePicker
                showTime={{ format: 'HH:mm' }}
                format="YYYY-MM-DD HH:mm"
                style={{ width: '100%' }}
                placeholder={['Начало', 'Окончание']}
                onChange={(vals) => {
                  if (vals && vals[0] && vals[1]) {
                    setPickedDay(vals[0].startOf('day'));
                    setCalendarMonth(vals[0].startOf('month'));
                    setPickedRange([vals[0], vals[1]]);
                  }
                }}
              />
            </Form.Item>

            <Form.Item
              label="Лимит вместимости (человек)"
              name="capacity"
              extra="Оставьте пустым, чтобы взять стандартную вместимость выбранного зала"
            >
              <InputNumber min={1} max={100} style={{ width: '100%' }} placeholder="По умолчанию из зала" />
            </Form.Item>

            {currentRangeConflict && (
              <Alert
                type="error"
                showIcon
                message="Время занято"
                description={currentRangeConflict}
              />
            )}
          </Form>
        </Col>
      </Row>
    </Modal>
  );
};
