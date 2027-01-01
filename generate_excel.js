const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

// Đọc toàn bộ danh sách 63 sản phẩm từ index.html để có đầy đủ giá nhập mới và các thông số
const indexHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf-8');
const start = indexHtml.indexOf('function getInitialData()');
const end = indexHtml.indexOf('function getDB()');
const fnCode = indexHtml.substring(start, end);
const fn = new Function(fnCode + '; const d = getInitialData(); d.products = sortProductsByGroup(d.products); return d;');
const data = fn();
const products = data.products;

// SHEET 1: BẢNG GIÁ CHUẨN LOCK&KING & TAKIN
const rowsSheet1 = [
  ['STT', 'Thương Hiệu', 'Phân Loại', 'Model (Mã Sản Phẩm)', 'Tên Sản Phẩm', 'Giá NPP Online (VNĐ)', 'Giá Facebook (VNĐ)', 'Giá Sàn TMĐT (VNĐ)', 'Giá Niêm Yết (VNĐ)', 'Lợi Nhuận NPP (VNĐ)', '% LN NPP / Facebook']
];

products.forEach((p, idx) => {
  rowsSheet1.push([
    p.stt || (idx + 1),
    p.brand,
    p.categoryName,
    p.canonicalCode,
    p.name,
    p.nppOnlinePrice,
    p.facebookPrice,
    p.tmdtPrice,
    p.retailPrice,
    p.profitNPP,
    p.profitPct
  ]);
});

const wb = XLSX.utils.book_new();
const ws1 = XLSX.utils.aoa_to_sheet(rowsSheet1);

ws1['!cols'] = [
  { wch: 6 },  // STT
  { wch: 14 }, // Thương Hiệu
  { wch: 18 }, // Phân Loại
  { wch: 22 }, // Model
  { wch: 45 }, // Tên Sản Phẩm
  { wch: 20 }, // Giá NPP Online
  { wch: 18 }, // Giá Facebook
  { wch: 18 }, // Giá Sàn TMĐT
  { wch: 18 }, // Giá Niêm Yết
  { wch: 18 }, // Lợi Nhuận NPP
  { wch: 18 }  // % LN
];

XLSX.utils.book_append_sheet(wb, ws1, 'Bang_Gia_Chuan_' + products.length + '_Ma');

// SHEET 2: BẢNG CHÊNH LỆCH TẦNG GIÁ (VỐN NHẬP - NPP ONLINE - FACEBOOK - SÀN TMĐT - NIÊM YẾT)
const rowsSheet2 = [
  ['STT', 'Thương Hiệu', 'Phân Loại', 'Model (Mã Sản Phẩm)', 'Tên Sản Phẩm', 'Giá Nhập Hiện Tại (VNĐ)', 'Giá NPP Online (VNĐ)', 'Giá Facebook (Làm Tròn Nghìn)', 'Lợi Nhuận FB vs NPP Online (VNĐ)', '% Biên LN FB / NPP Online', 'Giá Sàn TMĐT (+5%/+8% FB, Tròn Nghìn)', 'Chênh Lệch TMĐT vs FB (VNĐ)', '% Biên Độ TMĐT vs FB', 'Giá Niêm Yết (+20% TMĐT, Tròn Nghìn)']
];

products.forEach((p, idx) => {
  const stt = p.stt || (idx + 1);
  const importPrice = p.newImportPrice || p.oldImportPrice || 0;
  const nppOnline = p.nppOnlinePrice || 0;

  // 1. Facebook: làm tròn tăng đầu nghìn đuôi 000, tính biên LN so với giá NPP Online
  const fbRaw = p.facebookPrice || 0;
  const fbRound = Math.ceil(fbRaw / 1000) * 1000;
  const fbProfit = fbRound - nppOnline;
  const fbMarginPct = fbRound > 0 ? ((fbProfit / fbRound) * 100).toFixed(1) + '%' : '0%';

  // 2. TMĐT: 5 mã đặc biệt (LK-3212, LK-2633, LK-2433, LK-3122, LK-3126) tăng 8%, các mã còn lại tăng 5% so với FB, làm tròn tăng đầu nghìn đuôi 000
  const is8Pct = ['LK-3212', 'LK-2633', 'LK-2433', 'LK-3122', 'LK-3126'].includes(p.canonicalCode);
  const tmdtRate = is8Pct ? 0.08 : 0.05;
  const tmdtRound = Math.ceil(Math.round(fbRound * (1 + tmdtRate)) / 1000) * 1000;
  const tmdtDiff = tmdtRound - fbRound;
  const tmdtDiffPct = fbRound > 0 ? ((tmdtDiff / fbRound) * 100).toFixed(1) + '%' : '0%';

  // 3. Niêm yết: tăng 20% so với TMĐT, làm tròn tăng đầu nghìn đuôi 000
  const retailRaw = tmdtRound * 1.20;
  const retailRound = Math.ceil(Math.round(retailRaw) / 1000) * 1000;
  const retailDiff = retailRound - tmdtRound;
  const retailDiffPct = tmdtRound > 0 ? ((retailDiff / tmdtRound) * 100).toFixed(1) + '%' : '0%';

  rowsSheet2.push([
    stt,
    p.brand,
    p.categoryName,
    p.canonicalCode,
    p.name,
    importPrice,
    nppOnline,
    fbRound,
    fbProfit,
    fbMarginPct,
    tmdtRound,
    tmdtDiff,
    tmdtDiffPct,
    retailRound
  ]);
});

