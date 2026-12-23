export const ACTIVE_MONTH = '2027-07';
export const LAST_MONTH = '2027-06';
export const DEMO_DATE = '2027-07-26';

export type PaymentStatus = '미청구' | '결제 확인 중' | '결제 완료' | '미수납' | '청구 취소' | '결제 종료' | '현장 결제' | '환불 확인 중' | '환불 완료';
export type Method = '카카오페이' | '카드';
export type Payment = {
  id: string;
  day: string;
  name: string;
  item: string;
  total: number;
  coupon: number;
  taxable: boolean;
  method: Method;
  status: PaymentStatus;
  paidAt?: string;
  canceledAt?: string;
  reason?: string;
};

export const rates: Record<Method, number> = { 카카오페이: 1.8, 카드: 2 };
export const statuses: PaymentStatus[] = ['미청구', '결제 확인 중', '결제 완료', '미수납', '청구 취소', '결제 종료', '현장 결제', '환불 확인 중', '환불 완료'];

export const isApproved = (payment: Payment) => payment.paidAt !== undefined;
export const canCharge = (payment: Payment) => payment.status === '미청구';
export const amount = (payment: Payment) => payment.total - payment.coupon;
export const fee = (payment: Payment) => Math.round(payment.total * rates[payment.method] / 100);
export const feeVat = (payment: Payment) => Math.round(fee(payment) / 10);
export const payout = (payment: Payment) => payment.total - fee(payment) - feeVat(payment);
export const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;
export const monthLabel = (month: string) => `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;

export const initialPayments: Payment[] = [
  { id: 'R-1029', day: '2027-07-26', name: '윤*현', item: '예방접종', total: 55000, coupon: 5000, taxable: false, method: '카드', status: '미청구' },
  { id: 'R-1028', day: '2027-07-25', name: '장*진', item: '영양 수액', total: 32000, coupon: 5000, taxable: false, method: '카카오페이', status: '미수납' },
  { id: 'R-1027', day: '2027-07-24', name: '최*나', item: '예방접종', total: 49000, coupon: 0, taxable: false, method: '카드', status: '결제 확인 중' },
  { id: 'R-1026', day: '2027-07-23', name: '이*서', item: '영양 수액', total: 12000, coupon: 5000, taxable: false, method: '카카오페이', status: '결제 완료', paidAt: '2027-07-23' },
  { id: 'R-1025', day: '2027-07-22', name: '김*수', item: '치아미백', total: 110000, coupon: 5000, taxable: true, method: '카드', status: '결제 완료', paidAt: '2027-07-22' },
  { id: 'R-1024', day: '2027-07-19', name: '박*호', item: '예방접종', total: 60000, coupon: 0, taxable: false, method: '카드', status: '결제 완료', paidAt: '2027-07-19' },
  { id: 'R-1023', day: '2027-07-15', name: '한*림', item: '예방접종', total: 0, coupon: 0, taxable: false, method: '카카오페이', status: '결제 완료' },
  { id: 'R-1022', day: '2027-07-12', name: '신*은', item: '영양 수액', total: 32000, coupon: 0, taxable: false, method: '카카오페이', status: '현장 결제' },
  { id: 'R-1008', day: '2027-06-22', name: '강*지', item: '영양 수액', total: 25000, coupon: 5000, taxable: false, method: '카드', status: '환불 완료', paidAt: '2027-06-22', canceledAt: '2027-07-24', reason: '환자 요청' },
];

export type LedgerEntry = { payment: Payment; day: string; sign: 1 | -1 };

export function entriesForMonth(payments: Payment[], month: string) {
  return payments.flatMap<LedgerEntry>(payment => {
    const entries: LedgerEntry[] = [];
    if (payment.paidAt?.startsWith(month)) {
      entries.push({ payment, day: payment.paidAt, sign: 1 });
    }
    if (payment.canceledAt?.startsWith(month)) {
      entries.push({ payment, day: payment.canceledAt, sign: -1 });
    }
    return entries;
  }).sort((left, right) => right.day.localeCompare(left.day));
}

export function summaryForMonth(entries: LedgerEntry[]) {
  return entries.reduce((summary, { payment, sign }) => {
    if (sign === -1) {
      summary.adjustment -= payout(payment);
    } else {
      summary.total += payment.total;
      summary.coupon += payment.coupon;
      summary.patient += amount(payment);
      summary.fees += fee(payment) + feeVat(payment);
    }
    summary.net += payout(payment) * sign;
    return summary;
  }, { total: 0, coupon: 0, patient: 0, fees: 0, adjustment: 0, net: 0 });
}

export function downloadStatement(month: string, entries: LedgerEntry[]) {
  const header = ['정산월', '반영일', '예약번호', '환자명', '진료항목', '과세 구분', '진료비', '진료비 부가세', '굿닥 부담 쿠폰', '환자 결제액', '수수료', '수수료 부가세', '정산액', '구분'];
  const rows = entries.map(({ payment, day, sign }) => [
    month, day, payment.id, payment.name, payment.item, payment.taxable ? '과세' : '면세',
    sign * payment.total, sign * (payment.taxable ? Math.round(payment.total / 11) : 0),
    sign * payment.coupon, sign * amount(payment), sign * fee(payment),
    sign * feeVat(payment), sign * payout(payment), sign === 1 ? '결제' : '취소 차감',
  ]);
  const csv = [header, ...rows].map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `정산내역_${month}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
