const historyKey = 'kantin_history';
    const currentKey = 'kantin_current';

    document.addEventListener('DOMContentLoaded', () => {
      // buttons
      document.getElementById('btnAdd').addEventListener('click', () => addRow());
      document.getElementById('btnSnapshot').addEventListener('click', () => saveSnapshot());
      document.getElementById('btnClearHistory').addEventListener('click', () => clearAllHistory());
      document.getElementById('btnLoadLatest').addEventListener('click', () => loadLatest());

      init();
    });

    // helper
    const $ = id => document.getElementById(id);
    const fmt = n => Number(n).toLocaleString('id-ID', {maximumFractionDigits:0});

    // create one table row element (with inputs)
    function createRow(item = {}) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input class="nama" type="text" value="${escapeHtml(item.nama||'')}" placeholder="Contoh: Donat"></td>
        <td><input class="jumlah" type="number" min="0" value="${item.jumlah||0}"></td>
        <td><input class="harga" type="number" min="0" value="${item.harga||0}"></td>
        <td class="hbeli"></td>
        <td class="laba"></td>
        <td><input class="laku" type="number" min="0" value="${item.laku||0}"></td>
        <td class="sisa"></td>
        <td class="totalLabaCell"></td>
        <td>
          <button class="btnRowSave">Simpan</button>
          <button class="btnRowDel">Hapus</button>
        </td>
      `;

      // listeners for auto-calc and save
      const inpJumlah = tr.querySelector('.jumlah');
      const inpHarga  = tr.querySelector('.harga');
      const inpLaku   = tr.querySelector('.laku');
      const inpNama   = tr.querySelector('.nama');

      ['input','change'].forEach(ev => {
        inpJumlah.addEventListener(ev, computeRow);
        inpHarga.addEventListener(ev, computeRow);
        inpLaku.addEventListener(ev, computeRow);
        inpNama.addEventListener(ev, saveCurrentDebounced);
      });

      tr.querySelector('.btnRowSave').addEventListener('click', (e) => {
        saveRow(e.target);
      });
      tr.querySelector('.btnRowDel').addEventListener('click', (e) => {
        deleteRow(e.target);
      });

      return tr;
    }

    // addRow sekarang ada parameter save (default true)
    function addRow(data, save = true) {
      const tbody = $('tbody') || document.querySelector('#tbody');
      const row = createRow(data);
      tbody.appendChild(row);
      computeRowFor(row);
      if(save) saveCurrent();
    }

    // compute functions
    function computeRow(e) {
      const el = e ? e.target : this;
      const tr = el.closest('tr');
      computeRowFor(tr);
      saveCurrentDebounced();
    }

    function computeRowFor(tr) {
      const jumlah = Number(tr.querySelector('.jumlah').value) || 0;
      const harga  = Number(tr.querySelector('.harga').value) || 0;
      const laku   = Number(tr.querySelector('.laku').value) || 0;

      // formulas:
      // harga beli = 90% dari harga jual
      // laba per pcs = 10% dari harga jual
      const hargaBeli = harga * 0.9;
      const labaPer = harga * 0.1;
      const sisa = jumlah - laku;
      const jumlahLaba = labaPer * laku * 10;

      tr.querySelector('.hbeli').innerText = fmt(hargaBeli);
      tr.querySelector('.laba').innerText = fmt(labaPer);
      tr.querySelector('.sisa').innerText = sisa;
      tr.querySelector('.totalLabaCell').innerText = fmt(jumlahLaba);

      recalcTotal();
    }

    function recalcTotal() {
      const cells = document.querySelectorAll('.totalLabaCell');
      let total = 0;
      cells.forEach(c => {
        const num = Number(String(c.innerText).replace(/\./g,'')) || 0;
        total += num;
      });
      $('totalLaba').innerText = fmt(total);
    }

    // read/write current table
    function readCurrent() {
      const rows = [...document.querySelectorAll('#tbody tr')];
      return rows.map(tr => ({
        nama: tr.querySelector('.nama').value,
        jumlah: Number(tr.querySelector('.jumlah').value) || 0,
        harga: Number(tr.querySelector('.harga').value) || 0,
        laku: Number(tr.querySelector('.laku').value) || 0,
        hbeli: Number(tr.querySelector('.hbeli').innerText.replace(/\./g,'')) || 0,
        labaPer: Number(tr.querySelector('.laba').innerText.replace(/\./g,'')) || 0,
        sisa: Number(tr.querySelector('.sisa').innerText) || 0,
        jumlahLaba: Number(tr.querySelector('.totalLabaCell').innerText.replace(/\./g,'')) || 0
      }));
    }

    function saveCurrent() {
      const data = readCurrent();
      localStorage.setItem(currentKey, JSON.stringify({ data, savedAt: new Date().toISOString() }));
      renderHistoryList();
    }

    let saveTimeout;
    function saveCurrentDebounced() {
      clearTimeout(saveTimeout);
      saveTimeout = setTimeout(saveCurrent, 600);
    }

    function loadCurrent() {
      const cur = JSON.parse(localStorage.getItem(currentKey) || 'null');
      const tbody = $('tbody');
      tbody.innerHTML = '';
      if (cur && cur.data && cur.data.length) {
        cur.data.forEach(r => addRow(r, false));
      } else {
        addRow({ nama:'Donat', jumlah:50, harga:2000, laku:40 }, false);
        addRow({ nama:'Risoles', jumlah:30, harga:2500, laku:25 }, false);
      }
      recalcTotal();
    }

    // snapshot (history)
    function saveSnapshot() {
      const payload = {
        id: Date.now(),
        createdAt: new Date().toISOString(),
        data: readCurrent()
      };
      const hist = JSON.parse(localStorage.getItem(historyKey) || '[]');
      hist.unshift(payload);
      localStorage.setItem(historyKey, JSON.stringify(hist));
      alert('Snapshot tersimpan!');
      renderHistoryList();
    }

    function renderHistoryList() {
      const list = JSON.parse(localStorage.getItem(historyKey) || '[]');
      const container = $('historyList');
      container.innerHTML = '';
      if (!list.length) {
        container.innerHTML = '<div class="muted">Belum ada snapshot. Klik "Simpan Statistik" untuk menyimpan.</div>';
        return;
      }
      list.forEach(item => {
        const el = document.createElement('div');
        el.className = 'snap';
        const date = new Date(item.createdAt);
        el.innerHTML = `
          <div>
            <div><strong>${date.toLocaleString('id-ID')}</strong> <span class="muted">(${item.data.length} baris)</span></div>
            <div class="muted small">${date.toISOString()}</div>
          </div>
          <div class="right">
            <button class="btnLoad" data-id="${item.id}">Muat</button>
            <button class="btnDel" data-id="${item.id}">Hapus</button>
          </div>
        `;
        container.appendChild(el);
      });

      container.querySelectorAll('.btnLoad').forEach(b => b.addEventListener('click', (e) => loadSnapshot(Number(e.target.dataset.id))));
      container.querySelectorAll('.btnDel').forEach(b => b.addEventListener('click', (e) => deleteSnapshot(Number(e.target.dataset.id))));
    }

    function loadSnapshot(id) {
      const list = JSON.parse(localStorage.getItem(historyKey) || '[]');
      const snap = list.find(s => s.id === id);
      if (!snap) return alert('Snapshot tidak ditemukan');
      if (!confirm('Muat snapshot ini? Data yang sedang aktif akan tertimpa.')) return;
      localStorage.setItem(currentKey, JSON.stringify({ data: snap.data, savedAt: new Date().toISOString() }));
      loadCurrent();
      alert('Snapshot dimuat.');
    }

    function deleteSnapshot(id) {
      if (!confirm('Hapus snapshot ini?')) return;
      let list = JSON.parse(localStorage.getItem(historyKey) || '[]');
      list = list.filter(s => s.id !== id);
      localStorage.setItem(historyKey, JSON.stringify(list));
      renderHistoryList();
    }

    function loadLatest() {
      const list = JSON.parse(localStorage.getItem(historyKey) || '[]');
      if (!list.length) return alert('Belum ada snapshot');
      loadSnapshot(list[0].id);
    }

    function clearAllHistory() {
      if (!confirm('Hapus semua history? Tindakan ini tidak bisa dibatalkan.')) return;
      localStorage.removeItem(historyKey);
      renderHistoryList();
    }

    function saveRow(btn) {
      saveCurrent();
      alert('Baris disimpan (tersimpan di current). Untuk menyimpan history, klik "Simpan Statistik".');
    }

    function deleteRow(btn) {
      const tr = btn.closest('tr');
      tr.remove();
      recalcTotal();
      saveCurrent();
    }

    // simple XSS-safe value insertion
    function escapeHtml(str) {
      return String(str).replace(/[&<>"'`=\/]/g, function(s) {
        return ({
          '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','/':'&#x2F;','`':'&#x60;','=':'&#x3D;'
        })[s];
      });
    }

    // initialization
    function init() {
      if (!localStorage.getItem(currentKey)) {
        localStorage.setItem(currentKey, JSON.stringify({
          savedAt: new Date().toISOString(),
          data: [
            { nama: 'Donat', jumlah: 50, harga: 2000, laku: 40 },
            { nama: 'Risoles', jumlah: 30, harga: 2500, laku: 25 }
          ]
        }));
      }
      loadCurrent();
      renderHistoryList();
    }
    let chartInstance = null;

