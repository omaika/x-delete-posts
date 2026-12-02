/*
 * Xóa toàn bộ bài đăng / trả lời / repost trên X (Twitter) của bạn.
 *
 * CÁCH DÙNG
 * 1. Mở https://x.com, đăng nhập, vào trang hồ sơ của bạn (x.com/<tên_người_dùng>).
 *    - Muốn xóa cả trả lời: bấm tab "Replies" (Trả lời) rồi chạy script.
 *    - Muốn xóa bài đăng: để tab "Posts" rồi chạy script.
 * 2. Mở DevTools (Cmd+Option+J trên Mac / Ctrl+Shift+J trên Windows) -> tab Console.
 * 3. Dán toàn bộ script này vào và nhấn Enter.
 * 4. Muốn dừng: gõ  window.__stopXDelete = true  trong Console (hoặc tải lại trang).
 *
 * LƯU Ý
 * - XÓA LÀ VĨNH VIỄN. Hãy tải bản lưu trữ dữ liệu trước (Settings > Your account >
 *   Download an archive of your data) nếu muốn giữ bản sao.
 * - Script chạy chậm có chủ đích (tránh bị X giới hạn tốc độ). Nếu X báo lỗi / rate limit,
 *   script tự nghỉ rồi thử lại.
 * - Chỉ xóa bài của chính tài khoản đang xem (so khớp @handle); repost thì "hủy repost".
 * - Giao diện X thay đổi thường xuyên; nếu selector hỏng, hãy báo lại để chỉnh.
 */
(async () => {
  const CONFIG = {
    delayMin: 700,        // ms nghỉ tối thiểu giữa các thao tác
    delayMax: 1500,       // ms nghỉ tối đa
    rateLimitPause: 60000,// ms nghỉ khi nghi ngờ bị rate limit
    maxIdleScrolls: 8,    // số lần cuộn không thấy bài mới thì dừng
    dryRun: false,        // true = chỉ đếm, không xóa
    // ID bài cần GIỮ LẠI (không xóa). ID là dãy số cuối URL: x.com/<tên>/status/<ID>
    // Có thể dán cả URL đầy đủ, script tự lấy ID. Ví dụ:
    //   excludeIds: ['1845123456789012345', 'https://x.com/ten/status/1845999999999999999'],
    excludeIds: [],
    keepPinned: true,     // true = giữ luôn bài đã ghim
  };
  const EXCLUDE = new Set(
    CONFIG.excludeIds.map((s) => (String(s).match(/(\d{5,})/g) || []).pop()).filter(Boolean)
  );
  // Lấy ID của một bài từ các link /status/<ID> bên trong article (bỏ qua link analytics/photo...)
  const getTweetIds = (article) =>
    $$('a[href*="/status/"]', article)
      .map((a) => (a.getAttribute('href').match(/\/status\/(\d+)/) || [])[1])
      .filter(Boolean);
  const isExcluded = (article) => {
    if (CONFIG.keepPinned && $('[data-testid="socialContext"]', article)?.textContent.match(/pinned|đã ghim/i)) return true;
    const ids = getTweetIds(article);
    return ids.some((id) => EXCLUDE.has(id));
  };

  window.__stopXDelete = false;
  const handle = location.pathname.split('/').filter(Boolean)[0];
  if (!handle) { console.error('Hãy mở trang hồ sơ của bạn (x.com/<tên>) trước.'); return; }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = () => CONFIG.delayMin + Math.random() * (CONFIG.delayMax - CONFIG.delayMin);
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  async function waitFor(fn, timeout = 4000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const el = fn();
      if (el) return el;
      await sleep(100);
    }
    return null;
  }

  const isMine = (article) => {
    const un = $('[data-testid="User-Name"]', article);
    return un && un.textContent.toLowerCase().includes('@' + handle.toLowerCase());
  };
  const isRepostByMe = (article) => !!$('[data-testid="unretweet"]', article);

  let deleted = 0, unreposted = 0, skipped = 0, failed = 0, idle = 0;
  const seen = new WeakSet();

  console.log(`%cBắt đầu xóa cho @${handle}${CONFIG.dryRun ? ' (dry run)' : ''}`, 'color:#1d9bf0;font-weight:bold');

  while (!window.__stopXDelete && idle < CONFIG.maxIdleScrolls) {
    const articles = $$('article[data-testid="tweet"]').filter((a) => !seen.has(a));
    let acted = false;

    for (const article of articles) {
      if (window.__stopXDelete) break;
      seen.add(article);
      article.scrollIntoView({ block: 'center' });
      await sleep(250);

      try {
        // Bài nằm trong danh sách loại trừ (hoặc đã ghim) -> giữ lại
        if (isExcluded(article)) { skipped++; continue; }

        // Repost của mình -> hủy repost
        if (isRepostByMe(article)) {
          if (CONFIG.dryRun) { unreposted++; acted = true; continue; }
          $('[data-testid="unretweet"]', article).click();
          const confirm = await waitFor(() => $('[data-testid="unretweetConfirm"]'));
          if (confirm) { confirm.click(); unreposted++; acted = true; await sleep(rnd()); }
          else failed++;
          continue;
        }

        // Bài của người khác (vd. đoạn hội thoại ở tab Replies) -> bỏ qua
        if (!isMine(article)) { skipped++; continue; }

        if (CONFIG.dryRun) { deleted++; acted = true; continue; }

        const caret = $('[data-testid="caret"]', article);
        if (!caret) { skipped++; continue; }
        caret.click();

        const del = await waitFor(() =>
          $$('[role="menuitem"]').find((m) => /^(delete|xóa)/i.test(m.textContent.trim()))
        );
        if (!del) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          skipped++;
          continue;
        }
        del.click();

        const confirm = await waitFor(() => $('[data-testid="confirmationSheetConfirm"]'));
        if (!confirm) { failed++; continue; }
        confirm.click();

        deleted++; acted = true;
        if ((deleted + unreposted) % 10 === 0) {
          console.log(`Đã xóa ${deleted}, hủy repost ${unreposted}, bỏ qua ${skipped}, lỗi ${failed}`);
        }
        await sleep(rnd());
      } catch (e) {
        failed++;
        console.warn('Lỗi một bài:', e);
        await sleep(1000);
      }

      // Nhiều lỗi liên tiếp -> nghỉ để tránh rate limit
      if (failed > 0 && failed % 5 === 0) {
        console.warn(`Có vẻ bị giới hạn tốc độ, nghỉ ${CONFIG.rateLimitPause / 1000}s...`);
        await sleep(CONFIG.rateLimitPause);
      }
    }

    if (acted) idle = 0;
    // Cuộn để tải thêm bài
    const before = document.documentElement.scrollHeight;
    window.scrollBy(0, window.innerHeight * 0.9);
    await sleep(1200);
    if (!articles.length || (!acted && document.documentElement.scrollHeight === before)) idle++;
  }

  console.log(
    `%cXong. Xóa: ${deleted} | Hủy repost: ${unreposted} | Bỏ qua: ${skipped} | Lỗi: ${failed}`,
    'color:#00ba7c;font-weight:bold'
  );
  console.log('Nếu còn sót bài, tải lại trang rồi chạy lại script (X chỉ tải một phần timeline mỗi lần).');
})();