const ws2 = XLSX.utils.aoa_to_sheet(rowsSheet2);
ws2['!cols'] = [
  { wch: 6 },  // STT
  { wch: 14 }, // Thương Hiệu
  { wch: 18 }, // Phân Loại
  { wch: 18 }, // Model
  { wch: 45 }, // Tên Sản Phẩm
  { wch: 22 }, // Giá Nhập
  { wch: 20 }, // NPP Online
  { wch: 24 }, // Giá FB (tròn)
  { wch: 22 }, // Lãi FB vs Nhập
  { wch: 22 }, // % Biên LN FB vs Nhập
  { wch: 26 }, // Giá Sàn TMĐT (+5%)
  { wch: 22 }, // Chênh TMĐT vs FB
  { wch: 20 }, // % Biên độ TMĐT vs FB
  { wch: 28 }, // Giá Niêm Yết (+20%)
  { wch: 24 }, // Chênh NY vs TMĐT
  { wch: 22 }  // % Biên độ NY vs TMĐT
];

XLSX.utils.book_append_sheet(wb, ws2, 'ChenhLech_Gia_FB_TMDT_NY');


// SHEET 3: BẢNG THỐNG KÊ BIẾN ĐỘNG GIÁ NPP ONLINE
const oldNppMap = {
  "LK-3012": 0,
  "LK-9001": 0,
  "TK-468": 430000,
  "TK-469": 585000,
  "LK-2202A": 260000,
  "LK-2433": 395000,
  "LK-2606A": 310000,
  "LK-2633": 450000,
  "LK-2808": 341000,
  "LK-2808SA KHÔNG NẮP": 412000,
  "LK-3003": 360000,
  "LK-3212": 645000,
  "LK-30NC1": 414000,
  "LK-32NC1": 470000,
  "LK-336A": 540000,
  "LK-3018A": 170000,
  "LK-3020A": 185000,
  "LK-3024": 230000,
  "LK-3116": 325000,
  "LK-3118": 372000,
  "LK-3120": 420000,
  "LK-3124": 500000,
  "LK-3338": 1240000,
  "LK-3348": 580000,
  "LK-8989": 790000,
  "LK-8924": 850000,
  "LK-8920": 690000,
  "LK-8818": 1790000,
  "LK-8618": 1300000,
  "LK-6886": 770000,
  "LK-3386A": 530000,
  "LK-3568A": 940000,
  "LK-3122": 460000,
  "LK-3126": 525000,
  "LK-1038": 300000,
  "LK-92": 835000,
  "LK-586": 430000,
  "LK-588": 585000,
  "LK-668": 460000,
  "LK-688": 850000,
  "LK-1003": 197000,
  "LK-1030": 1020000,
  "LK-1033": 320000,
  "LK-1050": 890000,
  "LK-1068": 310000,
  "LK-4160": 1000000,
  "LK-4161": 850000,
  "LK-4208A": 510000,
  "LK-4209": 510000,
  "LK-5301": 600000,
  "LK-6015": 260000,
  "LK-6201": 685000,
  "LK-7812": 660000,
  "LK-9014": 1130000,
  "TK-2201": 260000,
  "TK-2662": 310000,
  "TK-2882C": 341000,
  "TK-3030C": 360000,
  "TK-036A": 515000,
  "TK-0324": 245000,
  "TK-0348A": 580000,
  "TK-0369": 535000,
  "TK-0488": 810000,
  "TK-468": 452000,
  "TK-469": 615000,
  "TK-1002": 158000,
  "TK-1003": 194000
};

