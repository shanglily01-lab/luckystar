export function PrivacyNote({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={compact ? 'privacy-note is-compact' : 'privacy-note'}>
      <p className="eyebrow">保密方案</p>
      <h2>你的资料怎么保存、怎么用</h2>
      <ol>
        <li>
          <strong>注册时收取：</strong>
          用户名、邮箱、密码。邀请码可以不填。邮箱只用来发送激活验证码。
        </li>
        <li>
          <strong>密码：</strong>
          服务器只保存加盐哈希，不保存明文。登录状态放在 HttpOnly Cookie 里。
        </li>
        <li>
          <strong>注册后的基础信息：</strong>
          姓名、性别、出生年月日时和出生地，用来生成八字、设定头像和入寺称呼。这些资料目前保存在这台设备的浏览器里，不上传到账户服务器。
        </li>
        <li>
          <strong>到访记录：</strong>
          打开寺院时会记下 IP、所属区域和访问流量，供本寺后台查看到访情况。
        </li>
        <li>
          <strong>使用范围：</strong>
          只用于登录、礼佛身份、八字、头像和到访统计。不出售，也不提供给无关第三方。
        </li>
        <li>
          <strong>你可以：</strong>
          之后在香客簿的生辰八字里修改基础信息。退出登录后，本机资料仍留在这台设备；清除浏览器数据后，这些资料会一并去掉。
        </li>
      </ol>
      {compact ? null : (
        <p className="hint">请先阅读以上说明。注册即表示你同意按此方案处理账户和基础信息。</p>
      )}
    </aside>
  );
}
