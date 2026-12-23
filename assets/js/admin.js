/* TOOLCRAFT — admin price / margin editor (static, no server) */
(function () {
  'use strict';
  var T = window.Toolcraft;

  function download(filename, text) {
    var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    T.loadData().then(function (data) {
      T.renderHeader();
      T.renderFooter();
      var original = JSON.parse(JSON.stringify(data.products));
      var products = data.products;
      var catMap = {};
      (products.categories || []).forEach(function (c) { catMap[c.id] = c.name; });
      var tbody = document.getElementById('price-tbody');

      function draw() {
        tbody.innerHTML = products.products.map(function (p, i) {
          var margin = p.price - p.costPrice;
          var rate = p.price ? Math.round(margin / p.price * 100) : 0;
          var disc = (p.originalPrice && p.originalPrice > p.price) ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
          return '<tr>' +
            '<td>' + p.name + '</td>' +
            '<td>' + (catMap[p.category] || p.category) + '</td>' +
            '<td><input type="number" min="0" step="100" data-i="' + i + '" data-f="costPrice" value="' + p.costPrice + '"></td>' +
            '<td><input type="number" min="0" step="100" data-i="' + i + '" data-f="originalPrice" value="' + (p.originalPrice || 0) + '"></td>' +
            '<td><input type="number" min="0" step="100" data-i="' + i + '" data-f="price" value="' + p.price + '"></td>' +
            '<td>' + disc + '%</td>' +
            '<td class="' + (margin >= 0 ? 'margin-pos' : 'margin-neg') + '">' + margin.toLocaleString('ko-KR') + '원</td>' +
            '<td>' + rate + '%</td>' +
            '</tr>';
        }).join('');
        tbody.querySelectorAll('input').forEach(function (inp) {
          inp.addEventListener('change', function () {
            var i = Number(inp.dataset.i);
            var f = inp.dataset.f;
            var v = Math.max(0, Number(inp.value) || 0);
            products.products[i][f] = v;
            draw();
          });
        });
      }
      draw();

      document.getElementById('download-products').addEventListener('click', function () {
        download('products.json', JSON.stringify(products, null, 2));
      });
      document.getElementById('download-config').addEventListener('click', function () {
        download('site-config.json', JSON.stringify(data.config, null, 2));
      });
      document.getElementById('reset-changes').addEventListener('click', function () {
        products.products = JSON.parse(JSON.stringify(original.products));
        draw();
        T.toast('변경 사항을 취소했습니다.');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
