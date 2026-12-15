// [2026-12-15 02:40 PM Johnny Chu - Chu Hoàng Anh] PAYROLL-DOC (PR #722, open-ketoan PHASE-044) — khuôn chứng từ `payroll` của cửa nạp:
//   nhận một bảng lương đúng (qua cả `ingestDocumentSchema`), từ chối trường lạ, kỳ sai dạng, trường đầu phiếu bảng lương không có, tiền âm,
//   dữ liệu cá nhân trên dòng; `payroll` mặc định chờ duyệt và không có mã hàng. Khuôn không tính lương, không kiểm phép cộng (việc của Kernel).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const D = await import('../../contracts/dist/documents.js');
const E = await import('../../contracts/dist/enums.js');

const line = (over = {}) => ({
  lineKey: 'L1', employeeCode: 'NV001', costGroup: 'admin',
  gross: 10_000_000,
  employeeContrib: { bhxh: 800_000, bhyt: 150_000, bhtn: 100_000 },
  employerContrib: { bhxh: 1_750_000, bhyt: 300_000, bhtn: 100_000, kpcd: 200_000 },
  pit: 0, net: 8_950_000, ...over,
});
const doc = (over = {}) => ({
  docKey: 'PAY-2026-11-HN', branchCode: 'HN', docNo: 'BL-2026-11', docDate: '2026-11-30', docType: 'payroll',
  period: '2026-11', lines: [line()],
  totals: { gross: 10_000_000, employerContrib: 2_350_000, net: 8_950_000, total: 12_350_000 }, ...over,
});
const ok = (d) => D.ingestDocumentSchema.safeParse(d);

test('bảng lương đúng: qua khuôn riêng và qua ingestDocumentSchema, điền mặc định', () => {
  const r = ok(doc());
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
  assert.equal(r.data.docType, 'payroll');
  assert.equal(r.data.version, 1);
  assert.equal(r.data.internalOnly, false);
  assert.equal(r.data.lines[0].advance, 0);
  assert.deepEqual(r.data.lines[0].otherDeductions, []);
  assert.equal(D.payrollDocumentSchema.safeParse(doc()).success, true);
});

test('trường tuỳ chọn đúng dạng: đối tượng nộp, tạm ứng có đối tượng, khoản trừ khác có đối tượng', () => {
  const r = ok(doc({
    remitTo: { insurance: 'BHXH-HN', union: 'CD-CTY', tax: 'CCT-HN' },
    lines: [line({ advance: 1_000_000, advancePartnerCode: 'NV001', otherDeductions: [{ reasonCode: 'DOAN_PHI', amount: 100_000, partnerCode: 'CD-CTY' }], net: 7_850_000 })],
  }));
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
});

test('khuôn đóng: trường lạ ở đầu phiếu, ở dòng, ở nhóm bảo hiểm ⇒ từ chối', () => {
  assert.equal(ok(doc({ note: 'x' })).success, false);
  assert.equal(ok(doc({ lines: [line({ bankAccount: '0123456789' })] })).success, false, 'số tài khoản ngân hàng không được lên dòng');
  assert.equal(ok(doc({ lines: [line({ idCard: '001234567890' })] })).success, false, 'CCCD không được lên dòng');
  assert.equal(ok(doc({ lines: [line({ employeeContrib: { bhxh: 1, bhyt: 1, bhtn: 1, kpcd: 1 } })] })).success, false);
  assert.equal(ok(doc({ totals: { gross: 1, employerContrib: 1, net: 1, total: 1, tax: 1 } })).success, false);
  assert.equal(ok(doc({ remitTo: { bank: 'X' } })).success, false);
});

test('kỳ sai dạng ⇒ từ chối', () => {
  for (const period of ['2026-13', '2026-1', '2026/11', '202611', '', '2026-00']) assert.equal(ok(doc({ period })).success, false, period);
  assert.equal(ok(doc({ period: undefined })).success, false, 'thiếu kỳ');
});

test('trường đầu phiếu mà bảng lương không có: partner, employee, contract, invoice, dueDate, internalOnly=true ⇒ từ chối', () => {
  for (const [k, v] of [['partner', { code: 'KH1' }], ['employee', { code: 'NV1' }], ['contract', { no: 'HD1' }], ['invoice', { no: '1' }], ['dueDate', '2026-12-10'], ['internalOnly', true]]) {
    assert.equal(ok(doc({ [k]: v })).success, false, k);
  }
});

test('tiền âm, dòng rỗng, nhóm chi phí lạ, thiếu mã nhân viên ⇒ từ chối', () => {
  assert.equal(ok(doc({ lines: [line({ gross: -1 })] })).success, false);
  assert.equal(ok(doc({ lines: [line({ pit: -1 })] })).success, false);
  assert.equal(ok(doc({ lines: [line({ otherDeductions: [{ reasonCode: 'X', amount: 0 }] })] })).success, false, 'khoản trừ khác phải > 0');
  assert.equal(ok(doc({ lines: [] })).success, false);
  assert.equal(ok(doc({ lines: [line({ costGroup: 'other' })] })).success, false);
  assert.equal(ok(doc({ lines: [line({ employeeCode: '  ' })] })).success, false);
});

test('payroll mặc định chờ duyệt, có nhãn và nhóm, không có mã hàng', () => {
  assert.ok(D.APPROVABLE_DOC_TYPES.includes('payroll'));
  assert.equal(E.DOC_TYPES.PAYROLL, 'payroll');
  assert.equal(E.DOC_TYPE_LABELS.payroll, 'Bảng lương');
  assert.ok(E.DOC_TYPE_GROUPS.some((g) => g.types.includes('payroll')));
  assert.deepEqual(D.skusOf(ok(doc()).data), []);
});
