/* PINWAVE 使用者設定：把「設定」頁存的偏好套用到每一頁（localStorage: esp32lab.settings）。 */
window.__PW_LIVE = true;
/* Google 登入回來時，如果 Supabase 把使用者丟回首頁，就帶著 token 轉到 /login 處理 */
(function () {
  if (/access_token=|error_description=/.test(location.hash) && !/^\/login/.test(location.pathname)) location.replace('/login' + location.hash);
})();
(function () {
  var KEY = 'esp32lab.settings';
  function get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function apply() {
    var s = get(), css = '';
    var fs = +s.edFont || 13, tab = +s.edTab || 2;
    css += '.mcode{font-size:' + fs + 'px!important;tab-size:' + tab + '!important;white-space:' + (s.edWrap ? 'pre-wrap' : 'pre') + '!important}';
    if (s.reduceMotion) css += '*,*:before,*:after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}';
    if (s.contrast) css += 'html{filter:contrast(1.18) saturate(1.05)}';
    if (s.focusRing) css += '*:focus-visible{outline:3px solid #D9822B!important;outline-offset:2px}';
    var st = document.getElementById('pw-prefs');
    if (!st) { st = document.createElement('style'); st.id = 'pw-prefs'; (document.head || document.documentElement).appendChild(st); }
    st.textContent = css;
  }
  window.PWPrefs = { apply: apply, get: get };
  apply();
  window.addEventListener('storage', apply);
})();
