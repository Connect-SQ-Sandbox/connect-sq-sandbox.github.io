/**
 * 프로토타입 화면별로 인라인할 CSS 파일 순서를 정의한다.
 * 순서: 공용(globals -> connectShell) 다음에 화면 전용 CSS.
 * 키는 프로토타입 페이지 디렉터리명(pages/connect/<dir>)이다.
 */

/** 모든 connect 화면이 공유하는 기반 CSS (순서 유지) */
export const SHARED_CSS = ['styles/globals.css', 'styles/connectShell.css', 'styles/prototypeChanges.css'];

/** 페이지 디렉터리명 -> 화면 전용 CSS */
export const SCREEN_CSS = {
  'wbs': ['styles/connectWbs.css'],
  'hospital-consent': ['styles/hospitalConsent.css'],
  'withdrawal-verification': ['styles/withdrawalVerification.css', 'styles/privacyAccessVerification.css'],
  'withdrawal-web': ['styles/withdrawalPreview.css'],
  'withdrawal-app': ['styles/withdrawalPreview.css'],
  'privacy-access-verification': ['styles/withdrawalVerification.css', 'styles/privacyAccessVerification.css'],
  'uber-privacy-requests': ['styles/uberPrivacyRequests.css'],
  'uber-email-management': ['styles/uberPrivacyRequests.css', 'styles/uberEmailManagement.css'],
  'desk-unified': ['styles/deskUnified.css'],
  'connect-unified': ['styles/connectUnified.css'],
  'neighbor-doctor': ['styles/neighborDoctor.css'],
  'treatment-create': ['styles/connectRegister.css', 'styles/connectAdminNonpayAug.css', 'styles/tiCategoryC.css', 'styles/treatmentCreateSept.css'],
  'kakao-spec-test': ['styles/kakaoSpecTest.css'],
  'kakao-realcode-test': ['styles/kakaoRealcodeTest.css'],
  'ti-kakao': ['styles/connectRegister.css', 'styles/connectTiKakao.css'],
  'admin-nonpay-aug': ['styles/connectRegister.css', 'styles/connectAdminNonpayAug.css'],
  'appt-free-vaccine': ['styles/connectRegister.css', 'styles/connectAdminNonpayAug.css', 'styles/apptFreeVaccine.css'],
  'appt-vaccine-target': ['styles/apptVaccineTarget.css'],
  'kakao-booking': ['styles/kakaoBooking.css'],
  'kakao-booking-ticket': ['styles/kakaoBookingTicket.css'],
  'kakao-booking-skin': ['styles/kakaoBookingSkin.css'],
  'kakao-booking-skin-confirm': ['styles/kakaoBookingSkinConfirm.css'],
  'goodoc-webview': ['styles/goodocWebview.css'],
  'goodoc-webview-item': ['styles/goodocWebviewItem.css'],
  'kakao-link': ['styles/connectKakaoLink.css'],
  'application-unified': ['styles/applicationUnified.css'],
  'adot-clinic-linking': ['styles/adotClinicLinking.css'],
  'adot-webview': ['styles/adotReservationReview.css'],
  'tablet-patient-select': ['styles/tabletPatientSelect.css'],
  'untact-law-app': ['styles/untactLawApp.css'],
  'untact-law-doctor': ['styles/untactLawDoctor.css'],
  'desk-web': ['styles/connectUnified.css', 'styles/deskWeb.css'],
  'desk-web-v2': ['styles/connectUnified.css', 'styles/deskWebV2.css'],
  'payment-settlement': ['styles/connectPaymentSettlement.css'],
  'partners-connect-preview': ['styles/partnersConnectSource.css', 'styles/partnersConnectPreview.css'],
  'ti-legacy-spec': ['styles/connectRegister.css', 'styles/connectAdminNonpayAug.css', 'styles/tiCategoryC.css', 'styles/treatmentCreateSept.css', 'styles/tiLegacySpecTree.css', 'styles/tiLegacySpec.css'],
  'ti-legacy-readonly': ['styles/connectRegister.css', 'styles/connectAdminNonpayAug.css', 'styles/tiCategoryC.css', 'styles/treatmentCreateSept.css', 'styles/tiLegacySpecTree.css', 'styles/tiLegacyReadonly.css']
};

/**
 * 페이지 경로로부터 인라인할 CSS 파일 목록을 결정한다.
 * @param {string} pagePath - 예: pages/connect/ti-kakao/index.page.tsx
 * @returns {string[]} repo 루트 기준 상대 경로 배열
 */
export function resolveCssFiles(pagePath) {
  const match = pagePath.match(/pages\/connect\/([^/]+)\//);
  const dir = match ? match[1] : null;
  const screen = dir && SCREEN_CSS[dir] ? SCREEN_CSS[dir] : [];

  // 스펙-only 실험 페이지: 공용 shell/드로어 CSS를 상속하지 않고 리셋(globals)만 사용
  if (dir === 'kakao-spec-test') return ['styles/globals.css', ...screen];
  if (dir === 'withdrawal-web' || dir === 'withdrawal-app') return screen;
  if (dir === 'kakao-realcode-test' || dir === 'withdrawal-verification' || dir === 'privacy-access-verification') return ['styles/globals.css', ...screen];
  // Faithful source clone: sandbox globals change rem sizing and source font metrics.
  if (dir === 'partners-connect-preview' || dir === 'uber-privacy-requests' || dir === 'uber-email-management' || dir === 'wbs' || dir === 'hospital-consent') return screen;
  return [...SHARED_CSS, ...screen];
}