const rowsSheet3 = [
  ['STT', 'Thương Hiệu', 'Phân Loại', 'Model (Mã Sản Phẩm)', 'Tên Sản Phẩm', 'Giá NPP Cũ (VNĐ)', 'Giá Điều Chỉnh Mới (VNĐ)', 'Chênh Lệch (VNĐ)', '% Tăng/Giảm', 'Trạng Thái', 'Giá Facebook (VNĐ)', 'Giá Sàn TMĐT (VNĐ)']
];

products.forEach((p, idx) => {
  const stt = p.stt || (idx + 1);
  const oldNpp = oldNppMap[p.canonicalCode] !== undefined ? oldNppMap[p.canonicalCode] : (p.nppOnlinePrice || 0);
  const newNpp = p.nppOnlinePrice || 0;
  const diff = newNpp - oldNpp;
  const diffPct = oldNpp > 0 ? ((diff / oldNpp) * 100).toFixed(1) + '%' : '0.0%';
  const statusStr = diff > 0 ? 'Tăng giá' : (diff < 0 ? 'Giảm giá' : 'Giữ nguyên');

  rowsSheet3.push([
    stt,
    p.brand,
    p.categoryName,
    p.canonicalCode,
    p.name,
    oldNpp,
    newNpp,
    diff,
    diffPct,
    statusStr,
    p.facebookPrice || 0,
    p.tmdtPrice || 0
  ]);
});

const ws3 = XLSX.utils.aoa_to_sheet(rowsSheet3);
ws3['!cols'] = [
  { wch: 6 },  // STT
  { wch: 14 }, // Thương Hiệu
  { wch: 18 }, // Phân Loại
  { wch: 20 }, // Model
  { wch: 45 }, // Tên Sản Phẩm
  { wch: 22 }, // Giá NPP Cũ
  { wch: 22 }, // Giá NPP Mới
  { wch: 18 }, // Chênh Lệch
  { wch: 14 }, // %
  { wch: 14 }, // Trạng Thái
  { wch: 20 }, // Giá FB
  { wch: 20 }  // Giá TMĐT
];

XLSX.utils.book_append_sheet(wb, ws3, 'BienDong_Gia_NPP');

