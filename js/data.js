window.OptikCloud = window.OptikCloud || {};

window.OptikCloud.Constants = {
  INCOME_CATEGORIES: [
    'Penjualan Optik',
  ],
  OWNER_INCOME_CATEGORIES: [
    'Setoran Cabang',
    'Modal Masuk',
    'Penjualan Langsung',
    'Bagi Hasil / Dividen',
    'Custom',
  ],
  OWNER_EXPENSE_CATEGORIES: [
    'Pembelian Stok Frame/Lensa',
    'Gaji Karyawan',
    'Sewa Tempat',
    'Listrik & Internet',
    'Operasional Pusat',
    'Prive / Pengambilan Owner',
    'Custom',
  ],
  EXPENSE_CATEGORIES: [
    'Setor Tunai',
    'Pembayaran',
    'Listrik',
    'Sampah',
    'Custom',
  ],
  PAYMENT_METHODS: ['Tunai', 'QRIS', 'Transfer'],
  DENOMINATIONS: [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500],
};

window.OptikCloud.SeedData = function () {
  return {
    branches: [
      {
        id: 'cabang-1',
        code: 'PST',
        name: 'Cabang Pusat - Sudirman',
        address: 'Jl. Jend. Sudirman No. 45',
        expenseApprovalLimit: 500000,
        isActive: true,
      },
      {
        id: 'cabang-2',
        code: 'TMR',
        name: 'Cabang Timur - Galaxy',
        address: 'Ruko Grand Galaxy Blok B-12',
        expenseApprovalLimit: 500000,
        isActive: true,
      },
      {
        id: 'cabang-3',
        code: 'BRT',
        name: 'Cabang Barat - Citra',
        address: 'Jl. Citra Raya Utama No. 88',
        expenseApprovalLimit: 500000,
        isActive: true,
      },
    ],

    users: [
      {
        id: 'usr-owner',
        name: 'Hendra Wijaya',
        email: 'owner@optikcloud.id',
        pin: '123456',
        role: 'owner_mitra',
        roleLabel: 'Owner 1',
        branchId: null,
        isActive: true,
      },
      {
        id: 'usr-mitra',
        name: 'Rina Kusuma',
        email: 'mitra@optikcloud.id',
        pin: '123456',
        role: 'owner_mitra',
        roleLabel: 'Owner 2',
        branchId: null,
        isActive: true,
      },
      {
        id: 'usr-staf-1',
        name: 'Andi Pratama',
        email: 'andi@optikcloud.id',
        pin: '111111',
        role: 'staf_cabang',
        roleLabel: 'Staf Keuangan Cabang',
        branchId: 'cabang-1',
        isActive: true,
      },
      {
        id: 'usr-staf-2',
        name: 'Dewi Lestari',
        email: 'dewi@optikcloud.id',
        pin: '444444',
        role: 'staf_cabang',
        roleLabel: 'Staf Keuangan Cabang',
        branchId: 'cabang-1',
        isActive: true,
      },
      {
        id: 'usr-staf-3',
        name: 'Budi Santoso',
        email: 'budi@optikcloud.id',
        pin: '222222',
        role: 'staf_cabang',
        roleLabel: 'Staf Keuangan Cabang',
        branchId: 'cabang-2',
        isActive: true,
      },
      {
        id: 'usr-staf-4',
        name: 'Citra Wijaya',
        email: 'citra@optikcloud.id',
        pin: '333333',
        role: 'staf_cabang',
        roleLabel: 'Staf Keuangan Cabang',
        branchId: 'cabang-3',
        isActive: true,
      },
    ],

    shifts: [],
    transactions: [],
    auditLogs: [],
    ownerMonthlyReports: [],
    expenseCategories: [
      { id: 'cat-setor', name: 'Setor Tunai' },
      { id: 'cat-bayar', name: 'Pembayaran' },
      { id: 'cat-listrik', name: 'Listrik' },
      { id: 'cat-sampah', name: 'Sampah' },
    ],
  };
};
