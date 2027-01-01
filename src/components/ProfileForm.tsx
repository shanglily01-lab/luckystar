import {useTranslate} from '../language';
import { useMemo, useState, type FormEvent } from 'react';
import { COUNTRIES, PROVINCES, locate } from '../data/cities';
import { lunarText, lunarToSolar, solarText, solarToLunar, type CalendarKind } from '../lib/calendar';
import { isValidDate } from '../lib/time';
import { visitorFromProfile } from '../temple/visitor';
import type { Gender, Profile } from '../types';

export type Draft = {
  name: string;
  gender: Gender;
  calendar: CalendarKind;
  year: string;
  month: string;
  day: string;
  leap: boolean;
  hour: string;
  minute: string;
  cityId: string;
};

export function draftFrom(profile: Profile | null): Draft {
  if (!profile) {
    return {
      name: '',
      gender: 'male',
      calendar: 'solar',
      year: '',
      month: '',
      day: '',
      leap: false,
      hour: '12',
      minute: '0',
      cityId: 'beijing',
    };
  }
  return {
    name: profile.name,
    gender: profile.gender,
    calendar: 'solar',
    year: String(profile.year),
    month: String(profile.month),
    day: String(profile.day),
    leap: false,
    hour: String(profile.hour),
    minute: String(profile.minute),
    cityId: profile.cityId,
  };
}

function solarFromDraft(draft: Draft) {
  const year = Number(draft.year);
  const month = Number(draft.month);
  const day = Number(draft.day);
  if (draft.calendar === 'solar') {
    return isValidDate(year, month, day) ? { year, month, day } : null;
  }
  return lunarToSolar(year, month, day, draft.leap);
}

