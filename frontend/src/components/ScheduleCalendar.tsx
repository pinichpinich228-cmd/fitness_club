import React, { useMemo, useState } from 'react';
import { Badge, Button, Empty, Segmented, Space, Tag, Tooltip, Typography } from 'antd';
import {
  CalendarOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Club, WorkoutSession } from '../types';

const { Text } = Typography;

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const HOURS = Array.from({ length: 16 }, (_, idx) => idx + 7); // 07:00 .. 22:00

const STATUS_STYLE: Record<string, { border: string; bg: string; tagColor: string; label: string }> = {
  SCHEDULED: {
    border: '#1677ff',
    bg: '#e6f4ff',
    tagColor: 'blue',
    label: 'Запланировано',
  },
  IN_PROGRESS: {
    border: '#52c41a',
    bg: '#f6ffed',
    tagColor: 'green',
    label: 'Идёт сейчас',
  },
  COMPLETED: {
    border: '#bfbfbf',
    bg: '#fafafa',
    tagColor: 'default',
    label: 'Завершено',
  },
  CANCELLED: {
    border: '#ff4d4f',
    bg: '#fff2f0',
    tagColor: 'red',
    label: 'Отменено',
  },
};

interface ScheduleCalendarProps {
  sessions: WorkoutSession[];
  clubs: Club[];
  selectedClub?: number;
  lockedClubId?: number;
  canManageSchedule: boolean;
  onSelectSession: (session: WorkoutSession) => void;
  onCreateAtDateTime: (dateTime: Dayjs) => void;
}

const getMonday = (d: Dayjs): Dayjs => {
  const offset = (d.day() + 6) % 7;
  return d.startOf('day').subtract(offset, 'day');
};

