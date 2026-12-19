/* =========================================================
    📦 HELPER: FORMAT ANGKA
    ========================================================= */
  const formatRibuan = (angka) => {
    if (!angka && angka !== 0) return '';
    return angka.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const unformatRibuan = (str) => {
    if (!str) return 0;
    return Number(str.toString().replace(/\./g, ''));
  };

  /* =========================================================
    🌐 GLOBAL VARIABLES
    ========================================================= */
  let dataTable;
  let detailTable;
  let detailTableInitialized = false;
  let referensiData = {};
  let isDetailInitialLoad = true;

  /* =========================================================
    🚀 DOCUMENT READY
    ========================================================= */
  $(document).ready(async function () {
    await showLoading("Memuat data...");
    await loadDropdown();
    setupCustomFilter(); // << Tambahkan sebelum loadData()
    // Default filter = Bulan ini
    $('#filterPeriode').val('bulanan');
    await loadData();
    Swal.close();

    initEventListeners();
    initDetailModal();

    // Isi dropdown tahun detail
const currentYear = new Date().getFullYear();
for (let y = currentYear; y >= currentYear - 10; y--) {
  $('#filterTahun').append(`<option value="${y}">${y}</option>`);
}


  });


  /* =========================================================
    ⚙️ EVENT LISTENERS
    ========================================================= */
  function initEventListeners() {
    $("#btnSimpan").click(saveData);
    $("#btnExport").click(() => dataTable.button('.buttons-excel').trigger());
    $("#btnExportDetail").click(() => detailTable.button('.buttons-excel').trigger());
    $('#filterPeriode').change(() => dataTable.draw());
    $('#formModal').on('hidden.bs.modal', resetForm);
    $("#tglAwal, #tglAkhir").change(loadDetailData);
    
    $('#detailModal').on('shown.bs.modal', () => {
      $("#tglAwal").val('');
      $("#tglAkhir").val('');
      loadDetailData();
      $("#filterBulan, #filterTahun").change(function () {
  isDetailInitialLoad = false;
  loadDetailData();
});


    });

    // Auto-format jumlah input
    $("#jumlah").on("input", function () {
      const angka = unformatRibuan($(this).val());
      $(this).val(formatRibuan(angka));
    });

    // Dropdown Jenis berubah -> isi kategori
    $("#jenis").change(handleJenisChange);
  }

  /* =========================================================
    ⏳ LOADING HELPER
    ========================================================= */
  function showLoading(message) {
    return new Promise((resolve) => {
      Swal.fire({
        title: message || 'Loading...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });
      resolve();
    });
  }

  /* =========================================================
    📋 LOAD DROPDOWN REFERENSI
    ========================================================= */
  function loadDropdown() {
    return new Promise((resolve) => {
      fetch('/api/referensi').then(r => r.json()).then((ref) => {
        referensiData.kategoriPerJenis = ref.kategoriPerJenis || {};
        referensiData.metode = ref.metode || [];

        // Jenis
        $("#jenis").html(`
          <option value="" disabled selected hidden>Pilih Jenis</option>
          ${Object.keys(referensiData.kategoriPerJenis).map(j => `<option value="${j}">${j}</option>`).join('')}
        `);

        // Kategori kosong awal
        $("#kategori").html('<option value="" disabled selected hidden>Pilih Kategori</option>');

        // Metode
        $("#metode").html(`
          <option value="" disabled selected hidden>Pilih Metode</option>
          ${referensiData.metode.map(m => `<option value="${m}">${m}</option>`).join('')}
        `);

        resolve();
      }).catch(() => resolve());
    });
  }

  /* =========================================================
    🔄 HANDLE: JENIS CHANGE
    ========================================================= */
  function handleJenisChange() {
    const jenis = $(this).val();
    const kategoriSelect = $("#kategori");

    kategoriSelect.html('<option value="" disabled selected hidden>Pilih Kategori</option>');
    (referensiData.kategoriPerJenis[jenis] || []).forEach(k => {
      kategoriSelect.append(`<option value="${k}">${k}</option>`);
    });
  }

  /* =========================================================
    📅 CUSTOM FILTER: PERIODE (MINGGU / BULAN / TAHUN)
    ========================================================= */
  function setupCustomFilter() {
    $.fn.dataTable.ext.search.push(function (settings, data, dataIndex) {
      const periode = $('#filterPeriode').val();
      if (!periode || periode === 'semua') return true;

      const tanggalStr = data[1];
      if (!tanggalStr) return false;

      const [y, m, d] = tanggalStr.split('-').map(Number);
      const tanggal = new Date(y, m - 1, d);

      const now = new Date();

      // Tentukan rentang minggu ini
      const day = now.getDay(); // Minggu = 0
      const diffToMonday = day === 0 ? 6 : day - 1;
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - diffToMonday);
      startOfWeek.setHours(0, 0, 0, 0);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);

      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const endOfYear = new Date(now.getFullYear(), 11, 31);

      switch (periode) {
        case 'mingguan':
          return tanggal >= startOfWeek && tanggal <= endOfWeek;
        case 'bulanan':
          return tanggal >= startOfMonth && tanggal <= endOfMonth;
        case 'tahunan':
          return tanggal >= startOfYear && tanggal <= endOfYear;
        default:
          return true;
      }
    });
  }

  /* =========================================================
    📊 LOAD DATA TABLE
    ========================================================= */
  function loadData() {
    return new Promise((resolve) => {
      fetch('/api/transaksi').then(r => r.json()).then((data = []) => {
        if (dataTable) dataTable.clear().destroy();

        const dtData = data.map(r => [
            r.id, r.tanggal, r.jenis, r.kategori, r.jumlah, r.deskripsi, r.metode, r.file,
          `
            <button class='btn btn-sm btn-warning btn-transparent me-1' onclick='editData(${r.id})'>
              <i class='bi bi-pencil-square'></i>
            </button>
            <button class='btn btn-sm btn-danger btn-transparent' onclick='deleteData(${r.id})'>
              <i class='bi bi-trash'></i>
            </button>
          `
        ]);

        dataTable = $('#tabelData').DataTable({
          data: dtData,
          columns: [
            { title: "ID" },
            { title: "Tanggal" },
            {
              title: "Jenis",
              render: (data, type) => {
                if (type !== 'display') return data;

                if (data === 'Pemasukan') {
                  return `
                    <span class="px-2 py-1 rounded d-inline-flex        align-items-center gap-1"
                    style="background:#e6f7ee; color:#1e7e34; font-weight:600;">
                    <i class="fa-solid fa-arrow-trend-up"></i>
                    ${data}
                  </span>
      `           ;
                }

                  return `
                  <span class="px-2 py-1 rounded d-inline-flex align-items-center gap-1"
                   style="background:#fdecea; color:#a71d2a; font-weight:600;">
                  <i class="fa-solid fa-arrow-trend-down"></i>
                   ${data}
                </span>
    `          ;
                }
            },
            { title: "Kategori" },
            {
              title: "Jumlah (Rp)",
              render: (data, type) => (type === 'display' || type === 'filter') ? formatRibuan(data) : data
            },
            { title: "Deskripsi" },
            { title: "Metode" },
            { 
              title: "File",
              render: (data, type) => data ? `<a href="${data}" target="_blank">Lihat File</a>` : "-"
            },
            { title: "Aksi" }
          ],
          dom: `
  <"row mb-2 align-items-center"
    <"col-md-6 text-start"l>
    <"col-md-6 text-end"f>
  >
  rt
  <"row mt-2"
    <"col-md-5"i>
    <"col-md-7"p>
  >
`,
          buttons: [
  {
    extend: 'excelHtml5',
    className: 'd-none',
    title: 'Laporan Keuangan',

    messageTop: function () {
  const b = $('#filterBulan option:selected').text();
  const t = $('#filterTahun').val();
  return 'Periode: ' + b + ' ' + t;
},

    exportOptions: {
      columns: [0,1,2,3,4,5,6,7],
      format: {
        body: function (data, row, column) {

          // JUMLAH → NUMBER (tanpa titik)
          if (column === 4) {
            return Number(data.toString().replace(/\./g, ''));
          }

          // selain itu → text
          return $('<div>').html(data).text().trim();
        }
      }
    }
  }
],

          language:{ 
            search:"_INPUT_", searchPlaceholder:"Cari...", 
            paginate:{previous:"<",next:">"}, 
            lengthMenu:"_MENU_ Baris",
            info: "Menampilkan _START_ s.d _END_ dari _TOTAL_ data",
            infoEmpty: "Menampilkan 0 sampai 0 dari 0 data",
            zeroRecords: "Tidak ada data yang cocok",
            infoFiltered: "(difilter dari _MAX_ total data)"},

          pageLength: 25,
          lengthMenu: [ [10, 25, 50, 100], [10, 25, 50, 100] ],
          responsive: true,
          destroy: true,
          footerCallback: updateFooter
        });

        resolve();
      }).catch(() => resolve());
    });
  }

  /* =========================================================
    🧮 UPDATE FOOTER TOTAL
    ========================================================= */
  function updateFooter() {
    let totalIn = 0, totalOut = 0;

    this.api().rows({ filter: 'applied' }).data().each(r => {
      const jumlah = Number(r[4]);
      if (r[2] === 'Pemasukan') totalIn += jumlah;
      else totalOut += jumlah;
    });

    const saldo = totalIn - totalOut;

    $('#totalInfo').html(`
      <div class="d-flex justify-content-center align-items-center gap-4 flex-wrap text-white fw-semibold">
        <div class="d-flex align-items-center gap-2" data-bs-toggle="tooltip" data-bs-placement="top" title="Pemasukan">
          <i class="fa-solid fa-arrow-trend-up text-warning"></i>
          <span>Rp ${formatRibuan(totalIn)}</span>
        </div>
        <span>|</span>
        <div class="d-flex align-items-center gap-2" data-bs-toggle="tooltip" data-bs-placement="top" title="Pengeluaran">
          <i class="fa-solid fa-arrow-trend-down text-warning"></i>
          <span>Rp ${formatRibuan(totalOut)}</span>
        </div>
        <span>|</span>
        <div class="d-flex align-items-center gap-2" data-bs-toggle="tooltip" data-bs-placement="top" title="Saldo">
          <i class="fa-solid fa-coins text-warning"></i>
          <span>Rp ${formatRibuan(saldo)}</span>
        </div>
      </div>
    `);

    // Aktifkan tooltip Bootstrap
    const tooltipTriggerList = document.querySelectorAll('[data-bs-toggle="tooltip"]');
    tooltipTriggerList.forEach(el => {
      new bootstrap.Tooltip(el, {
        customClass: 'custom-tooltip',
        animation: true,
        placement: 'top',
        delay: { show: 200, hide: 100 }
      });
    });
  }

  /* =========================================================
    🧾 FORM HANDLERS
    ========================================================= */
  function resetForm() {
    $("#transaksiForm")[0].reset();
    $("#idTransaksi").val('');
    $("#jenis").val('').trigger('change');
    $("#kategori").html('<option value="" disabled selected hidden>Pilih Kategori</option>');
    $("#metode").val('');
    $("#transaksiForm select").removeClass("is-invalid is-valid");
  }

  /* =========================================================
    💾 SAVE DATA
    ========================================================= */
  function saveData() {
    const data = {
      id: $("#idTransaksi").val(),
      tanggal: $("#tanggal").val(),
      jenis: $("#jenis").val(),
      kategori: $("#kategori").val(),
      jumlah: unformatRibuan($("#jumlah").val()),
      metode: $("#metode").val(),
      deskripsi: $("#deskripsi").val(),
      fileUrl: ""
    };

    // ✅ Abaikan 'id', 'deskripsi', dan 'fileUrl' saat validasi
    if (Object.entries(data).some(([key, val]) => !val && key !== "id" && key !== "deskripsi" && key !== "fileUrl")) {
      Swal.fire({ icon: 'warning', title: 'Data belum lengkap!', text: 'Harap isi semua field yang wajib.' });
      return;
    }

    if (Number(data.jumlah) <= 0) {
      Swal.fire({ icon: 'warning', title: 'Jumlah tidak valid!', text: 'Nominal harus lebih dari 0' });
      return;
    }

    const fileInput = document.getElementById('fileUpload');
    const file = fileInput ? fileInput.files[0] : null;

    Swal.fire({ title: 'Menyimpan...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    // 🧩 Jika ada file → upload dulu
    if (file) {
      // 🔒 Validasi ringan di sisi frontend (cepat & hindari request sia-sia)
      const allowedExt = /\.(jpg|jpeg|png|pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar)$/i;
      if (!allowedExt.test(file.name)) {
        Swal.close();
        Swal.fire({ icon: 'error', title: 'Tipe file tidak diizinkan!', text: 'Gunakan JPG, PNG, PDF, Word, Excel, PowerPoint, ZIP, atau RAR.' });
        return;
      }

      if (file.size > 4 * 1024 * 1024) {
        Swal.close();
        Swal.fire({ icon: 'error', title: 'File terlalu besar!', text: 'Maksimum ukuran file 4 MB di versi Vercel.' });
        return;
      }

      const reader = new FileReader();
      reader.onload = function (e) {
        const base64Data = e.target.result.split(',')[1];

        fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: file.name, content: base64Data, type: file.type })
        })
          .then(r => r.json())
          .then(function (res) {
            if (res && res.success && res.url) {
              data.fileUrl = res.url;

              // ⏩ Lanjut kirim data ke Sheet
              const req = data.id
                ? fetch('/api/transaksi?id=' + data.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
                : fetch('/api/transaksi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
              req.then(r => r.json()).then(done);
            } else {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Upload gagal!', text: res?.message || 'File gagal diunggah.' });
            }
          })
          .catch(function (err) {
            Swal.close();
            Swal.fire({ icon: 'error', title: 'Upload gagal!', text: err?.message || 'Terjadi kesalahan saat upload.' });
          });
      };
      reader.readAsDataURL(file);
    } else {
      // 🚀 Tidak ada file → langsung kirim data
      const req = data.id
        ? fetch('/api/transaksi?id=' + data.id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        : fetch('/api/transaksi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      req.then(r => r.json()).then(done);
    }

    function done(res) {
      Swal.close();
      if (res.success) {
        Swal.fire({ icon: 'success', title: 'Berhasil!', text: res.message, confirmButtonText: 'OK', showConfirmButton: true });
        $("#formModal").modal('hide');
        loadData();
      } else {
        Swal.fire({ icon: 'error', title: 'Gagal!', text: res.message });
      }
    }
  }


  /* =========================================================
    ✏️ EDIT & DELETE DATA
    ========================================================= */
  function editData(id) {
    Swal.fire({
      title: 'Memuat data...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    // Ambil data dari DataTable
    const rowData = dataTable.rows().data().toArray().find(r => r[0] == id);
    if (!rowData) {
      Swal.close();
      Swal.fire({ icon: 'error', title: 'Data tidak ditemukan!' });
      return;
    }

    // Isi form
    $("#idTransaksi").val(rowData[0]);
    $("#tanggal").val(rowData[1]);
    $("#jenis").val(rowData[2]).change();
    $("#kategori").val(rowData[3]);
    $("#jumlah").val(formatRibuan(rowData[4]));
    $("#metode").val(rowData[6]);
    $("#deskripsi").val(rowData[5]);

    Swal.close(); // Tutup loading setelah form siap
    new bootstrap.Modal('#formModal').show();
  }

  function deleteData(id) {
    Swal.fire({
      title: 'Yakin hapus?',
      text: 'Data #' + id + ' akan dihapus',
      icon: 'warning',
      showCancelButton: true
    }).then((res) => {
      if (!res.isConfirmed) return;
      Swal.fire({ title: 'Menghapus...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

      fetch('/api/transaksi?id=' + id, { method: 'DELETE' })
        .then(r => r.json())
        .then((r) => {
          Swal.close();
          Swal.fire({ icon: 'success', title: 'Berhasil!', text: r.message } );
          loadData();
        });
    });
  }

  /* =========================================================
    🔍 INIT DETAIL MODAL
    ========================================================= */
  function initDetailModal() {
    const modal = $('#detailModal');

    modal.on('show.bs.modal', () => {
      isDetailInitialLoad = true;
      // Reset input tanggal
      $("#tglAwal").val('');
      $("#tglAkhir").val('');

      // Default ke bulan & tahun ini
      const now = new Date();
      $("#filterBulan").val(now.getMonth() + 1);
      $("#filterTahun").val(now.getFullYear());

      // Reset summary cards
      $("#cardPemasukan").text('0');
      $("#cardPengeluaran").text('0');
      $("#cardSaldo").text('0');

      // Reset DataTable jika sudah ada
      if (detailTableInitialized && detailTable) {
        detailTable.clear().destroy();
        detailTableInitialized = false;
      }

      // Kosongkan HTML tabel
      $("#detailTable").empty();
    });

    // Event change tanggal awal/akhir
    $("#tglAwal, #tglAkhir").on('change', loadDetailData);
  }

  /* =========================================================
    🔍 DETAIL MODAL
    ========================================================= */
  function loadDetailData() {
  const tglAwalStr = $("#tglAwal").val();
  const tglAkhirStr = $("#tglAkhir").val();

  const bulan = $("#filterBulan").val();
  const tahun = $("#filterTahun").val();

  Swal.fire({
    title: 'Memuat data...',
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading()
  });

  fetch('/api/transaksi').then(r => r.json()).then((data = []) => {

    const filtered = data.filter(d => {
      let tgl;

      // NORMALISASI TANGGAL (SUPER AMAN)
      if (d.tanggal instanceof Date) {
        tgl = new Date(d.tanggal);
      } else {
        tgl = new Date(String(d.tanggal).replace(/\//g, '-'));
      }

      if (isNaN(tgl)) return false;

      tgl.setHours(12,0,0,0);

      const bulanData = tgl.getMonth() + 1;
      const tahunData = tgl.getFullYear();

      // ❗ JANGAN FILTER SAAT LOAD AWAL MODAL
if (!isDetailInitialLoad && bulan && tahun) {
  return (
    bulanData === Number(bulan) &&
    tahunData === Number(tahun)
  );
}

      // FALLBACK: RANGE TANGGAL
      if (tglAwalStr && !tglAkhirStr) {
        const tglAwal = new Date(tglAwalStr);
        tglAwal.setHours(0,0,0,0);
        return tgl >= tglAwal;
      }

      if (tglAwalStr && tglAkhirStr) {
        const tglAwal = new Date(tglAwalStr);
        const tglAkhir = new Date(tglAkhirStr);
        tglAwal.setHours(0,0,0,0);
        tglAkhir.setHours(23,59,59,999);
        return tgl >= tglAwal && tgl <= tglAkhir;
      }

      return true;
    });

    if (detailTableInitialized) {
      detailTable.clear().destroy();
    }

    const dtData = filtered.map(r => [
      r.id, r.tanggal, r.jenis, r.kategori, r.jumlah, r.deskripsi, r.metode, r.file
    ]);

    detailTable = $('#detailTable').DataTable({
  data: dtData,

  columns: [
    { title: 'ID' },
    { title: 'Tanggal' },
    {
      title: 'Jenis',
      render: (data, type) => {
        if (type !== 'display') return data;
        return data === 'Pemasukan'
          ? `<span class="px-2 py-1 rounded text-success fw-semibold">
              <i class="fa-solid fa-arrow-trend-up"></i> ${data}
            </span>`
          : `<span class="px-2 py-1 rounded text-danger fw-semibold">
              <i class="fa-solid fa-arrow-trend-down"></i> ${data}
            </span>`;
      }
    },
    { title: 'Kategori' },
    {
      title: 'Jumlah (Rp)',
      render: (data, type) =>
        type === 'display' || type === 'filter'
          ? formatRibuan(data)
          : data
    },
    { title: 'Deskripsi' },
    { title: 'Metode' },
    {
      title: 'File',
      render: data =>
        data ? `<a href="${data}" target="_blank">Lihat File</a>` : '-'
    }
  ],

  pageLength: 25,
  responsive: true,
  destroy: true,

buttons: [
  {
    extend: 'excelHtml5',
    className: 'd-none',
    title: 'Laporan Keuangan',

    messageTop: function () {
  const b = $('#filterBulan option:selected').text();
  const t = $('#filterTahun').val();
  return 'Periode: ' + b + ' ' + t;
},

    exportOptions: {
      columns: [0,1,2,3,4,5,6,7],
      format: {
        body: function (data, row, column) {

          // JUMLAH → NUMBER (tanpa titik)
          if (column === 4) {
            return Number(data.toString().replace(/\./g, ''));
          }

          // selain itu → text
          return $('<div>').html(data).text().trim();
        }
      }
    }
  }
],

  language: {
    

        search: "_INPUT_",
        searchPlaceholder: "Cari...",
        lengthMenu: "_MENU_ Baris",
        info: "Menampilkan _START_ s.d _END_ dari _TOTAL_ data",
        zeroRecords: "Tidak ada data"
      }
    });

    detailTableInitialized = true;

    // Summary
    const totalIn = filtered.filter(f => f.jenis === 'Pemasukan')
      .reduce((a,b) => a + Number(b.jumlah), 0);
    const totalOut = filtered.filter(f => f.jenis !== 'Pemasukan')
      .reduce((a,b) => a + Number(b.jumlah), 0);

    $("#cardPemasukan").text(formatRibuan(totalIn));
    $("#cardPengeluaran").text(formatRibuan(totalOut));
    $("#cardSaldo").text(formatRibuan(totalIn - totalOut));

    Swal.close();
  }).catch(() => Swal.close());
}