// Render chart kecil untuk snapshot terakhir (atau current data)
function renderChart() {
  const canvas = document.getElementById('chartLaba');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');

  // Ambil data current dari localStorage
  const cur = JSON.parse(localStorage.getItem(currentKey) || 'null');
  if (!cur || !cur.data || !cur.data.length) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const labels = cur.data.map(item => item.nama);
  const labaData = cur.data.map(item => item.jumlahLaba);

  // Hapus chart lama jika ada
  if (window.smallChart) {
    window.smallChart.destroy();
  }

  window.smallChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Laba per Produk',
        data: labaData,
        backgroundColor: labaData.map(val => val > 100000 ? 'rgba(75, 192, 192, 0.7)' : 'rgba(255, 99, 132, 0.7)'),
        borderColor: labaData.map(val => val > 100000 ? 'rgba(75, 192, 192, 1)' : 'rgba(255, 99, 132, 1)'),
        borderWidth: 1
      }]
    },
    options: {
      responsive: false,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: true },
        title: {
          display: true,
          text: 'Laba Per Produk (Snapshot Saat Ini)',
          font: { size: 16 }
        },
        tooltip: {
          callbacks: {
            label: ctx => `Rp ${ctx.parsed.y.toLocaleString('id-ID')}`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Laba (Rp)' },
          grid: { color: '#eee' }
        },
        x: {
          title: { display: true, text: 'Produk' },
          grid: { display: false }
        }
      }
    }
  });
}

// Download chart as PNG
function downloadChart() {
  const canvas = document.getElementById('chartLaba');
  if (!canvas) return;

  const link = document.createElement('a');
  link.download = `laba-chart-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

// Setup listener untuk tombol download chart
document.addEventListener('DOMContentLoaded', () => {
  // Panggil renderChart setelah loadCurrent dan renderHistoryList
  renderChart();

  // Event tombol download chart
  const btnDownload = document.getElementById('btnDownloadChart');
  if (btnDownload) {
    btnDownload.addEventListener('click', downloadChart);
  }
});

// Update chart setiap kali data disimpan
function saveCurrent() {
  const data = readCurrent();
  localStorage.setItem(currentKey, JSON.stringify({ data, savedAt: new Date().toISOString() }));
  renderHistoryList();
  renderChart();  // <-- update chart di sini juga
}
