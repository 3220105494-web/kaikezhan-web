# 部署说明（开课斩 · 初中英语课课练背单词）

面向"学生手机能访问 + PWA 可完整安装"的生产部署。局域网体验（手机同 WiFi 访问电脑 IP）见 §6。

## 1. 目标形态

| 项 | 说明 |
|---|---|
| 服务器 | 一台可公网访问的 Linux/Windows 主机（云服务器或内网穿透） |
| Web 服务 | Next.js 生产模式（`npm run build` + `npm run start`），默认 3000 端口 |
| 数据库 | SQLite 单文件（`web/dev.db`，单校百人规模足够）；多校/多人并发再迁 PostgreSQL |
| 域名 + HTTPS | PWA 完整安装（"添加到主屏幕"全屏启动）**必须 HTTPS**（除 localhost） |
| 音频/图标 | 静态资源在 `web/public/`（audio/、icons/），随站部署 |

## 2. 构建与启动

```bash
cd web
# 1) 灌数据库（词库 + 演示账号）
npx prisma db seed
# 2) 生产构建
npm run build
# 3) 启动（默认监听 0.0.0.0:3000）
npm run start
# 或指定端口/主机
npx next start -p 3000 -H 0.0.0.0
```

环境变量（`web/.env`，勿提交）：

| 变量 | 说明 |
|---|---|
| `DATABASE_URL` | SQLite 连接串（`file:./dev.db`） |
| `SESSION_SECRET` | JWT 签名密钥，**必须**设置（任意长随机串） |
| `COOKIE_SECURE` | **仅当部署在 HTTPS 后**设 `true`；HTTP 环境保持未设/false（否则 Safari 登录态丢失，见 HANDOFF 踩坑 27） |

## 3. 反向代理 + HTTPS（推荐：Caddy 一行搞定）

用 Caddy 自动申请 Let's Encrypt 证书（比 Nginx 简单）：

```caddy
example.com {
    reverse_proxy 127.0.0.1:3000
}
```

启动后：`COOKIE_SECURE=true` 加到 `web/.env`，重启 `next start`。

Nginx 示例（HTTP→HTTPS + 反代）：

```nginx
server {
    listen 443 ssl;
    server_name example.com;
    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 4. 部署后验证清单

1. `https://你的域名/login` 手机可打开、可登录（老师 + 学生）
2. 手机浏览器菜单出现「**添加到主屏幕**」→ 全屏启动、带图标（PWA 安装成功）
3. 登录后能开课课练/今日过关（验证 `COOKIE_SECURE=true` 后 Safari 登录态正常）
4. 发音 mp3 可播放（美音/英音切换）

## 5. 数据与备份

- 所有数据在 `web/dev.db`（SQLite 单文件）——**备份 = 复制这一个文件**（建议停机复制或 sqlite3 在线备份）
- 音频/图标为静态文件，随代码部署即可
- 升级流程：拉代码 → `npx prisma migrate deploy`（应用新迁移）→ `npm run build` → 重启 `next start`

## 6. 局域网体验（不部署，先测效果）

电脑跑 `cd web && npm run start`（生产，稳定）→ 手机连同一 WiFi → 浏览器打开 `http://电脑局域网IP:3000`。
- 查 IP：`ipconfig` 看 WLAN IPv4；或登录后看启动日志里的 Network 地址
- 局限：局域网 HTTP **不能**完整安装 PWA（无 HTTPS）；功能全部可用
- 服务器资源：最低 1 核 1G 即可（单校百人 SQLite 无压力）

## 7. 常见问题

| 问题 | 处理 |
|---|---|
| 手机 Safari 登录后跳回登录页 | `COOKIE_SECURE` 与协议不匹配（HTTP 环境必须 false） |
| 手机无法访问 | 同 WiFi？防火墙放行 3000？（Windows 入站规则允许 Node.js） |
| "添加到主屏幕"没出现 | 非 HTTPS；或 manifest/sw.js 未生效（硬刷新） |
| 部署后数据是空的 | 记得 `npx prisma db seed`（或迁移旧 dev.db） |

## 8. 最快拿到 HTTPS：Cloudflare Tunnel（无需公网服务器）

家里/办公室的电脑就能给学生手机提供 HTTPS 域名，免费、无需买服务器。前提：一个自己的域名（已托管到 Cloudflare）。

```bash
# 1) 安装 cloudflared（Windows 下载 cloudflared.exe 放 PATH）
# 2) 本机先跑起生产服务
cd web && npm run build && npm run start   # 监听 0.0.0.0:3000

# 3) 建一条隧道（首次会引导登录 Cloudflare 并授权域名）
cloudflared tunnel login
cloudflared tunnel create kkz
cloudflared tunnel route dns kkz kkz.example.com   # 用你的子域名

# 4) 跑隧道（前台或注册成服务）
cloudflared tunnel run --url http://localhost:3000 kkz
# 或：cloudflared tunnel --config config.yml run kkz
```

之后学生访问 `https://kkz.example.com` 即可（Cloudflare 自动签发证书）。

- 收到 HTTPS 域名后：把 `web/.env` 加 `COOKIE_SECURE=true` 再重启 `next start`
- 验证：手机 Safari 打开 → 分享菜单出现「**添加到主屏幕**」→ 全屏启动带图标 = PWA 安装成功

## 9. 复习提醒（Web Push）

学生端侧边栏「提醒」→ 开启复习提醒（浏览器弹通知权限，同意后订阅）。定时任务向"今天有到期复习词"的学生推一条通知。

- **已内置**：`POST /api/push/send` 接口（鉴权头 `x-push-secret` = `.env` 的 `PUSH_SECRET`）
- **VAPID 密钥**：已在 `.env`（`NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`）；换机器重新生成：
  `node -e "const w=require('web-push');console.log(w.generateVAPIDKeys())"`
- **定时触发**（服务器 crontab，每晚 19:30 提醒）：

```cron
30 19 * * * curl -s -X POST https://kkz.example.com/api/push/send -H "x-push-secret: 你的PUSH_SECRET"
```

- 注意：Web Push 只在 **HTTPS** 下生效；iOS 16.4+ 支持"添加到主屏幕"后的 Web Push（需用户主动装到主屏幕）。
