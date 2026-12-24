import { findCity } from '../data/cities';
import { useMemo } from 'react';
import { AccountGate } from '../components/AccountGate';
import { ProfileForm } from '../components/ProfileForm';
import { PrivacyNote } from '../components/PrivacyNote';
import { buildBazi } from '../lib/bazi';
import { lunarText, solarText } from '../lib/calendar';
import { pad } from '../lib/time';
import type { Profile } from '../types';

export function ProfileView({
  profile,
  onLogin,
  onSave,
}: {
  profile: Profile | null;
  onLogin: () => void;
  onSave: (profile: Profile) => void;
}) {
  const chart = useMemo(() => (profile ? buildBazi(profile) : null), [profile]);

  return (
    <AccountGate onLogin={onLogin}>
      {() => (
        <section className="sheet">
          <p className="eyebrow">香客簿</p>
          <h1>生辰八字</h1>
          <p className="lead">填写姓名、出生年月日和性别。保存后生成八字，并按年龄设定头像。</p>
          {profile ? (
            <p className="who">
              {profile.name} · {profile.gender === 'male' ? '男' : '女'} · {solarText(profile.year, profile.month, profile.day)} · {lunarText(profile.year, profile.month, profile.day)} · {pad(profile.hour)}:{pad(profile.minute)} · {findCity(profile.cityId).name}
            </p>
          ) : null}
          <ProfileForm
            initial={profile}
            title={profile ? '修改资料' : '基础信息'}
            submitLabel={profile ? '保存并生成八字' : '保存并入寺'}
            onSubmit={onSave}
          />
          <PrivacyNote compact />
          {chart ? (
            <div className="bazi-board">
              <h2>八字</h2>
              <p className="hint">农历{chart.lunarText} · 属{chart.zodiac} · 真太阳时 {chart.clockLabel}</p>
              <div className="pillars">
                {chart.pillars.map((pillar) => (
                  <article key={pillar.label}>
                    <span>{pillar.label}</span>
                    <strong>{pillar.ganZhi[0]}</strong>
                    <strong>{pillar.ganZhi[1]}</strong>
                    <small>{pillar.naYin}</small>
                  </article>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      )}
    </AccountGate>
  );
}
