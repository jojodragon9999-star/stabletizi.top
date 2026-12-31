# 稳定梯子推荐 · StableTizi

中文套餐比较、网络观察方法与本地计算工具。站点采用 Astro 静态生成，使用 Pagefind 提供中文全文检索。网站根地址为 https://stabletizi.top/ 。

## 构建与预览

使用 Node.js 24 和 npm，在 POSIX 终端运行以下命令。

    npm ci
    npm run check
    npm run build
    npm test
    npm run preview

在浏览器打开 http://127.0.0.1:3000/ 。预览服务仅监听本机，附加禁止索引响应头。私有构建使用 npm run build:private，保留页面级禁止索引标记。访问保护须另行配置。

正式输出位于 dist，需从域名根路径提供，包括 .htaccess。使用 Apache 2.4 时启用 dir、mime、rewrite、headers、filter 和 deflate。若使用反向代理，由维护者复核 HTTPS 跳转和缓存，避免重复跳转。仓库不配置自动部署或搜索提交。

## 内容维护

页面正文位于 src/content，展示数据位于 src/data，计算样本位于 public/data。更改内容或报价后，先复核关联统计与证据，再以实际变更日运行 CONTENT_DATE=YYYY-MM-DD npm run build 并检查日期清单差异。未发生实质变化的页面沿用原日期。使用 npm test 检查生成产物。

品牌定位和资料口径见网站的推广说明及研究方法。推广链接可能带来佣金。价格、优惠及外部网站归属以页面标注的核验范围为准。链接展示清单只批准指定地址。若需暂停某品牌，将相应 registration-policy.json 条目的 state 改为 paused，再构建并确认按钮已停用。不要提交凭据、订阅配置或个人记录。

## 权利说明

网站正文和视觉素材保留各自权利。图标许可见 public/brand/lucide-license.txt。各第三方软件遵循其各自许可。