export function ProfileForm({
  initial,
  title,
  submitLabel,
  onSubmit,
}: {
  initial: Profile | null;
  title: string;
  submitLabel: string;
  onSubmit: (profile: Profile) => void;
}) {
  const tr = useTranslate();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial));
  const [error, setError] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const place = locate(draft.cityId);
  const province = PROVINCES.find((item) => item.id === place.provinceId) ?? PROVINCES[0];
  const city = province.cities.find((item) => item.id === place.cityId) ?? province.cities[0];
  const country = COUNTRIES.find((item) => item.id === place.provinceId) ?? COUNTRIES[0];
  const worldCities = useMemo(() => {
    const text = cityQuery.trim();
    const matched = text ? country.cities.filter((item) => item.name.includes(text)) : country.cities;
    if (matched.some((item) => item.id === place.cityId) || place.scope !== 'world') return matched;
    const selected = country.cities.find((item) => item.id === place.cityId);
    return selected ? [selected, ...matched] : matched;
  }, [cityQuery, country, place.cityId, place.scope]);

  const solar = solarFromDraft(draft);
  const look = solar
    ? visitorFromProfile({
        name: draft.name,
        gender: draft.gender,
        year: solar.year,
        month: solar.month,
        day: solar.day,
        hour: Number(draft.hour) || 12,
        minute: Number(draft.minute) || 0,
        cityId: draft.cityId,
      })
    : null;

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function switchCalendar(next: CalendarKind) {
    if (next === draft.calendar) return;
    const year = Number(draft.year);
    const month = Number(draft.month);
    const day = Number(draft.day);
    if (draft.calendar === 'solar') {
      const lunar = solarToLunar(year, month, day);
      if (lunar) {
        setDraft((current) => ({
          ...current,
          calendar: 'lunar',
          year: String(lunar.year),
          month: String(lunar.month),
          day: String(lunar.day),
          leap: lunar.leap,
        }));
        return;
      }
    } else {
      const converted = lunarToSolar(year, month, day, draft.leap);
      if (converted) {
        setDraft((current) => ({
          ...current,
          calendar: 'solar',
          year: String(converted.year),
          month: String(converted.month),
          day: String(converted.day),
          leap: false,
        }));
        return;
      }
    }
    setDraft((current) => ({ ...current, calendar: next, leap: next === 'lunar' ? current.leap : false }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError('姓名要填写。');
      return;
    }
    const converted = solarFromDraft(draft);
    if (!converted) {
      setError(draft.calendar === 'lunar' ? '农历没有这一天，请核对年月日或闰月。' : '出生日期没有这一天，请核对阳历。');
      return;
    }
    const hour = draft.hour.trim() === '' ? 12 : Number(draft.hour);
    const minute = draft.minute.trim() === '' ? 0 : Number(draft.minute);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
      setError('时间请填 0–23 时、0–59 分。');
      return;
    }
    setError('');
    onSubmit({
      name,
      gender: draft.gender,
      year: converted.year,
      month: converted.month,
      day: converted.day,
      hour,
      minute,
      cityId: draft.cityId,
    });
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-title">{title}</div>
      <label>
        姓名
        <input value={draft.name} placeholder="入寺称呼" onChange={(event) => set('name', event.target.value)} />
      </label>
      <div className="tabs">
        <button type="button" className={draft.calendar === 'solar' ? 'on' : ''} onClick={() => switchCalendar('solar')}>
          {tr('阳历')}
        </button>
        <button type="button" className={draft.calendar === 'lunar' ? 'on' : ''} onClick={() => switchCalendar('lunar')}>
          {tr('农历')}
        </button>
      </div>
      <div className="form-row">
        <label>
          年
          <input inputMode="numeric" value={draft.year} placeholder="1995" onChange={(event) => set('year', event.target.value)} />
        </label>
        <label>
          月
          <input inputMode="numeric" value={draft.month} placeholder="8" onChange={(event) => set('month', event.target.value)} />
        </label>
        <label>
          日
          <input inputMode="numeric" value={draft.day} placeholder="16" onChange={(event) => set('day', event.target.value)} />
        </label>
      </div>
      {draft.calendar === 'lunar' ? (
        <label className="check">
          <input type="checkbox" checked={draft.leap} onChange={(event) => set('leap', event.target.checked)} />
          闰月
        </label>
      ) : null}
      {solar ? (
        <p className="hint">
          {solarText(solar.year, solar.month, solar.day)} · {lunarText(solar.year, solar.month, solar.day)}
        </p>
      ) : (
        <p className="hint">填好年月日后，阳历和农历会自动换算。</p>
      )}
      <div className="form-row">
        <label>
          时
          <input inputMode="numeric" value={draft.hour} placeholder="12" onChange={(event) => set('hour', event.target.value)} />
        </label>
        <label>
          分
          <input inputMode="numeric" value={draft.minute} placeholder="0" onChange={(event) => set('minute', event.target.value)} />
        </label>
        <label>
          性别
          <select value={draft.gender} onChange={(event) => set('gender', event.target.value as Gender)}>
            <option value="male">{tr('男')}</option>
            <option value="female">{tr('女')}</option>
          </select>
        </label>
      </div>
      {look ? (
        <div className="look-preview">
          <img src={look.portrait} alt="" />
          <div>
            <p className="eyebrow">头像</p>
            <strong>{look.label}</strong>
            <span>按年龄和性别自动设定，保存后出现在右上角。</span>
          </div>
        </div>
      ) : null}
      <div className="form-title">出生地</div>
      <div className={place.scope === 'cn' && province.cities.length > 1 ? 'place-grid' : 'place-grid two'}>
        <label>
          范围
          <select
            value={place.scope}
            onChange={(event) => {
              setCityQuery('');
              const next = event.target.value === 'world' ? COUNTRIES[0].cities[0].id : PROVINCES[0].cities[0].id;
              set('cityId', next);
            }}
          >
            <option value="cn">{tr('中国')}</option>
            <option value="world">{tr('国外')}</option>
          </select>
        </label>
        {place.scope === 'cn' ? (
          <label>
            省
            <select
              value={province.id}
              onChange={(event) => {
                const next = PROVINCES.find((item) => item.id === event.target.value) ?? PROVINCES[0];
                set('cityId', next.cities[0].id);
              }}
            >
              {PROVINCES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            国家
            <select
              value={country.id}
              onChange={(event) => {
                setCityQuery('');
                const next = COUNTRIES.find((item) => item.id === event.target.value) ?? COUNTRIES[0];
                set('cityId', next.cities[0].id);
              }}
            >
              {COUNTRIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {place.scope === 'cn' && province.cities.length > 1 ? (
          <label>
            市
            <select value={city.id} onChange={(event) => set('cityId', event.target.value)}>
              {province.cities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {place.scope === 'cn' && city.counties.length > 0 ? (
        <label>
          区县
          <select
            value={place.countyId}
            onChange={(event) => set('cityId', event.target.value || city.id)}
          >
            <option value="">{tr('全市')}</option>
            {city.counties.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {place.scope === 'world' ? (
        <label>
          城市
          <input value={cityQuery} placeholder="输入城市名筛选" onChange={(event) => setCityQuery(event.target.value)} />
          <select value={place.cityId} onChange={(event) => set('cityId', event.target.value)}>
            {worldCities.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <p className="hint">姓名、出生年月日和性别要填写。时辰可不改，默认午时。保存后生成八字，头像按周岁分儿童、少年、青年、中年、老年。</p>
      {error ? <p className="error">{error}</p> : null}
      <button className="primary" type="submit">
        {tr(submitLabel)}
      </button>
    </form>
  );
}