// SHEET 4: BẢNG THEO DÕI BIẾN ĐỘNG & NHẬT KÝ CẬP NHẬT GIÁ GẦN NHẤT (ĐỢT 10/11/2026)
const latestBatchCodes = [
  { code: 'LK-3012', type: 'MÃ MỚI BỔ SUNG', note: 'Chảo xào BIGTITAN 30*10cm: Mới bổ sung (NPP On 530k, FB 990k, TMĐT 1.040k, NY 1.248k, NPP Off 580k, ĐL 696k)' },
  { code: 'LK-9001', type: 'MÃ MỚI BỔ SUNG', note: 'Lót nồi silicone cao cấp: Mới bổ sung (NPP On 40k, FB 75k, TMĐT 79k, NY 95k, NPP Off 45k, ĐL 54k)' },
  { code: 'TK-468', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Sưởi gốm thấp Takin: Bằng giá LK-586 (NPP 430k, FB 745k, TMĐT 783k, NY 940k, ĐL 516k)' },
  { code: 'TK-469', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Sưởi gốm cao Takin: Bằng giá LK-588 (NPP 585k, FB 1.050k, TMĐT 1.103k, NY 1.324k, ĐL 702k)' },
  { code: 'LK-30NC1', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Nồi luộc gà size 30: Giảm -24.000đ (-5.8%), LN FB 43.5%, TMĐT 46.2%' },
  { code: 'LK-32NC1', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Nồi luộc gà size 32: Giảm -20.000đ (-4.3%), LN FB 44.4%, TMĐT 47.1%' },
  { code: 'LK-2433', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Chảo Belly: Giảm -15.000đ (-3.8%), LN NPP 44.93%' },
  { code: 'LK-2633', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Chảo Belly 26cm: Giảm -20.000đ (-4.4%), LN NPP 45.57%' },
  { code: 'LK-3212', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Chảo xào lớn: Giảm -45.000đ (-7.0%), LN NPP 44.95%' },
  { code: 'LK-1068', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Ấm siêu tốc: Giảm -30.000đ (-9.7%), LN NPP 42.86%' },
  { code: 'LK-4160', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Nồi áp suất điện: Giảm -20.000đ (-2.0%), LN NPP 45.25%' },
  { code: 'LK-4209', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Nồi nấu chậm: Giảm -25.000đ (-4.9%), LN NPP 44.25%' },
  { code: 'LK-6201', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Nồi lẩu xửng hấp: Giảm -25.000đ (-3.6%), LN NPP 44.54%' },
  { code: 'LK-7812', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Máy làm sữa hạt: Giảm -85.000đ (-12.9%), LN NPP 42.44%' },
  { code: 'LK-1030', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Bình thủy điện 3L: Giảm -60.000đ (-5.9%), LN NPP 43.20%' },
  { code: 'LK-1033', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Bộ đèn sưởi 3 bóng: Giảm -10.000đ (-3.1%), LN NPP 47.90%' },
  { code: 'LK-5301', type: 'ĐIỀU CHỈNH GIẢM GIÁ', note: 'Sưởi để bàn: Giảm -50.000đ (-8.3%), LN NPP 44.72%' }
];

const rowsSheet4 = [
  ['STT', 'Ngày Cập Nhật', 'Loại Biến Động', 'Model (Mã Sản Phẩm)', 'Tên Sản Phẩm', 'Phân Loại', 'Thương Hiệu', 'Giá Vốn Cũ (VNĐ)', 'Giá Vốn Mới (VNĐ)', 'Giá NPP Online Cũ (VNĐ)', 'Giá NPP Online Mới (VNĐ)', 'Chênh Lệch NPP (VNĐ)', '% Biến Động NPP', 'Giá Facebook (VNĐ)', 'Giá Sàn TMĐT (VNĐ)', 'Giá Niêm Yết (VNĐ)', 'Lợi Nhuận NPP (VNĐ)', '% LN NPP / FB', 'Ghi Chú Nghiệp Vụ']
];

latestBatchCodes.forEach((item, idx) => {
  const p = products.find(x => x.canonicalCode === item.code);
  if (!p) return;

  const oldNpp = oldNppMap[item.code] !== undefined ? oldNppMap[item.code] : (p.oldNppOnlinePrice || p.nppOnlinePrice || 0);
  const newNpp = p.nppOnlinePrice || 0;
  const diffNpp = (item.type === 'MÃ MỚI BỔ SUNG') ? newNpp : (newNpp - oldNpp);
  const diffNppPct = (item.type === 'MÃ MỚI BỔ SUNG') ? 'Mới' : (oldNpp > 0 ? ((diffNpp / oldNpp) * 100).toFixed(1) + '%' : '0.0%');
  
  const oldImport = p.oldImportPrice || p.newImportPrice || p.costPrice || 0;
  const newImport = p.newImportPrice || p.costPrice || 0;

  rowsSheet4.push([
    idx + 1,
    '10/11/2026',
    item.type,
    p.canonicalCode,
    p.name,
    p.categoryName,
    p.brand,
    oldImport,
    newImport,
    oldNpp,
    newNpp,
    diffNpp,
    diffNppPct,
    p.facebookPrice || 0,
    p.tmdtPrice || 0,
    p.retailPrice || 0,
    p.profitNPP || 0,
    p.profitPct || '0%',
    item.note
  ]);
});

const ws4 = XLSX.utils.aoa_to_sheet(rowsSheet4);
ws4['!cols'] = [
  { wch: 6 },  // STT
  { wch: 14 }, // Ngày Cập Nhật
  { wch: 24 }, // Loại Biến Động
  { wch: 20 }, // Model
  { wch: 42 }, // Tên Sản Phẩm
  { wch: 16 }, // Phân Loại
  { wch: 14 }, // Thương Hiệu
  { wch: 18 }, // Giá Vốn Cũ
  { wch: 18 }, // Giá Vốn Mới
  { wch: 24 }, // Giá NPP Online Cũ
  { wch: 24 }, // Giá NPP Online Mới
  { wch: 22 }, // Chênh Lệch NPP
  { wch: 16 }, // % Biến Động NPP
  { wch: 20 }, // Giá FB
  { wch: 20 }, // Giá TMĐT
  { wch: 20 }, // Giá Niêm Yết
  { wch: 20 }, // Lợi Nhuận NPP
  { wch: 16 }, // % LN NPP / FB
  { wch: 65 }  // Ghi Chú Nghiệp Vụ
];

XLSX.utils.book_append_sheet(wb, ws4, 'BienDong_CapNhat_MoiNhat');

const outPath = path.join(__dirname, 'bang_gia_chuan_lock_and_king_takin.xlsx');
XLSX.writeFile(wb, outPath);
console.log('Created bang_gia_chuan_lock_and_king_takin.xlsx with 4 sheets successfully!');
