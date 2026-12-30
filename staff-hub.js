/* Access UG staff hub: Contacts, Inbox, Messages and school branding for staff dashboards. */
(function(){var s=document.createElement('style');s.id='agStaffHubCss';s.textContent="\n/* ===== Access UG \u2014 Notifications Center + Operations Hub ===== */\n.mc-wrap,.ops-wrap,.mc-sheet,.mc-bottom,.mc-heads,.ops-glance,.mc-snack{--k-bg:var(--surface,#fff);--k-ink:#0f1b33;--k-mut:#64748b;--k-line:#e5eaf2;--k-soft:#f4f7fc;--k-blue:#0b57d0;--k-navy:#0b3d82;font-family:\"Plus Jakarta Sans\",Inter,system-ui,sans-serif;color:var(--k-ink);-webkit-font-smoothing:antialiased}\nhtml.theme-dark .mc-wrap,html.theme-dark .ops-wrap,html.theme-dark .mc-sheet,html.theme-dark .mc-bottom,html.theme-dark .mc-heads,html.theme-dark .ops-glance,html.theme-dark .mc-snack{--k-bg:#101a2e;--k-ink:#e8eefb;--k-mut:#94a3b8;--k-line:#22314f;--k-soft:#16233d;--k-blue:#8ab4f8;--k-navy:#8ab4f8}\n.mc-lock{overflow:hidden}\n/* tabs */\n.mc-tabs{display:flex;gap:6px;padding:5px;margin:0 0 14px;background:var(--k-soft);border:1px solid var(--k-line);border-radius:999px;overflow-x:auto;scrollbar-width:none;position:sticky;top:0;z-index:5}\n.mc-tabs::-webkit-scrollbar{display:none}\n.mc-tabs button{flex:1;min-width:max-content;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 20px;border:0;border-radius:999px;background:transparent;color:var(--k-mut);font-weight:600;font-size:14.5px;line-height:1;font-family:inherit;letter-spacing:.005em;cursor:pointer;transition:.18s}\n.mc-tabs button.on{background:var(--k-navy);color:#fff;box-shadow:0 6px 16px rgba(11,61,130,.28)}\nhtml.theme-dark .mc-tabs button.on{color:#0b1220}\n.mc-count{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#e11d48;color:#fff;font-weight:700;font-size:11.5px;line-height:20px;font-family:inherit;text-align:center}\n.mc-count.nav{margin-left:auto}\n/* hero */\n.mc-hero{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:6px 2px 14px}\n.mc-hero h2{margin:0;font-weight:700;font-size:26px;line-height:1.1;font-family:inherit;letter-spacing:-.02em}.mc-hero p{margin:6px 0 0;color:var(--k-mut);font-size:14px}\n.mc-hero-btns{display:flex;gap:8px;align-items:center}\n.mc-ib{width:40px;height:40px;border-radius:50%;border:0;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer;flex:none}.mc-ib:hover{background:var(--k-soft)}\n.mc-ib.light{border:1px solid var(--k-line);background:var(--k-bg)}.mc-ib.on{color:#0e9f6e;border-color:#0e9f6e}\n.mc-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:999px;border:0;background:var(--k-navy);color:#fff;font-weight:600;font-size:14px;line-height:1;font-family:inherit;cursor:pointer}\nhtml.theme-dark .mc-btn{color:#0b1220}.mc-btn.ghost{background:transparent;color:var(--k-ink);border:1px solid var(--k-line)}.mc-btn.full{width:100%;margin-top:10px}\n/* search + chips */\n.mc-search{display:flex;align-items:center;gap:10px;padding:0 18px;height:50px;background:var(--k-soft);border:1px solid transparent;border-radius:999px;color:var(--k-mut);margin-bottom:12px}\n.mc-search:focus-within{background:var(--k-bg);border-color:var(--k-blue);box-shadow:0 0 0 3px rgba(11,87,208,.14)}\n.mc-search input{flex:1;border:0;outline:0;background:transparent;color:var(--k-ink);font-weight:500;font-size:15px;line-height:1;font-family:inherit;min-width:0}\n.mc-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 12px;scrollbar-width:none}.mc-chips::-webkit-scrollbar{display:none}\n.mc-chip{flex:none;padding:9px 15px;border-radius:999px;border:1px solid var(--k-line);background:var(--k-bg);color:var(--k-ink);font-weight:600;font-size:13.5px;line-height:1;font-family:inherit;cursor:pointer;white-space:nowrap}\n.mc-chip em{font-style:normal;background:var(--k-blue);color:#fff;border-radius:9px;padding:1px 7px;margin-left:4px;font-size:11.5px}html.theme-dark .mc-chip em{color:#0b1220}\n.mc-chip.on{background:rgba(11,87,208,.12);border-color:var(--k-blue);color:var(--k-blue)}\n.mc-select,.ops-select{width:100%;height:46px;border-radius:14px;border:1px solid var(--k-line);background:var(--k-bg);color:var(--k-ink);padding:0 14px;font-weight:600;font-size:14px;font-family:inherit;margin-bottom:12px}\n/* list rows \u2014 Google Messages style */\n.mc-list{background:var(--k-bg);border-radius:22px;border:1px solid var(--k-line);overflow:hidden;min-height:120px}\n.mc-day{padding:14px 20px 6px;font-weight:700;font-size:12px;line-height:1;font-family:inherit;letter-spacing:.08em;text-transform:uppercase;color:var(--k-mut);background:var(--k-bg)}.mc-day.center{text-align:center;padding:6px 0 14px}\n.mc-row{display:flex;align-items:flex-start;gap:14px;width:100%;padding:14px 18px;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;position:relative;transition:background .15s;font-family:inherit}\n.mc-row:hover{background:var(--k-soft)}.mc-row:active{background:rgba(11,87,208,.1)}\n.mc-row+.mc-row::before{content:\"\";position:absolute;left:80px;right:18px;top:0;border-top:1px solid var(--k-line);opacity:.6}\n.mc-row.contact{align-items:center}\n.mc-av{position:relative;flex:none;border-radius:50%;display:inline-grid;place-items:center;color:#fff;font-weight:700;overflow:hidden;letter-spacing:.02em}.mc-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.mc-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}\n.mc-top{display:flex;align-items:baseline;gap:8px}\n.mc-name{font-weight:500;font-size:16px;line-height:1.25;font-family:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.mc-role{flex:none;padding:2px 8px;border-radius:999px;background:var(--k-soft);color:var(--k-mut);font-weight:600;font-size:11px;line-height:1.5;font-family:inherit}.mc-role.solo{padding:0;background:none}\n.mc-top time{margin-left:auto;flex:none;color:var(--k-mut);font-weight:500;font-size:12.5px;line-height:1;font-family:inherit}\n.mc-snip{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--k-mut);font-size:14px;line-height:1.4}\n.mc-title{color:var(--k-ink);font-weight:500}.mc-prev{color:var(--k-mut)}\n.mc-att-chip{display:inline-flex;align-items:center;gap:6px;margin-top:4px;padding:4px 10px;border-radius:8px;background:var(--k-soft);color:var(--k-mut);font-weight:600;font-size:12px;line-height:1;font-family:inherit;width:max-content}\n.mc-row.unread .mc-name{font-weight:800}.mc-row.unread .mc-title{font-weight:800}.mc-row.unread .mc-top time{color:var(--k-blue);font-weight:700}.mc-row.unread .mc-prev{color:var(--k-ink)}\n.mc-dot{flex:none;width:11px;height:11px;border-radius:50%;background:var(--k-blue);margin-top:24px}\n.mc-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:48px 24px;text-align:center;color:var(--k-mut)}.mc-empty b{color:var(--k-ink);font-size:17px}\n.mc-sk{height:76px;margin:10px 18px;border-radius:16px;background:linear-gradient(90deg,var(--k-soft),var(--k-line),var(--k-soft));background-size:200% 100%;animation:mcsk 1.3s infinite}\n@keyframes mcsk{to{background-position:-200% 0}}\n.mc-fab{position:fixed;right:18px;bottom:172px;z-index:30;display:inline-flex;align-items:center;gap:10px;padding:16px 22px;border:0;border-radius:18px;background:var(--k-navy);color:#fff;font-weight:700;font-size:15px;line-height:1;font-family:inherit;box-shadow:0 12px 28px rgba(11,61,130,.38);cursor:pointer}\nhtml.theme-dark .mc-fab{color:#0b1220}\n@media (min-width:900px){.mc-fab{bottom:28px;right:32px}}\n.page:not(.active) .mc-fab{display:none}\n/* detail sheet */\n.mc-sheet{position:fixed;inset:0;z-index:10050;background:var(--k-bg);transform:translateX(102%);transition:transform .28s cubic-bezier(.2,.8,.2,1);display:flex;flex-direction:column}\n.mc-sheet.open{transform:none}\n@media (min-width:900px){.mc-sheet{left:auto;width:min(560px,100%);box-shadow:-24px 0 60px rgba(8,20,45,.28)}}\n.mc-sh-head{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid var(--k-line);background:var(--k-bg);padding-top:calc(10px + env(safe-area-inset-top,0px))}\n.mc-sh-who{flex:1;min-width:0}.mc-sh-who b{display:block;font-weight:700;font-size:16px;line-height:1.2;font-family:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mc-sh-who small{color:var(--k-mut);font-size:12.5px}\n.mc-sh-body{flex:1;overflow-y:auto;padding:18px 16px calc(30px + env(safe-area-inset-bottom,0px));background:var(--k-soft)}\n.mc-bubble{max-width:92%;background:var(--k-bg);border:1px solid var(--k-line);border-radius:6px 22px 22px 22px;padding:16px 18px 10px;box-shadow:0 1px 2px rgba(15,27,51,.05)}\n.mc-bubble h3{margin:0 0 8px;font-weight:700;font-size:18px;line-height:1.3;font-family:inherit;letter-spacing:-.01em}.mc-bubble p{margin:0;font-size:15.5px;line-height:1.6;overflow-wrap:anywhere}.mc-bubble a{color:var(--k-blue)}\n.mc-bubble time{display:block;margin-top:8px;text-align:right;color:var(--k-mut);font-size:11.5px}\n.mc-att{margin-top:12px;max-width:92%;background:var(--k-bg);border:1px solid var(--k-line);border-radius:22px;padding:10px;box-shadow:0 1px 2px rgba(15,27,51,.05)}\n.mc-att img{display:block;width:100%;border-radius:14px;background:var(--k-soft)}\n.mc-att-bar{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.mc-att-bar .mc-btn{padding:9px 14px;font-size:13px}\n.mc-note{display:block;margin:8px 4px 2px;color:var(--k-mut);font-size:11.5px}\n.mc-att-sk{height:260px;border-radius:14px;display:grid;place-items:center;color:var(--k-mut);font-size:13px;background:linear-gradient(90deg,var(--k-soft),var(--k-line),var(--k-soft));background-size:200% 100%;animation:mcsk 1.3s infinite}\n.mc-att.err{display:flex;flex-direction:column;gap:6px;align-items:flex-start;padding:16px}.mc-att.err span{color:var(--k-mut);font-size:13.5px}\n.mc-cta{margin-top:16px}\n/* heads-up banner + snack */\n.mc-heads{position:fixed;top:12px;left:50%;z-index:10060;width:min(520px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid rgba(255,255,255,.6);border-radius:20px;background:rgba(255,255,255,.92);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-shadow:0 18px 44px rgba(8,20,45,.28);text-align:left;cursor:pointer;transform:translate(-50%,-140%);transition:transform .32s cubic-bezier(.2,.8,.2,1);margin-top:env(safe-area-inset-top,0px);font-family:inherit}\nhtml.theme-dark .mc-heads{background:rgba(16,26,46,.92);border-color:#22314f}\n.mc-heads.in{transform:translate(-50%,0)}.mc-hu{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.mc-hu b{font-weight:700;font-size:14.5px;line-height:1.2;font-family:inherit}.mc-hu span{color:var(--k-mut);font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mc-heads time{color:var(--k-mut);font-size:12px;align-self:flex-start}\n.mc-snack{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:10070;background:#0f1b33;color:#fff;padding:12px 20px;border-radius:14px;font-weight:600;font-size:14px;font-family:inherit;box-shadow:0 10px 28px rgba(0,0,0,.3)}\n/* contact bottom sheet */\n.mc-bottom{position:fixed;inset:0;z-index:10055;background:rgba(8,20,45,.5);display:flex;align-items:flex-end;justify-content:center;opacity:0;pointer-events:none;transition:.2s}.mc-bottom.open{opacity:1;pointer-events:auto}\n.mc-bottom-card{width:min(520px,100%);background:var(--k-bg);border-radius:28px 28px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));transform:translateY(30px);transition:.25s}.mc-bottom.open .mc-bottom-card{transform:none}\n.mc-bc-head{display:flex;flex-direction:column;align-items:center;gap:4px;margin-bottom:18px}.mc-bc-head b{font-weight:700;font-size:19px;line-height:1.2;font-family:inherit;margin-top:8px}.mc-bc-head small{color:var(--k-mut)}\n.mc-bc-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(80px,1fr));gap:10px}\n.mc-act{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 6px;border-radius:18px;border:1px solid var(--k-line);background:var(--k-soft);color:var(--k-ink);font-weight:600;font-size:12.5px;line-height:1;font-family:inherit;text-decoration:none;cursor:pointer}.mc-act.wa{color:#15803d;background:#effcf4;border-color:#a7e0bd}\n/* ===== operations hub ===== */\n.ops-wrap{display:flex;flex-direction:column;gap:16px;padding-bottom:30px}\n.ops-hero{--c:#0b3d82;display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:22px 24px;border-radius:24px;color:#fff;background:linear-gradient(120deg,color-mix(in srgb,var(--c) 82%,#000) 0,var(--c) 70%,color-mix(in srgb,var(--c) 70%,#fff) 140%);box-shadow:0 14px 34px color-mix(in srgb,var(--c) 32%,transparent);position:relative;overflow:hidden}\n.ops-hero::after{content:\"\";position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.1)}\n.ops-badge{width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,.18);display:grid;place-items:center;flex:none;color:#fff}.ops-badge.sm{width:44px;height:44px;border-radius:14px;background:color-mix(in srgb,var(--c) 14%,transparent);color:var(--c)}\n.ops-ht{flex:1;min-width:200px}.ops-ht h2{margin:0;font-weight:700;font-size:24px;line-height:1.15;font-family:inherit;letter-spacing:-.02em;color:#fff}.ops-ht p{margin:6px 0 0;opacity:.88;font-size:13.5px;color:#fff}\n.ops-hb{display:flex;gap:8px;flex-wrap:wrap;align-items:center;z-index:1}.ops-hb .ops-select{width:auto;min-width:180px;margin:0;height:42px;border-radius:999px;background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.3);color:#fff}.ops-hb .ops-select option{color:#0f1b33}\n.ops-btn{display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:999px;border:0;background:var(--k-navy);color:#fff;font-weight:600;font-size:13.5px;line-height:1;font-family:inherit;cursor:pointer;text-decoration:none}html.theme-dark .ops-btn{color:#0b1220}\n.ops-btn.light{background:rgba(255,255,255,.18);color:#fff;border:1px solid rgba(255,255,255,.34)}.ops-btn.ghost{background:transparent;color:var(--k-ink);border:1px solid var(--k-line)}\n.ops-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.ops-kpis.six{grid-template-columns:repeat(6,minmax(0,1fr))}\n.ops-kpi{background:var(--k-bg);border:1px solid var(--k-line);border-radius:20px;padding:16px 18px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden}\n.ops-kpi::before{content:\"\";position:absolute;left:0;top:14px;bottom:14px;width:4px;border-radius:0 4px 4px 0;background:#94a3b8}.ops-kpi.ok::before{background:#16a34a}.ops-kpi.warn::before{background:#f59e0b}.ops-kpi.bad::before{background:#e11d48}.ops-kpi.info::before{background:#2563eb}\n.ops-kpi small{font-weight:600;font-size:11.5px;line-height:1.2;font-family:inherit;letter-spacing:.08em;text-transform:uppercase;color:var(--k-mut)}.ops-kpi b{font-weight:700;font-size:28px;line-height:1.1;font-family:inherit;letter-spacing:-.02em;overflow-wrap:anywhere}.ops-kpi span{font-size:12.5px;color:var(--k-mut)}\n.ops-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}\n.ops-card{background:var(--k-bg);border:1px solid var(--k-line);border-radius:22px;padding:18px 20px;min-width:0}\n.ops-card h4{margin:0 0 14px;font-weight:700;font-size:12.5px;line-height:1.2;font-family:inherit;letter-spacing:.1em;text-transform:uppercase;color:var(--k-mut)}.ops-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}.ops-card-head h4{margin:0}\n.ops-chart{position:relative;height:250px}.ops-nodata,.ops-empty{display:grid;place-items:center;text-align:center;min-height:120px;color:var(--k-mut);font-size:14px;padding:10px}\n.ops-table{overflow-x:auto}.ops-table table{width:100%;border-collapse:collapse;font-size:13.5px}.ops-table th{text-align:left;font-weight:600;font-size:11.5px;line-height:1;font-family:inherit;letter-spacing:.06em;text-transform:uppercase;color:var(--k-mut);padding:0 10px 10px 0}.ops-table td{padding:11px 10px 11px 0;border-top:1px solid var(--k-line);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ops-team{display:flex;flex-direction:column}.ops-person{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--k-line)}.ops-person:first-child{border-top:0}.ops-person>div{flex:1;min-width:0}.ops-person b{display:block;font-size:15px}.ops-person small{color:var(--k-mut);font-size:12.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.ops-av{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;font-size:14px;font-family:inherit;flex:none}\n.ops-chip{display:inline-block;padding:5px 11px;border-radius:999px;font-weight:600;font-size:12px;line-height:1;font-family:inherit;background:var(--k-soft);color:var(--k-mut);white-space:nowrap}.ops-chip.ok{background:#dcf5e5;color:#15803d}.ops-chip.warn{background:#fef3c7;color:#92400e}\n.ops-roles{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}\n.ops-role{--c:#0b3d82;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:18px;border-radius:22px;border:1px solid var(--k-line);background:var(--k-bg);color:inherit;text-align:left;cursor:pointer;transition:.18s;font-family:inherit}.ops-role:hover{transform:translateY(-3px);border-color:var(--c);box-shadow:0 14px 30px color-mix(in srgb,var(--c) 20%,transparent)}\n.ops-role b{font-weight:700;font-size:17px;line-height:1.2;font-family:inherit}.ops-role small{color:var(--k-mut);font-size:13px;line-height:1.4}.ops-rs{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px;color:var(--k-mut)}.ops-rs em{font-weight:700;font-size:15px;font-family:inherit;color:var(--k-ink)}\n.ops-note{padding:12px 16px;border-radius:14px;background:#fef3c7;color:#92400e;font-size:13.5px}\n.ops-skel{height:140px;border-radius:22px;background:linear-gradient(90deg,var(--k-soft),var(--k-line),var(--k-soft));background-size:200% 100%;animation:mcsk 1.3s infinite}\n.ops-glance{margin-top:18px;display:flex;flex-direction:column;gap:12px}.ops-gh{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap}.ops-gh h3{margin:0;font-weight:700;font-size:21px;line-height:1.2;font-family:inherit;letter-spacing:-.015em}.ops-gh p{margin:4px 0 0;color:var(--k-mut);font-size:13.5px}\n@media (max-width:1100px){.ops-kpis.six{grid-template-columns:repeat(3,minmax(0,1fr))}}\n@media (max-width:760px){.ops-kpis,.ops-kpis.six{grid-template-columns:repeat(2,minmax(0,1fr))}.ops-grid{grid-template-columns:1fr}.ops-hero{padding:18px}.ops-ht h2{font-size:21px}.ops-kpi b{font-size:23px}.mc-hero h2{font-size:23px}.ops-chart{height:220px}}\n\n.ag2{--bg:var(--surface,#fff);--ink:#0f1b33;--mut:#64748b;--soft:#eef2f9;--blue:#0b57d0;--on:#fff;color:var(--ink);font-family:\"Plus Jakarta Sans\",system-ui,sans-serif}\nhtml.theme-dark .ag2{--bg:#111a2b;--ink:#e8eefb;--mut:#9aa8bf;--soft:#1c2940;--blue:#8ab4f8;--on:#0b1220}\n.ag2 *{box-sizing:border-box}.ag2 [hidden],.ag2[hidden]{display:none!important}\n#messages.ag2-host>:not(#ag2Root):not(.mc-tabs){display:none!important}\n#messages>.mc-tabs{--k-soft:#eef2f9;--k-line:#e5eaf2;--k-mut:#64748b;--k-navy:#0b57d0}html.theme-dark #messages>.mc-tabs{--k-soft:#1c2940;--k-line:#22314f;--k-mut:#9aa8bf;--k-navy:#8ab4f8}\n.ag2-head{display:flex;justify-content:space-between;align-items:center}.ag2-head h2{margin:4px 0 12px;font-size:26px}\n.ag2-pill{display:flex;gap:10px;align-items:center;background:var(--soft);border-radius:99px;padding:0 18px;height:50px;margin:0 0 14px;color:var(--mut)}\n.ag2-pill input{flex:1;min-width:0;border:0;background:none;outline:0;color:var(--ink);font:inherit}\n.ag2-row{display:flex;gap:14px;align-items:center;width:100%;padding:12px 14px;border:0;border-radius:18px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}\n.ag2-row:hover,.ag2-row:focus-visible{background:var(--soft)}.ag2-row.contact{background:var(--soft);border-radius:8px;margin-bottom:3px}\n.ag2-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.ag2-main b{font-weight:600}.ag2-main>*{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ag2-main span{color:var(--mut);font-size:14px}\n.ag2-row.unread b,.ag2-row.unread .ag2-main span{font-weight:800;color:var(--ink)}\n.ag2-meta{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:12px;color:var(--mut)}.ag2-meta em{font-style:normal;background:var(--blue);color:var(--on);border-radius:99px;padding:1px 7px}\n.ag2-av{position:relative;flex:none;width:var(--s);height:var(--s);border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;font-size:calc(var(--s) * .42);overflow:hidden}.ag2-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.ag2-fab{position:fixed;right:18px;bottom:88px;z-index:30;display:flex;gap:10px;align-items:center;border:0;border-radius:18px;padding:15px 20px;background:var(--blue);color:var(--on);font-weight:700;font-size:15px;font-family:inherit;box-shadow:0 10px 26px rgba(0,0,0,.28);cursor:pointer}\n.page:not(.active) .ag2-fab{display:none}\n.ag2-screen{position:fixed;inset:0;z-index:10048;background:var(--bg);display:flex;flex-direction:column}\n@media(min-width:900px){.ag2-screen{left:auto;width:min(560px,100%);box-shadow:-20px 0 50px rgba(0,0,0,.25)}}\n.ag2-bar{display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top,0px)) 10px 8px}.ag2-bar h3{margin:0;font-size:20px;font-weight:600}\n.ag2-ib{width:44px;height:44px;flex:none;border:0;border-radius:50%;background:none;color:inherit;display:grid;place-items:center;cursor:pointer}\n.ag2-who{display:flex;flex-direction:column;min-width:0}.ag2-who small{color:var(--mut)}\n.ag2-body{flex:1;overflow:auto;padding:8px 14px 24px}\n.ag2-to{display:block;width:100%;border:0;background:var(--soft);color:var(--ink);border-radius:24px;padding:16px 20px;margin-bottom:14px;font:inherit}\n.ag2-to label{display:flex;gap:12px;align-items:center;color:var(--mut);margin:0}.ag2-to input{flex:1;min-width:0;border:0;background:none;outline:0;color:var(--ink);font:inherit;padding:4px 0}.ag2-to small{display:block;margin-top:10px;color:var(--mut)}\n.ag2-card{display:flex;gap:16px;align-items:center;width:100%;border:0;background:var(--soft);color:inherit;border-radius:18px;padding:16px 20px;margin-bottom:8px;text-align:left;font:inherit;cursor:pointer}.ag2-card i{color:var(--blue)}.ag2-card small{display:block;color:var(--mut)}\n.ag2 h4{margin:16px 16px 8px;color:var(--mut);font-size:14px}\n.ag2-empty{text-align:center;color:var(--mut);padding:36px 12px}\n.ag2-msgs{display:flex;flex-direction:column;gap:6px}.ag2-day{align-self:center;color:var(--mut);font-size:12px;margin:10px 0}\n.ag2-b{align-self:flex-start;max-width:82%;background:var(--soft);border-radius:6px 20px 20px 20px;padding:10px 14px;overflow-wrap:anywhere}.ag2-b.mine{align-self:flex-end;background:var(--blue);color:var(--on);border-radius:20px 6px 20px 20px}\n.ag2-b p{margin:0;white-space:pre-wrap}.ag2-b img{display:block;max-width:100%;border-radius:12px;margin-bottom:6px}.ag2-b time{display:block;text-align:right;font-size:11px;opacity:.75}\n.ag2-file{padding:0 18px;color:var(--mut);font-size:13px}\n.ag2-compose{display:flex;gap:8px;align-items:flex-end;padding:8px 10px calc(10px + env(safe-area-inset-bottom,0px))}\n.ag2-compose textarea{flex:1;min-width:0;border:0;outline:0;resize:none;background:var(--soft);color:var(--ink);border-radius:22px;padding:12px 16px;font:inherit;field-sizing:content;max-height:130px}\n.ag2-send{width:46px;height:46px;flex:none;border:0;border-radius:50%;background:var(--blue);color:var(--on);display:grid;place-items:center;cursor:pointer}.ag2-send:disabled{opacity:.5}\n.ag2-btn{border:0;border-radius:99px;padding:11px 20px;background:var(--blue);color:var(--on);font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}.ag2-btn.ghost{background:var(--soft);color:var(--ink)}.ag2-btn.wide{width:100%;margin-bottom:14px}\n.ag2-note{color:var(--mut);font-size:14px}\n.ag2-eve{background:var(--soft);border-radius:18px;padding:12px 14px;margin-bottom:8px}.ag2-eve summary{display:flex;gap:12px;align-items:center;cursor:pointer;list-style:none}.ag2-eve small{display:block;color:var(--mut)}.ag2-eve p{white-space:pre-wrap;line-height:1.55;margin:12px 0 0}\n.ag2-ask{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));max-width:440px;margin:auto;z-index:10065;background:var(--bg);border-radius:22px;padding:18px;box-shadow:0 16px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:6px}.ag2-ask span{color:var(--mut)}.ag2-ask div{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}\n.mc-reply{display:flex;gap:8px;margin-top:16px}.mc-reply input{flex:1;min-width:0;border:1px solid var(--k-line);border-radius:99px;padding:12px 16px;background:var(--k-bg);color:var(--k-ink);font:inherit}\n.mc-kid{display:block;width:96px;height:96px;border-radius:50%;object-fit:cover;margin:0 auto 14px}\n.mc-bubble p{white-space:pre-line}\n.ag2 .ag2-pill input,.ag2 .ag2-to input{border:0!important;background:none!important;box-shadow:none!important;width:auto;margin:0}\n\n.sidebar,.side{height:100vh;height:100dvh;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.sidebar .nav{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}.sidebar .nav button{transition:background-color .15s,color .15s}@media(max-width:860px){body:has(.sidebar.open){overflow:hidden}}\n";document.head.appendChild(s);})();
/* Access UG — Notifications Center: Contacts · Inbox · Messages (Google Messages–style) */
(function () {
  if (window.AGNotify) return;
  var sb = function () { return window.supabaseClient; };
  var LEARNER = function () { return !document.querySelector('meta[name="accessug-digest-role"]'); };
  var LOGO = "data:image/png;base64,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";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var navTo = function (p) { var f = window.showPage || window.show; if (f) f(p); };
  var TZ = "Africa/Kampala";
  var S = { uid: null, rows: [], people: {}, filter: "all", q: "", open: null, loaded: false, error: null, chan: null, contacts: [], cFilter: "all", cq: "", cLoaded: false, cSchool: "", blobs: {} };

  var IC = { cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>', qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h1"/>', mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', book: '<path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h12"/>', star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>', moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>', wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>', bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/>', dl: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.3 10.8 7.4-3.6M8.3 13.2l7.4 3.6"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', check: '<path d="m5 12 5 5 9-10"/>', plus: '<path d="M12 5v14M5 12h14"/>' };
  var ico = function (n, s) { s = s || 20; return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || "") + '</svg>'; };

  var TYPES = { attendance: ["attendance", "Attendance Desk", "#0e9f6e", "cal"], school_qr: ["system", "Access UG System", "#1769d2", "qr"], announcement: ["announcements", "School Administration", "#7c3aed", "mega"], student_profile: ["system", "Records Office", "#0891b2", "user"], assessment: ["academic", "Academic Office", "#ea580c", "book"], end_term: ["academic", "Academic Office", "#ea580c", "book"], behaviour: ["academic", "Behaviour Office", "#db2777", "star"], evening_digest: ["academic", "Evening Digest", "#0b3d82", "moon"] };
  function meta(n) {
    var t = TYPES[n.type];
    if (!t && /fee|payment|receipt|invoice/i.test(n.type || "")) t = ["fees", "Bursar\u2019s Office", "#16a34a", "wallet"];
    t = t || ["system", "Access UG System", "#1769d2", "bell"];
    return { chip: t[0], sender: t[1], color: t[2], ic: t[3] };
  }
  var ROLE = { administrator: "System Admin", school: "School Admin", teacher: "Teacher", parent: "Parent", student: "Student", staff: "Staff" };
  var okAvatar = function (u) { return u && /^https?:\/\/.+\.(webp|jpe?g|png|gif)(\?.*)?$/i.test(u) ? u : null; };
  function sender(n) {
    var p = S.people[n.sender_id], m = meta(n), pl = n.payload || {};
    if (n.type === "evening_digest" && pl.studentName) return { name: pl.studentName, role: "Evening summary", avatar: pl.photo || null, kind: "person" };
    if (p) return { name: p.full_name || "User", role: ROLE[p.role] || "Staff", avatar: okAvatar(p.avatar_url), kind: "person" };
    return { name: m.sender, role: "System", avatar: null, kind: "system", color: m.color, ic: m.ic };
  }
  var hue = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 360; };
  var initials = function (n) { var p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); };
  function avatar(s, size) {
    size = size || 48; var st = "width:" + size + "px;height:" + size + "px;font-size:" + Math.round(size * 0.38) + "px;";
    if (s.kind === "system") return '<span class="mc-av" style="' + st + '"><img src="' + LOGO + '" alt=""></span>';
    if (false) return '<span class="mc-av sys" style="' + st + "background:linear-gradient(135deg," + s.color + ',#0b2a5b)">' + ico(s.ic, Math.round(size * 0.5)) + "</span>";
    return '<span class="mc-av" style="' + st + "background:hsl(" + hue(s.name) + ' 52% 40%)">' + esc(initials(s.name)) + (s.avatar ? '<img src="' + esc(s.avatar) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</span>";
  }
  var dkey = function (d) { return new Date(d).toLocaleDateString("en-CA", { timeZone: TZ }); };
  function when(d) {
    var dt = new Date(d), k = dkey(dt), now = new Date(), diff = (new Date(dkey(now)) - new Date(k)) / 864e5;
    if (diff === 0) return dt.toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
    if (diff === 1) return "Yesterday";
    if (diff < 7) return dt.toLocaleDateString("en-GB", { timeZone: TZ, weekday: "short" });
    return dt.toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: k.slice(0, 4) === dkey(now).slice(0, 4) ? undefined : "numeric" });
  }
  function dayLabel(k) { var t = dkey(new Date()), y = dkey(new Date(Date.now() - 864e5)); return k === t ? "Today" : k === y ? "Yesterday" : new Date(k + "T12:00:00+03:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); }
  var text = function (n) { return String(n.message || n.body || "").replace(/\s+/g, " ").trim(); };
  var rich = function (s) { return esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, "<br>"); };
  var toast = function (m) { if (typeof window.toast === "function") { try { window.toast(m); return; } catch (e) {} } var t = document.createElement("div"); t.className = "mc-snack"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); };

  async function me() { if (S.uid) return S.uid; var r = await sb().auth.getUser(); S.uid = r && r.data && r.data.user && r.data.user.id; return S.uid; }
  async function ensurePeople(ids) {
    ids = ids.filter(function (x, i, a) { return x && !S.people[x] && a.indexOf(x) === i; }); if (!ids.length) return;
    var pr = await sb().from("profiles").select("id,full_name,role,avatar_url").in("id", ids); (pr.data || []).forEach(function (p) { S.people[p.id] = p; });
  }
  var unread = function () { return S.rows.filter(function (n) { return !n.is_read && !/^\[ACCESSUG_SYNC/.test(n.title || ""); }).length; };
  function badge() {
    var c = unread(), b = $("bellBadge"); if (b) { b.textContent = c > 99 ? "99+" : c; b.style.display = c ? "grid" : "none"; }
    document.querySelectorAll(".mc-count").forEach(function (e) { e.textContent = c > 99 ? "99+" : c; e.style.display = c ? "" : "none"; });
  }
  async function load() {
    var uid = await me(); if (!uid) return;
    var r = await sb().from("notifications").select("id,type,title,message,body,category,sender_id,is_read,created_at,link_page,entity_type,entity_id,payload").eq("recipient_user_id", uid).or("type.is.null,type.neq.accessug_sync_item").order("created_at", { ascending: false }).limit(250);
    if (r.error) { S.error = r.error.message; S.loaded = true; render(); return; }
    S.error = null; S.rows = (r.data || []).filter(function (n) { return !/^\[ACCESSUG_SYNC/.test(n.title || ""); });
    await ensurePeople(S.rows.map(function (n) { return n.sender_id; })).catch(function () {});
    S.loaded = true; badge(); render(); subscribe();
  }
  var CHIPS = [["all", "All"], ["unread", "Unread"], ["attendance", "Attendance"], ["academic", "Academics"], ["fees", "Fees"], ["announcements", "Announcements"], ["system", "System"]];
  function visible() {
    var q = S.q.trim().toLowerCase();
    return S.rows.filter(function (n) {
      var m = meta(n);
      if (S.filter === "unread" && n.is_read) return false;
      if (S.filter !== "all" && S.filter !== "unread" && m.chip !== S.filter) return false;
      if (q && ((n.title || "") + " " + text(n) + " " + sender(n).name).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function rowHtml(n) {
    var s = sender(n), a = n.payload && n.payload.attachment, un = !n.is_read;
    return '<button type="button" class="mc-row' + (un ? " unread" : "") + '" data-id="' + n.id + '">' + avatar(s, 48) +
      '<span class="mc-main"><span class="mc-top"><b class="mc-name">' + esc(s.name) + "</b>" + (s.kind === "person" ? '<span class="mc-role">' + esc(s.role) + "</span>" : "") + '<time>' + esc(when(n.created_at)) + "</time></span>" +
      '<span class="mc-snip"><span class="mc-title">' + esc(n.title || "Notification") + "</span>" + (text(n) ? '<span class="mc-prev"> \u2014 ' + esc(text(n)) + "</span>" : "") + "</span>" +
      (a ? '<span class="mc-att-chip">' + ico("img", 14) + " Image attached</span>" : "") + '</span>' + (un ? '<i class="mc-dot"></i>' : "") + "</button>";
  }
  function render() {
    var host = $("mcInboxList"); if (!host) return;
    var chips = $("mcChips"); if (chips) chips.innerHTML = CHIPS.map(function (c) { var n = c[0] === "unread" ? unread() : null; return '<button type="button" class="mc-chip' + (S.filter === c[0] ? " on" : "") + '" data-f="' + c[0] + '">' + c[1] + (n ? " <em>" + n + "</em>" : "") + "</button>"; }).join("");
    if (!S.loaded) { host.innerHTML = '<div class="mc-sk"></div>'.repeat(6); return; }
    if (S.error) { host.innerHTML = '<div class="mc-empty"><b>Couldn\u2019t load notifications</b><span>' + esc(S.error) + '</span><button class="mc-btn" id="mcRetry">Try again</button></div>'; return; }
    var list = visible(); if (!list.length) { host.innerHTML = '<div class="mc-empty">' + ico("bell", 34) + "<b>" + (S.rows.length ? "Nothing matches" : "You\u2019re all caught up") + "</b><span>" + (S.rows.length ? "Try a different filter or search." : "New notifications will appear here instantly.") + "</span></div>"; return; }
    var html = "", last = "";
    list.forEach(function (n) { var k = dkey(n.created_at); if (k !== last) { last = k; html += '<div class="mc-day">' + esc(dayLabel(k)) + "</div>"; } html += rowHtml(n); });
    host.innerHTML = html;
  }

  /* ---------- detail sheet ---------- */
  var R = {};
  function sheet() {
    var el = $("mcSheet"); if (el) return el;
    el = document.createElement("div"); el.id = "mcSheet"; el.className = "mc-sheet"; document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return; var n = S.rows.find(function (x) { return x.id === S.open; }); if (!n) return;
      var a = b.dataset.act;
      if (a === "back") closeSheet(true);
      else if (a === "unread") { mark([n.id], false); closeSheet(true); toast("Marked as unread"); }
      else if (a === "del") { del(n.id); closeSheet(true); }
      else if (a === "go") { closeSheet(true); navTo(n.link_page); }
      else if (a === "full" || a === "save" || a === "share") attAct(a, n);
      else if (a === "retry") renderAtt(n);
    });
    return el;
  }
  function openSheet(id) {
    var n = S.rows.find(function (x) { return x.id === id; }); if (!n) return;
    if (n.type === "direct_message" && n.sender_id && n.sender_id !== S.uid && window.AGChat) { if (!n.is_read) mark([n.id], true); window.AGChat.open(n.sender_id); return; }
    S.open = id; var s = sender(n), el = sheet(), full = new Date(n.created_at).toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
    el.innerHTML = '<div class="mc-sh-head"><button class="mc-ib" data-act="back" aria-label="Back">' + ico("back") + "</button>" + avatar(s, 40) + '<div class="mc-sh-who"><b>' + esc(s.name) + "</b><small>" + esc(s.role) + " \u00b7 " + esc(full) + '</small></div><button class="mc-ib" data-act="unread" aria-label="Mark unread">' + ico("mail") + '</button><button class="mc-ib" data-act="del" aria-label="Delete">' + ico("trash") + "</button></div>" +
      '<div class="mc-sh-body"><div class="mc-day center">' + esc(dayLabel(dkey(n.created_at))) + '</div>' + (n.payload && n.payload.photo ? '<img class="mc-kid" alt="" src="' + esc(n.payload.photo) + '" onerror="this.remove()">' : "") + '<div class="mc-bubble"><h3>' + esc(n.title || "Notification") + "</h3>" + (text(n) ? "<p>" + rich(n.message || n.body) + "</p>" : "") + "<time>" + esc(when(n.created_at)) + '</time></div><div id="mcAttach"></div>' +
      (n.link_page ? '<div class="mc-cta"><button class="mc-btn" data-act="go">Open ' + esc(String(n.link_page).replace(/[-_]/g, " ")) + " \u2192</button></div>" : "") + "</div>";
    var body = el.querySelector(".mc-sh-body");
    if (n.sender_id && n.sender_id !== S.uid && S.people[n.sender_id]) {
      body.insertAdjacentHTML("beforeend", '<form class="mc-reply"><input placeholder="Reply to ' + esc(S.people[n.sender_id].full_name || "sender") + '" aria-label="Reply" required><button class="mc-btn">Send</button></form>');
      var form = body.querySelector(".mc-reply");
      form.onsubmit = async function (e) { e.preventDefault(); var i = form.querySelector("input"), b = form.querySelector("button"); if (!i.value.trim()) return; b.disabled = true; try { await window.AGChat.send(n.sender_id, i.value.trim()); i.value = ""; closeSheet(false); await window.AGChat.open(n.sender_id); } catch (err) { toast("Not sent: " + err.message); } b.disabled = false; };
    } else body.insertAdjacentHTML("beforeend", '<p class="mc-note">Automatic message. It can’t be replied to.</p>');
    el.classList.add("open"); document.body.classList.add("mc-lock");
    try { history.pushState({ mc: 1 }, ""); S.pushed = true; } catch (e) {}
    if (!n.is_read) mark([n.id], true);
    if (n.payload && n.payload.attachment) renderAtt(n);
  }
  function closeSheet(fromUi) {
    var el = $("mcSheet"); if (!el || !el.classList.contains("open")) return;
    el.classList.remove("open"); document.body.classList.remove("mc-lock"); S.open = null;
    if (fromUi && S.pushed) { S.pushed = false; try { history.back(); } catch (e) {} } else S.pushed = false;
    render();
  }
  window.addEventListener("popstate", function () { if ($("mcSheet") && $("mcSheet").classList.contains("open")) { S.pushed = false; closeSheet(false); } });
  async function mark(ids, read) {
    S.rows.forEach(function (n) { if (ids.indexOf(n.id) >= 0) n.is_read = read; }); badge(); render();
    var r = await sb().from("notifications").update({ is_read: read }).in("id", ids); if (r.error) console.warn("[notify]", r.error);
  }
  async function del(id) {
    var keep = S.rows.slice(); S.rows = S.rows.filter(function (n) { return n.id !== id; }); badge(); render();
    var r = await sb().from("notifications").delete().eq("id", id); if (r.error) { S.rows = keep; badge(); render(); toast("Couldn\u2019t delete that notification."); } else toast("Notification deleted");
  }

  /* ---------- on-device attachments (never stored in Supabase) ---------- */
  R.digest = async function (a) {
    var L = window.EveningParentDigest; if (!L || !L.generate) throw new Error("The digest image builder isn\u2019t available on this page.");
    var res = await L.generate(a.schoolCfg || {}, a.student || {}, a.daily || {});
    if (res && res.canvas) return { canvas: res.canvas };
    var u = res && (res.src || res.url || res.dataUrl); if (u) return { url: u };
    throw new Error("The digest image couldn\u2019t be drawn.");
  };
  R.image = async function (a) { if (!/^https?:/i.test(a.url || "")) throw new Error("Invalid image link."); return { url: a.url }; };
  async function renderAtt(n) {
    var host = $("mcAttach"); if (!host) return; var a = n.payload.attachment;
    host.innerHTML = '<div class="mc-att"><div class="mc-att-sk"><span>Preparing image\u2026</span></div></div>';
    try {
      var cached = S.blobs[n.id], url = cached;
      if (!url) {
        var fn = R[a.kind]; if (!fn) throw new Error("This attachment type isn\u2019t supported on this device.");
        var out = await fn(a, n);
        if (out.canvas) { var blob = await new Promise(function (ok, no) { out.canvas.toBlob(function (b) { b ? ok(b) : no(new Error("Image export failed")); }, "image/png"); }); url = URL.createObjectURL(blob); S.blobs[n.id + ":blob"] = blob; }
        else url = out.url;
        S.blobs[n.id] = url;
      }
      if (S.open !== n.id) return;
      host.innerHTML = '<div class="mc-att"><img src="' + esc(url) + '" alt="' + esc(a.alt || "Attached image") + '"><div class="mc-att-bar"><button class="mc-btn ghost" data-act="full">' + ico("expand", 16) + " Full size</button><button class=\"mc-btn ghost\" data-act=\"save\">" + ico("dl", 16) + " Save</button>" + (navigator.share ? '<button class="mc-btn ghost" data-act="share">' + ico("share", 16) + " Share</button>" : "") + '</div><small class="mc-note">Drawn on your device \u2014 not stored on the server.</small></div>';
    } catch (e) { if (S.open === n.id) host.innerHTML = '<div class="mc-att err"><b>Image unavailable</b><span>' + esc(e.message || e) + '</span><button class="mc-btn ghost" data-act="retry">Try again</button></div>'; }
  }
  async function attAct(a, n) {
    var url = S.blobs[n.id]; if (!url) return;
    if (a === "full") { window.open(url, "_blank", "noopener"); return; }
    var name = (n.title || "image").replace(/[^\w]+/g, "-").slice(0, 40) + ".png";
    if (a === "save") { var l = document.createElement("a"); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); return; }
    try { var b = S.blobs[n.id + ":blob"] || await (await fetch(url)).blob(), f = new File([b], name, { type: b.type || "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: n.title }); else await navigator.share({ title: n.title, text: text(n) }); } catch (e) { /* cancelled */ }
  }

  /* ---------- live alerts ---------- */
  function headsUp(n) {
    var s = sender(n), el = document.createElement("button"); el.type = "button"; el.className = "mc-heads";
    el.innerHTML = avatar(s, 40) + '<span class="mc-hu"><b>' + esc(s.name) + "</b><span>" + esc(n.title || "") + (text(n) ? " \u2014 " + esc(text(n)) : "") + "</span></span><time>now</time>";
    el.onclick = function () { el.remove(); openSheet(n.id); };
    document.body.appendChild(el); requestAnimationFrame(function () { el.classList.add("in"); });
    try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
    setTimeout(function () { el.classList.remove("in"); setTimeout(function () { el.remove(); }, 300); }, 6500);
  }
  async function osNotify(n) {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
      var s = sender(n), opts = { body: (n.title || "") + (text(n) ? " \u2014 " + text(n) : ""), tag: n.id, icon: LOGO, badge: "access-badge.png", data: { id: n.id, url: location.origin + location.pathname } };
      var reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      if (reg && reg.showNotification) reg.showNotification(s.name, opts); else { var x = new Notification(s.name, opts); x.onclick = function () { window.focus(); navTo("mc-inbox"); openSheet(n.id); x.close(); }; }
    } catch (e) {}
  }
  function subscribe() {
    if (S.chan || !S.uid) return;
    S.chan = sb().channel("mc_notify_" + S.uid).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: "recipient_user_id=eq." + S.uid }, async function (p) {
      var n = p.new; if (!n || n.type === "accessug_sync_item" || /^\[ACCESSUG_SYNC/.test(n.title || "")) return;
      await ensurePeople([n.sender_id]).catch(function () {}); if (S.rows.some(function (x) { return x.id === n.id; })) return;
      S.rows.unshift(n); badge(); render(); headsUp(n); osNotify(n);
    }).subscribe();
  }
  async function enableAlerts() {
    if (!("Notification" in window)) return toast("This browser doesn\u2019t support device alerts.");
    await window.AGChat.enablePush(); paintAlertBtn();
  }
  function paintAlertBtn() { var b = $("mcAlerts"); if (!b) return; var on = "Notification" in window && Notification.permission === "granted"; b.classList.toggle("on", on); b.title = on ? "Device alerts on" : "Turn on device alerts"; }

  /* ---------- sending API ---------- */
  async function send(o) {
    var uid = await me(), ids = [].concat(o.recipientUserIds || o.recipientUserId || []).filter(Boolean); if (!ids.length) return { error: { message: "No recipients" } };
    return sb().from("notifications").insert(ids.map(function (r) { return { recipient_user_id: r, school_id: o.schoolId || null, type: o.type || "announcement", title: o.title, message: o.message || "", category: o.category || null, sender_id: uid, link_page: o.linkPage || null, entity_type: o.entityType || null, entity_id: o.entityId || null, payload: o.attachment ? { attachment: o.attachment } : null, is_read: false }; }));
  }
  async function digestInApp(row, d) {
    var ids = []; var st = await sb().from("students").select("parent_user_id").eq("id", row.student_id).maybeSingle(); if (st.data && st.data.parent_user_id) ids.push(st.data.parent_user_id);
    var lk = await sb().from("parent_student_links").select("parent_user_id").eq("student_id", row.student_id); (lk.data || []).forEach(function (x) { if (ids.indexOf(x.parent_user_id) < 0) ids.push(x.parent_user_id); });
    if (!ids.length) return; var key = "digest:" + row.digest_date;
    var ex = await sb().from("notifications").select("id").eq("entity_type", key).eq("entity_id", row.student_id).limit(1); if (ex.data && ex.data.length) return;
    var clean = function (o) { var c = JSON.parse(JSON.stringify(o || {})); ["logoUrl", "photoUrl"].forEach(function (k) { if (/^data:/i.test(c[k] || "")) c[k] = ""; }); return c; };
    var a = d.daily.attendance || {}, c = d.daily.conduct || {}, hw = d.daily.homework || {};
    return send({ recipientUserIds: ids, schoolId: row.school_id, type: "evening_digest", title: "Evening digest for " + row.student_name, message: "Attendance: " + (a.status || "Not marked") + " \u00b7 Conduct: " + (c.netPoints || 0) + " points \u00b7 Homework: " + (hw.totalCount || 0) + " item(s). Tap to see the full digest card.", entityType: key, entityId: row.student_id, attachment: { kind: "digest", alt: "Evening digest card", schoolCfg: clean(d.schoolCfg), student: clean(d.student), daily: clean(d.daily) } });
  }

  /* ---------- contacts ---------- */
  var CROLES = [["all", "All"], ["teacher", "Teachers"], ["staff", "Staff"], ["parent", "Parents"], ["student", "Students"], ["school", "Admins"]];
  async function loadContacts() {
    var host = $("mcContactList"); if (host) host.innerHTML = '<div class="mc-sk"></div>'.repeat(5);
    var sid = (window.AGChat && window.AGChat.schoolId()) || S.cSchool;
    var q = sb().from("profiles").select("id,full_name,role,email,phone,avatar_url,status,school_id").order("full_name", { ascending: true }).limit(1500);
    if (sid) q = q.eq("school_id", sid); else if (!window.show || window.showPage) { /* school app without id */ }
    var r = await q; S.cLoaded = true; S.contacts = (r.data || []).filter(function (p) { return p.full_name && p.id !== S.uid && (!LEARNER() || ["teacher", "school", "staff", "administrator"].indexOf(p.role) >= 0); }); S.cError = r.error && r.error.message; renderContacts();
  }
  function renderContacts() {
    var host = $("mcContactList"); if (!host) return;
    var chips = $("mcCChips"); if (chips) chips.innerHTML = CROLES.filter(function (c) { return !LEARNER() || (c[0] !== "parent" && c[0] !== "student"); }).map(function (c) { return '<button type="button" class="mc-chip' + (S.cFilter === c[0] ? " on" : "") + '" data-cf="' + c[0] + '">' + c[1] + "</button>"; }).join("");
    if (!S.cLoaded) return; if (S.cError) { host.innerHTML = '<div class="mc-empty"><b>Couldn\u2019t load contacts</b><span>' + esc(S.cError) + "</span></div>"; return; }
    var q = S.cq.trim().toLowerCase(), list = S.contacts.filter(function (p) { var role = p.role === "administrator" ? "school" : p.role; return (S.cFilter === "all" || role === S.cFilter) && (!q || (p.full_name + " " + (p.email || "") + " " + (p.phone || "")).toLowerCase().indexOf(q) >= 0); });
    if (!list.length) { host.innerHTML = '<div class="mc-empty">' + ico("user", 34) + "<b>No contacts found</b><span>Try another filter or search.</span></div>"; return; }
    var html = "", last = "";
    list.forEach(function (p) { var L = p.full_name[0].toUpperCase(); if (L !== last) { last = L; html += '<div class="mc-day">' + esc(L) + "</div>"; } html += '<button type="button" class="mc-row contact" data-pid="' + p.id + '">' + avatar({ name: p.full_name, avatar: okAvatar(p.avatar_url) }, 44) + '<span class="mc-main"><span class="mc-top"><b class="mc-name">' + esc(p.full_name) + '</b></span><span class="mc-snip"><span class="mc-role solo">' + esc(ROLE[p.role] || p.role || "") + "</span>" + (p.phone ? '<span class="mc-prev"> \u00b7 ' + esc(p.phone) + "</span>" : "") + "</span></span></button>"; });
    host.innerHTML = html;
  }
  function contactSheet(id) {
    var p = S.contacts.find(function (x) { return x.id === id; }); if (!p) return; var ph = String(p.phone || "").replace(/\D/g, ""); if (ph.length === 10 && ph[0] === "0") ph = "256" + ph.slice(1);
    var el = $("mcCSheet") || (function () { var d = document.createElement("div"); d.id = "mcCSheet"; d.className = "mc-bottom"; document.body.appendChild(d); d.addEventListener("click", function (e) { if (e.target === d) d.classList.remove("open"); }); return d; })();
    el.innerHTML = '<div class="mc-bottom-card"><div class="mc-bc-head">' + avatar({ name: p.full_name, avatar: okAvatar(p.avatar_url) }, 64) + "<b>" + esc(p.full_name) + "</b><small>" + esc(ROLE[p.role] || p.role || "") + (p.status ? " \u00b7 " + esc(p.status) : "") + "</small></div><div class=\"mc-bc-actions\">" +
      '<button class="mc-act" data-ca="msg">' + ico("chat") + "<span>Message</span></button>" + (ph ? '<a class="mc-act" href="tel:+' + ph + '">' + ico("phone") + "<span>Call</span></a><a class=\"mc-act wa\" target=\"_blank\" rel=\"noopener\" href=\"https://wa.me/" + ph + '">' + ico("chat") + "<span>WhatsApp</span></a>" : "") + (p.email ? '<a class="mc-act" href="mailto:' + esc(p.email) + '">' + ico("mail") + "<span>Email</span></a>" : "") + '</div><button class="mc-btn ghost full" data-ca="close">Close</button></div>';
    el.classList.add("open");
    el.onclick = function (e) {
      var b = e.target.closest("[data-ca]"); if (e.target === el) return el.classList.remove("open"); if (!b) return; el.classList.remove("open");
      if (b.dataset.ca === "msg") { if (window.AGChat) return window.AGChat.open(p.id); setTimeout(function () { var f = window.openChat || (typeof openChat === "function" ? openChat : null); if (f) f(p.id); else toast("Open the conversation with " + p.full_name + " from the Messages list."); }, 500); }
    };
  }

  /* ---------- pages, tabs, menu ---------- */
  function tabs(active) {
    return '<div class="mc-tabs" role="tablist">' + [["mc-contacts", "Contacts"], ["mc-inbox", "Inbox"], ["messages", "Messages"]].map(function (t) { return '<button type="button" role="tab" class="' + (t[0] === active ? "on" : "") + '" data-mctab="' + t[0] + '">' + t[1] + (t[0] === "mc-inbox" ? '<span class="mc-count" style="display:none"></span>' : "") + "</button>"; }).join("") + "</div>";
  }
  function buildPages() {
    var dash = $("dashboard") || $("home"); if (!dash || $("mc-inbox")) return; var parent = dash.parentNode, tag = dash.tagName.toLowerCase();
    var mk = function (id, html) { var s = document.createElement(tag); s.className = "page"; s.id = id; s.innerHTML = '<div class="mc-wrap">' + html + "</div>"; parent.appendChild(s); };
    mk("mc-inbox", tabs("mc-inbox") + '<div class="mc-hero"><div><h2>Inbox</h2><p>Notifications from the system, your school and your teachers.</p></div><div class="mc-hero-btns"><button class="mc-ib light" id="mcAlerts" title="Turn on device alerts" aria-label="Device alerts">' + ico("bell") + '</button><button class="mc-btn ghost" id="mcReadAll">' + ico("check", 16) + " Mark all read</button></div></div>" +
      '<label class="mc-search">' + ico("search", 18) + '<input id="mcSearch" type="search" placeholder="Search notifications" autocomplete="off"></label><div class="mc-chips" id="mcChips"></div><div class="mc-list" id="mcInboxList"></div><button class="mc-fab" id="mcFab" aria-label="Start chat">' + ico("plus", 22) + "<span>Start chat</span></button>");
    mk("mc-contacts", tabs("mc-contacts") + '<div class="mc-hero"><div><h2>Contacts</h2><p>Everyone at your school \u2014 tap a person to message, call or email.</p></div></div><div id="mcSchoolPick"></div><label class="mc-search">' + ico("search", 18) + '<input id="mcCSearch" type="search" placeholder="Search name, phone or email" autocomplete="off"></label><div class="mc-chips" id="mcCChips"></div><div class="mc-list" id="mcContactList"></div>');
    var msg = $("messages"); if (msg && !msg.querySelector(".mc-tabs")) msg.insertAdjacentHTML("afterbegin", tabs("messages"));
    var P = $("mc-inbox"), C = $("mc-contacts");
    P.addEventListener("click", function (e) {
      var r = e.target.closest(".mc-row"), c = e.target.closest("[data-f]");
      if (r) openSheet(r.dataset.id); else if (c) { S.filter = c.dataset.f; render(); } else if (e.target.closest("#mcReadAll")) { var ids = S.rows.filter(function (n) { return !n.is_read; }).map(function (n) { return n.id; }); if (ids.length) mark(ids, true); toast("All caught up"); } else if (e.target.closest("#mcAlerts")) enableAlerts(); else if (e.target.closest("#mcFab")) window.AGChat.newChat(); else if (e.target.closest("#mcRetry")) load();
    });
    $("mcSearch").addEventListener("input", function (e) { S.q = e.target.value; render(); });
    C.addEventListener("click", function (e) { var r = e.target.closest("[data-pid]"), c = e.target.closest("[data-cf]"); if (r) contactSheet(r.dataset.pid); else if (c) { S.cFilter = c.dataset.cf; renderContacts(); } });
    $("mcCSearch").addEventListener("input", function (e) { S.cq = e.target.value; renderContacts(); });
    document.addEventListener("click", function (e) { var t = e.target.closest("[data-mctab]"); if (t) navTo(t.dataset.mctab); });
    if (!(typeof schoolId !== "undefined") && typeof schoolsCache !== "undefined") {
      var pick = $("mcSchoolPick"); pick.innerHTML = '<select id="mcSchoolSel" class="mc-select"><option value="">Choose a school\u2026</option></select>';
      var fill = function () { var sel = $("mcSchoolSel"); if (sel.options.length > 1) return; (schoolsCache || []).forEach(function (s) { var o = document.createElement("option"); o.value = s.id; o.textContent = s.name; sel.appendChild(o); }); };
      fill(); $("mcSchoolSel").addEventListener("focus", fill); $("mcSchoolSel").addEventListener("change", function (e) { S.cSchool = e.target.value; S.cLoaded = false; if (S.cSchool) loadContacts(); else { S.contacts = []; S.cLoaded = true; renderContacts(); } });
      S.cNeedsSchool = true;
    }
    var title = function (p, t) { try { if (typeof titles === "object") titles[p] = t; else if (typeof pageTitles === "object") pageTitles[p] = t; } catch (e) {} }; title("mc-inbox", "Inbox"); title("mc-contacts", "Contacts");
  }
  function addNav() {
    var nav = $("sidebarNav"); if (!nav || nav.querySelector('[data-page="mc-contacts"]')) return;
    var mkb = function (page, label, ic) { var b = document.createElement("button"); b.type = "button"; b.dataset.page = page; b.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + IC[ic] + "</svg></span>" + label + (page === "mc-inbox" ? '<span class="mc-count nav" style="display:none"></span>' : ""); b.addEventListener("click", function () { navTo(page); }); return b; };
    var anchor = nav.querySelector('[data-page="messages"]'), contacts = mkb("mc-contacts", "Contacts", "user");
    if (anchor) { anchor.parentNode.insertBefore(contacts, anchor); } else nav.insertBefore(contacts, nav.children[1] || null);
    if (!nav.querySelector('[data-page="inbox"]')) { var ib = mkb("mc-inbox", "Inbox", "bell"); contacts.parentNode.insertBefore(ib, contacts.nextSibling); }
  }
  function hook() {
    var key = window.showPage ? "showPage" : (window.show ? "show" : null); if (!key || window[key].__mc) return; var orig = window[key];
    var w = function (p, o) { if (key === "showPage" && p === "inbox") p = "mc-inbox"; var r = orig.call(this, p, o); try { if (p === "mc-inbox") document.querySelectorAll('[data-page="inbox"]').forEach(function (b) { b.classList.add("active"); }); onPage(p); } catch (e) { console.warn(e); } return r; }; w.__mc = true; window[key] = w;
  }
  function onPage(p) {
    if (p === "mc-inbox") { if (!S.loaded) render(); load(); paintAlertBtn(); }
    if (p === "mc-contacts") { if (!S.cNeedsSchool || S.cSchool) { if (!S.cLoaded) loadContacts(); else renderContacts(); } else { S.cLoaded = true; renderContacts(); $("mcContactList").innerHTML = '<div class="mc-empty">' + ico("user", 34) + "<b>Choose a school</b><span>Pick a school above to see its people.</span></div>"; } }
    document.querySelectorAll(".mc-tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.mctab === p); });
  }
  function init() { buildPages(); addNav(); hook(); me().then(function (uid) { if (uid) load(); }).catch(function () {}); [2500, 6000, 14000].forEach(function (t) { setTimeout(function () { if (!S.loaded) me().then(function (uid) { if (uid) load(); }).catch(function () {}); }, t); }); }
  window.AGNotify = { open: async function (id) { if (!S.rows.some(function (x) { return x.id === id; })) await load(); openSheet(id); }, send: send, digestInApp: digestInApp, registerRenderer: function (k, fn) { R[k] = fn; }, reload: load, _state: S };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(init, 400); }); else setTimeout(init, 400);
})();
/* Access UG — Chat, evening messages and phone notifications */
(function () {
  if (window.AGChat) return;
  var WHO = (document.querySelector('meta[name="accessug-digest-role"]') || {}).content || "student"; // school | admin | teacher | student (and parents)
  var ADMIN = WHO === "admin";
  var VAPID = "BIjTIrFNr7GXi5-UtvAHEA87xOdWngpYZFJ3nYKmvWoCrpsWFa1qcHycWbhEG_Wz_iZMKK2VRdq3SgSeCyJptKo", TZ = "Africa/Kampala";
  var sb = function () { return window.supabaseClient; };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var sid = function () {
    if (ADMIN) return null;
    if (WHO === "teacher") return typeof teacherSchoolId !== "undefined" ? teacherSchoolId : null;
    if (WHO === "student") return typeof studentSchoolId !== "undefined" ? studentSchoolId : null;
    return typeof schoolId !== "undefined" ? schoolId : null;
  };
  var STAFF_ONLY = ["teacher", "school", "staff", "administrator"]; // who learners and parents may pick
  var schoolName = function () { return ADMIN ? "Access UG" : ((typeof school !== "undefined" && school && school.name) || "Your school"); };
  var C = { uid: null, people: [], byId: {}, convos: [], q: "", peer: null, msgs: [], view: null, live: null, loaded: false, error: "", pq: "" };
  var ROLE = { administrator: "System admin", school: "School admin", teacher: "Teacher", parent: "Parent", student: "Student", staff: "Staff" };
  var IC = { back: "M19 12H5M11 6l-6 6 6 6", send: "M4 12l16-8-6 16-3-7z", img: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4", plus: "M4 5h16v11H9l-5 4zM12 8v5M9.5 10.5h5", search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M20 20l-4-4", mega: "M3 10v4h4l8 5V5l-8 5zM18 9a4 4 0 0 1 0 6", moon: "M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10", bell: "M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4" };
  var ico = function (n) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[n] + '"/></svg>'; };
  var toast = function (m) { if (window.toast) return window.toast(m); var t = document.createElement("div"); t.className = "mc-snack"; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); };
  var nameOf = function (p) { return (p && (p.full_name || p.username || p.email)) || "Access UG user"; };
  var photoUrl = function (u) { u = String(u || "").trim(); if (!u) return ""; if (/^(https?:|data:|blob:)/i.test(u)) return u; try { return sb().storage.from("avatars").getPublicUrl(u).data.publicUrl; } catch (e) { return ""; } };
  function av(name, url, size) {
    var h = 0, s = String(name || "?"); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    var src = photoUrl(url);
    return '<span class="ag2-av" style="--s:' + (size || 48) + 'px;background:hsl(' + h + ' 55% 42%)">' + esc(s.trim().charAt(0).toUpperCase()) + (src ? '<img alt="" src="' + esc(src) + '" onerror="this.remove()">' : "") + "</span>";
  }
  var dkey = function (d) { return new Date(d).toLocaleDateString("en-CA", { timeZone: TZ }); };
  var clock = function (d) { return new Date(d).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }); };
  var shortDay = function (d) { return dkey(d) === dkey(Date.now()) ? clock(d) : new Date(d).toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "short" }); };
  var dayName = function (d) { return dkey(d) === dkey(Date.now()) ? "Today" : new Date(d).toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }); };
  async function must(q) { var r = await q; if (r.error) throw r.error; return r.data || []; }
  async function me() { if (C.uid) return C.uid; var r = await sb().auth.getSession(); C.uid = r.data && r.data.session && r.data.session.user.id; return C.uid; }

  /* ---------- data ---------- */
  async function loadPeople() {
    if (!ADMIN && !sid()) return;
    var all = [];
    for (var from = 0; from < 10000; from += 1000) {
      var q = sb().from("profiles").select("id,full_name,username,role,email,phone,avatar_url,school_id").order("full_name").range(from, from + 999);
      if (!ADMIN) q = q.eq("school_id", sid());
      var page = await must(q); all = all.concat(page); if (page.length < 1000) break;
    }
    C.people = all.filter(function (p) { return p.id !== C.uid && (WHO !== "student" || STAFF_ONLY.indexOf(p.role) >= 0); });
    all.forEach(function (p) { C.byId[p.id] = p; });
  }
  async function loadConvos() {
    try {
      if (!(await me())) return;
      var rows = await must(sb().from("direct_messages").select("sender_id,recipient_id,body,attachment_url,created_at,read_at").or("sender_id.eq." + C.uid + ",recipient_id.eq." + C.uid).order("created_at", { ascending: false }).limit(800));
      var map = {};
      rows.forEach(function (m) {
        var other = m.sender_id === C.uid ? m.recipient_id : m.sender_id;
        var t = map[other] || (map[other] = { id: other, last: m, unread: 0 });
        if (m.recipient_id === C.uid && !m.read_at) t.unread++;
      });
      C.convos = Object.keys(map).map(function (k) { return map[k]; });
      var missing = C.convos.map(function (t) { return t.id; }).filter(function (id) { return !C.byId[id]; });
      if (missing.length) (await must(sb().from("profiles").select("id,full_name,username,role,email,phone,avatar_url,school_id").in("id", missing.slice(0, 100)))).forEach(function (p) { C.byId[p.id] = p; });
      C.error = "";
    } catch (e) { C.error = e.message || String(e); }
    C.loaded = true; renderList();
  }
  async function send(to, text, file) {
    if (!(await me())) throw new Error("Please sign in again.");
    var M = window.ACCESSUG_MSG, p = C.byId[to] || {}, path = "";
    if (file) {
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image under 5 MB.");
      path = (await M.uploadAttachment(sb(), file, (sid() || "admin") + "/" + C.uid)).path;
    }
    await M.sendDirectMessage({ supabase: sb(), senderId: C.uid, senderName: schoolName(), recipientId: to, schoolId: sid() || p.school_id || null, text: text, attachmentUrl: path });
    loadConvos();
  }
  async function markRead(other) {
    var now = new Date().toISOString();
    await sb().from("direct_messages").update({ read_at: now }).eq("recipient_id", C.uid).eq("sender_id", other).is("read_at", null);
    await sb().from("notifications").update({ is_read: true }).eq("recipient_user_id", C.uid).eq("sender_id", other).eq("type", "direct_message");
    if (window.AGNotify) window.AGNotify.reload();
    loadConvos();
  }

  /* ---------- Messages page: recent conversations only ---------- */
  function page() {
    var host = $("messages"); if (!host || $("ag2Root")) return;
    var root = document.createElement("div"); root.id = "ag2Root"; root.className = "ag2";
    root.innerHTML = '<div class="ag2-head"><h2>Messages</h2><button type="button" class="ag2-ib" id="ag2Bell" aria-label="Phone notifications">' + ico("bell") + '</button></div><label class="ag2-pill">' + ico("search") + '<input id="ag2Q" type="search" placeholder="Search messages" autocomplete="off"></label><div id="ag2List"></div><button type="button" class="ag2-fab" id="ag2New">' + ico("plus") + " Start chat</button>";
    host.classList.add("ag2-host"); host.appendChild(root);
    $("ag2Q").oninput = function (e) { C.q = e.target.value.toLowerCase(); renderList(); };
    $("ag2New").onclick = newChat;
    $("ag2Bell").onclick = function () { enablePush(true); };
    $("ag2List").onclick = function (e) { var r = e.target.closest("[data-id]"); if (r) openThread(r.dataset.id); if (e.target.closest("[data-retry]")) loadConvos(); };
    new MutationObserver(function () { if (host.classList.contains("active")) loadConvos(); }).observe(host, { attributes: true, attributeFilter: ["class"] });
    renderList(); if (host.classList.contains("active")) loadConvos();
  }
  function renderList() {
    var el = $("ag2List"); if (!el) return;
    if (!C.loaded) { el.innerHTML = '<p class="ag2-empty">Loading messages…</p>'; return; }
    if (C.error) { el.innerHTML = '<p class="ag2-empty">Messages could not load: ' + esc(C.error) + '<br><button type="button" class="ag2-btn" data-retry>Try again</button></p>'; return; }
    var list = C.convos.filter(function (t) { return !C.q || (nameOf(C.byId[t.id]) + " " + (t.last.body || "")).toLowerCase().indexOf(C.q) >= 0; });
    el.innerHTML = list.length ? list.map(function (t) {
      var p = C.byId[t.id], m = t.last;
      return '<button type="button" class="ag2-row' + (t.unread ? " unread" : "") + '" data-id="' + esc(t.id) + '">' + av(nameOf(p), p && p.avatar_url) + '<span class="ag2-main"><b>' + esc(nameOf(p)) + "</b><span>" + (m.sender_id === C.uid ? "You: " : "") + esc(m.body || "Image") + '</span></span><span class="ag2-meta"><time>' + esc(shortDay(m.created_at)) + "</time>" + (t.unread ? "<em>" + t.unread + "</em>" : "") + "</span></button>";
    }).join("") : '<p class="ag2-empty">' + (C.q ? "No conversations match your search." : "No conversations yet. Tap Start chat to choose a contact.") + "</p>";
  }

  /* ---------- full-screen screens ---------- */
  function screen(view, html) {
    var el = $("ag2Screen");
    if (!el) {
      el = document.createElement("div"); el.id = "ag2Screen"; el.className = "ag2 ag2-screen"; document.body.appendChild(el);
      el.addEventListener("click", function (e) { if (e.target.closest("[data-back]")) history.back(); });
    }
    if (!C.view) { history.pushState({ ag2: 1 }, ""); document.body.classList.add("mc-lock"); }
    restoreBroadcast();
    C.view = view; el.innerHTML = html; el.hidden = false; return el;
  }
  function closeScreen() {
    restoreBroadcast();
    var el = $("ag2Screen"); if (el) el.hidden = true;
    C.view = null; C.peer = null; document.body.classList.remove("mc-lock");
  }
  window.addEventListener("popstate", function () { if (C.view) closeScreen(); });
  var bar = function (inner) { return '<header class="ag2-bar"><button type="button" class="ag2-ib" data-back aria-label="Back">' + ico("back") + "</button>" + inner + "</header>"; };

  /* ---------- New chat ---------- */
  async function newChat() {
    await me(); C.pq = "";
    var card = function (id, icon, title, sub) { return '<button type="button" class="ag2-card" id="' + id + '"><i>' + ico(icon) + "</i><span><b>" + title + "</b><small>" + sub + "</small></span></button>"; };
    var extra = (WHO !== "student" && WHO !== "staff" ? card("ag2Bc", "mega", "Broadcast", "One announcement to a whole group") : "") +
      (WHO === "school" || ADMIN ? card("ag2Eve", "moon", "Evening messages", "Sent automatically. Check or send early here") : "");
    var el = screen("new", bar("<h3>New chat</h3>") + '<div class="ag2-body"><div class="ag2-to"><label>To: <input id="ag2To" placeholder="Name, phone number, or role" autocomplete="off"></label><small>With: ' + esc(schoolName()) + "</small></div><div id=\"ag2Extra\">" + extra + '</div><div id="ag2People"><p class="ag2-empty">Loading contacts…</p></div></div>');
    if ($("ag2Bc")) $("ag2Bc").onclick = broadcast; if ($("ag2Eve")) $("ag2Eve").onclick = evening;
    $("ag2To").oninput = function (e) { C.pq = e.target.value.toLowerCase().trim(); $("ag2Extra").hidden = !!C.pq; renderPeople(); };
    $("ag2People").onclick = function (e) { var r = e.target.closest("[data-id]"); if (r) openThread(r.dataset.id); };
    try { await loadPeople(); renderPeople(); } catch (e) { if ($("ag2People")) $("ag2People").innerHTML = '<p class="ag2-empty">Contacts could not load: ' + esc(e.message) + "</p>"; }
  }
  function renderPeople() {
    var el = $("ag2People"); if (!el) return;
    var list = C.people.filter(function (p) { return !C.pq || [p.full_name, p.username, p.email, p.phone, ROLE[p.role] || p.role].join(" ").toLowerCase().indexOf(C.pq) >= 0; });
    var html = "", last = "";
    list.slice(0, 400).forEach(function (p) {
      var L = nameOf(p).charAt(0).toUpperCase(); if (L !== last) { last = L; html += "<h4>" + esc(L) + "</h4>"; }
      html += '<button type="button" class="ag2-row contact" data-id="' + esc(p.id) + '">' + av(nameOf(p), p.avatar_url) + '<span class="ag2-main"><b>' + esc(nameOf(p)) + "</b><span>" + esc([ROLE[p.role] || p.role, p.phone || p.email].filter(Boolean).join(", ")) + "</span></span></button>";
    });
    el.innerHTML = html ? html + (list.length > 400 ? '<p class="ag2-empty">Type a name to find more people.</p>' : "") : '<p class="ag2-empty">No matching contacts with a login account.</p>';
  }

  /* ---------- conversation ---------- */
  async function openThread(id) {
    await me();
    if (!C.byId[id]) { var r = await sb().from("profiles").select("id,full_name,username,role,email,phone,avatar_url,school_id").eq("id", id).maybeSingle(); if (r.data) C.byId[id] = r.data; }
    var p = C.byId[id]; C.peer = id; C.msgs = [];
    screen("thread", bar(av(nameOf(p), p && p.avatar_url, 40) + '<div class="ag2-who"><b>' + esc(nameOf(p)) + "</b><small>" + esc(p ? ROLE[p.role] || p.role : "") + "</small></div>") +
      '<div class="ag2-body ag2-msgs" id="ag2Msgs"><p class="ag2-empty">Loading conversation…</p></div><div class="ag2-file" id="ag2File"></div>' +
      '<form class="ag2-compose" id="ag2Form"><label class="ag2-ib" aria-label="Attach image">' + ico("img") + '<input id="ag2Img" type="file" accept="image/*" hidden></label><textarea id="ag2Text" rows="1" placeholder="Message"></textarea><button class="ag2-send" aria-label="Send">' + ico("send") + "</button></form>");
    $("ag2Img").onchange = function (e) { var f = e.target.files[0]; $("ag2File").textContent = f ? "Image ready to send: " + f.name : ""; };
    $("ag2Form").onsubmit = async function (e) {
      e.preventDefault();
      var t = $("ag2Text"), f = $("ag2Img"), text = t.value.trim(), file = f.files[0], btn = e.target.querySelector(".ag2-send");
      if (!text && !file) return;
      btn.disabled = true;
      try { await send(id, text, file); t.value = ""; f.value = ""; $("ag2File").textContent = ""; await loadThread(); }
      catch (err) { toast("Not sent: " + (err.message || err)); }
      btn.disabled = false;
    };
    await loadThread(); markRead(id);
  }
  async function loadThread() {
    var id = C.peer; if (!id) return;
    try {
      var rows = await window.ACCESSUG_MSG.fetchConversation(sb(), C.uid, id, 200);
      if (C.peer !== id || !$("ag2Msgs")) return;
      var html = "", day = "";
      rows.forEach(function (m) {
        var d = dayName(m.created_at); if (d !== day) { day = d; html += '<div class="ag2-day">' + esc(d) + "</div>"; }
        var text = m._text || m.body || "";
        html += '<div class="ag2-b' + (m.sender_id === C.uid ? " mine" : "") + '">' + (m._attachmentUrl ? '<a href="' + esc(m._attachmentUrl) + '" target="_blank" rel="noopener"><img alt="Attached image" src="' + esc(m._attachmentUrl) + '"></a>' : "") + (text && text !== "[Image]" ? "<p>" + esc(text) + "</p>" : "") + "<time>" + esc(clock(m.created_at)) + "</time></div>";
      });
      var el = $("ag2Msgs"); el.innerHTML = html || '<p class="ag2-empty">No messages yet. Write the first one below.</p>'; el.scrollTop = el.scrollHeight;
    } catch (e) { if ($("ag2Msgs")) $("ag2Msgs").innerHTML = '<p class="ag2-empty">Could not load: ' + esc(e.message) + "</p>"; }
  }

  /* ---------- broadcast (reuses the existing forms) ---------- */
  var bcHome = null;
  function restoreBroadcast() { if (!bcHome) return; var p = $("msgBroadcastPanel"); bcHome.parentNode.insertBefore(p, bcHome); bcHome.remove(); bcHome = null; }
  function broadcast() {
    if (ADMIN) { if (C.view) history.back(); setTimeout(function () { var b = $("openBroadcastBtn"); if (b) b.click(); }, 60); return; }
    var p = $("msgBroadcastPanel"); if (!p) return;
    screen("broadcast", bar("<h3>Broadcast</h3>") + '<div class="ag2-body" id="ag2BcBody"></div>');
    bcHome = document.createComment("broadcast"); p.parentNode.insertBefore(bcHome, p); p.classList.remove("hidden"); $("ag2BcBody").appendChild(p);
    if (typeof renderBroadcastHistory === "function") renderBroadcastHistory();
  }

  /* ---------- evening messages ---------- */
  function summary(row, records) {
    var d = row.payload_json || {}, a = d.attendance || {}, c = d.conduct || {}, hw = d.homework || {};
    var name = row.student_name, first = String(name).split(" ")[0], pts = Number(c.netPoints || row.conduct_points || 0);
    var date = new Date(row.digest_date + "T12:00:00+03:00").toLocaleDateString("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
    var out = ["Good evening. Here is " + name + "’s summary for " + date + (row.class_name && row.class_name !== "Unassigned" ? " (" + row.class_name + ")" : "") + "."];
    var notes = records.map(function (r) {
      var t = r.comment || r.notes || r.remark, n = Number(r.points != null ? r.points : r.score || 0);
      return t ? "• " + (r.category ? r.category + ": " : "") + t + (n ? " (" + (n > 0 ? "+" : "") + n + ")" : "") : "";
    }).filter(Boolean);
    if (!notes.length && c.remark && !/^No conduct entries/i.test(c.remark)) notes = ["• " + c.remark];
    var lead = pts > 0 ? first + " earned " + pts + " merit points today." : pts < 0 ? "Please note: " + first + "’s conduct score today is " + pts + " points." : notes.length ? "Teachers recorded the following today." : "No conduct notes were recorded for " + first + " today.";
    out.push("Conduct\n" + [lead].concat(notes.slice(0, 5)).join("\n"));
    var s = String(a.status || row.attendance_status || "Not marked"), inAt = a.checkIn && a.checkIn !== "—" ? ", arriving at " + a.checkIn : "";
    out.push("Attendance\n" + (/not marked/i.test(s) ? "Attendance has not been marked." : first + " was marked " + s.toLowerCase().replace(/_/g, " ") + inAt + "."));
    var items = (hw.items || []).map(function (h) { return "• " + h.subject + ": " + h.title; });
    out.push("Homework\n" + (items.length ? items.join("\n") : "No homework was set today."));
    out.push("Please talk through the day with " + first + ". You can reply to this message.\n" + schoolName());
    return out.join("\n\n");
  }
  var photoFor = function (row, stu) { return photoUrl((row.payload_json || {}).photoUrl || (stu && stu.profile_photo_url)); };
  async function parentsOf(studentId, stu) {
    var ids = stu && stu.parent_user_id ? [stu.parent_user_id] : [];
    (await must(sb().from("parent_student_links").select("parent_user_id").eq("student_id", studentId))).forEach(function (x) { if (ids.indexOf(x.parent_user_id) < 0) ids.push(x.parent_user_id); });
    return ids;
  }
  var sentKey = function (row, uid) { return "ag2_sent:" + row.digest_date + ":" + row.student_id + ":" + uid; };
  async function deliver(row, stu, text, ids) {
    var n = 0, key = "digest:" + row.digest_date, photo = photoFor(row, stu), d = row.payload_json || {};
    for (var i = 0; i < ids.length; i++) {
      var k = sentKey(row, ids[i]); if (localStorage.getItem(k)) continue;
      var old = await sb().from("notifications").select("id").eq("recipient_user_id", ids[i]).eq("entity_type", key).eq("entity_id", row.student_id).limit(1);
      if (old.data && old.data.length) { localStorage.setItem(k, "1"); continue; }
      var r = await sb().from("notifications").insert({
        recipient_user_id: ids[i], school_id: row.school_id, sender_id: C.uid, type: "evening_digest",
        title: "Evening summary: " + row.student_name, message: text, is_read: false, entity_type: key, entity_id: row.student_id,
        payload: { studentName: row.student_name, photo: /^data:/i.test(photo) ? "" : photo, attachment: { kind: "digest", alt: "Evening digest card for " + row.student_name, schoolCfg: { name: schoolName() }, student: { name: row.student_name, classStream: row.class_name, photoUrl: /^data:/i.test(photo) ? "" : photo }, daily: { date: row.digest_date, attendance: d.attendance, conduct: d.conduct, homework: d.homework } } }
      });
      if (r.error && r.error.code !== "23505") throw r.error;
      localStorage.setItem(k, "1"); if (!r.error) n++;
    }
    return n;
  }
  async function evening() {
    await me();
    screen("evening", bar("<h3>Evening messages</h3>") + '<div class="ag2-body"><div id="ag2Pick"></div><div id="ag2Eves"></div></div>');
    if (!ADMIN) return loadEvening(sid());
    var schools = await must(sb().from("schools").select("id,name").order("name"));
    $("ag2Pick").innerHTML = '<select id="ag2School" class="ag2-to"><option value="">Choose a school</option>' + schools.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.name) + "</option>"; }).join("") + "</select>";
    $("ag2School").onchange = function (e) { if (e.target.value) loadEvening(e.target.value); };
  }
  async function loadEvening(school_id) {
    var el = $("ag2Eves"); if (!el) return;
    el.innerHTML = '<p class="ag2-empty">Preparing today’s summaries…</p>';
    try {
      var today = dkey(Date.now());
      var cfg = (await must(sb().from("evening_digest_settings").select("enabled,require_approval,auto_send,send_time").eq("school_id", school_id)))[0] || { require_approval: true, enabled: true, auto_send: true };
      if (cfg.enabled === false) { el.innerHTML = '<p class="ag2-empty">The evening digest is switched off in this school’s digest settings.</p>'; return; }
      await must(sb().rpc("queue_evening_digests", { p_school_id: school_id }));
      var rows = (await must(sb().from("evening_digest_approvals").select("*").eq("school_id", school_id).eq("digest_date", today).order("student_name").limit(2000))).filter(function (r) { return r.status !== "rejected"; });
      var students = {}; for (var f = 0; f < 10000; f += 1000) { var pg = await must(sb().from("students").select("id,parent_user_id,profile_photo_url").eq("school_id", school_id).range(f, f + 999)); pg.forEach(function (s) { students[s.id] = s; }); if (pg.length < 1000) break; }
      var beh = await must(sb().from("behaviour_records").select("*").eq("school_id", school_id).gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(3000));
      var by = {}; beh.forEach(function (b) { if ((b.behaviour_date || b.recorded_date || dkey(b.created_at)) === today) (by[b.student_id] = by[b.student_id] || []).push(b); });
      var items = rows.map(function (r) { return { row: r, stu: students[r.student_id], text: summary(r, by[r.student_id] || []) }; });
      if (!items.length) { el.innerHTML = '<p class="ag2-empty">No learners to summarise today.</p>'; return; }
      var at = String(cfg.send_time || "18:00").slice(0, 5);
      el.innerHTML = '<label class="ag2-card"><input type="checkbox" id="ag2Auto"' + (cfg.auto_send !== false ? " checked" : "") + '><span><b>Send automatically</b><small>Every day at ' + esc(at) + ' (Kampala), when the school has recorded attendance, conduct or homework that day.</small></span></label><p class="ag2-note">' + items.length + (items.length === 1 ? " summary" : " summaries") + " for today. Check them, then send. Each one goes only to that learner’s parent accounts." + (cfg.require_approval ? " Sending approves them." : "") + '</p><button type="button" class="ag2-btn wide" id="ag2SendAll">' + (cfg.require_approval ? "Approve and send" : "Send") + " to parents</button>" +
        items.map(function (x) { return '<details class="ag2-eve"><summary>' + av(x.row.student_name, photoFor(x.row, x.stu), 44) + "<span><b>" + esc(x.row.student_name) + "</b><small>" + esc(x.row.class_name || "") + "</small></span></summary><p>" + esc(x.text) + "</p></details>"; }).join("");
      $("ag2Auto").onchange = async function () {
        var box = this, r = await sb().from("evening_digest_settings").upsert({ school_id: school_id, auto_send: box.checked }, { onConflict: "school_id" });
        if (r.error) { box.checked = !box.checked; toast("Not saved: " + r.error.message); } else toast(box.checked ? "Automatic sending is on." : "Automatic sending is off.");
      };
      $("ag2SendAll").onclick = async function () {
        var btn = this, sent = 0, none = 0, failed = 0, why = ""; btn.disabled = true;
        if (cfg.require_approval) { var p = items.filter(function (x) { return x.row.status === "pending"; }).map(function (x) { return x.row.id; }); if (p.length) { var a = await sb().rpc("approve_evening_digests", { p_ids: p }); if (a.error) { toast(a.error.message); btn.disabled = false; return; } } }
        for (var i = 0; i < items.length; i++) {
          btn.textContent = "Sending " + (i + 1) + " of " + items.length;
          try { var ids = await parentsOf(items[i].row.student_id, items[i].stu); if (!ids.length) { none++; continue; } sent += await deliver(items[i].row, items[i].stu, items[i].text, ids); }
          catch (e) { failed++; why = e.message; }
        }
        btn.textContent = sent + " sent" + (none ? ", " + none + " without a parent login" : "") + (failed ? ", " + failed + " failed: " + why : "");
      };
    } catch (e) { el.innerHTML = '<p class="ag2-empty">Could not prepare the summaries: ' + esc(e.message || e) + "</p>"; }
  }

  /* ---------- phone notifications ---------- */
  var supported = function () { return "Notification" in window && "serviceWorker" in navigator && "PushManager" in window; };
  var keyBytes = function (s) { var b = atob((s + "===".slice((s.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, function (c) { return c.charCodeAt(0); }); };
  async function subscribePush() {
    var reg = await navigator.serviceWorker.getRegistration();
    if (!reg) { var has = await fetch("./sw.js", { method: "HEAD" }).then(function (r) { return r.ok; }).catch(function () { return true; }); if (!has) reg = await navigator.serviceWorker.register("./sw-push.js"); }
    reg = await Promise.race([navigator.serviceWorker.ready, new Promise(function (_, no) { setTimeout(function () { no(new Error("The app’s service worker is not running. Open it from its https web address.")); }, 8000); })]);
    var sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }));
    var j = sub.toJSON();
    var r = await sb().rpc("ag_save_push_subscription", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_page: location.origin + location.pathname });
    if (r.error) throw r.error;
  }
  async function enablePush(fromTap) {
    if (!supported()) { if (fromTap) toast("This browser cannot show phone notifications. Use Chrome, or on iPhone add the app to your Home Screen first."); return; }
    var perm = Notification.permission;
    if (perm === "default" && fromTap) perm = await Notification.requestPermission();
    if ($("ag2Ask")) $("ag2Ask").remove();
    if (perm === "denied") { if (fromTap) toast("Notifications are blocked. Allow them in your browser’s site settings for this app."); return; }
    if (perm !== "granted") return;
    try { await subscribePush(); if (fromTap) toast("Notifications are on for this phone."); }
    catch (e) { console.warn("[push]", e); if (fromTap) toast("Alerts work while the app is open. Background alerts are not set up yet: " + (e.message || e)); }
  }
  function askCard() {
    if (!supported() || Notification.permission !== "default" || $("ag2Ask") || sessionStorage.getItem("ag2_later")) return;
    var d = document.createElement("div"); d.id = "ag2Ask"; d.className = "ag2 ag2-ask";
    d.innerHTML = "<b>Turn on notifications</b><span>Get new messages and alerts on your phone’s home screen.</span><div><button type=\"button\" class=\"ag2-btn ghost\" id=\"ag2Later\">Not now</button><button type=\"button\" class=\"ag2-btn\" id=\"ag2Allow\">Allow</button></div>";
    document.body.appendChild(d);
    $("ag2Allow").onclick = function () { enablePush(true); };
    $("ag2Later").onclick = function () { sessionStorage.setItem("ag2_later", "1"); d.remove(); };
  }

  /* ---------- opening from a tapped notification ---------- */
  var pending = new URLSearchParams(location.search).get("open");
  function consume() {
    if (!pending || !window.AGNotify || !window.AGNotify.open) return;
    var id = pending; pending = null;
    history.replaceState(null, "", location.pathname + location.hash);
    window.AGNotify.open(id);
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.agOpen) { pending = e.data.agOpen; consume(); } });

  /* ---------- start ---------- */
  async function started() {
    if (!(await me())) return false;
    enablePush(false); consume();
    if (!ADMIN && !sid()) return false;
    loadPeople().catch(function () {}); loadConvos();
    if (!C.live) C.live = window.ACCESSUG_MSG.subscribeLiveMessaging({ supabase: sb(), userId: C.uid, onDirectMessage: function () { loadConvos(); if (C.peer) loadThread(); } });
    return true;
  }
  function init() {
    page();
    var tries = 0, t = setInterval(function () { started().then(function (ok) { if (ok || ++tries > 100) clearInterval(t); }).catch(function () {}); }, 2000);
    sb().auth.onAuthStateChange(function (ev) {
      if (ev !== "SIGNED_OUT") return;
      C.uid = null; C.convos = []; C.people = []; C.byId = {}; closeScreen(); renderList();
          });
  }
  window.openChat = window.openDirectChat = openThread;
  if (WHO === "school") window.activateSchoolMessageTab = function (tab) { if (tab === "broadcast") broadcast(); };
  if (ADMIN) document.addEventListener("click", function (e) {
    var b = e.target.closest("#inboxList .inbox-item"); if (!b) return;
    var m = /markNotificationRead\('([^']+)'\)/.exec(b.getAttribute("onclick") || "");
    if (m && window.AGNotify) { e.stopPropagation(); $("inboxPanel").classList.remove("show"); window.AGNotify.open(m[1]); }
  }, true);
  window.AGChat = { open: openThread, newChat: newChat, send: send, evening: evening, enablePush: function () { return enablePush(true); }, _summary: summary, schoolId: sid, syncPush: function () { C.uid = null; return me().then(function () { return enablePush(false); }); } };
  var go = function () {
    setTimeout(function () {
      init();
      if (window.AGNotify) window.AGNotify.digestInApp = async function (row) {
        await me();
        var stu = (await must(sb().from("students").select("id,parent_user_id,profile_photo_url").eq("id", row.student_id)))[0];
        var ids = await parentsOf(row.student_id, stu);
        var beh = (await must(sb().from("behaviour_records").select("*").eq("student_id", row.student_id).order("created_at", { ascending: false }).limit(20))).filter(function (b) { return (b.behaviour_date || b.recorded_date || dkey(b.created_at)) === row.digest_date; });
        return deliver(row, stu, summary(row, beh), ids);
      };
    }, 700);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();

/* ---------- staff pages: route the old inbox / messenger to the shared screens ---------- */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var reload = function () { return window.AGNotify ? window.AGNotify.reload() : Promise.resolve(); };
  window.renderInbox = function () {};
  window.loadInbox = reload;
  window.initMessagesPage = function () {};
  window.openChatWith = function (id) { if (id && window.AGChat) window.AGChat.open(id); };
  var bell = $("bellBtn");
  var beforeInbox = null;
  if (bell) bell.addEventListener("click", function (e) {
    e.preventDefault(); e.stopImmediatePropagation();
    var active = document.querySelector(".page.active"), id = active && active.id;
    if (id === "mc-inbox") { window.showPage(beforeInbox || ($("dashboard") ? "dashboard" : "home")); return; }
    beforeInbox = id; window.showPage("mc-inbox");
  }, true);
})();