export const ScheduleCalendar: React.FC<ScheduleCalendarProps> = ({
  sessions,
  clubs,
  selectedClub,
  lockedClubId,
  canManageSchedule,
  onSelectSession,
  onCreateAtDateTime,
}) => {
  const canCreateHere = canManageSchedule && (!lockedClubId || !selectedClub || selectedClub === lockedClubId);
  const [calendarMode, setCalendarMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState<Dayjs>(() => dayjs().startOf('day'));

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>();
    sessions.forEach((s) => {
      const key = s.start_time.slice(0, 10);
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    });
    map.forEach((list) => list.sort((a, b) => a.start_time.localeCompare(b.start_time)));
    return map;
  }, [sessions]);

  const monthCells = useMemo(() => {
    const monthStart = cursor.startOf('month');
    const gridStart = getMonday(monthStart);
    return Array.from({ length: 42 }, (_, idx) => gridStart.add(idx, 'day'));
  }, [cursor]);

  const weekDays = useMemo(() => {
    const monday = getMonday(cursor);
    return Array.from({ length: 7 }, (_, idx) => monday.add(idx, 'day'));
  }, [cursor]);

  const todayStr = dayjs().format('YYYY-MM-DD');
  const activeClubName = selectedClub
    ? clubs.find((c) => c.id === selectedClub)?.name || 'Выбранный клуб'
    : 'Все клубы сети';

  const periodTitle =
    calendarMode === 'month'
      ? cursor.format('MMMM YYYY')
      : `${weekDays[0].format('D MMM')} — ${weekDays[6].format('D MMM YYYY')}`;

  const handlePrev = () => {
    setCursor((prev) => (calendarMode === 'month' ? prev.subtract(1, 'month') : prev.subtract(1, 'week')));
  };

  const handleNext = () => {
    setCursor((prev) => (calendarMode === 'month' ? prev.add(1, 'month') : prev.add(1, 'week')));
  };

  return (
    <div>
      {/* Панель навигации по календарю */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginBottom: 14,
          padding: '10px 14px',
          background: '#fafafa',
          border: '1px solid #f0f0f0',
          borderRadius: 8,
        }}
      >
        <Space wrap>
          <Button icon={<LeftOutlined />} onClick={handlePrev} />
          <Button onClick={() => setCursor(dayjs().startOf('day'))}>Сегодня</Button>
          <Button icon={<RightOutlined />} onClick={handleNext} />
          <Text strong style={{ fontSize: 16, textTransform: 'capitalize', marginLeft: 4 }}>
            <CalendarOutlined style={{ marginRight: 8, color: '#1677ff' }} />
            {periodTitle}
          </Text>
          <Tag color={selectedClub ? 'blue' : 'geekblue'}>{activeClubName}</Tag>
        </Space>

        <Space wrap size={12}>
          <Space size={8} style={{ fontSize: 12 }}>
            <Badge color="#1677ff" text="Запланировано" />
            <Badge color="#52c41a" text="Идёт" />
            <Badge color="#bfbfbf" text="Завершено" />
            <Badge color="#ff4d4f" text="Отменено" />
          </Space>
          <Segmented
            value={calendarMode}
            onChange={(val) => setCalendarMode(val as 'month' | 'week')}
            options={[
              { label: 'Месяц', value: 'month' },
              { label: 'Неделя', value: 'week' },
            ]}
          />
        </Space>
      </div>

      {/* Вид: Месяц */}
      {calendarMode === 'month' ? (
        <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, overflow: 'hidden' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              background: '#fafafa',
              borderBottom: '1px solid #f0f0f0',
            }}
          >
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                style={{
                  padding: '8px 10px',
                  fontWeight: 600,
                  fontSize: 12,
                  color: idx >= 5 ? '#cf1322' : '#595959',
                  borderRight: idx < 6 ? '1px solid #f0f0f0' : undefined,
                  textAlign: 'center',
                }}
              >
                {wd}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            }}
          >
            {monthCells.map((day, idx) => {
              const dateKey = day.format('YYYY-MM-DD');
              const isCurrentMonth = day.month() === cursor.month();
              const isToday = dateKey === todayStr;
              const isPastDay = day.isBefore(dayjs().startOf('day'), 'day');
              const daySessions = sessionsByDay.get(dateKey) || [];
              const colIdx = idx % 7;

              return (
                <div
                  key={dateKey}
                  onClick={() => {
                    if (canCreateHere && !isPastDay) {
                      onCreateAtDateTime(day.hour(10).minute(0).second(0));
                    }
                  }}
                  style={{
                    minHeight: 132,
                    padding: 6,
                    background: isToday ? '#f0f7ff' : isCurrentMonth ? '#ffffff' : '#fafafa',
                    borderRight: colIdx < 6 ? '1px solid #f0f0f0' : undefined,
                    borderBottom: idx < 35 ? '1px solid #f0f0f0' : undefined,
                    cursor: canCreateHere && !isPastDay ? 'pointer' : 'default',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    opacity: isCurrentMonth ? 1 : 0.65,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 2,
                    }}
                  >
                    <span
                      style={{
                        fontWeight: isToday ? 700 : 500,
                        fontSize: 12,
                        color: isToday ? '#ffffff' : colIdx >= 5 ? '#cf1322' : '#262626',
                        background: isToday ? '#1677ff' : 'transparent',
                        borderRadius: 12,
                        padding: isToday ? '1px 7px' : '1px 2px',
                      }}
                    >
                      {day.date()}
                    </span>
                    {canCreateHere && !isPastDay && (
                      <Tooltip title={`Добавить тренировку на ${day.format('D MMMM')}`}>
                        <Button
                          type="text"
                          size="small"
                          icon={<PlusOutlined style={{ fontSize: 11 }} />}
                          style={{ width: 22, height: 22, padding: 0, color: '#1677ff' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onCreateAtDateTime(day.hour(10).minute(0).second(0));
                          }}
                        />
                      </Tooltip>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 150, overflowY: 'auto' }}>
                    {daySessions.map((s) => {
                      const st = STATUS_STYLE[s.status] || STATUS_STYLE.SCHEDULED;
                      const startHm = s.start_time.slice(11, 16);
                      const endHm = s.end_time.slice(11, 16);
                      return (
                        <Tooltip
                          key={s.id}
                          title={`${s.workout_name} (${startHm}–${endHm}) • ${s.club_name || ''} • ${s.room_name || ''} • Записано: ${s.booked_count}/${s.capacity}`}
                        >
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSession(s);
                            }}
                            style={{
                              padding: '4px 6px',
                              borderRadius: 4,
                              background: st.bg,
                              borderLeft: `3px solid ${st.border}`,
                              cursor: 'pointer',
                              fontSize: 11,
                              lineHeight: 1.3,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, fontWeight: 600 }}>
                              <span>{startHm}</span>
                              <span style={{ color: '#595959', fontWeight: 500 }}>
                                {s.booked_count}/{s.capacity}
                              </span>
                            </div>
                            <div
                              style={{
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                color: '#1f1f1f',
                                fontWeight: 500,
                              }}
                            >
                              {s.workout_name}
                            </div>
                            {!selectedClub && s.club_name && (
                              <div
                                style={{
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  color: '#8c8c8c',
                                  fontSize: 10,
                                }}
                              >
                                {s.club_name}
                              </div>
                            )}
                          </div>
                        </Tooltip>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Вид: Неделя (почасовая сетка) */
        <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, overflowX: 'auto' }}>
          <div style={{ minWidth: 840 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '72px repeat(7, minmax(110px, 1fr))',
                background: '#fafafa',
                borderBottom: '1px solid #f0f0f0',
              }}
            >
              <div style={{ padding: '10px 8px', fontSize: 12, fontWeight: 600, color: '#8c8c8c', textAlign: 'center' }}>
                Время
              </div>
              {weekDays.map((day, idx) => {
                const isToday = day.format('YYYY-MM-DD') === todayStr;
                return (
                  <div
                    key={day.format('YYYY-MM-DD')}
                    style={{
                      padding: '8px 6px',
                      textAlign: 'center',
                      borderLeft: '1px solid #f0f0f0',
                      background: isToday ? '#e6f4ff' : undefined,
                    }}
                  >
                    <div style={{ fontSize: 11, color: idx >= 5 ? '#cf1322' : '#8c8c8c', fontWeight: 600 }}>
                      {WEEKDAYS[idx]}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: isToday ? 700 : 600, color: isToday ? '#1677ff' : '#262626' }}>
                      {day.format('D MMM')}
                    </div>
                  </div>
                );
              })}
            </div>

            {HOURS.map((hour) => {
              const hourLabel = `${String(hour).padStart(2, '0')}:00`;
              return (
                <div
                  key={hour}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '72px repeat(7, minmax(110px, 1fr))',
                    borderBottom: hour < 22 ? '1px solid #f5f5f5' : undefined,
                    minHeight: 62,
                  }}
                >
                  <div
                    style={{
                      padding: '6px 8px',
                      fontSize: 12,
                      color: '#8c8c8c',
                      textAlign: 'center',
                      background: '#fafafa',
                      fontWeight: 500,
                    }}
                  >
                    {hourLabel}
                  </div>
                  {weekDays.map((day) => {
                    const dateKey = day.format('YYYY-MM-DD');
                    const slotStart = day.hour(hour).minute(0).second(0);
                    const isPastSlot = slotStart.isBefore(dayjs());
                    const daySessions = sessionsByDay.get(dateKey) || [];
                    const slotSessions = daySessions.filter((s) => {
                      const sHour = Number(s.start_time.slice(11, 13));
                      return sHour === hour;
                    });

                    return (
                      <div
                        key={`${dateKey}-${hour}`}
                        onClick={() => {
                          if (canCreateHere && !isPastSlot && slotSessions.length === 0) {
                            onCreateAtDateTime(slotStart);
                          }
                        }}
                        style={{
                          borderLeft: '1px solid #f0f0f0',
                          padding: 4,
                          background: day.format('YYYY-MM-DD') === todayStr ? '#fafcff' : '#ffffff',
                          cursor: canCreateHere && !isPastSlot ? 'pointer' : 'default',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                          position: 'relative',
                        }}
                      >
                        {slotSessions.map((s) => {
                          const st = STATUS_STYLE[s.status] || STATUS_STYLE.SCHEDULED;
                          const startHm = s.start_time.slice(11, 16);
                          const endHm = s.end_time.slice(11, 16);
                          return (
                            <div
                              key={s.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectSession(s);
                              }}
                              style={{
                                padding: '5px 7px',
                                borderRadius: 5,
                                background: st.bg,
                                borderLeft: `3px solid ${st.border}`,
                                cursor: 'pointer',
                                fontSize: 11,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                                <span>
                                  {startHm}–{endHm}
                                </span>
                                <span>
                                  {s.booked_count}/{s.capacity}
                                </span>
                              </div>
                              <div style={{ fontWeight: 600, color: '#1f1f1f', marginTop: 1 }}>{s.workout_name}</div>
                              <div style={{ color: '#595959', fontSize: 10 }}>
                                {s.room_name}
                                {!selectedClub && s.club_name ? ` • ${s.club_name}` : ''}
                              </div>
                            </div>
                          );
                        })}
                        {canCreateHere && !isPastSlot && slotSessions.length === 0 && (
                          <div
                            style={{
                              flex: 1,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0.25,
                              fontSize: 11,
                              color: '#1677ff',
                            }}
                          >
                            +
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sessions.length === 0 && (
        <div style={{ marginTop: 16 }}>
          <Empty description="По выбранному клубу пока нет тренировок" />
        </div>
      )}
    </div>
  );
};
