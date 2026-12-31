/* Hands the progress saved in this browser to the Android app that keeps the game inside it. Opened by the app only. */
(function () {
  var q = new URLSearchParams(location.hash.slice(1)), n = q.get('n') || '', p = q.get('p') || '', a = document.getElementById('go');
  if (!/^[0-9a-f-]{36}$/.test(n) || !/^com\.alkady\.meowrun(\.test)?$/.test(p)) { a.remove(); document.getElementById('msg').textContent = 'افتح الصفحة دي من اللعبة · Open this page from the game'; return; }
  var d = {};
  for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); d[k] = localStorage.getItem(k); }
  a.href = 'intent://restore?n=' + n + '&d=' + encodeURIComponent(JSON.stringify(d)) + '#Intent;scheme=meowrun;package=' + p + ';end';
})();
