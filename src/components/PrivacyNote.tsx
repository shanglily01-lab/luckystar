export function PrivacyNote({ compact = false }: { compact?: boolean }) {
  return (
    <aside className={compact ? 'privacy-note is-compact' : 'privacy-note'}>
      <p className="eyebrow">保密方案</p>
      <h2>资料保存与使用说明</h2>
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
          姓名、性别、出生年月日时和出生地，用来生成八字、设定头像和入寺称呼。资料和礼佛簿按账号保存在本机。仅在主动选择备份时，姓名、生辰、祈愿、追思及礼佛记录才会上传到本账号的云端存档。
        </li>
        <li>
          <strong>延寿塔供奉</strong>　供奉者姓名、称谓、选填的出生年月及祈愿词随供奉记录保存在服务端。再次供奉可用本账号下的编号选取，塔内不展示姓名及出生年月。
        </li>
        <li>
          <strong>到访记录：</strong>
          打开寺院时记录到访 IP、估算地区和访问流量。登录后另记录登录时间、IP、到访殿堂及礼拜时间，供本寺后台查看近 90 天的到访轨迹。
        </li>
        <li>
          <strong>使用范围：</strong>
          只用于登录、礼佛身份、八字、头像和到访统计。不出售，也不提供给无关第三方。
        </li>
        <li>
          <strong>资料管理</strong> ·
          可于香客簿的「生辰八字」修改资料。退出登录后资料仍保留在本机，清除浏览器数据会删除本机记录。云端存档可单独删除，历史备份按服务器保留策略轮换。
        </li>
      </ol>
      {compact ? null : (
        <p className="hint">请先阅读以上说明。注册即表示您同意按此方案处理账户和基础信息。</p>
      )}
    </aside>
  );
}