/* ---------- the signed-in person's own school: logo and name ---------- */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var css = document.createElement("style");
  css.textContent = ".logo.ag-has-logo{background:#fff!important;padding:3px;overflow:hidden}.logo.ag-has-logo img{width:100%;height:100%;object-fit:contain;border-radius:inherit;display:block}"
    + "#brandTitleText{line-height:1.2;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}";
  document.head.appendChild(css);
  var shown = "";
  var initials = function (n) { return String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("") || "AU"; };
  function paint(s) {
    var mark = $("brandLogoMark"), title = $("brandTitleText");
    if (!mark || !s || !s.name) return;
    var key = s.id + "|" + s.name + "|" + (s.logo_url || "");
    if (key === shown) return; shown = key;
    if (title) title.textContent = s.name;
    var text = function () { mark.textContent = initials(s.name); mark.classList.remove("ag-has-logo"); };
    if (!s.logo_url) return text();
    var img = document.createElement("img"); img.alt = s.name + " logo"; img.onerror = text; img.src = s.logo_url;
    mark.textContent = ""; mark.appendChild(img); mark.classList.add("ag-has-logo");
  }
  async function load() {
    try {
      var sb = window.supabaseClient, u = (await sb.auth.getSession()).data.session;
      if (!u) return false;
      var w = await sb.rpc("ag_my_workspace"), id = w.data && w.data.school_id;
      if (!id) return false;
      var r = await sb.from("schools").select("id,name,logo_url").eq("id", id).maybeSingle();
      if (!r.data || String(r.data.id) !== String(id)) return false;
      paint(r.data); return true;
    } catch (e) { return false; }
  }
  var tries = 0; (function go() { load().then(function (ok) { if (!ok && ++tries < 15) setTimeout(go, 2000); }); })();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
  window.addEventListener("accessug:reconnected", load);
})();
